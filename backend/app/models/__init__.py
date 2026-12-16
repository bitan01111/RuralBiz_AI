"""SQLAlchemy ORM models registry for Alembic discovery."""

from app.core.database import Base
from app.models.auth import AuditLog, ConsentRecord, RefreshToken, Role, User
from app.models.business import Business
from app.models.business_plan import BusinessPlan
from app.models.conversation import Conversation, ConversationMessage
from app.models.document import BlockchainAnchor, DocumentRecord, VerificationLog
from app.models.finance import FinancialRecord, Transaction
from app.models.ml import Forecast, ModelPrediction, ModelRegistry, RiskAssessment
from app.models.operations import Notification, SimulationRun
from app.models.scheme import (
    EligibilityRule,
    Embedding,
    KnowledgeChunk,
    Scheme,
    SchemeDocument,
)
from app.models.system import SystemMetadata

__all__ = [
    "AuditLog",
    "Base",
    "BlockchainAnchor",
    "Business",
    "BusinessPlan",
    "ConsentRecord",
    "Conversation",
    "ConversationMessage",
    "DocumentRecord",
    "EligibilityRule",
    "Embedding",
    "FinancialRecord",
    "Forecast",
    "KnowledgeChunk",
    "ModelPrediction",
    "ModelRegistry",
    "Notification",
    "RefreshToken",
    "RiskAssessment",
    "Role",
    "Scheme",
    "SchemeDocument",
    "SimulationRun",
    "SystemMetadata",
    "Transaction",
    "User",
    "VerificationLog",
]
