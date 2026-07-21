// --- views/profile.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export function renderProfile() {
    // Calculate completeness
    let score = 0;
    const user = state.currentUser;
    if (user.skills && user.skills.length > 0) score += 25;
    if (user.interests && user.interests.length > 0) score += 25;
    if (user.bio) score += 25;
    if (user.profile_photo) score += 25;

    return `
    <div class="container" style="max-width: 1000px;">
        
        <!-- Profile Completeness Bar -->
        <div class="card mb-2" style="padding: 1.5rem;">
            <div style="display: flex; justify-content: space-between; font-size: 0.95rem; font-weight: 600; margin-bottom: 0.5rem;">
                <span>Profile Completeness</span>
                <span style="color: ${score === 100 ? '#10b981' : 'var(--primary)'}">${score}%</span>
            </div>
            <div style="width: 100%; height: 10px; background: rgba(124, 58, 237, 0.2); border-radius: 5px; overflow: hidden;">
                <div style="height: 100%; width: ${score}%; background: ${score === 100 ? '#10b981' : 'var(--primary)'}; transition: width 0.5s ease;"></div>
            </div>
            ${score < 100 ? `<p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 0.5rem; margin-bottom: 0;">Add a photo, bio, skills, and interests to reach 100%.</p>` : ''}
        </div>

        
        <!-- Top Banner & Avatar Section -->
        <div class="card mb-2" style="padding: 0; overflow: hidden; border: 1px solid var(--border);">
            <!-- Banner Image -->
            <div style="height: 150px; background: linear-gradient(135deg, var(--primary) 0%, var(--primary-hover) 100%); position: relative;">
                <!-- Decorative circles -->
                <div style="position: absolute; width: 100px; height: 100px; border-radius: 50%; background: rgba(255,255,255,0.1); top: -20px; left: -20px;"></div>
                <div style="position: absolute; width: 200px; height: 200px; border-radius: 50%; background: rgba(255,255,255,0.1); bottom: -100px; right: 10%;"></div>
            </div>
            
            <!-- Profile Info Bar -->
            <div style="padding: 1.5rem; position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; margin-top: -60px;">
                <!-- Avatar -->
                <div style="position: relative; margin-bottom: 1rem;">
                    <img id="profile-avatar-img" src="${state.currentUser.profile_photo ? 'http://127.0.0.1:5000' + state.currentUser.profile_photo : 'https://via.placeholder.com/100'}" style="width: 100px; height: 100px; border-radius: 50%; border: 4px solid var(--card-bg); background: var(--card-bg); object-fit: cover; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
                    <label style="position: absolute; bottom: 0; right: 0; background: var(--primary); color: white; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; border: 2px solid var(--card-bg); transition: transform 0.2s;">
                        <i class="fas fa-camera" style="font-size: 0.8rem;"></i>
                        <input type="file" id="upload-photo-input" accept="image/png, image/jpeg" style="display: none;" onchange="handlePhotoUpload(event)">
                    </label>
                </div>
                
                <h2 style="margin-bottom: 0.2rem; color: var(--text-main); font-size: 1.5rem;">${state.currentUser.name}</h2>
                <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 1rem;"><i class="fas fa-envelope mr-1"></i> ${state.currentUser.email}</p>
                
                <!-- Stats Row -->
                <div style="display: flex; gap: 2rem; justify-content: center; width: 100%; border-top: 1px solid var(--border); padding-top: 1rem; flex-wrap: wrap;">
                    <div style="text-align: center;">
                        <p style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase; font-weight: 600;">Status</p>
                        <p style="font-weight: 600; color: var(--secondary);">Active Student</p>
                    </div>
                    <div style="text-align: center; border-left: 1px solid var(--border); padding-left: 2rem;">
                        <p style="font-size: 0.8rem; color: var(--text-muted); text-transform: uppercase; font-weight: 600;">Trust Score</p>
                        <p style="font-weight: 600; color: ${state.currentUser.trust_score >= 80 ? 'var(--secondary)' : (state.currentUser.trust_score >= 40 ? 'var(--warning)' : 'var(--danger)')};">
                            ${state.currentUser.trust_score} / 100
                        </p>
                    </div>
                </div>
            </div>
        </div>

        <!-- Details Grid -->
        <div class="grid" style="grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); align-items: stretch; gap: 1.5rem;">
            
            <!-- Column 1: About Info -->
            <div class="card mb-2" style="border: 1px solid var(--border);">
                <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1.5rem;">
                    <i class="fas fa-address-card" style="color: var(--text-muted); font-size: 1.2rem;"></i>
                    <h3 style="margin: 0; font-size: 1.1rem; color: var(--text-main); text-transform: uppercase;">About</h3>
                </div>
                
                <div style="display: flex; flex-direction: column; gap: 1rem;">
                    <div>
                        <p style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.2rem;">Branch</p>
                        <p style="font-weight: 500; color: var(--text-main);">${state.currentUser.branch}</p>
                    </div>
                    <div>
                        <p style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.2rem;">Academic Year</p>
                        <p style="font-weight: 500; color: var(--text-main);">${state.currentUser.year}</p>
                    </div>
                </div>
            </div>

            <!-- Column 2: Skills & Interests Editor -->
            <div class="card mb-2" style="border: 1px solid var(--border);">
                <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1.5rem;">
                    <i class="fas fa-laptop-code" style="color: var(--text-muted); font-size: 1.2rem;"></i>
                    <h3 style="margin: 0; font-size: 1.1rem; color: var(--text-main); text-transform: uppercase;">Update Profile Vectors</h3>
                </div>
                
                <p class="mb-1" style="font-size: 0.85rem; color: var(--text-muted);">Add a comma-separated list of skills and interests to improve your ML matches.</p>
                <form onsubmit="handleProfileUpdate(event)">
                    <div class="form-group">
                        <label>Skills <span style="font-size:0.75rem; font-weight:normal;">(e.g. React, Python)</span></label>
                        <input type="text" id="update-skills" value="${state.currentUser.skills.join(', ')}">
                    </div>
                    <div class="form-group">
                        <label>Interests <span style="font-size:0.75rem; font-weight:normal;">(e.g. ML, Web Dev)</span></label>
                        <input type="text" id="update-interests" value="${state.currentUser.interests.join(', ')}">
                    </div>
                    <button type="submit" class="btn mt-1" style="width: 100%;">Save Changes</button>
                </form>
            </div>

            <!-- Column 3: Performance/Activity History (Mocking the UI layout) -->
            <div class="card mb-2" style="border: 1px solid var(--border);">
                <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1.5rem;">
                    <i class="fas fa-chart-line" style="color: var(--text-muted); font-size: 1.2rem;"></i>
                    <h3 style="margin: 0; font-size: 1.1rem; color: var(--text-main); text-transform: uppercase;">Performance History</h3>
                </div>

                <!-- Timeline Item 1 -->
                <div style="position: relative; padding-left: 1.5rem; margin-bottom: 1.5rem; border-left: 2px solid var(--primary);">
                    <div style="position: absolute; left: -4px; top: 4px; width: 10px; height: 10px; border-radius: 50%; background: var(--primary);"></div>
                    <p style="font-weight: 600; font-size: 0.9rem; margin-bottom: 0.2rem;">Joined CampusConnect</p>
                    <p style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.5rem;">Semester Start</p>
                    <ul style="font-size: 0.85rem; color: var(--text-muted); padding-left: 1rem; margin: 0;">
                        <li>Created initial profile vectors</li>
                        <li>Engaged with dynamic project matching</li>
                    </ul>
                </div>

                <!-- Timeline Item 2 -->
                <div style="position: relative; padding-left: 1.5rem; border-left: 2px solid var(--primary);">
                    <div style="position: absolute; left: -4px; top: 4px; width: 10px; height: 10px; border-radius: 50%; background: var(--primary);"></div>
                    <p style="font-weight: 600; font-size: 0.9rem; margin-bottom: 0.2rem;">Trust Score Established</p>
                    <p style="font-size: 0.8rem; color: var(--text-muted); margin-bottom: 0.5rem;">Current Standing</p>
                    <ul style="font-size: 0.85rem; color: var(--text-muted); padding-left: 1rem; margin: 0;">
                        <li>Maintained ${state.currentUser.trust_score}% rating</li>
                        <li>Consistent attendance metrics recorded</li>
                    </ul>
                </div>

            </div>

        </div>
    </div>
    `;
}

export async function handleProfileUpdate(e) {
    e.preventDefault();
    const skills = document.getElementById('update-skills').value.split(',').map(s => s.trim()).filter(s => s);
    const interests = document.getElementById('update-interests').value.split(',').map(s => s.trim()).filter(s => s);

    try {
        const data = await apiCall('/add_skills', 'POST', { skills, interests });
        state.currentUser = data.user;
        localStorage.setItem('user', JSON.stringify(state.currentUser));
        showToast('Profile updated successfully!');
        initSocket(); fetchNotifications(); navigate('dashboard');
    } catch (e) { console.error(e); }
}

export async function handlePhotoUpload(e) {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('profile_photo', file);

    try {
        const headers = {};
        const csrfToken = getCookie('csrf_token');
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        
        const response = await fetch(API_URL + '/upload_profile_photo', {
            method: 'POST',
            headers: headers,
            credentials: 'include',
            body: formData
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Failed to upload photo');

        state.currentUser.profile_photo = data.profile_photo_url;
        localStorage.setItem('user', JSON.stringify(state.currentUser));
        document.getElementById('profile-avatar-img').src = 'http://127.0.0.1:5000' + data.profile_photo_url;
        document.getElementById('nav-avatar').src = 'http://127.0.0.1:5000' + data.profile_photo_url;
        showToast('Profile photo updated!', 'success');
    } catch (err) {
        showToast(err.message, 'error');
    }
}

export async function viewPublicProfile(userId) {
    try {
        const data = await apiCall(`/user/${userId}`);
        const app = document.getElementById('app');
        app.innerHTML = renderPublicProfile(data);
    } catch (e) { console.error(e); }
}

export function renderPublicProfile(u) {
    return `
    <div class="container" style="max-width: 800px; margin: 0 auto;">
        <button class="btn-outline mb-2" onclick="navigate('dashboard')"><i class="fas fa-arrow-left"></i> Back</button>
        <div class="card mb-2" style="position: relative; padding-top: 4rem;">
            <!-- Dummy banner -->
            <div style="position: absolute; top:0; left:0; right:0; height: 80px; background: linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%); border-radius: 16px 16px 0 0;"></div>
            
            <div style="position: relative; display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 2rem;">
                <img src="${u.profile_photo ? 'http://127.0.0.1:5000' + u.profile_photo : 'https://via.placeholder.com/100'}" style="width: 100px; height: 100px; border-radius: 50%; border: 4px solid var(--card-bg); background: var(--card-bg); object-fit: cover;">
                <div style="display: flex; gap: 0.5rem;">
                    <button class="btn" style="padding: 0.5rem 1.5rem;" onclick="selectChatUser(${u.id}, '${u.name.replace(/'/g, "\\'")}', '${u.profile_photo || ''}'); navigate('chat');"><i class="fas fa-paper-plane"></i> Message</button>
                </div>
            </div>
            
            <h1 style="color: var(--text-main); margin-bottom: 0.2rem;">${u.name}</h1>
            <p style="color: var(--text-muted); font-size: 1rem; margin-bottom: 0.5rem;">${u.branch} • ${u.year}</p>
            <p style="color: var(--text-main); margin-bottom: 1.5rem;">${u.bio || 'This user likes to keep things mysterious.'}</p>
            
            <div style="display: flex; gap: 2rem; border-top: 1px solid var(--border); padding-top: 1.5rem;">
                <div>
                    <strong style="font-size: 1.4rem; color: var(--text-main);">${u.trust_score}</strong>
                    <p style="font-size: 0.8rem; color: var(--text-muted); margin: 0;">Trust Score</p>
                </div>
                <div>
                    <strong style="font-size: 1.4rem; color: var(--text-main);">${u.events_created}</strong>
                    <p style="font-size: 0.8rem; color: var(--text-muted); margin: 0;">Events Created</p>
                </div>
                <div>
                    <strong style="font-size: 1.4rem; color: var(--text-main);">${u.posts_count}</strong>
                    <p style="font-size: 0.8rem; color: var(--text-muted); margin: 0;">Posts</p>
                </div>
            </div>
        </div>

        <div style="display: flex; gap: 1.5rem; flex-wrap: wrap;">
            <div class="card" style="flex: 1; min-width: 300px;">
                <h3 class="mb-1">Skills</h3>
                <div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">
                    ${u.skills && u.skills.length > 0 ? u.skills.map(s => `<span class="badge" style="background: rgba(124, 58, 237, 0.1); color: var(--primary);">${s}</span>`).join('') : '<span class="text-muted">No skills listed.</span>'}
                </div>
            </div>
            <div class="card" style="flex: 1; min-width: 300px;">
                <h3 class="mb-1">Interests</h3>
                <div style="display: flex; flex-wrap: wrap; gap: 0.5rem;">
                    ${u.interests && u.interests.length > 0 ? u.interests.map(i => `<span class="badge" style="background: rgba(37, 99, 235, 0.1); color: var(--secondary);">${i}</span>`).join('') : '<span class="text-muted">No interests listed.</span>'}
                </div>
            </div>
        </div>
    </div>
    `;
}

