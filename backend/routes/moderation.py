from flask import Blueprint, request, jsonify
from extensions import db
from models import User, Report, Block
from utils.auth import login_required

moderation_bp = Blueprint('moderation', __name__)

@moderation_bp.route('/report', methods=['POST'])
@login_required
def report_content(current_user):
    data = request.get_json() or {}
    
    target_type = data.get('target_type')
    target_id = data.get('target_id')
    reason = data.get('reason')
    
    if not target_type or not target_id or not reason:
        return jsonify({"message": "Missing required fields: target_type, target_id, reason"}), 400
        
    if target_type not in ['user', 'post', 'comment', 'message']:
        return jsonify({"message": "Invalid target_type"}), 400
        
    new_report = Report(
        reporter_id=current_user.id,
        target_type=target_type,
        target_id=target_id,
        reason=reason
    )
    
    db.session.add(new_report)
    db.session.commit()
    
    return jsonify({"message": "Report submitted successfully"}), 201

@moderation_bp.route('/block', methods=['POST'])
@login_required
def block_user(current_user):
    data = request.get_json() or {}
    blocked_id = data.get('blocked_id')
    
    if not blocked_id:
        return jsonify({"message": "Missing blocked_id"}), 400
        
    if current_user.id == blocked_id:
        return jsonify({"message": "You cannot block yourself"}), 400
        
    target_user = db.session.get(User, blocked_id)
    if not target_user:
        return jsonify({"message": "User not found"}), 404
        
    existing_block = Block.query.filter_by(blocker_id=current_user.id, blocked_id=blocked_id).first()
    if existing_block:
        return jsonify({"message": "User is already blocked"}), 400
        
    new_block = Block(
        blocker_id=current_user.id,
        blocked_id=blocked_id
    )
    
    db.session.add(new_block)
    db.session.commit()
    
    return jsonify({"message": "User blocked successfully"}), 201

@moderation_bp.route('/unblock', methods=['POST'])
@login_required
def unblock_user(current_user):
    data = request.get_json() or {}
    blocked_id = data.get('blocked_id')
    
    if not blocked_id:
        return jsonify({"message": "Missing blocked_id"}), 400
        
    existing_block = Block.query.filter_by(blocker_id=current_user.id, blocked_id=blocked_id).first()
    if not existing_block:
        return jsonify({"message": "User is not blocked"}), 400
        
    db.session.delete(existing_block)
    db.session.commit()
    
    return jsonify({"message": "User unblocked successfully"}), 200

@moderation_bp.route('/blocks', methods=['GET'])
@login_required
def get_blocked_users(current_user):
    blocks = Block.query.filter_by(blocker_id=current_user.id).all()
    blocked_users = []
    for block in blocks:
        user = block.blocked
        if user:
            blocked_users.append({
                "id": user.id,
                "name": user.name,
                "profile_photo": user.profile_photo
            })
            
    return jsonify({"blocked_users": blocked_users}), 200
