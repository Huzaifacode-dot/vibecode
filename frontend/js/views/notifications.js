// --- views/notifications.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export async function fetchNotifications() {
    try {
        const data = await apiCall('/notifications', 'GET');
        const notifs = data.notifications || [];
        const unread = notifs.filter(n => !n.is_read).length;
        const badge = document.getElementById('notif-badge');
        if (badge) {
            badge.textContent = unread > 0 ? unread : '';
            badge.style.display = unread > 0 ? 'flex' : 'none';
        }
        // Update dropdown if it exists
        const list = document.getElementById('notification-dropdown');
        if (list) {
            if (notifs.length === 0) {
                list.innerHTML = '<div style="padding: 1rem; text-align: center;">No notifications</div>';
            } else {
                list.innerHTML = notifs.map(n => `
                    <div style="padding: 0.5rem 1rem; border-bottom: 1px solid var(--border); ${n.is_read ? '' : 'font-weight: bold; background: rgba(124,58,237,0.05);'}; cursor: pointer;" onclick="markNotifRead(${n.id})">
                        ${n.content}
                        <br><small style="color:var(--text-muted); font-weight:normal;">${new Date(n.created_at).toLocaleString()}</small>
                    </div>
                `).join('');
            }
        }
    } catch (e) {
        console.error('Failed to fetch notifications', e);
    }
}

export async function markNotifRead(id) {
    try {
        await apiCall(`/notifications/${id}/read`, 'PUT');
        fetchNotifications();
    } catch(e) {}
}

