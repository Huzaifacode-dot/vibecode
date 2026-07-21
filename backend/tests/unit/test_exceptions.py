"""
tests/unit/test_exceptions.py
------------------------------
Purpose: Verify the exception hierarchy — correct HTTP status codes,
         correct error_code values, correct to_dict() output,
         and that ServiceError never leaks detail to the client.

No DB or app context required — pure Python.
"""

import pytest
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


class TestExceptionHierarchy:
    """All typed exceptions must inherit from AppError."""

    def test_all_inherit_from_app_error(self):
        for cls in [
            ValidationError, BadRequestError, AuthError, TokenExpiredError,
            ForbiddenError, NotVerifiedError, SuspendedError,
            NotFoundError, ConflictError, RateLimitError, ServiceError,
        ]:
            assert issubclass(cls, AppError), f"{cls.__name__} must inherit AppError"


class TestHttpStatusCodes:
    """Each exception class must carry the correct HTTP status code."""

    @pytest.mark.parametrize("exc_cls, expected_status", [
        (ValidationError,  400),
        (BadRequestError,  400),
        (AuthError,        401),
        (TokenExpiredError, 401),
        (ForbiddenError,   403),
        (NotVerifiedError, 403),
        (SuspendedError,   403),
        (NotFoundError,    404),
        (ConflictError,    409),
        (RateLimitError,   429),
        (ServiceError,     500),
    ])
    def test_http_status(self, exc_cls, expected_status):
        err = exc_cls("test")
        assert err.http_status == expected_status


class TestErrorCodes:
    """error_code must be a stable, machine-readable string."""

    @pytest.mark.parametrize("exc_cls, expected_code", [
        (ValidationError,   "validation_error"),
        (AuthError,         "authentication_error"),
        (TokenExpiredError, "token_expired"),
        (ForbiddenError,    "forbidden"),
        (NotVerifiedError,  "account_not_verified"),
        (SuspendedError,    "account_suspended"),
        (NotFoundError,     "not_found"),
        (ConflictError,     "conflict"),
        (ServiceError,      "service_error"),
    ])
    def test_error_code(self, exc_cls, expected_code):
        err = exc_cls("test")
        assert err.error_code == expected_code


class TestToDictOutput:
    """to_dict() must return a dict with 'message' and 'error_code' at minimum."""

    def test_base_to_dict(self):
        err = NotFoundError("Widget not found.")
        d = err.to_dict()
        assert d["message"] == "Widget not found."
        assert d["error_code"] == "not_found"

    def test_validation_error_includes_field_errors(self):
        err = ValidationError(
            "Validation failed.",
            errors={"email": ["Enter a valid email."], "name": ["Too short."]}
        )
        d = err.to_dict()
        assert "errors" in d
        assert "email" in d["errors"]
        assert "name" in d["errors"]

    def test_validation_error_without_errors_field(self):
        err = ValidationError("Simple validation failure.")
        d = err.to_dict()
        # errors key should not appear if empty
        assert "errors" not in d

    def test_service_error_hides_detail(self):
        """ServiceError must NEVER expose internal detail to the client."""
        err = ServiceError("oops", detail="SELECT * FROM users -- raw SQL leak")
        d = err.to_dict()
        assert "detail" not in d
        assert "raw SQL" not in str(d)
        # Must still return a safe message
        assert "internal" in d["message"].lower()

    def test_custom_error_code_override(self):
        """Callers can override error_code at instantiation time."""
        err = AuthError("Expired.", error_code="token_expired")
        assert err.error_code == "token_expired"
        assert err.http_status == 401  # status unchanged

    def test_message_is_preserved(self):
        msg = "The specific user-facing message."
        err = ConflictError(msg)
        assert err.message == msg
        assert str(err) == msg  # also surfaced via __str__
