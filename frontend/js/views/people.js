// --- views/people.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export function renderPeople() {
    return `
    <div class="container">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap:wrap; margin-bottom: 1.5rem;">
            <div>
                <h1><i class="fas fa-users" style="color: var(--primary)"></i> People Discovery</h1>
                <p class="text-muted">Find and connect with fellow students</p>
            </div>
        </div>
        
        <!-- Search Bar -->
        <div class="card mb-2" style="padding: 1rem;">
            <div class="search-bar" style="width: 100%;">
                <i class="fas fa-search"></i>
                <input type="text" id="people-search" placeholder="Search by name or branch..." style="width: 100%;" oninput="debounceSearch()">
            </div>
        </div>

        <!-- Pending Requests Section -->
        <div id="pending-requests-section" class="mb-2"></div>

        <!-- People Grid -->
        <div id="people-grid" class="grid" style="grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 1.5rem;">
            <div class="text-center text-muted" style="grid-column: 1/-1;">Loading people...</div>
        </div>
        
        <div id="people-pagination" class="text-center mt-2"></div>
    </div>
    `;
}

export async function fetchPeople(page = 1) {
    try {
        const q = (document.getElementById('people-search')?.value || window._globalSearchQuery || '').trim();
        window._globalSearchQuery = null; // clear after use
        if (q && document.getElementById('people-search')) {
            document.getElementById('people-search').value = q;
        }
        
        const queryStr = q ? `?q=${encodeURIComponent(q)}&page=${page}` : `?page=${page}`;
        const data = await apiCall('/connections/people' + queryStr);
        const grid = document.getElementById('people-grid');
        if (!grid) return;

        if (data.people.length === 0) {
            grid.innerHTML = '<div class="text-center text-muted" style="grid-column:1/-1; padding: 3rem 0;"><i class="fas fa-users" style="font-size:3rem; opacity:0.3; display:block; margin-bottom:1rem;"></i>No people found. Try a different search!</div>';
        } else {
            grid.innerHTML = data.people.map(u => `
                <div class="card" style="padding: 1.5rem; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 0.8rem; border: 1px solid var(--border);">
                    <img src="${u.profile_photo ? 'http://127.0.0.1:5000' + u.profile_photo : 'https://via.placeholder.com/70'}" 
                         style="width: 70px; height: 70px; border-radius: 50%; border: 3px solid var(--primary); object-fit: cover;">
                    <div>
                        <h3 style="margin: 0; color: var(--text-main); font-size: 1.1rem;">${u.name}</h3>
                        <p style="margin: 0; font-size: 0.85rem; color: var(--text-muted);">${u.branch} • ${u.year}</p>
                    </div>
                    ${u.bio ? `<p style="font-size: 0.85rem; color: var(--text-muted); margin: 0;">${u.bio.substring(0, 80)}${u.bio.length > 80 ? '...' : ''}</p>` : ''}
                    <div style="display: flex; flex-wrap: wrap; gap: 0.3rem; justify-content: center;">
                        ${u.skills.slice(0, 4).map(s => `<span class="badge" style="font-size: 0.7rem;">${s}</span>`).join('')}
                    </div>
                    <div style="display: flex; gap: 0.5rem; width: 100%; margin-top: 0.5rem;">
                        <button class="btn btn-outline" style="flex:1; font-size:0.85rem;" 
                                onclick="selectChatUser(${u.id}, '${u.name.replace(/'/g, "\\'")}', '${u.profile_photo || ''}'); navigate('chat');">
                            <i class="fas fa-comment"></i> Message
                        </button>
                        <button class="btn" id="connect-btn-${u.id}" style="flex:1; font-size:0.85rem;" 
                                onclick="sendConnectionRequest(${u.id})">
                            <i class="fas fa-user-plus"></i> Connect
                        </button>
                    </div>
                </div>
            `).join('');
        }

        // Pagination
        const pag = document.getElementById('people-pagination');
        if (pag && data.pages > 1) {
            let btns = '';
            for (let i = 1; i <= data.pages; i++) {
                btns += `<button class="btn ${i === data.page ? '' : 'btn-outline'}" style="margin: 0.2rem;" onclick="fetchPeople(${i})">${i}</button>`;
            }
            pag.innerHTML = btns;
        }

        // Load pending requests
        fetchPendingRequests();

    } catch(e) { console.error(e); }
}

export async function fetchPendingRequests() {
    try {
        const data = await apiCall('/connections/pending');
        const section = document.getElementById('pending-requests-section');
        if (!section || data.pending_requests.length === 0) return;
        
        section.innerHTML = `
            <div class="card mb-2">
                <h3 class="mb-1"><i class="fas fa-user-clock" style="color: var(--warning)"></i> Pending Requests (${data.pending_requests.length})</h3>
                <div style="display: flex; flex-wrap: wrap; gap: 1rem;">
                    ${data.pending_requests.map(r => `
                        <div style="display: flex; align-items: center; gap: 1rem; padding: 0.8rem; background: var(--bg-secondary); border-radius: 12px; flex: 1; min-width: 250px;">
                            <img src="${r.profile_photo ? 'http://127.0.0.1:5000' + r.profile_photo : 'https://via.placeholder.com/40'}" class="avatar-small">
                            <div style="flex:1">
                                <strong>${r.name}</strong>
                                <p style="font-size:0.8rem; color:var(--text-muted); margin:0;">${r.branch}</p>
                            </div>
                            <div style="display: flex; gap: 0.5rem;">
                                <button class="btn" style="padding:0.3rem 0.8rem; font-size:0.8rem;" onclick="respondToConnection(${r.connection_id}, 'accept')">
                                    <i class="fas fa-check"></i>
                                </button>
                                <button class="btn btn-outline" style="padding:0.3rem 0.8rem; font-size:0.8rem; border-color:var(--danger); color:var(--danger);" onclick="respondToConnection(${r.connection_id}, 'reject')">
                                    <i class="fas fa-times"></i>
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    } catch(e) {}
}

export async function sendConnectionRequest(userId) {
    const btn = document.getElementById(`connect-btn-${userId}`);
    try {
        await apiCall('/connections/send', 'POST', { user_id: userId });
        showToast('Connection request sent! 🤝', 'success');
        if (btn) { btn.textContent = 'Pending'; btn.disabled = true; }
    } catch(e) {
        showToast(e.message || 'Could not send request', 'error');
    }
}

export async function respondToConnection(connId, action) {
    try {
        await apiCall('/connections/respond', 'POST', { connection_id: connId, action });
        showToast(action === 'accept' ? 'Connection accepted! 🎉' : 'Request declined.', action === 'accept' ? 'success' : 'info');
        fetchPeople();
    } catch(e) { showToast(e.message, 'error'); }
}

