"""
Tests for Connections blueprint and AI Assistant blueprint
"""
import pytest
from app import create_app
from extensions import db as _db
from models import User
from werkzeug.security import generate_password_hash


@pytest.fixture(scope='module')
def app():
    app = create_app('test')
    with app.app_context():
        _db.create_all()
        yield app
        _db.drop_all()


@pytest.fixture(scope='module')
def client(app):
    return app.test_client()


def make_verified_user(app, email, name, password="password123"):
    with app.app_context():
        u = User(
            name=name, email=email,
            password_hash=generate_password_hash(password),
            branch="CS", year="2nd Year",
            is_verified=True
        )
        _db.session.add(u)
        _db.session.commit()
        return u.id


def login(client, email, password="password123"):
    client.post('/api/v1/login', json={"email": email, "password": password})
    cookie = client.get_cookie('csrf_token')
    return {"X-CSRF-Token": cookie.value if cookie else ''}


class TestConnections:
    def test_discover_people(self, app, client):
        uid1 = make_verified_user(app, "conn_user1@college.edu", "ConnUser One")
        uid2 = make_verified_user(app, "conn_user2@college.edu", "ConnUser Two")
        headers = login(client, "conn_user1@college.edu")
        res = client.get('/api/v1/connections/people', headers=headers)
        assert res.status_code == 200
        data = res.get_json()
        assert 'people' in data

    def test_send_connection_request(self, app, client):
        uid1 = make_verified_user(app, "sender@college.edu", "Sender User")
        uid2 = make_verified_user(app, "receiver@college.edu", "Receiver User")
        headers = login(client, "sender@college.edu")
        res = client.post('/api/v1/connections/send', json={"user_id": uid2}, headers=headers)
        assert res.status_code == 201
        assert "sent" in res.get_json()["message"].lower()

    def test_pending_requests(self, app, client):
        headers = login(client, "receiver@college.edu")
        res = client.get('/api/v1/connections/pending', headers=headers)
        assert res.status_code == 200
        data = res.get_json()
        assert 'pending_requests' in data
        assert len(data['pending_requests']) >= 1

    def test_accept_connection(self, app, client):
        # Get pending connection ID
        headers_recv = login(client, "receiver@college.edu")
        pending = client.get('/api/v1/connections/pending', headers=headers_recv).get_json()
        conn_id = pending['pending_requests'][0]['connection_id']
        res = client.post('/api/v1/connections/respond',
                         json={"connection_id": conn_id, "action": "accept"},
                         headers=headers_recv)
        assert res.status_code == 200
        assert "accept" in res.get_json()["message"].lower()

    def test_list_connections(self, app, client):
        headers = login(client, "receiver@college.edu")
        res = client.get('/api/v1/connections/list', headers=headers)
        assert res.status_code == 200
        data = res.get_json()
        assert 'connections' in data

    def test_connection_status(self, app, client):
        # Find sender's ID
        with app.app_context():
            sender = User.query.filter_by(email="sender@college.edu").first()
            sender_id = sender.id
        headers = login(client, "receiver@college.edu")
        res = client.get(f'/api/v1/connections/status/{sender_id}', headers=headers)
        assert res.status_code == 200
        assert res.get_json()['status'] == 'accepted'

    def test_duplicate_connection_rejected(self, app, client):
        # Try sending another request to receiver
        with app.app_context():
            recv = User.query.filter_by(email="receiver@college.edu").first()
            recv_id = recv.id
        headers = login(client, "sender@college.edu")
        res = client.post('/api/v1/connections/send', json={"user_id": recv_id}, headers=headers)
        # 409 = already connected; 400 = rate limit hit (both mean can't proceed)
        assert res.status_code in (409, 400, 429)


class TestAIAssistant:
    def test_ai_chat_hello(self, app, client):
        make_verified_user(app, "ai_user@college.edu", "AI Test User")
        headers = login(client, "ai_user@college.edu")
        res = client.post('/api/v1/ai/chat', json={"message": "hello"}, headers=headers)
        assert res.status_code == 200
        data = res.get_json()
        assert 'response' in data
        assert len(data['response']) > 10

    def test_ai_chat_attendance(self, app, client):
        headers = login(client, "ai_user@college.edu")
        res = client.post('/api/v1/ai/chat', json={"message": "tell me about attendance"}, headers=headers)
        assert res.status_code == 200
        assert 'response' in res.get_json()

    def test_ai_chat_fallback(self, app, client):
        headers = login(client, "ai_user@college.edu")
        res = client.post('/api/v1/ai/chat', json={"message": "xyzzy random nonsense"}, headers=headers)
        assert res.status_code == 200
        data = res.get_json()
        assert 'response' in data  # Should still return fallback

    def test_ai_chat_empty_message(self, app, client):
        headers = login(client, "ai_user@college.edu")
        res = client.post('/api/v1/ai/chat', json={"message": ""}, headers=headers)
        assert res.status_code == 400
