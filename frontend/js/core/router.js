// --- core/router.js ---
import { state } from './state.js';
import { initSocket } from './socket.js';

export async function initApp() {
    if (state.currentUser) {
        // Silently verify the session is still valid before showing the app
        // This prevents a false "session expired" toast on startup caused by stale localStorage
        const sessionOk = await verifySilent();
        if (!sessionOk) {
            // Session is invalid – clean up silently and go to login
            localStorage.removeItem('user');
            state.currentUser = null;
            document.getElementById('sidebar').classList.add('hidden');
            document.getElementById('topbar').classList.add('hidden');
            navigate('login');
            return;
        }

        if (state.currentUser.is_admin) {
            window.location.href = '/admin.html';
            return;
        }

        document.getElementById('sidebar').classList.remove('hidden');
        document.getElementById('topbar').classList.remove('hidden');

        document.getElementById('nav-username').textContent = state.currentUser.name.split(' ')[0];
        if (state.currentUser.profile_photo) {
            document.getElementById('nav-avatar').src = `http://localhost:5000${state.currentUser.profile_photo}`;
        }

        initSocket(); 
        window.fetchNotifications(); 
        
        if (!state.currentUser.onboarding_completed) {
            document.getElementById('sidebar').classList.add('hidden');
            document.getElementById('topbar').classList.add('hidden');
            navigate('onboarding');
        } else {
            navigate('feed');
        }
    } else {
        document.getElementById('sidebar').classList.add('hidden');
        document.getElementById('topbar').classList.add('hidden');
        const path = window.location.pathname;
        if (path === '/login') navigate('login');
        else if (path === '/admin/login') navigate('admin_login');
        else navigate('role_selection');
    }
}

/**
 * Silently check if the access_token cookie is valid.
 * Returns true if the session is live, false otherwise.
 * Does NOT show any toast on failure.
 */
async function verifySilent() {
    try {
        const res = await fetch(`${(await import('./state.js')).API_URL}/me`, {
            method: 'GET',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' }
        });
        if (res.ok) {
            const data = await res.json();
            if (data.user) {
                // Refresh stored user in case anything changed server-side
                state.currentUser = data.user;
                localStorage.setItem('user', JSON.stringify(data.user));
            }
            return true;
        }
        // Try refresh token silently before giving up
        const { tryRefreshToken } = await import('./api.js');
        return await tryRefreshToken();
    } catch {
        return false;
    }
}


export function navigate(view) {
    const app = document.getElementById('app');

    if (view !== 'login' && view !== 'signup' && view !== 'role_selection' && view !== 'admin_login' && !state.currentUser) {
        view = 'role_selection';
    }

    if (state.currentUser && !state.currentUser.onboarding_completed && view !== 'login' && view !== 'signup' && view !== 'onboarding' && view !== 'role_selection' && view !== 'admin_login') {
        view = 'onboarding';
    }

    // Restore normal layout when leaving chat view
    if (view !== 'chat') {
        if (app) {
            app.style.padding = '';
            app.style.margin = '';
            app.style.maxWidth = '';
            app.style.overflow = '';
            app.style.animation = '';
            app.style.height = '';
            app.style.minHeight = '';
            app.style.flex = '';
            app.style.display = '';
            app.style.flexDirection = '';
        }
        const mainEl = document.querySelector('.main-content');
        if (mainEl) {
            mainEl.style.overflow = '';
            mainEl.style.display = '';
            mainEl.style.flexDirection = '';
        }
    }

    switch (view) {
        case 'role_selection':
            app.innerHTML = window.renderRoleSelection();
            break;
        case 'admin_login':
            app.innerHTML = window.renderAdminLogin();
            break;
        case 'login':
            app.innerHTML = window.renderLogin();
            break;
        case 'signup':
            app.innerHTML = window.renderSignup();
            break;
        case 'onboarding':
            document.getElementById('sidebar').classList.add('hidden');
            document.getElementById('topbar').classList.add('hidden');
            app.innerHTML = window.renderOnboarding();
            if (window.initOnboarding) window.initOnboarding();
            break;
        case 'feed':
            app.innerHTML = window.renderFeed();
            window.fetchFeed();
            break;
        case 'profile':
            app.innerHTML = window.renderProfile();
            break;
        case 'events':
            app.innerHTML = window.renderEvents();
            window.fetchEvents();
            break;
        case 'chat':
            app.innerHTML = window.renderChat();
            window.fetchRecentChats();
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
                window.location.href = '/admin.html';
            } else {
                initSocket(); window.fetchNotifications(); navigate('feed');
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

    // Trigger page transition animation
    if (app) {
        app.style.animation = 'none';
        void app.offsetWidth; // Trigger reflow
        app.style.animation = 'fadeSlideIn 0.3s var(--ease-spring)';
    }
}

