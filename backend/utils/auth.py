"""
utils/auth.py
-------------
Purpose: Authentication/authorization decorators and JWT helpers.
         Decorators raise typed AppError subclasses rather than
         returning jsonify() directly — the centralized handler in
         app.py converts them to HTTP responses.

Depends on: core.exceptions, models.User, extensions.db, PyJWT
"""

import jwt
import uuid
import hashlib
import logging
from datetime import datetime, timezone, timedelta
from functools import wraps
from flask import request, current_app
from models import User
from extensions import db
from core.exceptions import AuthError, TokenExpiredError, ForbiddenError, NotVerifiedError, SuspendedError

logger = logging.getLogger(__name__)


def encode_auth_token(user_id: int) -> str:
    """
    Generate a signed JWT access token for the given user.

    Args:
        user_id: Primary key of the User record.

    Returns:
        Signed JWT string (HS256).

    Raises:
        ServiceError: If encoding fails unexpectedly.
    """
    payload = {
        'exp': datetime.now(timezone.utc) + timedelta(hours=2),
        'iat': datetime.now(timezone.utc),
        'sub': str(user_id)
    }
    token = jwt.encode(payload, current_app.config.get('SECRET_KEY'), algorithm='HS256')
    # PyJWT ≥2.0 returns str directly; earlier versions returned bytes
    return token if isinstance(token, str) else token.decode('utf-8')


def decode_auth_token(auth_token: str) -> int:
    """
    Decode and validate a JWT access token.

    Args:
        auth_token: The raw JWT string from the cookie.

    Returns:
        user_id (int) extracted from the 'sub' claim.

    Raises:
        TokenExpiredError: Token signature has expired.
        AuthError: Token is malformed or invalid.
    """
    try:
        payload = jwt.decode(
            auth_token,
            current_app.config.get('SECRET_KEY'),
            algorithms=['HS256']
        )
        return int(payload['sub'])
    except jwt.ExpiredSignatureError:
        raise TokenExpiredError("Your session has expired. Please log in again.")
    except jwt.InvalidTokenError as exc:
        raise AuthError(f"Invalid token: {exc}")


def generate_refresh_token() -> str:
    """Return a cryptographically random hex token for use as a refresh token."""
    return uuid.uuid4().hex


def hash_token(token: str) -> str:
    """SHA-256 hash a token for safe storage in the database."""
    return hashlib.sha256(token.encode('utf-8')).hexdigest()


def login_required(f):
    """
    Decorator: enforces authentication via HttpOnly access_token cookie.

    - Reads the JWT from the 'access_token' cookie.
    - For mutating methods (POST/PUT/PATCH/DELETE), enforces CSRF double-submit.
    - Injects `current_user` (User ORM instance) as the first argument.

    Raises:
        AuthError: Missing or invalid token.
        TokenExpiredError: Token is expired (client should attempt /refresh).
        SuspendedError: User account is suspended.
    """
    @wraps(f)
    def decorated(*args, **kwargs):
        token = request.cookies.get('access_token')
        if not token:
            auth_header = request.headers.get('Authorization')
            if auth_header and auth_header.startswith('Bearer '):
                token = auth_header.split(' ')[1]

        if not token:
            raise AuthError("Authentication required. Please log in.")

        # CSRF double-submit check for mutating methods
        if request.method not in ('GET', 'HEAD', 'OPTIONS'):
            csrf_cookie = request.cookies.get('csrf_token')
            csrf_header = request.headers.get('X-CSRF-Token')
            if not csrf_cookie or not csrf_header or csrf_cookie != csrf_header:
                raise AuthError(
                    "CSRF validation failed.",
                    error_code="csrf_invalid"
                )

        user_id = decode_auth_token(token)  # raises TokenExpiredError or AuthError
        current_user = db.session.get(User, user_id)

        if not current_user:
            raise AuthError("User account not found.")

        if current_user.is_suspended:
            raise SuspendedError(
                "Your account has been suspended. Contact support for assistance."
            )

        return f(current_user, *args, **kwargs)

    return decorated


def verified_required(f):
    """
    Decorator (to be stacked after @login_required): enforces email verification.

    Must be applied *after* login_required in the decorator stack so that
    current_user is already resolved.

    Raises:
        NotVerifiedError: Account exists but email has not been verified.
    """
    @wraps(f)
    def decorated(current_user, *args, **kwargs):
        if not current_user.is_verified:
            raise NotVerifiedError(
                "Please verify your email address before performing this action. "
                "Check your inbox or request a new verification link."
            )
        return f(current_user, *args, **kwargs)

    return decorated


def roles_required(*roles):
    """
    Decorator factory: enforces role-based access control.

    Must be stacked after @login_required.

    Args:
        *roles: Accepted role strings, e.g. roles_required('admin', 'faculty').

    Raises:
        ForbiddenError: User's role is not in the accepted set.
    """
    def decorator(f):
        @wraps(f)
        def decorated(current_user, *args, **kwargs):
            user_role = 'admin' if current_user.is_admin else (current_user.role or 'student')
            if user_role not in roles and not current_user.is_admin:
                raise ForbiddenError(
                    f"This action requires one of the following roles: {', '.join(roles)}."
                )
            return f(current_user, *args, **kwargs)
        return decorated
    return decorator
