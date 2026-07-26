import sqlite3
import os

db_path = 'instance/campusconnect.db'
if not os.path.exists(db_path):
    print("Database not found!")
    exit(1)

conn = sqlite3.connect(db_path)
c = conn.cursor()

columns = [
    ("username", "VARCHAR(80)"),
    ("onboarding_completed", "BOOLEAN DEFAULT 0"),
    ("onboarding_step", "INTEGER DEFAULT 0"),
    ("phone", "VARCHAR(30)"),
    ("date_of_birth", "VARCHAR(20)"),
    ("college", "VARCHAR(120)"),
    ("department", "VARCHAR(100)"),
    ("degree", "VARCHAR(100)"),
    ("semester", "VARCHAR(20)"),
    ("github_url", "VARCHAR(255)"),
    ("linkedin_url", "VARCHAR(255)"),
    ("portfolio_url", "VARCHAR(255)")
]

for col_name, col_type in columns:
    try:
        c.execute(f"ALTER TABLE user ADD COLUMN {col_name} {col_type}")
        print(f"Added column {col_name}")
    except sqlite3.OperationalError as e:
        print(f"Column {col_name} might already exist: {e}")

conn.commit()
conn.close()
print("Done")
