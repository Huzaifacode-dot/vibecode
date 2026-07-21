import re
from flask import request

def require_fields(data, fields):
    """
    Validates that the given fields exist and are not empty in data dict.
    Returns a list of missing fields or None if all exist.
    """
    if not data:
        return fields
    missing = [field for field in fields if field not in data or not str(data[field]).strip()]
    return missing if missing else None

def validate_email(email):
    """
    Validates email format using regex.
    """
    pattern = r'^[\w\.-]+@[\w\.-]+\.\w+$'
    return re.match(pattern, email) is not None

def validate_password(password):
    """
    Validates password length (at least 6 characters).
    """
    return len(password) >= 6

def validate_pagination(default_page=1, default_per_page=10, max_per_page=100):
    """
    Parses request.args for 'page' and 'per_page'.
    Returns (page, per_page).
    """
    try:
        page = int(request.args.get('page', default_page))
        if page < 1:
            page = default_page
    except ValueError:
        page = default_page

    try:
        per_page = int(request.args.get('per_page', default_per_page))
        if per_page < 1:
            per_page = default_per_page
        elif per_page > max_per_page:
            per_page = max_per_page
    except ValueError:
        per_page = default_per_page

    return page, per_page
