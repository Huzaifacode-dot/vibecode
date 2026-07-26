// --- views/auth.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate, initApp } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

// Inject styles for Role Selection
function injectAuthStyles() {
    if (document.getElementById('auth-styles')) return;
    const style = document.createElement('style');
    style.id = 'auth-styles';
    style.innerHTML = `
        .role-portal-wrapper { display: flex; flex-direction: column; min-height: 100vh; background: var(--bg-body); }
        .role-portal-nav { display: flex; justify-content: space-between; align-items: center; padding: 24px 40px; }
        .role-portal-nav .brand { font-size: 20px; font-weight: 800; color: var(--brand-600); display: flex; align-items: center; gap: 8px; }
        .role-portal-nav-links { display: flex; gap: 24px; font-size: 14px; font-weight: 500; color: var(--text-secondary); }
        .role-portal-nav-links a { color: inherit; text-decoration: none; transition: color 0.2s; }
        .role-portal-nav-links a:hover { color: var(--text-primary); }
        .role-portal-main { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 40px 20px; }
        .role-portal-header { text-align: center; margin-bottom: 48px; }
        .role-portal-header h1 { font-size: 36px; font-weight: 800; color: var(--text-primary); margin-bottom: 12px; }
        .role-portal-header p { font-size: 16px; color: var(--text-secondary); max-width: 500px; margin: 0 auto; }
        .role-cards-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 32px; width: 100%; max-width: 800px; }
        .role-card { background: var(--bg-surface); border: 1px solid var(--border-subtle); border-radius: 24px; padding: 40px; display: flex; flex-direction: column; box-shadow: var(--shadow-md); transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1), box-shadow 0.3s; position: relative; overflow: hidden; }
        .role-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 4px; background: transparent; transition: background 0.3s; }
        .role-card.student::before { background: var(--brand-500); }
        .role-card.admin::before { background: var(--danger-500); }
        .role-card:hover { transform: translateY(-6px); box-shadow: var(--shadow-xl); }
        .role-icon-wrapper { width: 64px; height: 64px; border-radius: 16px; display: flex; align-items: center; justify-content: center; font-size: 28px; margin-bottom: 24px; }
        .role-card.student .role-icon-wrapper { background: rgba(99,102,241,0.1); color: var(--brand-600); }
        .role-card.admin .role-icon-wrapper { background: rgba(239,68,68,0.1); color: var(--danger-600); }
        .role-title { font-size: 24px; font-weight: 800; color: var(--text-primary); margin-bottom: 12px; }
        .role-desc { font-size: 14px; color: var(--text-secondary); line-height: 1.6; margin-bottom: 24px; flex: 1; }
        .role-features { list-style: none; padding: 0; margin: 0 0 32px 0; display: flex; flex-direction: column; gap: 10px; }
        .role-features li { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--text-secondary); font-weight: 500; }
        .role-features li i { font-size: 12px; }
        .role-card.student .role-features li i { color: var(--brand-500); }
        .role-card.admin .role-features li i { color: var(--danger-500); }
        .role-portal-footer { display: flex; justify-content: center; gap: 24px; padding: 32px; font-size: 13px; color: var(--text-tertiary); border-top: 1px solid var(--border-subtle); width: 100%; }
        .role-portal-footer a { color: inherit; text-decoration: none; transition: color 0.2s; }
        .role-portal-footer a:hover { color: var(--text-secondary); }
        @media (max-width: 768px) {
            .role-portal-nav { padding: 20px; flex-direction: column; gap: 16px; }
            .role-portal-header h1 { font-size: 28px; }
        }
    `;
    document.head.appendChild(style);
}
injectAuthStyles();

export async function logout() {
    try {
        await apiCall('/logout', 'POST');
    } catch (e) {
        console.error("Logout error", e);
    }
    localStorage.removeItem('user');
    state.currentUser = null;
    document.getElementById('sidebar').classList.add('hidden');
    document.getElementById('topbar').classList.add('hidden');
    navigate('login');
    showToast('Logged out successfully');
}

