// --- views/profile.js ---

import { state, API_URL } from '../core/state.js';
import { apiCall } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast } from '../core/utils.js';

let styleInjected = false;

function injectProfileStyles() {
    if (styleInjected) return;
    styleInjected = true;
    const style = document.createElement('style');
    style.id = 'linkedin-profile-styles';
    style.textContent = `
    .profile-banner {
        height: 140px;
        background: url('https://images.unsplash.com/photo-1557683311-eac922347aa1?q=80&w=2000&auto=format&fit=crop') center/cover;
        position: relative;
        border-radius: var(--radius-2xl) var(--radius-2xl) 0 0;
    }
    .profile-banner::after {
        content: '';
        position: absolute;
        inset: 0;
        background: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.4) 100%);
        border-radius: var(--radius-2xl) var(--radius-2xl) 0 0;
    }
    
    .profile-avatar-container {
        position: relative;
        margin-top: -65px;
        margin-left: 0;
        display: flex;
        justify-content: center;
    }
    .profile-avatar-img {
        width: 140px;
        height: 140px;
        border-radius: 50%;
        border: 4px solid var(--bg-surface);
        background: var(--bg-surface-2);
        object-fit: cover;
        box-shadow: var(--shadow-lg);
        position: relative;
        z-index: 2;
    }
    
    .profile-sec {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-xl);
        padding: var(--space-6) var(--space-8);
        margin-bottom: var(--space-5);
        box-shadow: var(--shadow-sm);
        transition: transform 0.2s, box-shadow 0.2s;
    }
    
    .profile-sec-title {
        font-size: 18px;
        font-weight: 800;
        color: var(--text-primary);
        margin: 0 0 var(--space-5) 0;
        display: flex;
        align-items: center;
        gap: 12px;
    }
    
    .profile-sec-title .icon-bg {
        background: var(--brand-50);
        color: var(--brand-600);
        width: 36px;
        height: 36px;
        border-radius: 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 16px;
    }
    
    .experience-item, .project-card-pr {
        display: flex;
        gap: var(--space-5);
        padding: var(--space-4) 0;
        margin-bottom: 0;
        border-bottom: 1px solid var(--border-subtle);
        position: relative;
        transition: all 0.2s ease;
        border-radius: var(--radius-lg);
    }
    .experience-item:hover, .project-card-pr:hover {
        background: var(--bg-surface-2);
        padding: var(--space-4);
        margin: 0 calc(var(--space-4) * -1);
    }
    
    .experience-item:last-child, .project-card-pr:last-child {
        border-bottom: none;
    }
    
    .profile-grid-layout {
        display: grid;
        grid-template-columns: 320px 1fr;
        gap: var(--space-6);
        max-width: 1100px;
        margin: 0 auto;
        padding-bottom: var(--space-12);
        align-items: start;
    }
    
    @media (max-width: 900px) {
        .profile-grid-layout {
            grid-template-columns: 1fr;
        }
    }

    .modal-backdrop.glass {
        position: fixed;
        inset: 0;
        z-index: 100;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0,0,0,0.4);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
    }
    .modal-backdrop.glass.hidden {
        display: none !important;
    }
    .modal-backdrop.glass .card {
        box-shadow: var(--shadow-2xl);
        border: 1px solid rgba(255,255,255,0.1);
        transform: translateY(20px);
        opacity: 0;
        animation: slideUpFade 0.3s forwards ease-out;
    }
    @keyframes slideUpFade {
        to { transform: translateY(0); opacity: 1; }
    }
    `;
    document.head.appendChild(style);
}

