import os
import re

app_js_path = r'c:\Users\vishu\CAMPUS CONNECT\vibecode\frontend\app.js'
with open(app_js_path, 'r', encoding='utf-8') as f:
    content = f.read()

groups = {
    'core/api.js': ['getCookie', 'apiCall', 'tryRefreshToken', 'forceLogout'],
    'core/socket.js': ['initSocket'],
    'core/router.js': ['initApp', 'navigate'],
    'core/utils.js': ['showToast', 'formatTimeAgo', 'debounceSearch', 'toggleTheme'],
    'core/error.js': ['renderErrorScreen', 'render404'],
    
    'views/auth.js': ['logout', 'renderLogin', 'renderSignup', 'handleLogin', 'handleSignup'],
    'views/dashboard.js': ['renderDashboard', 'initDashboardCharts', 'fetchRecommendations'],
    'views/profile.js': ['renderProfile', 'handleProfileUpdate', 'handlePhotoUpload', 'viewPublicProfile', 'renderPublicProfile'],
    'views/feed.js': ['renderFeed', 'fetchFeed', 'handleCreatePost', 'likePost', 'handleCommentPost'],
    'views/events.js': ['renderEvents', 'toggleEventModal', 'handleCreateEvent', 'fetchEvents', 'joinEvent'],
    'views/chat.js': ['renderChat', 'fetchRecentChats', 'renderChatList', 'filterChats', 'selectChatUser', 'handleTyping', 'fetchChatHistory', 'simulateTypingReply', 'handleSendMessage'],
    'views/skill_gap.js': ['renderSkillGap', 'fetchProjectsForSkillGap', 'analyzeSkillGap'],
    'views/attendance.js': ['renderAttendance', 'fetchAttendanceSummary', 'markAttendance', 'predictAttendanceRisk'],
    'views/people.js': ['renderPeople', 'fetchPeople', 'fetchPendingRequests', 'sendConnectionRequest', 'respondToConnection'],
    'views/ai_assistant.js': ['renderAIAssistant', 'handleAIChat'],
    'views/notifications.js': ['fetchNotifications', 'markNotifRead']
}

matches = list(re.finditer(r'^(?:async\s+)?function\s+([a-zA-Z0-9_]+)\s*\(', content, flags=re.MULTILINE))

def get_function_body(func_name):
    start_idx = -1
    for m in matches:
        if m.group(1) == func_name:
            start_idx = m.start()
            break
            
    if start_idx == -1: return ""
        
    brace_start = content.find('{', start_idx)
    if brace_start == -1: return ""
        
    open_braces = 0
    in_string = False
    string_char = ''
    in_escape = False
    
    for i in range(brace_start, len(content)):
        char = content[i]
        if in_escape:
            in_escape = False
            continue
        if char == '\\':
            in_escape = True
            continue
        if in_string:
            if char == string_char:
                in_string = False
            continue
        if char in ("'", '"', '`'):
            in_string = True
            string_char = char
            continue
        if char == '{': open_braces += 1
        elif char == '}':
            open_braces -= 1
            if open_braces == 0:
                return content[start_idx:i+1]
    return ""

base_dir = r'c:\Users\vishu\CAMPUS CONNECT\vibecode\frontend\js'
os.makedirs(os.path.join(base_dir, 'core'), exist_ok=True)
os.makedirs(os.path.join(base_dir, 'views'), exist_ok=True)

# Generate state.js separately
state_content = """export const API_URL = 'http://127.0.0.1:5000/api/v1';
export let state = {
    currentUser: JSON.parse(localStorage.getItem('user')) || null,
    selectedChatUser: null
};

export function setCurrentUser(user) {
    state.currentUser = user;
    if(user) localStorage.setItem('user', JSON.stringify(user));
    else localStorage.removeItem('user');
}

export function setSelectedChatUser(userId) {
    state.selectedChatUser = userId;
}
"""
with open(os.path.join(base_dir, 'core', 'state.js'), 'w', encoding='utf-8') as f:
    f.write(state_content)

for filename, funcs in groups.items():
    file_path = os.path.join(base_dir, filename.replace('/', os.sep))
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(f"// --- {filename} ---\n\n")
        
        # Add a massive import block to all view files to prevent "not defined" errors
        if 'views' in filename:
            f.write("import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';\n")
            f.write("import { apiCall, getCookie, forceLogout } from '../core/api.js';\n")
            f.write("import { navigate } from '../core/router.js';\n")
            f.write("import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';\n")
            f.write("import { renderErrorScreen } from '../core/error.js';\n")
            
            # Since some views cross-call (e.g. chat calls fetchRecentChats from itself, or navigate to profile)
            # The safest way is to replace global state variables in the function bodies with state.xyz
            
        f.write("\n")
        
        for func in funcs:
            body = get_function_body(func)
            if body:
                # Replace currentUser with state.currentUser, except when it's declaring it (which we handled)
                body = re.sub(r'\bcurrentUser\b', 'state.currentUser', body)
                body = re.sub(r'\bselectedChatUser\b', 'state.selectedChatUser', body)
                
                # Add export
                body = "export " + body
                f.write(body + "\n\n")

print("Files generated successfully.")
