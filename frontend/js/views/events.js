// --- views/events.js ---

import { state, API_URL } from '../core/state.js';
import { apiCall, getCookie } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo } from '../core/utils.js';

// ─── Mock enrichment data (until backend supports these fields) ───────────────
const EVENT_CATEGORIES = ['Hackathon', 'Workshop', 'Seminar', 'Competition', 'Webinar', 'Networking', 'Tech Talk', 'Cultural'];
const CATEGORY_ICONS = { Hackathon: 'fa-code', Workshop: 'fa-tools', Seminar: 'fa-chalkboard-teacher', Competition: 'fa-trophy', Webinar: 'fa-video', Networking: 'fa-users', 'Tech Talk': 'fa-microphone', Cultural: 'fa-theater-masks' };
const CATEGORY_COLORS = { Hackathon: '#6366f1', Workshop: '#10b981', Seminar: '#f59e0b', Competition: '#ef4444', Webinar: '#3b82f6', Networking: '#8b5cf6', 'Tech Talk': '#06b6d4', Cultural: '#f472b6' };
const BANNER_GRADIENTS = [
    '#1e293b',
    '#0f172a',
    '#111827',
    '#1f2937',
    '#18181b',
    '#27272a'
];

let allEvents = [];
let filteredEvents = [];
let savedEvents = new Set(JSON.parse(localStorage.getItem('saved_events') || '[]'));
let activeCategory = 'All';
let activeView = 'discover'; // 'discover' | 'detail' | 'create'
let selectedEvent = null;
let searchQuery = '';

function enrichEvent(ev, idx) {
    const cats = EVENT_CATEGORIES;
    const cat = cats[idx % cats.length];
    const color = CATEGORY_COLORS[cat];
    const now = new Date();
    const eventDate = ev.date ? new Date(ev.date) : new Date(now.getTime() + (idx * 3 + 1) * 86400000);
    const regDeadline = new Date(eventDate.getTime() - 2 * 86400000);
    const isCompleted = eventDate < now;
    const isLive = !isCompleted && Math.abs(eventDate - now) < 3600000;
    const isClosingSoon = !isCompleted && regDeadline - now < 86400000 * 2 && regDeadline > now;
    const maxSeats = 50 + (idx * 23) % 200;
    const registered = ev.participants || 0;
    const seatsLeft = Math.max(0, maxSeats - registered);
    const isFull = seatsLeft === 0;

    return {
        ...ev,
        category: cat,
        color,
        gradient: BANNER_GRADIENTS[idx % BANNER_GRADIENTS.length],
        eventDate,
        regDeadline,
        isCompleted,
        isLive,
        isClosingSoon,
        isFull,
        maxSeats,
        seatsLeft,
        mode: idx % 3 === 0 ? 'Offline' : 'Online',
        venue: idx % 3 === 0 ? 'Main Auditorium, Block A' : 'Google Meet / Zoom',
        difficulty: ['Beginner', 'Intermediate', 'Advanced'][idx % 3],
        prize: idx % 2 === 0 ? `₹${(idx + 1) * 5000}` : null,
        hasCertificate: true,
        teamSize: [1, '2-4', '3-5'][idx % 3],
    };
}

export function renderEvents() {
    return `
    <div id="events-root" style="min-height: 100%;">
        ${renderDiscoverView()}
    </div>
    `;
}

