from extensions import db
from datetime import datetime, timezone

class Subject(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    subject_name = db.Column(db.String(100), nullable=False)
    total_classes = db.Column(db.Integer, nullable=False, default=40)
    
    def to_dict(self):
        return {
            "id": self.id,
            "subject_name": self.subject_name,
            "total_classes": self.total_classes
        }

class AttendanceRecord(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    subject_id = db.Column(db.Integer, db.ForeignKey('subject.id'), nullable=False)
    classes_attended = db.Column(db.Integer, nullable=False, default=0)
    recent_absences_last_5 = db.Column(db.Integer, nullable=False, default=0)
    days_since_last_present = db.Column(db.Integer, nullable=False, default=0)
    
    __table_args__ = (
        db.Index('idx_attendance_user_subject', 'user_id', 'subject_id'),
    )
    
    subject = db.relationship('Subject', backref='attendance_records', lazy=True)
    
    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "subject_id": self.subject_id,
            "subject_name": self.subject.subject_name if self.subject else "",
            "total_classes": self.subject.total_classes if self.subject else 0,
            "classes_attended": self.classes_attended,
            "recent_absences_last_5": self.recent_absences_last_5,
            "days_since_last_present": self.days_since_last_present
        }

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    branch = db.Column(db.String(50))
    year = db.Column(db.String(20))
    bio = db.Column(db.Text)
    role = db.Column(db.String(50), default='student') # student, faculty, admin
    is_admin = db.Column(db.Boolean, default=False)
    is_suspicious = db.Column(db.Boolean, default=False)
    is_suspended = db.Column(db.Boolean, default=False)
    is_verified = db.Column(db.Boolean, default=False)
    verification_token = db.Column(db.String(255), nullable=True)
    verification_expires = db.Column(db.DateTime, nullable=True)
    reset_token = db.Column(db.String(255), nullable=True)
    reset_expires = db.Column(db.DateTime, nullable=True)
    trust_score = db.Column(db.Integer, default=50)
    profile_photo = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    # Relationships
    skills = db.relationship('Skill', backref='user', lazy=True, cascade="all, delete-orphan")
    interests = db.relationship('Interest', backref='user', lazy=True, cascade="all, delete-orphan")
    events_created = db.relationship('Event', backref='creator', lazy=True, cascade="all, delete-orphan")
    attendance_records = db.relationship('AttendanceRecord', backref='user', lazy=True, cascade="all, delete-orphan")
    posts = db.relationship('Post', backref='author', lazy=True, cascade="all, delete-orphan")
    post_likes = db.relationship('PostLike', backref='user', lazy=True, cascade="all, delete-orphan")
    post_comments = db.relationship('PostComment', backref='author', lazy=True, cascade="all, delete-orphan")
    
    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "branch": self.branch,
            "year": self.year,
            "bio": self.bio,
            "role": self.role,
            "is_admin": self.is_admin,
            "is_suspicious": self.is_suspicious,
            "trust_score": self.trust_score,
            "profile_photo": self.profile_photo,
            "skills": [s.skill_name for s in self.skills],
            "interests": [i.interest_name for i in self.interests],
            "is_suspended": self.is_suspended,
            "is_verified": self.is_verified,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }

