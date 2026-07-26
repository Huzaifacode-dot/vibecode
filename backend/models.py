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
    username = db.Column(db.String(80), unique=True, nullable=True)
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

    # Onboarding
    onboarding_completed = db.Column(db.Boolean, default=False)
    onboarding_step = db.Column(db.Integer, default=0)

    # Extended profile fields (collected during onboarding)
    phone = db.Column(db.String(30), nullable=True)
    date_of_birth = db.Column(db.String(20), nullable=True)
    college = db.Column(db.String(120), nullable=True)
    department = db.Column(db.String(100), nullable=True)
    degree = db.Column(db.String(100), nullable=True)
    semester = db.Column(db.String(20), nullable=True)
    github_url = db.Column(db.String(255), nullable=True)
    linkedin_url = db.Column(db.String(255), nullable=True)
    portfolio_url = db.Column(db.String(255), nullable=True)
    
    # Relationships
    skills = db.relationship('Skill', backref='user', lazy='selectin', cascade="all, delete-orphan")
    interests = db.relationship('Interest', backref='user', lazy='selectin', cascade="all, delete-orphan")
    events_created = db.relationship('Event', backref='creator', lazy=True, cascade="all, delete-orphan")
    attendance_records = db.relationship('AttendanceRecord', backref='user', lazy=True, cascade="all, delete-orphan")
    posts = db.relationship('Post', backref='author', lazy=True, cascade="all, delete-orphan")
    post_likes = db.relationship('PostLike', backref='user', lazy=True, cascade="all, delete-orphan")
    post_comments = db.relationship('PostComment', backref='author', lazy=True, cascade="all, delete-orphan")
    event_rsvps = db.relationship('EventRSVP', backref='user', lazy=True, cascade="all, delete-orphan")
    communities = db.relationship('CommunityMember', backref='user', lazy=True, cascade="all, delete-orphan")
    resources = db.relationship('Resource', backref='uploader', lazy=True, cascade="all, delete-orphan")
    education = db.relationship('Education', backref='user', lazy='selectin', cascade="all, delete-orphan")
    experience = db.relationship('Experience', backref='user', lazy='selectin', cascade="all, delete-orphan")
    
    @property
    def profile_completion(self):
        score = 0
        # Basic Info (30%): name, username, bio >= 20 chars
        if self.name and self.username and self.bio and len(self.bio.strip()) >= 20:
            score += 30
        
        # Academic Info (30%): college, degree, department/branch, year
        if self.college and self.degree and (self.department or self.branch) and self.year:
            score += 30
            
        # Skills & Interests (30%): >= 3 skills, >= 3 interests
        if len(self.skills) >= 3 and len(self.interests) >= 3:
            score += 30
            
        # Optional Info (10%): Any one of these indicates they added optional info
        if self.phone or self.date_of_birth or self.github_url or self.linkedin_url or self.portfolio_url or len(self.education) > 0 or len(self.experience) > 0:
            score += 10
            
        return score

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "username": self.username,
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
            "education": [{"id": e.id, "school": e.school, "degree": e.degree, "start_year": e.start_year, "end_year": e.end_year} for e in self.education],
            "experience": [{"id": e.id, "company": e.company, "role": e.role, "duration": e.duration, "description": e.description} for e in self.experience],
            "is_suspended": self.is_suspended,
            "is_verified": self.is_verified,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            # Onboarding
            "onboarding_completed": self.onboarding_completed,
            "onboarding_step": self.onboarding_step,
            "profile_completion": self.profile_completion,
            # Extended profile
            "phone": self.phone,
            "date_of_birth": self.date_of_birth,
            "college": self.college,
            "department": self.department,
            "degree": self.degree,
            "semester": self.semester,
            "github_url": self.github_url,
            "linkedin_url": self.linkedin_url,
            "portfolio_url": self.portfolio_url,
        }

