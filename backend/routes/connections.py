"""
routes/connections.py
---------------------
Purpose: HTTP adapter for the connection/friend system.
         Routes call connection_service and return shaped JSON.
         All business logic lives in services/connection_service.py.

Depends on: services.connection_service, schemas.connections, utils.auth
Auth: All endpoints require @login_required.
"""

from flask import Blueprint, request, jsonify, current_app
from extensions import db
from models import Connection, User
from utils.auth import login_required
from utils.validators import validate_pagination
from core.exceptions import ValidationError, NotFoundError
from schemas.connections import SendConnectionSchema, RespondConnectionSchema
from services.connection_service import (
    send_connection_request,
    respond_to_connection,
    get_connection_status,
    get_accepted_connections,
    get_pending_received,
    discover_people as svc_discover_people,
)
from sqlalchemy import or_

connections_bp = Blueprint('connections', __name__)


@connections_bp.route('/send', methods=['POST'])
@login_required
def send_request(current_user):
    """
    POST /api/v1/connections/send
    Auth: login_required
    Body: {user_id: int}
    """
    data = SendConnectionSchema.load_and_validate(request.get_json() or {})
    conn = send_connection_request(from_user_id=current_user.id, to_user_id=data['user_id'])

    # Emit real-time notification
    socketio = current_app.extensions.get('socketio')
    if socketio:
        from models import Notification
        notif = Notification.query.filter_by(
            user_id=data['user_id'], sender_id=current_user.id, type='connection_request'
        ).order_by(Notification.created_at.desc()).first()
        if notif:
            socketio.emit('new_notification', notif.to_dict(), to=f"user_{data['user_id']}")

    return jsonify({"message": "Connection request sent.", "connection_id": conn.id}), 201


@connections_bp.route('/respond', methods=['POST'])
@login_required
def respond(current_user):
    """
    POST /api/v1/connections/respond
    Auth: login_required
    Body: {connection_id: int, action: 'accept'|'reject'}
    """
    data = RespondConnectionSchema.load_and_validate(request.get_json() or {})
    conn = respond_to_connection(
        responding_user_id=current_user.id,
        connection_id=data['connection_id'],
        action=data['action'],
    )

    # Emit real-time notification on accept
    if conn and data['action'] == 'accept':
        socketio = current_app.extensions.get('socketio')
        if socketio:
            from models import Notification
            notif = Notification.query.filter_by(
                user_id=conn.user1_id, sender_id=current_user.id, type='connection_accepted'
            ).order_by(Notification.created_at.desc()).first()
            if notif:
                socketio.emit('new_notification', notif.to_dict(), to=f"user_{conn.user1_id}")

    return jsonify({"message": f"Connection {data['action']}ed."}), 200


@connections_bp.route('/list', methods=['GET'])
@login_required
def list_connections(current_user):
    """
    GET /api/v1/connections/list
    Auth: login_required
    Returns all accepted connections for the current user.
    """
    page, per_page = validate_pagination(default_page=1, default_per_page=20, max_per_page=50)
    conns = Connection.query.filter(
        or_(Connection.user1_id == current_user.id, Connection.user2_id == current_user.id),
        Connection.status == 'accepted'
    ).all()

    result = []
    for c in conns:
        friend_id = c.user2_id if c.user1_id == current_user.id else c.user1_id
        friend = db.session.get(User, friend_id)
        if friend:
            result.append({
                "connection_id": c.id,
                "user_id": friend.id,
                "name": friend.name,
                "branch": friend.branch,
                "year": friend.year,
                "profile_photo": friend.profile_photo,
                "skills": [s.skill_name for s in friend.skills],
            })

    return jsonify({"connections": result, "total": len(result)}), 200


@connections_bp.route('/pending', methods=['GET'])
@login_required
def pending_requests(current_user):
    """
    GET /api/v1/connections/pending
    Auth: login_required
    Returns incoming pending connection requests.
    """
    result = get_pending_received(current_user.id)
    return jsonify({"pending_requests": result}), 200


@connections_bp.route('/status/<int:user_id>', methods=['GET'])
@login_required
def connection_status(current_user, user_id):
    """
    GET /api/v1/connections/status/<user_id>
    Auth: login_required
    Returns connection status with the given user.
    """
    status = get_connection_status(current_user.id, user_id)
    # Also include connection_id if one exists
    conn = Connection.query.filter(
        or_(
            (Connection.user1_id == current_user.id) & (Connection.user2_id == user_id),
            (Connection.user1_id == user_id) & (Connection.user2_id == current_user.id),
        )
    ).first()
    return jsonify({
        **status,
        "connection_id": conn.id if conn else None,
        "initiated_by_me": (conn.user1_id == current_user.id) if conn else None,
    }), 200


@connections_bp.route('/people', methods=['GET'])
@login_required
def discover_people(current_user):
    """
    GET /api/v1/connections/people?q=<query>&page=<n>
    Auth: login_required
    Returns users not yet connected to current user, filterable by name/branch.
    """
    page, per_page = validate_pagination(default_page=1, default_per_page=20, max_per_page=50)
    q = request.args.get('q', '').strip()
    result = svc_discover_people(
        current_user_id=current_user.id, query=q, page=page, per_page=per_page
    )
    return jsonify({"people": result['users'], **{k: v for k, v in result.items() if k != 'users'}}), 200
