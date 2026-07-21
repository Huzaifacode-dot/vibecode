"""
schemas/auth.py
---------------
Purpose: Request schemas for auth endpoints (signup, login, password reset).
         Provides declarative field-level validation with clear error messages.

Depends on: schemas.base, marshmallow
"""

import re
from marshmallow import fields, validate, validates, ValidationError

from schemas.base import BaseSchema


_EMAIL_RE = re.compile(r'^[^\s@]+@[^\s@]+\.[^\s@]+$')
_ALLOWED_ROLES = {'student', 'faculty', 'admin'}


class SignupSchema(BaseSchema):
    """
    Validates POST /signup payload.

    Fields:
        name (str, required): Display name, 2–100 chars.
        email (str, required): Valid email address.
        password (str, required): At least 6 characters.
        branch (str, optional): Academic branch/department.
        year (str, optional): Academic year label.
        role (str, optional): One of student/faculty/admin. Defaults to 'student'.
        bio (str, optional): Short biography, max 500 chars.
    """
    name = fields.Str(
        required=True,
        validate=validate.Length(min=2, max=100, error="Name must be between 2 and 100 characters."),
        error_messages={"required": "Name is required."}
    )
    email = fields.Email(
        required=True,
        error_messages={"required": "Email is required.", "invalid": "Enter a valid email address."}
    )
    password = fields.Str(
        required=True,
        load_only=True,
        validate=validate.Length(min=6, error="Password must be at least 6 characters."),
        error_messages={"required": "Password is required."}
    )
    branch = fields.Str(load_default='', validate=validate.Length(max=100))
    year = fields.Str(load_default='', validate=validate.Length(max=50))
    role = fields.Str(
        load_default='student',
        validate=validate.OneOf(_ALLOWED_ROLES, error=f"Role must be one of: {', '.join(_ALLOWED_ROLES)}.")
    )
    bio = fields.Str(load_default='', validate=validate.Length(max=500))


class LoginSchema(BaseSchema):
    """
    Validates POST /login payload.

    Fields:
        email (str, required): Registered email address.
        password (str, required): Account password.
    """
    email = fields.Email(
        required=True,
        error_messages={"required": "Email is required.", "invalid": "Enter a valid email address."}
    )
    password = fields.Str(
        required=True,
        load_only=True,
        error_messages={"required": "Password is required."}
    )


class ForgotPasswordSchema(BaseSchema):
    """Validates POST /forgot-password payload."""
    email = fields.Email(
        required=True,
        error_messages={"required": "Email is required.", "invalid": "Enter a valid email address."}
    )


class ResetPasswordSchema(BaseSchema):
    """Validates POST /reset-password payload."""
    token = fields.Str(required=True, error_messages={"required": "Reset token is required."})
    new_password = fields.Str(
        required=True,
        load_only=True,
        validate=validate.Length(min=6, error="Password must be at least 6 characters."),
        error_messages={"required": "New password is required."}
    )


class VerifyEmailSchema(BaseSchema):
    """Validates POST /verify-email payload."""
    token = fields.Str(required=True, error_messages={"required": "Verification token is required."})


class UpdateSkillsSchema(BaseSchema):
    """Validates POST /add_skills payload."""
    skills = fields.List(fields.Str(), load_default=[])
    interests = fields.List(fields.Str(), load_default=[])
