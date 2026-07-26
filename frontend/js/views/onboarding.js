// ─── views/onboarding.js ──────────────────────────────────────────────────────
// Professional first-time onboarding wizard shown only to new users.

import { state } from '../core/state.js';
import { apiCall } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast } from '../core/utils.js';

// ── State ─────────────────────────────────────────────────────────────────────
let currentStep = 1;
const TOTAL_STEPS = 6;
let selectedSkills = [];
let selectedInterests = [];
let photoFile = null;

const SKILLS_LIST = [
    'Python', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'Java', 'C++', 'C#',
    'Go', 'Rust', 'Swift', 'Kotlin', 'Flutter', 'Android', 'iOS', 'SQL', 'MongoDB',
    'PostgreSQL', 'Docker', 'Kubernetes', 'AWS', 'Firebase', 'Machine Learning',
    'Deep Learning', 'Data Science', 'Computer Vision', 'NLP', 'Blockchain',
    'Cybersecurity', 'DevOps', 'UI/UX Design', 'Figma', 'Photoshop', 'Unity',
    'Unreal Engine', 'Linux', 'Git', 'REST APIs', 'GraphQL', 'WebSockets'
];

const INTERESTS_LIST = [
    'Web Development', 'Mobile Apps', 'Artificial Intelligence', 'Data Science',
    'Cloud Computing', 'Cybersecurity', 'Game Development', 'Blockchain & Web3',
    'Open Source', 'Competitive Programming', 'Robotics', 'IoT', 'AR/VR',
    'Product Management', 'Entrepreneurship', 'UI/UX Design', 'Research',
    'Machine Learning', 'Embedded Systems', 'Networking', 'Quantum Computing',
    'Digital Marketing', 'Content Creation', 'Tech Writing', 'Hackathons'
];

