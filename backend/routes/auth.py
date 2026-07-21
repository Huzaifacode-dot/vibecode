"""
routes/auth.py
--------------
Purpose: HTTP adapter for authentication flows (signup, login, token refresh,
         logout, email verification, password reset, profile reads).
         Routes are thin: parse input, call logic, shape output.
         All error conditions raise typed exceptions from core.exceptions.

Depends on: core.exceptions, utils.auth, models, extensions.db
Auth: Public routes use rate limiting. Protected routes use @login_required.
"""

from flask import Blueprint, request, jsonify, make_response
from werkzeug.security import generate_password_hash, check_password_hash
import uuid
import secrets
import logging
from extensions import db, limiter
from models import User, RefreshToken, Skill, Interest
from utils.auth import login_required, encode_auth_token, generate_refresh_token, hash_token
from utils.validators import validate_email, validate_password
from core.exceptions import ValidationError, AuthError, ConflictError, NotFoundError, BadRequestError, SuspendedError
from schemas.auth import SignupSchema, LoginSchema, ForgotPasswordSchema, ResetPasswordSchema, VerifyEmailSchema, UpdateSkillsSchema
from datetime import datetime, timezone, timedelta

auth_bp = Blueprint('auth', __name__)
logger = logging.getLogger(__name__)


# ── Signup ────────────────────────────────────────────────────────────────────

@auth_bp.route('/signup', methods=['POST'])
@limiter.limit("5 per minute")
def signup():
    data = SignupSchema.load_and_validate(request.get_json() or {})

    email = data['email'].lower()
    name = data['name']

    if User.query.filter_by(email=email).first():
        raise ConflictError("An account with this email already exists.")

    verification_token = secrets.token_urlsafe(32)

    new_user = User(
        name=name,
        email=email,
        password_hash=generate_password_hash(data['password']),
        branch=data.get('branch', ''),
        year=data.get('year', ''),
        role=data.get('role', 'student'),
        is_admin=(data.get('role', 'student') == 'admin'),
        bio=data.get('bio', ''),
        verification_token=verification_token,
        verification_expires=datetime.now(timezone.utc) + timedelta(days=1),
    )
    db.session.add(new_user)
    db.session.commit()

    logger.info(f"[DEV] Verification token for {email}: {verification_token}")

    return jsonify({
        "message": "Account created. Check your email to verify (or console in dev).",
        "verification_token": verification_token
    }), 201


# ── Login ─────────────────────────────────────────────────────────────────────

@auth_bp.route('/login', methods=['POST'])
@limiter.limit("5 per minute")
def login():
    data = LoginSchema.load_and_validate(request.get_json() or {})

    user = User.query.filter_by(email=data['email'].lower()).first()
    if not user or not check_password_hash(user.password_hash, data['password']):
        raise AuthError("Invalid email or password.")

    if user.is_suspended:
        raise SuspendedError("Your account has been suspended. Contact support.")

    token = encode_auth_token(user.id)
    refresh_token = generate_refresh_token()
    db.session.add(RefreshToken(
        user_id=user.id,
        token_hash=hash_token(refresh_token),
        expires_at=datetime.now(timezone.utc) + timedelta(days=7),
    ))
    db.session.commit()

    csrf_token = str(uuid.uuid4())
    resp = make_response(jsonify({"message": "Login successful.", "user": user.to_dict()}))
    resp.set_cookie('access_token', token, httponly=True, samesite='Strict', secure=False, max_age=2*60*60)
    resp.set_cookie('refresh_token', refresh_token, httponly=True, samesite='Strict', secure=False, max_age=7*24*60*60)
    resp.set_cookie('csrf_token', csrf_token, httponly=False, samesite='Strict', secure=False, max_age=7*24*60*60)
    return resp, 200


# ── Token Refresh ─────────────────────────────────────────────────────────────

@auth_bp.route('/refresh', methods=['POST'])
@limiter.limit("10 per minute")
def refresh():
    raw_refresh = request.cookies.get('refresh_token')
    if not raw_refresh:
        raise AuthError("Refresh token missing.")

    rt = RefreshToken.query.filter_by(token_hash=hash_token(raw_refresh)).first()
    if not rt or rt.is_revoked:
        raise AuthError("Invalid or revoked refresh token.", error_code="refresh_invalid")

    expires_at = rt.expires_at
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise AuthError("Refresh token expired. Please log in again.", error_code="refresh_expired")

    new_token = encode_auth_token(rt.user_id)
    csrf_token = str(uuid.uuid4())
    user = db.session.get(User, rt.user_id)

    resp = make_response(jsonify({
        "message": "Token refreshed.",
        "user": user.to_dict() if user else None,
    }))
    resp.set_cookie('access_token', new_token, httponly=True, samesite='Strict', secure=False, max_age=2*60*60)
    resp.set_cookie('csrf_token', csrf_token, httponly=False, samesite='Strict', secure=False, max_age=7*24*60*60)
    return resp, 200


# ── Logout ────────────────────────────────────────────────────────────────────

@auth_bp.route('/logout', methods=['POST'])
@login_required
def logout(current_user):
    raw_refresh = request.cookies.get('refresh_token')
    if raw_refresh:
        rt = RefreshToken.query.filter_by(
            token_hash=hash_token(raw_refresh), user_id=current_user.id
        ).first()
        if rt:
            rt.is_revoked = True
            db.session.commit()

    resp = make_response(jsonify({"message": "Logged out successfully."}))
    resp.delete_cookie('access_token')
    resp.delete_cookie('refresh_token')
    resp.delete_cookie('csrf_token')
    return resp, 200


