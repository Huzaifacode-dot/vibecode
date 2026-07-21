"""
services/__init__.py
--------------------
Purpose: Package for business logic services.
         Services are the single source of truth for domain rules.
         They accept plain Python values, not Flask request objects,
         so they are fully testable in isolation.

Layering contract:
    Route → Schema.load_and_validate() → Service.method() → return dict/Model
    Routes must NOT embed business logic.
    Services must NOT import flask.request or flask.g.
    Services CAN import and use the db session directly (repository layer is a future step).
"""