function renderDiscoverView() {
    const canCreate = true;

    return `
    <div style="max-width: 1280px; margin: 0 auto; padding: 0 var(--space-4) var(--space-8);">
        <!-- Hero Header -->
        <div style="background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #06b6d4 100%); border-radius: var(--radius-2xl); padding: var(--space-10) var(--space-8); margin-bottom: var(--space-8); position: relative; overflow: hidden;">
            <div style="position:absolute;top:0;right:0;width:400px;height:100%;background: url('data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 400 300%22><circle cx=%22300%22 cy=%22100%22 r=%22120%22 fill=%22rgba(255,255,255,0.05)%22/><circle cx=%22350%22 cy=%22250%22 r=%2280%22 fill=%22rgba(255,255,255,0.05)%22/></svg>') right center/cover no-repeat; pointer-events:none;"></div>
            <div class="flex justify-between items-center flex-wrap gap-4">
                <div>
                    <div style="display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,0.15);border-radius:20px;padding:4px 14px;margin-bottom:var(--space-3);">
                        <span style="width:8px;height:8px;background:#34d399;border-radius:50%;animation:pulse 2s infinite;"></span>
                        <span style="font-size:12px;font-weight:600;color:#fff;">LIVE EVENTS NOW</span>
                    </div>
                    <h1 style="font-size:32px;font-weight:800;color:#fff;margin:0 0 8px;">Discover Campus Events</h1>
                    <p style="color:rgba(255,255,255,0.8);margin:0;font-size:15px;">Hackathons, workshops, seminars & more — all in one place</p>
                </div>
                <div class="flex gap-3">
                    ${canCreate ? `<button class="btn" onclick="openCreateEvent()" style="background:rgba(255,255,255,0.2);color:#fff;border:1.5px solid rgba(255,255,255,0.4);backdrop-filter:blur(8px);font-weight:600;"><i class="fas fa-plus mr-2"></i>Create Event</button>` : ''}
                    <button class="btn" onclick="showToast('Calendar sync coming soon!','info')" style="background:rgba(255,255,255,0.1);color:#fff;border:1.5px solid rgba(255,255,255,0.3);">
                        <i class="fas fa-calendar-plus mr-2"></i>My Events
                    </button>
                </div>
            </div>
        </div>

        <!-- Search + Filters -->
        <div class="card mb-6" style="padding: var(--space-5);">
            <div style="display:grid;grid-template-columns:1fr auto auto auto;gap:var(--space-3);align-items:center;">
                <div style="position:relative;">
                    <i class="fas fa-search" style="position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--text-tertiary);"></i>
                    <input type="text" id="event-search" placeholder="Search events, topics, organizers..." style="width:100%;padding:10px 14px 10px 40px;border:1.5px solid var(--border-subtle);border-radius:var(--radius-lg);background:var(--bg-surface-2);color:var(--text-primary);font-size:14px;transition:border-color 0.2s;box-sizing:border-box;" onfocus="this.style.borderColor='var(--brand-400)'" onblur="this.style.borderColor='var(--border-subtle)'" oninput="filterEventsBySearch(this.value)">
                </div>
                <select id="filter-mode" onchange="applyEventFilters()" style="padding:10px 14px;border:1.5px solid var(--border-subtle);border-radius:var(--radius-lg);background:var(--bg-surface-2);color:var(--text-primary);font-size:13px;cursor:pointer;">
                    <option value="">All Modes</option>
                    <option value="Online">Online</option>
                    <option value="Offline">Offline</option>
                </select>
                <select id="filter-difficulty" onchange="applyEventFilters()" style="padding:10px 14px;border:1.5px solid var(--border-subtle);border-radius:var(--radius-lg);background:var(--bg-surface-2);color:var(--text-primary);font-size:13px;cursor:pointer;">
                    <option value="">All Levels</option>
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                </select>
                <select id="filter-status" onchange="applyEventFilters()" style="padding:10px 14px;border:1.5px solid var(--border-subtle);border-radius:var(--radius-lg);background:var(--bg-surface-2);color:var(--text-primary);font-size:13px;cursor:pointer;">
                    <option value="">All Status</option>
                    <option value="open">Open</option>
                    <option value="closing_soon">Closing Soon</option>
                    <option value="completed">Completed</option>
                </select>
            </div>
        </div>

        <!-- Category Pills -->
        <div style="display:flex;gap:var(--space-2);margin-bottom:var(--space-6);overflow-x:auto;padding-bottom:4px;scrollbar-width:none;">
            ${['All', ...EVENT_CATEGORIES].map(cat => {
                const icon = cat === 'All' ? 'fa-globe' : (CATEGORY_ICONS[cat] || 'fa-star');
                const color = CATEGORY_COLORS[cat] || 'var(--brand-500)';
                return `<button onclick="filterByCategory('${cat}')" id="cat-btn-${cat.replace(/\s/g,'_')}"
                    style="display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border-radius:20px;border:1.5px solid ${cat === 'All' ? 'var(--brand-500)' : 'var(--border-subtle)'};background:${cat === 'All' ? 'var(--brand-500)' : 'var(--bg-surface)'};color:${cat === 'All' ? '#fff' : 'var(--text-secondary)'};font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer;transition:all 0.2s;">
                    <i class="fas ${icon}" style="font-size:11px;"></i>${cat}
                </button>`;
            }).join('')}
        </div>

        <!-- Events Grid -->
        <div id="events-main">
            <div style="text-align:center;padding:var(--space-12);">
                <i class="fas fa-circle-notch fa-spin" style="font-size:32px;color:var(--brand-500);"></i>
                <p style="margin-top:var(--space-4);color:var(--text-secondary);">Loading events...</p>
            </div>
        </div>
    </div>
    `;
}

function renderEventGrid(events) {
    if (events.length === 0) {
        return `
        <div style="text-align:center;padding:var(--space-16);">
            <div style="font-size:56px;margin-bottom:var(--space-4);opacity:0.3;">📅</div>
            <h3 style="font-weight:600;margin:0;">No upcoming events available.</h3>
            <p style="color:var(--text-secondary);margin-top:var(--space-2);margin-bottom:var(--space-4);">Be the first to host an event for the community!</p>
            <button class="btn btn-primary" onclick="window.openCreateEvent()"><i class="fas fa-plus mr-2"></i>Create Event</button>
        </div>`;
    }

    // Split into sections
    const featured = events.slice(0, 3);
    const rest = events.slice(3);

    return `
    <!-- Featured Carousel -->
    ${featured.length > 0 ? `
    <div style="margin-bottom:var(--space-8);">
        <div class="flex justify-between items-center mb-4">
            <h2 style="font-size:18px;font-weight:700;margin:0;"><i class="fas fa-star" style="color:#f59e0b;margin-right:8px;"></i>Featured Events</h2>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:var(--space-5);">
            ${featured.map(ev => buildEventCard(ev, true)).join('')}
        </div>
    </div>` : ''}

    <!-- All Events -->
    ${rest.length > 0 ? `
    <div>
        <div class="flex justify-between items-center mb-4">
            <h2 style="font-size:18px;font-weight:700;margin:0;"><i class="fas fa-calendar-alt" style="color:var(--brand-500);margin-right:8px;"></i>All Events <span style="font-size:13px;color:var(--text-tertiary);font-weight:400;">(${rest.length})</span></h2>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:var(--space-5);">
            ${rest.map(ev => buildEventCard(ev, false)).join('')}
        </div>
    </div>` : ''}
    `;
}

