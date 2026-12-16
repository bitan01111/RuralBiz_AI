"""Multilingual AI chat, voice turn persistence, and conversation management endpoints."""

from typing import List
import uuid

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.auth import User
from app.schemas.assistant import (
    AssistantChatRequest,
    AssistantChatResponse,
    ConversationDetailResponse,
    ConversationSummaryResponse,
    LanguageSupportItem,
)
from app.services.assistant_service import AssistantService

router = APIRouter(prefix="/assistant", tags=["Multilingual AI & Voice Assistant"])


@router.get("/languages", response_model=List[LanguageSupportItem])
def get_supported_languages(db: Session = Depends(get_db)) -> List[LanguageSupportItem]:
    """List supported assistant languages and voice capabilities."""
    return AssistantService(db).get_languages()


@router.post("/chat", response_model=AssistantChatResponse)
def chat_with_assistant(
    payload: AssistantChatRequest,
    request: Request,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AssistantChatResponse:
    """Process a chat or voice turn in EN/HI/BN with authorized tool invocation and persistence."""
    ip = request.client.host if request.client else ""
    return AssistantService(db).send_message(current_user, payload, ip_address=ip)


@router.get("/conversations", response_model=List[ConversationSummaryResponse])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> List[ConversationSummaryResponse]:
    """List all saved conversations owned by the authenticated user."""
    return AssistantService(db).list_conversations(current_user)


@router.get("/conversations/{conversation_id}", response_model=ConversationDetailResponse)
def get_conversation_detail(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ConversationDetailResponse:
    """Fetch conversation turns owned by the authenticated user."""
    return AssistantService(db).get_conversation_detail(current_user, conversation_id)


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Delete a conversation owned by the authenticated user."""
    AssistantService(db).delete_conversation(current_user, conversation_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
