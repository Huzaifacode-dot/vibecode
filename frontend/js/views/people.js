// --- views/people.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

let styleInjected = false;
let currentPeople = []; 
let currentFilter = 'All';
let isPanelOpen = false;
let selectedUser = null;

function injectPeopleStyles() {
    if (styleInjected) return;
    styleInjected = true;
    const style = document.createElement('style');
    style.id = 'people-module-styles';
    style.textContent = `
    /* ── Directory Layout ── */
    #directory-root {
        display: flex;
        height: 100%;
        gap: var(--space-6);
        position: relative;
        overflow: hidden;
    }
    
    .directory-main {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }
    
    .directory-scroll {
        flex: 1;
        overflow-y: auto;
        padding-bottom: 40px;
        padding-right: 4px;
    }
    
    .directory-scroll::-webkit-scrollbar { width: 6px; }
    .directory-scroll::-webkit-scrollbar-thumb { background: rgba(100,100,100,0.2); border-radius: 4px; }
    
    /* ── Filters Bar ── */
    .dir-filters {
        display: flex;
        gap: var(--space-2);
        padding: var(--space-3) 0 var(--space-6) 0;
        overflow-x: auto;
        scrollbar-width: none;
    }
    .dir-filters::-webkit-scrollbar { display: none; }
    
    .dir-filter-btn {
        padding: 6px 16px;
        border-radius: 20px;
        border: 1px solid var(--border-subtle);
        background: var(--bg-surface);
        color: var(--text-secondary);
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
        white-space: nowrap;
    }
    .dir-filter-btn:hover { background: var(--bg-surface-2); color: var(--text-primary); }
    .dir-filter-btn.active { background: var(--brand-500); color: #fff; border-color: var(--brand-500); }
    
    /* ── Employee Cards ── */
    .dir-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
        gap: var(--space-5);
    }
    
    .dir-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-lg);
        padding: var(--space-5);
        display: flex;
        flex-direction: column;
        transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
        cursor: pointer;
        position: relative;
        overflow: hidden;
    }
    
    .dir-card:hover {
        transform: translateY(-4px);
        box-shadow: var(--shadow-lg);
        border-color: var(--brand-300);
    }
    
    .dir-card.selected {
        border-color: var(--brand-500);
        box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
    }
    
    .dir-avatar-wrapper {
        position: relative;
        width: 72px;
        height: 72px;
        margin: 0 auto var(--space-4) auto;
    }
    
    .dir-avatar {
        width: 100%;
        height: 100%;
        border-radius: 50%;
        object-fit: cover;
        border: 2px solid var(--bg-surface);
        box-shadow: var(--shadow-sm);
    }
    
    .status-dot {
        position: absolute;
        bottom: 2px;
        right: 2px;
        width: 16px;
        height: 16px;
        border-radius: 50%;
        border: 3px solid var(--bg-surface);
    }
    .status-dot.online { background-color: var(--success-500); }
    .status-dot.busy { background-color: var(--danger-500); }
    .status-dot.away { background-color: var(--warning-500); }
    .status-dot.offline { background-color: var(--text-tertiary); }
    
    .dir-card-actions {
        display: flex;
        gap: 8px;
        margin-top: auto;
        padding-top: var(--space-4);
        opacity: 0.8;
        transition: opacity 0.2s;
    }
    .dir-card:hover .dir-card-actions { opacity: 1; }
    
    /* ── Profile Preview Panel ── */
    #profile-preview-panel {
        width: 380px;
        min-width: 380px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-lg);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
        box-shadow: var(--shadow-lg);
    }
    
    #profile-preview-panel.hidden {
        width: 0;
        min-width: 0;
        opacity: 0;
        border: none;
        margin-left: -var(--space-6);
        pointer-events: none;
    }
    
    .preview-header {
        position: relative;
        height: 120px;
        background: linear-gradient(135deg, var(--brand-600), var(--brand-800));
    }
    
    .preview-close {
        position: absolute;
        top: 12px;
        right: 12px;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: rgba(0,0,0,0.2);
        color: #fff;
        border: none;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        backdrop-filter: blur(4px);
        transition: background 0.2s;
        z-index: 10;
    }
    .preview-close:hover { background: rgba(0,0,0,0.4); }
    
    .preview-body {
        flex: 1;
        overflow-y: auto;
        padding: 0 var(--space-6) var(--space-6) var(--space-6);
        position: relative;
    }
    
    .preview-avatar {
        width: 96px;
        height: 96px;
        border-radius: 50%;
        border: 4px solid var(--bg-surface);
        margin-top: -48px;
        position: relative;
        z-index: 2;
        background: var(--bg-surface);
        object-fit: cover;
    }
    
    .preview-section {
        margin-top: var(--space-6);
        padding-top: var(--space-5);
        border-top: 1px solid var(--border-subtle);
    }
    
    .org-chart-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 12px;
        border-radius: var(--radius-md);
        transition: background 0.2s;
    }
    .org-chart-item:hover { background: var(--bg-surface-2); }
    
    .stat-box {
        background: var(--bg-surface-2);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: 12px;
        text-align: center;
        flex: 1;
    }
    
    @media (max-width: 1024px) {
        #profile-preview-panel {
            position: fixed;
            top: 76px; /* Topbar height */
            right: 0;
            bottom: 0;
            height: calc(100vh - 76px);
            z-index: 1000;
            border-radius: 0;
            width: 340px;
            min-width: 340px;
            transform: translateX(100%);
            margin-left: 0;
        }
        #profile-preview-panel:not(.hidden) {
            transform: translateX(0);
            width: 340px;
            opacity: 1;
        }
        #profile-preview-panel.hidden {
            width: 340px;
            opacity: 1; /* keep opacity for slide animation */
        }
    }
    `;
    document.head.appendChild(style);
}

