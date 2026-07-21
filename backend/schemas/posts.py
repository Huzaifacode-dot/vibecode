"""
schemas/posts.py
----------------
Purpose: Request schemas for post/comment/like endpoints.

Depends on: schemas.base, marshmallow
"""

from marshmallow import fields, validate
from schemas.base import BaseSchema


class CreatePostSchema(BaseSchema):
    """
    Validates POST /create_post payload.
    Note: image upload is multipart and handled separately.
    """
    content = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=5000, error="Post content must be between 1 and 5000 characters."),
        error_messages={"required": "Post content is required."}
    )


class CommentSchema(BaseSchema):
    """Validates POST /comment_post payload."""
    post_id = fields.Int(required=True, error_messages={"required": "post_id is required."})
    content = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=1000, error="Comment must be between 1 and 1000 characters."),
        error_messages={"required": "Comment content is required."}
    )


class LikePostSchema(BaseSchema):
    """Validates POST /like_post payload."""
    post_id = fields.Int(required=True, error_messages={"required": "post_id is required."})
