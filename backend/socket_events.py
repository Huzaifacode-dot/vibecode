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
        print(f"Client disconnected: {request.sid}")

    @socketio.on('join_notifications')
    def handle_join_notifications(data):
        # In a real app, verify token and join a user-specific room
        pass

    @socketio.on('send_message')
    def handle_send_message(data):
        # We can echo it back or rely on the REST API to broadcast it.
        # If we use socket only, we'd save to DB here.
        # But Phase 3 says "Convert polling chat to sockets". Let's broadcast it here.
        pass