// ── Styles ────────────────────────────────────────────────────────────────────
function injectOnboardingStyles() {
    if (document.getElementById('onboarding-styles')) return;
    const style = document.createElement('style');
    style.id = 'onboarding-styles';
    style.textContent = `
        .onboarding-overlay {
            position: fixed; inset: 0; z-index: 9999;
            background: linear-gradient(135deg, #0f0a2e 0%, #1a0f4a 50%, #0d1f3c 100%);
            display: flex; align-items: center; justify-content: center;
            font-family: 'Inter', 'Outfit', system-ui, sans-serif;
            overflow-y: auto; padding: 20px;
        }
        .onboarding-card {
            background: rgba(255,255,255,0.04);
            border: 1px solid rgba(255,255,255,0.08);
            border-radius: 24px;
            width: 100%; max-width: 600px;
            backdrop-filter: blur(20px);
            box-shadow: 0 40px 80px rgba(0,0,0,0.5), 0 0 0 1px rgba(99,102,241,0.1);
            overflow: hidden;
            animation: onboardSlideIn 0.4s cubic-bezier(0.34,1.56,0.64,1);
        }
        @keyframes onboardSlideIn {
            from { opacity: 0; transform: translateY(30px) scale(0.97); }
            to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .onboarding-progress-bar { height: 3px; background: rgba(255,255,255,0.08); position: relative; }
        .onboarding-progress-fill {
            height: 100%;
            background: linear-gradient(90deg, #6366f1, #8b5cf6, #a855f7);
            border-radius: 0 2px 2px 0;
            transition: width 0.5s cubic-bezier(0.34,1.56,0.64,1);
            box-shadow: 0 0 12px rgba(139,92,246,0.6);
        }
        .onboarding-header { padding: 32px 36px 0; }
        .onboarding-step-badge {
            display: inline-flex; align-items: center; gap: 6px;
            background: rgba(99,102,241,0.15); border: 1px solid rgba(99,102,241,0.3);
            color: #a5b4fc; font-size: 11px; font-weight: 700; text-transform: uppercase;
            letter-spacing: 0.08em; padding: 4px 12px; border-radius: 20px; margin-bottom: 16px;
        }
        .onboarding-title { font-size: 26px; font-weight: 800; color: #fff; line-height: 1.2; margin: 0 0 8px; }
        .onboarding-subtitle { font-size: 14px; color: rgba(255,255,255,0.5); margin: 0 0 28px; line-height: 1.6; }
        .onboarding-body { padding: 0 36px; }
        .onboarding-footer { padding: 24px 36px 32px; display: flex; align-items: center; gap: 12px; }
        .ob-input {
            width: 100%; padding: 12px 16px; border-radius: 12px;
            border: 1.5px solid rgba(255,255,255,0.1);
            background: rgba(255,255,255,0.06); color: #fff; font-size: 14px;
            font-family: inherit; outline: none; box-sizing: border-box;
            transition: border-color 0.2s, box-shadow 0.2s;
        }
        .ob-input::placeholder { color: rgba(255,255,255,0.3); }
        .ob-input:focus { border-color: rgba(99,102,241,0.6); box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .ob-label { display: block; font-size: 12px; font-weight: 700; color: rgba(255,255,255,0.5); text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
        .ob-field { margin-bottom: 18px; }
        .ob-row { display: flex; gap: 16px; }
        .ob-row .ob-field { flex: 1; }
        .ob-btn-primary {
            flex: 1; padding: 14px; border-radius: 12px; border: none;
            background: linear-gradient(135deg, #6366f1, #8b5cf6);
            color: #fff; font-size: 15px; font-weight: 700; cursor: pointer;
            transition: all 0.2s; box-shadow: 0 4px 20px rgba(99,102,241,0.4);
        }
        .ob-btn-primary:hover { transform: translateY(-1px); box-shadow: 0 6px 24px rgba(99,102,241,0.5); }
        .ob-btn-secondary {
            padding: 14px 20px; border-radius: 12px;
            border: 1.5px solid rgba(255,255,255,0.1);
            background: transparent; color: rgba(255,255,255,0.5);
            font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s;
        }
        .ob-btn-secondary:hover { border-color: rgba(255,255,255,0.2); color: #fff; }
        .ob-btn-back {
            width: 42px; height: 42px; border-radius: 10px;
            border: 1.5px solid rgba(255,255,255,0.1); background: transparent;
            color: rgba(255,255,255,0.5); cursor: pointer; font-size: 16px;
            display: flex; align-items: center; justify-content: center; transition: all 0.2s; flex-shrink: 0;
        }
        .ob-btn-back:hover { border-color: rgba(255,255,255,0.2); color: #fff; }
        .pill-grid { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 4px; max-height: 160px; overflow-y: auto; padding: 4px 2px; }
        .pill-grid::-webkit-scrollbar { width: 4px; }
        .pill-grid::-webkit-scrollbar-thumb { background: rgba(99,102,241,0.3); border-radius: 4px; }
        .pill {
            padding: 7px 14px; border-radius: 20px; font-size: 13px; font-weight: 600;
            border: 1.5px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.04);
            color: rgba(255,255,255,0.6); cursor: pointer; transition: all 0.15s; user-select: none;
        }
        .pill:hover { border-color: rgba(99,102,241,0.4); color: rgba(255,255,255,0.9); }
        .pill.selected { background: rgba(99,102,241,0.2); border-color: rgba(99,102,241,0.6); color: #a5b4fc; box-shadow: 0 0 0 1px rgba(99,102,241,0.3); }
        .ob-photo-zone {
            width: 90px; height: 90px; border-radius: 50%; border: 2px dashed rgba(99,102,241,0.4);
            background: rgba(99,102,241,0.08); cursor: pointer; overflow: hidden;
            display: flex; align-items: center; justify-content: center; transition: all 0.2s; flex-shrink: 0;
        }
        .ob-photo-zone:hover { border-color: rgba(99,102,241,0.7); background: rgba(99,102,241,0.15); }
        .ob-photo-zone img { width: 100%; height: 100%; object-fit: cover; }
        .ob-step-content { animation: obStepIn 0.35s cubic-bezier(0.34,1.56,0.64,1); }
        @keyframes obStepIn { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: translateX(0); } }
        .ob-step-content.going-back { animation: obStepInBack 0.35s cubic-bezier(0.34,1.56,0.64,1); }
        @keyframes obStepInBack { from { opacity: 0; transform: translateX(-24px); } to { opacity: 1; transform: translateX(0); } }
        .ob-welcome-icon {
            width: 72px; height: 72px; border-radius: 20px;
            background: linear-gradient(135deg, rgba(99,102,241,0.3), rgba(139,92,246,0.2));
            border: 1px solid rgba(99,102,241,0.3);
            display: flex; align-items: center; justify-content: center;
            font-size: 36px; margin-bottom: 20px;
        }
        .ob-feature-list { display: flex; flex-direction: column; gap: 12px; margin-bottom: 24px; }
        .ob-feature-item {
            display: flex; align-items: center; gap: 12px;
            background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.06);
            border-radius: 12px; padding: 12px 16px;
        }
        .ob-feature-icon {
            width: 36px; height: 36px; border-radius: 10px;
            background: linear-gradient(135deg, rgba(99,102,241,0.2), rgba(139,92,246,0.15));
            display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0;
        }
        .ob-feature-text { font-size: 13px; color: rgba(255,255,255,0.7); }
        .ob-feature-text strong { color: #fff; display: block; font-size: 14px; margin-bottom: 2px; }
        .ob-finish-icon { text-align: center; margin-bottom: 24px; }
        .ob-finish-icon span { font-size: 72px; display: block; animation: popIn 0.5s cubic-bezier(0.34,1.56,0.64,1) 0.1s both; }
        @keyframes popIn { from { transform: scale(0); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .ob-finish-stats { display: flex; gap: 12px; margin-bottom: 24px; }
        .ob-stat-card { flex: 1; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 14px; padding: 16px; text-align: center; }
        .ob-stat-card .ob-stat-val { font-size: 24px; font-weight: 800; color: #a5b4fc; }
        .ob-stat-card .ob-stat-lbl { font-size: 12px; color: rgba(255,255,255,0.4); margin-top: 2px; }
        .ob-optional-tag { font-size: 10px; font-weight: 600; color: rgba(255,255,255,0.3); background: rgba(255,255,255,0.05); border-radius: 4px; padding: 2px 6px; margin-left: 6px; text-transform: uppercase; letter-spacing: 0.05em; }
        .ob-select {
            width: 100%; padding: 12px 16px; border-radius: 12px;
            border: 1.5px solid rgba(255,255,255,0.1);
            background: rgba(255,255,255,0.06); color: #fff; font-size: 14px;
            font-family: inherit; outline: none; box-sizing: border-box; transition: border-color 0.2s; appearance: none;
        }
        .ob-select:focus { border-color: rgba(99,102,241,0.6); box-shadow: 0 0 0 3px rgba(99,102,241,0.15); }
        .ob-select option { background: #1a1040; color: #fff; }
        .ob-link-field { position: relative; }
        .ob-link-prefix { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); font-size: 13px; color: rgba(255,255,255,0.3); font-weight: 600; pointer-events: none; }
        .ob-link-field .ob-input { padding-left: 130px; }
        .ob-photo-row { display: flex; align-items: center; gap: 20px; margin-bottom: 24px; }
        .ob-photo-hint { font-size: 13px; color: rgba(255,255,255,0.4); line-height: 1.5; }
        .ob-photo-hint strong { color: rgba(255,255,255,0.7); display: block; margin-bottom: 4px; }
        .ob-skip-link { font-size: 13px; color: rgba(255,255,255,0.3); cursor: pointer; text-align: center; margin-top: 12px; transition: color 0.2s; }
        .ob-skip-link:hover { color: rgba(255,255,255,0.6); }
        .ob-input.error, .ob-select.error { border-color: #ef4444 !important; box-shadow: 0 0 0 3px rgba(239,68,68,0.15) !important; }
        .ob-error-text { color: #ef4444; font-size: 12px; margin-top: 4px; display: none; }
    `;
    document.head.appendChild(style);
}

