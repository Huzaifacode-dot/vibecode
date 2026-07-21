"""
services/connection_service.py
------------------------------
Purpose: Business logic for the connection/friend system.
         Handles send, respond, discovery, and status queries.
         Notifies target users via Notification records.

Depends on: models, extensions.db, core.exceptions
"""

import logging
from sqlalchemy import or_, and_, select, func
from extensions import db
from models import Connection, User, Notification, Block
from core.exceptions import NotFoundError, ConflictError, ValidationError, ForbiddenError

logger = logging.getLogger(__name__)


def send_connection_request(from_user_id: int, to_user_id: int) -> Connection:
    """
    Send a connection request from one user to another.

    Args:
        from_user_id: The requesting user.
        to_user_id: The target user.

    Returns:
        The newly created Connection (status='pending').

    Raises:
        ValidationError: Self-connection attempt.
        NotFoundError: Target user does not exist.
        ConflictError: A connection already exists in any direction.
    """
    if from_user_id == to_user_id:
        raise ValidationError(
            "You cannot send a connection request to yourself.",
            errors={"user_id": ["Must not be your own ID."]}
        )

    target = db.session.get(User, to_user_id)
    if not target:
        raise NotFoundError("User not found.")

    existing = Connection.query.filter(
        or_(
            and_(Connection.user1_id == from_user_id, Connection.user2_id == to_user_id),
            and_(Connection.user1_id == to_user_id, Connection.user2_id == from_user_id),
        )
    ).first()

    if existing:
        raise ConflictError(f"Connection already exists (status: {existing.status}).")

    conn = Connection(user1_id=from_user_id, user2_id=to_user_id, status='pending')
    db.session.add(conn)
    db.session.flush()

    # Notify target
    sender = db.session.get(User, from_user_id)
    db.session.add(Notification(
        user_id=to_user_id,
        sender_id=from_user_id,
        type='connection_request',
        content=f"{sender.name if sender else 'Someone'} sent you a connection request.",
        related_id=conn.id,
    ))
    db.session.commit()
    logger.info(f"Connection request: user {from_user_id} → user {to_user_id}")
    return conn


def respond_to_connection(responding_user_id: int, connection_id: int, action: str) -> Connection:
    """
    Accept or reject an incoming connection request.

    Args:
        responding_user_id: The user responding (must be user2_id of the connection).
        connection_id: The Connection record to respond to.
        action: 'accept' or 'reject'.

    Returns:
        The updated Connection (on accept) or None (on reject).

    Raises:
        NotFoundError: Connection not found or user is not the target.
        ValidationError: action is neither 'accept' nor 'reject'.
    """
    if action not in ('accept', 'reject'):
        raise ValidationError("action must be 'accept' or 'reject'.", errors={"action": ["Invalid value."]})

    conn = db.session.get(Connection, connection_id)
    if not conn or conn.user2_id != responding_user_id:
        raise NotFoundError("Connection request not found.")

    if action == 'accept':
        conn.status = 'accepted'
        # Notify the sender
        responder = db.session.get(User, responding_user_id)
        db.session.add(Notification(
            user_id=conn.user1_id,
            sender_id=responding_user_id,
            type='connection_accepted',
            content=f"{responder.name if responder else 'Someone'} accepted your connection request.",
            related_id=conn.id,
        ))
        db.session.commit()
        return conn
    else:
        db.session.delete(conn)
        db.session.commit()
        return None


def get_connection_status(user_id: int, other_user_id: int) -> dict:
    """
    Check the connection status between two users.

    Returns:
        {"status": "none" | "pending_sent" | "pending_received" | "accepted"}
    """
    conn = Connection.query.filter(
        or_(
            and_(Connection.user1_id == user_id, Connection.user2_id == other_user_id),
            and_(Connection.user1_id == other_user_id, Connection.user2_id == user_id),
        )
    ).first()

    if not conn:
        return {"status": "none"}
    if conn.status == 'accepted':
        return {"status": "accepted"}
    if conn.user1_id == user_id:
        return {"status": "pending_sent"}
    return {"status": "pending_received"}


def get_accepted_connections(user_id: int) -> list[User]:
    """Return User objects for all accepted connections of user_id."""
    conns = Connection.query.filter(
        or_(Connection.user1_id == user_id, Connection.user2_id == user_id),
        Connection.status == 'accepted'
    ).all()
    friend_ids = [
        c.user2_id if c.user1_id == user_id else c.user1_id
        for c in conns
    ]
    return User.query.filter(User.id.in_(friend_ids)).all()


def get_pending_received(user_id: int) -> list[dict]:
    """Return pending incoming connection requests with sender info."""
    pending = Connection.query.filter_by(user2_id=user_id, status='pending').all()
    result = []
    for conn in pending:
        sender = db.session.get(User, conn.user1_id)
        if sender:
            info = sender.to_dict()
            info['connection_id'] = conn.id
            result.append(info)
    return result


def discover_people(current_user_id: int, query: str = '', page: int = 1, per_page: int = 20) -> dict:
    """
    Return users not yet connected to current_user, optionally filtered by
    a search query on name or branch.

    Args:
        current_user_id: Requesting user's ID.
        query: Optional text search string.
        page: 1-indexed page number.
        per_page: Items per page (max 50).

    Returns:
        {users: [...], total: int, page: int, pages: int}
    """
    per_page = min(per_page, 50)

    # IDs already connected (any direction, any status)
    connected_ids_q = Connection.query.filter(
        or_(Connection.user1_id == current_user_id, Connection.user2_id == current_user_id)
    ).with_entities(Connection.user1_id, Connection.user2_id).all()
    excluded = {current_user_id}
    for u1, u2 in connected_ids_q:
        excluded.add(u1)
        excluded.add(u2)

    # IDs who blocked current_user or whom current_user blocked
    blocked = db.session.scalars(
        select(Block.blocked_id).where(Block.blocker_id == current_user_id)
    ).all()
    blockers = db.session.scalars(
        select(Block.blocker_id).where(Block.blocked_id == current_user_id)
    ).all()
    excluded.update(blocked)
    excluded.update(blockers)

    q = User.query.filter(~User.id.in_(excluded))
    if query:
        q = q.filter(
            User.name.ilike(f'%{query}%') | User.branch.ilike(f'%{query}%')
        )

    total = q.count()
    users = q.offset((page - 1) * per_page).limit(per_page).all()
    return {
        "users": [u.to_dict() for u in users],
        "total": total,
        "page": page,
        "pages": (total + per_page - 1) // per_page if total else 0,
    }
