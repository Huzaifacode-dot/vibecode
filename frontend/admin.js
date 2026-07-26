const API_URL = '/api/v1';

let currentUser = JSON.parse(localStorage.getItem('user')) || null;

document.addEventListener('DOMContentLoaded', () => {
    if (!currentUser || !currentUser.is_admin) {
        window.location.href = 'index.html'; // Kick out non-admins
        return;
    }

    document.getElementById('nav-username').textContent = currentUser.name;
    navigateAdmin('dashboard');
});

async function logout() {
    try {
        await apiCall('/logout', 'POST');
    } catch (e) { }
    localStorage.removeItem('user');
    window.location.href = 'index.html';
}

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    setTimeout(() => { toast.className = 'toast hidden'; }, 3000);
}

function getCookie(name) {
    const value = `; ${document.cookie}`;
    const parts = value.split(`; ${name}=`);
    if (parts.length === 2) return parts.pop().split(';').shift();
    return null;
}

async function apiCall(endpoint, method = 'GET', body = null) {
    const headers = { 'Content-Type': 'application/json' };
    
    const token = localStorage.getItem('access_token');
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    
    if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
        const csrfToken = getCookie('csrf_token');
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
    }

    const config = { method, headers, credentials: 'include' };
    if (body) config.body = JSON.stringify(body);

    try {
        const response = await fetch(`${API_URL}${endpoint}`, config);
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'API request failed');
        return data;
    } catch (error) {
        showToast(error.message, 'error');
        throw error;
    }
}

function navigateAdmin(view) {
    document.querySelectorAll('.sidebar-nav a').forEach(a => a.classList.remove('active'));
    document.getElementById(`nav-${view}`).classList.add('active');

    const titles = {
        'dashboard': 'Platform Analytics',
        'users': 'User Management',
        'fake': 'Fake Profile Detection',
        'attendance': 'Attendance Monitoring',
        'events': 'Event Management'
    };
    document.getElementById('top-title').textContent = titles[view];

    const app = document.getElementById('admin-app');

    switch (view) {
        case 'dashboard':
            app.innerHTML = renderAdminDashboard();
            fetchAdminStats();
            break;
        case 'users':
            app.innerHTML = renderUserManagement();
            fetchUsersList();
            break;
        case 'fake':
            app.innerHTML = renderFakeDetection();
            break;
        case 'attendance':
            app.innerHTML = renderAttendanceMonitor();
            fetchLowAttendance();
            break;
        case 'events':
            app.innerHTML = renderEventManagement();
            fetchAdminEvents();
            break;
    }
}

// ==================== RENDERS ====================

function renderAdminDashboard() {
    return `
        <div class="grid mb-8" style="grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));">
            <div class="card flex flex-col gap-2" style="border-left: 4px solid var(--brand-500);">
                <h3 class="text-xs text-secondary font-600 uppercase tracking-wide m-0">Total Users</h3>
                <div class="text-3xl font-700 text-primary" id="stat-users">--</div>
                <i class="fas fa-users text-4xl text-brand-500" style="opacity: 0.2; position: absolute; right: 1.5rem; top: 1.5rem;"></i>
            </div>
            <div class="card flex flex-col gap-2">
                <h3 class="text-xs text-secondary font-600 uppercase tracking-wide m-0">Total Events</h3>
                <div class="text-3xl font-700 text-primary" id="stat-events">--</div>
                <i class="fas fa-calendar-alt text-4xl text-secondary" style="opacity: 0.1; position: absolute; right: 1.5rem; top: 1.5rem;"></i>
            </div>
            <div class="card flex flex-col gap-2">
                <h3 class="text-xs text-secondary font-600 uppercase tracking-wide m-0">Messages Sent</h3>
                <div class="text-3xl font-700 text-primary" id="stat-msgs">--</div>
                <i class="fas fa-envelope text-4xl text-secondary" style="opacity: 0.1; position: absolute; right: 1.5rem; top: 1.5rem;"></i>
            </div>
            <div class="card flex flex-col gap-2" style="border-left: 4px solid var(--danger-500); background: var(--danger-50);">
                <h3 class="text-xs text-danger-700 font-600 uppercase tracking-wide m-0">Fake Accounts Detected</h3>
                <div class="text-3xl font-700 text-danger-700" id="stat-fakes">--</div>
                <i class="fas fa-user-secret text-4xl text-danger-500" style="opacity: 0.2; position: absolute; right: 1.5rem; top: 1.5rem;"></i>
            </div>
        </div>
        
        <div class="card">
            <h3 class="text-base text-primary mb-2">System Status</h3>
            <p class="text-sm text-secondary m-0">All systems operational. Machine learning models for recommendations and isolation forest anomaly detection are nominal.</p>
        </div>
    `;
}

