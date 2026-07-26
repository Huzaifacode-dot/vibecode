"""
routes/posts.py
---------------
Purpose: HTTP adapter for social feed endpoints.
         Routes parse HTTP input, call post_service, and shape HTTP output.
         No business logic lives here.

Depends on: services.post_service, schemas.posts, utils.auth
Auth: All endpoints require @login_required.
      Create/like/comment additionally require @verified_required.
"""

import os
from flask import Blueprint, request, jsonify, current_app
from werkzeug.utils import secure_filename
import uuid

from extensions import db
from models import Post, PostComment, Connection, Notification
from utils.auth import login_required, verified_required
from utils.validators import validate_pagination
from services.post_service import get_feed, create_post, toggle_like, add_comment, delete_post
from schemas.posts import CreatePostSchema, CommentSchema, LikePostSchema
from core.exceptions import ValidationError, NotFoundError

posts_bp = Blueprint('posts', __name__)

_ALLOWED_IMAGE_EXTS = {'png', 'jpg', 'jpeg', 'gif', 'webp'}


# ── Feed ──────────────────────────────────────────────────────────────────────

@posts_bp.route('/feed', methods=['GET'])
@login_required
def feed(current_user):
    """
    GET /api/v1/feed
    Auth: login_required
    Returns paginated social feed, excluding blocked users.
    """
    cursor = request.args.get('cursor')
    limit = int(request.args.get('limit', 10))
    limit = min(max(limit, 1), 50)
    
    feed_data = get_feed(current_user.id, cursor=cursor, limit=limit)
    
    # post_service already formats the posts and attaches comments_count, 
    # but we still need to attach user_has_liked and top 10 comments.
    # To keep it simple, we do it here, or we can move it to post_service.
    # For now, let's attach the like status and comments here.
    
    from models import PostLike, PostComment
    from sqlalchemy.orm import joinedload
    
    post_ids = [p['id'] for p in feed_data['posts']]
    liked_ids = {
        like.post_id for like in
        PostLike.query.filter(
            PostLike.post_id.in_(post_ids),
            PostLike.user_id == current_user.id
        ).all()
    } if post_ids else set()

    comments_by_post = {}
    if post_ids:
        all_comments = (
            PostComment.query
            .options(joinedload(PostComment.author))
            .filter(PostComment.post_id.in_(post_ids))
            .order_by(PostComment.created_at.asc())
            .all()
        )
        for c in all_comments:
            comments_by_post.setdefault(c.post_id, []).append(c)

    for post_dict in feed_data['posts']:
        post_dict['user_has_liked'] = post_dict['id'] in liked_ids
        
        # Take up to 10 comments per post from our pre-fetched dictionary
        post_comments = comments_by_post.get(post_dict['id'], [])[:10]
        post_dict['comments_data'] = [c.to_dict() for c in post_comments]

    return jsonify({
        "feed": feed_data['posts'],
        "next_cursor": feed_data['next_cursor'],
        "has_more": feed_data['has_more'],
        "limit": limit
    }), 200


# ── Create Post ───────────────────────────────────────────────────────────────

@posts_bp.route('/create_post', methods=['POST'])
@login_required
@verified_required
def create_post_route(current_user):
    """
    POST /api/v1/create_post
    Auth: login_required + verified_required
    Accepts form data (with optional image) or JSON.
    """
    # Support multipart form OR JSON
    if request.is_json:
        data = CreatePostSchema.load_and_validate(request.get_json() or {})
        content = data['content']
        image_url = None
    else:
        content = (request.form.get('content') or '').strip()
        if not content:
            raise ValidationError("Post content is required.", errors={"content": ["Required."]})
        image_url = None

    # Handle optional image upload
    if 'image' in request.files:
        file = request.files['image']
        if file and file.filename:
            ext = file.filename.rsplit('.', 1)[-1].lower() if '.' in file.filename else ''
            if ext not in _ALLOWED_IMAGE_EXTS:
                raise ValidationError(
                    f"Image type not allowed.",
                    errors={"image": [f"Accepted types: {', '.join(_ALLOWED_IMAGE_EXTS)}."]}
                )
            filename = secure_filename(f"post_{current_user.id}_{uuid.uuid4().hex}.{ext}")
            upload_dir = current_app.config.get('UPLOAD_FOLDER', 'uploads')
            os.makedirs(upload_dir, exist_ok=True)
            file.save(os.path.join(upload_dir, filename))
            image_url = f"/uploads/{filename}"

    post = create_post(user_id=current_user.id, content=content, image_url=image_url)

    # Fan-out notification to connections (via SocketIO)
    _notify_connections_new_post(current_user, post)

    return jsonify({"message": "Post created.", "post": post.to_dict()}), 201


