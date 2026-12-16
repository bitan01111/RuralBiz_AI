"""Pydantic v2 schemas for multilingual AI chat & voice assistant endpoints."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
import uuid

from pydantic import BaseModel, ConfigDict, Field


class LanguageSupportItem(BaseModel):
    code: str
    name: str
    bcp47: str
    fully_supported: bool
    voice_note: str


class AssistantChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(min_length=1, max_length=1200)
    conversation_id: Optional[uuid.UUID] = None
    business_id: Optional[uuid.UUID] = None
    language: str = Field(default="en", max_length=24)
    channel: Literal["chat", "voice"] = "chat"


class ConversationMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    conversation_id: uuid.UUID
    role: str
    content: str
    language: str
    intent: str
    tools_used: List[str]
    citations: List[Dict[str, Any]]
    blocked_by_guardrail: bool
    created_at: datetime


class ConversationSummaryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    business_id: Optional[uuid.UUID]
    title: str
    language: str
    channel: str
    message_count: int = 0
    created_at: datetime
    updated_at: datetime


class ConversationDetailResponse(BaseModel):
    conversation: ConversationSummaryResponse
    messages: List[ConversationMessageResponse]


class AssistantChatResponse(BaseModel):
    conversation_id: uuid.UUID
    language: str
    intent: str
    blocked: bool
    tools_used: List[str]
    user_message: ConversationMessageResponse
    assistant_message: ConversationMessageResponse
