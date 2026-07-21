import numpy as np
from sklearn.linear_model import LogisticRegression
from models import AttendanceRecord

# Global variable to cache the trained model
_trained_model = None

def train_risk_model():
    """
    Trains a Logistic Regression model on all available attendance records in the database.
    Features:
      - attendance_percentage
      - recent_absences_last_5
      - days_since_last_present
    Target:
      - 1 if attendance_percentage < 75 else 0
    """
    global _trained_model
    
    records = AttendanceRecord.query.all()
    if len(records) < 5:
        # Too little data to train
        return None
        
    X = []
    y = []
    
    for r in records:
        total = r.subject.total_classes if r.subject else 40
        perc = (r.classes_attended / total) * 100 if total > 0 else 0.0
        
        # Features: [attendance_percentage, recent_absences_last_5, days_since_last_present]
        features = [
            perc,
            r.recent_absences_last_5,
            r.days_since_last_present
        ]
        # Target: 1 (at risk) if attendance is under 75%
        label = 1 if perc < 75 else 0
        
        X.append(features)
        y.append(label)
        
    # We need both classes in the dataset (Safe and At Risk) to train logistic regression
    if len(set(y)) < 2:
        return None
        
    model = LogisticRegression(max_iter=1000)
    model.fit(X, y)
    _trained_model = model
    return _trained_model

def get_or_train_model(force_retrain=False):
    global _trained_model
    if _trained_model is None or force_retrain:
        train_risk_model()
    return _trained_model

def predict_attendance_risk(record):
    """
    Predicts the risk for a single AttendanceRecord.
    Returns:
      - risk_probability (float)
      - status (str): "Safe" or "At Risk"
      - recommendation (str)
    """
    model = get_or_train_model()
    
    total = record.subject.total_classes if record.subject else 40
    perc = (record.classes_attended / total) * 100 if total > 0 else 0.0
    
    # Calculate simple recommendation
    rec = "You are on track."
    if perc < 75:
        x_needed = int(((0.75 * total) - record.classes_attended) / 0.25)
        if x_needed > 0:
            rec = f"Attend next {x_needed} classes to stay safe."
        else:
            rec = "Attend the next class to be safe."
            
    if model is None:
        # Fallback model if not enough data to train Logistic Regression
        status = "At Risk" if perc < 75 else "Safe"
        prob = 0.85 if perc < 75 else 0.15
        return {
            "risk_probability": prob,
            "status": status,
            "recommendation": rec
        }
        
    features = [[
        perc,
        record.recent_absences_last_5,
        record.days_since_last_present
    ]]
    
    try:
        # Predict probability of class 1 (At Risk)
        risk_prob = float(model.predict_proba(features)[0][1])
        status = "At Risk" if risk_prob > 0.50 else "Safe"
    except Exception:
        # Fallback in case of shape mismatch or prediction error
        risk_prob = 0.85 if perc < 75 else 0.15
        status = "At Risk" if perc < 75 else "Safe"
        
    return {
        "risk_probability": round(risk_prob, 2),
        "status": status,
        "recommendation": rec
    }