export function renderRoleSelection() {
    return `
    <div class="role-portal-wrapper">
        <nav class="role-portal-nav">
            <div class="brand"><i class="fas fa-network-wired"></i> CampusConnect</div>
            <div class="role-portal-nav-links">
                <a href="#">Home</a>
                <a href="#">About</a>
                <a href="#">Help</a>
            </div>
        </nav>
        <main class="role-portal-main">
            <div class="role-portal-header">
                <h1>Welcome to CampusConnect</h1>
                <p>Select your portal to continue to your account. Note: This page is for development mode only.</p>
            </div>
            <div class="role-cards-grid">
                <div class="role-card student">
                    <div class="role-icon-wrapper"><i class="fas fa-user-graduate"></i></div>
                    <h2 class="role-title">Student Portal</h2>
                    <p class="role-desc">Connect with students, join communities, participate in events, collaborate on projects, and build your professional network.</p>
                    <ul class="role-features">
                        <li><i class="fas fa-check"></i> Social Feed & Messages</li>
                        <li><i class="fas fa-check"></i> Events & Communities</li>
                        <li><i class="fas fa-check"></i> Career Center & AI Assistant</li>
                    </ul>
                    <button class="btn btn-primary" style="width: 100%; padding: 14px;" onclick="window.history.pushState(null, '', '/login'); window.navigate('login');">Continue as Student</button>
                </div>
                
                <div class="role-card admin">
                    <div class="role-icon-wrapper"><i class="fas fa-shield-alt"></i></div>
                    <h2 class="role-title">Administrator Portal</h2>
                    <p class="role-desc">Manage users, moderate content, investigate reports, detect fraud, and maintain platform safety.</p>
                    <ul class="role-features">
                        <li><i class="fas fa-check"></i> System Dashboard</li>
                        <li><i class="fas fa-check"></i> User & Event Management</li>
                        <li><i class="fas fa-check"></i> ML Fraud Detection</li>
                    </ul>
                    <button class="btn btn-outline" style="width: 100%; padding: 14px; border-color: var(--danger-500); color: var(--danger-600);" onclick="window.history.pushState(null, '', '/admin/login'); window.navigate('admin_login');">Continue as Admin</button>
                </div>
            </div>
        </main>
        <footer class="role-portal-footer">
            <a href="#">Privacy Policy</a>
            <a href="#">Terms of Service</a>
            <a href="#">Contact</a>
        </footer>
    </div>
    `;
}

export function renderAdminLogin() {
    return `
    <div class="container flex justify-center items-center h-full">
        <div class="card w-full" style="max-width: 400px; margin: 10vh auto; border-top: 4px solid var(--danger-500);">
            <div class="text-center mb-8">
                <div style="width: 64px; height: 64px; background: rgba(239,68,68,0.1); color: var(--danger-600); font-size: 28px; border-radius: 16px; display: flex; align-items: center; justify-content: center; margin: 0 auto 16px auto;">
                    <i class="fas fa-shield-alt"></i>
                </div>
                <h1 style="color: var(--danger-600); margin: 0;">Admin Login</h1>
                <p style="color: var(--text-secondary); margin-top: 8px;">CampusConnect Administrator Portal</p>
            </div>
            <form onsubmit="handleAdminLogin(event)">
                <div class="form-group">
                    <label class="form-label">Email</label>
                    <input type="email" id="admin-login-email" class="form-input" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Password</label>
                    <input type="password" id="admin-login-password" class="form-input" required minlength="6">
                </div>
                <button type="submit" class="btn btn-primary w-full mt-4" style="background: var(--danger-500); border-color: var(--danger-500);">Sign In to Control Panel</button>
                <button type="button" class="btn btn-outline w-full mt-3" onclick="window.history.pushState(null, '', '/'); window.navigate('role_selection');">Back to Role Selection</button>
            </form>
        </div>
    </div>
    `;
}

export function renderLogin() {
    return `
    <div class="container flex justify-center items-center h-full">
        <div class="card w-full" style="max-width: 400px; margin: 10vh auto;">
            <div class="text-center mb-8">
                <h1 style="color: var(--brand-600)"><i class="fas fa-network-wired"></i> Login</h1>
                <p>CampusConnect</p>
            </div>
            <form onsubmit="handleLogin(event)">
                <div class="form-group">
                    <label class="form-label">Email</label>
                    <input type="email" id="login-email" class="form-input" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Password</label>
                    <input type="password" id="login-password" class="form-input" required minlength="6">
                </div>
                <button type="submit" class="btn btn-primary w-full mt-4">Sign In</button>
            </form>
            <p class="text-center mt-8 text-sm">
                Don't have an account? <a href="#" onclick="navigate('signup')">Sign up</a>
            </p>
        </div>
    </div>
    `;
}

