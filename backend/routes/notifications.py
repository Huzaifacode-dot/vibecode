from flask import Blueprint, jsonify
from extensions import db
from models import Notification
from utils.auth import login_required

notifications_bp = Blueprint('notifications', __name__)

@notifications_bp.route('/', methods=['GET'])
@login_required
def get_notifications(current_user):
    notifs = Notification.query.filter_by(user_id=current_user.id).order_by(Notification.created_at.desc()).all()
    return jsonify({"notifications": [n.to_dict() for n in notifs]}), 200

@notifications_bp.route('/<int:notif_id>/read', methods=['PUT'])
@login_required
def mark_read(current_user, notif_id):
    notif = db.session.get(Notification, notif_id)
    if notif and notif.user_id == current_user.id:
        notif.is_read = True
        db.session.commit()
        return jsonify({"message": "Marked as read"}), 200
    return jsonify({"message": "Notification not found or unauthorized"}), 404

@notifications_bp.route('/clear', methods=['DELETE'])
@login_required
def clear_notifications(current_user):
    Notification.query.filter_by(user_id=current_user.id).delete()
    db.session.commit()
    return jsonify({"message": "All notifications cleared"}), 200
