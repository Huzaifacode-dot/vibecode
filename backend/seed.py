# --- backend/seed.py ---
from app import create_app
app = create_app('dev')
from database import db
from models import User, Skill, Interest, Event, Community, CommunityMember, Resource, EventRSVP
from werkzeug.security import generate_password_hash
import random
import traceback

def seed_database():
    with app.app_context():
        # Ensure new schema tables exist
        db.create_all()
        
        # Clear existing data
        db.drop_all()
        db.create_all()

        print("Seeding database with realistic student networking data...")

        # Skills and Interests pool
        skills_pool = ["python", "java", "react", "html", "css", "machine learning", "data science", "sql", "node.js", "docker", "aws", "next.js", "tailwind css", "pytorch", "figma"]
        interests_pool = ["hackathons", "ai research", "web dev", "app dev", "cloud computing", "open source", "cybersecurity", "ui/ux design", "product management"]
        branches = ["Computer Science", "Information Technology", "Electronics", "Mechanical", "Data Science", "Artificial Intelligence"]
        years = ["1st Year", "2nd Year", "3rd Year", "4th Year"]

        realistic_students = [
            ("Priya Sharma", "Computer Science", "3rd Year", "Enthusiastic developer focusing on AI research and deep learning models."),
            ("Arjun Verma", "Information Technology", "3rd Year", "Full-stack engineer passionate about React, Next.js, and system architecture."),
            ("Anjali Nair", "Computer Science", "4th Year", "Competitive programmer, open-source contributor, and incoming software analyst."),
            ("Rohan Das", "Data Science", "2nd Year", "Data analyst exploring big data pipelines, pandas, SQL, and Tableau dashboards."),
            ("Dev Patel", "Electronics", "3rd Year", "IoT developer building smart campus systems and embedded hardware controllers."),
            ("Sneha Rao", "Information Technology", "4th Year", "Product enthusiast and UI/UX designer. Loves crafting seamless user interfaces."),
            ("Vikram Malhotra", "Mechanical", "2nd Year", "Robotics designer combining mechanical structures with Arduino controllers."),
            ("Neha Gupta", "Computer Science", "3rd Year", "Cybersecurity student interested in cryptography, ethical hacking, and secure protocols."),
            ("Siddharth Kapoor", "Artificial Intelligence", "3rd Year", "NLP enthusiast working on custom large language models and smart agents."),
            ("Tanya Singh", "Information Technology", "2nd Year", "Frontend coder focusing on CSS layouts, animations, and accessible web systems."),
            ("Sameer Joshi", "Computer Science", "4th Year", "Cloud architect with multiple AWS certifications. Loves Docker and Kubernetes."),
            ("Riya Sen", "Data Science", "3rd Year", "Machine learning practitioner specializing in predictive analytics and computer vision."),
            ("Aditya Iyer", "Electronics", "2nd Year", "Hardware explorer interested in VLSI, signal processing, and FPGA systems."),
            ("Kabir Joshi", "Computer Science", "1st Year", "Aspiring software engineer exploring web dev basics and Python programming."),
            ("Aarav Mehta", "Artificial Intelligence", "4th Year", "Reinforcement learning researcher and developer of autonomous simulation agents.")
        ]

        users = []

        # Create normal users
        for idx, (name, branch, year, bio) in enumerate(realistic_students):
            email_prefix = name.lower().replace(" ", "")
            user = User(
                name=name,
                email=f"{email_prefix}@college.edu",
                password_hash=generate_password_hash("password123"),
                branch=branch,
                year=year,
                bio=bio,
                is_verified=True  # Pre-verified for demo
            )
            db.session.add(user)
            users.append(user)
        
        # Create an admin profile
        admin = User(
            name="System Administrator", 
            email="admin@university.edu", 
            password_hash=generate_password_hash("adminpassword"), 
            branch="Academic Staff", 
            year="Faculty Advisor", 
            bio="CampusConnect administrator and academic advisor.", 
            is_admin=True
        )
        db.session.add(admin)
        db.session.commit()

        # Re-fetch users to ensure IDs are assigned
        db_users = User.query.filter(User.is_admin == False).all()

        # Add skills and interests
        for u in db_users:
            num_skills = random.randint(3, 6)
            num_interests = random.randint(2, 4)
            
            u_skills = random.sample(skills_pool, num_skills)
            u_interests = random.sample(interests_pool, num_interests)

            for s in u_skills:
                db.session.add(Skill(user_id=u.id, skill_name=s))
            for int_name in u_interests:
                db.session.add(Interest(user_id=u.id, interest_name=int_name))

        # Add events
        events_data = [
            ("Smart India Hackathon Prep", "Form teams, brainstorm problem statements, and kickstart prototype building.", "2026-08-15", "hackathon,coding"),
            ("Intro to PyTorch & Neural Networks", "Hands-on tutorial building your first deep learning classifier.", "2026-08-20", "ai,machine learning"),
            ("Next.js & Server Components Workshop", "Learn Next.js server actions, routing, and modern styling utilities.", "2026-08-25", "web dev,react"),
            ("Competitive Coding Championship", "A 3-hour algorithmic contest to test your algorithmic problem-solving speed.", "2026-09-02", "competitive coding,algorithms"),
            ("Design Systems and Figma Masterclass", "Build scalable, responsive, and stunning UI mockups from scratch.", "2026-09-08", "design,ui/ux"),
            ("Open Source Contribution 101", "Demystifying Git, PRs, and contributing to global repositories.", "2026-09-12", "git,open source")
        ]

        for i, (title, desc, date, tags) in enumerate(events_data):
            creator = db_users[i % len(db_users)]
            db.session.add(Event(creator_id=creator.id, title=title, description=desc, date=date, tags=tags))

        from models import ProjectRequirement, Message, Subject, AttendanceRecord, Post, PostLike, PostComment
        
        # Add sample projects for Skill Gap Analyzer
        projects = [
            ProjectRequirement(
                project_name="Machine Learning Image Classifier",
                description="Build a Convolutional Neural Network to classify multi-class images.",
                required_skills="python, machine learning, pytorch"
            ),
            ProjectRequirement(
                project_name="Full-Stack Web Store",
                description="Develop a scalable web application with payment integration.",
                required_skills="react, node.js, sql, next.js"
            ),
            ProjectRequirement(
                project_name="Data Analytics Dashboard",
                description="Analyze large datasets and present visualized interactive insights.",
                required_skills="python, data science, sql, figma"
            ),
            ProjectRequirement(
                project_name="Collaborative Document Editor",
                description="Real-time multi-user document collaboration portal using WebSockets.",
                required_skills="react, node.js, css, html"
            ),
            ProjectRequirement(
                project_name="Autonomous Robot Simulator",
                description="Design pathfinding and map mapping scripts for delivery drone simulation.",
                required_skills="python, machine learning, java"
            )
        ]
        db.session.add_all(projects)

        # Build some dummy chat history
        # Priya (user 0) and Arjun (user 1)
        db.session.add(Message(sender_id=db_users[1].id, receiver_id=db_users[0].id, content="Hey Priya, did you review the neural network study guide?"))
        db.session.add(Message(sender_id=db_users[0].id, receiver_id=db_users[1].id, content="Yes, I checked it! Let's meet at the lab tomorrow to discuss the parameters."))
        db.session.add(Message(sender_id=db_users[1].id, receiver_id=db_users[0].id, content="Perfect, I will bring the dataset and we can optimize the weights."))

        # Sub-Seed 2: Attendance Tracker
        subjects = [
             Subject(subject_name="Data Structures", total_classes=40),
             Subject(subject_name="DBMS", total_classes=40),
             Subject(subject_name="Operating Systems", total_classes=40),
             Subject(subject_name="Computer Networks", total_classes=35),
             Subject(subject_name="Machine Learning", total_classes=30)
        ]
        db.session.add_all(subjects)
        db.session.commit() # Save to DB first so IDs are generated

        # Re-fetch subjects to ensure IDs
        db_subjects = Subject.query.all()

        # Seed attendance for all users
        for u in db_users:
             for s in db_subjects:
                  attended = random.randint(int(s.total_classes * 0.70), s.total_classes)
                  recent_abs = random.randint(0, 2)
                  days_since = random.randint(0, 3)
                      
                  record = AttendanceRecord(
                       user_id=u.id,
                       subject_id=s.id,
                       classes_attended=attended,
                       recent_absences_last_5=recent_abs,
                       days_since_last_present=days_since
                  )
                  db.session.add(record)

        # Seed Social Feed Posts
        posts = [
             Post(user_id=db_users[0].id, content="Just finished my open source contribution to the React core repository! It was a great learning experience. 🚀", likes_count=18),
             Post(user_id=db_users[1].id, content="Looking for teammates for the upcoming Smart India Hackathon. Need one database dev and one UI designer. DM me if interested!", likes_count=12),
             Post(user_id=db_users[2].id, content="Stuck on a tricky Python dictionary bug during web scraping... any tips on handling dynamic structures?", image_url=None, likes_count=3),
             Post(user_id=db_users[3].id, content="Had an amazing mentorship sync today with alumni working at Google. Highly recommend joining the Career Center weekly events!", likes_count=22)
        ]
        db.session.add_all(posts)
        db.session.commit()

        # Re-fetch posts
        db_posts = Post.query.all()

        # Seed some dummy comments
        comments = [
            PostComment(post_id=db_posts[0].id, user_id=db_users[1].id, content="Super cool! Can you share the PR link?"),
            PostComment(post_id=db_posts[1].id, user_id=db_users[0].id, content="Messaged you. I can help with UI design!"),
            PostComment(post_id=db_posts[2].id, user_id=db_users[0].id, content="Use dict.get(key, default) or catch KeyError!"),
            PostComment(post_id=db_posts[3].id, user_id=db_users[2].id, content="Totally agree, the feedback was super helpful.")
        ]
        db.session.add_all(comments)
        
        db.session.commit()
        # Seed Communities
        communities = [
            Community(name="AI Study Circle", description="A group for students passionate about AI, Machine Learning, and Deep Learning.", banner_url="https://images.unsplash.com/photo-1620712943543-bcc4688e7485?q=80&w=800&auto=format&fit=crop"),
            Community(name="Open Source Pioneers", description="Contribute to open source, learn Git, and collaborate on global projects.", banner_url="https://images.unsplash.com/photo-1618401471353-b98afee0b2eb?q=80&w=800&auto=format&fit=crop"),
            Community(name="Cyber Security Group", description="Ethical hacking, CTFs, and learning to secure web and network systems.", banner_url="https://images.unsplash.com/photo-1550751827-4bd374c3f58b?q=80&w=800&auto=format&fit=crop")
        ]
        db.session.add_all(communities)
        db.session.commit()
        db_communities = Community.query.all()
        
        # Add members to communities
        for c in db_communities:
            for u in random.sample(db_users, k=random.randint(5, 10)):
                db.session.add(CommunityMember(community_id=c.id, user_id=u.id, role="member"))
                
        # Seed Resources
        resources = [
            Resource(title="Deep Learning Final Notes", description="Comprehensive notes for the final exam.", file_url="/uploads/dl_notes.pdf", subject="Machine Learning", uploader_id=db_users[0].id, downloads=42),
            Resource(title="React Architecture Patterns", description="A guide to scalable React project structures.", file_url="/uploads/react_guide.pdf", subject="Web Development", uploader_id=db_users[1].id, downloads=120),
            Resource(title="Advanced SQL Cheat Sheet", description="Quick reference for complex joins and window functions.", file_url="/uploads/sql_cheat.pdf", subject="DBMS", uploader_id=db_users[2].id, downloads=85)
        ]
        db.session.add_all(resources)
        
        # Add RSVPs to Events
        db_events = Event.query.all()
        for e in db_events:
            for u in random.sample(db_users, k=random.randint(3, 8)):
                db.session.add(EventRSVP(event_id=e.id, user_id=u.id))
        
        db.session.commit()
        print("Database successfully seeded with realistic campus networking data!")

if __name__ == '__main__':
    seed_database()
