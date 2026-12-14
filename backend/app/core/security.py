"""Cryptographic password hashing, JWT access/refresh token utilities, and RBAC constants."""

from datetime import datetime, timedelta, timezone
import hashlib
from typing import Any, Dict, Tuple
import uuid

import bcrypt
import jwt

from app.core.config import Settings
from app.core.exceptions import AppException

ROLE_ENTREPRENEUR = "Entrepreneur"
ROLE_ADVISOR = "Advisor"
ROLE_VERIFIER = "Document Verifier"
ROLE_SUPER_ADMIN = "Super Admin"

ALL_ROLES = (
    ROLE_ENTREPRENEUR,
    ROLE_ADVISOR,
    ROLE_VERIFIER,
    ROLE_SUPER_ADMIN,
)


def hash_password(password: str, rounds: int = 12) -> str:
    """Hash a plaintext password using bcrypt."""
    safe_rounds = max(4, min(14, rounds))
    salt = bcrypt.gensalt(rounds=safe_rounds)
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def hash_token(raw_token: str) -> str:
    """Compute SHA-256 digest for storing refresh tokens without plaintext persistence."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_access_token(
    user_id: uuid.UUID,
    role_name: str,
    settings: Settings,
) -> Tuple[str, int]:
    """Mint a short-lived signed JWT access token."""
    now = datetime.now(timezone.utc)
    expires_delta = timedelta(minutes=settings.access_token_expire_minutes)
    exp = now + expires_delta
    payload: Dict[str, Any] = {
        "sub": str(user_id),
        "role": role_name,
        "type": "access",
        "jti": str(uuid.uuid4()),
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    token = jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)
    return token, int(expires_delta.total_seconds())


def create_refresh_token(
    user_id: uuid.UUID,
    family_id: str,
    settings: Settings,
) -> Tuple[str, str, datetime]:
    """Mint a rotatable JWT refresh token bound to a token family."""
    now = datetime.now(timezone.utc)
    exp = now + timedelta(days=settings.refresh_token_expire_days)
    jti = str(uuid.uuid4())
    payload: Dict[str, Any] = {
        "sub": str(user_id),
        "type": "refresh",
        "jti": jti,
        "family_id": family_id,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    token = jwt.encode(payload, settings.jwt_refresh_secret_key, algorithm=settings.jwt_algorithm)
    return token, jti, exp


def decode_access_token(token: str, settings: Settings) -> Dict[str, Any]:
    """Validate and decode an access token."""
    try:
        payload = jwt.decode(
            token,
            settings.jwt_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
    except jwt.ExpiredSignatureError as exc:
        raise AppException("TOKEN_EXPIRED", "Access token has expired", status_code=401) from exc
    except jwt.PyJWTError as exc:
        raise AppException("INVALID_TOKEN", "Invalid access token", status_code=401) from exc

    if payload.get("type") != "access" or not payload.get("sub"):
        raise AppException("INVALID_TOKEN", "Malformed access token claims", status_code=401)
    return payload


def decode_refresh_token(token: str, settings: Settings) -> Dict[str, Any]:
    """Validate and decode a refresh token."""
    try:
        payload = jwt.decode(
            token,
            settings.jwt_refresh_secret_key,
            algorithms=[settings.jwt_algorithm],
        )
    except jwt.ExpiredSignatureError as exc:
        raise AppException("REFRESH_EXPIRED", "Refresh token has expired", status_code=401) from exc
    except jwt.PyJWTError as exc:
        raise AppException("INVALID_REFRESH", "Invalid refresh token", status_code=401) from exc

    if payload.get("type") != "refresh" or not payload.get("sub") or not payload.get("jti"):
        raise AppException("INVALID_REFRESH", "Malformed refresh token claims", status_code=401)
    return payload