# ── Profile ───────────────────────────────────────────────────────────────────

@auth_bp.route('/me', methods=['GET'])
@login_required
def get_me(current_user):
    return jsonify({"user": current_user.to_dict()}), 200


@auth_bp.route('/profile', methods=['GET'])
@login_required
def legacy_get_profile(current_user):
    """Legacy alias for /me — kept for frontend compatibility."""
    return jsonify({"user": current_user.to_dict()}), 200


@auth_bp.route('/user/<int:user_id>', methods=['GET'])
@login_required
def get_user_profile(current_user, user_id):
    user = db.session.get(User, user_id)
    if not user:
        raise NotFoundError("User not found.")
    return jsonify({"user": user.to_dict()}), 200


# ── Skills & Interests ────────────────────────────────────────────────────────

@auth_bp.route('/add_skills', methods=['POST'])
@login_required
def add_skills(current_user):
    data = request.get_json() or {}
    skills_list = [s.strip().lower() for s in data.get('skills', []) if s.strip()]
    interests_list = [i.strip().lower() for i in data.get('interests', []) if i.strip()]

    Skill.query.filter_by(user_id=current_user.id).delete()
    Interest.query.filter_by(user_id=current_user.id).delete()

    for name in skills_list:
        db.session.add(Skill(user_id=current_user.id, skill_name=name))
    for name in interests_list:
        db.session.add(Interest(user_id=current_user.id, interest_name=name))

    db.session.commit()
    return jsonify({"message": "Skills and interests updated.", "user": current_user.to_dict()}), 200


# ── Profile Photo ─────────────────────────────────────────────────────────────

@auth_bp.route('/upload_profile_photo', methods=['POST'])
@login_required
def upload_profile_photo(current_user):
    import os
    from flask import current_app
    from werkzeug.utils import secure_filename

    ALLOWED = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

    if 'photo' not in request.files:
        raise ValidationError("No photo file provided.", errors={"photo": ["Required."]})

    file = request.files['photo']
    if not file.filename:
        raise ValidationError("Empty filename.", errors={"photo": ["File must have a name."]})

    ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else ''
    if ext not in ALLOWED:
        raise ValidationError(
            f"File type not allowed. Accepted: {', '.join(ALLOWED)}.",
            errors={"photo": [f"Must be one of: {', '.join(ALLOWED)}."]}
        )

    filename = secure_filename(f"user_{current_user.id}_{uuid.uuid4().hex}.{ext}")
    upload_folder = current_app.config['UPLOAD_FOLDER']
    file.save(os.path.join(upload_folder, filename))

    current_user.profile_photo = f"/uploads/{filename}"
    db.session.commit()
    return jsonify({"message": "Profile photo updated.", "photo_url": current_user.profile_photo}), 200


# ── Email Verification ────────────────────────────────────────────────────────

@auth_bp.route('/verify-email', methods=['POST'])
@limiter.limit("5 per minute")
def verify_email():
    data = request.get_json() or {}
    token = data.get('token', '').strip()
    if not token:
        raise ValidationError("Verification token is required.", errors={"token": ["Required."]})

    user = User.query.filter_by(verification_token=token).first()
    if not user:
        raise BadRequestError("Invalid verification token.")

    expires_at = user.verification_expires
    if expires_at:
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            raise BadRequestError("Verification token has expired. Request a new one.")

    user.is_verified = True
    user.verification_token = None
    user.verification_expires = None
    db.session.commit()
    return jsonify({"message": "Email verified successfully. You can now log in."}), 200


# ── Password Reset ────────────────────────────────────────────────────────────

@auth_bp.route('/forgot-password', methods=['POST'])
@limiter.limit("3 per minute")
def forgot_password():
    data = request.get_json() or {}
    email = (data.get('email') or '').strip().lower()
    if not email:
        raise ValidationError("Email is required.", errors={"email": ["Required."]})

    user = User.query.filter_by(email=email).first()
    if user:
        reset_token = secrets.token_urlsafe(32)
        user.reset_token = reset_token
        user.reset_expires = datetime.now(timezone.utc) + timedelta(hours=1)
        db.session.commit()
        logger.info(f"[DEV] Password reset token for {email}: {reset_token}")

    # Always 200 to prevent email enumeration
    return jsonify({
        "message": "If that email is registered, a reset link has been sent."
    }), 200


@auth_bp.route('/reset-password', methods=['POST'])
@limiter.limit("3 per minute")
def reset_password():
    data = request.get_json() or {}

    missing = [f for f in ('token', 'new_password') if not data.get(f)]
    if missing:
        raise ValidationError(
            f"Missing required fields: {', '.join(missing)}.",
            errors={f: ["Required."] for f in missing}
        )

    new_password = data['new_password']
    if not validate_password(new_password):
        raise ValidationError(
            "Password too short.",
            errors={"new_password": ["Must be at least 6 characters."]}
        )

    user = User.query.filter_by(reset_token=data['token']).first()
    if not user:
        raise BadRequestError("Invalid reset token.")

    expires_at = user.reset_expires
    if expires_at:
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            raise BadRequestError("Reset token has expired. Request a new one.")

    user.password_hash = generate_password_hash(new_password)
    user.reset_token = None
    user.reset_expires = None
    db.session.commit()
    return jsonify({"message": "Password reset successfully."}), 200
