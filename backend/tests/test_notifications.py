import json
from extensions import db
from models import Notification

def test_notifications_workflow(client, auth_headers, signup_helper, login_helper):
    # User 2 setup
    headers2 = auth_headers("notif2@college.edu", "password123", name="Notif User 2")
    
    # User 1 setup
    headers1 = auth_headers("notif1@college.edu", "password123", name="Notif User 1")
    
    # User 1 creates a post
    res = client.post('/api/v1/create_post', json={"content": "Hello World"}, headers=headers1)
    post_id = res.get_json()['post']['id']
    
    # Switch to User 2
    login_helper("notif2@college.edu", "password123")
    headers2['X-CSRF-Token'] = client.get_cookie('csrf_token').value
    
    # User 2 likes User 1's post
    res = client.post('/api/v1/like_post', json={"post_id": post_id}, headers=headers2)
    assert res.status_code == 200
    
    # Switch back to User 1
    login_helper("notif1@college.edu", "password123")
    headers1['X-CSRF-Token'] = client.get_cookie('csrf_token').value
    
    # User 1 checks notifications
    res = client.get('/api/v1/notifications/', headers=headers1)
    assert res.status_code == 200
    notifs = res.get_json()['notifications']
    assert len(notifs) == 1
    assert "liked your post" in notifs[0]['content']
    assert notifs[0]['is_read'] is False
    
    # Mark as read
    res = client.put(f'/api/v1/notifications/{notifs[0]["id"]}/read', headers=headers1)
    assert res.status_code == 200
    
    # Check again
    res = client.get('/api/v1/notifications/', headers=headers1)
    assert res.get_json()['notifications'][0]['is_read'] is True
