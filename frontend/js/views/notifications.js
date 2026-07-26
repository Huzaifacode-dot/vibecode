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
        
        // Use the new inner container
        const list = document.getElementById('notification-dropdown-inner') 
                  || document.getElementById('notification-dropdown');
        if (list) {
            if (notifs.length === 0) {
                list.innerHTML = `
                <div style="padding:32px 16px;text-align:center;color:var(--text-tertiary);">
                    <i class="fas fa-bell-slash" style="font-size:28px;margin-bottom:10px;display:block;opacity:0.4;"></i>
                    <div style="font-size:14px;font-weight:600;margin-bottom:4px;">All caught up!</div>
                    <div style="font-size:12px;">No new notifications</div>
                </div>`;
            } else {
                const iconMap = {
                    'like': { icon: 'fa-heart', color: '#ef4444' },
                    'comment': { icon: 'fa-comment', color: '#3b82f6' },
                    'connection': { icon: 'fa-user-plus', color: '#10b981' },
                    'mention': { icon: 'fa-at', color: '#8b5cf6' },
                    'event': { icon: 'fa-calendar', color: '#f59e0b' },
                };
                list.innerHTML = notifs.map(n => {
                    const type = Object.keys(iconMap).find(k => n.content?.toLowerCase().includes(k)) || 'comment';
                    const { icon, color } = iconMap[type] || iconMap['comment'];
                    return `
                    <div onclick="markNotifRead(${n.id})" 
                        style="display:flex;gap:12px;padding:12px 16px;cursor:pointer;border-bottom:1px solid var(--border-subtle);transition:background 0.15s;background:${n.is_read ? 'transparent' : 'var(--bg-surface-2)'};"
                        onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='${n.is_read ? 'transparent' : 'var(--bg-surface-2)'}'">
                        <div style="width:36px;height:36px;border-radius:50%;background:${color}18;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                            <i class="fas ${icon}" style="color:${color};font-size:13px;"></i>
                        </div>
                        <div style="flex:1;min-width:0;">
                            <div style="font-size:13px;font-weight:${n.is_read ? '400' : '600'};color:var(--text-primary);line-height:1.4;">${n.content}</div>
                            <div style="font-size:11px;color:var(--text-tertiary);margin-top:3px;">${new Date(n.created_at).toLocaleString()}</div>
                        </div>
                        ${!n.is_read ? `<span style="width:8px;height:8px;background:var(--brand-500);border-radius:50%;flex-shrink:0;margin-top:4px;"></span>` : ''}
                    </div>`;
                }).join('');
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

