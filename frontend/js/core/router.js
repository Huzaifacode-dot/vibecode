// --- core/router.js ---
import { state } from './state.js';
import { initSocket } from './socket.js';

export function initApp() {
    if (state.currentUser) {
        if (state.currentUser.is_admin) {
            window.location.href = 'admin.html';
            return;
        }

        document.getElementById('sidebar').classList.remove('hidden');
        document.getElementById('topbar').classList.remove('hidden');

        document.getElementById('nav-username').textContent = state.currentUser.name.split(' ')[0];
        if (state.currentUser.profile_photo) {
            document.getElementById('nav-avatar').src = `http://127.0.0.1:5000${state.currentUser.profile_photo}`;
        }

        initSocket(); 
        window.fetchNotifications(); 
        navigate('dashboard');
    } else {
        document.getElementById('sidebar').classList.add('hidden');
        document.getElementById('topbar').classList.add('hidden');
        navigate('login');
    }
}

export function navigate(view) {
    const app = document.getElementById('app');

    if (view !== 'login' && view !== 'signup' && !state.currentUser) {
        view = 'login';
    }

    switch (view) {
        case 'login':
            app.innerHTML = window.renderLogin();
            break;
        case 'signup':
            app.innerHTML = window.renderSignup();
            break;
        case 'dashboard':
            app.innerHTML = window.renderDashboard();
            window.fetchRecommendations();
            setTimeout(() => window.initDashboardCharts(), 100);
            break;
        case 'profile':
            app.innerHTML = window.renderProfile();
            break;
        case 'feed':
            app.innerHTML = window.renderFeed();
            window.fetchFeed();
            break;
        case 'events':
            app.innerHTML = window.renderEvents();
            window.fetchEvents();
            break;
        case 'chat':
            app.innerHTML = window.renderChat();
            window.fetchRecentChats();
            break;
        case 'skill_gap':
            app.innerHTML = window.renderSkillGap();
            window.fetchProjectsForSkillGap();
            break;
        case 'attendance':
            app.innerHTML = window.renderAttendance();
            window.fetchAttendanceSummary();
            break;
        case 'people':
            app.innerHTML = window.renderPeople();
            window.fetchPeople();
            break;
        case 'ai_assistant':
            app.innerHTML = window.renderAIAssistant();
            break;
        case 'admin':
            if (state.currentUser.is_admin) {
                window.location.href = 'admin.html';
            } else {
                initSocket(); window.fetchNotifications(); navigate('dashboard');
            }
            break;
        default:
            app.innerHTML = window.render404();
            break;
    }

    if (state.currentUser && view !== 'login' && view !== 'signup') {
        document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
        const activeNav = document.getElementById(`nav-${view}`);
        if (activeNav) activeNav.classList.add('active');
    }
}
