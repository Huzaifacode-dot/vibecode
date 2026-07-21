"""
tests/unit/test_post_service.py
--------------------------------
Purpose: Unit tests for services/post_service.py.
         Calls service functions directly — no HTTP, no Flask test client.
         Verifies business rules, exception types, and DB side-effects.

Fixtures (from unit/conftest.py): app, clean_db, make_user, make_post
"""

import pytest
from core.exceptions import NotFoundError, ForbiddenError, ValidationError
from services.post_service import create_post, toggle_like, add_comment, delete_post, get_feed
from extensions import db
from models import Post, PostLike, PostComment


class TestCreatePost:
    def test_creates_post_and_persists(self, app, make_user):
        with app.app_context():
            user = make_user()
            post = create_post(user_id=user.id, content="Hello world!")
            assert post.id is not None
            assert post.content == "Hello world!"
            assert post.user_id == user.id

    def test_sanitizes_xss_content(self, app, make_user):
        with app.app_context():
            user = make_user(email="xss@test.com")
            post = create_post(user_id=user.id, content="<script>alert(1)</script>Safe text")
            assert "<script>" not in post.content
            assert "Safe text" in post.content

    def test_strips_html_tags(self, app, make_user):
        with app.app_context():
            user = make_user(email="html@test.com")
            post = create_post(user_id=user.id, content="<b>Bold</b> <em>text</em>")
            # bleach.clean with no allowed tags strips all tags
            assert "<b>" not in post.content
            assert "Bold" in post.content

    def test_raises_validation_error_on_empty_content(self, app, make_user):
        with app.app_context():
            user = make_user(email="empty@test.com")
            with pytest.raises(ValidationError) as exc_info:
                create_post(user_id=user.id, content="   ")
            assert "content" in exc_info.value.errors

    def test_raises_validation_error_on_content_only_tags(self, app, make_user):
        """Content that is only HTML tags should fail after sanitization."""
        with app.app_context():
            user = make_user(email="tagonly@test.com")
            with pytest.raises(ValidationError):
                create_post(user_id=user.id, content="<script></script>")

    def test_stores_image_url_when_provided(self, app, make_user):
        with app.app_context():
            user = make_user(email="img@test.com")
            post = create_post(user_id=user.id, content="Photo post", image_url="/uploads/photo.jpg")
            assert post.image_url == "/uploads/photo.jpg"


class TestToggleLike:
    def test_like_increments_count(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="liker@test.com")
            post = make_post(content="Likeable post")
            result = toggle_like(user_id=user.id, post_id=post.id)
            assert result["liked"] is True
            assert result["likes_count"] == 1

    def test_unlike_decrements_count(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="unliker@test.com")
            post = make_post(content="Toggle post")
            toggle_like(user_id=user.id, post_id=post.id)   # like
            result = toggle_like(user_id=user.id, post_id=post.id)  # unlike
            assert result["liked"] is False
            assert result["likes_count"] == 0

    def test_like_count_never_goes_below_zero(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="floor@test.com")
            post = make_post(content="Floor test")
            # Force likes_count to 0 without a prior like record
            toggle_like(user_id=user.id, post_id=post.id)
            result = toggle_like(user_id=user.id, post_id=post.id)
            assert result["likes_count"] >= 0

    def test_two_users_like_independently(self, app, make_user, make_post):
        with app.app_context():
            u1 = make_user(email="u1like@test.com")
            u2 = make_user(email="u2like@test.com")
            post = make_post(content="Two likes")
            toggle_like(user_id=u1.id, post_id=post.id)
            result = toggle_like(user_id=u2.id, post_id=post.id)
            assert result["likes_count"] == 2

    def test_raises_not_found_for_missing_post(self, app, make_user):
        with app.app_context():
            user = make_user(email="notfound@test.com")
            with pytest.raises(NotFoundError):
                toggle_like(user_id=user.id, post_id=99999)

    def test_like_creates_postlike_record(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="record@test.com")
            post = make_post(content="Record test")
            toggle_like(user_id=user.id, post_id=post.id)
            like = PostLike.query.filter_by(user_id=user.id, post_id=post.id).first()
            assert like is not None

    def test_unlike_removes_postlike_record(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="remove@test.com")
            post = make_post(content="Remove record")
            toggle_like(user_id=user.id, post_id=post.id)
            toggle_like(user_id=user.id, post_id=post.id)
            like = PostLike.query.filter_by(user_id=user.id, post_id=post.id).first()
            assert like is None


