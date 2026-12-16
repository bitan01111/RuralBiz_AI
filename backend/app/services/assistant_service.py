"""Multilingual AI Chat & Voice Assistant service with authorized user-scoped tool execution."""

from pathlib import Path
import sys
from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy.orm import Session

_REPO_ROOT = Path(__file__).resolve().parents[3]
if str(_REPO_ROOT) not in sys.path:
    sys.path.append(str(_REPO_ROOT))

from ai_engine.multilingual import (  # noqa: E402
    classify_assistant_intent,
    detect_script_language,
    format_multilingual_response,
    list_supported_languages,
)
from ai_engine.rag_engine import detect_prompt_injection  # noqa: E402
from app.core.exceptions import AppException  # noqa: E402
from app.core.logging import request_id_ctx  # noqa: E402
from app.core.security import ROLE_SUPER_ADMIN  # noqa: E402
from app.models.auth import User  # noqa: E402
from app.models.business import Business  # noqa: E402
from app.models.conversation import Conversation  # noqa: E402
from app.repositories.auth_repository import AuthRepository  # noqa: E402
from app.repositories.business_repository import BusinessRepository  # noqa: E402
from app.repositories.conversation_repository import ConversationRepository  # noqa: E402
from app.schemas.assistant import (  # noqa: E402
    AssistantChatRequest,
    AssistantChatResponse,
    ConversationDetailResponse,
    ConversationMessageResponse,
    ConversationSummaryResponse,
    LanguageSupportItem,
)
from app.schemas.finance_ml import RiskPredictionRequest  # noqa: E402
from app.schemas.scheme import RagQueryRequest  # noqa: E402
from app.services.finance_service import FinanceService  # noqa: E402
from app.services.ml_service import MLService  # noqa: E402
from app.services.scheme_service import SchemeService  # noqa: E402


