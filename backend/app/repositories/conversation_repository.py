"""Repository for user-scoped multilingual conversations and messages."""

from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.conversation import Conversation, ConversationMessage


class ConversationRepository:
    """Data-access layer for conversations & messages."""

    def __init__(self, db: Session) -> None:
        self.db = db

    def create_conversation(
        self,
        *,
        user_id: uuid.UUID,
        business_id: Optional[uuid.UUID],
        title: str,
        language: str,
        channel: str = "chat",
    ) -> Conversation:
        conv = Conversation(
            user_id=user_id,
            business_id=business_id,
            title=title[:180],
            language=language,
            channel=channel,
        )
        self.db.add(conv)
        self.db.commit()
        self.db.refresh(conv)
        return conv

    def get_by_id(self, conversation_id: uuid.UUID) -> Optional[Conversation]:
        return self.db.scalar(
            select(Conversation)
            .where(Conversation.id == conversation_id)
            .options(selectinload(Conversation.messages))
        )

    def list_by_user(self, user_id: uuid.UUID) -> List[Conversation]:
        stmt = (
            select(Conversation)
            .where(Conversation.user_id == user_id)
            .options(selectinload(Conversation.messages))
            .order_by(Conversation.updated_at.desc())
        )
        return list(self.db.scalars(stmt).all())

    def add_message(
        self,
        *,
        conversation_id: uuid.UUID,
        role: str,
        content: str,
        language: str,
        intent: str,
        tools_used: Optional[List[str]] = None,
        citations: Optional[List[Dict[str, Any]]] = None,
        blocked_by_guardrail: bool = False,
    ) -> ConversationMessage:
        msg = ConversationMessage(
            conversation_id=conversation_id,
            role=role,
            content=content,
            language=language,
            intent=intent,
            tools_used=tools_used or [],
            citations=citations or [],
            blocked_by_guardrail=blocked_by_guardrail,
        )
        self.db.add(msg)
        self.db.commit()
        self.db.refresh(msg)
        return msg

    def delete_conversation(self, conv: Conversation) -> None:
        self.db.delete(conv)
        self.db.commit()