function renderUserManagement() {
    return `
        <div class="card p-0 overflow-hidden mb-8">
            <div class="p-6 border-b border-subtle flex justify-between items-center bg-surface-2 flex-wrap gap-4">
                <div class="search-bar flex items-center bg-surface w-full max-w-sm rounded-md px-3 py-2 border border-subtle">
                    <i class="fas fa-search text-secondary"></i>
                    <input type="text" id="admin-search-users" class="w-full bg-transparent border-none outline-none text-primary ml-2 text-sm" placeholder="Search users by name..." onkeyup="filterUsersTable(event)">
                </div>
                <button class="btn btn-outline" onclick="fetchUsersList()"><i class="fas fa-sync mr-2"></i> Refresh</button>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr style="border-bottom: 2px solid var(--border-subtle); background: var(--bg-surface-2);">
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">ID</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Name</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Email</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Trust Score</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Status</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody id="admin-users-tbody">
                        <tr><td colspan="6" class="text-center text-secondary py-8">Loading users...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
        
        <!-- Warning Modal -->
        <div id="warning-modal" class="card" style="display:none; position:fixed; top:50%; left:50%; transform:translate(-50%, -50%); z-index:1000; width:90%; max-width:400px; box-shadow: var(--shadow-xl);">
            <h3 class="text-xl text-primary mb-2">Send Warning</h3>
            <p class="text-sm text-secondary mb-6">Send an official platform warning message directly to the user's inbox.</p>
            <input type="hidden" id="warn-user-id">
            <textarea id="warning-message" class="form-input mb-6" rows="4" style="resize:none;" placeholder="You are violating platform policies..."></textarea>
            <div class="flex justify-between items-center gap-4">
                <button class="btn btn-outline w-full" onclick="document.getElementById('warning-modal').style.display='none'">Cancel</button>
                <button class="btn btn-primary w-full" style="background-color: var(--warning-500); color: black;" onclick="submitWarning()">Send Warning</button>
            </div>
        </div>
        <div id="modal-bg" style="display:none; position:fixed; top:0;left:0;right:0;bottom:0; background:rgba(0,0,0,0.5); backdrop-filter: blur(4px); z-index:999;" onclick="document.getElementById('warning-modal').style.display='none'; this.style.display='none';"></div>
    `;
}