class AssistantService:
    """Orchestrates multilingual EN/HI/BN conversations and strictly authorized tool calls."""

    def __init__(self, db: Session) -> None:
        self.db = db
        self.conv_repo = ConversationRepository(db)
        self.biz_repo = BusinessRepository(db)
        self.auth_repo = AuthRepository(db)

    def get_languages(self) -> List[LanguageSupportItem]:
        return [LanguageSupportItem(**item) for item in list_supported_languages()]

    def _verify_conversation_owner(self, user: User, conv_id: uuid.UUID) -> Conversation:
        conv = self.conv_repo.get_by_id(conv_id)
        if conv is None:
            raise AppException("CONVERSATION_NOT_FOUND", "Conversation not found", 404)
        role = user.role.name if user.role else ""
        if conv.user_id != user.id and role != ROLE_SUPER_ADMIN:
            raise AppException("FORBIDDEN", "You do not have access to this conversation", 403)
        return conv

    def _resolve_user_business(
        self,
        user: User,
        business_id: Optional[uuid.UUID],
    ) -> Optional[Business]:
        if business_id is not None:
            biz = self.biz_repo.get_by_id(business_id)
            if biz is None:
                raise AppException("BUSINESS_NOT_FOUND", "Business not found", 404)
            role = user.role.name if user.role else ""
            if biz.owner_id != user.id and role != ROLE_SUPER_ADMIN:
                raise AppException("FORBIDDEN", "You do not own this business", 403)
            return biz
        owned = self.biz_repo.list_by_owner(user.id)
        return owned[0] if owned else None

    def _serialize_summary(self, conv: Conversation) -> ConversationSummaryResponse:
        return ConversationSummaryResponse(
            id=conv.id,
            user_id=conv.user_id,
            business_id=conv.business_id,
            title=conv.title,
            language=conv.language,
            channel=conv.channel,
            message_count=len(conv.messages) if conv.messages else 0,
            created_at=conv.created_at,
            updated_at=conv.updated_at,
        )

    def list_conversations(self, user: User) -> List[ConversationSummaryResponse]:
        return [self._serialize_summary(c) for c in self.conv_repo.list_by_user(user.id)]

    def get_conversation_detail(
        self,
        user: User,
        conversation_id: uuid.UUID,
    ) -> ConversationDetailResponse:
        conv = self._verify_conversation_owner(user, conversation_id)
        return ConversationDetailResponse(
            conversation=self._serialize_summary(conv),
            messages=[ConversationMessageResponse.model_validate(m) for m in conv.messages],
        )

    def delete_conversation(self, user: User, conversation_id: uuid.UUID) -> None:
        conv = self._verify_conversation_owner(user, conversation_id)
        self.conv_repo.delete_conversation(conv)

    def send_message(
        self,
        user: User,
        payload: AssistantChatRequest,
        ip_address: str = "",
    ) -> AssistantChatResponse:
        business = self._resolve_user_business(user, payload.business_id)
        detected_lang = detect_script_language(payload.message, payload.language)

        if payload.conversation_id is not None:
            conv = self._verify_conversation_owner(user, payload.conversation_id)
        else:
            title = payload.message.strip()[:56] or "Advisory Session"
            conv = self.conv_repo.create_conversation(
                user_id=user.id,
                business_id=business.id if business else None,
                title=title,
                language=detected_lang,
                channel=payload.channel,
            )

        guard = detect_prompt_injection(payload.message)
        intent = classify_assistant_intent(payload.message)

        user_msg = self.conv_repo.add_message(
            conversation_id=conv.id,
            role="user",
            content=payload.message.strip(),
            language=detected_lang,
            intent=intent,
        )

        if not guard["is_safe"]:
            self.auth_repo.log_audit(
                actor_user_id=user.id,
                action="assistant.prompt_injection_blocked",
                resource_type="conversation",
                resource_id=str(conv.id),
                detail="blocked_rules=" + ",".join(str(r) for r in guard["blocked_rules"]),
                ip_address=ip_address,
                request_id=request_id_ctx.get(),
            )
            bot_msg = self.conv_repo.add_message(
                conversation_id=conv.id,
                role="assistant",
                content=str(guard["reason"]),
                language=detected_lang,
                intent="security_guardrail",
                tools_used=[],
                citations=[],
                blocked_by_guardrail=True,
            )
            return AssistantChatResponse(
                conversation_id=conv.id,
                language=detected_lang,
                intent="security_guardrail",
                blocked=True,
                tools_used=[],
                user_message=ConversationMessageResponse.model_validate(user_msg),
                assistant_message=ConversationMessageResponse.model_validate(bot_msg),
            )

        tool_outputs: Dict[str, Any] = {
            "tools_invoked": [],
            "business": {
                "name": business.name if business else user.full_name,
                "monthly_revenue": business.monthly_revenue if business else 0.0,
                "monthly_expenses": business.monthly_expenses if business else 0.0,
            },
        }

        if intent == "scheme_rag":
            rag_res = SchemeService(self.db).query_rag(
                user,
                RagQueryRequest(
                    question=payload.message,
                    business_id=business.id if business else None,
                    top_k=3,
                ),
                ip_address=ip_address,
            )
            tool_outputs["tools_invoked"].append("scheme_rag_engine")
            tool_outputs["rag"] = rag_res.model_dump()
        elif intent == "finance_summary" and business is not None:
            fin_res = FinanceService(self.db).get_summary(user, business.id)
            tool_outputs["tools_invoked"].append("finance_ledger_summary")
            tool_outputs["finance"] = fin_res.model_dump()
        elif intent == "risk_check" and business is not None:
            risk_res = MLService(self.db).run_risk_assessment(
                user,
                RiskPredictionRequest(
                    business_id=business.id,
                    monthly_revenue=max(1000.0, business.monthly_revenue),
                    monthly_expenses=max(0.0, business.monthly_expenses),
                ),
            )
            tool_outputs["tools_invoked"].append("ml_risk_classifier")
            tool_outputs["risk"] = risk_res.model_dump()
        elif business is not None:
            fin_res = FinanceService(self.db).get_summary(user, business.id)
            tool_outputs["tools_invoked"].append("business_profile_context")
            tool_outputs["finance"] = fin_res.model_dump()

        formatted = format_multilingual_response(
            message=payload.message,
            requested_language=detected_lang,
            intent=intent,
            business_name=business.name if business else user.full_name,
            tool_outputs=tool_outputs,
        )

        bot_msg = self.conv_repo.add_message(
            conversation_id=conv.id,
            role="assistant",
            content=str(formatted["answer"]),
            language=str(formatted["language"]),
            intent=intent,
            tools_used=list(formatted["tools_used"]),
            citations=list(formatted["citations"]),
            blocked_by_guardrail=False,
        )

        return AssistantChatResponse(
            conversation_id=conv.id,
            language=str(formatted["language"]),
            intent=intent,
            blocked=False,
            tools_used=list(formatted["tools_used"]),
            user_message=ConversationMessageResponse.model_validate(user_msg),
            assistant_message=ConversationMessageResponse.model_validate(bot_msg),
        )