def _notify_connections_new_post(current_user, post):
    """Fan out a notification to all accepted connections about a new post."""
    socketio = current_app.extensions.get('socketio')
    connections = Connection.query.filter(
        ((Connection.user1_id == current_user.id) | (Connection.user2_id == current_user.id)) &
        (Connection.status == 'accepted')
    ).all()

    for conn in connections:
        friend_id = conn.user2_id if conn.user1_id == current_user.id else conn.user1_id
        notif = Notification(
            user_id=friend_id,
            sender_id=current_user.id,
            type='post',
            content=f"{current_user.name} created a new post.",
            related_id=post.id,
        )
        db.session.add(notif)
        db.session.commit()
        if socketio:
            socketio.emit('new_notification', notif.to_dict(), to=f"user_{friend_id}")


# ── Delete Post ───────────────────────────────────────────────────────────────

@posts_bp.route('/post/<int:post_id>', methods=['DELETE'])
@login_required
def delete_post_route(current_user, post_id):
    """
    DELETE /api/v1/post/<post_id>
    Auth: login_required (owner or admin only)
    """
    delete_post(user_id=current_user.id, post_id=post_id, is_admin=current_user.is_admin)
    return jsonify({"message": "Post deleted successfully."}), 200


# ── Like ──────────────────────────────────────────────────────────────────────

@posts_bp.route('/like_post', methods=['POST'])
@login_required
@verified_required
def like_post(current_user):
    """
    POST /api/v1/like_post
    Auth: login_required + verified_required
    Body: {post_id: int}
    """
    data = LikePostSchema.load_and_validate(request.get_json() or {})
    result = toggle_like(user_id=current_user.id, post_id=data['post_id'])

    # Emit socket notification for new like
    if result['liked']:
        _emit_like_notification(current_user, data['post_id'])

    return jsonify({
        "message": "Liked." if result['liked'] else "Unliked.",
        "likes_count": result['likes_count'],
    }), 200


def _emit_like_notification(current_user, post_id):
    from models import Post as P
    post = db.session.get(P, post_id)
    if post and post.user_id != current_user.id:
        socketio = current_app.extensions.get('socketio')
        if socketio:
            from models import Notification as N
            notif = N.query.filter_by(
                user_id=post.user_id, sender_id=current_user.id,
                type='like', related_id=post_id
            ).order_by(N.created_at.desc()).first()
            if notif:
                socketio.emit('new_notification', notif.to_dict(), to=f"user_{post.user_id}")


# ── Comment ───────────────────────────────────────────────────────────────────

@posts_bp.route('/comment_post', methods=['POST'])
@login_required
@verified_required
def comment_post(current_user):
    """
    POST /api/v1/comment_post
    Auth: login_required + verified_required
    Body: {post_id: int, content: str}
    """
    data = CommentSchema.load_and_validate(request.get_json() or {})
    comment = add_comment(
        user_id=current_user.id,
        post_id=data['post_id'],
        content=data['content'],
    )

    # Emit socket notification
    _emit_comment_notification(current_user, data['post_id'])

    return jsonify({"message": "Comment added.", "comment": comment.to_dict()}), 201


def _emit_comment_notification(current_user, post_id):
    from models import Post as P, Notification as N
    post = db.session.get(P, post_id)
    if post and post.user_id != current_user.id:
        socketio = current_app.extensions.get('socketio')
        if socketio:
            notif = N.query.filter_by(
                user_id=post.user_id, sender_id=current_user.id,
                type='comment', related_id=post_id
            ).order_by(N.created_at.desc()).first()
            if notif:
                socketio.emit('new_notification', notif.to_dict(), to=f"user_{post.user_id}")


# ── Comments List ─────────────────────────────────────────────────────────────

@posts_bp.route('/post/<int:post_id>/comments', methods=['GET'])
@login_required
def get_comments(current_user, post_id):
    """
    GET /api/v1/post/<post_id>/comments
    Auth: login_required
    Returns paginated comments for a post.
    """
    from sqlalchemy.orm import joinedload
    post = db.session.get(Post, post_id)
    if not post:
        raise NotFoundError(f"Post {post_id} not found.")

    page, per_page = validate_pagination(default_page=1, default_per_page=10, max_per_page=100)
    pagination = (
        PostComment.query
        .options(joinedload(PostComment.author))
        .filter_by(post_id=post_id)
        .order_by(PostComment.created_at.asc())
        .paginate(page=page, per_page=per_page, error_out=False)
    )
    return jsonify({
        "comments": [c.to_dict() for c in pagination.items],
        "total": pagination.total,
        "page": pagination.page,
        "pages": pagination.pages,
        "per_page": pagination.per_page,
    }), 200