function buildEventCard(ev, featured = false) {
    const isSaved = savedEvents.has(ev.id);
    const statusBadge = ev.isLive
        ? `<span style="background:#ef4444;color:#fff;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;display:flex;align-items:center;gap:4px;"><span style="width:6px;height:6px;background:#fff;border-radius:50%;animation:pulse 1s infinite;"></span>LIVE</span>`
        : ev.isCompleted
        ? `<span style="background:#6b7280;color:#fff;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;">ENDED</span>`
        : ev.isFull
        ? `<span style="background:#f59e0b;color:#fff;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;">FULL</span>`
        : ev.isClosingSoon
        ? `<span style="background:#f97316;color:#fff;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;">CLOSING SOON</span>`
        : `<span style="background:#10b981;color:#fff;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;">OPEN</span>`;

    const modeIcon = ev.mode === 'Online' ? 'fa-video' : 'fa-map-marker-alt';
    const modeColor = ev.mode === 'Online' ? '#3b82f6' : '#10b981';
    const tags = ev.tags ? ev.tags.split(',').slice(0,3) : [];

    const dateStr = ev.eventDate instanceof Date && !isNaN(ev.eventDate)
        ? ev.eventDate.toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })
        : (ev.date || 'TBD');

    return `
    <div class="event-card" id="ecard-${ev.id}" onclick="openEventDetail(${ev.id})"
        style="background:var(--bg-surface);border-radius:var(--radius-xl);overflow:hidden;border:1px solid var(--border-subtle);cursor:pointer;transition:transform 0.25s,box-shadow 0.25s;position:relative;"
        onmouseover="this.style.transform='translateY(-4px)';this.style.boxShadow='var(--shadow-xl)'"
        onmouseout="this.style.transform='translateY(0)';this.style.boxShadow='none'">

        <!-- Banner -->
        <div style="height:${featured?'160px':'130px'};background:${ev.gradient};position:relative;display:flex;align-items:flex-end;padding:var(--space-3);">
            <!-- Category badge -->
            <div style="position:absolute;top:var(--space-3);left:var(--space-3);background:rgba(0,0,0,0.4);backdrop-filter:blur(4px);color:#fff;padding:4px 10px;border-radius:20px;font-size:11px;font-weight:700;display:flex;align-items:center;gap:5px;">
                <i class="fas ${CATEGORY_ICONS[ev.category] || 'fa-star'}" style="font-size:10px;"></i>${ev.category}
            </div>
            <!-- Status -->
            <div style="position:absolute;top:var(--space-3);right:var(--space-3);">${statusBadge}</div>
            <!-- Save button -->
            <button onclick="event.stopPropagation();toggleSaveEvent(${ev.id},this)" id="save-btn-${ev.id}"
                style="position:absolute;bottom:var(--space-3);right:var(--space-3);background:rgba(0,0,0,0.4);backdrop-filter:blur(4px);border:none;color:${isSaved?'#fbbf24':'#fff'};width:32px;height:32px;border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform 0.2s;"
                onmouseover="this.style.transform='scale(1.2)'" onmouseout="this.style.transform='scale(1)'">
                <i class="${isSaved?'fas':'far'} fa-bookmark" style="font-size:13px;"></i>
            </button>
            <!-- Prize badge -->
            ${ev.prize ? `<div style="background:rgba(0,0,0,0.5);backdrop-filter:blur(4px);color:#fbbf24;padding:4px 10px;border-radius:20px;font-size:11px;font-weight:700;"><i class="fas fa-trophy mr-1"></i>Prize: ${ev.prize}</div>` : ''}
        </div>

        <!-- Content -->
        <div style="padding:var(--space-4);">
            <h3 style="font-size:15px;font-weight:700;color:var(--text-primary);margin:0 0 6px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${ev.title}</h3>
            <p style="font-size:13px;color:var(--text-secondary);margin:0 0 12px;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${ev.description}</p>

            <!-- Meta row -->
            <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
                <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);">
                    <i class="fas fa-calendar-alt" style="color:var(--brand-500);width:14px;text-align:center;"></i>
                    <span>${dateStr}</span>
                    <span style="margin-left:4px;padding:1px 6px;background:var(--bg-surface-2);border-radius:4px;font-size:10px;color:var(--text-tertiary);">${ev.difficulty}</span>
                </div>
                <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);">
                    <i class="fas ${modeIcon}" style="color:${modeColor};width:14px;text-align:center;"></i>
                    <span>${ev.mode} · ${ev.venue}</span>
                </div>
                <div style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--text-secondary);">
                    <i class="fas fa-user" style="color:var(--text-tertiary);width:14px;text-align:center;"></i>
                    <span>by <strong style="color:var(--text-primary);">${ev.creator_name || 'CampusConnect'}</strong></span>
                </div>
            </div>

            <!-- Seats progress bar -->
            <div style="margin-bottom:12px;">
                <div style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-secondary);margin-bottom:4px;">
                    <span>${ev.participants} registered</span>
                    <span style="color:${ev.seatsLeft < 10 ? '#ef4444' : 'var(--text-tertiary)'};">${ev.seatsLeft > 0 ? ev.seatsLeft + ' seats left' : 'Full'}</span>
                </div>
                <div style="height:4px;background:var(--bg-surface-2);border-radius:2px;overflow:hidden;">
                    <div style="height:100%;background:${ev.seatsLeft < 10 ? '#ef4444' : 'var(--brand-500)'};width:${Math.min(100, (ev.participants/ev.maxSeats)*100)}%;border-radius:2px;transition:width 0.5s ease;"></div>
                </div>
            </div>

            <!-- Tags -->
            ${tags.length > 0 ? `<div style="display:flex;flex-wrap:wrap;gap:4px;margin-bottom:12px;">
                ${tags.map(t => `<span style="background:var(--bg-surface-2);border:1px solid var(--border-subtle);color:var(--brand-600);padding:2px 8px;border-radius:20px;font-size:10px;font-weight:600;">${t.trim()}</span>`).join('')}
                ${ev.hasCertificate ? `<span style="background:#d1fae5;border:1px solid #a7f3d0;color:#065f46;padding:2px 8px;border-radius:20px;font-size:10px;font-weight:600;"><i class="fas fa-certificate mr-1"></i>Certificate</span>` : ''}
            </div>` : ''}

            <!-- Action Row -->
            <div class="flex gap-2">
                <button onclick="event.stopPropagation();handleToggleEvent(${ev.id})" id="reg-btn-${ev.id}"
                    style="flex:1;padding:9px;border-radius:var(--radius-md);border:none;background:${ev.user_has_joined ? '#fee2e2' : 'var(--brand-500)'};color:${ev.user_has_joined ? '#ef4444' : '#fff'};font-size:13px;font-weight:700;cursor:pointer;transition:all 0.2s;"
                    onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'">
                    ${ev.isCompleted ? 'View Details' : ev.user_has_joined ? '<i class="fas fa-times mr-1"></i>Cancel' : '<i class="fas fa-ticket-alt mr-1"></i>Register'}
                </button>
                <button onclick="event.stopPropagation();shareEvent('${ev.title.replace(/'/g,"\\'")}', ${ev.id})"
                    style="padding:9px 12px;border-radius:var(--radius-md);border:1.5px solid var(--border-subtle);background:var(--bg-surface);color:var(--text-secondary);cursor:pointer;transition:all 0.2s;font-size:13px;"
                    onmouseover="this.style.borderColor='var(--brand-400)';this.style.color='var(--brand-500)'" onmouseout="this.style.borderColor='var(--border-subtle)';this.style.color='var(--text-secondary)'">
                    <i class="fas fa-share-alt"></i>
                </button>
            </div>
        </div>
    </div>`;
}

