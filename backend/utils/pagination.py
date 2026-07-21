import base64
from datetime import datetime

def encode_cursor(timestamp: datetime, record_id: int) -> str:
    """Encode a datetime and an ID into a base64 string."""
    if not timestamp:
        return None
    # Use isoformat to preserve exact naive datetime string
    raw_str = f"{timestamp.isoformat()}_{record_id}"
    return base64.urlsafe_b64encode(raw_str.encode('utf-8')).decode('utf-8')

def decode_cursor(cursor_str: str) -> tuple[datetime, int]:
    """Decode a base64 cursor string back to (datetime, record_id)."""
    if not cursor_str:
        return None, None
    try:
        raw_str = base64.urlsafe_b64decode(cursor_str.encode('utf-8')).decode('utf-8')
        dt_str, id_str = raw_str.split('_')
        dt = datetime.fromisoformat(dt_str)
        return dt, int(id_str)
    except Exception:
        return None, None