class Report(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    reporter_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    target_type = db.Column(db.String(50), nullable=False) # user, post, message, comment
    target_id = db.Column(db.Integer, nullable=False)
    reason = db.Column(db.String(255), nullable=False)
    status = db.Column(db.String(50), default='pending') # pending, resolved, dismissed
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    reporter = db.relationship('User', backref='reports_filed', lazy=True)

class Block(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    blocker_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    blocked_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        db.Index('idx_blocker_blocked', 'blocker_id', 'blocked_id', unique=True),
    )

    blocker = db.relationship('User', foreign_keys=[blocker_id], backref='blocking', lazy=True)
    blocked = db.relationship('User', foreign_keys=[blocked_id], backref='blocked_by', lazy=True)


class AdminAuditLog(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    admin_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    action = db.Column(db.String(255), nullable=False)
    target_id = db.Column(db.Integer, nullable=True)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    admin = db.relationship('User', foreign_keys=[admin_id], backref='admin_logs', lazy=True)

    def to_dict(self):
        return {
            "id": self.id,
            "admin_id": self.admin_id,
            "admin_name": self.admin.name if self.admin else "Unknown",
            "action": self.action,
            "target_id": self.target_id,
            "timestamp": self.timestamp.strftime("%Y-%m-%d %H:%M:%S")
        }

class Skill(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    skill_name = db.Column(db.String(100), nullable=False)

class Interest(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    interest_name = db.Column(db.String(100), nullable=False)

class Event(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    creator_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=False)
    date = db.Column(db.String(100), nullable=False)
    tags = db.Column(db.String(200), nullable=True) # Comma-separated
    
    participants = db.relationship('EventParticipant', backref='event', lazy=True, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "creator_id": self.creator_id,
            "creator_name": self.creator.name if self.creator else None,
            "title": self.title,
            "description": self.description,
            "date": self.date,
            "tags": self.tags,
            "participants": len(self.participants)
        }

class EventParticipant(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey('event.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)

class Message(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    sender_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    receiver_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    content = db.Column(db.Text, nullable=False)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    is_read = db.Column(db.Boolean, default=False)

    __table_args__ = (
        db.Index('idx_message_sender_receiver', 'sender_id', 'receiver_id'),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "sender_id": self.sender_id,
            "receiver_id": self.receiver_id,
            "content": self.content,
            "timestamp": self.timestamp.strftime("%Y-%m-%d %H:%M:%S"),
            "is_read": self.is_read
        }

class Connection(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user1_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    user2_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    status = db.Column(db.String(50), default='pending') # pending, accepted

class ProjectRequirement(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    project_name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    required_skills = db.Column(db.String(500), nullable=False) # Comma-separated list of skills

    def to_dict(self):
        return {
            "id": self.id,
            "project_name": self.project_name,
            "description": self.description,
            "required_skills": [s.strip() for s in self.required_skills.split(',') if s.strip()]
        }

class Post(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    content = db.Column(db.Text, nullable=False)
    image_url = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    likes_count = db.Column(db.Integer, default=0)

    comments = db.relationship('PostComment', backref='post', lazy=True, cascade="all, delete-orphan")
    likes = db.relationship('PostLike', backref='post', lazy=True, cascade="all, delete-orphan")

    def to_dict(self, comments_count=None):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "author_name": self.author.name if getattr(self, 'author', None) else "Unknown",
            "author_photo": self.author.profile_photo if getattr(self, 'author', None) else None,
            "content": self.content,
            "image_url": self.image_url,
            "created_at": self.created_at.strftime("%Y-%m-%d %H:%M:%S"),
            "likes_count": self.likes_count,
            "comments_count": comments_count if comments_count is not None else len(self.comments)
        }

class PostLike(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    post_id = db.Column(db.Integer, db.ForeignKey('post.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)

class PostComment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    post_id = db.Column(db.Integer, db.ForeignKey('post.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def to_dict(self):
        return {
            "id": self.id,
            "post_id": self.post_id,
            "user_id": self.user_id,
            "author_name": self.author.name if getattr(self, 'author', None) else "Unknown",
            "author_photo": self.author.profile_photo if getattr(self, 'author', None) else None,
            "content": self.content,
            "created_at": self.created_at.strftime("%Y-%m-%d %H:%M:%S")
        }

class RefreshToken(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    token_hash = db.Column(db.String(255), nullable=False, unique=True)
    expires_at = db.Column(db.DateTime, nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    is_revoked = db.Column(db.Boolean, default=False)
    
    user = db.relationship('User', backref='refresh_tokens', lazy=True)

class Notification(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    sender_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=True)
    type = db.Column(db.String(50), nullable=False)
    content = db.Column(db.String(255), nullable=False)
    related_id = db.Column(db.Integer, nullable=True)
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    sender = db.relationship('User', foreign_keys=[sender_id], lazy=True)
    user = db.relationship('User', foreign_keys=[user_id], backref='notifications', lazy=True)
    
    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "sender_id": self.sender_id,
            "sender_name": self.sender.name if getattr(self, 'sender', None) else "System",
            "sender_photo": self.sender.profile_photo if getattr(self, 'sender', None) else None,
            "type": self.type,
            "content": self.content,
            "related_id": self.related_id,
            "is_read": self.is_read,
            "created_at": self.created_at.strftime("%Y-%m-%d %H:%M:%S")
        }

class Project(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    created_by = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    members = db.relationship('ProjectMember', backref='project', lazy=True, cascade="all, delete-orphan")
    
    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "created_by": self.created_by,
            "created_at": self.created_at.strftime("%Y-%m-%d %H:%M:%S"),
            "members": [m.to_dict() for m in self.members]
        }

class ProjectMember(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    project_id = db.Column(db.Integer, db.ForeignKey('project.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    status = db.Column(db.String(50), default='pending') # pending, accepted, rejected
    role = db.Column(db.String(50), default='member') # owner, member
    
    user = db.relationship('User', backref='project_memberships', lazy=True)
    
    def to_dict(self):
        return {
            "id": self.id,
            "project_id": self.project_id,
            "user_id": self.user_id,
            "user_name": self.user.name if self.user else "Unknown",
            "status": self.status,
            "role": self.role
        }
