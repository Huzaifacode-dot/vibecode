import sys
import os
import pytest

# Add backend directory to path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from app import create_app
from extensions import db
from models import User

@pytest.fixture
def app():
    app = create_app('test')
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

@pytest.fixture
def signup_helper(client):
    def _signup(name, email, password, role='student'):
        res = client.post('/api/v1/signup', json={
            "name": name,
            "email": email,
            "password": password,
            "role": role
        })
        # Auto-verify users in tests to prevent 403 on interactions
        if res.status_code == 201:
            from models import User
            from extensions import db
            user = User.query.filter_by(email=email).first()
            if user:
                user.is_verified = True
                db.session.commit()
        return res
    return _signup

@pytest.fixture
def login_helper(client):
    def _login(email, password):
        return client.post('/api/v1/login', json={
            "email": email,
            "password": password
        })
    return _login

@pytest.fixture
def auth_headers(client, signup_helper, login_helper):
    def _headers(email, password, name="Test User", role="student"):
        signup_helper(name, email, password, role)
        res = login_helper(email, password)
        csrf_cookie = client.get_cookie('csrf_token')
        csrf_token = csrf_cookie.value if csrf_cookie else None
        return {'X-CSRF-Token': csrf_token} if csrf_token else {}
    return _headers
