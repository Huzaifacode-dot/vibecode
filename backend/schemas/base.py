"""
schemas/base.py
---------------
Purpose: Shared Marshmallow base class and a load_or_raise() helper
         that converts Marshmallow ValidationError into our typed
         core.exceptions.ValidationError automatically.

Depends on: marshmallow, core.exceptions
"""

from marshmallow import Schema, pre_load, EXCLUDE
from core.exceptions import ValidationError as AppValidationError


class BaseSchema(Schema):
    """
    Base schema for all CampusConnect schemas.

    Behaviour:
      - Unknown fields are excluded (not rejected) by default — forward-compat.
      - Strips leading/trailing whitespace from all string fields automatically.
      - Provides a load_and_validate() classmethod that raises AppValidationError
        (not marshmallow.ValidationError) so the centralized error handler catches it.
    """

    class Meta:
        unknown = EXCLUDE  # silently drop unknown fields

    @pre_load
    def strip_strings(self, data: dict, **kwargs) -> dict:
        """Strip whitespace from all top-level string values before field validation."""
        return {
            k: v.strip() if isinstance(v, str) else v
            for k, v in data.items()
        }

    @classmethod
    def load_and_validate(cls, data: dict) -> dict:
        """
        Deserialize and validate `data`.

        Returns:
            Deserialized dict on success.

        Raises:
            core.exceptions.ValidationError: with field-level `errors` dict
            if any field fails validation.
        """
        schema = cls()
        from marshmallow import ValidationError as MarshmallowError
        try:
            return schema.load(data)
        except MarshmallowError as exc:
            # Flatten message for the top-level `message` field
            field_errors = exc.messages
            first_field = next(iter(field_errors))
            first_messages = field_errors[first_field]
            first_msg = first_messages[0] if isinstance(first_messages, list) else str(first_messages)
            raise AppValidationError(
                message=f"Validation failed: {first_field} — {first_msg}",
                errors=field_errors,
            )