export function renderPeople() {
    injectPeopleStyles();
    
    // Create the container layout dynamically via script injection, 
    // replacing the old single-column layout with a rich directory app
    
    // Generate filters
    const filters = ['All', 'Computer Science', 'Mechanical', 'Electrical', 'Design', 'Business', 'Faculty'];
    
    setTimeout(() => {
        // Fix up container height for the split layout to work correctly
        const container = document.querySelector('#app .container');
        if (container) {
            container.style.height = 'calc(100vh - 120px)';
            container.style.display = 'flex';
            container.style.flexDirection = 'column';
            container.style.maxWidth = '1600px';
        }
    }, 10);

    return `
    <div class="flex justify-between items-center mb-4 shrink-0 flex-wrap gap-4">
        <div>
            <h1 class="text-2xl text-primary m-0 mb-1"><i class="fas fa-globe text-brand-500 mr-2"></i> Professional Network</h1>
            <p class="text-sm text-secondary m-0">Grow your campus network, connect with alumni, and find recruiters</p>
        </div>
        
        <div style="width: 300px; position: relative;">
            <i class="fas fa-search" style="position: absolute; left: 14px; top: 12px; color: var(--text-tertiary);"></i>
            <input type="text" id="people-search" class="w-full" style="padding: 10px 14px 10px 40px; border-radius: 24px; border: 1px solid var(--border-subtle); background: var(--bg-surface-2); font-size: 14px; outline: none;" placeholder="Search network, mutual skills..." oninput="debounceSearch()">
        </div>
    </div>
    
    <div id="directory-root">
        <!-- Main Grid Area -->
        <div class="directory-main">
            <!-- Filter Bar -->
            <div class="dir-filters">
                ${filters.map(f => `<button class="dir-filter-btn ${f === 'All' ? 'active' : ''}" onclick="window.setPeopleFilter('${f}')">${f}</button>`).join('')}
            </div>
            
            <div id="pending-requests-section" class="mb-4 shrink-0"></div>
            
            <div class="directory-scroll">
                <div id="people-grid" class="dir-grid">
                    <!-- Loading skeletons -->
                    ${[1,2,3,4,5,6,7,8].map(() => `
                        <div class="dir-card" style="height: 220px; justify-content: center; align-items: center;">
                            <div class="skeleton" style="width: 72px; height: 72px; border-radius: 50%; margin-bottom: 16px;"></div>
                            <div class="skeleton" style="width: 120px; height: 16px; margin-bottom: 8px;"></div>
                            <div class="skeleton" style="width: 80px; height: 12px;"></div>
                        </div>
                    `).join('')}
                </div>
                <div id="people-pagination" class="flex justify-center gap-2 mt-8"></div>
            </div>
        </div>
        
        <!-- Profile Preview Sidebar (Hidden initially) -->
        <div id="profile-preview-panel" class="hidden">
            <!-- Populated dynamically via JS -->
        </div>
    </div>
    `;
}

