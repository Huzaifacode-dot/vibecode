from flask import Blueprint, request, jsonify
from extensions import db
from models import User, AdminAuditLog, Message, Event
from utils.auth import roles_required, login_required
from utils.validators import validate_pagination, require_fields
from ml.fake_detection import scan_for_fake_profiles
from werkzeug.security import generate_password_hash

admin_bp = Blueprint('admin', __name__)

def log_admin_action(admin_id, action, target_id=None):
    log = AdminAuditLog(admin_id=admin_id, action=action, target_id=target_id)
    db.session.add(log)
    db.session.commit()

def calculate_trust_score(user, is_anomaly_flagged):
    # Base score
    score = 50
    # +5 per skill
    score += len(user.skills) * 5
    # +10 per event created
    score += len(user.events_created) * 10
    
    received_messages = Message.query.filter_by(receiver_id=user.id).count()
    score += received_messages * 2
    
    sent_messages = Message.query.filter_by(sender_id=user.id).count()
    if sent_messages > 10 and received_messages == 0:
        score -= 10  # Spam penalty
        
    if len(user.skills) == 0:
        score -= 20
        
    if is_anomaly_flagged:
        score -= 50
        
    user.trust_score = max(0, min(100, score))
    return user.trust_score

@admin_bp.route('/users', methods=['GET'])
@login_required
@roles_required('admin')
def get_all_users(current_user):
    page, per_page = validate_pagination(default_page=1, default_per_page=10, max_per_page=50)
    
    pagination = User.query.order_by(User.id.asc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    
    return jsonify({
        "users": [u.to_dict() for u in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
        "per_page": pagination.per_page
    }), 200

@admin_bp.route('/suspend/<int:user_id>', methods=['POST'])
@login_required
@roles_required('admin')
def toggle_suspend_user(current_user, user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"message": "User not found"}), 404
        
    if user.id == current_user.id:
        return jsonify({"message": "Cannot suspend yourself"}), 400
        
    user.is_suspended = not user.is_suspended
    db.session.commit()
    
    action = "Suspended account" if user.is_suspended else "Unsuspended account"
    log_admin_action(current_user.id, action, target_id=user.id)
    
    return jsonify({"message": f"User {user.name} suspension status set to {user.is_suspended}"}), 200

@admin_bp.route('/user/<int:user_id>', methods=['DELETE'])
@login_required
@roles_required('admin')
def delete_user(current_user, user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"message": "User not found"}), 404
        
    if user.id == current_user.id:
        return jsonify({"message": "Cannot delete yourself"}), 400
        
    name = user.name
    db.session.delete(user)
    db.session.commit()
    
    log_admin_action(current_user.id, f"Deleted user account: {name}", target_id=user_id)
    return jsonify({"message": "User deleted successfully"}), 200

@admin_bp.route('/run_fake_detection', methods=['POST'])
@login_required
@roles_required('admin')
def run_fake_detection(current_user):
    users = User.query.all()
    results = scan_for_fake_profiles(users)
    
    suspicious_count = 0
    for res in results:
        user = db.session.get(User, res["user_id"])
        if user:
            user.is_suspicious = res["suspicious"]
            calculate_trust_score(user, res["suspicious"])
            if res["suspicious"]:
                suspicious_count += 1
                
    db.session.commit()
    log_admin_action(current_user.id, "Ran system anomaly detection scan")
    
    return jsonify({"message": f"Detection complete. {suspicious_count} accounts flagged."}), 200

@admin_bp.route('/stats', methods=['GET'])
@login_required
@roles_required('admin')
def get_admin_stats(current_user):
    total_users = User.query.count()
    active_users_today = User.query.count()  # Mocked
    total_events = Event.query.count()
    total_messages = Message.query.count()
    fake_accounts = User.query.filter_by(is_suspicious=True).count()
    
    return jsonify({
        "stats": {
            "total_users": total_users,
            "active_users_today": active_users_today,
            "total_events": total_events,
            "total_messages": total_messages,
            "fake_accounts": fake_accounts
        }
    }), 200

@admin_bp.route('/send_warning', methods=['POST'])
@login_required
@roles_required('admin')
def send_admin_warning(current_user):
    data = request.get_json() or {}
    
    missing = require_fields(data, ['user_id', 'message'])
    if missing:
        return jsonify({"message": f"Missing fields: {', '.join(missing)}"}), 400
        
    user_id = data.get('user_id')
    message = data.get('message')
    
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"message": "User not found"}), 404
        
    warning_msg = Message(sender_id=current_user.id, receiver_id=user_id, content=f"[ADMIN WARNING]: {message}")
    db.session.add(warning_msg)
    db.session.commit()
    
    log_admin_action(current_user.id, "Sent warning message", target_id=user_id)
    return jsonify({"message": "Warning sent"}), 200

@admin_bp.route('/reset_password/<int:user_id>', methods=['POST'])
@login_required
@roles_required('admin')
def reset_user_password(current_user, user_id):
    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"message": "User not found"}), 404
        
    default_pw = "password123"
    user.password_hash = generate_password_hash(default_pw)
    db.session.commit()
    
    log_admin_action(current_user.id, "Reset password", target_id=user_id)
    return jsonify({"message": f"Password for {user.name} reset to: {default_pw}"}), 200

@admin_bp.route('/audit_logs', methods=['GET'])
@login_required
@roles_required('admin')
def get_audit_logs(current_user):
    page, per_page = validate_pagination(default_page=1, default_per_page=20, max_per_page=100)
    
    pagination = AdminAuditLog.query.order_by(AdminAuditLog.timestamp.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )
    
    return jsonify({
        "logs": [log.to_dict() for log in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
        "per_page": pagination.per_page
    }), 200

@admin_bp.route('/event/<int:event_id>', methods=['DELETE'])
@login_required
@roles_required('admin')
def delete_event_admin(current_user, event_id):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"message": "Event not found"}), 404
        
    title = event.title
    db.session.delete(event)
    db.session.commit()
    
    log_admin_action(current_user.id, f"Deleted event: {title}", target_id=None)
    return jsonify({"message": "Event removed successfully"}), 200

@admin_bp.route('/low_attendance', methods=['GET'])
@login_required
@roles_required('admin')
def get_low_attendance(current_user):
    users = User.query.filter_by(is_admin=False).all()
    low_attendance_list = []
    
    for user in users:
        records = user.attendance_records
        if not records:
            continue
            
        total_attended = sum(r.classes_attended for r in records)
        total_classes = sum(r.subject.total_classes for r in records if r.subject)
        
        if total_classes == 0:
            continue
            
        overall_attendance = (total_attended / total_classes) * 100
        
        if overall_attendance < 75: # 75% threshold
            status = "Critical Risk" if overall_attendance < 65 else "At Risk"
            low_attendance_list.append({
                "user_id": user.id,
                "name": user.name,
                "overall_attendance": round(overall_attendance, 1),
                "status": status
            })
            
    return jsonify({"low_attendance": low_attendance_list}), 200