class Report(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    reporter_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    target_type = db.Column(db.String(50), nullable=False) # user, post, message, comment
    target_id = db.Column(db.Integer, nullable=False)
    reason = db.Column(db.String(255), nullable=False)
    status = db.Column(db.String(50), default='pending') # pending, resolved, dismissed
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    reporter = db.relationship('User', backref=db.backref('reports_filed', cascade='all, delete-orphan'), lazy=True)

class Block(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    blocker_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    blocked_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        db.Index('idx_blocker_blocked', 'blocker_id', 'blocked_id', unique=True),
    )

    blocker = db.relationship('User', foreign_keys=[blocker_id], backref=db.backref('blocking', cascade='all, delete-orphan'), lazy=True)
    blocked = db.relationship('User', foreign_keys=[blocked_id], backref=db.backref('blocked_by', cascade='all, delete-orphan'), lazy=True)


class AdminAuditLog(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    admin_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    action = db.Column(db.String(255), nullable=False)
    target_id = db.Column(db.Integer, nullable=True)
    timestamp = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    admin = db.relationship('User', foreign_keys=[admin_id], backref=db.backref('admin_logs', cascade='all, delete-orphan'), lazy=True)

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

class Education(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    school = db.Column(db.String(200), nullable=False)
    degree = db.Column(db.String(200), nullable=False)
    start_year = db.Column(db.String(20), nullable=False)
    end_year = db.Column(db.String(20), nullable=False)

class Experience(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    company = db.Column(db.String(200), nullable=False)
    role = db.Column(db.String(200), nullable=False)
    duration = db.Column(db.String(100), nullable=False)
    description = db.Column(db.Text, nullable=True)


# ── New Models: Communities, Resources, RSVPs ───────────────────────────────

class Community(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False, unique=True)
    description = db.Column(db.Text, nullable=True)
    banner_url = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    members = db.relationship('CommunityMember', backref='community', lazy=True, cascade="all, delete-orphan")
    
    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description,
            "banner_url": self.banner_url,
            "member_count": len(self.members),
            "created_at": self.created_at.isoformat() if self.created_at else None
        }

class CommunityMember(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    community_id = db.Column(db.Integer, db.ForeignKey('community.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    role = db.Column(db.String(50), default='member') # member, admin
    joined_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

class Resource(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text, nullable=True)
    file_url = db.Column(db.String(255), nullable=False)
    subject = db.Column(db.String(100), nullable=True)
    uploader_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    downloads = db.Column(db.Integer, default=0)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "description": self.description,
            "file_url": self.file_url,
            "subject": self.subject,
            "uploader_id": self.uploader_id,
            "uploader_name": self.uploader.name if self.uploader else "Unknown",
            "downloads": self.downloads,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }

class EventRSVP(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    event_id = db.Column(db.Integer, db.ForeignKey('event.id'), nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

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

    __table_args__ = (
        db.Index('idx_post_created_at', 'created_at'),
    )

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

    __table_args__ = (
        db.Index('idx_postcomment_post_id', 'post_id'),
    )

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
    
    user = db.relationship('User', backref=db.backref('refresh_tokens', cascade='all, delete-orphan'), lazy=True)

class Notification(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    sender_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=True)
    type = db.Column(db.String(50), nullable=False)
    content = db.Column(db.String(255), nullable=False)
    related_id = db.Column(db.Integer, nullable=True)
    is_read = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))
    
    __table_args__ = (
        db.Index('idx_notification_user_is_read', 'user_id', 'is_read'),
    )
    
    sender = db.relationship('User', foreign_keys=[sender_id], lazy=True)
    user = db.relationship('User', foreign_keys=[user_id], backref=db.backref('notifications', cascade='all, delete-orphan'), lazy=True)
    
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
    
    user = db.relationship('User', backref=db.backref('project_memberships', cascade='all, delete-orphan'), lazy=True)
    
    def to_dict(self):
        return {
            "id": self.id,
            "project_id": self.project_id,
            "user_id": self.user_id,
            "user_name": self.user.name if self.user else "Unknown",
            "status": self.status,
            "role": self.role
        }