// ── Main render ───────────────────────────────────────────────────────────────
export function renderOnboarding() {
    injectOnboardingStyles();
    const savedStep = state.currentUser?.onboarding_step || 0;
    currentStep = savedStep >= 1 ? Math.min(savedStep + 1, TOTAL_STEPS) : 1;
    selectedSkills = [...(state.currentUser?.skills || [])];
    selectedInterests = [...(state.currentUser?.interests || [])];
    return `
    <div class="onboarding-overlay" id="onboarding-overlay">
        <div class="onboarding-card" id="onboarding-card">
            <div class="onboarding-progress-bar">
                <div class="onboarding-progress-fill" id="ob-progress" style="width:${(currentStep/TOTAL_STEPS)*100}%"></div>
            </div>
            <div id="ob-step-wrapper"></div>
        </div>
    </div>`;
}

export function initOnboarding() {
    renderStepContent(currentStep);
}

// ── Step dispatcher ───────────────────────────────────────────────────────────
function renderStepContent(step, goingBack = false) {
    const wrapper = document.getElementById('ob-step-wrapper');
    if (!wrapper) return;
    const fill = document.getElementById('ob-progress');
    if (fill) fill.style.width = ((step / TOTAL_STEPS) * 100) + '%';
    let html = '';
    if (step === 1) html = renderStep1();
    else if (step === 2) html = renderStep2();
    else if (step === 3) html = renderStep3();
    else if (step === 4) html = renderStep4();
    else if (step === 5) html = renderStep5();
    else html = renderStep6();
    wrapper.innerHTML = `<div class="ob-step-content${goingBack ? ' going-back' : ''}">${html}</div>`;
    if (step === 4) attachPillHandlers();
    if (step === 2) attachPhotoHandler();
}

