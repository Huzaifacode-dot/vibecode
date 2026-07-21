// --- views/events.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export function renderEvents() {
    return `
    <div class="container">
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap:wrap;" class="mb-2">
            <h1>Campus Events</h1>
            <button class="btn" onclick="toggleEventModal()">+ Create Event</button>
        </div>
        
        <div id="events-container" class="grid">
            Loading events...
        </div>

        <!-- Create Event Modal -->
        <div id="event-modal" class="card" style="display: none; position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%); z-index: 1000; width: 90%; max-width: 500px; box-shadow: 0 10px 40px rgba(0,0,0,0.5);">
            <div style="display: flex; justify-content: space-between;" class="mb-1">
                <h2>Create New Event</h2>
                <i class="fas fa-times" style="cursor: pointer;" onclick="toggleEventModal()"></i>
            </div>
            <form onsubmit="handleCreateEvent(event)">
                <div class="form-group">
                    <label>Event Title</label>
                    <input type="text" id="event-title" required>
                </div>
                <div class="form-group">
                    <label>Date</label>
                    <input type="date" id="event-date" required>
                </div>
                <div class="form-group">
                    <label>Description</label>
                    <textarea id="event-desc" rows="3" required></textarea>
                </div>
                <div class="form-group">
                    <label>Tags (Comma separated)</label>
                    <input type="text" id="event-tags" placeholder="e.g. AI, Workshop">
                </div>
                <button type="submit" class="btn mt-1">Create</button>
            </form>
        </div>
        <div id="modal-backdrop" style="display: none; position: fixed; top:0; left:0; right:0; bottom:0; background: rgba(0,0,0,0.7); z-index: 999;" onclick="toggleEventModal()"></div>
    </div>
    `;
}

export function toggleEventModal() {
    const modal = document.getElementById('event-modal');
    const backdrop = document.getElementById('modal-backdrop');
    if (modal.style.display === 'none') {
        modal.style.display = 'block';
        backdrop.style.display = 'block';
    } else {
        modal.style.display = 'none';
        backdrop.style.display = 'none';
    }
}

export async function handleCreateEvent(e) {
    e.preventDefault();
    const body = {
        title: document.getElementById('event-title').value,
        date: document.getElementById('event-date').value,
        description: document.getElementById('event-desc').value,
        tags: document.getElementById('event-tags').value
    };
    try {
        await apiCall('/create_event', 'POST', body);
        showToast('Event created!');
        toggleEventModal();
        fetchEvents();
    } catch (e) { console.error(e); }
}

export async function fetchEvents() {
    try {
        const data = await apiCall('/events');
        const container = document.getElementById('events-container');
        if (data.events.length === 0) {
            container.innerHTML = `<p class="text-muted">No events taking place right now.</p>`;
            return;
        }
        container.innerHTML = data.events.map(ev => `
            <div class="card">
                <div style="display:flex; justify-content:space-between;">
                    <h3>${ev.title}</h3>
                    <span style="font-size:0.8rem; color:var(--text-muted)"><i class="far fa-calendar-alt"></i> ${ev.date}</span>
                </div>
                <p class="mb-1 mt-1" style="font-size:0.9rem;">${ev.description}</p>
                <p style="font-size:0.8rem; color:var(--primary)">Organized by: ${ev.creator_name || 'System'}</p>
                <div class="mt-1 mb-1">
                    ${ev.tags ? ev.tags.split(',').map(t => `<span class="badge">${t.trim()}</span>`).join('') : ''}
                </div>
                <button class="btn btn-outline" style="width:100%" onclick="joinEvent(${ev.id})">Join Event (${ev.participants} joined)</button>
            </div>
        `).join('');
    } catch (e) { console.error(e); }
}

export async function joinEvent(id) {
    try {
        await apiCall('/join_event', 'POST', { event_id: id });
        showToast('Successfully joined the event!');
        fetchEvents();
    } catch (e) { console.error(e); }
}

