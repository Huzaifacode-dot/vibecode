from flask import Blueprint, request, jsonify
from extensions import db
from models import User, Post, Event, Block, Community, Resource
from utils.auth import login_required

search_bp = Blueprint('search', __name__)

@search_bp.route('/', methods=['GET'])
@login_required
def search(current_user):
    query = request.args.get('q', '').strip()
    type_param = request.args.get('type', 'all').lower()
    
    if not query:
        return jsonify({"message": "Query parameter 'q' is required"}), 400
        
    results = {}
    
    blocked_by_user = db.session.query(Block.blocked_id).filter_by(blocker_id=current_user.id)
    blocked_user = db.session.query(Block.blocker_id).filter_by(blocked_id=current_user.id)
    
    if type_param in ['all', 'users']:
        users = User.query.filter(
            (User.name.ilike(f"%{query}%")) | 
            (User.email.ilike(f"%{query}%"))
        ).filter(~User.id.in_(blocked_by_user)).filter(~User.id.in_(blocked_user)).limit(10).all()
        results['users'] = [u.to_dict() for u in users]
        
    if type_param in ['all', 'posts']:
        posts = Post.query.filter(Post.content.ilike(f"%{query}%")) \
            .filter(~Post.user_id.in_(blocked_by_user)) \
            .filter(~Post.user_id.in_(blocked_user)) \
            .order_by(Post.created_at.desc()).limit(10).all()
        results['posts'] = [p.to_dict() for p in posts]
        
    if type_param in ['all', 'events']:
        events = Event.query.filter(
            (Event.title.ilike(f"%{query}%")) | 
            (Event.description.ilike(f"%{query}%"))
        ).limit(10).all()
        results['events'] = [e.to_dict() for e in events]
        
    if type_param in ['all', 'communities']:
        communities = Community.query.filter(
            (Community.name.ilike(f"%{query}%")) | 
            (Community.description.ilike(f"%{query}%"))
        ).limit(10).all()
        results['communities'] = [c.to_dict() for c in communities]

    if type_param in ['all', 'resources']:
        resources = Resource.query.filter(
            (Resource.title.ilike(f"%{query}%")) | 
            (Resource.description.ilike(f"%{query}%")) |
            (Resource.subject.ilike(f"%{query}%"))
        ).limit(10).all()
        results['resources'] = [r.to_dict() for r in resources]
        
    return jsonify({"results": results, "query": query, "type": type_param}), 200
