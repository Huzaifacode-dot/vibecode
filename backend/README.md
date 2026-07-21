# CampusConnect AI - Refactored Backend

The CampusConnect AI backend has been refactored from a monolithic `app.py` structure into a clean, modular, and maintainable architecture using Flask Blueprints, modern SQLAlchemy features, and a separated machine learning layer.

## Key Changes
1. **Application Factory Pattern**: Config, extensions, database session, blueprint registrations, logging, and centralized JSON error handlers are structured inside `app.py` using `create_app()`.
2. **Flask Blueprints**: All API endpoints have been grouped into logical routers inside the `routes/` directory.
3. **Dedicated Machine Learning Package (`ml/`)**: Cosine similarity teammate recommendations, Isolation Forest fake profile detection, and Logistic Regression attendance risk prediction are now separated from the route handlers.
4. **JWT & Permissions Decorators**: `@login_required` and `@roles_required(...)` are defined in `utils/auth.py` and protect routes elegantly instead of manual header extraction.
5. **Pagination**: All feed queries, events list, messages, and admin users support pagination natively with `?page=&per_page=` parameters.
6. **SQLAlchemy Modernization**: Replaced deprecated query APIs with modern `db.session.get(...)` and replaced `datetime.utcnow()` with timezone-aware `datetime.now(timezone.utc)` timestamps.
7. **Comprehensive Pytest Suite**: Integrated unit and integration tests covering authentication, feed pagination, likes, comments, and machine learning components.

---

## File Layout

```
backend/
  app.py                    # Application factory, error handlers, static routing
  config.py                 # Environment configurations (SQLite & PostgreSQL)
  extensions.py             # Shared db = SQLAlchemy() to prevent circular imports
  models.py                 # Core database schemas with timezone-aware datetimes
  requirements.txt          # Updated dependencies (numpy>=2.0, pytest, etc.)
  ml/
    recommendation.py       # TF-IDF + Cosine Similarity matching
    fake_detection.py       # Isolation Forest profile scans
    attendance_predictor.py # Logistic Regression risk prediction
  routes/
    auth.py                 # JWT token generation, sign up, login, profile (/me)
    posts.py                # Posts creation/deletion, feeds (paginated), likes, comments
    events.py               # Events list (paginated) & event join/create/delete
    chat.py                 # Conversations, messaging, paginated logs
    attendance.py           # Attendance marking, status tracking, predictions
    recommendations.py      # Recommendations & Skill Gap Analyzer endpoints
    admin.py                # User moderation, stats, fake profile scans, logs
  utils/
    auth.py                 # Authentication and role checking decorators
    validators.py           # Field, email, password, and pagination validators
  tests/
    conftest.py             # Database and auth client fixtures for pytest
    test_auth.py            # Registration and authentication tests
    test_posts.py           # Social feed, pagination, likes, and comment tests
    test_ml_features.py     # Recommendations, skill gap, and attendance risk tests
```

---

## How to Run locally

### 1. Initialize and Seed the Database
1. Open a terminal in the `backend/` directory.
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the database seed script:
   ```bash
   python seed.py
   ```

### 2. Start the Flask server
Start the development server:
```bash
python app.py
```
The API will run at `http://127.0.0.1:5000`.

---

## Running Tests
Run the pytest test suite:
```bash
pytest
```

---

## PostgreSQL Production Setup
To switch to PostgreSQL in production:
1. Provide the `DATABASE_URL` environment variable starting with `postgresql://` or `postgres://`.
2. Set the `FLASK_CONFIG` environment variable to `prod`:
   ```bash
   # Linux/MacOS
   export FLASK_CONFIG=prod
   # Windows PowerShell
   $env:FLASK_CONFIG="prod"
   ```
The app factory automatically loads `ProductionConfig` from `config.py`, normalizes the `postgres://` connection string prefix to `postgresql://` for SQLAlchemy compatibility, and establishes the database connection.
