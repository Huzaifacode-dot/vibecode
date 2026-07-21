from flask import Blueprint, request, jsonify
from extensions import db
from models import Project, ProjectMember, User, Notification
from utils.auth import login_required

projects_bp = Blueprint('projects', __name__)

@projects_bp.route('/', methods=['POST'])
@login_required
def create_project(current_user):
    data = request.get_json() or {}
    name = data.get('name')
    if not name:
        return jsonify({"message": "Project name required"}), 400
        
    project = Project(name=name, description=data.get('description', ''), created_by=current_user.id)
    db.session.add(project)
    db.session.flush()
    
    owner_member = ProjectMember(project_id=project.id, user_id=current_user.id, status='accepted', role='owner')
    db.session.add(owner_member)
    db.session.commit()
    
    return jsonify({"message": "Project created", "project": project.to_dict()}), 201

@projects_bp.route('/<int:project_id>/invite', methods=['POST'])
@login_required
def invite_user(current_user, project_id):
    data = request.get_json() or {}
    user_id = data.get('user_id')
    
    if not user_id:
        return jsonify({"message": "User ID required"}), 400
        
    project = db.session.get(Project, project_id)
    if not project:
        return jsonify({"message": "Project not found"}), 404
        
    owner = ProjectMember.query.filter_by(project_id=project_id, user_id=current_user.id, role='owner').first()
    if not owner:
        return jsonify({"message": "Only project owners can invite members"}), 403
        
    existing_member = ProjectMember.query.filter_by(project_id=project_id, user_id=user_id).first()
    if existing_member:
        return jsonify({"message": "User already invited or is a member"}), 400
        
    new_member = ProjectMember(project_id=project_id, user_id=user_id, status='pending')
    db.session.add(new_member)
    
    notif = Notification(
        user_id=user_id,
        sender_id=current_user.id,
        type="project_invite",
        content=f"{current_user.name} invited you to join the project '{project.name}'.",
        related_id=project.id
    )
    db.session.add(notif)
    db.session.commit()
    
    return jsonify({"message": "User invited successfully"}), 200

@projects_bp.route('/<int:project_id>/respond_invite', methods=['POST'])
@login_required
def respond_invite(current_user, project_id):
    data = request.get_json() or {}
    status = data.get('status')
    
    if status not in ['accepted', 'rejected']:
        return jsonify({"message": "Invalid status"}), 400
        
    member = ProjectMember.query.filter_by(project_id=project_id, user_id=current_user.id, status='pending').first()
    if not member:
        return jsonify({"message": "No pending invitation found"}), 404
        
    member.status = status
    db.session.commit()
    
    return jsonify({"message": f"Invitation {status}"}), 200