function renderEventDetail(ev) {
    const dateStr = ev.eventDate instanceof Date && !isNaN(ev.eventDate)
        ? ev.eventDate.toLocaleDateString('en-IN', { weekday:'long', day:'numeric', month:'long', year:'numeric' })
        : (ev.date || 'TBD');
    const regDeadlineStr = ev.regDeadline instanceof Date && !isNaN(ev.regDeadline)
        ? ev.regDeadline.toLocaleDateString('en-IN', { day:'numeric', month:'short' })
        : 'Soon';

    const countdown = getCountdown(ev.eventDate);
    // Removed fakeParticipants mock array for real data loading

    return `
    <div style="max-width:1100px;margin:0 auto;padding:0 var(--space-4) var(--space-8);">
        <!-- Back Button -->
        <button onclick="backToEvents()" style="display:inline-flex;align-items:center;gap:8px;padding:8px 16px;border-radius:var(--radius-md);border:1.5px solid var(--border-subtle);background:var(--bg-surface);color:var(--text-secondary);cursor:pointer;margin-bottom:var(--space-5);font-size:13px;font-weight:600;transition:all 0.2s;" onmouseover="this.style.color='var(--brand-500)';this.style.borderColor='var(--brand-400)'" onmouseout="this.style.color='var(--text-secondary)';this.style.borderColor='var(--border-subtle)'">
            <i class="fas fa-arrow-left"></i> Back to Events
        </button>

        <div style="display:grid;grid-template-columns:1fr 360px;gap:var(--space-6);align-items:start;">
            <!-- LEFT Main Content -->
            <div>
                <!-- Banner -->
                <div style="height:280px;background:${ev.gradient};border-radius:var(--radius-xl);margin-bottom:var(--space-5);position:relative;display:flex;align-items:flex-end;padding:var(--space-6);">
                    <div style="position:absolute;top:var(--space-4);left:var(--space-4);background:rgba(0,0,0,0.4);backdrop-filter:blur(6px);color:#fff;padding:5px 12px;border-radius:20px;font-size:12px;font-weight:700;display:flex;align-items:center;gap:6px;">
                        <i class="fas ${CATEGORY_ICONS[ev.category]||'fa-star'}"></i>${ev.category}
                    </div>
                    ${ev.prize ? `<div style="position:absolute;top:var(--space-4);right:var(--space-4);background:rgba(0,0,0,0.5);color:#fbbf24;padding:5px 12px;border-radius:20px;font-size:12px;font-weight:700;backdrop-filter:blur(6px);">🏆 Prize: ${ev.prize}</div>` : ''}
                    <div style="color:#fff;">
                        <h1 style="font-size:26px;font-weight:800;margin:0 0 4px;text-shadow:0 2px 8px rgba(0,0,0,0.3);">${ev.title}</h1>
                        <p style="opacity:0.8;margin:0;font-size:14px;">Organized by <strong>${ev.creator_name || 'CampusConnect'}</strong></p>
                    </div>
                </div>

                <!-- Description -->
                <div class="card mb-5" style="padding:var(--space-6);">
                    <h3 style="font-size:16px;font-weight:700;margin:0 0 var(--space-4);border-bottom:1px solid var(--border-subtle);padding-bottom:var(--space-3);">About This Event</h3>
                    <p style="font-size:14px;line-height:1.8;color:var(--text-secondary);white-space:pre-wrap;">${ev.description}</p>
                    <div style="margin-top:var(--space-4);display:flex;flex-wrap:wrap;gap:var(--space-3);">
                        ${[
                            ['fa-clock','Duration','2 Days'],
                            ['fa-users','Team Size',ev.teamSize === 1 ? 'Individual' : ev.teamSize+' members'],
                            ['fa-signal','Level',ev.difficulty],
                            ['fa-certificate','Certificate',ev.hasCertificate ? 'Yes':'No'],
                        ].map(([icon,label,val]) => `
                        <div style="background:var(--bg-surface-2);border-radius:var(--radius-md);padding:10px 16px;display:flex;align-items:center;gap:10px;">
                            <i class="fas ${icon}" style="color:var(--brand-500);font-size:16px;"></i>
                            <div><div style="font-size:10px;color:var(--text-tertiary);font-weight:600;text-transform:uppercase;letter-spacing:0.05em;">${label}</div><div style="font-size:14px;font-weight:700;color:var(--text-primary);">${val}</div></div>
                        </div>`).join('')}
                    </div>
                </div>

                <!-- Agenda -->
                <div class="card mb-5" style="padding:var(--space-6);">
                    <h3 style="font-size:16px;font-weight:700;margin:0 0 var(--space-5);border-bottom:1px solid var(--border-subtle);padding-bottom:var(--space-3);">Agenda / Schedule</h3>
                    <div style="position:relative;padding-left:var(--space-8);">
                        ${[
                            ['9:00 AM','Registration & Check-in','All participants register at the venue and get their kits.'],
                            ['10:00 AM','Opening Ceremony','Welcome address, keynote speech, and theme reveal.'],
                            ['11:00 AM','Hacking / Workshop Begins','Teams start working on their projects.'],
                            ['1:00 PM','Lunch Break','Networking over lunch with mentors and sponsors.'],
                            ['6:00 PM','Mentoring Sessions','1-on-1 sessions with industry experts.'],
                            ['10:00 PM','Submission Deadline','Final project submissions due.'],
                            ['11:00 AM','Presentations & Judging','Teams present to the judging panel.'],
                            ['2:00 PM','Closing & Awards','Prize distribution and closing ceremony.'],
                        ].map(([time,title,desc],i) => `
                        <div style="position:relative;margin-bottom:var(--space-5);">
                            <div style="position:absolute;left:-32px;top:2px;width:16px;height:16px;border-radius:50%;background:${i===0?'var(--brand-500)':'var(--bg-surface-2)'};border:2px solid ${i===0?'var(--brand-500)':'var(--border-subtle)'}; display:flex;align-items:center;justify-content:center;">
                                ${i===0?'<div style="width:6px;height:6px;background:#fff;border-radius:50%;"></div>':''}
                            </div>
                            ${i < 7 ? `<div style="position:absolute;left:-25px;top:18px;width:2px;height:calc(100% + 8px);background:var(--border-subtle);"></div>` : ''}
                            <div style="font-size:11px;font-weight:700;color:var(--brand-500);margin-bottom:2px;">${time}</div>
                            <div style="font-size:14px;font-weight:700;color:var(--text-primary);">${title}</div>
                            <div style="font-size:13px;color:var(--text-secondary);margin-top:2px;">${desc}</div>
                        </div>`).join('')}
                    </div>
                </div>

                <!-- Participants Preview -->
                <div class="card mb-5" style="padding:var(--space-6);">
                    <div class="flex justify-between items-center mb-4">
                        <h3 style="font-size:16px;font-weight:700;margin:0;">Registered Participants <span style="color:var(--text-tertiary);font-weight:400;font-size:13px;">(${ev.participants} total)</span></h3>
                    </div>
                    <div style="display:flex;gap:var(--space-3);flex-wrap:wrap;">
                        <div style="color:var(--text-tertiary);font-size:13px;font-style:italic;">
                            No participants registered yet. Be the first!
                        </div>
                    </div>
                </div>

                <!-- FAQs -->
                <div class="card" style="padding:var(--space-6);">
                    <h3 style="font-size:16px;font-weight:700;margin:0 0 var(--space-4);border-bottom:1px solid var(--border-subtle);padding-bottom:var(--space-3);">FAQs</h3>
                    ${[
                        ['Who can participate?','All enrolled students from any college can participate.'],
                        ['Is it free to participate?','Yes, participation is completely free.'],
                        ['Will certificates be provided?','Yes, all registered participants will receive e-certificates.'],
                        ['Can I participate solo?','Depends on the event type. Check team size details above.'],
                    ].map(([q,a]) => `
                    <details style="border-bottom:1px solid var(--border-subtle);padding:var(--space-3) 0;" class="faq-item">
                        <summary style="font-size:14px;font-weight:600;cursor:pointer;color:var(--text-primary);list-style:none;display:flex;justify-content:space-between;align-items:center;">
                            ${q} <i class="fas fa-chevron-down" style="font-size:11px;color:var(--text-tertiary);transition:transform 0.2s;"></i>
                        </summary>
                        <p style="font-size:13px;color:var(--text-secondary);margin:var(--space-2) 0 0;line-height:1.6;">${a}</p>
                    </details>`).join('')}
                </div>
            </div>

            <!-- RIGHT Sidebar -->
            <div>
                <!-- Registration Card -->
                <div class="card mb-4" style="padding:var(--space-6);position:sticky;top:80px;">
                    ${!ev.isCompleted ? `
                    <!-- Countdown -->
                    <div style="background:linear-gradient(135deg,var(--brand-50),var(--brand-100));border:1px solid var(--brand-200);border-radius:var(--radius-lg);padding:var(--space-4);margin-bottom:var(--space-4);text-align:center;" id="countdown-container">
                        <div style="font-size:11px;font-weight:700;color:var(--brand-600);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:var(--space-2);">Event starts in</div>
                        <div id="countdown-timer" style="display:flex;gap:var(--space-3);justify-content:center;">
                            ${['days','hrs','min','sec'].map(u => `<div style="text-align:center;"><div id="cd-${u}" style="font-size:24px;font-weight:800;color:var(--brand-600);">--</div><div style="font-size:10px;color:var(--brand-500);text-transform:uppercase;">${u}</div></div>`).join('')}
                        </div>
                    </div>` : ''}

                    <div style="display:flex;flex-direction:column;gap:var(--space-3);margin-bottom:var(--space-5);">
                        ${[
                            ['fa-calendar-alt','Date',dateStr],
                            ['fa-clock','Time','10:00 AM – 8:00 PM'],
                            ['fa-map-marker-alt','Venue',ev.venue],
                            ['fa-calendar-times','Reg. Deadline',regDeadlineStr],
                            ['fa-users','Participants',`${ev.participants} / ${ev.maxSeats}`],
                        ].map(([icon,label,val]) => `
                        <div style="display:flex;gap:10px;align-items:flex-start;">
                            <i class="fas ${icon}" style="color:var(--brand-500);width:16px;margin-top:2px;"></i>
                            <div><div style="font-size:11px;color:var(--text-tertiary);font-weight:600;">${label}</div><div style="font-size:13px;color:var(--text-primary);font-weight:600;">${val}</div></div>
                        </div>`).join('')}
                    </div>

                    <!-- Seats bar -->
                    <div style="margin-bottom:var(--space-4);">
                        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-secondary);margin-bottom:6px;">
                            <span>${ev.participants} registered</span>
                            <span style="color:${ev.seatsLeft<10?'#ef4444':'var(--text-tertiary)'};">${ev.seatsLeft} seats left</span>
                        </div>
                        <div style="height:8px;background:var(--bg-surface-2);border-radius:4px;overflow:hidden;">
                            <div style="height:100%;background:${ev.seatsLeft<10?'#ef4444':'var(--brand-500)'};width:${Math.min(100,(ev.participants/ev.maxSeats)*100)}%;border-radius:4px;"></div>
                        </div>
                    </div>

                    ${!ev.isCompleted ? `
                    <button onclick="handleToggleEvent(${ev.id})" id="detail-reg-btn-${ev.id}"
                        style="width:100%;padding:12px;border-radius:var(--radius-md);border:none;background:${ev.user_has_joined?'#fee2e2':'var(--brand-500)'};color:${ev.user_has_joined?'#ef4444':'#fff'};font-size:15px;font-weight:700;cursor:pointer;transition:all 0.2s;margin-bottom:var(--space-3);"
                        onmouseover="this.style.opacity='0.85'" onmouseout="this.style.opacity='1'">
                        ${ev.isFull && !ev.user_has_joined ? '<i class="fas fa-list mr-2"></i>Join Waitlist' : ev.user_has_joined ? '<i class="fas fa-times mr-2"></i>Cancel Registration' : '<i class="fas fa-ticket-alt mr-2"></i>Register Now — FREE'}
                    </button>

                    <button onclick="shareEvent('${ev.title.replace(/'/g,"\\'")}', ${ev.id})" style="width:100%;padding:10px;border-radius:var(--radius-md);border:1.5px solid var(--border-subtle);background:transparent;color:var(--text-secondary);font-size:13px;font-weight:600;cursor:pointer;transition:all 0.2s;display:flex;align-items:center;justify-content:center;gap:6px;" onmouseover="this.style.borderColor='var(--brand-400)';this.style.color='var(--brand-500)'" onmouseout="this.style.borderColor='var(--border-subtle)';this.style.color='var(--text-secondary)'">
                        <i class="fas fa-share-alt"></i> Share Event
                    </button>
                    ` : `<div style="padding:12px;border-radius:var(--radius-md);background:#f3f4f6;color:var(--text-secondary);text-align:center;font-size:14px;font-weight:600;">This event has ended</div>`}
                </div>

                <!-- Organizer Card -->
                <div class="card" style="padding:var(--space-5);">
                    <h4 style="font-size:14px;font-weight:700;margin:0 0 var(--space-3);">Organized By</h4>
                    <div class="flex gap-3 items-center">
                        <div style="width:48px;height:48px;border-radius:50%;background:var(--brand-gradient);display:flex;align-items:center;justify-content:center;color:#fff;font-size:20px;font-weight:700;flex-shrink:0;">${(ev.creator_name||'C')[0]}</div>
                        <div>
                            <div style="font-size:14px;font-weight:700;color:var(--text-primary);">${ev.creator_name || 'CampusConnect'}</div>
                            <div style="font-size:12px;color:var(--text-secondary);">Event Organizer</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>`;
}

