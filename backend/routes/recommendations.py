from flask import Blueprint, jsonify, request, current_app
from extensions import db
from models import User, ProjectRequirement
from utils.auth import login_required
from ml.recommendation import recommend_teammates
from sklearn.preprocessing import MultiLabelBinarizer

recommendations_bp = Blueprint('recommendations', __name__)

@recommendations_bp.route('/recommend_students', methods=['GET'])
@login_required
def recommend_students_endpoint(current_user):
    all_users = User.query.filter_by(is_suspended=False).all()
    recommendations = recommend_teammates(current_user, all_users)
    return jsonify({"recommendations": recommendations}), 200

@recommendations_bp.route('/projects', methods=['GET'])
@login_required
def get_projects(current_user):
    projects = ProjectRequirement.query.all()
    return jsonify({"projects": [p.to_dict() for p in projects]}), 200

@recommendations_bp.route('/skill_gap', methods=['POST'])
@login_required
def analyze_skill_gap(current_user):
    data = request.get_json() or {}
    project_id = data.get('project_id')

    if not project_id:
        return jsonify({"message": "Project ID required"}), 400

    project = db.session.get(ProjectRequirement, project_id)
    if not project:
        return jsonify({"message": "Project not found"}), 404

    req_skills = [s.strip().lower() for s in project.required_skills.split(',') if s.strip()]
    user_skills = [s.skill_name.lower() for s in current_user.skills]

    # Calculate missing skills
    missing_skill_names = [s for s in req_skills if s not in user_skills]
    
    # Calculate match score
    total_required = len(req_skills)
    if total_required == 0:
        match_score = 100
    else:
        match_score = int(((total_required - len(missing_skill_names)) / total_required) * 100)

    # Course catalog from app config
    course_catalog = current_app.config.get('COURSE_CATALOG', {})

    recommended_courses = []
    for skill in missing_skill_names:
        course = course_catalog.get(skill, f"Foundations of {skill.capitalize()}")
        recommended_courses.append(course)

    return jsonify({
        "match_score": match_score,
        "missing_skills": [s.title() for s in missing_skill_names],
        "recommended_courses": recommended_courses
    }), 200