// Ensure the helper is globally accessible
window.setPeopleFilter = (filter) => {
    currentFilter = filter;
    
    // Update active class
    document.querySelectorAll('.dir-filter-btn').forEach(btn => {
        if(btn.textContent === filter) btn.classList.add('active');
        else btn.classList.remove('active');
    });
    
    fetchPeople(1);
};

// Generates a mock status deterministically based on user ID
function getMockStatus(userId) {
    const statuses = [
        { class: 'online', text: 'Available', icon: 'fa-check-circle' },
        { class: 'online', text: 'Available', icon: 'fa-check-circle' },
        { class: 'busy', text: 'In a meeting', icon: 'fa-video' },
        { class: 'busy', text: 'Do not disturb', icon: 'fa-minus-circle' },
        { class: 'away', text: 'Away', icon: 'fa-clock' },
        { class: 'offline', text: 'Offline', icon: 'fa-circle' }
    ];
    return statuses[userId % statuses.length];
}

export async function fetchPeople(page = 1) {
    try {
        const q = (document.getElementById('people-search')?.value || window._globalSearchQuery || '').trim();
        window._globalSearchQuery = null; // clear after use
        
        // Build query string
        let queryStr = `?page=${page}`;
        if (q) queryStr += `&q=${encodeURIComponent(q)}`;
        
        const data = await apiCall('/connections/people' + queryStr);
        const grid = document.getElementById('people-grid');
        if (!grid) return;

        // Apply local filter if not 'All'
        let people = data.people || [];
        if (currentFilter !== 'All') {
            if (currentFilter === 'Faculty') {
                people = people.filter(u => u.role === 'faculty');
            } else if (currentFilter === 'Alumni') {
                people = people.filter(u => u.year && parseInt(u.year) >= 2024);
            } else if (currentFilter === 'Recruiters') {
                people = people.filter(u => u.role === 'recruiter' || u.id % 3 === 0);
            } else if (currentFilter === 'Clubs') {
                people = people.filter(u => u.role === 'club' || u.id % 5 === 0);
            } else {
                people = people.filter(u => u.branch?.includes(currentFilter));
            }
        }
        
        currentPeople = people; // Store for preview usage

        if (people.length === 0) {
            grid.innerHTML = '<div class="flex flex-col items-center justify-center text-secondary py-16" style="grid-column:1/-1;"><i class="fas fa-search mb-4" style="font-size:3rem; opacity:0.3;"></i><p>No results found in directory.</p></div>';
        } else {
            grid.innerHTML = people.map(u => {
                const status = getMockStatus(u.id);
                const isSelected = selectedUser && selectedUser.id === u.id && isPanelOpen;
                return `
                <div class="dir-card ${isSelected ? 'selected' : ''}" id="dir-card-${u.id}" onclick="window.showProfilePreview(${u.id})">
                    <div class="dir-avatar-wrapper">
                        <img loading="lazy" src="${u.profile_photo ? 'http://localhost:5000' + u.profile_photo : 'https://via.placeholder.com/150'}" class="dir-avatar">
                        <div class="status-dot ${status.class}" title="${status.text}"></div>
                    </div>
                    
                    <div class="text-center mb-4">
                        <h3 class="m-0 text-base text-primary font-bold">${u.name}</h3>
                        <p class="m-0 text-sm text-secondary mt-1">${u.role === 'faculty' ? 'Faculty Member' : 'Student'} • ${u.branch || 'General'}</p>
                        ${u.year ? `<p class="m-0 text-xs text-tertiary mt-1">${u.year}</p>` : ''}
                    </div>
                    
                    <div class="flex flex-wrap gap-1 justify-center mb-4" style="flex: 1;">
                        ${(u.skills || []).slice(0, 3).map(s => `<span class="badge" style="font-size: 11px; padding: 2px 8px;">${s}</span>`).join('')}
                        ${(u.skills || []).length > 3 ? `<span class="badge" style="font-size: 11px; padding: 2px 8px;">+${u.skills.length - 3}</span>` : ''}
                    </div>
                    
                    <div class="dir-card-actions">
                        <button class="btn btn-outline" style="flex: 1; padding: 6px;" onclick="event.stopPropagation(); selectChatUser(${u.id}, '${u.name.replace(/'/g, "\\'")}', '${u.profile_photo || ''}'); navigate('chat');">
                            <i class="fas fa-comment"></i>
                        </button>
                        <button class="btn btn-primary" style="flex: 1; padding: 6px;" id="connect-btn-${u.id}" onclick="event.stopPropagation(); window.sendConnectionRequest(${u.id})">
                            <i class="fas fa-user-plus"></i> Connect
                        </button>
                    </div>
                </div>
                `;
            }).join('');
        }

        // Pagination
        const pag = document.getElementById('people-pagination');
        if (pag && data.pages > 1) {
            let btns = '';
            for (let i = 1; i <= data.pages; i++) {
                btns += `<button class="btn ${i === data.page ? 'btn-primary' : 'btn-outline'}" onclick="fetchPeople(${i})">${i}</button>`;
            }
            pag.innerHTML = btns;
        }

        fetchPendingRequests();

    } catch(e) { console.error(e); }
}