function renderCreateEventModal() {
    return `
    <div id="modal-backdrop" style="position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,0.6);backdrop-filter:blur(6px);z-index:998;" onclick="toggleEventModal()"></div>
    <div id="event-modal" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:999;width:90%;max-width:620px;max-height:90vh;overflow-y:auto;background:var(--bg-surface);border-radius:var(--radius-xl);padding:var(--space-6);box-shadow:var(--shadow-xl);">
        <div class="flex justify-between items-center mb-6">
            <h2 style="font-size:20px;font-weight:800;margin:0;"><i class="fas fa-calendar-plus text-brand-500 mr-2"></i>Create New Event</h2>
            <button onclick="toggleEventModal()" style="background:none;border:none;cursor:pointer;color:var(--text-secondary);font-size:20px;"><i class="fas fa-times"></i></button>
        </div>
        <form onsubmit="handleCreateEvent(event)" style="display:flex;flex-direction:column;gap:var(--space-4);">
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:var(--space-4);">
                <div class="form-group m-0" style="grid-column:1/-1;">
                    <label class="form-label">Event Title *</label>
                    <input type="text" id="event-title" class="form-input m-0" placeholder="e.g. HackFest 2026 – 24hr Hackathon" required>
                </div>
                <div class="form-group m-0">
                    <label class="form-label">Category *</label>
                    <select id="event-category" class="form-input m-0">
                        ${EVENT_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group m-0">
                    <label class="form-label">Mode *</label>
                    <select id="event-mode" class="form-input m-0">
                        <option value="Online">Online</option>
                        <option value="Offline">Offline</option>
                        <option value="Hybrid">Hybrid</option>
                    </select>
                </div>
                <div class="form-group m-0">
                    <label class="form-label">Event Date *</label>
                    <input type="date" id="event-date" class="form-input m-0" required>
                </div>
                <div class="form-group m-0">
                    <label class="form-label">Registration Deadline</label>
                    <input type="date" id="event-reg-deadline" class="form-input m-0">
                </div>
                <div class="form-group m-0">
                    <label class="form-label">Max Participants</label>
                    <input type="number" id="event-max-participants" class="form-input m-0" placeholder="e.g. 100" min="1">
                </div>
                <div class="form-group m-0">
                    <label class="form-label">Prize Pool <span style="font-size:11px;color:var(--text-tertiary);">(optional)</span></label>
                    <input type="text" id="event-prize" class="form-input m-0" placeholder="e.g. ₹50,000">
                </div>
                <div class="form-group m-0" style="grid-column:1/-1;">
                    <label class="form-label">Venue / Meeting Link</label>
                    <input type="text" id="event-venue" class="form-input m-0" placeholder="e.g. Main Auditorium / meet.google.com/xxx">
                </div>
                <div class="form-group m-0" style="grid-column:1/-1;">
                    <label class="form-label">Description *</label>
                    <textarea id="event-desc" rows="4" class="form-input m-0" style="resize:vertical;" placeholder="Describe your event, goals, eligibility, and what participants will gain..." required></textarea>
                </div>
                <div class="form-group m-0" style="grid-column:1/-1;">
                    <label class="form-label">Tags <span style="font-size:11px;color:var(--text-tertiary);">(comma separated)</span></label>
                    <input type="text" id="event-tags" class="form-input m-0" placeholder="e.g. AI, Machine Learning, Open Source">
                </div>
            </div>
            <div style="display:flex;align-items:center;gap:10px;">
                <input type="checkbox" id="event-certificate" style="width:16px;height:16px;cursor:pointer;">
                <label for="event-certificate" style="font-size:13px;font-weight:600;color:var(--text-primary);cursor:pointer;">Provide participation certificate</label>
            </div>
            <div class="flex gap-3 mt-2">
                <button type="button" onclick="toggleEventModal()" class="btn btn-outline" style="flex:1;">Cancel</button>
                <button type="submit" class="btn btn-primary" style="flex:2;"><i class="fas fa-rocket mr-2"></i>Publish Event</button>
            </div>
        </form>
    </div>`;
}