// ── Step 1: Welcome ───────────────────────────────────────────────────────────
function renderStep1() {
    const firstName = state.currentUser?.name?.split(' ')[0] || 'there';
    return `
    <div class="onboarding-header">
        <div class="ob-welcome-icon">👋</div>
        <h1 class="onboarding-title">Welcome to CampusConnect,<br>${firstName}!</h1>
        <p class="onboarding-subtitle">Let's personalize your experience by setting up your profile.<br>This will take less than 5 minutes.</p>
    </div>
    <div class="onboarding-body">
        <div class="ob-feature-list">
            <div class="ob-feature-item">
                <div class="ob-feature-icon">🎯</div>
                <div class="ob-feature-text"><strong>Personalized Feed</strong>Posts and events tailored to your interests and skills</div>
            </div>
            <div class="ob-feature-item">
                <div class="ob-feature-icon">🤝</div>
                <div class="ob-feature-text"><strong>Smart Networking</strong>Connect with students who share your skills and goals</div>
            </div>
            <div class="ob-feature-item">
                <div class="ob-feature-icon">🚀</div>
                <div class="ob-feature-text"><strong>Career Opportunities</strong>Discover projects, hackathons, and internships that match you</div>
            </div>
        </div>
    </div>
    <div class="onboarding-footer" style="flex-direction:column;gap:10px;">
        <button class="ob-btn-primary" onclick="window.onboardingNext(1, {})">Get Started &nbsp; <i class="fas fa-arrow-right"></i></button>
    </div>`;
}

// ── Step 2: Basic Profile ─────────────────────────────────────────────────────
function renderStep2() {
    const u = state.currentUser || {};
    const photoSrc = u.profile_photo ? 'http://localhost:5000' + u.profile_photo : '';
    return `
    <div class="onboarding-header">
        <div class="onboarding-step-badge"><i class="fas fa-user"></i> Step 2 of ${TOTAL_STEPS}</div>
        <h2 class="onboarding-title">Basic Profile</h2>
        <p class="onboarding-subtitle">Let others know who you are. Add a photo and fill in your details.</p>
    </div>
    <div class="onboarding-body">
        <div class="ob-photo-row">
            <div class="ob-photo-zone" id="photo-zone" onclick="document.getElementById('ob-photo-input').click()">
                ${photoSrc ? '<img id="photo-preview" src="' + photoSrc + '" alt="Profile">' : '<i class="fas fa-camera" style="font-size:28px;color:rgba(99,102,241,0.5)"></i>'}
            </div>
            <div class="ob-photo-hint"><strong>Profile Photo</strong>Click to upload (JPG, PNG, WEBP).<br>Recommended: Square, min 200x200px</div>
        </div>
        <input type="file" id="ob-photo-input" accept="image/*" style="display:none">
        <div class="ob-row">
            <div class="ob-field">
                <label class="ob-label">Full Name *</label>
                <input type="text" id="ob-name" class="ob-input" value="${u.name || ''}" placeholder="Your full name">
                <div class="ob-error-text" id="err-name">Please enter your full name</div>
            </div>
            <div class="ob-field">
                <label class="ob-label">Username *</label>
                <input type="text" id="ob-username" class="ob-input" value="${u.username || ''}" placeholder="e.g. arjun_v">
                <div class="ob-error-text" id="err-username">Please enter a username</div>
            </div>
        </div>
        <div class="ob-field">
            <label class="ob-label">Bio *</label>
            <textarea id="ob-bio" class="ob-input" rows="2" placeholder="Tell others about yourself...">${u.bio || ''}</textarea>
            <div class="ob-error-text" id="err-bio">Bio must be at least 20 characters</div>
        </div>
        <div class="ob-row">
            <div class="ob-field">
                <label class="ob-label">Phone <span class="ob-optional-tag">Optional</span></label>
                <input type="tel" id="ob-phone" class="ob-input" value="${u.phone || ''}" placeholder="+91 9876543210">
            </div>
            <div class="ob-field">
                <label class="ob-label">Date of Birth <span class="ob-optional-tag">Optional</span></label>
                <input type="date" id="ob-dob" class="ob-input" value="${u.date_of_birth || ''}">
            </div>
        </div>
    </div>
    <div class="onboarding-footer">
        <button class="ob-btn-back" onclick="window.onboardingBack(2)"><i class="fas fa-arrow-left"></i></button>
        <button class="ob-btn-primary" onclick="window.onboardingNext(2, window._collectStep2())">Continue <i class="fas fa-arrow-right" style="margin-left:6px"></i></button>
    </div>`;
}

