import os
import logging
import uuid
from flask import Flask, jsonify, send_from_directory, request, g
from flask_cors import CORS
from extensions import db, limiter, migrate
from flask_socketio import SocketIO
from config import config_by_name
from core.exceptions import AppError, ServiceError

# Configure logging
class RequestIdFilter(logging.Filter):
    def filter(self, record):
        try:
            from flask import g as flask_g
            record.request_id = getattr(flask_g, 'request_id', 'N/A')
        except Exception:
            record.request_id = 'N/A'
        return True

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s [%(levelname)s] %(module)s - %(message)s'
)
logger = logging.getLogger(__name__)
logger.addFilter(RequestIdFilter())

# Add FileHandler for 500s
file_handler = logging.FileHandler(os.environ.get('ERROR_LOG_PATH', 'error.log'))
file_handler.setLevel(logging.ERROR)
file_formatter = logging.Formatter('%(asctime)s [%(levelname)s] %(module)s - %(message)s')
file_handler.setFormatter(file_formatter)
file_handler.addFilter(RequestIdFilter())
logger.addHandler(file_handler)

def create_app(config_name=None):
    if not config_name:
        config_name = os.environ.get('FLASK_CONFIG', 'dev')
        
    frontend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'frontend'))
    app = Flask(__name__, static_folder=frontend_dir, static_url_path='')
    
    # Load Config
    config_obj = config_by_name.get(config_name, config_by_name['dev'])
    app.config.from_object(config_obj)
    app.config['SEND_FILE_MAX_AGE_DEFAULT'] = 0

    @app.after_request
    def add_header(response):
        response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, post-check=0, pre-check=0, max-age=0'
        response.headers['Pragma'] = 'no-cache'
        response.headers['Expires'] = '-1'
        return response
    
    # Initialize SocketIO
    socketio = SocketIO(app, cors_allowed_origins='*', logger=True, engineio_logger=True)
    app.extensions['socketio'] = socketio
    
    # Configure Upload folder
    app.config['UPLOAD_FOLDER'] = os.environ.get('UPLOAD_FOLDER') or os.path.join(os.path.abspath(os.path.dirname(__file__)), 'uploads')
    if not os.path.exists(app.config['UPLOAD_FOLDER']):
        os.makedirs(app.config['UPLOAD_FOLDER'])
        
    # Initialize CORS
    CORS(app, supports_credentials=True, origins=["http://127.0.0.1:8080", "http://localhost:8080", "http://localhost:5000", "http://127.0.0.1:5000"])
    
    # Initialize db, migrate, and limiter
    db.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)
    
    @app.before_request
    def before_request():
        g.request_id = str(uuid.uuid4())
        
    @app.after_request
    def after_request(response):
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        return response

        
    # Register blueprints
    from routes.auth import auth_bp
    from routes.posts import posts_bp
    from routes.events import events_bp
    from routes.chat import chat_bp
    from routes.admin import admin_bp
    from routes.notifications import notifications_bp
    from routes.search import search_bp
    from routes.projects import projects_bp
    from routes.moderation import moderation_bp
    from routes.connections import connections_bp
    from routes.ai_assistant import ai_bp
    
    app.register_blueprint(auth_bp, url_prefix='/api/v1')
    app.register_blueprint(posts_bp, url_prefix='/api/v1')
    app.register_blueprint(events_bp, url_prefix='/api/v1')
    app.register_blueprint(chat_bp, url_prefix='/api/v1')
    app.register_blueprint(admin_bp, url_prefix='/api/v1/admin')
    app.register_blueprint(notifications_bp, url_prefix='/api/v1/notifications')
    app.register_blueprint(search_bp, url_prefix='/api/v1/search')
    app.register_blueprint(projects_bp, url_prefix='/api/v1/projects')
    app.register_blueprint(moderation_bp, url_prefix='/api/v1/moderation')
    app.register_blueprint(connections_bp, url_prefix='/api/v1/connections')
    app.register_blueprint(ai_bp, url_prefix='/api/v1/ai')
    
    # Static files routing
    @app.route('/')
    def serve_index():
        response = send_from_directory(app.static_folder, 'index.html')
        response.headers['Cache-Control'] = 'no-cache'
        return response

    @app.route('/<path:path>')
    def serve_static(path):
        if path.startswith('api/'):
            return jsonify({"message": "Resource not found.", "error_code": "not_found"}), 404
            
        file_path = path
        if not os.path.exists(os.path.join(app.static_folder, path)):
            file_path = 'index.html'
            
        response = send_from_directory(app.static_folder, file_path)
        
        # Cache static assets (CSS, JS, images, fonts) for 1 hour
        if path.endswith(('.css', '.js', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.woff2')):
            response.headers['Cache-Control'] = 'public, max-age=3600'
        else:
            response.headers['Cache-Control'] = 'no-cache'
            
        return response

    @app.route('/uploads/<filename>')
    def serve_upload(filename):
        return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

    # Health check route
    @app.route('/api/v1/health', methods=['GET'])
    def health_check():
        return jsonify({"status": "healthy", "config": config_name}), 200

    # ── Centralized error handlers ────────────────────────────────────────────
    @app.errorhandler(AppError)
    def handle_app_error(error: AppError):
        """
        Single handler for every typed AppError subclass.
        Logs at the appropriate level: 5xx as ERROR, 4xx as WARNING.
        Never leaks internal detail to the client.
        """
        if error.http_status >= 500:
            logger.error(
                f"[{g.request_id}] {error.__class__.__name__}: {error.message}",
                extra={"detail": str(error.detail)},
                exc_info=True,
            )
        else:
            logger.warning(
                f"[{g.request_id}] {error.__class__.__name__} ({error.http_status}): {error.message}"
            )
        return jsonify(error.to_dict()), error.http_status

    @app.errorhandler(400)
    def bad_request(error):
        logger.warning(f"[{g.request_id}] 400 Bad Request: {error}")
        return jsonify({"message": "Bad Request", "error_code": "bad_request"}), 400

    @app.errorhandler(404)
    def not_found(error):
        return jsonify({"message": "Resource not found.", "error_code": "not_found"}), 404

    @app.errorhandler(405)
    def method_not_allowed(error):
        return jsonify({"message": "Method not allowed.", "error_code": "method_not_allowed"}), 405

    @app.errorhandler(429)
    def rate_limit_exceeded(error):
        logger.warning(f"[{g.request_id}] Rate limit exceeded")
        return jsonify({"message": "Too many requests. Please slow down.", "error_code": "rate_limit_exceeded"}), 429

    @app.errorhandler(500)
    def internal_server_error(error):
        logger.error(f"[{g.request_id}] Unhandled 500: {error}", exc_info=True)
        return jsonify({"message": "An internal error occurred. Please try again later.", "error_code": "internal_error"}), 500

    from socket_events import register_socket_events
    register_socket_events(socketio)
    
    from models import User, Post, PostComment, PostLike, Event, Message, Notification
    with app.app_context():
        db.create_all()

    return app

if __name__ == '__main__':
    app = create_app()
    from waitress import serve
    print("Starting production server with Waitress on port 5000...")
    serve(app, host='0.0.0.0', port=5000)
