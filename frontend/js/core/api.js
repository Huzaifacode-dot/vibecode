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
    
    const token = localStorage.getItem('access_token');
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    
    // Skip CSRF for auth endpoints that don't require it (no session yet)
    const skipCsrf = ['/login', '/signup', '/refresh', '/verify-email', '/forgot-password', '/reset-password'].includes(endpoint);
    if (!skipCsrf && method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        const csrfToken = getCookie('csrf_token');
        if (csrfToken) {
            headers['X-CSRF-Token'] = csrfToken;
        }
    }

    const config = { method, headers, credentials: 'include' };
    if (body) config.body = JSON.stringify(body);

    try {
        const response = await fetch(`${API_URL}${endpoint}`, config);
        
        // Don't try to refresh on login/signup failures
        if (response.status === 401 && !_retry && !skipCsrf) {
            const refreshed = await tryRefreshToken();
            if (refreshed) {
                return apiCall(endpoint, method, body, true);
            } else {
                forceLogout();
                throw new Error('Session expired. Please log in again.');
            }
        }
        
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'API request failed');
        return data;
    } catch (error) {
        if (!error.message?.includes('Session expired') && !error.message?.includes('Failed to fetch')) {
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
        
        const refreshToken = localStorage.getItem('refresh_token');
        const res = await fetch(`${API_URL}/refresh`, {
            method: 'POST',
            headers,
            credentials: 'include',
            body: JSON.stringify({ refresh_token: refreshToken })
        });
        if (res.ok) {
            const data = await res.json();
            if (data.user) {
                state.currentUser = data.user;
                localStorage.setItem('user', JSON.stringify(state.currentUser));
            }
            if (data.access_token) {
                localStorage.setItem('access_token', data.access_token);
            }
            return true;
        }
        return false;
    } catch (e) {
        return false;
    }
}

export function forceLogout(silent = false) {
    localStorage.removeItem('user');
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    state.currentUser = null;
    if (socket) { socket.disconnect(); }
    const sidebar = document.getElementById('sidebar');
    const topbar = document.getElementById('topbar');
    if (sidebar) sidebar.classList.add('hidden');
    if (topbar) topbar.classList.add('hidden');
    navigate('login');
    if (!silent) showToast('Your session expired. Please log in again.', 'error');
}