// ── Step 3: Academic Info ─────────────────────────────────────────────────────
function renderStep3() {
    const u = state.currentUser || {};
    const years = ['1st Year','2nd Year','3rd Year','4th Year','5th Year','Postgraduate'];
    const sems = ['Semester 1','Semester 2','Semester 3','Semester 4','Semester 5','Semester 6','Semester 7','Semester 8'];
    return `
    <div class="onboarding-header">
        <div class="onboarding-step-badge"><i class="fas fa-graduation-cap"></i> Step 3 of ${TOTAL_STEPS}</div>
        <h2 class="onboarding-title">Academic Information</h2>
        <p class="onboarding-subtitle">This helps us connect you with students from your college and department.</p>
    </div>
    <div class="onboarding-body">
        <div class="ob-field">
            <label class="ob-label">College / University *</label>
            <input type="text" id="ob-college" class="ob-input" value="${u.college || ''}" placeholder="e.g. IIT Delhi, Anna University">
            <div class="ob-error-text" id="err-college">Please enter your college name</div>
        </div>
        <div class="ob-row">
            <div class="ob-field">
                <label class="ob-label">Department *</label>
                <input type="text" id="ob-department" class="ob-input" value="${u.department || ''}" placeholder="e.g. Computer Science">
                <div class="ob-error-text" id="err-department">Please enter your department</div>
            </div>
            <div class="ob-field">
                <label class="ob-label">Degree *</label>
                <input type="text" id="ob-degree" class="ob-input" value="${u.degree || ''}" placeholder="e.g. B.Tech, M.Sc">
                <div class="ob-error-text" id="err-degree">Please enter your degree</div>
            </div>
        </div>
        <div class="ob-field">
            <label class="ob-label">Branch / Specialization *</label>
            <input type="text" id="ob-branch" class="ob-input" value="${u.branch || ''}" placeholder="e.g. AI, VLSI, Data Science">
            <div class="ob-error-text" id="err-branch">Please enter your branch</div>
        </div>
        <div class="ob-row">
            <div class="ob-field">
                <label class="ob-label">Year of Study *</label>
                <select id="ob-year" class="ob-select">
                    <option value="">Select year...</option>
                    ${years.map(y => '<option value="' + y + '"' + (u.year === y ? ' selected' : '') + '>' + y + '</option>').join('')}
                </select>
                <div class="ob-error-text" id="err-year">Please select your year</div>
            </div>
            <div class="ob-field">
                <label class="ob-label">Semester</label>
                <select id="ob-semester" class="ob-select">
                    <option value="">Select semester...</option>
                    ${sems.map(s => '<option value="' + s + '"' + (u.semester === s ? ' selected' : '') + '>' + s + '</option>').join('')}
                </select>
            </div>
        </div>
    </div>
    <div class="onboarding-footer">
        <button class="ob-btn-back" onclick="window.onboardingBack(3)"><i class="fas fa-arrow-left"></i></button>
        <button class="ob-btn-primary" onclick="window.onboardingNext(3, window._collectStep3())">Continue <i class="fas fa-arrow-right" style="margin-left:6px"></i></button>
    </div>`;
}

