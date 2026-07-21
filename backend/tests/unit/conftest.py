"""
tests/unit/conftest.py
----------------------
Purpose: Fixtures for unit tests that call service functions directly,
         bypassing the HTTP layer entirely.

Key fixtures:
  app_ctx   — yields an active Flask app context (db available, no HTTP)
  db_sess   — clean db session, rolls back after each test
  make_user — factory that creates a persisted, verified User record
  make_post — factory that creates a persisted Post record
"""

import sys
import os
import pytest

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')))

from app import create_app
from extensions import db as _db
from werkzeug.security import generate_password_hash


@pytest.fixture(scope='module')
def app():
    """Module-scoped app — created once per test module for speed."""
    application = create_app('test')
    with application.app_context():
        _db.create_all()
        yield application
        _db.session.remove()
        _db.drop_all()


@pytest.fixture(autouse=True)
def clean_db(app):
    """
    Roll back all DB changes after every single test.
    This keeps tests fully isolated without recreating the schema.
    """
    with app.app_context():
        yield
        _db.session.rollback()
        # Truncate all tables for a clean slate
        for table in reversed(_db.metadata.sorted_tables):
            _db.session.execute(table.delete())
        _db.session.commit()


@pytest.fixture
def make_user(app):
    """
    Factory fixture: creates and commits a User.

    Usage:
        user = make_user(email="a@b.com", name="Alice")
        user = make_user(is_admin=True)
    """
    def _make(
        email="test@college.edu",
        name="Test User",
        password="password123",
        role="student",
        is_verified=True,
        is_admin=False,
        is_suspended=False,
        branch="CS",
        year="2nd",
    ):
        from models import User
        user = User(
            name=name,
            email=email,
            password_hash=generate_password_hash(password),
            role=role,
            is_verified=is_verified,
            is_admin=is_admin,
            is_suspended=is_suspended,
            branch=branch,
            year=year,
        )
        _db.session.add(user)
        _db.session.commit()
        return user

    return _make


@pytest.fixture
def make_post(app, make_user):
    """
    Factory fixture: creates and commits a Post.

    Usage:
        post = make_post(user_id=user.id, content="Hello!")
    """
    def _make(user_id=None, content="Test post content", image_url=None):
        from models import Post, User
        if user_id is None:
            # Create a throwaway user if none supplied
            u = make_user(email=f"postowner_{id(content)}@test.com")
            user_id = u.id
        post = Post(user_id=user_id, content=content, image_url=image_url)
        _db.session.add(post)
        _db.session.commit()
        return post

    return _make
