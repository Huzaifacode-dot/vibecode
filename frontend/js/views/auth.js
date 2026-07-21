// --- views/auth.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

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

export function renderLogin() {
    return `
    <div class="container" style="display: flex; justify-content: center; align-items: center; min-height: 80vh;">
        <div class="card" style="width: 100%; max-width: 400px;">
            <div class="text-center mb-2">
                <h1 style="color: var(--primary)"><i class="fas fa-network-wired"></i> Login</h1>
                <p>CampusConnect</p>
            </div>
            <form onsubmit="handleLogin(event)">
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="login-email" required>
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <input type="password" id="login-password" required minlength="6">
                </div>
                <button type="submit" class="btn mt-2">Sign In</button>
            </form>
            <p class="text-center mt-2">
                Don't have an account? <a href="#" onclick="navigate('signup')" style="color: var(--primary)">Sign up</a>
            </p>
            <div class="text-center mt-2" style="display:flex; justify-content:center; gap:0.5rem">
                <button onclick="document.getElementById('login-email').value='student1@college.edu'; document.getElementById('login-password').value='password123';" class="btn-outline" style="font-size: 0.8rem">Demo Student</button>
            </div>
        </div>
    </div>
    `;
}

export function renderSignup() {
    return `
    <div class="container" style="display: flex; justify-content: center; align-items: center; min-height: 80vh;">
        <div class="card" style="width: 100%; max-width: 450px;">
            <div class="text-center mb-2">
                <h2 style="color: var(--primary)">Create Account</h2>
                <p>Join CampusConnect</p>
            </div>
            <form onsubmit="handleSignup(event)">
                <div class="form-group">
                    <label>Full Name</label>
                    <input type="text" id="signup-name" required>
                </div>
                <div class="form-group">
                    <label>Email</label>
                    <input type="email" id="signup-email" required>
                </div>
                <div style="display: flex; gap: 1rem;">
                    <div class="form-group" style="flex: 1;">
                        <label>Branch</label>
                        <input type="text" id="signup-branch" placeholder="e.g. CS" required>
                    </div>
                    <div class="form-group" style="flex: 1;">
                        <label>Year</label>
                        <select id="signup-year" required>
                            <option value="1st Year">1st Year</option>
                            <option value="2nd Year">2nd Year</option>
                            <option value="3rd Year">3rd Year</option>
                            <option value="4th Year">4th Year</option>
                        </select>
                    </div>
                </div>
                <div class="form-group">
                    <label>Password</label>
                    <input type="password" id="signup-password" required minlength="6">
                </div>
                <button type="submit" class="btn mt-2">Sign Up</button>
            </form>
            <p class="text-center mt-2">
                Already have an account? <a href="#" onclick="navigate('login')" style="color: var(--primary)">Login</a>
            </p>
        </div>
    </div>
    `;
}

export async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;
    try {
        const data = await apiCall('/login', 'POST', { email, password });
        localStorage.setItem('user', JSON.stringify(data.user));
        state.currentUser = data.user;
        showToast('Login successful!');
        initApp();
    } catch (e) { console.error(e); }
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
        showToast('Account created! Please login.');
        navigate('login');
    } catch (e) { console.error(e); }
}