// ── Step 4: Skills & Interests ────────────────────────────────────────────────
function renderStep4() {
    return `
    <div class="onboarding-header">
        <div class="onboarding-step-badge"><i class="fas fa-bolt"></i> Step 4 of ${TOTAL_STEPS}</div>
        <h2 class="onboarding-title">Skills & Interests</h2>
        <p class="onboarding-subtitle">Select what you know and what excites you. Powers your recommendations.</p>
    </div>
    <div class="onboarding-body">
        <div class="ob-field">
            <label class="ob-label">Your Skills (Select at least 3) *</label>
            <div class="pill-grid" id="skills-pills">
                ${SKILLS_LIST.map(s => '<span class="pill' + (selectedSkills.includes(s.toLowerCase()) ? ' selected' : '') + '" data-type="skill" data-value="' + s.toLowerCase() + '">' + s + '</span>').join('')}
            </div>
            <div class="ob-error-text" id="err-skills" style="margin-top:10px;">Please select at least 3 skills</div>
        </div>
        <div class="ob-field" style="margin-top:4px;">
            <label class="ob-label">Areas of Interest (Select at least 3) *</label>
            <div class="pill-grid" id="interests-pills">
                ${INTERESTS_LIST.map(i => '<span class="pill' + (selectedInterests.includes(i.toLowerCase()) ? ' selected' : '') + '" data-type="interest" data-value="' + i.toLowerCase() + '">' + i + '</span>').join('')}
            </div>
            <div class="ob-error-text" id="err-interests" style="margin-top:10px;">Please select at least 3 interests</div>
        </div>
        <p style="font-size:12px;color:rgba(255,255,255,0.3);margin-bottom:4px;">Selected: <span id="skills-count">${selectedSkills.length}</span> skills, <span id="interests-count">${selectedInterests.length}</span> interests</p>
    </div>
    <div class="onboarding-footer">
        <button class="ob-btn-back" onclick="window.onboardingBack(4)"><i class="fas fa-arrow-left"></i></button>
        <button class="ob-btn-primary" onclick="window.onboardingNext(4, {skills: window._selectedSkills, interests: window._selectedInterests})">Continue <i class="fas fa-arrow-right" style="margin-left:6px"></i></button>
    </div>`;
}

// ── Step 5: Professional Links ────────────────────────────────────────────────
function renderStep5() {
    const u = state.currentUser || {};
    const gh = (u.github_url || '').replace('https://github.com/', '');
    const li = (u.linkedin_url || '').replace('https://linkedin.com/in/', '');
    return `
    <div class="onboarding-header">
        <div class="onboarding-step-badge"><i class="fas fa-link"></i> Step 5 of ${TOTAL_STEPS}</div>
        <h2 class="onboarding-title">Professional Links</h2>
        <p class="onboarding-subtitle">Add your online presence. All optional — you can add these later too.</p>
    </div>
    <div class="onboarding-body">
        <div class="ob-field">
            <label class="ob-label"><i class="fab fa-github" style="margin-right:6px;"></i>GitHub</label>
            <div class="ob-link-field">
                <span class="ob-link-prefix">github.com/</span>
                <input type="text" id="ob-github" class="ob-input" value="${gh}" placeholder="your-username">
            </div>
        </div>
        <div class="ob-field">
            <label class="ob-label"><i class="fab fa-linkedin" style="margin-right:6px;"></i>LinkedIn</label>
            <div class="ob-link-field">
                <span class="ob-link-prefix">linkedin.com/in/</span>
                <input type="text" id="ob-linkedin" class="ob-input" value="${li}" placeholder="your-profile">
            </div>
        </div>
        <div class="ob-field">
            <label class="ob-label"><i class="fas fa-globe" style="margin-right:6px;"></i>Portfolio Website</label>
            <input type="url" id="ob-portfolio" class="ob-input" value="${u.portfolio_url || ''}" placeholder="https://yourportfolio.dev">
        </div>
        <div style="background:rgba(255,255,255,0.03);border:1.5px dashed rgba(255,255,255,0.1);border-radius:12px;padding:20px;text-align:center;cursor:pointer;margin-bottom:4px;" onclick="showToast('Resume upload coming soon!', 'info')">
            <i class="fas fa-file-pdf" style="font-size:24px;color:rgba(99,102,241,0.5);margin-bottom:8px;display:block;"></i>
            <div style="font-size:14px;font-weight:600;color:rgba(255,255,255,0.6);">Upload Resume</div>
            <div style="font-size:12px;color:rgba(255,255,255,0.3);margin-top:4px;">PDF, max 5MB <span class="ob-optional-tag">Optional</span></div>
        </div>
    </div>
    <div class="onboarding-footer" style="flex-direction:column;gap:10px;">
        <div style="display:flex;gap:12px;width:100%">
            <button class="ob-btn-back" onclick="window.onboardingBack(5)"><i class="fas fa-arrow-left"></i></button>
            <button class="ob-btn-primary" onclick="window.onboardingNext(5, window._collectStep5())">Continue <i class="fas fa-arrow-right" style="margin-left:6px"></i></button>
        </div>
        <div class="ob-skip-link" onclick="window.onboardingNext(5, {})">Skip this step</div>
    </div>`;
}

