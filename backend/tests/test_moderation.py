import pytest
from models import User, Block, Report

def test_report_workflow(client, auth_headers, signup_helper, login_helper):
    # Setup
    signup_helper("Target User", "target@college.edu", "password123")
    
    headers1 = auth_headers("reporter@college.edu", "password123", name="Reporter User")
    
    # Report user
    res = client.post('/api/v1/moderation/report', json={
        "target_type": "user",
        "target_id": 1,
        "reason": "Inappropriate profile"
    }, headers=headers1)
    
    assert res.status_code == 201
    assert res.get_json()['message'] == "Report submitted successfully"
    
def test_block_workflow(client, auth_headers, signup_helper, login_helper):
    # User 2 setup
    headers2 = auth_headers("blocked@college.edu", "password123", name="Blocked User")
    
    # Target User 2 verifies email so they can post
    from models import User
    from extensions import db
    u2 = User.query.filter_by(email="blocked@college.edu").first()
    u2.is_verified = True
    db.session.commit()
    
    # User 2 creates post
    res = client.post('/api/v1/create_post', json={"content": "Blocked Post"}, headers=headers2)
    assert res.status_code == 201
    
    # User 1 setup
    headers1 = auth_headers("blocker@college.edu", "password123", name="Blocker User")
    
    # Verify User 1 can see User 2's post in feed
    feed_res = client.get('/api/v1/feed', headers=headers1)
    assert len(feed_res.get_json()['feed']) == 1
    assert feed_res.get_json()['feed'][0]['content'] == "Blocked Post"
    
    # User 1 blocks User 2
    block_res = client.post('/api/v1/moderation/block', json={"blocked_id": u2.id}, headers=headers1)
    assert block_res.status_code == 201
    
    # Verify User 2's post is hidden from User 1's feed
    feed_res2 = client.get('/api/v1/feed', headers=headers1)
    assert len(feed_res2.get_json()['feed']) == 0
    
    # Verify User 1 can see blocked users list
    blocks_res = client.get('/api/v1/moderation/blocks', headers=headers1)
    assert blocks_res.status_code == 200
    assert len(blocks_res.get_json()['blocked_users']) == 1
    
    # Verify User 1 can unblock User 2
    unblock_res = client.post('/api/v1/moderation/unblock', json={"blocked_id": u2.id}, headers=headers1)
    assert unblock_res.status_code == 200
    
    # Verify post is back
    feed_res3 = client.get('/api/v1/feed', headers=headers1)
    assert len(feed_res3.get_json()['feed']) == 1
