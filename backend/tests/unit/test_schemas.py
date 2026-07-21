"""
tests/unit/test_schemas.py
--------------------------
Purpose: Unit tests for all Marshmallow schemas.
         Verifies that valid payloads pass and invalid payloads raise
         core.exceptions.ValidationError with useful field-level errors.

No DB or app context required — pure Python.
"""

import pytest
from core.exceptions import ValidationError
from schemas.auth import SignupSchema, LoginSchema, ResetPasswordSchema, VerifyEmailSchema
from schemas.posts import CreatePostSchema, CommentSchema, LikePostSchema
from schemas.connections import SendConnectionSchema, RespondConnectionSchema, AIChatSchema


# ── Helpers ───────────────────────────────────────────────────────────────────

def valid(schema_cls, data: dict) -> dict:
    """Assert that load_and_validate succeeds and return the result."""
    return schema_cls.load_and_validate(data)


def invalid(schema_cls, data: dict) -> ValidationError:
    """Assert that load_and_validate raises ValidationError and return it."""
    with pytest.raises(ValidationError) as exc_info:
        schema_cls.load_and_validate(data)
    return exc_info.value


# ── SignupSchema ──────────────────────────────────────────────────────────────

class TestSignupSchema:
    def test_valid_minimal(self):
        result = valid(SignupSchema, {
            "name": "Alice",
            "email": "alice@college.edu",
            "password": "secure123",
        })
        assert result["email"] == "alice@college.edu"
        assert result["role"] == "student"   # default
        assert result["branch"] == ""        # default

    def test_valid_full(self):
        result = valid(SignupSchema, {
            "name": "Bob",
            "email": "bob@college.edu",
            "password": "password1",
            "role": "faculty",
            "branch": "ECE",
            "year": "3rd",
            "bio": "Hi there",
        })
        assert result["role"] == "faculty"

    def test_whitespace_stripped_from_name(self):
        result = valid(SignupSchema, {
            "name": "  Charlie  ",
            "email": "charlie@college.edu",
            "password": "pass123",
        })
        assert result["name"] == "Charlie"

    def test_missing_name(self):
        err = invalid(SignupSchema, {"email": "x@y.com", "password": "pass123"})
        assert "name" in err.errors

    def test_missing_email(self):
        err = invalid(SignupSchema, {"name": "XX", "password": "pass123"})
        assert "email" in err.errors

    def test_missing_password(self):
        err = invalid(SignupSchema, {"name": "XX", "email": "x@y.com"})
        assert "password" in err.errors

    def test_invalid_email_format(self):
        err = invalid(SignupSchema, {
            "name": "XX", "email": "not-an-email", "password": "pass123"
        })
        assert "email" in err.errors

    def test_password_too_short(self):
        err = invalid(SignupSchema, {
            "name": "XX", "email": "x@y.com", "password": "abc"
        })
        assert "password" in err.errors

    def test_invalid_role(self):
        err = invalid(SignupSchema, {
            "name": "XX", "email": "x@y.com", "password": "pass123",
            "role": "superuser"
        })
        assert "role" in err.errors

    def test_unknown_fields_silently_excluded(self):
        """Unknown fields must be dropped, not cause an error."""
        result = valid(SignupSchema, {
            "name": "XY", "email": "x@y.com", "password": "pass123",
            "unknown_field": "ignored",
            "another": 999,
        })
        assert "unknown_field" not in result
        assert "another" not in result


# ── LoginSchema ───────────────────────────────────────────────────────────────

class TestLoginSchema:
    def test_valid(self):
        result = valid(LoginSchema, {"email": "a@b.com", "password": "pass123"})
        assert result["email"] == "a@b.com"

    def test_missing_email(self):
        err = invalid(LoginSchema, {"password": "pass"})
        assert "email" in err.errors

    def test_missing_password(self):
        err = invalid(LoginSchema, {"email": "a@b.com"})
        assert "password" in err.errors

    def test_invalid_email(self):
        err = invalid(LoginSchema, {"email": "notanemail", "password": "pass"})
        assert "email" in err.errors

    def test_empty_payload(self):
        err = invalid(LoginSchema, {})
        assert "email" in err.errors
        assert "password" in err.errors


# ── CreatePostSchema ──────────────────────────────────────────────────────────

class TestCreatePostSchema:
    def test_valid(self):
        result = valid(CreatePostSchema, {"content": "Hello campus!"})
        assert result["content"] == "Hello campus!"

    def test_missing_content(self):
        err = invalid(CreatePostSchema, {})
        assert "content" in err.errors

    def test_content_too_long(self):
        err = invalid(CreatePostSchema, {"content": "x" * 5001})
        assert "content" in err.errors

    def test_empty_string_content(self):
        # Empty string after stripping should fail length validation
        err = invalid(CreatePostSchema, {"content": ""})
        assert "content" in err.errors


# ── CommentSchema ─────────────────────────────────────────────────────────────

class TestCommentSchema:
    def test_valid(self):
        result = valid(CommentSchema, {"post_id": 1, "content": "Nice post!"})
        assert result["post_id"] == 1
        assert result["content"] == "Nice post!"

    def test_missing_post_id(self):
        err = invalid(CommentSchema, {"content": "Nice!"})
        assert "post_id" in err.errors

    def test_missing_content(self):
        err = invalid(CommentSchema, {"post_id": 1})
        assert "content" in err.errors

    def test_comment_too_long(self):
        err = invalid(CommentSchema, {"post_id": 1, "content": "x" * 1001})
        assert "content" in err.errors


# ── LikePostSchema ────────────────────────────────────────────────────────────

class TestLikePostSchema:
    def test_valid(self):
        result = valid(LikePostSchema, {"post_id": 42})
        assert result["post_id"] == 42

    def test_missing_post_id(self):
        err = invalid(LikePostSchema, {})
        assert "post_id" in err.errors


# ── SendConnectionSchema ──────────────────────────────────────────────────────

class TestSendConnectionSchema:
    def test_valid(self):
        result = valid(SendConnectionSchema, {"user_id": 7})
        assert result["user_id"] == 7

    def test_missing_user_id(self):
        err = invalid(SendConnectionSchema, {})
        assert "user_id" in err.errors


# ── RespondConnectionSchema ───────────────────────────────────────────────────

class TestRespondConnectionSchema:
    def test_valid_accept(self):
        result = valid(RespondConnectionSchema, {"connection_id": 1, "action": "accept"})
        assert result["action"] == "accept"

    def test_valid_reject(self):
        result = valid(RespondConnectionSchema, {"connection_id": 1, "action": "reject"})
        assert result["action"] == "reject"

    def test_invalid_action(self):
        err = invalid(RespondConnectionSchema, {"connection_id": 1, "action": "ignore"})
        assert "action" in err.errors

    def test_missing_connection_id(self):
        err = invalid(RespondConnectionSchema, {"action": "accept"})
        assert "connection_id" in err.errors


# ── AIChatSchema ──────────────────────────────────────────────────────────────

class TestAIChatSchema:
    def test_valid(self):
        result = valid(AIChatSchema, {"message": "What are today's events?"})
        assert "message" in result

    def test_empty_message(self):
        err = invalid(AIChatSchema, {"message": ""})
        assert "message" in err.errors

    def test_missing_message(self):
        err = invalid(AIChatSchema, {})
        assert "message" in err.errors

    def test_message_too_long(self):
        err = invalid(AIChatSchema, {"message": "x" * 1001})
        assert "message" in err.errors
