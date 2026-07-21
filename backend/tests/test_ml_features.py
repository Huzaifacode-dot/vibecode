import json
from extensions import db
from models import User, Skill, Subject, AttendanceRecord, ProjectRequirement

def test_teammate_recommendations(client, auth_headers, login_helper):
    # Set up current user (needs skills)
    headers1 = auth_headers("me@college.edu", "password123", name="Me")
    client.post('/api/v1/add_skills', json={"skills": ["python", "machine learning"], "interests": []}, headers=headers1)
    
    # Set up user 2 with matching skills
    headers2 = auth_headers("match@college.edu", "password123", name="Best Match")
    client.post('/api/v1/add_skills', json={"skills": ["python", "sql"], "interests": []}, headers=headers2)
    
    # Set up user 3 with no matching skills
    headers3 = auth_headers("nomatch@college.edu", "password123", name="No Match")
    client.post('/api/v1/add_skills', json={"skills": ["java", "react"], "interests": []}, headers=headers3)
    
    # Switch back to User 1
    login_helper("me@college.edu", "password123")
    headers1['X-CSRF-Token'] = client.get_cookie('csrf_token').value
    
    # Call recommendations
    res = client.get('/api/v1/recommend_students', headers=headers1)
    assert res.status_code == 200
    recs = res.get_json()['recommendations']
    # Must have Best Match (who shares python)
    assert len(recs) > 0
    assert recs[0]['name'] == "Best Match"

def test_skill_gap_analysis(client, auth_headers, app):
    headers = auth_headers("me@college.edu", "password123", name="Me")
    client.post('/api/v1/add_skills', json={"skills": ["python"], "interests": []}, headers=headers)
    
    # Create a project in the database
    with app.app_context():
        project = ProjectRequirement(
            project_name="ML Project",
            description="ML Classifier",
            required_skills="python, machine learning, sql"
        )
        db.session.add(project)
        db.session.commit()
        project_id = project.id
        
    res = client.post('/api/v1/skill_gap', json={"project_id": project_id}, headers=headers)
    assert res.status_code == 200
    data = res.get_json()
    assert data["match_score"] == 33 # 1 of 3 skills matching
    assert "Machine Learning" in data["missing_skills"]
    assert "Sql" in data["missing_skills"]
    assert len(data["recommended_courses"]) == 2

def test_attendance_risk_prediction(client, auth_headers, app):
    # Register student
    headers = auth_headers("student@college.edu", "password123", name="Student")
    
    with app.app_context():
        # Retrieve user
        user = User.query.filter_by(email="student@college.edu").first()
        
        # Create subjects and records
        s1 = Subject(subject_name="Data Structures", total_classes=40)
        s2 = Subject(subject_name="Database Systems", total_classes=40)
        db.session.add_all([s1, s2])
        db.session.commit()
        
        # Safe record (90% attendance, no recent absences)
        rec_safe = AttendanceRecord(
            user_id=user.id,
            subject_id=s1.id,
            classes_attended=36,
            recent_absences_last_5=0,
            days_since_last_present=0
        )
        
        # At risk record (50% attendance, recent absences)
        rec_risk = AttendanceRecord(
            user_id=user.id,
            subject_id=s2.id,
            classes_attended=20,
            recent_absences_last_5=4,
            days_since_last_present=10
        )
        db.session.add_all([rec_safe, rec_risk])
        db.session.commit()
        
        user_id = user.id
        
    # Get predictions
    res = client.get(f'/api/v1/predict_attendance_risk/{user_id}', headers=headers)
    assert res.status_code == 200
    predictions = res.get_json()["predictions"]
    assert len(predictions) == 2
    
    # One is Safe, one is At Risk
    statuses = [p["status"] for p in predictions]
    assert "Safe" in statuses
    assert "At Risk" in statuses
