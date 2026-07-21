"""
tests/unit/test_connection_service.py
--------------------------------------
Purpose: Unit tests for services/connection_service.py.
         Calls service functions directly — no HTTP.
         Verifies business rules: self-connections, duplicates, authorization,
         block filtering in discovery.

Fixtures (from unit/conftest.py): app, clean_db, make_user
"""

import pytest
from core.exceptions import NotFoundError, ConflictError, ValidationError
from services.connection_service import (
    send_connection_request,
    respond_to_connection,
    get_connection_status,
    get_accepted_connections,
    get_pending_received,
    discover_people,
)
from extensions import db
from models import Connection, Block


class TestSendConnectionRequest:
    def test_creates_pending_connection(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="sender@test.com")
            u2 = make_user(email="receiver@test.com")
            conn = send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            assert conn.id is not None
            assert conn.status == "pending"
            assert conn.user1_id == u1.id
            assert conn.user2_id == u2.id

    def test_creates_notification_for_target(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="notif_sender@test.com")
            u2 = make_user(email="notif_recv@test.com")
            send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            from models import Notification
            notif = Notification.query.filter_by(
                user_id=u2.id, type='connection_request'
            ).first()
            assert notif is not None
            assert u1.name in notif.content

    def test_raises_validation_error_on_self_connection(self, app, make_user):
        with app.app_context():
            user = make_user(email="self@test.com")
            with pytest.raises(ValidationError) as exc_info:
                send_connection_request(from_user_id=user.id, to_user_id=user.id)
            assert "user_id" in exc_info.value.errors

    def test_raises_not_found_for_missing_user(self, app, make_user):
        with app.app_context():
            user = make_user(email="nf@test.com")
            with pytest.raises(NotFoundError):
                send_connection_request(from_user_id=user.id, to_user_id=99999)

    def test_raises_conflict_on_duplicate_request(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="dup1@test.com")
            u2 = make_user(email="dup2@test.com")
            send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            with pytest.raises(ConflictError):
                send_connection_request(from_user_id=u1.id, to_user_id=u2.id)

    def test_raises_conflict_on_reverse_duplicate(self, app, make_user):
        """Sending a request when the other user already sent one is also a conflict."""
        with app.app_context():
            u1 = make_user(email="rev1@test.com")
            u2 = make_user(email="rev2@test.com")
            send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            with pytest.raises(ConflictError):
                send_connection_request(from_user_id=u2.id, to_user_id=u1.id)


class TestRespondToConnection:
    def _setup_pending(self, make_user):
        """Helper: create two users with a pending connection."""
        sender = make_user(email=f"rsp_sender_{id(make_user)}@test.com")
        receiver = make_user(email=f"rsp_recv_{id(make_user)}@test.com")
        conn = send_connection_request(from_user_id=sender.id, to_user_id=receiver.id)
        return sender, receiver, conn

    def test_accept_changes_status_to_accepted(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="acc_s@test.com")
            u2 = make_user(email="acc_r@test.com")
            conn = send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            updated = respond_to_connection(
                responding_user_id=u2.id, connection_id=conn.id, action="accept"
            )
            assert updated is not None
            assert updated.status == "accepted"

    def test_accept_creates_notification_for_sender(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="acc_ns@test.com")
            u2 = make_user(email="acc_nr@test.com")
            conn = send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            respond_to_connection(
                responding_user_id=u2.id, connection_id=conn.id, action="accept"
            )
            from models import Notification
            notif = Notification.query.filter_by(
                user_id=u1.id, type='connection_accepted'
            ).first()
            assert notif is not None

    def test_reject_deletes_connection(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="rej_s@test.com")
            u2 = make_user(email="rej_r@test.com")
            conn = send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            conn_id = conn.id
            result = respond_to_connection(
                responding_user_id=u2.id, connection_id=conn_id, action="reject"
            )
            assert result is None
            assert db.session.get(Connection, conn_id) is None

    def test_raises_not_found_when_wrong_user_responds(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="wr1@test.com")
            u2 = make_user(email="wr2@test.com")
            intruder = make_user(email="intruder@test.com")
            conn = send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            with pytest.raises(NotFoundError):
                respond_to_connection(
                    responding_user_id=intruder.id, connection_id=conn.id, action="accept"
                )

    def test_raises_not_found_for_missing_connection(self, app, make_user):
        with app.app_context():
            user = make_user(email="rcnf@test.com")
            with pytest.raises(NotFoundError):
                respond_to_connection(
                    responding_user_id=user.id, connection_id=99999, action="accept"
                )

    def test_raises_validation_error_on_invalid_action(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="inv1@test.com")
            u2 = make_user(email="inv2@test.com")
            conn = send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            with pytest.raises(ValidationError) as exc_info:
                respond_to_connection(
                    responding_user_id=u2.id, connection_id=conn.id, action="ignore"
                )
            assert "action" in exc_info.value.errors


