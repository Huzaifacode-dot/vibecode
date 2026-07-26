from extensions import db
from models import User
from app import create_app

app = create_app()
import json

with app.app_context():
    u = User.query.order_by(User.id.desc()).first()
    print("Latest user:", u.email)
    print("onboarding_completed:", type(u.onboarding_completed), u.onboarding_completed)
    print("to_dict:", json.dumps(u.to_dict()))