class TestAddComment:
    def test_adds_comment_and_persists(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="commenter@test.com")
            post = make_post(content="Commentable")
            comment = add_comment(user_id=user.id, post_id=post.id, content="Great post!")
            assert comment.id is not None
            assert comment.content == "Great post!"
            assert comment.post_id == post.id

    def test_sanitizes_comment_content(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="csanitize@test.com")
            post = make_post(content="Post to comment on")
            comment = add_comment(
                user_id=user.id, post_id=post.id,
                content="<img src=x onerror=alert(1)>Safe"
            )
            assert "<img" not in comment.content
            assert "Safe" in comment.content

    def test_raises_not_found_for_missing_post(self, app, make_user):
        with app.app_context():
            user = make_user(email="cnf@test.com")
            with pytest.raises(NotFoundError):
                add_comment(user_id=user.id, post_id=99999, content="Won't work")

    def test_raises_validation_error_on_empty_content(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="cempty@test.com")
            post = make_post(content="Empty comment target")
            with pytest.raises(ValidationError) as exc_info:
                add_comment(user_id=user.id, post_id=post.id, content="  ")
            assert "content" in exc_info.value.errors


class TestDeletePost:
    def test_owner_can_delete(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="owner@test.com")
            post = make_post(user_id=user.id, content="My post")
            post_id = post.id
            delete_post(user_id=user.id, post_id=post_id)
            assert db.session.get(Post, post_id) is None

    def test_non_owner_cannot_delete(self, app, make_user, make_post):
        with app.app_context():
            owner = make_user(email="postowner@test.com")
            other = make_user(email="other@test.com")
            post = make_post(user_id=owner.id, content="Owner's post")
            with pytest.raises(ForbiddenError):
                delete_post(user_id=other.id, post_id=post.id)

    def test_admin_can_delete_any_post(self, app, make_user, make_post):
        with app.app_context():
            owner = make_user(email="owner2@test.com")
            admin = make_user(email="admin@test.com", is_admin=True)
            post = make_post(user_id=owner.id, content="Admin deletes this")
            post_id = post.id
            delete_post(user_id=admin.id, post_id=post_id, is_admin=True)
            assert db.session.get(Post, post_id) is None

    def test_raises_not_found_for_missing_post(self, app, make_user):
        with app.app_context():
            user = make_user(email="dnf@test.com")
            with pytest.raises(NotFoundError):
                delete_post(user_id=user.id, post_id=99999)


class TestGetFeed:
    def test_returns_posts_in_desc_order(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="feeder@test.com")
            p1 = make_post(user_id=user.id, content="First post")
            p2 = make_post(user_id=user.id, content="Second post")
            result = get_feed(current_user_id=user.id, cursor=None, limit=10)
            ids = [p["id"] for p in result["posts"]]
            # Most recent first
            assert ids.index(p2.id) < ids.index(p1.id)

    def test_pagination_limits_results(self, app, make_user, make_post):
        with app.app_context():
            user = make_user(email="paginate@test.com")
            for i in range(8):
                make_post(user_id=user.id, content=f"Post {i}")
            result = get_feed(current_user_id=user.id, cursor=None, limit=3)
            assert len(result["posts"]) == 3
            assert result["has_more"] is True
            assert result["next_cursor"] is not None
            
            # test next page
            result2 = get_feed(current_user_id=user.id, cursor=result["next_cursor"], limit=10)
            assert len(result2["posts"]) == 5
            assert result2["has_more"] is False

    def test_excludes_blocked_users_posts(self, app, make_user, make_post):
        with app.app_context():
            viewer = make_user(email="viewer@test.com")
            blocked_user = make_user(email="blocked@test.com")
            make_post(user_id=blocked_user.id, content="Blocked content")
            # Create block relationship
            from models import Block
            db.session.add(Block(blocker_id=viewer.id, blocked_id=blocked_user.id))
            db.session.commit()
            result = get_feed(current_user_id=viewer.id, cursor=None, limit=10)
            post_user_ids = [p["user_id"] for p in result["posts"]]
            assert blocked_user.id not in post_user_ids

    def test_empty_feed_returns_valid_structure(self, app, make_user):
        with app.app_context():
            user = make_user(email="empty_feed@test.com")
            result = get_feed(current_user_id=user.id, cursor=None, limit=10)
            assert result["posts"] == []
            assert result["has_more"] is False
            assert result["next_cursor"] is None