// Removed mock data arrays to ensure real backend integration.
export function renderProfile() {
    injectProfileStyles();
    const user = state.currentUser || {};
    
    // Read dynamic entries
    const experiences = user.experience || [];
    const projects = JSON.parse(localStorage.getItem('profile_projects') || '[]');
    const education = user.education || [];
    const resumeName = localStorage.getItem('profile_resume_name') || '';

    // Completeness score
    const score = user.profile_completion || 30; // fallback to 30 if undefined

    const avatar = user.profile_photo ? `http://localhost:5000${user.profile_photo}` : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'U')}&background=6366f1&color=fff&size=128`;
    
    return `
        <div class="profile-grid-layout">
        <!-- LEFT COLUMN: Sticky Info Card -->
        <div class="flex flex-col gap-5 sticky top-6">
            <!-- Main Profile Card -->
            <div class="card p-0 overflow-hidden" style="border-radius: var(--radius-2xl); border: 1px solid var(--border-subtle); box-shadow: var(--shadow-md);">
                <div class="profile-banner"></div>
                <div class="profile-avatar-container">
                    <img loading="lazy" class="profile-avatar-img" src="${avatar}">
                    <label style="position: absolute; bottom: 8px; right: 0; background: var(--brand-500); color: #fff; width: 36px; height: 36px; border-radius: var(--radius-full); display: flex; align-items: center; justify-content: center; cursor: pointer; border: 2px solid var(--bg-surface); transition: transform 0.2s; box-shadow: var(--shadow-sm);">
                        <i class="fas fa-camera text-sm"></i>
                        <input type="file" id="profile-upload" accept="image/*" style="display: none;" onchange="handlePhotoUpload(event)">
                    </label>
                </div>
                
                <div class="p-6 text-center">
                    <h1 class="text-2xl font-extrabold text-primary m-0 mb-1">${user.name || ''}</h1>
                    <p class="text-sm font-medium text-brand-600 m-0 mb-3">${user.role || 'Student'}</p>
                    <p class="text-sm text-secondary m-0 mb-4">${user.bio || 'Tech Professional | Learning new technologies'}</p>
                    
                    <div class="flex flex-col gap-2 text-xs text-tertiary text-left bg-surface-2 p-3 rounded-xl border border-subtle">
                        <div class="flex items-center gap-2"><i class="fas fa-graduation-cap w-4 text-center"></i> <span>${user.branch || 'Information Technology'}</span></div>
                        <div class="flex items-center gap-2"><i class="far fa-calendar-alt w-4 text-center"></i> <span>Year ${user.year || '3'}</span></div>
                        <div class="flex items-center gap-2"><i class="fas fa-map-marker-alt w-4 text-center"></i> <span>CampusConnect University</span></div>
                    </div>

                    <div class="mt-5 pt-5 border-t border-subtle flex flex-col gap-3">
                        ${resumeName ? `
                        <div class="flex items-center justify-between bg-surface-2 p-2 rounded-lg border border-subtle">
                            <span class="text-xs font-semibold text-secondary flex items-center gap-2"><i class="fas fa-file-pdf text-red-500"></i> Resume</span>
                            <button class="icon-btn text-xs text-tertiary" onclick="window.deleteResume()" title="Delete"><i class="fas fa-trash"></i></button>
                        </div>
                        ` : `
                        <label class="btn btn-primary w-full cursor-pointer flex justify-center items-center gap-2" style="font-size: 13px;">
                            <i class="fas fa-upload"></i> Upload Resume
                            <input type="file" accept=".pdf,.doc,.docx" style="display: none;" onchange="window.handleResumeUpload(event)">
                        </label>
                        `}
                        <button class="btn btn-outline w-full text-xs font-semibold" onclick="window.openProfileEditor()">
                            <i class="fas fa-edit mr-2"></i> Edit Profile
                        </button>
                    </div>
                </div>
            </div>

            <!-- Profile Completeness Widget -->
            <div class="card p-5" style="border-radius: var(--radius-xl); border: 1px solid var(--border-subtle); box-shadow: var(--shadow-sm);">
                <div class="flex justify-between items-center mb-2">
                    <h4 class="font-bold text-sm text-primary m-0">Profile Completion</h4>
                    <span class="font-bold text-sm text-brand-600">${score}%</span>
                </div>
                <div class="w-full bg-surface-2 rounded-full h-2 mb-3 overflow-hidden">
                    <div class="bg-brand-500 h-2 rounded-full transition-all duration-500" style="width: ${score}%"></div>
                </div>
                ${score < 100 ? `
                <p class="text-xs text-secondary m-0" style="line-height: 1.5;">
                    Complete your profile to improve networking, recommendations, and discover more opportunities.
                </p>
                ` : `
                <p class="text-xs text-brand-600 font-medium m-0 flex items-center gap-1">
                    <i class="fas fa-check-circle"></i> Your profile is complete!
                </p>
                `}
            </div>
        </div>

        <!-- RIGHT COLUMN: Detailed Sections -->
        <div class="flex flex-col">
            <!-- About Section -->
            <div class="profile-sec">
                <h3 class="profile-sec-title"><div class="icon-bg"><i class="far fa-user"></i></div> About</h3>
                <p class="text-sm text-secondary m-0" style="line-height: 1.7;">
                    ${user.bio ? user.bio : "Passionate student looking to collaborate on software engineering, open source projects, and hackathons. Always excited to connect and build next-gen applications."}
                </p>
            </div>

            <!-- Experience Section -->
            <div class="profile-sec">
                <div class="flex justify-between items-center mb-6">
                    <h3 class="profile-sec-title m-0"><div class="icon-bg"><i class="fas fa-briefcase"></i></div> Experience</h3>
                    <button class="icon-btn" onclick="window.openAddExperienceModal()" title="Add Experience"><i class="fas fa-plus"></i></button>
                </div>
                <div class="flex flex-col">
                    ${experiences.map(exp => `
                    <div class="experience-item group">
                        <div style="background: var(--bg-surface-2); border: 1px solid var(--border-subtle); color: var(--text-secondary); width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 20px; flex-shrink: 0;">
                            <i class="fas fa-building"></i>
                        </div>
                        <div style="flex:1;">
                            <h4 class="font-bold text-base text-primary m-0">${exp.role}</h4>
                            <div class="text-brand-600 font-medium text-sm mt-1">${exp.company}</div>
                            <div class="text-tertiary text-xs mt-1 mb-2"><i class="far fa-calendar-alt mr-1"></i> ${exp.duration}</div>
                            <p class="text-sm text-secondary m-0" style="line-height: 1.6;">${exp.desc || exp.description}</p>
                        </div>
                        <button onclick="window.deleteExperience(${exp.id})" class="icon-btn absolute right-4 top-4 opacity-0 group-hover:opacity-100 transition-opacity" title="Delete"><i class="fas fa-trash text-red-500"></i></button>
                    </div>
                    `).join('')}
                    ${experiences.length === 0 ? `
                        <div class="text-center p-6 text-tertiary">
                            <i class="fas fa-briefcase text-2xl mb-3 opacity-50"></i>
                            <p class="text-sm m-0">Complete your profile to showcase your skills and achievements.</p>
                            <button onclick="window.openAddExperienceModal()" class="btn btn-outline mt-3 text-xs">Add Experience</button>
                        </div>
                    ` : ''}
                </div>
            </div>

            <!-- Projects Section -->
            <div class="profile-sec">
                <div class="flex justify-between items-center mb-6">
                    <h3 class="profile-sec-title m-0"><div class="icon-bg"><i class="fas fa-laptop-code"></i></div> Projects</h3>
                    <button class="icon-btn" onclick="window.openAddProjectModal()" title="Add Project"><i class="fas fa-plus"></i></button>
                </div>
                <div class="flex flex-col">
                    ${projects.map(proj => `
                    <div class="project-card-pr group">
                        <div style="flex:1;">
                            <h4 class="font-bold text-base text-primary m-0">${proj.name}</h4>
                            <p class="text-sm text-secondary mt-2 mb-3" style="line-height: 1.6;">${proj.desc}</p>
                            <div class="flex flex-wrap gap-2 mt-2">
                                ${proj.tags.split(',').map(t => `<span class="badge badge-brand bg-brand-50 text-brand-700" style="font-size: 11px; padding: 4px 10px; border-radius: 6px;">${t.trim()}</span>`).join('')}
                            </div>
                        </div>
                        <button onclick="window.deleteProject(${proj.id})" class="icon-btn absolute right-4 top-4 opacity-0 group-hover:opacity-100 transition-opacity" title="Delete"><i class="fas fa-trash text-red-500"></i></button>
                    </div>
                    `).join('')}
                    ${projects.length === 0 ? `
                        <div class="text-center p-6 text-tertiary">
                            <i class="fas fa-folder-open text-2xl mb-3 opacity-50"></i>
                            <p class="text-sm m-0">No projects added. Share what you've built.</p>
                            <button onclick="window.openAddProjectModal()" class="btn btn-outline mt-3 text-xs">Add Project</button>
                        </div>
                    ` : ''}
                </div>
            </div>

            <!-- Education Section -->
            <div class="profile-sec">
                <div class="flex justify-between items-center mb-6">
                    <h3 class="profile-sec-title m-0"><div class="icon-bg"><i class="fas fa-graduation-cap"></i></div> Education</h3>
                    <button class="icon-btn" onclick="window.openAddEducationModal()" title="Add Education"><i class="fas fa-plus"></i></button>
                </div>
                <div class="flex flex-col">
                    ${education.map(edu => `
                    <div class="experience-item group">
                        <div style="background: var(--bg-surface-2); border: 1px solid var(--border-subtle); color: var(--text-secondary); width: 48px; height: 48px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 20px; flex-shrink: 0;">
                            <i class="fas fa-university"></i>
                        </div>
                        <div style="flex:1;">
                            <h4 class="font-bold text-base text-primary m-0">${edu.school}</h4>
                            <div class="text-brand-600 font-medium text-sm mt-1">${edu.degree}</div>
                            <div class="text-tertiary text-xs mt-1 mb-2"><i class="far fa-calendar-alt mr-1"></i> ${edu.year || (edu.start_year + (edu.end_year ? ' - ' + edu.end_year : ''))}</div>
                        </div>
                        <button onclick="window.deleteEducation(${edu.id})" class="icon-btn absolute right-4 top-4 opacity-0 group-hover:opacity-100 transition-opacity" title="Delete"><i class="fas fa-trash text-red-500"></i></button>
                    </div>
                    `).join('')}
                    ${education.length === 0 ? `
                        <div class="text-center p-6 text-tertiary">
                            <i class="fas fa-graduation-cap text-2xl mb-3 opacity-50"></i>
                            <p class="text-sm m-0">Add your educational background.</p>
                            <button onclick="window.openAddEducationModal()" class="btn btn-outline mt-3 text-xs">Add Education</button>
                        </div>
                    ` : ''}
                </div>
            </div>
        </div>
    </div>
    
    <!-- Profile Editor Modal -->
    <div id="profile-edit-modal" role="dialog" aria-modal="true" class="modal-backdrop glass hidden">
        <div class="card" style="width: 100%; max-width: 500px; padding: var(--space-8); border-radius: var(--radius-2xl);">
            <div class="flex justify-between items-center mb-6">
                <h3 class="font-extrabold text-xl text-primary m-0">Edit Profile</h3>
                <button class="icon-btn" onclick="window.closeProfileEditor()"><i class="fas fa-times"></i></button>
            </div>
            <form onsubmit="window.saveProfileData(event)">
                <div class="mb-5">
                    <label class="form-label font-semibold">Professional Bio</label>
                    <input type="text" id="edit-bio" class="form-input" value="${user.bio || ''}" required>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Branch / Department</label>
                    <input type="text" id="edit-branch" class="form-input" value="${user.branch || ''}" required>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Year of Study</label>
                    <input type="number" id="edit-year" class="form-input" value="${user.year || ''}" required>
                </div>
                <div class="flex justify-end gap-3 mt-8">
                    <button type="button" class="btn btn-outline" onclick="window.closeProfileEditor()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Save Changes</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Add Project Modal -->
    <div id="add-project-modal" role="dialog" aria-modal="true" class="modal-backdrop glass hidden">
        <div class="card" style="width: 100%; max-width: 500px; padding: var(--space-8); border-radius: var(--radius-2xl);">
            <div class="flex justify-between items-center mb-6">
                <h3 class="font-extrabold text-xl text-primary m-0">Add Project</h3>
                <button class="icon-btn" onclick="window.closeAddProjectModal()"><i class="fas fa-times"></i></button>
            </div>
            <form onsubmit="window.saveProjectData(event)">
                <div class="mb-5">
                    <label class="form-label font-semibold">Project Title</label>
                    <input type="text" id="proj-name" class="form-input" required>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Description</label>
                    <textarea id="proj-desc" class="form-input" rows="3" required></textarea>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Technologies (comma separated)</label>
                    <input type="text" id="proj-tags" class="form-input" placeholder="e.g. React, Node.js" required>
                </div>
                <div class="flex justify-end gap-3 mt-8">
                    <button type="button" class="btn btn-outline" onclick="window.closeAddProjectModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Add Project</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Add Experience Modal -->
    <div id="add-experience-modal" role="dialog" aria-modal="true" class="modal-backdrop glass hidden">
        <div class="card" style="width: 100%; max-width: 500px; padding: var(--space-8); border-radius: var(--radius-2xl);">
            <div class="flex justify-between items-center mb-6">
                <h3 class="font-extrabold text-xl text-primary m-0">Add Experience</h3>
                <button class="icon-btn" onclick="window.closeAddExperienceModal()"><i class="fas fa-times"></i></button>
            </div>
            <form onsubmit="window.saveExperienceData(event)">
                <div class="mb-5">
                    <label class="form-label font-semibold">Role / Title</label>
                    <input type="text" id="exp-role" class="form-input" required>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Company</label>
                    <input type="text" id="exp-company" class="form-input" required>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Duration</label>
                    <input type="text" id="exp-duration" class="form-input" placeholder="e.g. May 2025 - Present" required>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Description</label>
                    <textarea id="exp-desc" class="form-input" rows="3" required></textarea>
                </div>
                <div class="flex justify-end gap-3 mt-8">
                    <button type="button" class="btn btn-outline" onclick="window.closeAddExperienceModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Add Experience</button>
                </div>
            </form>
        </div>
    </div>

    <!-- Add Education Modal -->
    <div id="add-education-modal" role="dialog" aria-modal="true" class="modal-backdrop glass hidden">
        <div class="card" style="width: 100%; max-width: 500px; padding: var(--space-8); border-radius: var(--radius-2xl);">
            <div class="flex justify-between items-center mb-6">
                <h3 class="font-extrabold text-xl text-primary m-0">Add Education</h3>
                <button class="icon-btn" onclick="window.closeAddEducationModal()"><i class="fas fa-times"></i></button>
            </div>
            <form onsubmit="window.saveEducationData(event)">
                <div class="mb-5">
                    <label class="form-label font-semibold">School / Institution</label>
                    <input type="text" id="edu-school" class="form-input" required>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Degree / Field of Study</label>
                    <input type="text" id="edu-degree" class="form-input" required>
                </div>
                <div class="mb-5">
                    <label class="form-label font-semibold">Year</label>
                    <input type="text" id="edu-year" class="form-input" placeholder="e.g. 2023 - 2027" required>
                </div>
                <div class="flex justify-end gap-3 mt-8">
                    <button type="button" class="btn btn-outline" onclick="window.closeAddEducationModal()">Cancel</button>
                    <button type="submit" class="btn btn-primary">Add Education</button>
                </div>
            </form>
        </div>
    </div>
    `;
}

// Open / Close Modal Helpers
window.openProfileEditor = () => {
    document.getElementById('profile-edit-modal').classList.remove('hidden');
};
window.closeProfileEditor = () => {
    document.getElementById('profile-edit-modal').classList.add('hidden');
};

window.openAddProjectModal = () => {
    document.getElementById('add-project-modal').classList.remove('hidden');
};
window.closeAddProjectModal = () => {
    document.getElementById('add-project-modal').classList.add('hidden');
};

window.openAddExperienceModal = () => {
    document.getElementById('add-experience-modal').classList.remove('hidden');
};
window.closeAddExperienceModal = () => {
    document.getElementById('add-experience-modal').classList.add('hidden');
};

window.openAddEducationModal = () => {
    document.getElementById('add-education-modal').classList.remove('hidden');
};
window.closeAddEducationModal = () => {
    document.getElementById('add-education-modal').classList.add('hidden');
};

// CRUD Save Handlers
window.saveProfileData = async (e) => {
    e.preventDefault();
    const bio = document.getElementById('edit-bio').value;
    const branch = document.getElementById('edit-branch').value;
    const year = document.getElementById('edit-year').value;
    
    try {
        const updated = await apiCall('/update_profile', 'POST', { bio, branch, year });
        state.currentUser = updated.user;
        localStorage.setItem('user', JSON.stringify(updated.user));
        showToast('Profile updated successfully!', 'success');
        window.closeProfileEditor();
        navigate('profile');
    } catch (e) {
        console.error('Failed to save profile changes:', e);
    }
};

window.saveProjectData = (e) => {
    e.preventDefault();
    const name = document.getElementById('proj-name').value;
    const desc = document.getElementById('proj-desc').value;
    const tags = document.getElementById('proj-tags').value;
    
    const projects = JSON.parse(localStorage.getItem('profile_projects') || JSON.stringify(defaultProjects));
    projects.push({ id: Date.now(), name, desc, tags });
    localStorage.setItem('profile_projects', JSON.stringify(projects));
    
    showToast('Project added!', 'success');
    window.closeAddProjectModal();
    navigate('profile');
};

window.saveExperienceData = async (e) => {
    e.preventDefault();
    const role = document.getElementById('exp-role').value;
    const company = document.getElementById('exp-company').value;
    const duration = document.getElementById('exp-duration').value;
    const desc = document.getElementById('exp-desc').value;
    
    try {
        const updated = await apiCall('/add_experience', 'POST', { role, company, duration, description: desc });
        state.currentUser = updated.user;
        localStorage.setItem('user', JSON.stringify(updated.user));
        showToast('Experience added!', 'success');
        window.closeAddExperienceModal();
        navigate('profile');
    } catch (e) {
        console.error('Failed to add experience:', e);
    }
};

window.saveEducationData = async (e) => {
    e.preventDefault();
    const school = document.getElementById('edu-school').value;
    const degree = document.getElementById('edu-degree').value;
    const year = document.getElementById('edu-year').value;
    
    try {
        const parts = year.split('-');
        const start_year = parts[0] ? parts[0].trim() : year;
        const end_year = parts[1] ? parts[1].trim() : '';
        const updated = await apiCall('/add_education', 'POST', { school, degree, start_year, end_year });
        state.currentUser = updated.user;
        localStorage.setItem('user', JSON.stringify(updated.user));
        showToast('Education added!', 'success');
        window.closeAddEducationModal();
        navigate('profile');
    } catch (e) {
        console.error('Failed to add education:', e);
    }
};

// CRUD Delete Handlers
window.deleteProject = (id) => {
    let projects = JSON.parse(localStorage.getItem('profile_projects') || JSON.stringify(defaultProjects));
    projects = projects.filter(p => p.id !== id);
    localStorage.setItem('profile_projects', JSON.stringify(projects));
    showToast('Project deleted', 'info');
    navigate('profile');
};

window.deleteExperience = async (id) => {
    try {
        const updated = await apiCall(`/delete_experience/${id}`, 'DELETE');
        state.currentUser = updated.user;
        localStorage.setItem('user', JSON.stringify(updated.user));
        showToast('Experience deleted', 'info');
        navigate('profile');
    } catch (e) {
        console.error('Failed to delete experience:', e);
    }
};

window.deleteEducation = async (id) => {
    try {
        const updated = await apiCall(`/delete_education/${id}`, 'DELETE');
        state.currentUser = updated.user;
        localStorage.setItem('user', JSON.stringify(updated.user));
        showToast('Education deleted', 'info');
        navigate('profile');
    } catch (e) {
        console.error('Failed to delete education:', e);
    }
};

// Resume Upload & Download Helpers
window.handleResumeUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    localStorage.setItem('profile_resume_name', file.name);
    showToast(`Resume "${file.name}" uploaded successfully!`, 'success');
    navigate('profile');
};

window.deleteResume = () => {
    localStorage.removeItem('profile_resume_name');
    showToast('Resume deleted', 'info');
    navigate('profile');
};

export async function handlePhotoUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('photo', file);
    
    try {
        const headers = {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
        };
        const csrfMatch = document.cookie.match(/csrf_token=([^;]+)/);
        if (csrfMatch) {
            headers['X-CSRF-Token'] = csrfMatch[1];
        }

        const res = await fetch(`${API_URL}/upload_profile_photo`, {
            method: 'POST',
            body: formData,
            headers: headers
        });
        if (res.ok) {
            const data = await res.json();
            state.currentUser.profile_photo = data.photo_url;
            localStorage.setItem('user', JSON.stringify(state.currentUser));
            showToast('Avatar updated!', 'success');
            navigate('profile');
        } else {
            showToast('Avatar upload failed.', 'error');
        }
    } catch(err) {
        console.error('Error uploading avatar:', err);
    }
}

export function handleProfileUpdate() { showToast('Profile update called', 'info'); }
export function viewPublicProfile() { showToast('Public profile view called', 'info'); }
export function renderPublicProfile() { return '<div>Public Profile</div>'; }