// ── Step 6: Finish ────────────────────────────────────────────────────────────
function renderStep6() {
    const u = state.currentUser || {};
    return `
    <div class="onboarding-header" style="text-align:center;padding-top:36px;">
        <div class="ob-finish-icon"><span>🎉</span></div>
        <h2 class="onboarding-title" style="text-align:center;">Your profile is ready!</h2>
        <p class="onboarding-subtitle" style="text-align:center;">You're all set to explore CampusConnect!</p>
    </div>
    <div class="onboarding-body">
        <div class="ob-finish-stats">
            <div class="ob-stat-card"><div class="ob-stat-val">${(u.skills || []).length}</div><div class="ob-stat-lbl">Skills added</div></div>
            <div class="ob-stat-card"><div class="ob-stat-val">${(u.interests || []).length}</div><div class="ob-stat-lbl">Interests</div></div>
            <div class="ob-stat-card"><div class="ob-stat-val">${u.college ? 'Yes' : 'No'}</div><div class="ob-stat-lbl">College set</div></div>
        </div>
        <div style="background:rgba(99,102,241,0.08);border:1px solid rgba(99,102,241,0.2);border-radius:14px;padding:16px 20px;margin-bottom:8px;">
            <p style="font-size:13px;color:rgba(255,255,255,0.6);margin:0;line-height:1.7;">
                <i class="fas fa-magic" style="color:#a5b4fc;margin-right:8px;"></i>
                Your feed, events, and teammate recommendations are now personalized. You can always update your profile from the <strong style="color:#fff;">Profile</strong> section.
            </p>
        </div>
    </div>
    <div class="onboarding-footer" style="flex-direction:column;gap:10px;">
        <button class="ob-btn-primary" onclick="window.onboardingComplete()" style="width:100%">
            <i class="fas fa-rocket" style="margin-right:8px;"></i>Go to CampusConnect
        </button>
        <button class="ob-btn-secondary" style="width:100%" onclick="window.onboardingComplete()">Edit Profile Later</button>
    </div>`;
}

// ── Data collectors ───────────────────────────────────────────────────────────
window._collectStep2 = function() {
    return {
        name: document.getElementById('ob-name')?.value || '',
        username: document.getElementById('ob-username')?.value || '',
        bio: document.getElementById('ob-bio')?.value || '',
        phone: document.getElementById('ob-phone')?.value || '',
        date_of_birth: document.getElementById('ob-dob')?.value || '',
    };
};
window._collectStep3 = function() {
    return {
        college: document.getElementById('ob-college')?.value || '',
        department: document.getElementById('ob-department')?.value || '',
        degree: document.getElementById('ob-degree')?.value || '',
        branch: document.getElementById('ob-branch')?.value || '',
        year: document.getElementById('ob-year')?.value || '',
        semester: document.getElementById('ob-semester')?.value || '',
    };
};
window._collectStep5 = function() {
    const gh = (document.getElementById('ob-github')?.value || '').trim();
    const li = (document.getElementById('ob-linkedin')?.value || '').trim();
    const po = (document.getElementById('ob-portfolio')?.value || '').trim();
    return {
        github_url: gh ? 'https://github.com/' + gh : '',
        linkedin_url: li ? 'https://linkedin.com/in/' + li : '',
        portfolio_url: po,
    };
};