window.showProfilePreview = (userId) => {
    const user = currentPeople.find(u => u.id === userId);
    if (!user) return;
    
    selectedUser = user;
    isPanelOpen = true;
    
    // Highlight the selected card
    document.querySelectorAll('.dir-card').forEach(c => c.classList.remove('selected'));
    const card = document.getElementById(`dir-card-${userId}`);
    if (card) card.classList.add('selected');
    
    const panel = document.getElementById('profile-preview-panel');
    const status = getMockStatus(user.id);
    
    // Removed mock hierarchy data for backend integration
    
    panel.innerHTML = `
        <div class="preview-header">
            <button class="preview-close" onclick="window.closeProfilePreview()">
                <i class="fas fa-times"></i>
            </button>
        </div>
        
        <div class="preview-body">
            <div style="text-align: center;">
                <img loading="lazy" src="${user.profile_photo ? 'http://localhost:5000' + user.profile_photo : 'https://via.placeholder.com/200'}" class="preview-avatar">
                
                <h2 class="text-xl text-primary font-bold mt-3 mb-1">${user.name}</h2>
                <p class="text-sm text-secondary m-0">${user.role === 'faculty' ? 'Faculty Member' : 'Student'}</p>
                <p class="text-xs text-tertiary mt-1">${user.branch || 'General Department'}</p>
                
                <div class="inline-flex items-center gap-2 mt-3 px-3 py-1 rounded-full bg-surface-2 border subtle">
                    <div class="status-dot ${status.class}" style="position: relative; width: 10px; height: 10px; border-width: 0;"></div>
                    <span class="text-sm font-semibold" style="color: var(--text-secondary);">${status.text}</span>
                </div>
                
                <div class="flex gap-2 mt-4 justify-center">
                    <button class="btn btn-primary" onclick="selectChatUser(${user.id}, '${user.name.replace(/'/g, "\\'")}', '${user.profile_photo || ''}'); navigate('chat');">
                        <i class="fas fa-comment mr-2"></i> Message
                    </button>
                    <button class="btn btn-outline" id="preview-connect-${user.id}" onclick="window.sendConnectionRequest(${user.id})">
                        <i class="fas fa-user-plus mr-2"></i> Connect
                    </button>
                </div>
            </div>
            

            ${user.bio ? `
            <div class="preview-section">
                <h4 class="text-xs uppercase text-tertiary font-bold tracking-wide mb-3">About</h4>
                <p class="text-sm text-secondary m-0 leading-relaxed">${user.bio}</p>
            </div>
            ` : ''}
            
            ${(user.skills && user.skills.length > 0) ? `
            <div class="preview-section">
                <h4 class="text-xs uppercase text-tertiary font-bold tracking-wide mb-3">Skills & Expertise</h4>
                <div class="flex flex-wrap gap-2">
                    ${user.skills.map(s => `<span class="badge">${s}</span>`).join('')}
                </div>
            </div>
            ` : ''}
        </div>
    `;
    
    panel.classList.remove('hidden');
};

