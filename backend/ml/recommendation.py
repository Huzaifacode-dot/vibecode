import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from models import User

def recommend_teammates(current_user, all_users):
    """
    Given a current user and a list of all users,
    converts user skills into TF-IDF vectors and computes cosine similarity.
    Returns a list of dictionaries with matching user details and similarity scores.
    """
    if len(all_users) < 2:
        return []

    # Build dataset
    user_data = []
    for u in all_users:
        user_skills = " ".join([s.skill_name.lower().strip() for s in u.skills])
        # If user has no skills, use a dummy skill or empty space
        if not user_skills:
            user_skills = "noskill"
        user_data.append({
            "id": u.id,
            "skills": user_skills
        })

    df = pd.DataFrame(user_data)
    
    # Run TF-IDF Vectorizer
    vectorizer = TfidfVectorizer()
    tfidf_matrix = vectorizer.fit_transform(df['skills'])
    
    # Find current user index
    try:
        current_idx = df.index[df['id'] == current_user.id].tolist()[0]
    except IndexError:
        return []
        
    # Calculate cosine similarity
    similarity_matrix = cosine_similarity(tfidf_matrix[current_idx], tfidf_matrix).flatten()
    
    recommendations = []
    for idx, score in enumerate(similarity_matrix):
        if idx == current_idx:
            continue
        # Only recommend if they share some matching score or at least show relevant similarity
        if score > 0:
            match_user = all_users[idx]
            match_dict = match_user.to_dict()
            match_dict['similarity_score'] = round(float(score) * 100, 2)
            recommendations.append(match_dict)
            
    # Sort recommendations by similarity score descending
    recommendations = sorted(recommendations, key=lambda x: x['similarity_score'], reverse=True)
    return recommendations[:5]
