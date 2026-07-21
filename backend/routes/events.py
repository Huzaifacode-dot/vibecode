from flask import Blueprint, request, jsonify
from extensions import db
from models import Event, EventParticipant, User
from utils.auth import login_required, roles_required
from utils.validators import validate_pagination, require_fields

events_bp = Blueprint('events', __name__)

@events_bp.route('/events', methods=['GET'])
def get_events():
    page, per_page = validate_pagination(default_page=1, default_per_page=10, max_per_page=50)
    
    pagination = Event.query.order_by(Event.id.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    
    return jsonify({
        "events": [e.to_dict() for e in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
        "per_page": pagination.per_page
    }), 200

@events_bp.route('/create_event', methods=['POST'])
@roles_required('faculty', 'admin')
def create_event(current_user):
    data = request.get_json() or {}
    
    missing = require_fields(data, ['title', 'description', 'date'])
    if missing:
        return jsonify({"message": f"Missing fields: {', '.join(missing)}"}), 400
        
    new_event = Event(
        creator_id=current_user.id,
        title=data.get('title'),
        description=data.get('description'),
        date=data.get('date'),
        tags=data.get('tags', '')
    )
    db.session.add(new_event)
    db.session.commit()
    
    return jsonify({"message": "Event created successfully", "event": new_event.to_dict()}), 201

@events_bp.route('/event/<int:event_id>', methods=['DELETE'])
@login_required
def delete_event(current_user, event_id):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"message": "Event not found"}), 404
        
    # User must be creator or admin
    if event.creator_id != current_user.id and not current_user.is_admin:
        return jsonify({"message": "Unauthorized to delete this event"}), 403
        
    db.session.delete(event)
    db.session.commit()
    
    return jsonify({"message": "Event removed successfully"}), 200

@events_bp.route('/join_event', methods=['POST'])
@login_required
def join_event(current_user):
    data = request.get_json() or {}
    event_id = data.get('event_id')
    
    if not event_id:
        return jsonify({"message": "Missing event_id"}), 400
        
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"message": "Event not found"}), 404
        
    if EventParticipant.query.filter_by(event_id=event_id, user_id=current_user.id).first():
        return jsonify({"message": "Already joined"}), 400
        
    participant = EventParticipant(event_id=event_id, user_id=current_user.id)
    db.session.add(participant)
    db.session.commit()
    
    return jsonify({"message": "Joined event successfully"}), 200
