from flask import Blueprint, request, jsonify
from extensions import db
from models import Event, EventRSVP, User
from utils.auth import login_required, roles_required
from utils.validators import validate_pagination, require_fields

events_bp = Blueprint('events', __name__)

@events_bp.route('/events', methods=['GET'])
@login_required
def get_events(current_user):
    page, per_page = validate_pagination(default_page=1, default_per_page=10, max_per_page=50)
    
    pagination = Event.query.order_by(Event.id.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    
    events_list = []
    for e in pagination.items:
        e_dict = e.to_dict()
        # Ensure we can check RSVPs
        rsvps = EventRSVP.query.filter_by(event_id=e.id).all()
        e_dict['user_has_joined'] = any(p.user_id == current_user.id for p in rsvps)
        e_dict['participants'] = len(rsvps)
        events_list.append(e_dict)
    
    return jsonify({
        "events": events_list,
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
        "per_page": pagination.per_page
    }), 200

@events_bp.route('/create_event', methods=['POST'])
@login_required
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

@events_bp.route('/toggle_event_join', methods=['POST'])
@login_required
def toggle_event_join(current_user):
    data = request.get_json() or {}
    event_id = data.get('event_id')
    
    if not event_id:
        return jsonify({"message": "Missing event_id"}), 400
        
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"message": "Event not found"}), 404
        
    participant = EventRSVP.query.filter_by(event_id=event_id, user_id=current_user.id).first()
    if participant:
        db.session.delete(participant)
        db.session.commit()
        return jsonify({"message": "Left event successfully", "joined": False}), 200
    else:
        new_participant = EventRSVP(event_id=event_id, user_id=current_user.id)
        db.session.add(new_participant)
        db.session.commit()
        return jsonify({"message": "Joined event successfully", "joined": True}), 200