class TestGetConnectionStatus:
    def test_no_connection_returns_none(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="st_none1@test.com")
            u2 = make_user(email="st_none2@test.com")
            status = get_connection_status(u1.id, u2.id)
            assert status["status"] == "none"

    def test_pending_sent_from_perspective_of_sender(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="st_s1@test.com")
            u2 = make_user(email="st_s2@test.com")
            send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            status = get_connection_status(u1.id, u2.id)
            assert status["status"] == "pending_sent"

    def test_pending_received_from_perspective_of_receiver(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="st_r1@test.com")
            u2 = make_user(email="st_r2@test.com")
            send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            status = get_connection_status(u2.id, u1.id)
            assert status["status"] == "pending_received"

    def test_accepted_after_accept(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="st_a1@test.com")
            u2 = make_user(email="st_a2@test.com")
            conn = send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            respond_to_connection(responding_user_id=u2.id, connection_id=conn.id, action="accept")
            status = get_connection_status(u1.id, u2.id)
            assert status["status"] == "accepted"


class TestDiscoverPeople:
    def test_excludes_self(self, app, make_user):
        with app.app_context():
            user = make_user(email="disc_self@test.com")
            result = discover_people(current_user_id=user.id)
            user_ids = [u["id"] for u in result["users"]]
            assert user.id not in user_ids

    def test_excludes_already_connected_users(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="disc_u1@test.com")
            u2 = make_user(email="disc_u2@test.com")
            send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            result = discover_people(current_user_id=u1.id)
            user_ids = [u["id"] for u in result["users"]]
            assert u2.id not in user_ids

    def test_excludes_blocked_users(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="disc_b1@test.com")
            blocked = make_user(email="disc_blocked@test.com")
            db.session.add(Block(blocker_id=u1.id, blocked_id=blocked.id))
            db.session.commit()
            result = discover_people(current_user_id=u1.id)
            user_ids = [u["id"] for u in result["users"]]
            assert blocked.id not in user_ids

    def test_search_filters_by_name(self, app, make_user):
        with app.app_context():
            searcher = make_user(email="searcher@test.com", name="Searcher")
            make_user(email="alice@test.com", name="Alice Wonderland")
            make_user(email="bob@test.com", name="Bob Builder")
            result = discover_people(current_user_id=searcher.id, query="Alice")
            names = [u["name"] for u in result["users"]]
            assert any("Alice" in n for n in names)
            assert all("Bob" not in n for n in names)

    def test_empty_result_when_all_connected(self, app, make_user):
        with app.app_context():
            u1 = make_user(email="all_conn1@test.com")
            u2 = make_user(email="all_conn2@test.com")
            conn = send_connection_request(from_user_id=u1.id, to_user_id=u2.id)
            # Only two users exist; both are in each other's connected set
            result = discover_people(current_user_id=u1.id)
            user_ids = [u["id"] for u in result["users"]]
            assert u2.id not in user_ids

    def test_pagination_works(self, app, make_user):
        with app.app_context():
            viewer = make_user(email="pag_viewer@test.com")
            for i in range(5):
                make_user(email=f"pag_target{i}@test.com", name=f"Target {i}")
            result = discover_people(current_user_id=viewer.id, page=1, per_page=2)
            assert len(result["users"]) == 2
            assert result["total"] == 5
            assert result["pages"] == 3
