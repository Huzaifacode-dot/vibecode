// --- views/skill_gap.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export function renderSkillGap() {
    return `
    <div class="container">
        <h1 class="mb-2"><i class="fas fa-layer-group" style="color: var(--secondary)"></i> AI Skill Gap Analyzer</h1>
        <p class="text-muted mb-2">Select a project below to compare your current skill vector against its requirements using Scikit-Learn.</p>
        
        <div style="display: flex; gap: 2rem; flex-wrap: wrap;">
            <!-- Left: Project list -->
            <div style="flex: 1; min-width: 300px;">
                <div class="card">
                    <h3 class="mb-1">Available Projects</h3>
                    <div id="projects-list" style="max-height: 400px; overflow-y: auto;">
                        Loading projects...
                    </div>
                </div>
            </div>
            
            <!-- Right: Analysis Results -->
            <div style="flex: 2; min-width: 300px;">
                <div class="card" id="skill-gap-results" style="min-height: 400px; display: flex; flex-direction: column; justify-content: center;">
                    <div style="text-align: center; color: var(--text-muted);">
                        <i class="fas fa-robot mb-1" style="font-size: 3rem; opacity: 0.5;"></i>
                        <p>Select a project to analyze your skill gap.</p>
                    </div>
                </div>
            </div>
        </div>
    </div>
    `;
}

export async function fetchProjectsForSkillGap() {
    try {
        const data = await apiCall('/projects');
        const container = document.getElementById('projects-list');

        if (data.projects.length === 0) {
            container.innerHTML = '<p class="text-muted">No projects available.</p>';
            return;
        }

        container.innerHTML = data.projects.map(p => `
            <div style="padding: 1rem; border-bottom: 1px solid var(--border); cursor: pointer; transition: background 0.2s;" 
                 onclick="analyzeSkillGap(${p.id}, '${p.project_name}')" class="chat-user-item hover-bg">
                <h4 class="mb-1" style="color: var(--primary)">${p.project_name}</h4>
                <p style="font-size: 0.8rem;" class="mb-1">${p.description}</p>
                <div style="display: flex; gap: 0.2rem; flex-wrap: wrap;">
                    ${p.required_skills.map(s => `<span class="badge">${s}</span>`).join('')}
                </div>
            </div>
        `).join('');
    } catch (e) { console.error(e); }
}

export async function analyzeSkillGap(projectId, projectName) {
    try {
        const container = document.getElementById('skill-gap-results');
        container.innerHTML = `<div style="text-align: center; margin-top: 3rem;"><p>Analyzing skill vectors for ${projectName}...</p></div>`;

        const data = await apiCall('/skill_gap', 'POST', { project_id: projectId });

        const scoreColor = data.match_score >= 80 ? 'var(--secondary)' : (data.match_score >= 50 ? 'var(--warning)' : 'var(--danger)');

        container.innerHTML = `
            <h2 class="mb-1">${projectName} Analysis</h2>
            
            <div class="card mb-2" style="background: #f9fafb; border: 1px solid #e5e7eb;">
                <h3>Overall Match Score</h3>
                <div style="display: flex; align-items: center; gap: 1rem; margin-top: 1rem;">
                    <div style="flex: 1; height: 12px; background: #e5e7eb; border-radius: 6px; overflow: hidden;">
                        <div style="height: 100%; width: ${data.match_score}%; background: ${scoreColor}; transition: width 1s ease-in-out;"></div>
                    </div>
                    <strong><span style="color: ${scoreColor}; font-size: 1.2rem;">${data.match_score}%</span></strong>
                </div>
            </div>
            
            <div style="display: flex; gap: 1rem; flex-wrap: wrap;">
                <div style="flex: 1; min-width: 250px;">
                    <h4 class="mb-1 text-danger">Missing Skills (${data.missing_skills.length})</h4>
                    ${data.missing_skills.length === 0 ?
                '<p class="text-secondary"><i class="fas fa-check-circle"></i> You have all required skills!</p>' :
                '<ul style="list-style-position: inside; color: var(--text-muted);">' +
                data.missing_skills.map(s => `<li class="mb-1">${s}</li>`).join('') +
                '</ul>'
            }
                </div>
                
                <div style="flex: 1; min-width: 250px;">
                    <h4 class="mb-1 text-warning">Recommended Learning Resources</h4>
                    ${data.recommended_courses.length === 0 ?
                '<p class="text-muted">No courses needed. You are ready!</p>' :
                '<div style="display: flex; flex-direction: column; gap: 0.5rem;">' +
                data.recommended_courses.map(r => `
                            <div style="padding: 0.5rem; border-left: 3px solid var(--warning); background: rgba(245, 158, 11, 0.1); font-size: 0.9rem;">
                                ${r}
                            </div>
                        `).join('') +
                '</div>'
            }
                </div>
            </div>
        `;
    } catch (e) {
        document.getElementById('skill-gap-results').innerHTML = `<p class="text-danger">Failed to run analysis.</p>`;
        console.error(e);
    }
}

