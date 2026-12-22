"""Vercel serverless entry point for CampusConnect AI.

Vercel's filesystem is read-only except /tmp, so the SQLite database, uploads
and error log live there. Set DATABASE_URL (PostgreSQL) in the Vercel project
to get data that persists across cold starts and instances.
"""
import os
import sys

BACKEND_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'backend')
sys.path.insert(0, BACKEND_DIR)

TMP = '/tmp' if os.path.isdir('/tmp') else os.environ.get('TEMP', '.')
os.environ.setdefault('UPLOAD_FOLDER', os.path.join(TMP, 'uploads'))
os.environ.setdefault('ERROR_LOG_PATH', os.path.join(TMP, 'error.log'))

db_url = os.environ.get('DATABASE_URL')
if db_url:
    if db_url.startswith('postgres://'):
        db_url = db_url.replace('postgres://', 'postgresql://', 1)
    os.environ['DATABASE_URL_DEV'] = db_url
    needs_seed = None  # decided after connecting
else:
    sqlite_path = os.path.join(TMP, 'campusconnect.db')
    needs_seed = not os.path.exists(sqlite_path)
    os.environ['DATABASE_URL_DEV'] = 'sqlite:///' + sqlite_path.replace('\\', '/')

import seed  # noqa: E402  (builds the Flask app and creates tables)

app = seed.app

if needs_seed is None:
    with app.app_context():
        from models import User
        needs_seed = User.query.first() is None
if needs_seed:
    seed.seed_database()