function renderFakeDetection() {
    return `
        <div class="card mb-8" style="border-left: 4px solid var(--danger-500); background: var(--danger-50);">
            <div class="flex justify-between items-center gap-4 flex-wrap">
                <div>
                    <h3 class="text-danger-700 m-0 mb-2"><i class="fas fa-robot mr-2"></i> Run ML Anomaly Scan</h3>
                    <p class="text-sm text-danger-700 m-0 opacity-80">Initiates an Isolation Forest algorithm to detect outliers in user behavior combinations (skills, events, message sending rates).</p>
                </div>
                <button class="btn btn-primary bg-danger-500 hover:bg-danger-600 border-none" onclick="executeMLScan()" id="btn-scan">Execute System Scan</button>
            </div>
        </div>
        
        <div class="card p-0 overflow-hidden">
            <div class="p-6 border-b border-subtle bg-surface-2">
                <h3 class="text-base text-primary m-0 mb-1">Flagged Accounts</h3>
                <p class="text-sm text-secondary m-0">Accounts identified as suspicious by the ML model. Manual review recommended.</p>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr style="border-bottom: 2px solid var(--border-subtle); background: var(--bg-surface-2);">
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">ID</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Name</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Trust Score</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">ML Status</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody id="flagged-users-tbody">
                        <tr><td colspan="5" class="text-center text-secondary py-8">Run scan to populate or loading from DB...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function renderAttendanceMonitor() {
    return `
        <div class="card mb-8 p-6 flex justify-between items-center flex-wrap gap-4">
            <div>
                <h3 class="text-warning-600 m-0 mb-2"><i class="fas fa-exclamation-triangle mr-2"></i> Low Attendance Risk Report</h3>
                <p class="text-sm text-secondary m-0">Students falling below the 75% threshold across their total aggregate classes.</p>
            </div>
            <button class="btn btn-outline" onclick="exportAttendanceCSV()"><i class="fas fa-download mr-2"></i> Export CSV</button>
        </div>
        
        <div class="card p-0 overflow-hidden">
            <div class="overflow-x-auto">
                <table id="attendance-table" class="w-full text-left border-collapse">
                    <thead>
                        <tr style="border-bottom: 2px solid var(--border-subtle); background: var(--bg-surface-2);">
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">User ID</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Student Name</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Aggregate %</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Risk Level</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody id="attendance-tbody">
                        <tr><td colspan="5" class="text-center text-secondary py-8">Loading risk data...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function renderEventManagement() {
    return `
        <div class="card p-0 overflow-hidden">
            <div class="p-6 border-b border-subtle bg-surface-2">
                <h3 class="text-base text-primary m-0">Platform Events Overview</h3>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr style="border-bottom: 2px solid var(--border-subtle); background: var(--bg-surface-2);">
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">ID</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Title</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Creator</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Date</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide">Participants</th>
                            <th class="p-4 text-xs font-600 text-secondary uppercase tracking-wide text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody id="events-tbody">
                        <tr><td colspan="6" class="text-center text-secondary py-8">Loading events...</td></tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

// ==================== LOGIC / API CALLS ====================

async function fetchAdminStats() {
    try {
        const data = await apiCall('/admin/stats');
        document.getElementById('stat-users').innerHTML = data.stats.total_users;
        document.getElementById('stat-events').innerHTML = data.stats.total_events;
        document.getElementById('stat-msgs').innerHTML = data.stats.total_messages;
        document.getElementById('stat-fakes').innerHTML = data.stats.fake_accounts;
    } catch (e) { }
}

let cachedUsers = [];

async function fetchUsersList() {
    try {
        const data = await apiCall('/admin/users');
        cachedUsers = data.users;
        populateUsersTable(data.users);
    } catch (e) { }
}

function populateUsersTable(users) {
    const tbody = document.getElementById('admin-users-tbody');
    if (!tbody) return;

    if (users.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary py-8">No users found</td></tr>';
        return;
    }

    tbody.innerHTML = users.map(u => {
        const statusBadge = u.is_suspended
            ? '<span class="badge badge-danger">Suspended</span>'
            : '<span class="badge badge-success">Active</span>';

        return `
            <tr class="hover:bg-surface-2 transition" style="border-bottom: 1px solid var(--border-subtle);">
                <td class="p-4 text-tertiary">#${u.id}</td>
                <td class="p-4 text-primary font-500">${u.name} ${u.is_admin ? '<i class="fas fa-shield-alt text-brand-500 ml-1" title="Admin"></i>' : ''}</td>
                <td class="p-4 text-secondary">${u.email}</td>
                <td class="p-4 font-600 ${u.trust_score < 40 ? 'text-danger-500' : 'text-primary'}">${u.trust_score}</td>
                <td class="p-4">${statusBadge}</td>
                <td class="p-4 flex gap-2 justify-center">
                    ${!u.is_admin ? `
                        <button class="btn btn-outline" onclick="openWarnModal(${u.id})" style="padding:0; width:32px; height:32px;" title="Send Warning"><i class="fas fa-envelope text-xs"></i></button>
                        <button class="btn btn-outline" style="border-color: ${u.is_suspended ? 'var(--success-500)' : 'var(--warning-500)'}; color: ${u.is_suspended ? 'var(--success-500)' : 'var(--warning-500)'}; padding:0; width:32px; height:32px;" onclick="toggleSuspend(${u.id})" title="Suspend/Unsuspend"><i class="fas fa-ban text-xs"></i></button>
                        <button class="btn btn-outline" style="border-color: var(--danger-500); color: var(--danger-500); padding:0; width:32px; height:32px;" onclick="deleteUser(${u.id}, '${u.name}')" title="Delete Data"><i class="fas fa-trash text-xs"></i></button>
                    ` : '<span class="text-tertiary text-xs">Protected</span>'}
                </td>
            </tr>
        `;
    }).join('');
}

function filterUsersTable(e) {
    const term = e.target.value.toLowerCase();
    const filtered = cachedUsers.filter(u => u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term));
    populateUsersTable(filtered);
}

async function toggleSuspend(userId) {
    try {
        const res = await apiCall(`/admin/suspend/${userId}`, 'POST');
        showToast(res.message);
        fetchUsersList(); // refresh
    } catch (e) { }
}

async function deleteUser(userId, name) {
    if (confirm(`WARNING: This will permanently delete user ${name} and all associated data. Proceed?`)) {
        try {
            await apiCall(`/admin/user/${userId}`, 'DELETE');
            showToast('User deleted forever', 'success');
            fetchUsersList();
        } catch (e) { }
    }
}

function openWarnModal(userId) {
    document.getElementById('warn-user-id').value = userId;
    document.getElementById('warning-modal').style.display = 'block';
    document.getElementById('modal-bg').style.display = 'block';
}

async function submitWarning() {
    const id = document.getElementById('warn-user-id').value;
    const msg = document.getElementById('warning-message').value;
    if (!msg) return;

    try {
        await apiCall('/admin/send_warning', 'POST', { user_id: id, message: msg });
        showToast('Warning sent to user inbox');
        document.getElementById('warning-modal').style.display = 'none';
        document.getElementById('modal-bg').style.display = 'none';
        document.getElementById('warning-message').value = '';
    } catch (e) { }
}

async function executeMLScan() {
    const btn = document.getElementById('btn-scan');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i> Analyzing...';
    btn.disabled = true;

    try {
        const res = await apiCall('/admin/run_fake_detection', 'POST');
        showToast(res.message);
        // Refresh users to get latest suspicious flags
        const data = await apiCall('/admin/users');
        populateFlaggedUsers(data.users);
    } catch (e) {
    } finally {
        btn.innerHTML = 'Execute System Scan';
        btn.disabled = false;
    }
}

function populateFlaggedUsers(users) {
    const tbody = document.getElementById('flagged-users-tbody');
    if (!tbody) return;

    const flagged = users.filter(u => u.is_suspicious);

    if (flagged.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center text-success-500 py-8"><i class="fas fa-check-circle mr-2"></i> No suspicious accounts detected</td></tr>';
        return;
    }

    tbody.innerHTML = flagged.map(u => `
        <tr class="hover:bg-surface-2 transition" style="border-bottom: 1px solid var(--border-subtle);">
            <td class="p-4 text-tertiary">#${u.id}</td>
            <td class="p-4 text-primary font-500">${u.name}</td>
            <td class="p-4 text-danger-500 font-600">${u.trust_score}</td>
            <td class="p-4"><span class="badge badge-danger">ML Anomaly Detected</span></td>
            <td class="p-4 text-center">
                <button class="btn btn-outline" style="border-color: var(--warning-500); color: var(--warning-500); padding: var(--space-1) var(--space-3); font-size: var(--font-xs);" onclick="toggleSuspend(${u.id})">Suspend</button>
            </td>
        </tr>
    `).join('');
}

// Low Attendance 
let attendanceExportData = [];

async function fetchLowAttendance() {
    try {
        const data = await apiCall('/admin/low_attendance');
        attendanceExportData = data.low_attendance;
        const tbody = document.getElementById('attendance-tbody');

        if (!attendanceExportData || attendanceExportData.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center text-success-500 py-8">All students are above attendance thresholds.</td></tr>';
            return;
        }

        tbody.innerHTML = attendanceExportData.map(r => `
            <tr class="hover:bg-surface-2 transition" style="border-bottom: 1px solid var(--border-subtle);">
                <td class="p-4 text-tertiary">#${r.user_id}</td>
                <td class="p-4 text-primary font-500">${r.name}</td>
                <td class="p-4 font-600 ${r.overall_attendance < 65 ? 'text-danger-500' : 'text-warning-500'}">${r.overall_attendance}%</td>
                <td class="p-4"><span class="badge ${r.overall_attendance < 65 ? 'badge-danger' : 'badge-warning'}">${r.status}</span></td>
                <td class="p-4 text-center"><button class="btn btn-outline" style="padding: var(--space-1) var(--space-3); font-size: var(--font-xs);" onclick="openWarnModal(${r.user_id})">Warn Student</button></td>
            </tr>
        `).join('');

    } catch (e) { }
}

function exportAttendanceCSV() {
    if (attendanceExportData.length === 0) {
        showToast('No data to export', 'error');
        return;
    }

    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Student ID,Student Name,Aggregate Attendance(%),Risk Status\n";

    attendanceExportData.forEach(row => {
        csvContent += `${row.user_id},"${row.name}",${row.overall_attendance},"${row.status}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `attendance_risk_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

async function fetchAdminEvents() {
    try {
        const data = await apiCall('/events');
        const tbody = document.getElementById('events-tbody');

        if (data.events.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary py-8">No active events.</td></tr>';
            return;
        }

        tbody.innerHTML = data.events.map(e => `
            <tr class="hover:bg-surface-2 transition" style="border-bottom: 1px solid var(--border-subtle);">
                <td class="p-4 text-tertiary">#${e.id}</td>
                <td class="p-4 text-primary font-500">${e.title}</td>
                <td class="p-4 text-secondary">${e.creator_name || 'System Generated'}</td>
                <td class="p-4 text-secondary">${e.date}</td>
                <td class="p-4 text-secondary">${e.participants}</td>
                <td class="p-4 text-center">
                    <button class="btn btn-outline" style="border-color: var(--danger-500); color: var(--danger-500); padding: 0; width: 32px; height: 32px;" onclick="deleteAdminEvent(${e.id}, '${e.title}')"><i class="fas fa-trash text-xs"></i></button>
                </td>
            </tr>
        `).join('');
    } catch (e) { }
}

async function deleteAdminEvent(eventId, title) {
    if (confirm(`Remove event "${title}" from the platform?`)) {
        try {
            await apiCall(`/admin/event/${eventId}`, 'DELETE');
            showToast('Event removed', 'success');
            fetchAdminEvents();
        } catch (e) { }
    }
}
