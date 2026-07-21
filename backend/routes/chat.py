from flask import Blueprint, request, jsonify
from extensions import db
from models import Message, User
from utils.auth import login_required
from utils.validators import validate_pagination, require_fields

chat_bp = Blueprint('chat', __name__)

@chat_bp.route('/chat', methods=['POST'])
@login_required
def send_message(current_user):
    data = request.get_json() or {}
    
    missing = require_fields(data, ['receiver_id', 'content'])
    if missing:
        return jsonify({"message": f"Missing fields: {', '.join(missing)}"}), 400
        
    receiver_id = data.get('receiver_id')
    content = data.get('content')
    
    receiver = db.session.get(User, receiver_id)
    if not receiver:
        return jsonify({"message": "Receiver not found"}), 404
        
    new_msg = Message(
        sender_id=current_user.id,
        receiver_id=receiver_id,
        content=content
    )
    db.session.add(new_msg)
    db.session.commit()
    
    # Emit socket event
    from flask import current_app
    if 'socketio' in current_app.extensions:
        current_app.extensions['socketio'].emit('receive_message', new_msg.to_dict(), to=f"user_{receiver_id}")
        
    return jsonify({"message": "Message sent", "data": new_msg.to_dict()}), 201

@chat_bp.route('/chat/<int:user_id>', methods=['GET'])
@login_required
def get_chat(current_user, user_id):
    # Verify the other user exists
    other_user = db.session.get(User, user_id)
    if not other_user:
        return jsonify({"message": "User not found"}), 404
        
    cursor = request.args.get('cursor')
    limit = int(request.args.get('limit', 20))
    limit = min(max(limit, 1), 100)
    
    query = Message.query.filter(
        ((Message.sender_id == current_user.id) & (Message.receiver_id == user_id)) |
        ((Message.sender_id == user_id) & (Message.receiver_id == current_user.id))
    ).order_by(Message.timestamp.desc(), Message.id.desc())
    
    from utils.pagination import decode_cursor, encode_cursor
    if cursor:
        dt, row_id = decode_cursor(cursor)
        if dt and row_id:
            query = query.filter(
                db.or_(
                    Message.timestamp < dt,
                    db.and_(Message.timestamp == dt, Message.id < row_id)
                )
            )
            
    # Fetch limit + 1 to determine if there are more
    rows = query.limit(limit + 1).all()
    
    has_more = len(rows) > limit
    if has_more:
        rows = rows[:-1]
        
    next_cursor = None
    if rows:
        last_msg = rows[-1]
        next_cursor = encode_cursor(last_msg.timestamp, last_msg.id)
    
    # Reverse so they appear chronologically in output
    messages = [m.to_dict() for m in rows]
    messages.reverse()
    
    # Mark messages sent by other user to current user as read
    unread_messages = Message.query.filter_by(sender_id=user_id, receiver_id=current_user.id, is_read=False).all()
    for msg in unread_messages:
        msg.is_read = True
    db.session.commit()
    
    return jsonify({
        "messages": messages,
        "next_cursor": next_cursor,
        "has_more": has_more,
        "limit": limit
    }), 200

@chat_bp.route('/recent_chats', methods=['GET'])
@login_required
def get_recent_chats(current_user):
    # Fetch all messages where current user is sender or receiver
    messages = Message.query.filter(
        (Message.sender_id == current_user.id) | (Message.receiver_id == current_user.id)
    ).order_by(Message.timestamp.desc()).all()
    
    # Group by the other person
    chat_dict = {}
    for msg in messages:
        other_id = msg.receiver_id if msg.sender_id == current_user.id else msg.sender_id
        if other_id not in chat_dict:
            other_user = db.session.get(User, other_id)
            if other_user:
                chat_dict[other_id] = {
                    "other_user_id": other_user.id,
                    "other_user_name": other_user.name,
                    "other_user_photo": other_user.profile_photo,
                    "latest_message": msg.content,
                    "timestamp": msg.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
                    "is_unread": msg.is_read == False and msg.receiver_id == current_user.id
                }
                
    return jsonify({"recent_chats": list(chat_dict.values())}), 200
