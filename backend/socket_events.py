from flask import request
from flask_socketio import join_room, leave_room
from utils.auth import verified_required

def register_socket_events(socketio):
    @socketio.on('connect')
    def handle_connect():
        print(f"Client connected: {request.sid}")

    @socketio.on('disconnect')
    def handle_disconnect():
        print(f"Client disconnected: {request.sid}")

    @socketio.on('join_user_room')
    def handle_join_user_room(data):
        # The frontend will emit 'join_user_room' with their user_id after logging in.
        user_id = data.get('user_id')
        if user_id:
            room = f"user_{user_id}"
            join_room(room)
            print(f"Client {request.sid} joined room {room}")

    @socketio.on('join_notifications')
    def handle_join_notifications(data):
        # In a real app, verify token and join a user-specific room
        pass

    @socketio.on('typing')
    def handle_typing(data):
        receiver_id = data.get('receiver_id')
        sender_id = data.get('sender_id')
        if receiver_id and sender_id:
            socketio.emit('user_typing', {'sender_id': sender_id}, to=f"user_{receiver_id}")

    @socketio.on('stop_typing')
    def handle_stop_typing(data):
        receiver_id = data.get('receiver_id')
        sender_id = data.get('sender_id')
        if receiver_id and sender_id:
            socketio.emit('user_stop_typing', {'sender_id': sender_id}, to=f"user_{receiver_id}")
            
    @socketio.on('message_read')
    def handle_message_read(data):
        receiver_id = data.get('receiver_id')
        sender_id = data.get('sender_id')
        message_id = data.get('message_id')
        if receiver_id and sender_id:
            socketio.emit('message_read_receipt', {'sender_id': sender_id, 'message_id': message_id}, to=f"user_{receiver_id}")