function getCountdown(targetDate) {
    const now = new Date();
    const diff = targetDate - now;
    if (diff <= 0) return null;
    return {
        days: Math.floor(diff / 86400000),
        hrs: Math.floor((diff % 86400000) / 3600000),
        min: Math.floor((diff % 3600000) / 60000),
        sec: Math.floor((diff % 60000) / 1000),
    };
}

// ─── Exported functions ───────────────────────────────────────────────────────

export function toggleEventModal() {
    const existing = document.getElementById('event-modal');
    if (existing) {
        existing.remove();
        const bd = document.getElementById('modal-backdrop');
        if (bd) bd.remove();
    } else {
        document.body.insertAdjacentHTML('beforeend', renderCreateEventModal());
    }
}

export async function handleCreateEvent(e) {
    e.preventDefault();
    const body = {
        title: document.getElementById('event-title').value,
        date: document.getElementById('event-date').value,
        description: document.getElementById('event-desc').value,
        tags: document.getElementById('event-tags').value,
    };
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true; btn.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Creating...';
    try {
        await apiCall('/create_event', 'POST', body);
        showToast('🎉 Event created and published!', 'success');
        toggleEventModal();
        fetchEvents();
    } catch (err) {
        showToast(err.message || 'Failed to create event.', 'error');
    } finally {
        btn.disabled = false; btn.innerHTML = '<i class="fas fa-rocket mr-2"></i>Publish Event';
    }
}