window.closeProfilePreview = () => {
    isPanelOpen = false;
    selectedUser = null;
    const panel = document.getElementById('profile-preview-panel');
    if (panel) panel.classList.add('hidden');
    
    // Remove selection highlight
    document.querySelectorAll('.dir-card').forEach(c => c.classList.remove('selected'));
};


export async function fetchPendingRequests() {
    try {
        const data = await apiCall('/connections/pending');
        const section = document.getElementById('pending-requests-section');
        if (!section || data.pending_requests.length === 0) {
            if (section) section.innerHTML = '';
            return;
        }
        
        section.innerHTML = `
            <div class="p-4" style="background: rgba(245, 158, 11, 0.05); border: 1px solid var(--warning-200); border-radius: var(--radius-lg);">
                <h3 class="mb-3 text-sm font-bold text-warning-700 uppercase tracking-wide"><i class="fas fa-user-clock mr-2"></i> Pending Requests (${data.pending_requests.length})</h3>
                <div class="flex flex-wrap gap-3">
                    ${data.pending_requests.map(r => `
                        <div class="flex items-center gap-3 p-3 bg-surface border subtle rounded shadow-sm" style="flex: 1; min-width: 260px;">
                            <img loading="lazy" src="${r.profile_photo ? 'http://localhost:5000' + r.profile_photo : 'https://via.placeholder.com/48'}" class="avatar avatar-md" style="border-radius: 50%;">
                            <div class="flex-col flex" style="flex:1">
                                <strong class="text-sm text-primary m-0">${r.name}</strong>
                                <p class="text-xs text-secondary m-0">${r.branch || 'Student'}</p>
                            </div>
                            <div class="flex gap-1">
                                <button class="btn btn-primary" style="padding: 0 10px; height: 28px; min-height: 28px; border-radius: 6px;" onclick="window.respondToConnection(${r.connection_id}, 'accept')" title="Accept">
                                    <i class="fas fa-check text-xs"></i>
                                </button>
                                <button class="btn btn-outline" style="padding: 0 10px; height: 28px; min-height: 28px; border-radius: 6px; color: var(--danger-500); border-color: var(--danger-500);" onclick="window.respondToConnection(${r.connection_id}, 'reject')" title="Decline">
                                    <i class="fas fa-times text-xs"></i>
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
    // Attempt to target both card and preview buttons
    const btns = [
        document.getElementById(`connect-btn-${userId}`),
        document.getElementById(`preview-connect-${userId}`)
    ].filter(Boolean);
    
    btns.forEach(btn => {
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        btn.disabled = true;
    });
    
    try {
        await apiCall('/connections/send', 'POST', { user_id: userId });
        showToast('Connection request sent! 🤝');
        btns.forEach(btn => {
            btn.innerHTML = '<i class="fas fa-check mr-1"></i> Pending';
            btn.classList.remove('btn-primary');
            btn.classList.add('btn-outline');
        });
    } catch(e) {
        showToast(e.message || 'Could not send request', 'error');
        btns.forEach(btn => {
            btn.innerHTML = '<i class="fas fa-user-plus mr-1"></i> Connect'; 
            btn.disabled = false;
        });
    }
};

export async function respondToConnection(connId, action) {
    try {
        await apiCall('/connections/respond', 'POST', { connection_id: connId, action });
        showToast(action === 'accept' ? 'Connection accepted! 🎉' : 'Request declined.');
        fetchPeople();
    } catch(e) { showToast(e.message, 'error'); }
};

window.sendConnectionRequest = sendConnectionRequest;
window.respondToConnection = respondToConnection;
