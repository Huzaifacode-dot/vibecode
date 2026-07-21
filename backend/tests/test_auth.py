"""
tests/test_auth.py
------------------
Purpose: Integration tests for the auth blueprint.
         Tests verify HTTP contracts, not internal implementation.
         Updated to match the typed-exception response envelope
         (error_code field, improved status codes, better messages).
"""

import json


def test_signup_success(client, signup_helper):
    res = signup_helper("John Doe", "john@college.edu", "password123")
    assert res.status_code == 201
    data = res.get_json()
    assert "message" in data
    # New message says "Account created"
    assert "created" in data['message'].lower() or "registered" in data['message'].lower()


def test_signup_missing_fields(client):
    res = client.post('/api/v1/signup', json={})
    assert res.status_code == 400
    data = res.get_json()
    assert "message" in data
    # Typed exception returns error_code
    assert data.get('error_code') == 'validation_error'
    # Field-level errors returned
    assert 'errors' in data


def test_signup_duplicate_email(client, signup_helper):
    signup_helper("John Doe", "dup@college.edu", "password123")
    res = signup_helper("Jane Doe", "dup@college.edu", "password123")
    # Now correctly 409 Conflict, not 400
    assert res.status_code == 409
    data = res.get_json()
    assert data.get('error_code') == 'conflict'


def test_login_success(client, signup_helper, login_helper):
    signup_helper("John Doe", "john2@college.edu", "password123")
    res = login_helper("john2@college.edu", "password123")
    assert res.status_code == 200
    data = res.get_json()
    assert client.get_cookie('access_token') is not None
    assert client.get_cookie('refresh_token') is not None
    assert data["user"]["email"] == "john2@college.edu"


def test_login_failure(client, signup_helper, login_helper):
    signup_helper("John Doe", "john3@college.edu", "password123")
    res = login_helper("john3@college.edu", "wrong_password")
    assert res.status_code == 401
    data = res.get_json()
    assert "Invalid email or password" in data['message']
    assert data.get('error_code') == 'authentication_error'


def test_get_profile_authenticated(client, auth_headers):
    headers = auth_headers("john4@college.edu", "password123")
    res = client.get('/api/v1/me', headers=headers)
    assert res.status_code == 200
    assert res.get_json()['user']['email'] == "john4@college.edu"


def test_get_profile_unauthenticated(client):
    res = client.get('/api/v1/me')
    assert res.status_code == 401
    data = res.get_json()
    # New exception-based message
    assert data.get('error_code') == 'authentication_error'
    assert 'message' in data


def test_refresh_token(client, signup_helper, login_helper):
    signup_helper("Refresh User", "refresh@college.edu", "password123")
    login_helper("refresh@college.edu", "password123")
    assert client.get_cookie('refresh_token') is not None

    csrf_token = client.get_cookie('csrf_token').value
    refresh_res = client.post('/api/v1/refresh', headers={'X-CSRF-Token': csrf_token})
    assert refresh_res.status_code == 200
    assert client.get_cookie('access_token') is not None


def test_logout(client, signup_helper, login_helper):
    signup_helper("Logout User", "logout@college.edu", "password123")
    login_helper("logout@college.edu", "password123")
    csrf_token = client.get_cookie('csrf_token').value

    logout_res = client.post('/api/v1/logout', headers={"X-CSRF-Token": csrf_token})
    assert logout_res.status_code == 200

    # After logout, refresh token is revoked — refresh should return 401
    refresh_res = client.post('/api/v1/refresh', headers={"X-CSRF-Token": csrf_token})
    assert refresh_res.status_code == 401


def test_email_verification_and_posting(client, signup_helper, login_helper):
    from models import User

    client.post('/api/v1/signup', json={
        "name": "Verify User",
        "email": "verify@college.edu",
        "password": "password123",
        "role": "student"
    })
    user = User.query.filter_by(email="verify@college.edu").first()
    token = user.verification_token
    assert user.is_verified is False

    login_helper("verify@college.edu", "password123")
    csrf_token = client.get_cookie('csrf_token').value

    # Unverified user cannot post
    post_res = client.post(
        '/api/v1/create_post',
        json={"content": "Hello!"},
        headers={"X-CSRF-Token": csrf_token}
    )
    assert post_res.status_code == 403
    data = post_res.get_json()
    assert data.get('error_code') == 'account_not_verified'

    # Verify email
    verify_res = client.post('/api/v1/verify-email', json={"token": token})
    assert verify_res.status_code == 200

    # Verified user can now post
    post_res = client.post(
        '/api/v1/create_post',
        json={"content": "Hello!"},
        headers={"X-CSRF-Token": csrf_token}
    )
    assert post_res.status_code == 201


def test_password_reset(client, signup_helper, login_helper):
    from models import User

    signup_helper("Reset User", "reset@college.edu", "password123")

    forgot_res = client.post('/api/v1/forgot-password', json={"email": "reset@college.edu"})
    assert forgot_res.status_code == 200

    user = User.query.filter_by(email="reset@college.edu").first()
    reset_token = user.reset_token
    assert reset_token is not None

    reset_res = client.post('/api/v1/reset-password', json={
        "token": reset_token,
        "new_password": "newpassword123"
    })
    assert reset_res.status_code == 200

    login_fail = login_helper("reset@college.edu", "password123")
    assert login_fail.status_code == 401

    login_success = login_helper("reset@college.edu", "newpassword123")
    assert login_success.status_code == 200
