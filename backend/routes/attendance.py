from flask import Blueprint, request, jsonify
from extensions import db
from models import AttendanceRecord, Subject, User
from utils.auth import login_required, roles_required
from utils.validators import require_fields
from ml.attendance_predictor import predict_attendance_risk, train_risk_model

attendance_bp = Blueprint('attendance', __name__)

@attendance_bp.route('/attendance_summary/<int:user_id>', methods=['GET'])
@login_required
def get_attendance_summary(current_user, user_id):
    # Student can view own summary, faculty/admin can view any student's
    if current_user.id != user_id and not current_user.is_admin and current_user.role != 'faculty':
        return jsonify({"message": "Unauthorized"}), 403
        
    records = AttendanceRecord.query.filter_by(user_id=user_id).all()
    summary = []
    
    for r in records:
        subj = r.subject
        if not subj:
            continue
        perc = (r.classes_attended / subj.total_classes) * 100 if subj.total_classes > 0 else 0
        
        allowed_misses = int(subj.total_classes * 0.25)
        actual_misses = subj.total_classes - r.classes_attended
        can_bunk_more = allowed_misses - actual_misses
        
        status = "Safe"
        if can_bunk_more < 0:
            status = "Low Attendance"
        elif can_bunk_more <= 2:
            status = "Risk"
            
        summary.append({
            "subject_id": subj.id,
            "subject": subj.subject_name,
            "attendance_percentage": round(perc, 2),
            "classes_attended": r.classes_attended,
            "total_classes": subj.total_classes,
            "can_bunk_more": can_bunk_more,
            "status": status,
            "recent_absences_last_5": r.recent_absences_last_5,
            "days_since_last_present": r.days_since_last_present
        })
        
    return jsonify({"attendance": summary}), 200

@attendance_bp.route('/mark_attendance', methods=['POST'])
@roles_required('faculty', 'admin')
def mark_attendance(current_user):
    data = request.get_json() or {}
    
    missing = require_fields(data, ['user_id', 'subject_id'])
    if missing:
        return jsonify({"message": f"Missing fields: {', '.join(missing)}"}), 400
        
    user_id = data.get('user_id')
    subject_id = data.get('subject_id')
    attended = data.get('attended', True)
    
    record = AttendanceRecord.query.filter_by(user_id=user_id, subject_id=subject_id).first()
    if not record:
        return jsonify({"message": "Attendance record not found"}), 404
        
    # Simulate a new class occurring
    if record.subject:
        record.subject.total_classes += 1
    
    if attended:
        record.classes_attended += 1
        record.days_since_last_present = 0
        record.recent_absences_last_5 = max(0, record.recent_absences_last_5 - 1)
    else:
        record.days_since_last_present += 1
        record.recent_absences_last_5 = min(5, record.recent_absences_last_5 + 1)
        
    db.session.commit()
    return jsonify({"message": "Attendance marked successfully"}), 200

@attendance_bp.route('/predict_attendance_risk/<int:user_id>', methods=['GET'])
@login_required
def get_attendance_risk_prediction(current_user, user_id):
    if current_user.id != user_id and not current_user.is_admin and current_user.role != 'faculty':
        return jsonify({"message": "Unauthorized"}), 403
        
    user_records = AttendanceRecord.query.filter_by(user_id=user_id).all()
    if not user_records:
        return jsonify({"predictions": []}), 200
        
    predictions = []
    for r in user_records:
        risk_data = predict_attendance_risk(r)
        
        # Calculate percentage
        total = r.subject.total_classes if r.subject else 40
        perc = (r.classes_attended / total) * 100 if total > 0 else 0.0
        
        predictions.append({
            "subject_id": r.subject_id,
            "subject": r.subject.subject_name if r.subject else "",
            "attendance_percentage": round(perc, 2),
            "risk_probability": risk_data["risk_probability"],
            "status": risk_data["status"],
            "recommendation": risk_data["recommendation"]
        })
        
    return jsonify({"predictions": predictions}), 200

@attendance_bp.route('/train_attendance_model', methods=['POST'])
@roles_required('admin')
def train_model_endpoint(current_user):
    model = train_risk_model()
    if model is None:
        return jsonify({"message": "Not enough data or classes to train model. Minimum 5 records with Safe/Risky profiles needed."}), 400
    return jsonify({"message": "Model trained successfully."}), 200

@attendance_bp.route('/low_attendance', methods=['GET'])
@roles_required('faculty', 'admin')
def get_low_attendance(current_user):
    users = User.query.all()
    low_attendance_data = []
    
    for u in users:
        if u.is_admin or u.role == 'faculty': 
            continue
            
        records = AttendanceRecord.query.filter_by(user_id=u.id).all()
        if not records: 
            continue
            
        total_classes_all_subjects = sum([r.subject.total_classes for r in records if r.subject])
        total_attended = sum([r.classes_attended for r in records])
        
        if total_classes_all_subjects == 0: 
            continue
            
        overall_perc = (total_attended / total_classes_all_subjects) * 100
        
        if overall_perc < 75:
            low_attendance_data.append({
                "user_id": u.id,
                "name": u.name,
                "overall_attendance": round(overall_perc, 2),
                "status": "Low Attendance" if overall_perc < 65 else "Risk"
            })
            
    return jsonify({"low_attendance": low_attendance_data}), 200
