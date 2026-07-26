"""
services/post_service.py
------------------------
Purpose: Business logic for the social feed — creating posts, liking,
         commenting, fetching the paginated feed, and deleting posts.
         Centralizes feed ranking, block filtering, and N+1 prevention.

Depends on: models, extensions.db, core.exceptions
Implementation notes:
  - Feed uses a single comments-count subquery (not lazy loading) to avoid N+1.
  - Block filtering is applied at query time, not post-fetch.
  - likes_count is denormalized on Post.likes_count (incremented/decremented atomically).
"""

import logging
import bleach
from sqlalchemy import func, select
from extensions import db
from models import Post, PostLike, PostComment, Block, Notification, User
from core.exceptions import NotFoundError, ForbiddenError, ConflictError, ValidationError

logger = logging.getLogger(__name__)


from utils.pagination import encode_cursor, decode_cursor

def get_feed(current_user_id: int, cursor: str = None, limit: int = 10) -> dict:
    """
    Return a paginated feed of posts, excluding posts from users who have
    blocked (or been blocked by) the current user.

    Counts for comments are fetched in a single subquery — no N+1.

    Args:
        current_user_id: The requesting user's ID.
        cursor: Base64 cursor string.
        limit: Items per page (max 50 enforced here).

    Returns:
        {posts: [...], next_cursor: str, has_more: bool}
    """
    limit = min(limit, 50)

    # Collect IDs of users blocked by or blocking current_user
    blocked_ids = db.session.scalars(
        select(Block.blocked_id).where(Block.blocker_id == current_user_id)
    ).all()
    blocker_ids = db.session.scalars(
        select(Block.blocker_id).where(Block.blocked_id == current_user_id)
    ).all()
    excluded_ids = set(blocked_ids) | set(blocker_ids)

    # Comments count subquery — one query for all posts, not N per post
    comments_sq = (
        db.session.query(PostComment.post_id, func.count(PostComment.id).label('cnt'))
        .group_by(PostComment.post_id)
        .subquery()
    )

    query = (
        db.session.query(Post, func.coalesce(comments_sq.c.cnt, 0).label('comments_count'))
        .outerjoin(comments_sq, Post.id == comments_sq.c.post_id)
        .order_by(Post.created_at.desc(), Post.id.desc())
    )

    if excluded_ids:
        query = query.filter(Post.user_id.notin_(excluded_ids))

    if cursor:
        dt, row_id = decode_cursor(cursor)
        if dt and row_id:
            query = query.filter(
                db.or_(
                    Post.created_at < dt,
                    db.and_(Post.created_at == dt, Post.id < row_id)
                )
            )

    # Fetch limit + 1 to determine if there are more
    rows = query.limit(limit + 1).all()
    
    has_more = len(rows) > limit
    if has_more:
        rows = rows[:-1]

    posts = [post.to_dict(comments_count=int(count)) for post, count in rows]
    
    next_cursor = None
    if posts:
        last_post = rows[-1][0]
        next_cursor = encode_cursor(last_post.created_at, last_post.id)

    return {
        "posts": posts,
        "next_cursor": next_cursor,
        "has_more": has_more
    }


def create_post(user_id: int, content: str, image_url: str = None) -> Post:
    """
    Create and persist a new post.

    Args:
        user_id: Author's user ID.
        content: Raw post text (will be sanitized).
        image_url: Optional uploaded image URL.

    Returns:
        The newly created Post ORM object.

    Raises:
        ValidationError: If content is empty after sanitization.
    """
    sanitized = bleach.clean(content, tags=[], strip=True).strip()
    if not sanitized:
        raise ValidationError(
            "Post content cannot be empty.",
            errors={"content": ["Content must not be blank after sanitization."]}
        )

    post = Post(user_id=user_id, content=sanitized, image_url=image_url)
    db.session.add(post)
    db.session.flush()  # get post.id before notify

    # Notify followers/connections — placeholder; expand in notification_service
    logger.info(f"Post {post.id} created by user {user_id}")
    db.session.commit()
    return post


def toggle_like(user_id: int, post_id: int) -> dict:
    """
    Toggle a like on a post. Creates or removes the PostLike record
    and updates the denormalized Post.likes_count atomically.

    Args:
        user_id: The liking user's ID.
        post_id: The post to like/unlike.

    Returns:
        {"liked": bool, "likes_count": int}

    Raises:
        NotFoundError: Post does not exist.
    """
    post = db.session.get(Post, post_id)
    if not post:
        raise NotFoundError(f"Post {post_id} not found.")

    existing = PostLike.query.filter_by(user_id=user_id, post_id=post_id).first()

    if existing:
        db.session.delete(existing)
        post.likes_count = max(0, (post.likes_count or 0) - 1)
        liked = False
    else:
        db.session.add(PostLike(user_id=user_id, post_id=post_id))
        post.likes_count = (post.likes_count or 0) + 1
        liked = True

        # Notify post author (don't notify self-likes)
        if post.user_id != user_id:
            liker = db.session.get(User, user_id)
            db.session.add(Notification(
                user_id=post.user_id,
                sender_id=user_id,
                type='like',
                content=f"{liker.name if liker else 'Someone'} liked your post.",
                related_id=post_id,
            ))

    db.session.commit()
    return {"liked": liked, "likes_count": post.likes_count}


def add_comment(user_id: int, post_id: int, content: str) -> PostComment:
    """
    Add a comment to a post.

    Args:
        user_id: Commenter's user ID.
        post_id: Post to comment on.
        content: Raw comment text (will be sanitized).

    Returns:
        The new PostComment ORM object.

    Raises:
        NotFoundError: Post does not exist.
        ValidationError: Content is blank after sanitization.
    """
    post = db.session.get(Post, post_id)
    if not post:
        raise NotFoundError(f"Post {post_id} not found.")

    sanitized = bleach.clean(content, tags=[], strip=True).strip()
    if not sanitized:
        raise ValidationError(
            "Comment cannot be empty.",
            errors={"content": ["Content must not be blank."]}
        )

    comment = PostComment(user_id=user_id, post_id=post_id, content=sanitized)
    db.session.add(comment)
    db.session.flush()

    # Notify post author
    if post.user_id != user_id:
        commenter = db.session.get(User, user_id)
        db.session.add(Notification(
            user_id=post.user_id,
            sender_id=user_id,
            type='comment',
            content=f"{commenter.name if commenter else 'Someone'} commented on your post.",
            related_id=post_id,
        ))

    db.session.commit()
    return comment


def delete_post(user_id: int, post_id: int, is_admin: bool = False) -> None:
    """
    Delete a post. Only the post's author or an admin may delete it.

    Args:
        user_id: Requesting user's ID.
        post_id: Post to delete.
        is_admin: If True, skips ownership check.

    Raises:
        NotFoundError: Post does not exist.
        ForbiddenError: Requester is not the post author (and not an admin).
    """
    post = db.session.get(Post, post_id)
    if not post:
        raise NotFoundError(f"Post {post_id} not found.")

    if not is_admin and post.user_id != user_id:
        raise ForbiddenError("You do not have permission to delete this post.")

    db.session.delete(post)
    db.session.commit()
    logger.info(f"Post {post_id} deleted by user {user_id} (admin={is_admin})")
