// --- views/dashboard.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

let trustChartInstance = null;
let attChartInstance = null;

export function renderDashboard() {
    return `
    <div class="container">
        <!-- TOP 4 STAT CARDS (Mimicking the Telecom Mockup) -->
        <div class="grid mb-2" style="grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 1rem;">
            
            <div class="card" onclick="navigate('profile')" style="cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid var(--border); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); transition: transform 0.2s, box-shadow 0.2s;">
                <h4 style="color: var(--text-main); font-size: 1rem; margin-bottom: 1.5rem;">Total Skills Added</h4>
                <div style="display: flex; align-items: flex-end; justify-content: space-between;">
                    <div style="background: var(--primary); color: white; width: 50px; height: 50px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; font-weight: bold;">
                        ${state.currentUser.skills ? state.currentUser.skills.length : 0}
                    </div>
                    <i class="fas fa-laptop-code" style="font-size: 3rem; color: #f3f4f6; margin-bottom: -5px; margin-right: -5px;"></i>
                </div>
            </div>

            <div class="card" onclick="navigate('profile')" style="cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid var(--border); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); transition: transform 0.2s, box-shadow 0.2s;">
                <h4 style="color: var(--text-main); font-size: 1rem; margin-bottom: 1.5rem;">Active Interests</h4>
                <div style="display: flex; align-items: flex-end; justify-content: space-between;">
                    <div style="background: var(--primary); color: white; width: 50px; height: 50px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; font-weight: bold;">
                        ${state.currentUser.interests ? state.currentUser.interests.length : 0}
                    </div>
                    <i class="fas fa-heart" style="font-size: 3rem; color: #f3f4f6; margin-bottom: -5px; margin-right: -5px;"></i>
                </div>
            </div>

            <div class="card" onclick="navigate('profile')" style="cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid var(--border); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); transition: transform 0.2s, box-shadow 0.2s;">
                <h4 style="color: var(--text-main); font-size: 1rem; margin-bottom: 1.5rem;">Trust Score</h4>
                <div style="display: flex; align-items: flex-end; justify-content: space-between;">
                    <div style="background: var(--primary); color: white; width: 50px; height: 50px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; font-weight: bold;">
                        ${state.currentUser.trust_score}
                    </div>
                    <i class="fas fa-shield-alt" style="font-size: 3rem; color: #f3f4f6; margin-bottom: -5px; margin-right: -5px;"></i>
                </div>
            </div>

            <div class="card" onclick="navigate('events')" style="cursor: pointer; display: flex; flex-direction: column; justify-content: space-between; border: 1px solid var(--border); box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05); transition: transform 0.2s, box-shadow 0.2s;">
                <h4 style="color: var(--text-main); font-size: 1rem; margin-bottom: 1.5rem;">Hackathon Events</h4>
                <div style="display: flex; align-items: flex-end; justify-content: space-between;">
                    <div style="background: var(--primary); color: white; width: 50px; height: 50px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.25rem; font-weight: bold;">
                        <i class="fas fa-calendar-check" style="font-size: 1.25rem;"></i>
                    </div>
                    <i class="fas fa-calendar-alt" style="font-size: 3rem; color: #f3f4f6; margin-bottom: -5px; margin-right: -5px;"></i>
                </div>
            </div>

        </div>

        <!-- CHARTS ROW -->
        <div class="grid mb-2" style="grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 1.5rem;">
            <div class="card" style="border: 1px solid var(--border); display: flex; flex-direction: column; align-items: center;">
                <h3 class="mb-1 text-center" style="font-size: 1.1rem; color: var(--text-main);">Trust Score Analysis</h3>
                <div style="width: 100%; max-width: 250px; position: relative;">
                    <canvas id="trustChart"></canvas>
                    <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) translate(0, 10px); font-size: 1.5rem; font-weight: bold; color: var(--text-main);">
                        ${state.currentUser.trust_score}%
                    </div>
                </div>
            </div>
            
            <div class="card" style="border: 1px solid var(--border); display: flex; flex-direction: column; align-items: center;">
                <h3 class="mb-1 text-center" style="font-size: 1.1rem; color: var(--text-main);">Predicted Attendance Trend</h3>
                <div style="width: 100%; height: 250px;">
                    <canvas id="attendanceChart"></canvas>
                </div>
            </div>
        </div>

        <div style="display: flex; gap: 2rem; flex-wrap: wrap;">
            <!-- Left col: Quick profile (now styled like Quick Links card) -->
            <div style="flex: 1; min-width: 300px;">
                <div class="card mb-2" style="border-left: 5px solid var(--primary);">
                    <h3 class="mb-2">Profile Links</h3>
                    
                    <div style="margin-bottom: 1.5rem;">
                        <div style="display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 600; margin-bottom: 0.3rem;">
                            <span>Profile Completeness</span>
                            <span style="color: var(--primary)" id="completeness-text">0%</span>
                        </div>
                        <div style="width: 100%; height: 8px; background: rgba(124, 58, 237, 0.2); border-radius: 4px; overflow: hidden;">
                            <div id="completeness-bar" style="height: 100%; width: 0%; background: var(--primary); transition: width 0.5s ease;"></div>
                        </div>
                    </div>

                    <button class="btn btn-outline mb-1" onclick="navigate('profile')" style="width: 100%; border-radius: 20px; text-align: left;"><i class="fas fa-user-edit mr-2"></i> Edit Profile Information</button>
                    <button class="btn btn-outline mb-1" onclick="navigate('attendance')" style="width: 100%; border-radius: 20px; text-align: left;"><i class="fas fa-calendar-check mr-2"></i> View Attendance Records</button>
                    <button class="btn btn-outline" onclick="navigate('skill_gap')" style="width: 100%; border-radius: 20px; text-align: left;"><i class="fas fa-robot mr-2"></i> Skill Gap Analyzer</button>
                    <div class="mt-2">
                        <strong>Skills:</strong>
                        <div class="mt-1">
                            ${state.currentUser.skills.length > 0 ? state.currentUser.skills.map(s => `<span class="badge">${s}</span>`).join('') : '<span class="text-muted">No skills added yet.</span>'}
                        </div>
                    </div>
                    <button class="btn btn-outline mt-2" onclick="navigate('profile')" style="width: 100%">Edit Profile</button>
                </div>
            </div>

            <!-- Right col: ML Recommendations -->
            <div style="flex: 2; min-width: 300px;">
                <div class="card" style="border-left: 4px solid var(--secondary)">
                    <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap:wrap;" class="mb-2">
                        <h3><i class="fas fa-magic" style="color: var(--secondary)"></i> Smart Project Partner Recommendations</h3>
                        <span class="badge" style="background: rgba(16, 185, 129, 0.2); color: var(--secondary)">Powered by Scikit-Learn</span>
                    </div>
                    <p class="mb-2 text-muted" style="font-size:0.9rem;">Cosine similarity model recommends these peers based on your skill vector.</p>
                    <div id="recs-container" class="grid" style="grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));">
                        Loading recommendations...
                    </div>
                </div>
            </div>
        </div>
    </div>
    `;
}