export async function fetchEvents() {
    try {
        const data = await apiCall('/events');
        allEvents = data.events.map((ev, idx) => enrichEvent(ev, idx));
        filteredEvents = [...allEvents];
        renderCurrentFilter();
    } catch (e) { console.error(e); }
}

export async function toggleEvent(id) {
    try {
        const res = await apiCall('/toggle_event_join', 'POST', { event_id: id });
        showToast(res.joined ? '🎉 Registered! See you there!' : 'Registration cancelled.', 'success');
        fetchEvents();
    } catch (e) { console.error(e); }
}

// ─── Global helper functions ──────────────────────────────────────────────────

window.openEventDetail = function(id) {
    const ev = allEvents.find(e => e.id === id);
    if (!ev) return;
    selectedEvent = ev;
    const root = document.getElementById('events-root');
    root.innerHTML = renderEventDetail(ev);
    startCountdown(ev.eventDate);
};

window.backToEvents = function() {
    const root = document.getElementById('events-root');
    root.innerHTML = renderDiscoverView();
    fetchEvents();
};

window.openCreateEvent = function() { toggleEventModal(); };

window.handleToggleEvent = async function(id) {
    try {
        const res = await apiCall('/toggle_event_join', 'POST', { event_id: id });
        const ev = allEvents.find(e => e.id === id);
        if (ev) ev.user_has_joined = res.joined;
        showToast(res.joined ? '🎉 Registered! See you there!' : 'Registration cancelled.', 'success');
        // Update button states without full reload
        const cardBtn = document.getElementById(`reg-btn-${id}`);
        const detailBtn = document.getElementById(`detail-reg-btn-${id}`);
        const label = res.joined ? '<i class="fas fa-times mr-1"></i>Cancel' : '<i class="fas fa-ticket-alt mr-1"></i>Register';
        if (cardBtn) { cardBtn.innerHTML = label; cardBtn.style.background = res.joined ? '#fee2e2':'var(--brand-500)'; cardBtn.style.color = res.joined ? '#ef4444':'#fff'; }
        if (detailBtn) { detailBtn.innerHTML = res.joined ? '<i class="fas fa-times mr-2"></i>Cancel Registration' : '<i class="fas fa-ticket-alt mr-2"></i>Register Now — FREE'; detailBtn.style.background = res.joined ? '#fee2e2':'var(--brand-500)'; detailBtn.style.color = res.joined ? '#ef4444':'#fff'; }
    } catch (e) { console.error(e); }
};

