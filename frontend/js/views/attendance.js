// --- views/attendance.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export function renderAttendance() {
    return `
    <div class="container">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap:wrap; margin-bottom: 2rem;">
            <div>
                <h1 style="color: var(--secondary);"><i class="fas fa-calendar-check"></i> Attendance Tracker & ML Risk</h1>
                <p class="text-muted">Track your classes and predict attendance risks using Logistic Regression AI.</p>
            </div>
            <button class="btn btn-outline" style="border-color: var(--danger); color: var(--danger);" onclick="predictAttendanceRisk()">
                <i class="fas fa-brain"></i> Predict Future Risk
            </button>
        </div>
        
        <div class="card" style="overflow-x: auto;">
            <table style="width: 100%; text-align: left; border-collapse: collapse;">
                <thead>
                    <tr style="border-bottom: 2px solid var(--border);">
                        <th style="padding: 1rem 0;">Subject</th>
                        <th>%</th>
                        <th>Classes</th>
                        <th>Status</th>
                        <th>Predictive AI Alert</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody id="attendance-tbody">
                    <tr><td colspan="6" class="text-center text-muted">Loading attendance data...</td></tr>
                </tbody>
            </table>
        </div>
        
        <!-- Legend -->
        <div class="mt-2" style="font-size: 0.8rem; color: var(--text-muted); display:flex; gap:1rem; flex-wrap:wrap;">
            <span><i class="fas fa-circle" style="color: var(--secondary)"></i> Safe (>75%)</span>
            <span><i class="fas fa-circle" style="color: var(--warning)"></i> At Risk</span>
            <span><i class="fas fa-circle" style="color: var(--danger)"></i> Low Attendance (<75%)</span>
        </div>
    </div>
    `;
}

export async function fetchAttendanceSummary() {
    try {
        const data = await apiCall(`/attendance_summary/${state.currentUser.id}`);
        const tbody = document.getElementById('attendance-tbody');

        if (data.attendance.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center">No subjects found.</td></tr>';
            return;
        }

        // Build the table rows with default Safe/Risk coloring based on Can Bunk math
        tbody.innerHTML = data.attendance.map(a => {
            let color = 'var(--secondary)'; // Safe
            if (a.status === 'Risk') color = 'var(--warning)';
            if (a.status === 'Low Attendance') color = 'var(--danger)';

            return `
            <tr style="border-bottom: 1px solid var(--border);" id="subj-row-${a.subject_id}">
                <td style="padding: 1rem 0;"><strong>${a.subject}</strong></td>
                <td>
                    <span style="font-size: 1.1rem; font-weight: bold; color: ${color}">${a.attendance_percentage}%</span>
                </td>
                <td class="text-muted" style="font-size: 0.9rem;">
                    ${a.classes_attended} / ${a.total_classes}<br>
                    <span style="font-size: 0.8rem;">Allowed Skips: ${a.can_bunk_more < 0 ? 0 : a.can_bunk_more}</span>
                </td>
                <td>
                    <span class="badge" style="background: transparent; border: 1px solid ${color}; color: ${color}">${a.status}</span>
                </td>
                <td id="ai-alert-${a.subject_id}" style="font-size: 0.85rem;" class="text-muted">
                    <em>Click "Predict" above</em>
                </td>
                <td>
                    <div style="display:flex; gap: 0.5rem;">
                        <button class="btn btn-outline" style="padding: 0.2rem 0.5rem; font-size: 0.8rem; border-color: var(--secondary); color: var(--secondary);" onclick="markAttendance(${a.subject_id}, true)"><i class="fas fa-check"></i></button>
                        <button class="btn btn-outline" style="padding: 0.2rem 0.5rem; font-size: 0.8rem; border-color: var(--danger); color: var(--danger);" onclick="markAttendance(${a.subject_id}, false)"><i class="fas fa-times"></i></button>
                    </div>
                </td>
            </tr>
            `;
        }).join('');
    } catch (e) {
        console.error(e);
        showToast("Error loading attendance", "error");
    }
}

export async function markAttendance(subjectId, attendedState) {
    try {
        await apiCall('/mark_attendance', 'POST', { subject_id: subjectId, attended: attendedState });
        fetchAttendanceSummary(); // re-fetch to live update math
    } catch (e) {
        console.error(e);
    }
}

export async function predictAttendanceRisk() {
    try {
        showToast('Running AI ML Prediction Model...', 'success');
        const data = await apiCall(`/predict_attendance_risk/${state.currentUser.id}`);

        // Loop over the AI predictions and inject them into the table
        data.predictions.forEach(p => {
            const alertCell = document.getElementById(`ai-alert-${p.subject_id}`);
            if (!alertCell) return;

            let badgeColor = 'var(--secondary)';
            let icon = 'fa-check';
            if (p.status === 'Medium Risk') { badgeColor = 'var(--warning)'; icon = 'fa-exclamation'; }
            if (p.status === 'HIGH RISK') { badgeColor = 'var(--danger)'; icon = 'fa-skull-crossbones'; }

            alertCell.innerHTML = `
                <strong style="color: ${badgeColor};"><i class="fas ${icon}"></i> ${p.status}</strong><br>
                <span>${p.recommendation}</span>
             `;
        });

    } catch (e) {
        console.error(e);
        // Fallback if admin has not triggered training yet
        showToast('Error: AI model may need to be trained by Admin first!', 'error');
    }
}

