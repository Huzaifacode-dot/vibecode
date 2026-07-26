import sqlite3
conn = sqlite3.connect('instance/campusconnect.db')
c = conn.cursor()
c.execute("UPDATE user SET onboarding_completed = 1 WHERE id = 1")
conn.commit()
conn.close()
