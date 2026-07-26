from flask import Blueprint, request, jsonify
from extensions import db
from utils.auth import login_required
from core.exceptions import ValidationError

ai_bp = Blueprint('ai', __name__)

CAMPUS_RESPONSES = {
    "hi": "Hello! How can I assist you with CampusConnect today? 👋",
    "hello": "Hi there! I'm your CampusConnect AI assistant. Ask me about events, attendance, projects, or your profile!",
    "attendance": "You can check your attendance under the **Attendance** section. It uses our ML Logistic Regression model to predict your risk level. If you're below 75%, you'll get a risk alert!",
    "event": "Head to the **Events** section to see upcoming campus events and workshops. You can create your own event and invite others to participate!",
    "project": "The **Skill Gap Analyzer** matches you to projects using a TF-IDF cosine similarity model. Go to the Skill Gap section and select a project to see your match score!",
    "skill": "Update your skills in the **Profile** section. The more skills you add, the better your AI-powered teammate recommendations become!",
    "recommendation": "AI-powered teammate recommendations appear on your **Dashboard**. They are powered by a scikit-learn cosine similarity model comparing skill vectors.",
    "chat": "Send direct messages from the **Messages** section. You can start a conversation with anyone in the platform!",
    "profile": "You can edit your profile, upload a profile photo, add skills and interests from the **Profile** section. Keep it updated for better matches!",
    "admin": "Only System Administrators can access the Admin Panel. It includes ML model training, audit logs, and user management.",
    "help": "Here's what I can help you with:\n- 📅 **Events**: Find and join campus events\n- 📊 **Attendance**: Track and predict attendance risk\n- 🤝 **Projects**: Find teammates with AI matching\n- 💬 **Chat**: Message other students directly\n- 👤 **Profile**: Update skills and interests",
    "thanks": "You're welcome! 😊 Let me know if you need anything else!",
    "bye": "Goodbye! Have a great day on campus! 🎓",
}

FALLBACK_RESPONSE = (
    "I'm sorry, I didn't quite understand that. Try asking about: "
    "**attendance**, **events**, **projects**, **skills**, **recommendations**, **chat**, or **profile**. "
    "You can also type **help** to see all options!"
)

@ai_bp.route('/chat', methods=['POST'])
@login_required
def ai_chat(current_user):
    data = request.get_json() or {}
    message = data.get('message', '').strip().lower()

    if not message:
        raise ValidationError("Message cannot be empty.", errors={"message": ["Required."]})

    # Find best matching keyword
    response = FALLBACK_RESPONSE
    for keyword, reply in CAMPUS_RESPONSES.items():
        if keyword in message:
            response = reply
            break

    user_name = current_user.name.split()[0] if current_user.name and current_user.name.split() else "User"
    return jsonify({
        "response": response,
        "user_name": user_name
    }), 200
