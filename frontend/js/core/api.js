// --- core/api.js ---
import { API_URL, state } from './state.js';
import { socket } from './socket.js';
import { navigate } from './router.js';
import { showToast } from './utils.js';

export function getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
    return null;
}

export async function apiCall(endpoint, method = 'GET', body = null, _retry = false) {
    const headers = {
        'Content-Type': 'application/json'
    };
    
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        const csrfToken = getCookie('csrf_token');
        if (csrfToken) {
            headers['X-CSRF-Token'] = csrfToken;
        }
    }

    const config = { method, headers, credentials: 'include' };
    if (body) config.body = JSON.stringify(body);

    try {
        const response = await fetch(`${API_URL}${endpoint}`, config);
        
        // Auto-refresh: if 401 and not already retrying, try to refresh the access token
        if (response.status === 401 && !_retry) {
            const refreshed = await tryRefreshToken();
            if (refreshed) {
                // Retry original request once with new token
                return apiCall(endpoint, method, body, true);
            } else {
                // Refresh also failed — force logout
                forceLogout();
                throw new Error('Session expired. Please log in again.');
            }
        }
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'API request failed');
        return data;
    } catch (error) {
        if (!error.message?.includes('Session expired')) {
            showToast(error.message, 'error');
        }
        throw error;
    }
}

export async function tryRefreshToken() {
    try {
        const csrfToken = getCookie('csrf_token');
        const headers = { 'Content-Type': 'application/json' };
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        
        const res = await fetch(`${API_URL}/refresh`, {
            method: 'POST',
            headers,
            credentials: 'include'
        });
        if (res.ok) {
            const data = await res.json();
            if (data.user) {
                state.currentUser = data.user;
                localStorage.setItem('user', JSON.stringify(state.currentUser));
            }
            return true;
        }
        return false;
    } catch (e) {
        return false;
    }
}

export function forceLogout() {
    localStorage.removeItem('user');
    state.currentUser = null;
    if (socket) { socket.disconnect(); }
    const sidebar = document.getElementById('sidebar');
    const topbar = document.getElementById('topbar');
    if (sidebar) sidebar.classList.add('hidden');
    if (topbar) topbar.classList.add('hidden');
    navigate('login');
    showToast('Your session expired. Please log in again.', 'error');
}