export function renderSignup() {
    return `
    <div class="container flex justify-center items-center h-full">
        <div class="card w-full" style="max-width: 450px; margin: 10vh auto;">
            <div class="text-center mb-8">
                <h2 style="color: var(--brand-600)">Create Account</h2>
                <p>Join CampusConnect</p>
            </div>
            <form onsubmit="handleSignup(event)">
                <div class="form-group">
                    <label class="form-label">Full Name</label>
                    <input type="text" id="signup-name" class="form-input" required>
                </div>
                <div class="form-group">
                    <label class="form-label">Email</label>
                    <input type="email" id="signup-email" class="form-input" required>
                </div>
                <div class="flex gap-4">
                    <div class="form-group w-full">
                        <label class="form-label">Branch</label>
                        <input type="text" id="signup-branch" class="form-input" placeholder="e.g. CS" required>
                    </div>
                    <div class="form-group w-full">
                        <label class="form-label">Year</label>
                        <select id="signup-year" class="form-input" required>
                            <option value="1st Year">1st Year</option>
                            <option value="2nd Year">2nd Year</option>
                            <option value="3rd Year">3rd Year</option>
                            <option value="4th Year">4th Year</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label class="form-label">Password</label>
                    <input type="password" id="signup-password" class="form-input" required minlength="6">
                </div>
                <button type="submit" class="btn btn-primary w-full mt-4">Sign Up</button>
            </form>
            <p class="text-center mt-8 text-sm">
                Already have an account? <a href="#" onclick="navigate('login')">Login</a>
            </p>
        </div>
    </div>
    `;
}

export async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Signing in...';
    try {
        const data = await apiCall('/login', 'POST', { email, password });
        localStorage.setItem('user', JSON.stringify(data.user));
        if (data.access_token) localStorage.setItem('access_token', data.access_token);
        if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);
        state.currentUser = data.user;
        showToast('Welcome back, ' + data.user.name.split(' ')[0] + '!');
        initApp();
    } catch (err) {
        // Show error inline on the form
        let errorDiv = document.getElementById('login-error');
        if (!errorDiv) {
            errorDiv = document.createElement('p');
            errorDiv.id = 'login-error';
            errorDiv.style.cssText = 'color: var(--danger-500); font-size: 14px; text-align: center; margin-top: 8px;';
            e.target.appendChild(errorDiv);
        }
        errorDiv.textContent = err.message || 'Login failed. Please try again.';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Sign In';
    }
}

export async function handleAdminLogin(e) {
    e.preventDefault();
    const email = document.getElementById('admin-login-email').value;
    const password = document.getElementById('admin-login-password').value;
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.textContent = 'Authenticating...';
    try {
        const data = await apiCall('/login', 'POST', { email, password });
        if (!data.user.is_admin) {
            throw new Error("Access denied. Admin account required.");
        }
        localStorage.setItem('user', JSON.stringify(data.user));
        if (data.access_token) localStorage.setItem('access_token', data.access_token);
        if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);
        state.currentUser = data.user;
        showToast('Admin access granted.');
        initApp();
    } catch (err) {
        let errorDiv = document.getElementById('admin-login-error');
        if (!errorDiv) {
            errorDiv = document.createElement('p');
            errorDiv.id = 'admin-login-error';
            errorDiv.style.cssText = 'color: var(--danger-500); font-size: 14px; text-align: center; margin-top: 8px;';
            e.target.appendChild(errorDiv);
        }
        errorDiv.textContent = err.message || 'Login failed. Please try again.';
    } finally {
        btn.disabled = false;
        btn.textContent = 'Sign In to Control Panel';
    }
}

export async function handleSignup(e) {
    e.preventDefault();
    const body = {
        name: document.getElementById('signup-name').value,
        email: document.getElementById('signup-email').value,
        branch: document.getElementById('signup-branch').value,
        year: document.getElementById('signup-year').value,
        password: document.getElementById('signup-password').value
    };
    try {
        await apiCall('/signup', 'POST', body);
        showToast('Account created! Logging you in...');
        // Auto-login
        const data = await apiCall('/login', 'POST', { email: body.email, password: body.password });
        localStorage.setItem('user', JSON.stringify(data.user));
        if (data.access_token) localStorage.setItem('access_token', data.access_token);
        if (data.refresh_token) localStorage.setItem('refresh_token', data.refresh_token);
        state.currentUser = data.user;
        initApp();
    } catch (e) { console.error(e); }
}