// ── Validation logic ──────────────────────────────────────────────────────────
function validateStep(step, data) {
    document.querySelectorAll('.ob-error-text').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.ob-input.error, .ob-select.error').forEach(el => el.classList.remove('error'));
    
    let isValid = true;
    let firstErrorEl = null;

    function showError(id) {
        const input = document.getElementById('ob-' + id);
        const err = document.getElementById('err-' + id);
        if (input) input.classList.add('error');
        if (err) err.style.display = 'block';
        isValid = false;
        if (!firstErrorEl && input) firstErrorEl = input;
        else if (!firstErrorEl && err) firstErrorEl = err;
    }

    if (step === 2) {
        if (!(data.name || '').trim()) showError('name');
        if (!(data.username || '').trim()) showError('username');
        if ((data.bio || '').trim().length < 20) showError('bio');
    } else if (step === 3) {
        if (!(data.college || '').trim()) showError('college');
        if (!(data.department || '').trim()) showError('department');
        if (!(data.degree || '').trim()) showError('degree');
        if (!(data.branch || '').trim()) showError('branch');
        if (!(data.year || '').trim()) showError('year');
    } else if (step === 4) {
        if ((data.skills || []).length < 3) showError('skills');
        if ((data.interests || []).length < 3) showError('interests');
    }

    if (firstErrorEl) {
        firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    
    return isValid;
}

// ── Navigation ────────────────────────────────────────────────────────────────
window.onboardingNext = async function(step, data) {
    if (!validateStep(step, data)) return;

    const hasData = Object.keys(data).filter(k => data[k] !== '' && data[k].length !== 0).length > 0;
    if (hasData || step === 1) {
        try {
            const payload = { ...data, step };
            const result = await apiCall('/onboarding/step', 'POST', payload);
            if (result.user) {
                state.currentUser = result.user;
                localStorage.setItem('user', JSON.stringify(result.user));
            }
        } catch (err) {
            if (err.message && err.message.includes('taken')) {
                showToast('Username already taken. Please choose another.', 'warning'); 
                document.getElementById('ob-username')?.classList.add('error');
                return;
            }
        }
    }
    if (step === 2 && photoFile) {
        try {
            const form = new FormData();
            form.append('profile_photo', photoFile);
            const { API_URL } = await import('../core/state.js');
            const csrfToken = document.cookie.split(';').map(c => c.trim()).find(c => c.startsWith('csrf_token='))?.split('=')[1] || '';
            const resp = await fetch(API_URL + '/upload_profile_photo', { method: 'POST', credentials: 'include', body: form, headers: { 'X-CSRFToken': csrfToken } });
            if (resp.ok) {
                const d = await resp.json();
                if (state.currentUser) { state.currentUser.profile_photo = d.photo_url; localStorage.setItem('user', JSON.stringify(state.currentUser)); }
            }
        } catch (_) {}
    }
    currentStep = step + 1;
    renderStepContent(currentStep);
};

window.onboardingBack = function(step) {
    currentStep = step - 1;
    renderStepContent(currentStep, true);
};

window.onboardingComplete = async function() {
    try {
        const result = await apiCall('/onboarding/complete', 'POST', {});
        if (result.user) { state.currentUser = result.user; localStorage.setItem('user', JSON.stringify(result.user)); }
    } catch (_) {}
    showToast('Welcome to CampusConnect! 🎉', 'success');
    document.getElementById('sidebar')?.classList.remove('hidden');
    document.getElementById('topbar')?.classList.remove('hidden');
    navigate('feed');
};

window.onboardingSkipAll = async function() {
    try { await apiCall('/onboarding/complete', 'POST', {}); } catch (_) {}
    if (state.currentUser) { state.currentUser.onboarding_completed = true; localStorage.setItem('user', JSON.stringify(state.currentUser)); }
    document.getElementById('sidebar')?.classList.remove('hidden');
    document.getElementById('topbar')?.classList.remove('hidden');
    navigate('feed');
};

// ── Pill interaction ──────────────────────────────────────────────────────────
window._selectedSkills = [];
window._selectedInterests = [];

function attachPillHandlers() {
    window._selectedSkills = [...selectedSkills];
    window._selectedInterests = [...selectedInterests];
    document.querySelectorAll('.pill').forEach(pill => {
        pill.addEventListener('click', () => {
            const type = pill.dataset.type;
            const value = pill.dataset.value;
            if (type === 'skill') {
                if (window._selectedSkills.includes(value)) {
                    window._selectedSkills = window._selectedSkills.filter(s => s !== value);
                    pill.classList.remove('selected');
                } else {
                    window._selectedSkills.push(value);
                    pill.classList.add('selected');
                }
                selectedSkills = window._selectedSkills;
                const cnt = document.getElementById('skills-count');
                if (cnt) cnt.textContent = selectedSkills.length;
            } else {
                if (window._selectedInterests.includes(value)) {
                    window._selectedInterests = window._selectedInterests.filter(i => i !== value);
                    pill.classList.remove('selected');
                } else {
                    window._selectedInterests.push(value);
                    pill.classList.add('selected');
                }
                selectedInterests = window._selectedInterests;
                const cnt = document.getElementById('interests-count');
                if (cnt) cnt.textContent = selectedInterests.length;
            }
        });
    });
}

function attachPhotoHandler() {
    const input = document.getElementById('ob-photo-input');
    if (!input) return;
    input.addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        photoFile = file;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const zone = document.getElementById('photo-zone');
            if (zone) zone.innerHTML = '<img id="photo-preview" src="' + ev.target.result + '" alt="Profile">';
        };
        reader.readAsDataURL(file);
    });
}
