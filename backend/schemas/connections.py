"""
schemas/connections.py
----------------------
Purpose: Request schemas for connection management endpoints.

Depends on: schemas.base, marshmallow
"""

from marshmallow import fields, validate
from schemas.base import BaseSchema


class SendConnectionSchema(BaseSchema):
    """Validates POST /connections/send payload."""
    user_id = fields.Int(required=True, strict=True, error_messages={"required": "user_id is required."})


class RespondConnectionSchema(BaseSchema):
    """Validates POST /connections/respond payload."""
    connection_id = fields.Int(required=True, strict=True, error_messages={"required": "connection_id is required."})
    action = fields.Str(
        required=True,
        validate=validate.OneOf(['accept', 'reject'], error="action must be 'accept' or 'reject'."),
        error_messages={"required": "action is required."}
    )


class DiscoverPeopleSchema(BaseSchema):
    """Validates GET /connections/people query parameters."""
    q = fields.Str(load_default='')
    page = fields.Int(load_default=1, validate=validate.Range(min=1))
    per_page = fields.Int(load_default=20, validate=validate.Range(min=1, max=50))


class SendMessageSchema(BaseSchema):
    """Validates POST /chat payload."""
    receiver_id = fields.Int(required=True, strict=True, error_messages={"required": "receiver_id is required."})
    content = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=2000, error="Message must be between 1 and 2000 characters."),
        error_messages={"required": "Message content is required."}
    )


class CreateEventSchema(BaseSchema):
    """Validates POST /create_event payload."""
    title = fields.Str(
        required=True,
        validate=validate.Length(min=3, max=200, error="Title must be between 3 and 200 characters."),
        error_messages={"required": "Event title is required."}
    )
    description = fields.Str(
        required=True,
        validate=validate.Length(min=10, max=5000, error="Description must be between 10 and 5000 characters."),
        error_messages={"required": "Event description is required."}
    )
    date = fields.Str(required=True, error_messages={"required": "Event date is required."})
    tags = fields.Str(load_default='')


class AIChatSchema(BaseSchema):
    """Validates POST /ai/chat payload."""
    message = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=1000, error="Message must be between 1 and 1000 characters."),
        error_messages={"required": "Message is required."}
    )
