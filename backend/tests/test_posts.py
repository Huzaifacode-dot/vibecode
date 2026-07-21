import json

def test_create_post(client, auth_headers):
    headers = auth_headers("student@college.edu", "password123")
    res = client.post('/api/v1/create_post', json={"content": "My first post!"}, headers=headers)
    assert res.status_code == 201
    assert res.get_json()['post']['content'] == "My first post!"

def test_feed_pagination(client, auth_headers):
    headers = auth_headers("student@college.edu", "password123")
    # Create 12 posts
    for i in range(12):
        client.post('/api/v1/create_post', json={"content": f"Post {i}"}, headers=headers)
        
    # Get first 5 posts
    res = client.get('/api/v1/feed?limit=5', headers=headers)
    assert res.status_code == 200
    data = res.get_json()
    assert len(data['feed']) == 5
    assert data['has_more'] is True
    assert 'next_cursor' in data
    
    # Get next batch
    res2 = client.get(f"/api/v1/feed?limit=10&cursor={data['next_cursor']}", headers=headers)
    assert res2.status_code == 200
    data2 = res2.get_json()
    assert len(data2['feed']) == 7
    assert data2['has_more'] is False

def test_like_post_toggle(client, auth_headers):
    headers = auth_headers("student@college.edu", "password123")
    post_res = client.post('/api/v1/create_post', json={"content": "Liking this!"}, headers=headers)
    post_id = post_res.get_json()['post']['id']
    
    # Like
    like_res = client.post('/api/v1/like_post', json={"post_id": post_id}, headers=headers)
    assert like_res.status_code == 200
    assert "liked" in like_res.get_json()['message'].lower()
    assert like_res.get_json()['likes_count'] == 1
    
    # Unlike
    unlike_res = client.post('/api/v1/like_post', json={"post_id": post_id}, headers=headers)
    assert unlike_res.status_code == 200
    assert "unlike" in unlike_res.get_json()['message'].lower()
    assert unlike_res.get_json()['likes_count'] == 0

def test_comment_on_post(client, auth_headers):
    headers = auth_headers("student@college.edu", "password123")
    post_res = client.post('/api/v1/create_post', json={"content": "Comment on this!"}, headers=headers)
    post_id = post_res.get_json()['post']['id']
    
    comment_res = client.post('/api/v1/comment_post', json={
        "post_id": post_id,
        "content": "This is a comment"
    }, headers=headers)
    assert comment_res.status_code == 201
    assert comment_res.get_json()['comment']['content'] == "This is a comment"

def test_delete_post_permissions(client, auth_headers):
    # User 1 creates post
    headers1 = auth_headers("user1@college.edu", "password123", name="User 1")
    post_res = client.post('/api/v1/create_post', json={"content": "User 1 post"}, headers=headers1)
    post_id = post_res.get_json()['post']['id']
    
    # User 2 tries to delete (unauthorized)
    headers2 = auth_headers("user2@college.edu", "password123", name="User 2")
    del_res_fail = client.delete(f'/api/v1/post/{post_id}', headers=headers2)
    assert del_res_fail.status_code == 403
    
    # Admin tries to delete (authorized)
    admin_headers = auth_headers("admin@college.edu", "password123", name="Admin", role="admin")
    del_res_success = client.delete(f'/api/v1/post/{post_id}', headers=admin_headers)
    assert del_res_success.status_code == 200

def test_feed_n_plus_one_query_count(client, auth_headers):
    from sqlalchemy import event
    from extensions import db
    
    headers = auth_headers("student@college.edu", "password123")
    
    # Create 5 posts with likes and comments
    for i in range(5):
        res = client.post('/api/v1/create_post', json={"content": f"Bench Post {i}"}, headers=headers)
        post_id = res.get_json()['post']['id']
        client.post('/api/v1/like_post', json={"post_id": post_id}, headers=headers)
        client.post('/api/v1/comment_post', json={"post_id": post_id, "content": "Bench Comment"}, headers=headers)
        
    query_count = []
    def count_queries(conn, cursor, statement, parameters, context, executemany):
        query_count.append(statement)
        
    event.listen(db.engine, 'before_cursor_execute', count_queries)
    
    try:
        res = client.get('/api/v1/feed?limit=5', headers=headers)
        assert res.status_code == 200
        
        # We expect a small fixed number of queries (e.g. < 15), not 1 + N*3
        assert len(query_count) < 15, f"Too many queries executed: {len(query_count)}"
    finally:
        event.remove(db.engine, 'before_cursor_execute', count_queries)

def test_html_sanitization(client, auth_headers):
    headers = auth_headers("hacker@college.edu", "password123")
    res = client.post('/api/v1/create_post', json={"content": "<script>alert(1)</script>Safe"}, headers=headers)
    assert res.status_code == 201
    assert "<script>" not in res.get_json()['post']['content']
    assert "Safe" in res.get_json()['post']['content']