window.toggleSaveEvent = function(id, btn) {
    if (savedEvents.has(id)) {
        savedEvents.delete(id);
        btn.innerHTML = '<i class="far fa-bookmark" style="font-size:13px;"></i>';
        btn.style.color = '#fff';
        showToast('Removed from saved', 'info');
    } else {
        savedEvents.add(id);
        btn.innerHTML = '<i class="fas fa-bookmark" style="font-size:13px;"></i>';
        btn.style.color = '#fbbf24';
        showToast('Event saved! ✓', 'success');
    }
    localStorage.setItem('saved_events', JSON.stringify([...savedEvents]));
};

window.shareEvent = function(title, id) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(`Check out "${title}" on CampusConnect! — ${window.location.origin}/#events`);
        showToast('Event link copied to clipboard 📋', 'success');
    } else {
        showToast(`Share: "${title}"`, 'info');
    }
};

window.filterByCategory = function(cat) {
    activeCategory = cat;
    document.querySelectorAll('[id^="cat-btn-"]').forEach(btn => {
        const isCat = btn.id === `cat-btn-${cat.replace(/\s/g,'_')}`;
        btn.style.background = isCat ? 'var(--brand-500)' : 'var(--bg-surface)';
        btn.style.color = isCat ? '#fff' : 'var(--text-secondary)';
        btn.style.borderColor = isCat ? 'var(--brand-500)' : 'var(--border-subtle)';
    });
    applyEventFilters();
};

window.filterEventsBySearch = function(q) {
    searchQuery = q.toLowerCase();
    applyEventFilters();
};

window.applyEventFilters = function() {
    const mode = document.getElementById('filter-mode')?.value || '';
    const diff = document.getElementById('filter-difficulty')?.value || '';
    const status = document.getElementById('filter-status')?.value || '';

    filteredEvents = allEvents.filter(ev => {
        if (activeCategory !== 'All' && ev.category !== activeCategory) return false;
        if (mode && ev.mode !== mode) return false;
        if (diff && ev.difficulty !== diff) return false;
        if (status === 'open' && (ev.isCompleted || ev.isFull)) return false;
        if (status === 'closing_soon' && !ev.isClosingSoon) return false;
        if (status === 'completed' && !ev.isCompleted) return false;
        if (searchQuery && !ev.title.toLowerCase().includes(searchQuery) && !ev.description.toLowerCase().includes(searchQuery)) return false;
        return true;
    });
    renderCurrentFilter();
};

function renderCurrentFilter() {
    const main = document.getElementById('events-main');
    if (main) main.innerHTML = renderEventGrid(filteredEvents);
}

function startCountdown(target) {
    if (!target || target < new Date()) return;
    const update = () => {
        const cd = getCountdown(target);
        if (!cd) return;
        ['days','hrs','min','sec'].forEach(u => {
            const el = document.getElementById(`cd-${u}`);
            if (el) el.textContent = String(cd[u]).padStart(2,'0');
        });
    };
    update();
    window._countdownInterval = setInterval(update, 1000);
}
