"""
core/exceptions.py
------------------
Purpose: Centralized exception hierarchy for CampusConnect AI.
         Every route and service raises a typed AppError subclass;
         the centralized handler in app.py converts it to a consistent
         JSON response — no ad-hoc jsonify() error returns in routes.

Depends on: nothing (pure Python)
"""

from typing import Optional, Any


class AppError(Exception):
    """
    Base exception for all application-level errors.
    Carries HTTP status code, a machine-readable error code,
    and an optional detail payload for structured debugging.
    """
    http_status: int = 500
    error_code: str = "internal_error"

    def __init__(
        self,
        message: str = "An unexpected error occurred.",
        error_code: Optional[str] = None,
        detail: Optional[Any] = None,
    ):
        super().__init__(message)
        self.message = message
        self.error_code = error_code or self.__class__.error_code
        self.detail = detail  # never sent to client in production; logged only

    def to_dict(self) -> dict:
        """Serialize to the standard API error envelope."""
        return {
            "message": self.message,
            "error_code": self.error_code,
        }


# ── 400 ──────────────────────────────────────────────────────────────────────

class ValidationError(AppError):
    """
    Request payload failed schema or business-rule validation.
    Use `errors` to return field-level validation messages.

    Example:
        raise ValidationError("Invalid email format", errors={"email": ["Not a valid email."]})
    """
    http_status = 400
    error_code = "validation_error"

    def __init__(self, message: str = "Validation failed.", errors: Optional[dict] = None, **kwargs):
        super().__init__(message, **kwargs)
        self.errors = errors or {}

    def to_dict(self) -> dict:
        base = super().to_dict()
        if self.errors:
            base["errors"] = self.errors
        return base


class BadRequestError(AppError):
    """Generic 400 — for malformed requests that don't fit ValidationError."""
    http_status = 400
    error_code = "bad_request"


# ── 401 ──────────────────────────────────────────────────────────────────────

class AuthError(AppError):
    """
    Authentication failure — missing token, expired token, wrong credentials.
    Do NOT use for authorization failures (use ForbiddenError instead).
    """
    http_status = 401
    error_code = "authentication_error"


class TokenExpiredError(AuthError):
    """Specifically signals an expired JWT so the client can attempt a refresh."""
    error_code = "token_expired"


# ── 403 ──────────────────────────────────────────────────────────────────────

class ForbiddenError(AppError):
    """
    Authorization failure — the user is authenticated but lacks permission
    for the requested resource or action.
    """
    http_status = 403
    error_code = "forbidden"


class NotVerifiedError(ForbiddenError):
    """Account exists but email is not yet verified."""
    error_code = "account_not_verified"


class SuspendedError(ForbiddenError):
    """Account has been suspended by an administrator."""
    error_code = "account_suspended"


# ── 404 ──────────────────────────────────────────────────────────────────────

class NotFoundError(AppError):
    """Requested resource does not exist or is not visible to the caller."""
    http_status = 404
    error_code = "not_found"


# ── 409 ──────────────────────────────────────────────────────────────────────

class ConflictError(AppError):
    """
    State conflict — e.g., duplicate registration, already-sent connection request,
    already liked a post.
    """
    http_status = 409
    error_code = "conflict"


# ── 429 ──────────────────────────────────────────────────────────────────────

class RateLimitError(AppError):
    """Too many requests from this client."""
    http_status = 429
    error_code = "rate_limit_exceeded"


# ── 500 ──────────────────────────────────────────────────────────────────────

class ServiceError(AppError):
    """
    Unexpected internal failure in a service layer (DB error, ML model failure, etc.).
    Always log the `detail` before raising this; never expose detail to the client.
    """
    http_status = 500
    error_code = "service_error"

    def to_dict(self) -> dict:
        # Deliberately strip detail from client response
        return {
            "message": "An internal error occurred. Please try again later.",
            "error_code": self.error_code,
        }
