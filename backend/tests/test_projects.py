import json

def test_project_workflow(client, auth_headers, signup_helper, login_helper):
    # Setup Member
    headers_member = auth_headers("member@college.edu", "password123", name="Project Member")
    
    # Setup Owner
    headers_owner = auth_headers("owner@college.edu", "password123", name="Project Owner")
    
    # 1. Create project
    res = client.post('/api/v1/projects/', json={"name": "Test Project", "description": "Desc"}, headers=headers_owner)
    assert res.status_code == 201
    project_id = res.get_json()['project']['id']
    
    # 2. Search users to find member
    res = client.get('/api/v1/search/?q=Project&type=users', headers=headers_owner)
    users = res.get_json()['results']['users']
    member_user = next(u for u in users if u['email'] == "member@college.edu")
    
    # 3. Invite member
    res = client.post(f'/api/v1/projects/{project_id}/invite', json={"user_id": member_user["id"]}, headers=headers_owner)
    assert res.status_code == 200
    
    # Switch to Member
    login_helper("member@college.edu", "password123")
    headers_member['X-CSRF-Token'] = client.get_cookie('csrf_token').value
    
    # 4. Respond to invite
    res = client.post(f'/api/v1/projects/{project_id}/respond_invite', json={"status": "accepted"}, headers=headers_member)
    assert res.status_code == 200