export function initDashboardCharts() {
    const isDark = document.body.classList.contains('dark-mode');
    const textColor = isDark ? '#9ca3af' : '#64748b';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';

    const ctxTrust = document.getElementById('trustChart');
    if (ctxTrust) {
        if (trustChartInstance) trustChartInstance.destroy();
        trustChartInstance = new Chart(ctxTrust, {
            type: 'doughnut',
            data: {
                labels: ['Trust Score', 'Suspicion Risk'],
                datasets: [{
                    data: [state.currentUser.trust_score, 100 - state.currentUser.trust_score],
                    backgroundColor: ['#10b981', '#ef4444'],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                cutout: '75%',
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function (context) { return ' ' + context.label + ': ' + context.raw + '%'; }
                        }
                    }
                }
            }
        });
    }

    const ctxAtt = document.getElementById('attendanceChart');
    if (ctxAtt) {
        if (attChartInstance) attChartInstance.destroy();
        // Mock data for attendance trend over months
        attChartInstance = new Chart(ctxAtt, {
            type: 'line',
            data: {
                labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May'],
                datasets: [{
                    label: 'Overall Attendance %',
                    data: [80, 85, 82, 90, 88],
                    borderColor: '#7c3aed',
                    backgroundColor: 'rgba(124, 58, 237, 0.1)',
                    fill: true,
                    tension: 0.4,
                    borderWidth: 3,
                    pointBackgroundColor: '#7c3aed',
                    pointBorderColor: '#fff',
                    pointBorderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: false,
                        min: 60,
                        max: 100,
                        ticks: { color: textColor },
                        grid: { color: gridColor, drawBorder: false }
                    },
                    x: {
                        ticks: { color: textColor },
                        grid: { display: false, drawBorder: false }
                    }
                },
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }

    // Calculate completeness
    let score = 0;
    const user = state.currentUser;
    if (user.skills && user.skills.length > 0) score += 25;
    if (user.interests && user.interests.length > 0) score += 25;
    if (user.bio) score += 25;
    if (user.profile_photo) score += 25;

    const cBar = document.getElementById('completeness-bar');
    const cText = document.getElementById('completeness-text');
    if (cBar && cText) {
        cBar.style.width = score + '%';
        cText.textContent = score + '%';
        if (score === 100) {
            cText.style.color = '#10b981';
            cBar.style.background = '#10b981';
        }
    }
}

export async function fetchRecommendations() {
    const container = document.getElementById('recs-container');
    if (container) {
        const skeletonCard = `
            <div class="card skeleton-card" style="align-items: center;">
                <div class="skeleton skeleton-avatar" style="width: 60px; height: 60px;"></div>
                <div class="skeleton skeleton-title" style="width: 80%;"></div>
                <div class="skeleton skeleton-text" style="width: 60%;"></div>
                <div class="skeleton skeleton-text" style="width: 90%; height: 20px;"></div>
                <div class="skeleton skeleton-text" style="width: 100%; height: 35px; border-radius: 8px;"></div>
            </div>
        `;
        container.innerHTML = skeletonCard.repeat(3);
    }

    try {
        const data = await apiCall('/recommend_students');
        if (!container) return;
        if (data.recommendations.length === 0) {
            container.innerHTML = `<p class="text-muted">No recommendations generated yet. Add more skills to find matches!</p>`;
            return;
        }

        container.innerHTML = data.recommendations.map(user => `
            <div class="card" style="padding: 1.5rem; background: var(--card-bg); border-left: 4px solid var(--secondary); display: flex; flex-direction: column; gap: 0.5rem; align-items: center; text-align: center;">
                <img src="${user.profile_photo ? 'http://127.0.0.1:5000' + user.profile_photo : 'https://via.placeholder.com/60'}" style="width: 60px; height: 60px; border-radius: 50%; object-fit: cover; border: 2px solid var(--secondary);">
                
                <div style="width: 100%;">
                    <div style="display:flex; justify-content:space-between; align-items: center; width: 100%;">
                        <h4 style="margin: 0; font-size:1.1rem; color:var(--text-main);">${user.name}</h4>
                        <span class="badge" style="background: rgba(37, 99, 235, 0.1); color: var(--secondary); margin: 0;">${user.similarity_score}% Match</span>
                    </div>
                </div>
                
                <p style="font-size: 0.8rem; color: var(--text-muted); margin: 0;">${user.branch} • ${user.year}</p>
                <div style="display: flex; gap: 0.3rem; flex-wrap: wrap; justify-content: center; margin-top: 0.5rem;">
                    ${user.skills.map(s => `<span class="badge" style="font-size: 0.7rem; padding: 0.2rem 0.6rem;">${s}</span>`).join('')}
                </div>
                <button class="btn btn-outline mt-1" style="width:100%;" onclick="viewPublicProfile(${user.id})">View Profile</button>
            </div>
        `).join('');
    } catch (e) {
        document.getElementById('recs-container').innerHTML = `<p class="text-danger">Failed to load recommendations.</p>`;
    }
}

