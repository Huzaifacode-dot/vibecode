import sqlite3
conn = sqlite3.connect('instance/campusconnect.db')
c = conn.cursor()
c.execute("SELECT id, name, email, onboarding_completed FROM user ORDER BY id DESC LIMIT 5")
users = c.fetchall()
for u in users:
    print(u)
conn.close()
