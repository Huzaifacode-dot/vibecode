"""
schemas/__init__.py
-------------------
Purpose: Package for all Marshmallow request/response schemas.
         Import schemas from their domain modules; never import
         directly from this file to avoid circular dependency issues.

Usage:
    from schemas.auth import SignupSchema, LoginSchema
    from schemas.posts import CreatePostSchema
"""
