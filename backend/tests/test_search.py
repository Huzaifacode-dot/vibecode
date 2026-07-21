import json

def test_search_all(client, auth_headers, signup_helper):
    # Setup
    signup_helper("Searcher", "searcher@college.edu", "password123")
    headers = auth_headers("searcher@college.edu", "password123")
    
    # Create a user to find
    signup_helper("FindMe User", "findme@college.edu", "password123")
    
    # Create a post to find
    client.post('/api/v1/create_post', json={"content": "This is a findme post"}, headers=headers)
    
    # Search
    res = client.get('/api/v1/search/?q=findme', headers=headers)
    assert res.status_code == 200
    data = res.get_json()
    
    assert data['type'] == 'all'
    assert len(data['results']['users']) == 1
    assert data['results']['users'][0]['name'] == 'FindMe User'
    
    assert len(data['results']['posts']) == 1
    assert "findme" in data['results']['posts'][0]['content']
    
def test_search_missing_query(client, auth_headers, signup_helper):
    signup_helper("Searcher2", "searcher2@college.edu", "password123")
    headers = auth_headers("searcher2@college.edu", "password123")
    
    res = client.get('/api/v1/search/', headers=headers)
    assert res.status_code == 400
    assert "required" in res.get_json()['message']
