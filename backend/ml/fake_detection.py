import pandas as pd
from sklearn.ensemble import IsolationForest
from extensions import db
from datetime import datetime, timezone
from models import User, Post, Message

def scan_for_fake_profiles(users):
    """
    Analyzes all users. For each user, computes features:
      - post_count: total posts created
      - message_count: total messages sent
      - account_age_days: days since user was created (default to 1 if < 1)
      - bio_length: character length of bio
      - skill_count: total skills added
      
    Trains an Isolation Forest model to detect anomalies.
    Returns a list of dicts: {user_id, suspicious (bool), anomaly_score (float)}
    """
    if len(users) < 5:
        # Too few users to train a contamination-based model reliably.
        # Fallback to simple rules or safe outputs.
        return [{"user_id": u.id, "suspicious": False, "anomaly_score": 0.0} for u in users]

    features = []
    now = datetime.now(timezone.utc)
    
    for u in users:
        post_count = len(u.posts)
        # Message count sent
        message_count = Message.query.filter_by(sender_id=u.id).count()
        # Account age in days (using created_at if exists, otherwise default to 1)
        created_at = getattr(u, 'created_at', None) or now
        if created_at.tzinfo is None:
            created_at = created_at.replace(tzinfo=timezone.utc)
        age_days = (now - created_at).days
        if age_days < 1:
            age_days = 1
            
        bio_len = len(u.bio) if u.bio else 0
        skill_count = len(u.skills)
        
        features.append({
            "user_id": u.id,
            "post_count": post_count,
            "message_count": message_count,
            "account_age_days": age_days,
            "bio_length": bio_len,
            "skill_count": skill_count
        })

    df = pd.DataFrame(features)
    X = df[["post_count", "message_count", "account_age_days", "bio_length", "skill_count"]]
    
    # Train Isolation Forest
    # Contamination is set to 10%
    clf = IsolationForest(contamination=0.1, random_state=42)
    clf.fit(X)
    
    # fit_predict returns -1 for anomalies, 1 for normal
    preds = clf.predict(X)
    # score_samples returns anomaly scores (lower is more anomalous)
    scores = clf.score_samples(X)
    
    results = []
    for i, row in df.iterrows():
        user_id = int(row["user_id"])
        is_anomaly = bool(preds[i] == -1)
        # Shift score to make it intuitive (e.g., 0 normal, 1 highly anomalous)
        # score_samples outputs in [-1, 0]. Let's output raw float score
        results.append({
            "user_id": user_id,
            "suspicious": is_anomaly,
            "anomaly_score": float(scores[i])
        })
        
    return results
