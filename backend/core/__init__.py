"""
core/__init__.py
----------------
Purpose: Marks core/ as a Python package and exports the most-used
         exceptions at a convenient import path.

Usage:
    from core.exceptions import NotFoundError, ValidationError, AuthError
    # or shorthand:
    from core import NotFoundError
"""

from core.exceptions import (
    AppError,
    ValidationError,
    BadRequestError,
    AuthError,
    TokenExpiredError,
    ForbiddenError,
    NotVerifiedError,
    SuspendedError,
    NotFoundError,
    ConflictError,
    RateLimitError,
    ServiceError,
)

__all__ = [
    "AppError",
    "ValidationError",
    "BadRequestError",
    "AuthError",
    "TokenExpiredError",
    "ForbiddenError",
    "NotVerifiedError",
    "SuspendedError",
    "NotFoundError",
    "ConflictError",
    "RateLimitError",
    "ServiceError",
]
