// ─── views/chat.js — CampusConnect Messaging Platform ───────────────────────
// Inspired by Slack, Discord, Microsoft Teams, WhatsApp Web, LinkedIn Messaging

import { state, API_URL } from '../core/state.js';
import { apiCall, getCookie } from '../core/api.js';
import { showToast, formatTimeAgo } from '../core/utils.js';
import { navigate } from '../core/router.js';
import { socket } from '../core/socket.js';

// ─── Module State ─────────────────────────────────────────────────────────────
let rawChatList = [];
let typingTimeout = null;
let currentChatCursor = null;
let activeSection = 'all';   // 'all' | 'unread' | 'groups' | 'channels' | 'mentions'
let currentConvType = null;  // 'dm' | 'group' | 'channel' | 'ai'
let currentConvId = null;
let replyingTo = null;       // { msgId, content, senderName }
let editingMsgId = null;
let messageReactions = {};   // { msgId: { emoji: count } }
let pinnedMessages = [];
let isDND = false;
let mutedConvs = new Set();
let styleInjected = false;

// Removed mock data arrays and profiles for backend integration
const EMOJI_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '💯', '👏', '🚀', '✅', '🙌'];

// ─── CSS Injection ────────────────────────────────────────────────────────────
function injectChatStyles() {
    if (styleInjected) return;
    styleInjected = true;
    const style = document.createElement('style');
    style.id = 'chat-module-styles';
    style.textContent = `
    /* ── Chat Root Layout ── */
    #chat-root {
        height: 100%;
        display: flex;
        overflow: hidden;
        background: var(--bg-surface);
        font-family: 'Inter', sans-serif;
    }

    /* ── Workspace Sidebar ── */
    #chat-sidebar {
        width: 260px;
        min-width: 260px;
        background: var(--bg-surface-2); border-right: 1px solid var(--border-subtle);
        display: flex;
        flex-direction: column;
        border-radius: 0;
        overflow: hidden;
        flex-shrink: 0;
    }
    .chat-sidebar-scroll {
        flex: 1;
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: var(--border-subtle) transparent;
    }
    .chat-sidebar-scroll::-webkit-scrollbar { width: 4px; }
    .chat-sidebar-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 2px; }

    .sidebar-section-btn {
        width: 100%;
        text-align: left;
        display: flex;
        justify-content: space-between;
        align-items: center;
        background: none;
        border: none;
        color: var(--text-tertiary);
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        padding: 6px 8px;
        border-radius: 6px;
        cursor: pointer;
        transition: all 0.15s;
    }
    .sidebar-section-btn:hover { color: var(--text-primary); background: var(--bg-surface); }

    .conv-item {
        display: flex;
        gap: 10px;
        align-items: center;
        padding: 7px 20px;
        cursor: pointer;
        border-radius: 6px;
        margin: 1px 8px;
        transition: background 0.15s;
    }
    .conv-item:hover { background: var(--bg-surface); }
    .conv-item.active { background: var(--bg-surface); }

    /* ── Filter Tabs ── */
    .filter-tabs {
        display: flex;
        gap: 4px;
        padding: 10px 16px 8px;
        border-bottom: 1px solid var(--border-subtle);
        background: var(--bg-surface);
        flex-shrink: 0;
    }
    .filter-tab {
        padding: 5px 12px;
        border-radius: 20px;
        border: 1px solid var(--border-subtle);
        background: none;
        color: var(--text-tertiary);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.15s;
        white-space: nowrap;
    }
    .filter-tab:hover { background: var(--bg-surface-2); color: var(--text-primary); }
    .filter-tab.active { background: var(--brand-500); color: #fff; border-color: var(--brand-500); }

    /* ── Message Bubbles ── */
    .msg-row {
        display: flex;
        gap: 8px;
        align-items: flex-end;
        padding: 1px 20px;
        position: relative;
        transition: background 0.1s;
    }
    .msg-row:hover { background: var(--bg-surface-2); }
    .msg-row.first-in-group { margin-top: 10px; }

    .msg-bubble {
        max-width: 68%;
        display: flex;
        flex-direction: column;
    }
    .msg-bubble-inner {
        padding: 10px 14px;
        border-radius: 16px;
        word-break: break-word;
        font-size: 14px;
        line-height: 1.55;
        position: relative;
    }
    .msg-bubble-inner.mine {
        background: linear-gradient(135deg, #6366f1, #8b5cf6);
        color: #fff;
        border-radius: 18px 18px 4px 18px;
    }
    .msg-bubble-inner.theirs {
        background: var(--bg-surface-2);
        color: var(--text-primary);
        border: 1px solid var(--border-subtle);
        border-radius: 18px 18px 18px 4px;
    }
    .msg-bubble-inner.mine a { color: #c4b5fd; }
    .msg-bubble-inner.theirs a { color: var(--brand-500); }

    /* ── Message Actions ── */
    .msg-actions-bar {
        display: none;
        gap: 2px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: 10px;
        padding: 4px;
        box-shadow: var(--shadow-md);
        position: absolute;
        top: -14px;
        z-index: 20;
        white-space: nowrap;
    }
    .msg-row:hover .msg-actions-bar { display: flex; }
    .msg-action-btn {
        background: none;
        border: none;
        font-size: 14px;
        cursor: pointer;
        padding: 4px 6px;
        border-radius: 6px;
        transition: background 0.15s;
        color: var(--text-secondary);
        display: flex;
        align-items: center;
        gap: 4px;
        font-size: 12px;
    }
    .msg-action-btn:hover { background: var(--bg-surface-2); color: var(--brand-500); }

    /* ── Reactions ── */
    .reaction-bar { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 4px; }
    .reaction-pill {
        background: var(--bg-surface-2);
        border: 1px solid var(--border-subtle);
        border-radius: 12px;
        padding: 2px 8px;
        font-size: 13px;
        cursor: pointer;
        transition: all 0.15s;
        display: flex;
        align-items: center;
        gap: 4px;
        color: var(--text-secondary);
        font-weight: 600;
    }
    .reaction-pill:hover { background: var(--brand-50); border-color: var(--brand-300); }
    .reaction-pill.mine { background: var(--brand-50); border-color: var(--brand-300); color: var(--brand-600); }

    /* ── Emoji Picker ── */
    .emoji-picker-popup {
        position: absolute;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: 12px;
        padding: 8px;
        box-shadow: var(--shadow-md);
        z-index: 100;
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        width: 220px;
    }
    .emoji-picker-popup button {
        background: none;
        border: none;
        font-size: 20px;
        cursor: pointer;
        padding: 4px;
        border-radius: 6px;
        transition: all 0.1s;
        line-height: 1;
    }
    .emoji-picker-popup button:hover { background: var(--bg-surface-2); transform: scale(1.3); }

    /* ── Reply Preview ── */
    #reply-preview-bar {
        padding: 8px 20px;
        display: flex;
        align-items: center;
        gap: 10px;
        background: var(--bg-surface-2);
        border-top: 1px solid var(--border-subtle);
        border-left: 3px solid var(--brand-500);
        margin: 0 20px 0;
        border-radius: 8px;
        font-size: 13px;
    }
    .reply-quote {
        flex: 1;
        color: var(--text-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }
    .reply-quote strong { color: var(--brand-500); }

    /* ── Reply-in-bubble ── */
    .reply-reference {
        background: rgba(0,0,0,0.08);
        border-left: 3px solid rgba(255,255,255,0.5);
        border-radius: 6px;
        padding: 6px 10px;
        margin-bottom: 6px;
        font-size: 12px;
        opacity: 0.85;
    }
    .msg-bubble-inner.theirs .reply-reference {
        background: var(--bg-surface);
        border-left-color: var(--brand-400);
    }

    /* ── Typing Indicator ── */
    .typing-dots { display: flex; gap: 4px; align-items: center; }
    .typing-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--brand-400);
        animation: typingBounce 1.2s infinite;
    }
    .typing-dot:nth-child(2) { animation-delay: 0.15s; }
    .typing-dot:nth-child(3) { animation-delay: 0.3s; }
    @keyframes typingBounce {
        0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
        30% { transform: translateY(-6px); opacity: 1; }
    }

    /* ── Online Presence ── */
    .presence-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        border: 2px solid var(--bg-surface);
        position: absolute;
        bottom: 0;
        right: 0;
    }
    .presence-dot.online  { background: #34d399; box-shadow: 0 0 0 2px rgba(52,211,153,0.3); }
    .presence-dot.away    { background: #f59e0b; }
    .presence-dot.offline { background: #6b7280; }

    /* ── File Preview Card ── */
    .file-card {
        display: flex;
        align-items: center;
        gap: 10px;
        background: rgba(0,0,0,0.08);
        border: 1px solid rgba(255,255,255,0.15);
        border-radius: 10px;
        padding: 10px 14px;
        margin-top: 6px;
        cursor: pointer;
        transition: background 0.15s;
        max-width: 260px;
    }
    .file-card:hover { background: rgba(0,0,0,0.15); }
    .file-card.theirs {
        background: var(--bg-surface);
        border-color: var(--border-subtle);
    }
    .file-icon { font-size: 24px; }
    .file-card-info { flex: 1; min-width: 0; }
    .file-card-name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .file-card-size { font-size: 11px; opacity: 0.6; margin-top: 1px; }

    /* ── Poll Card ── */
    .poll-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: 12px;
        padding: 14px;
        margin-top: 6px;
        max-width: 300px;
    }
    .poll-option {
        margin-bottom: 8px;
        cursor: pointer;
    }
    .poll-bar-wrap {
        background: var(--bg-surface-2);
        border-radius: 6px;
        height: 28px;
        position: relative;
        overflow: hidden;
        display: flex;
        align-items: center;
        padding: 0 10px;
        border: 1px solid var(--border-subtle);
        transition: border-color 0.15s;
    }
    .poll-bar-wrap:hover { border-color: var(--brand-300); }
    .poll-bar-fill {
        position: absolute;
        left: 0; top: 0; bottom: 0;
        background: linear-gradient(90deg, rgba(99,102,241,0.2), rgba(139,92,246,0.2));
        border-radius: 6px;
        transition: width 0.4s var(--ease);
    }
    .poll-bar-label { position: relative; z-index: 1; font-size: 13px; font-weight: 500; flex: 1; }
    .poll-bar-pct { position: relative; z-index: 1; font-size: 11px; font-weight: 700; color: var(--brand-600); }

    /* ── Code Block in message ── */
    .msg-code-block {
        background: #1e1e2e;
        color: #cdd6f4;
        border-radius: 8px;
        padding: 10px 14px;
        font-family: 'JetBrains Mono', 'Fira Code', monospace;
        font-size: 12px;
        line-height: 1.6;
        overflow-x: auto;
        margin-top: 6px;
        max-width: 320px;
    }

    /* ── Date Divider ── */
    .date-divider {
        display: flex;
        align-items: center;
        gap: 12px;
        margin: 16px 20px;
        color: var(--text-tertiary);
        font-size: 11px;
        font-weight: 700;
    }
    .date-divider::before, .date-divider::after {
        content: '';
        flex: 1;
        height: 1px;
        background: var(--border-subtle);
    }

    /* ── Read Receipt ── */
    .read-receipt { font-size: 10px; color: var(--brand-400); }
    .read-receipt.seen { color: #34d399; }

    /* ── Channel/Group Welcome ── */
    .conv-welcome {
        padding: 32px 20px 24px;
        text-align: center;
        border-bottom: 1px solid var(--border-subtle);
        margin-bottom: 12px;
    }

    /* ── Call Modal ── */
    .call-modal-overlay {
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,0.7);
        backdrop-filter: blur(8px);
        z-index: 1000;
        display: flex;
        align-items: center;
        justify-content: center;
        animation: fadeInOverlay 0.2s ease;
    }
    @keyframes fadeInOverlay { from { opacity: 0; } to { opacity: 1; } }
    .call-modal-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-xl);
        padding: 40px;
        text-align: center;
        max-width: 360px;
        width: 90%;
        box-shadow: var(--shadow-md);
        animation: scaleIn 0.2s var(--ease-spring);
    }
    @keyframes scaleIn { from { transform: scale(0.85); opacity: 0; } to { transform: scale(1); opacity: 1; } }

    /* ── Group Create Modal ── */
    .create-group-modal {
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,0.6);
        backdrop-filter: blur(6px);
        z-index: 1000;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .create-group-card {
        background: var(--bg-surface);
        border-radius: var(--radius-xl);
        padding: 32px;
        width: 440px;
        max-width: 90vw;
        box-shadow: var(--shadow-md);
        animation: scaleIn 0.2s var(--ease-spring);
    }

    /* ── AI Summary Pill ── */
    .ai-summary-btn {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 5px 12px;
        border-radius: 20px;
        background: linear-gradient(135deg, rgba(99,102,241,0.15), rgba(139,92,246,0.15));
        border: 1px solid rgba(139,92,246,0.3);
        color: #8b5cf6;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
    }
    .ai-summary-btn:hover { background: linear-gradient(135deg, rgba(99,102,241,0.25), rgba(139,92,246,0.25)); }

    /* ── Drag & Drop Zone ── */
    #chat-window.drag-over {
        background: rgba(99,102,241,0.05);
        border: 2px dashed var(--brand-300);
    }

    /* ── Input Toolbar ── */
    .input-toolbar {
        display: flex;
        gap: 2px;
        padding: 8px 0 6px;
        border-bottom: 1px solid var(--border-subtle);
        margin-bottom: 8px;
        flex-wrap: wrap;
    }
    .toolbar-btn {
        background: none;
        border: none;
        color: var(--text-tertiary);
        width: 30px;
        height: 30px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 12px;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: all 0.15s;
    }
    .toolbar-btn:hover { background: var(--bg-surface-2); color: var(--brand-500); }
    .toolbar-divider { width: 1px; background: var(--border-subtle); margin: 5px 4px; }

    /* ── Mention chip in bubble ── */
    .mention-tag { color: #818cf8; font-weight: 600; }
    .mention-tag.mine { color: #c4b5fd; }

    /* ── Details Panel ── */
    #chat-details-panel { border-left: 1px solid var(--border-subtle); }
    .details-tab-btn {
        flex: 1;
        padding: 10px;
        border: none;
        background: none;
        color: var(--text-tertiary);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        border-bottom: 2px solid transparent;
        transition: all 0.15s;
    }
    .details-tab-btn.active { color: var(--brand-500); border-bottom-color: var(--brand-500); }
    .details-tab-btn:hover:not(.active) { color: var(--text-primary); }

    /* ── Shared Media Grid ── */
    .media-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 3px; }
    .media-thumb {
        aspect-ratio: 1;
        border-radius: 6px;
        background: var(--bg-surface-2);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 20px;
        cursor: pointer;
        transition: transform 0.15s;
        overflow: hidden;
    }
    .media-thumb:hover { transform: scale(1.05); }

    /* ── Scroll fade at top ── */
    #chat-window { position: relative; }

    /* ── Unread banner ── */
    .unread-banner {
        background: var(--brand-50);
        border: 1px solid var(--brand-100);
        color: var(--brand-700);
        text-align: center;
        padding: 6px;
        font-size: 12px;
        font-weight: 600;
        margin: 8px 20px;
        border-radius: 8px;
    }

    /* ── Pinned message bar ── */
    .pinned-bar {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 16px;
        background: rgba(99,102,241,0.06);
        border-bottom: 1px solid rgba(99,102,241,0.15);
        font-size: 12px;
        color: var(--text-secondary);
        cursor: pointer;
        flex-shrink: 0;
    }
    .pinned-bar:hover { background: rgba(99,102,241,0.12); }

    /* ── AI Stream animation ── */
    @keyframes aiStream {
        from { opacity: 0; transform: translateX(-4px); }
        to { opacity: 1; transform: translateX(0); }
    }
    .ai-word { animation: aiStream 0.1s ease forwards; display: inline; }

    /* ── Message timestamp on hover ── */
    .msg-time { font-size: 10px; color: var(--text-tertiary); margin-top: 3px; display: flex; align-items: center; gap: 4px; }

    /* ── Smart replies ── */
    .smart-reply-chip {
        background: var(--brand-50);
        border: 1px solid var(--brand-100);
        color: var(--brand-700);
        padding: 5px 14px;
        border-radius: 20px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.15s;
    }
    .smart-reply-chip:hover { background: var(--brand-100); transform: translateY(-1px); }

    /* ── Announcement message style ── */
    .announcement-bubble {
        background: linear-gradient(135deg, rgba(245,158,11,0.1), rgba(251,191,36,0.1));
        border: 1px solid rgba(245,158,11,0.3);
        border-radius: 12px;
        padding: 14px 16px;
        margin: 8px 20px;
        font-size: 14px;
    }

    /* ── Empty state ── */
    .chat-empty-state {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 16px;
        color: var(--text-tertiary);
        padding: 40px;
        text-align: center;
    }
    .chat-empty-icon {
        width: 80px;
        height: 80px;
        border-radius: 50%;
        background: linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.1));
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 36px;
    }

    /* ── Status badge ── */
    .status-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 8px;
        border-radius: 20px;
        font-size: 11px;
        font-weight: 600;
    }
    .status-badge.online  { background: #d1fae5; color: #065f46; }
    .status-badge.away    { background: #fef3c7; color: #92400e; }
    .status-badge.offline { background: var(--bg-surface-2); color: var(--text-tertiary); }
    `;
    document.head.appendChild(style);
}

// ─── New Message Modal Logic ──────────────────────────────────────────────────
window.openNewMessageModal = () => {
    let modal = document.getElementById('new-message-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'new-message-modal';
        modal.className = 'call-modal-overlay';
        modal.innerHTML = `
            <div class="call-modal-card" style="width: 400px; max-width: 90vw; padding: 24px; text-align: left;">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px;">
                    <h3 style="margin:0; font-size: 18px; font-weight: 700; color: var(--text-primary);">Start a Conversation</h3>
                    <button onclick="document.getElementById('new-message-modal').style.display='none'" style="background:none; border:none; font-size: 16px; color: var(--text-tertiary); cursor: pointer;"><i class="fas fa-times"></i></button>
                </div>
                <div style="position:relative; margin-bottom: 16px;">
                    <i class="fas fa-search" style="position:absolute; left: 14px; top: 12px; color: var(--text-tertiary); font-size: 14px;"></i>
                    <input type="text" id="new-message-search" placeholder="Search for people..." 
                        style="width: 100%; padding: 10px 14px 10px 40px; border-radius: 8px; border: 1px solid var(--border-subtle); background: var(--bg-surface-2); color: var(--text-primary); font-size: 14px; outline: none; box-sizing: border-box;"
                        oninput="window.handleNewMessageSearch(event)">
                </div>
                <div id="new-message-results" style="max-height: 300px; overflow-y: auto; display:flex; flex-direction: column; gap: 8px;">
                    <div style="text-align:center; padding: 20px; color: var(--text-tertiary); font-size: 13px;">Type a name to search</div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }
    document.getElementById('new-message-search').value = '';
    document.getElementById('new-message-results').innerHTML = '<div style="text-align:center; padding: 20px; color: var(--text-tertiary); font-size: 13px;">Type a name to search</div>';
    modal.style.display = 'flex';
    setTimeout(() => document.getElementById('new-message-search').focus(), 100);
};

window.handleNewMessageSearch = async (e) => {
    const query = e.target.value.trim();
    const container = document.getElementById('new-message-results');
    if (!query) {
        container.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--text-tertiary); font-size: 13px;">Type a name to search</div>';
        return;
    }
    container.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--text-tertiary); font-size: 13px;"><i class="fas fa-spinner fa-spin"></i> Searching...</div>';
    
    try {
        const res = await window.apiCall(`/search?q=${encodeURIComponent(query)}&type=users`);
        const users = res.results.users || [];
        if (users.length === 0) {
            container.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--text-tertiary); font-size: 13px;">No users found</div>';
            return;
        }
        
        container.innerHTML = users.map(u => {
            if (u.id === state.currentUser.id) return ''; // Skip self
            const avatar = u.profile_photo ? 'http://localhost:5000' + u.profile_photo : `https://ui-avatars.com/api/?name=${encodeURIComponent(u.name)}&background=6366f1&color=fff&size=64&bold=true`;
            return `
            <div onclick="window.startNewChat(${u.id}, '${u.name.replace(/'/g,"\\'")}', '${u.profile_photo || ''}')" style="display:flex; align-items:center; gap: 12px; padding: 10px; border-radius: 8px; cursor: pointer; transition: background 0.15s;" onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='transparent'">
                <img src="${avatar}" style="width:40px; height:40px; border-radius:50%; object-fit:cover;">
                <div>
                    <div style="font-size: 14px; font-weight: 600; color: var(--text-primary);">${u.name}</div>
                    <div style="font-size: 12px; color: var(--text-tertiary);">${u.branch || 'Student'}</div>
                </div>
            </div>`;
        }).join('');
    } catch (err) {
        container.innerHTML = '<div style="text-align:center; padding: 20px; color: var(--danger-500); font-size: 13px;">Error searching users</div>';
    }
};

window.startNewChat = (id, name, avatar) => {
    document.getElementById('new-message-modal').style.display = 'none';
    window.selectChatUser(id, name, avatar);
};

// ─── Main Render ──────────────────────────────────────────────────────────────
export function renderChat() {
    injectChatStyles();

    // ── Fix container layout so chat fills correctly ──
    const appEl = document.getElementById('app');
    if (appEl) {
        appEl.style.padding = '0';
        appEl.style.margin = '0';
        appEl.style.maxWidth = 'none';
        appEl.style.overflow = 'hidden';
        appEl.style.animation = 'none';
        appEl.style.height = 'calc(100vh - 76px)';
        appEl.style.minHeight = '0';
        appEl.style.flex = '1';
        appEl.style.display = 'flex';
        appEl.style.flexDirection = 'column';
    }
    const mainEl = document.querySelector('.main-content');
    if (mainEl) {
        mainEl.style.overflow = 'hidden';
        mainEl.style.display = 'flex';
        mainEl.style.flexDirection = 'column';
    }

    return `
    <div id="chat-root">

        <!-- ══════════ PANEL 1: Workspace Sidebar ══════════ -->
        <div id="chat-sidebar">

            <!-- Workspace Header -->
            <div style="padding:14px 16px 10px; border-bottom:1px solid var(--border-subtle); flex-shrink:0;">
                <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                    <div>
                        <div style="font-size:15px; font-weight:800; color:var(--text-primary); letter-spacing:-0.02em;">CampusConnect</div>
                        <div style="font-size:11px; color: var(--text-tertiary); display:flex; align-items:center; gap:5px; margin-top:1px;">
                            <span style="width:7px;height:7px;background:#34d399;border-radius:50%;display:inline-block;box-shadow:0 0 6px #34d399;"></span>
                            ${state.currentUser?.name?.split(' ')[0] || 'You'} · Active
                        </div>
                    </div>
                    <div style="display:flex;gap:6px;">
                        <button onclick="window.toggleDND()" id="dnd-btn" title="Do Not Disturb"
                            style="background:var(--bg-surface);border:none;color:var(--text-secondary);width:28px;height:28px;border-radius:6px;cursor:pointer;font-size:12px;display:flex;align-items:center;justify-content:center;transition:all 0.15s;">
                            <i class="fas fa-bell"></i>
                        </button>
                        <button onclick="showToast('Workspace settings coming soon','info')"
                            style="background:var(--bg-surface);border:none;color:var(--text-secondary);width:28px;height:28px;border-radius:6px;cursor:pointer;font-size:12px;display:flex;align-items:center;justify-content:center;transition:all 0.15s;">
                            <i class="fas fa-cog"></i>
                        </button>
                    </div>
                </div>
                <!-- Search -->
                <div style="background:var(--bg-surface);border-radius:8px;padding:7px 10px;display:flex;align-items:center;gap:7px;border:1px solid var(--border-subtle);transition:all 0.2s;" id="sidebar-search-wrap">
                    <i class="fas fa-search" style="color:var(--text-tertiary);font-size:11px;flex-shrink:0;"></i>
                    <input type="text" id="chat-search-input" placeholder="Search conversations..."
                        style="background:none;border:none;color:var(--text-primary);font-size:13px;outline:none;width:100%;font-family:inherit;"
                        oninput="window.filterChats(event)"
                        onfocus="document.getElementById('sidebar-search-wrap').style.background='rgba(255,255,255,0.18)'"
                        onblur="document.getElementById('sidebar-search-wrap').style.background='rgba(255,255,255,0.1)'">
                </div>
            </div>

            <!-- Scrollable list area -->
            <div class="chat-sidebar-scroll">

                <!-- Pinned / Favorites -->
                <div style="padding:10px 12px 4px;">
                    <div class="sidebar-section-btn" style="cursor:default;margin-bottom:4px;">
                        <span><i class="fas fa-thumbtack" style="margin-right:6px;font-size:10px;"></i>Pinned</span>
                    </div>
                    <div class="conv-item" onclick="window.openAIChat()" id="ai-sidebar-btn"
                        style="background:rgba(99,102,241,0.2);border:1px solid rgba(99,102,241,0.35);border-radius:8px;padding:8px 10px;margin:0 0 2px;">
                        <div style="width:32px;height:32px;background:linear-gradient(135deg,#6366f1,#8b5cf6);border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;">✨</div>
                        <div style="flex:1;min-width:0;">
                            <div style="color:var(--text-primary);font-size:13px;font-weight:700;">AI Assistant</div>
                            <div style="color: var(--text-tertiary);font-size:10px;">Smart replies · Summaries · Tasks</div>
                        </div>
                        <span style="width:8px;height:8px;background:#34d399;border-radius:50%;flex-shrink:0;box-shadow:0 0 6px #34d399;"></span>
                    </div>
                </div>

                <!-- Online Now -->
                <div style="padding:6px 12px 6px;">
                    <div class="sidebar-section-btn" style="cursor:default;margin-bottom:6px;">
                        <span><i class="fas fa-circle text-success-500" style="margin-right:6px;font-size:8px;"></i>Online Now</span>
                    </div>
                    <div style="display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;scrollbar-width:none;" id="online-avatars-row">
                        <span style="font-size:11px;color:var(--text-tertiary);">Loading...</span>
                    </div>
                </div>

                <!-- Direct Messages -->
                <div style="padding:8px 12px 2px;">
                    <div style="display:flex;align-items:center;justify-content:space-between;">
                        <button class="sidebar-section-btn" onclick="window.switchSidebarSection('dms')">
                            <span><i class="fas fa-comment-alt" style="margin-right:6px;font-size:10px;"></i>Direct Messages</span>
                            <i class="fas fa-chevron-down" style="font-size:8px;"></i>
                        </button>
                        <button onclick="window.openNewMessageModal()" style="background:none;border:none;color:var(--text-tertiary);cursor:pointer;font-size:16px;padding:0 4px;line-height:1;transition:color 0.15s;" onmouseover="this.style.color='rgba(255,255,255,0.9)'" onmouseout="this.style.color='rgba(255,255,255,0.4)'">+</button>
                    </div>
                </div>
                <div id="dm-list-sidebar">
                    <div style="padding:6px 20px;color:var(--text-tertiary);font-size:12px;display:flex;align-items:center;gap:6px;">
                        <i class="fas fa-spinner fa-spin" style="font-size:10px;"></i> Loading...
                    </div>
                </div>

                </div>

                <!-- Bottom spacer -->
                <div style="height:60px;"></div>
            </div>
        </div>

        <!-- ══════════ PANEL 2: Chat Window ══════════ -->
        <div style="flex:1;display:flex;flex-direction:column;min-width:0;background:var(--bg-surface);overflow:hidden;position:relative;">

            <!-- Global Empty State -->
            <div id="panel2-empty-state" style="position:absolute;inset:0;background:var(--bg-surface);display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:50;">
                <div style="width:100px;height:100px;border-radius:50%;background:linear-gradient(135deg, rgba(99,102,241,0.1), rgba(139,92,246,0.1));display:flex;align-items:center;justify-content:center;margin-bottom:24px;">
                    <i class="fas fa-paper-plane" style="font-size:40px;color:var(--brand-500);background:linear-gradient(135deg,#6366f1,#8b5cf6);-webkit-background-clip:text;-webkit-text-fill-color:transparent;"></i>
                </div>
                <h2 style="font-size:22px;font-weight:800;color:var(--text-primary);margin:0 0 10px;letter-spacing:-0.02em;">Your Messages</h2>
                <p style="color:var(--text-secondary);font-size:14px;text-align:center;max-width:320px;margin:0 0 24px;line-height:1.5;">Send private photos and messages to a friend or group, or chat with our AI assistant.</p>
                <button class="btn btn-primary" onclick="window.navigate('people')" style="padding:10px 24px;border-radius:30px;font-size:14px;font-weight:600;box-shadow:0 4px 12px rgba(99,102,241,0.25);transition:all 0.2s;">Start a Conversation</button>
            </div>

            <!-- Chat Header -->
            <div id="chat-header" style="display:none;padding:0 16px;border-bottom:1px solid var(--border-subtle);align-items:center;justify-content:space-between;min-height:64px;background:var(--bg-surface);flex-shrink:0;">
                <div style="display:flex;align-items:center;gap:10px;color:var(--text-tertiary);">
                    <div style="width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,rgba(99,102,241,0.1),rgba(139,92,246,0.1));display:flex;align-items:center;justify-content:center;font-size:20px;opacity:0.4;">💬</div>
                    <div>
                        <div style="font-size:14px;font-weight:600;color:var(--text-secondary);">Select a conversation</div>
                        <div style="font-size:12px;color:var(--text-tertiary);">Choose a DM, group, or channel to start messaging</div>
                    </div>
                </div>
            </div>

            <!-- Filter Tabs -->
            <div class="filter-tabs" id="chat-filter-tabs" style="display:none;">
                <button class="filter-tab active" id="tab-all"      onclick="window.switchFilter('all')">All</button>
                <button class="filter-tab"        id="tab-unread"   onclick="window.switchFilter('unread')"><i class="fas fa-circle" style="font-size:7px;margin-right:4px;color:#ef4444;"></i>Unread</button>
                <button class="filter-tab"        id="tab-mentions" onclick="window.switchFilter('mentions')"><i class="fas fa-at" style="font-size:10px;margin-right:3px;"></i>Mentions</button>
                <button class="filter-tab"        id="tab-threads"  onclick="window.switchFilter('threads')">Threads</button>
                <button class="filter-tab"        id="tab-saved"    onclick="window.switchFilter('saved')">Saved</button>
            </div>

            <!-- Pinned Message Bar (hidden by default) -->
            <div id="pinned-bar" class="pinned-bar" style="display:none;" onclick="showToast('Viewing pinned messages','info')">
                <i class="fas fa-thumbtack" style="color:var(--brand-500);font-size:12px;"></i>
                <div style="flex:1;font-size:12px;"><strong id="pinned-bar-text">1 pinned message</strong> — click to view all</div>
                <button onclick="event.stopPropagation();document.getElementById('pinned-bar').style.display='none'" style="background:none;border:none;color:var(--text-tertiary);cursor:pointer;font-size:12px;"><i class="fas fa-times"></i></button>
            </div>

            <!-- Message Area -->
            <div id="chat-window" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;scroll-behavior:smooth;padding:8px 0;"
                ondragover="event.preventDefault();this.classList.add('drag-over')"
                ondragleave="this.classList.remove('drag-over')"
                ondrop="window.handleDrop(event)">
            </div>

            <!-- Typing Indicator -->
            <div id="typing-indicator" style="display:none;padding:4px 20px 2px;align-items:center;gap:8px;">
                <div class="typing-dots">
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                </div>
                <span id="typing-text" style="font-size:12px;color:var(--text-tertiary);font-style:italic;">someone is typing...</span>
            </div>

            <!-- Reply Preview Bar -->
            <div id="reply-preview-bar" style="display:none;margin:0 20px;">
                <i class="fas fa-reply" style="color:var(--brand-500);font-size:12px;"></i>
                <div class="reply-quote"><strong id="reply-sender-name"></strong>: <span id="reply-content-preview"></span></div>
                <button onclick="window.cancelReply()" style="background:none;border:none;color:var(--text-tertiary);cursor:pointer;font-size:14px;padding:0 4px;"><i class="fas fa-times"></i></button>
            </div>

            <!-- Input Area -->
            <div id="chat-form-container" style="display:none;padding:8px 16px 14px;border-top:1px solid var(--border-subtle);background:var(--bg-surface);flex-shrink:0;">

                <!-- Formatting Toolbar -->
                <div class="input-toolbar">
                    <button class="toolbar-btn" title="Bold" onclick="window.wrapText('**','**')"><i class="fas fa-bold"></i></button>
                    <button class="toolbar-btn" title="Italic" onclick="window.wrapText('_','_')"><i class="fas fa-italic"></i></button>
                    <button class="toolbar-btn" title="Strikethrough" onclick="window.wrapText('~~','~~')"><i class="fas fa-strikethrough"></i></button>
                    <button class="toolbar-btn" title="Code" onclick="window.wrapText('\`','\`')"><i class="fas fa-code"></i></button>
                    <button class="toolbar-btn" title="Code Block" onclick="window.wrapText('\`\`\`\n','\n\`\`\`')"><i class="fas fa-file-code"></i></button>
                    <button class="toolbar-btn" title="Link" onclick="showToast('Insert link: paste URL in message','info')"><i class="fas fa-link"></i></button>
                    <div class="toolbar-divider"></div>
                    <button class="toolbar-btn" title="Ordered List" onclick="window.insertList('1. ')"><i class="fas fa-list-ol"></i></button>
                    <button class="toolbar-btn" title="Bullet List" onclick="window.insertList('• ')"><i class="fas fa-list-ul"></i></button>
                    <div class="toolbar-divider"></div>
                    <button class="toolbar-btn" title="Emoji" onclick="window.toggleInputEmoji()"><i class="fas fa-smile"></i></button>
                    <button class="toolbar-btn" title="Create Poll" onclick="window.openCreatePoll()"><i class="fas fa-poll"></i></button>
                    <div class="toolbar-divider"></div>
                    <label class="toolbar-btn" title="Attach File" style="cursor:pointer;">
                        <i class="fas fa-paperclip"></i>
                        <input type="file" style="display:none" onchange="window.handleFileAttach(event)" multiple>
                    </label>
                    <label class="toolbar-btn" title="Send Image/Video" style="cursor:pointer;">
                        <i class="fas fa-image"></i>
                        <input type="file" accept="image/*,video/*" style="display:none" onchange="window.handleMediaAttach(event)" multiple>
                    </label>
                    <button class="toolbar-btn" title="Schedule Message" onclick="showToast('Schedule message coming soon!','info')"><i class="fas fa-clock"></i></button>
                    <div class="toolbar-divider"></div>
                    <button class="toolbar-btn" title="AI Smart Reply ✨" onclick="window.getAISmartReply()" style="color:#8b5cf6;">✨</button>
                </div>

                <!-- Emoji Picker for Input -->
                <div id="input-emoji-picker" style="display:none;position:absolute;z-index:50;" class="emoji-picker-popup">
                    ${EMOJI_REACTIONS.concat(['😀','😂','🥰','😎','🤔','🙏','💪','✨','🎯','📌','⚡','🌟']).map(e =>
                        `<button onclick="window.insertEmoji('${e}')">${e}</button>`
                    ).join('')}
                </div>

                <!-- Text Input Row -->
                <form id="chat-form" onsubmit="window.handleSendMessage(event)" style="display:flex;gap:8px;align-items:flex-end;">
                    <div id="chat-input-wrap" style="flex:1;background:var(--bg-surface-2);border:1.5px solid var(--border-subtle);border-radius:14px;padding:10px 14px;transition:border-color 0.2s;"
                        onfocusin="this.style.borderColor='var(--brand-300)'"
                        onfocusout="this.style.borderColor='var(--border-subtle)'">
                        <textarea id="chat-input" rows="1"
                            placeholder="Message... (Enter to send, Shift+Enter for new line)"
                            style="width:100%;background:none;border:none;outline:none;color:var(--text-primary);font-size:14px;font-family:inherit;resize:none;line-height:1.5;max-height:150px;overflow-y:auto;display:block;"
                            oninput="window.autoResizeTextarea(this);window.handleTyping();"
                            onkeydown="window.handleChatKey(event)"></textarea>
                    </div>
                    <button type="button" title="Voice Message" onclick="window.startVoiceMessage()"
                        style="width:42px;height:42px;border-radius:12px;border:1.5px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-tertiary);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;transition:all 0.2s;"
                        onmouseover="this.style.color='#ef4444';this.style.borderColor='#ef4444'" onmouseout="this.style.color='var(--text-tertiary)';this.style.borderColor='var(--border-subtle)'">
                        <i class="fas fa-microphone"></i>
                    </button>
                    <button type="submit" id="send-btn" title="Send (Enter)"
                        style="width:42px;height:42px;border-radius:12px;border:none;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:var(--text-primary);cursor:pointer;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0;transition:all 0.2s;box-shadow:0 4px 12px rgba(99,102,241,0.35);"
                        onmouseover="this.style.transform='scale(1.08)';this.style.boxShadow='0 6px 16px rgba(99,102,241,0.5)'"
                        onmouseout="this.style.transform='scale(1)';this.style.boxShadow='0 4px 12px rgba(99,102,241,0.35)'">
                        <i class="fas fa-paper-plane"></i>
                    </button>
                </form>

                <!-- AI Smart Reply Chips -->
                <div id="ai-suggestions-row" style="display:none;gap:6px;margin-top:8px;flex-wrap:wrap;"></div>
            </div>
        </div>

        <!-- ══════════ PANEL 3: Details Panel ══════════ -->
        <div id="chat-details-panel" style="width:300px;min-width:300px;border-left:1px solid var(--border-subtle);display:none;flex-direction:column;background:var(--bg-surface);overflow:hidden;">
            <!-- Tab Bar -->
            <div style="display:flex;border-bottom:1px solid var(--border-subtle);flex-shrink:0;overflow-x:auto;scrollbar-width:none;">
                <button class="details-tab-btn active" id="dtab-profile" onclick="window.switchDetailsTab('profile')">Profile</button>
                <button class="details-tab-btn" id="dtab-media"   onclick="window.switchDetailsTab('media')">Media</button>
                <button class="details-tab-btn" id="dtab-files"   onclick="window.switchDetailsTab('files')">Files</button>
                <button class="details-tab-btn" id="dtab-tasks"   onclick="window.switchDetailsTab('tasks')">Tasks</button>
                <button class="details-tab-btn" id="dtab-pinned"  onclick="window.switchDetailsTab('pinned')">Pinned</button>
                <button class="details-tab-btn" id="dtab-calendar" onclick="window.switchDetailsTab('calendar')">Schedule</button>
            </div>

            <!-- Details Content -->
            <div id="details-content" style="flex:1;overflow-y:auto;padding:20px;">
                <div style="text-align:center;padding:60px 20px;">
                    <div style="font-size:40px;opacity:0.15;margin-bottom:12px;">👤</div>
                    <p style="font-size:13px;color:var(--text-tertiary);">Select a conversation to view details</p>
                </div>
            </div>
        </div>

    </div>`;
}

// ─── Message Bubble Builder ───────────────────────────────────────────────────
function buildMessageBubble(m, prevSenderId = null) {
    const isMine = m.sender_id ? m.sender_id === state.currentUser.id : m.isMine;
    const isFirst = prevSenderId !== (m.sender_id || m.sender);
    const time = m.timestamp
        ? (m.timestamp.includes(' ') ? m.timestamp.split(' ')[1]?.substring(0,5) : m.timestamp)
        : (m.time || '');
    const avatar = m.sender_photo
        ? `http://localhost:5000${m.sender_photo}`
        : m.avatar
            ? `https://ui-avatars.com/api/?name=${encodeURIComponent(m.avatar)}&background=6366f1&color=fff&size=64&bold=true`
            : `https://ui-avatars.com/api/?name=${encodeURIComponent(m.sender_name || m.sender || 'U')}&background=6366f1&color=fff&size=64&bold=true`;

    const senderName = m.sender_name || m.sender || 'User';
    const reactions = m.reactions || {};
    const msgId = m.id || Date.now();

    // Parse markdown-lite: bold, code, mentions
    let content = (m.content || '').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    content = content.replace(/`([^`]+)`/g, `<code style="background:rgba(0,0,0,0.15);padding:1px 5px;border-radius:4px;font-family:monospace;font-size:12px;">$1</code>`);
    content = content.replace(/@([A-Za-z\s]+?)(?=[\s,!?\.]|$)/g, `<span class="mention-tag${isMine ? ' mine' : ''}">@$1</span>`);
    // Handle code blocks
    if (m.content && m.content.startsWith('```')) {
        const code = m.content.replace(/```[\w]*\n?/, '').replace(/```$/, '').trim();
        content = `<div class="msg-code-block">${code}</div>`;
    }

    const reactionHTML = Object.entries(reactions).length > 0
        ? `<div class="reaction-bar">${Object.entries(reactions).map(([emoji, count]) =>
            `<button class="reaction-pill" onclick="window.reactToMessage('${msgId}','${emoji}')" title="React with ${emoji}">${emoji} <span>${count}</span></button>`
          ).join('')}</div>` : '';

    const actionsRight = isMine ? '60px' : 'auto';
    const actionsLeft  = isMine ? 'auto' : '60px';
    const actionsTop   = '-18px';

    return `
    <div class="msg-row ${isFirst ? 'first-in-group' : ''}" data-msg-id="${msgId}" style="flex-direction:${isMine ? 'row-reverse' : 'row'};">

        <!-- Avatar -->
        ${!isMine && isFirst
            ? `<img loading="lazy" src="${avatar}" style="width:34px;height:34px;border-radius:50%;flex-shrink:0;margin-bottom:2px;object-fit:cover;border:2px solid var(--border-subtle);" onerror="this.src='https://ui-avatars.com/api/?name=U&background=6366f1&color=fff&size=64'">`
            : `<div style="width:34px;flex-shrink:0;"></div>`}

        <!-- Bubble Column -->
        <div class="msg-bubble" style="align-items:${isMine ? 'flex-end' : 'flex-start'};">
            ${!isMine && isFirst ? `<span style="font-size:11px;font-weight:700;color:var(--text-secondary);margin-bottom:3px;padding:0 12px;">${senderName}</span>` : ''}

            <div style="position:relative;">
                <!-- Hover Actions -->
                <div class="msg-actions-bar" style="${isMine ? 'right:0' : 'left:0'};top:${actionsTop};">
                    <button class="msg-action-btn" onclick="window.toggleMsgEmojiPicker('${msgId}',event)" title="React">😊 <i class="fas fa-chevron-down" style="font-size:9px;"></i></button>
                    <button class="msg-action-btn" onclick="window.replyToMessage('${msgId}','${(m.content||'').replace(/'/g,"&#39;").substring(0,50)}','${senderName.replace(/'/g,"&#39;")}')" title="Reply"><i class="fas fa-reply"></i></button>
                    <button class="msg-action-btn" onclick="window.pinMessage('${msgId}')" title="Pin"><i class="fas fa-thumbtack"></i></button>
                    <button class="msg-action-btn" onclick="window.copyMessage('${msgId}','${(m.content||'').replace(/'/g,"&#39;")}')" title="Copy"><i class="fas fa-copy"></i></button>
                    ${isMine ? `<button class="msg-action-btn" onclick="window.editMessage('${msgId}')" title="Edit"><i class="fas fa-pencil-alt"></i></button>` : ''}
                    ${isMine ? `<button class="msg-action-btn" onclick="window.deleteMessage('${msgId}')" title="Delete" style="color:#ef4444;"><i class="fas fa-trash"></i></button>` : ''}
                    <button class="msg-action-btn" onclick="window.forwardMessage('${msgId}')" title="Forward"><i class="fas fa-share"></i></button>
                </div>

                <!-- Bubble -->
                <div class="msg-bubble-inner ${isMine ? 'mine' : 'theirs'}" id="bubble-${msgId}">
                    ${m.replyTo ? `<div class="reply-reference"><strong>${m.replyTo.senderName}</strong><br>${m.replyTo.content}</div>` : ''}
                    ${content}
                    ${m.fileAttachment ? buildFileCard(m.fileAttachment, isMine) : ''}
                    ${m.imageUrl ? `<img loading="lazy" src="${m.imageUrl}" style="max-width:240px;border-radius:8px;margin-top:6px;display:block;" onclick="window.openImagePreview('${m.imageUrl}')">` : ''}
                    ${m.poll ? buildPollCard(m.poll) : ''}
                </div>
            </div>

            <!-- Time + Read Receipt -->
            <div class="msg-time" style="padding:0 12px;justify-content:${isMine ? 'flex-end' : 'flex-start'};">
                <span>${time}</span>
                ${isMine ? `<i class="fas fa-check-double read-receipt ${m.isRead ? 'seen' : ''}" title="${m.isRead ? 'Read' : 'Delivered'}"></i>` : ''}
            </div>

            <!-- Reactions -->
            ${reactionHTML}
        </div>
    </div>`;
}

function buildDateDivider(label) {
    return `<div class="date-divider">${label}</div>`;
}

function buildFileCard(file, isMine) {
    const icons = { pdf:'📄', doc:'📝', docx:'📝', xls:'📊', xlsx:'📊', csv:'📊', zip:'📦', mp3:'🎵', mp4:'🎬', png:'🖼️', jpg:'🖼️', jpeg:'🖼️', gif:'🎞️', ppt:'📊', md:'📋' };
    const ext = (file.name || '').split('.').pop().toLowerCase();
    return `<div class="file-card ${isMine ? '' : 'theirs'}">
        <div class="file-icon">${icons[ext] || '📎'}</div>
        <div class="file-card-info">
            <div class="file-card-name">${file.name}</div>
            <div class="file-card-size">${file.size || ''}</div>
        </div>
        <i class="fas fa-download" style="font-size:12px;opacity:0.6;"></i>
    </div>`;
}

function buildPollCard(poll) {
    const total = poll.options.reduce((s, o) => s + (o.votes || 0), 0) || 1;
    return `<div class="poll-card">
        <div style="font-size:12px;font-weight:700;color:var(--text-tertiary);text-transform:uppercase;letter-spacing:0.06em;margin-bottom:10px;"><i class="fas fa-poll" style="margin-right:6px;"></i>Poll</div>
        <div style="font-size:14px;font-weight:700;color:var(--text-primary);margin-bottom:12px;">${poll.question}</div>
        ${poll.options.map((o, i) => `
        <div class="poll-option" onclick="window.votePoll(${i})">
            <div class="poll-bar-wrap">
                <div class="poll-bar-fill" style="width:${Math.round((o.votes||0)/total*100)}%;"></div>
                <span class="poll-bar-label">${o.text}</span>
                <span class="poll-bar-pct">${Math.round((o.votes||0)/total*100)}%</span>
            </div>
        </div>`).join('')}
        <div style="font-size:11px;color:var(--text-tertiary);margin-top:8px;">${total} votes · ${poll.endsIn || 'Ongoing'}</div>
    </div>`;
}



// ─── Exported API functions ───────────────────────────────────────────────────
export async function fetchRecentChats() {
    try {
        const data = await apiCall('/recent_chats');
        rawChatList = data.recent_chats || [];
        renderDMSidebar(rawChatList);
    } catch (e) {
        console.error('fetchRecentChats:', e);
        renderDMSidebar([]);
    }
}

export function renderChatList(list) {
    renderDMSidebar(list);
}

function renderDMSidebar(list) {
    const container = document.getElementById('dm-list-sidebar');
    if (!container) return;

    // Render Online Now avatars
    const row = document.getElementById('online-avatars-row');
    if (row) {
        const onlineList = list.slice(0, 6); // Mock first 6 as online
        if (onlineList.length === 0) {
            row.innerHTML = `<span style="font-size:11px;color:var(--text-tertiary);">No users online</span>`;
        } else {
            row.innerHTML = onlineList.map(c => {
                const avatar = c.other_user_photo
                    ? `http://localhost:5000${c.other_user_photo}`
                    : `https://ui-avatars.com/api/?name=${encodeURIComponent(c.other_user_name)}&background=6366f1&color=fff&size=64&bold=true`;
                return `
                <div onclick="window.selectChatUser(${c.other_user_id},'${c.other_user_name.replace(/'/g,"\\'")}','${c.other_user_photo || ''}')"
                    style="position:relative;cursor:pointer;flex-shrink:0;" title="${c.other_user_name}">
                    <img loading="lazy" src="${avatar}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;border:1.5px solid #34d399;">
                    <span style="position:absolute;bottom:0;right:0;width:8px;height:8px;background:#34d399;border:1.5px solid #1a1040;border-radius:50%;"></span>
                </div>`;
            }).join('');
        }
    }

    if (list.length === 0) {
        container.innerHTML = `<div style="padding:40px 20px;color:var(--text-tertiary);font-size:13px;text-align:center;">
            <i class="fas fa-comments" style="margin-bottom:12px;font-size:32px;display:block;opacity:0.3;"></i>
            <div style="margin-bottom:16px;color:var(--text-secondary);">You don't have any conversations yet.</div>
            <button class="btn btn-outline" style="font-size:12px;" onclick="window.navigate('people')">Start a Conversation</button>
        </div>`;
        return;
    }
    container.innerHTML = list.map(c => {
        const avatar = c.other_user_photo
            ? `http://localhost:5000${c.other_user_photo}`
            : `https://ui-avatars.com/api/?name=${encodeURIComponent(c.other_user_name)}&background=6366f1&color=fff&size=64&bold=true`;
        const isOnline = false; // Real online status should come from backend
        const isMuted = mutedConvs.has(c.other_user_id);
        return `
        <div onclick="window.selectChatUser(${c.other_user_id},'${c.other_user_name.replace(/'/g,"\\'")}','${c.other_user_photo || ''}')"
            id="dm-item-${c.other_user_id}"
            class="conv-item ${currentConvId == c.other_user_id && currentConvType === 'dm' ? 'active' : ''}">
            <div style="position:relative;flex-shrink:0;">
                <img loading="lazy" src="${avatar}" style="width:34px;height:34px;border-radius:50%;object-fit:cover;border:2px solid ${c.is_unread ? 'var(--brand-400)' : 'transparent'};"
                    onerror="this.src='https://ui-avatars.com/api/?name=U&background=6366f1&color=fff&size=64'">
                <span style="position:absolute;bottom:0;right:0;width:9px;height:9px;background:${isOnline ? '#34d399' : '#6b7280'};border:2px solid #1a1040;border-radius:50%;"></span>
            </div>
            <div style="flex:1;min-width:0;">
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1px;">
                    <span style="color:${c.is_unread ? '#fff' : 'rgba(255,255,255,0.72)'};font-size:13px;font-weight:${c.is_unread ? '700' : '500'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:120px;">${c.other_user_name}</span>
                    <span style="font-size:10px;color:var(--text-tertiary);flex-shrink:0;">${c.time || ''}</span>
                </div>
                <div style="font-size:11px;color:var(--text-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:4px;">
                    ${isMuted ? '<i class="fas fa-bell-slash" style="font-size:9px;"></i>' : ''}
                    ${c.latest_message || 'Start a conversation'}
                </div>
            </div>
            ${c.is_unread ? `<span style="background:#6366f1;color:var(--text-primary);font-size:9px;font-weight:800;padding:1px 5px;border-radius:8px;flex-shrink:0;min-width:16px;text-align:center;">NEW</span>` : ''}
        </div>`;
    }).join('');
}

export async function fetchChatHistory(reset = true) {
    if (!state.selectedChatUser) return;
    if (reset) currentChatCursor = null;
    try {
        let url = `/chat/${state.selectedChatUser}`;
        if (currentChatCursor) url += `?cursor=${encodeURIComponent(currentChatCursor)}`;
        const data = await apiCall(url, 'GET');
        const win = document.getElementById('chat-window');
        if (!win) return;
        const oldBtn = document.getElementById('load-more-chat-btn');
        if (oldBtn) oldBtn.remove();

        let prevSender = null;
        let html = data.messages.map(m => {
            const bubble = buildMessageBubble(m, prevSender);
            prevSender = m.sender_id;
            return bubble;
        }).join('');

        if (reset) {
            win.innerHTML = buildDateDivider('Today') + html;
            win.scrollTop = win.scrollHeight;
        } else {
            const oldH = win.scrollHeight;
            win.insertAdjacentHTML('afterbegin', html);
            win.scrollTop = win.scrollHeight - oldH;
        }

        currentChatCursor = data.next_cursor;
        if (data.has_more) {
            win.insertAdjacentHTML('afterbegin', `
                <div id="load-more-chat-btn" style="text-align:center;margin:10px 0;padding:0 20px;">
                    <button onclick="window.fetchChatHistory(false)"
                        style="background:var(--bg-surface-2);border:1px solid var(--border-subtle);color:var(--text-secondary);padding:6px 18px;border-radius:20px;font-size:12px;font-weight:600;cursor:pointer;transition:all 0.15s;"
                        onmouseover="this.style.borderColor='var(--brand-300)'" onmouseout="this.style.borderColor='var(--border-subtle)'">
                        <i class="fas fa-arrow-up" style="margin-right:5px;"></i>Load older messages
                    </button>
                </div>`);
        }
    } catch (e) { console.error('fetchChatHistory:', e); }
}

export function selectChatUser(id, name, photoUrl) {
    currentConvType = 'dm';
    currentConvId = id;
    state.selectedChatUser = id;
    replyingTo = null;
    document.getElementById('reply-preview-bar').style.display = 'none';

    const avatar = photoUrl
        ? `http://localhost:5000${photoUrl}`
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=6366f1&color=fff&size=96&bold=true`;

    const isOnline = Math.random() > 0.3;

    // Update header
    document.getElementById('chat-header').innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;flex:1;min-width:0;">
            <div style="position:relative;flex-shrink:0;">
                <img loading="lazy" src="${avatar}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;border:2px solid ${isOnline ? '#34d399' : 'var(--border-subtle)'};">
                <span style="position:absolute;bottom:1px;right:1px;width:10px;height:10px;background:${isOnline ? '#34d399' : '#6b7280'};border:2px solid var(--bg-surface);border-radius:50%;"></span>
            </div>
            <div style="min-width:0;">
                <div style="font-size:15px;font-weight:700;color:var(--text-primary);display:flex;align-items:center;gap:8px;">
                    ${name}
                    ${isOnline ? '<span class="status-badge online"><i class="fas fa-circle" style="font-size:6px;"></i>Active now</span>' : '<span class="status-badge offline">Offline</span>'}
                </div>
                <div style="font-size:12px;color:var(--text-tertiary);">${isOnline ? 'Online' : 'Last seen 2 hours ago'} · Click name to view profile</div>
            </div>
        </div>
        <div style="display:flex;gap:6px;align-items:center;flex-shrink:0;">
            <button class="ai-summary-btn" onclick="window.getAISummary()" title="AI Summary">✨ Summarize</button>
            <button onclick="window.showCallModal('voice')" title="Voice call"
                style="width:36px;height:36px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s;"
                onmouseover="this.style.color='#10b981';this.style.borderColor='#10b981'" onmouseout="this.style.color='var(--text-secondary)';this.style.borderColor='var(--border-subtle)'">
                <i class="fas fa-phone"></i>
            </button>
            <button onclick="window.showCallModal('video')" title="Video call"
                style="width:36px;height:36px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s;"
                onmouseover="this.style.color='var(--brand-500)';this.style.borderColor='var(--brand-400)'" onmouseout="this.style.color='var(--text-secondary)';this.style.borderColor='var(--border-subtle)'">
                <i class="fas fa-video"></i>
            </button>
            <button onclick="window.showCallModal('screen')" title="Screen share"
                style="width:36px;height:36px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s;"
                onmouseover="this.style.color='#f59e0b';this.style.borderColor='#f59e0b'" onmouseout="this.style.color='var(--text-secondary)';this.style.borderColor='var(--border-subtle)'">
                <i class="fas fa-desktop"></i>
            </button>
            <button onclick="window.toggleMuteConv(${id})" title="Mute"
                style="width:36px;height:36px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:${mutedConvs.has(id) ? 'var(--brand-500)' : 'var(--text-secondary)'};cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s;" id="mute-btn-header">
                <i class="fas fa-bell${mutedConvs.has(id) ? '-slash' : ''}"></i>
            </button>
            <button onclick="window.toggleDetailsPanel()" title="Details"
                style="width:36px;height:36px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);cursor:pointer;display:flex;align-items:center;justify-content:center;transition:all 0.2s;"
                onmouseover="this.style.color='var(--brand-500)';this.style.borderColor='var(--brand-300)'" onmouseout="this.style.color='var(--text-secondary)';this.style.borderColor='var(--border-subtle)'">
                <i class="fas fa-info-circle"></i>
            </button>
        </div>`;

    const emptyState = document.getElementById('panel2-empty-state');
    if (emptyState) emptyState.style.display = 'none';
    const chatHeader = document.getElementById('chat-header');
    if (chatHeader) chatHeader.style.display = 'flex';
    const filterTabs = document.getElementById('chat-filter-tabs');
    if (filterTabs) filterTabs.style.display = 'flex';

    document.getElementById('chat-form-container').style.display = 'block';
    document.getElementById('chat-input').focus();

    // Show details panel
    const detailsPanel = document.getElementById('chat-details-panel');
    if (detailsPanel) detailsPanel.style.display = 'flex';

    // Highlight active DM in sidebar
    document.querySelectorAll('.conv-item').forEach(el => el.classList.remove('active'));
    const dmItem = document.getElementById(`dm-item-${id}`);
    if (dmItem) dmItem.classList.add('active');

    updateDetailsPanel(id, name, avatar, 'profile');
    fetchChatHistory();
}

function updateDetailsPanel(id, name, avatar, tab = 'profile') {
    const panel = document.getElementById('details-content');
    if (!panel) return;

    if (tab === 'profile') {
        panel.innerHTML = `
            <!-- Profile Banner -->
            <div style="background:linear-gradient(135deg,rgba(99,102,241,0.15),rgba(139,92,246,0.1));border-radius:12px;padding:20px 16px;text-align:center;margin-bottom:16px;border:1px solid rgba(99,102,241,0.15);">
                <div style="position:relative;display:inline-block;margin-bottom:10px;">
                    <img loading="lazy" src="${avatar}" style="width:72px;height:72px;border-radius:50%;object-fit:cover;border:3px solid #6366f1;">
                    <span style="position:absolute;bottom:4px;right:4px;width:14px;height:14px;background:#34d399;border:2px solid var(--bg-surface);border-radius:50%;"></span>
                </div>
                <div style="font-size:17px;font-weight:800;color:var(--text-primary);margin-bottom:2px;">${name}</div>
                <div style="display:flex;gap:6px;justify-content:center;margin-top:10px;">
                    <button onclick="showToast('View full profile','info')" style="flex:1;padding:7px;border-radius:8px;border:none;background:var(--brand-500);color:var(--text-primary);font-size:12px;font-weight:600;cursor:pointer;transition:all 0.15s;" onmouseover="this.style.background='var(--brand-600)'" onmouseout="this.style.background='var(--brand-500)'">
                        <i class="fas fa-user" style="margin-right:4px;"></i>Profile
                    </button>
                    <button onclick="window.showCallModal('voice')" style="width:34px;height:34px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;">
                        <i class="fas fa-phone"></i>
                    </button>
                    <button onclick="window.showCallModal('video')" style="width:34px;height:34px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);cursor:pointer;font-size:13px;display:flex;align-items:center;justify-content:center;">
                        <i class="fas fa-video"></i>
                    </button>
                </div>
            </div>

            <!-- Quick Actions -->
            <div>
                <div style="font-size:11px;font-weight:700;color:var(--text-tertiary);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px;">Quick Actions</div>
                ${[
                    ['fa-thumbtack','fa-thumbtack','View Pinned Messages','info'],
                    ['fa-bell-slash','fa-bell-slash','Mute Notifications','info'],
                    ['fa-user-plus','fa-user-plus','Add to Group','info'],
                    ['fa-flag','fa-flag','Report','warning'],
                    ['fa-ban','fa-ban','Block User','danger'],
                ].map(([icon,,label,type]) => `
                <button onclick="showToast('${label}','${type}')" style="width:100%;display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:8px;border:none;background:none;color:${type === 'danger' ? 'var(--danger-500)' : 'var(--text-primary)'};font-size:13px;font-weight:500;cursor:pointer;text-align:left;transition:background 0.15s;margin-bottom:1px;"
                    onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='none'">
                    <i class="fas ${icon}" style="width:16px;color:${type === 'danger' ? 'var(--danger-500)' : 'var(--text-tertiary)'};font-size:12px;"></i>${label}
                </button>`).join('')}
            </div>`;
    } else if (tab === 'media') {
        panel.innerHTML = `
            <div style="margin-bottom:16px;">
                <div style="font-size:11px;font-weight:700;color:var(--text-tertiary);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:10px;">Shared Photos & Videos</div>
                <div class="media-grid">
                    ${Array.from({length:9}).map((_, i) => `
                    <div class="media-thumb" onclick="showToast('Media preview','info')" title="View media">
                        ${['🖼️','📸','🎬','🌅','💻','📊','🎨','🎯','🔥'][i]}
                    </div>`).join('')}
                </div>
                <button onclick="showToast('View all shared media','info')" style="width:100%;margin-top:10px;padding:8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);font-size:12px;font-weight:600;cursor:pointer;">
                    View All Media
                </button>
            </div>
            <div>
                <div style="font-size:11px;font-weight:700;color:var(--text-tertiary);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:8px;">Shared Links</div>
                ${['https://github.com/campusconnect','https://docs.google.com/presentation','https://figma.com/file/design'].map(url => `
                <div style="display:flex;align-items:center;gap:8px;padding:8px;border-radius:8px;background:var(--bg-surface-2);margin-bottom:6px;cursor:pointer;transition:background 0.15s;" onclick="showToast('Opening link','info')" onmouseover="this.style.background='var(--brand-50)'" onmouseout="this.style.background='var(--bg-surface-2)'">
                    <i class="fas fa-link" style="color:var(--brand-500);font-size:12px;flex-shrink:0;"></i>
                    <span style="font-size:12px;color:var(--brand-600);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${url}</span>
                </div>`).join('')}
            </div>`;
    } else if (tab === 'files') {
        panel.innerHTML = `
            <div>
                <div style="font-size:11px;font-weight:700;color:var(--text-tertiary);text-transform:uppercase;letter-spacing:0.08em;margin-bottom:10px;">Shared Files</div>
                ${profile.sharedFiles.map(f => {
                    const icons = { pdf:'📄', md:'📋', csv:'📊', zip:'📦', ppt:'📊' };
                    const ext = f.name.split('.').pop();
                    return `
                <div style="display:flex;align-items:center;gap:10px;padding:10px;border-radius:8px;border:1px solid var(--border-subtle);margin-bottom:6px;cursor:pointer;transition:all 0.15s;" onclick="showToast('Download ${f.name}','info')" onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='none'">
                    <div style="font-size:22px;">${icons[ext] || '📎'}</div>
                    <div style="flex:1;min-width:0;">
                        <div style="font-size:13px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${f.name}</div>
                        <div style="font-size:11px;color:var(--text-tertiary);">${f.size} · ${f.time}</div>
                    </div>
                    <button style="background:none;border:none;color:var(--text-tertiary);cursor:pointer;padding:4px;border-radius:4px;transition:color 0.15s;" onmouseover="this.style.color='var(--brand-500)'" onmouseout="this.style.color='var(--text-tertiary)'">
                        <i class="fas fa-download"></i>
                    </button>
                </div>`; }).join('')}
                <button onclick="showToast('View all shared files','info')" style="width:100%;margin-top:4px;padding:8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);font-size:12px;font-weight:600;cursor:pointer;">
                    View All Files
                </button>
            </div>`;
    }
}

export function filterChats(e) {
    const term = e.target.value.toLowerCase();
    const filtered = rawChatList.filter(c =>
        c.other_user_name.toLowerCase().includes(term) ||
        (c.latest_message || '').toLowerCase().includes(term)
    );
    renderDMSidebar(filtered);
}

let typingEmitTimeout = null;
export function handleTyping() {
    if (!socket || !state.selectedChatUser || currentConvType !== 'dm') return;
    
    // Clear previous timeout so we don't spam stop_typing
    clearTimeout(typingEmitTimeout);
    
    // Emit typing event
    socket.emit('typing', { sender_id: state.currentUser.id, receiver_id: state.selectedChatUser });
    
    // Set timeout to emit stop_typing if user stops typing for 2s
    typingEmitTimeout = setTimeout(() => {
        socket.emit('stop_typing', { sender_id: state.currentUser.id, receiver_id: state.selectedChatUser });
    }, 2000);
}
export function simulateTypingReply(name = 'Someone') {
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        const ind = document.getElementById('typing-indicator');
        const txt = document.getElementById('typing-text');
        if (ind) {
            ind.style.display = 'flex';
            if (txt) txt.textContent = `${name} is typing...`;
            setTimeout(() => { if (ind) ind.style.display = 'none'; }, 3000);
        }
    }, 800);
}

export async function handleSendMessage(e) {
    e.preventDefault();
    if (!state.selectedChatUser) return;
    const input = document.getElementById('chat-input');
    const content = input.value.trim();
    if (!content) return;

    // Hide AI suggestions
    const sugRow = document.getElementById('ai-suggestions-row');
    if (sugRow) sugRow.style.display = 'none';

    // Stop typing immediately when sent
    if (socket && currentConvType === 'dm') {
        clearTimeout(typingEmitTimeout);
        socket.emit('stop_typing', { sender_id: state.currentUser.id, receiver_id: state.selectedChatUser });
    }

    const win = document.getElementById('chat-window');
    const tempId = Date.now();
    const now = new Date();

    const tempMsg = {
        id: tempId,
        sender_id: state.currentUser.id,
        sender_name: state.currentUser.name,
        content,
        timestamp: `${now.toISOString().split('T')[0]} ${now.toTimeString().substring(0,5)}:00`,
        sender_photo: state.currentUser.profile_photo || '',
        isRead: false,
        replyTo: replyingTo ? { senderName: replyingTo.senderName, content: replyingTo.content } : null,
    };

    win.insertAdjacentHTML('beforeend', buildMessageBubble(tempMsg, null));
    win.scrollTop = win.scrollHeight;
    input.value = '';
    input.style.height = 'auto';

    // Cancel reply
    replyingTo = null;
    document.getElementById('reply-preview-bar').style.display = 'none';

    try {
        await apiCall('/chat', 'POST', { receiver_id: state.selectedChatUser, content });
        fetchChatHistory();
        fetchRecentChats();
    } catch (err) { console.error('sendMessage:', err); }
}

// ─── Window-Scoped Functions ──────────────────────────────────────────────────

window.switchSidebarSection = function(section) {
    // Could collapse/expand sections — for now just a visual cue
    showToast(`${section === 'dms' ? 'Direct Messages' : section === 'channels' ? 'Channels' : 'Groups'} section`, 'info');
};

window.switchFilter = function(filter) {
    activeSection = filter;
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    const activeTab = document.getElementById(`tab-${filter}`);
    if (activeTab) activeTab.classList.add('active');

    if (filter === 'unread') {
        renderDMSidebar(rawChatList.filter(c => c.is_unread));
    } else if (filter === 'all') {
        renderDMSidebar(rawChatList);
    } else {
        showToast(`Filter: ${filter} coming soon!`, 'info');
    }
};



window.openAIChat = function() {
    currentConvType = 'ai';
    currentConvId = 'ai';
    state.selectedChatUser = null;
    replyingTo = null;
    document.getElementById('reply-preview-bar').style.display = 'none';

    document.querySelectorAll('.conv-item').forEach(el => el.classList.remove('active'));
    const aiBtn = document.getElementById('ai-sidebar-btn');
    if (aiBtn) aiBtn.classList.add('active');

    document.getElementById('chat-header').innerHTML = `
        <div style="display:flex;align-items:center;gap:12px;flex:1;">
            <div style="width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 4px 12px rgba(99,102,241,0.4);">✨</div>
            <div>
                <div style="font-size:15px;font-weight:700;color:var(--text-primary);display:flex;align-items:center;gap:8px;">
                    AI Assistant
                    <span style="padding:2px 8px;border-radius:20px;font-size:10px;font-weight:700;background:linear-gradient(135deg,rgba(99,102,241,0.15),rgba(139,92,246,0.15));color:#8b5cf6;border:1px solid rgba(139,92,246,0.3);">✨ Powered by CampusAI</span>
                </div>
                <div style="font-size:12px;color:#34d399;font-weight:500;display:flex;align-items:center;gap:4px;">
                    <span style="width:6px;height:6px;background:#34d399;border-radius:50%;display:inline-block;box-shadow:0 0 6px #34d399;"></span>
                    Always online · Instant responses
                </div>
            </div>
        </div>
        <div style="display:flex;gap:6px;">
            <button onclick="window.getAISummary()" class="ai-summary-btn">📝 Summary</button>
            <button onclick="showToast('Clear AI chat history','info')" style="width:36px;height:36px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);cursor:pointer;display:flex;align-items:center;justify-content:center;" title="Clear chat"><i class="fas fa-trash-alt"></i></button>
        </div>`;

    document.getElementById('chat-form-container').style.display = 'block';
    document.getElementById('chat-input').placeholder = 'Ask AI anything... (summaries, reminders, translations)';

    const win = document.getElementById('chat-window');
    win.innerHTML = buildDateDivider('Today') + `
    <div style="padding:16px 20px;">
        <div style="max-width:80%;background:linear-gradient(135deg,rgba(99,102,241,0.08),rgba(139,92,246,0.05));border:1px solid rgba(99,102,241,0.15);padding:16px;border-radius:16px 16px 16px 4px;">
            <div style="font-size:12px;font-weight:700;color:var(--brand-500);margin-bottom:8px;display:flex;align-items:center;gap:6px;">
                <span>✨</span> AI Assistant
            </div>
            <p style="font-size:14px;color:var(--text-primary);margin:0;line-height:1.7;">
                Hello <strong>${state.currentUser?.name?.split(' ')[0] || 'there'}</strong>! 👋 I'm your campus AI assistant. Here's what I can help you with:<br><br>
                📝 <strong>Summarize</strong> long conversations<br>
                💡 <strong>Smart replies</strong> — context-aware suggestions<br>
                🌐 <strong>Translate</strong> messages to any language<br>
                ✏️ <strong>Grammar check</strong> and improve your writing<br>
                📅 <strong>Create reminders</strong> from chat context<br>
                ✅ <strong>Extract tasks</strong> from conversations<br>
                🔍 <strong>Search</strong> across all your chats<br><br>
                What can I help you with today?
            </p>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;">
                ${['📝 Summarize this week','✅ Extract my tasks','🌐 Translate to Hindi','💡 Suggest a reply'].map(s =>
                    `<button onclick="document.getElementById('chat-input').value='${s.replace(/'/g,"&#39;")}';document.getElementById('chat-input').focus();" class="smart-reply-chip">${s}</button>`
                ).join('')}
            </div>
            <div style="font-size:10px;color:var(--text-tertiary);margin-top:10px;">${new Date().toTimeString().substring(0,5)}</div>
        </div>
    </div>`;

    // Override send for AI
    document.getElementById('chat-form').onsubmit = handleAISend;
};

function handleAISend(e) {
    e.preventDefault();
    const input = document.getElementById('chat-input');
    const q = input.value.trim();
    if (!q) return;
    const win = document.getElementById('chat-window');

    const myMsg = {
        id: Date.now(), sender_id: state.currentUser.id,
        sender_name: state.currentUser.name,
        content: q,
        timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
        sender_photo: state.currentUser.profile_photo || ''
    };
    win.insertAdjacentHTML('beforeend', buildMessageBubble(myMsg, null));
    input.value = '';
    input.style.height = 'auto';
    win.scrollTop = win.scrollHeight;

    // Typing indicator for AI
    const typInd = document.getElementById('typing-indicator');
    const typTxt = document.getElementById('typing-text');
    if (typInd) { typInd.style.display = 'flex'; if (typTxt) typTxt.textContent = 'AI is thinking...'; }

    const delay = 900 + Math.random() * 600;
    setTimeout(() => {
        if (typInd) typInd.style.display = 'none';
        const template = AI_REPLY_TEMPLATES[Math.floor(Math.random() * AI_REPLY_TEMPLATES.length)];
        const reply = template(q);
        const aiMsgHtml = `
        <div style="padding:4px 20px;">
            <div style="max-width:80%;background:linear-gradient(135deg,rgba(99,102,241,0.08),rgba(139,92,246,0.05));border:1px solid rgba(99,102,241,0.15);padding:14px 16px;border-radius:16px 16px 16px 4px;">
                <div style="font-size:11px;font-weight:700;color:var(--brand-500);margin-bottom:6px;">✨ AI Assistant</div>
                <div style="font-size:14px;color:var(--text-primary);line-height:1.7;">${reply.replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>').replace(/\n/g,'<br>')}</div>
                <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">
                    ${['👍 Helpful','📋 Copy','🔄 Regenerate','📅 Set Reminder'].map(s => `
                    <button onclick="showToast('${s}','info')" style="padding:3px 10px;border-radius:12px;border:1px solid rgba(99,102,241,0.2);background:rgba(99,102,241,0.05);color:var(--brand-600);font-size:11px;font-weight:600;cursor:pointer;">${s}</button>`).join('')}
                </div>
                <div style="font-size:10px;color:var(--text-tertiary);margin-top:8px;">${new Date().toTimeString().substring(0,5)}</div>
            </div>
        </div>`;
        win.insertAdjacentHTML('beforeend', aiMsgHtml);
        win.scrollTop = win.scrollHeight;
    }, delay);
}



window.handleMsgAction = function(action, msgId) {
    switch (action) {
        case 'React':   window.toggleMsgEmojiPicker(msgId, { clientX: 200, clientY: 200 }); break;
        case 'Reply':   document.getElementById('chat-input')?.focus(); break;
        case 'Pin':     window.pinMessage(msgId); break;
        case 'More':    showToast('More options', 'info'); break;
    }
};

window.toggleMsgEmojiPicker = function(msgId, e) {
    // Remove existing picker
    const existing = document.getElementById('emoji-picker-popup');
    if (existing) { existing.remove(); return; }

    const picker = document.createElement('div');
    picker.className = 'emoji-picker-popup';
    picker.id = 'emoji-picker-popup';
    picker.style.position = 'fixed';
    picker.style.left = Math.min(e.clientX, window.innerWidth - 240) + 'px';
    picker.style.top = (e.clientY - 60) + 'px';
    picker.innerHTML = EMOJI_REACTIONS.map(em =>
        `<button onclick="window.reactToMessage('${msgId}','${em}');document.getElementById('emoji-picker-popup')?.remove();">${em}</button>`
    ).join('');
    document.body.appendChild(picker);
    setTimeout(() => document.addEventListener('click', () => picker.remove(), { once: true }), 100);
};

window.reactToMessage = function(msgId, emoji) {
    if (!messageReactions[msgId]) messageReactions[msgId] = {};
    messageReactions[msgId][emoji] = (messageReactions[msgId][emoji] || 0) + 1;

    const row = document.querySelector(`[data-msg-id="${msgId}"] .reaction-bar`);
    const bubble = document.querySelector(`[data-msg-id="${msgId}"]`);
    if (bubble) {
        const existingBar = bubble.querySelector('.reaction-bar');
        const newBar = `<div class="reaction-bar">${Object.entries(messageReactions[msgId]).map(([em, cnt]) =>
            `<button class="reaction-pill" onclick="window.reactToMessage('${msgId}','${em}')">${em} <span>${cnt}</span></button>`
        ).join('')}</div>`;
        if (existingBar) existingBar.outerHTML = newBar;
        else {
            const timeEl = bubble.querySelector('.msg-time');
            if (timeEl) timeEl.insertAdjacentHTML('afterend', newBar);
        }
    }
    showToast(`Reacted with ${emoji}`, 'success');
};

window.replyToMessage = function(msgId, content, senderName) {
    replyingTo = { msgId, content, senderName };
    const bar = document.getElementById('reply-preview-bar');
    if (bar) {
        document.getElementById('reply-sender-name').textContent = senderName;
        document.getElementById('reply-content-preview').textContent = content;
        bar.style.display = 'flex';
    }
    document.getElementById('chat-input')?.focus();
};

window.cancelReply = function() {
    replyingTo = null;
    document.getElementById('reply-preview-bar').style.display = 'none';
};

window.pinMessage = function(msgId) {
    pinnedMessages.push(msgId);
    const bar = document.getElementById('pinned-bar');
    if (bar) {
        bar.style.display = 'flex';
        document.getElementById('pinned-bar-text').textContent = `${pinnedMessages.length} pinned message${pinnedMessages.length > 1 ? 's' : ''}`;
    }
    showToast('Message pinned! 📌', 'success');
};

window.copyMessage = function(msgId, content) {
    navigator.clipboard.writeText(content || '').then(() => showToast('Copied to clipboard!', 'success')).catch(() => showToast('Copy failed', 'warning'));
};

window.editMessage = function(msgId) {
    const bubble = document.getElementById(`bubble-${msgId}`);
    if (!bubble) return;
    const currentText = bubble.innerText.trim();
    bubble.innerHTML = `<textarea id="edit-input-${msgId}" style="width:100%;background:var(--bg-surface);border:1px solid rgba(255,255,255,0.3);border-radius:6px;color:inherit;font-size:14px;font-family:inherit;padding:6px;resize:none;outline:none;">${currentText}</textarea>
    <div style="display:flex;gap:6px;margin-top:6px;">
        <button onclick="window.saveEdit('${msgId}')" style="padding:4px 12px;border-radius:6px;border:none;background:rgba(255,255,255,0.2);color:inherit;font-size:12px;font-weight:600;cursor:pointer;">Save</button>
        <button onclick="window.cancelEdit('${msgId}','${currentText.replace(/'/g,"&#39;")}')" style="padding:4px 12px;border-radius:6px;border:none;background:none;color:inherit;font-size:12px;cursor:pointer;opacity:0.7;">Cancel</button>
    </div>`;
    document.getElementById(`edit-input-${msgId}`)?.focus();
};

window.saveEdit = function(msgId) {
    const input = document.getElementById(`edit-input-${msgId}`);
    if (!input) return;
    const newContent = input.value.trim();
    const bubble = document.getElementById(`bubble-${msgId}`);
    if (bubble) bubble.innerHTML = `${newContent} <span style="font-size:10px;opacity:0.5;margin-left:6px;">(edited)</span>`;
    showToast('Message edited', 'success');
};

window.cancelEdit = function(msgId, original) {
    const bubble = document.getElementById(`bubble-${msgId}`);
    if (bubble) bubble.innerHTML = original;
};

window.deleteMessage = function(msgId) {
    const row = document.querySelector(`[data-msg-id="${msgId}"]`);
    if (row) {
        row.style.opacity = '0.5';
        row.style.transition = 'opacity 0.3s';
        setTimeout(() => row.remove(), 300);
        showToast('Message deleted', 'info');
    }
};

window.forwardMessage = function(msgId) {
    showToast('Forward message coming soon!', 'info');
};

window.toggleDetailsPanel = function() {
    const panel = document.getElementById('chat-details-panel');
    if (panel) {
        const isHidden = panel.style.display === 'none';
        panel.style.display = isHidden ? 'flex' : 'none';
    }
};

window.switchDetailsTab = function(tab) {
    document.querySelectorAll('.details-tab-btn').forEach(b => b.classList.remove('active'));
    const activeBtn = document.getElementById(`dtab-${tab}`);
    if (activeBtn) activeBtn.classList.add('active');

    const detailsContent = document.getElementById('details-content');
    if (!detailsContent) return;

    if (tab === 'tasks') {
        detailsContent.innerHTML = `
            <h4 class="font-bold text-sm text-primary mb-3">Group Tasks</h4>
            <div class="flex flex-col gap-2">
                <div class="flex items-center gap-2 text-xs py-1 border-b border-subtle">
                    <input type="checkbox" checked onchange="showToast('Task updated','success')">
                    <span class="text-secondary line-through">Review ML Documentation</span>
                </div>
                <div class="flex items-center gap-2 text-xs py-1 border-b border-subtle">
                    <input type="checkbox" onchange="showToast('Task updated','success')">
                    <span class="text-primary font-600">Integrate Auth Middleware</span>
                </div>
                <div class="flex items-center gap-2 text-xs py-1">
                    <input type="checkbox" onchange="showToast('Task updated','success')">
                    <span class="text-primary font-600">Prepare Demo Slides</span>
                </div>
            </div>
        `;
    } else if (tab === 'pinned') {
        detailsContent.innerHTML = `
            <h4 class="font-bold text-sm text-primary mb-3">Pinned Messages</h4>
            <div class="flex flex-col gap-3">
                <div style="background:var(--bg-surface-2);border-radius:8px;padding:8px;border:1px solid var(--border-subtle);">
                    <div class="font-bold text-xs text-brand-600">📢 Admin · Yesterday</div>
                    <p class="text-xs text-primary m-0 mt-1">Timetables have been shared via email. All the best!</p>
                </div>
            </div>
        `;
    } else if (tab === 'calendar') {
        detailsContent.innerHTML = `
            <h4 class="font-bold text-sm text-primary mb-3">Shared Schedule</h4>
            <div class="flex flex-col gap-3">
                <div style="border-left:3px solid var(--brand-500);padding-left:8px;">
                    <div class="font-bold text-xs text-primary">Kickoff Sync</div>
                    <div class="text-tertiary text-xs">Today, 5:00 PM - 5:30 PM</div>
                </div>
                <div style="border-left:3px solid var(--success-500);padding-left:8px;">
                    <div class="font-bold text-xs text-primary">ML Review Call</div>
                    <div class="text-tertiary text-xs">Tomorrow, 3:00 PM - 4:00 PM</div>
                </div>
            </div>
        `;
    } else {
        if (currentConvType === 'dm' && currentConvId) {
            const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent('User')}&background=6366f1&color=fff&size=96&bold=true`;
            updateDetailsPanel(currentConvId, 'User', avatar, tab);
        } else {
            detailsContent.innerHTML = `<p class="text-xs text-tertiary">Select a conversation to view ${tab}</p>`;
        }
    }
};

window.showCallModal = function(type) {
    const titles = { voice: '📞 Voice Call', video: '🎥 Video Call', screen: '🖥️ Screen Share' };
    const descs = { voice: 'Start a voice call with crystal clear audio', video: 'Start a HD video call', screen: 'Share your screen with the participant' };
    const icons = { voice: 'fa-phone', video: 'fa-video', screen: 'fa-desktop' };

    const overlay = document.createElement('div');
    overlay.className = 'call-modal-overlay';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    overlay.innerHTML = `
    <div class="call-modal-card">
        <div style="width:72px;height:72px;border-radius:50%;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;justify-content:center;font-size:28px;color:var(--text-primary);margin:0 auto 20px;box-shadow:0 8px 24px rgba(99,102,241,0.4);">
            <i class="fas ${icons[type]}"></i>
        </div>
        <h3 style="font-size:20px;font-weight:800;color:var(--text-primary);margin:0 0 8px;">${titles[type]}</h3>
        <p style="font-size:14px;color:var(--text-secondary);margin:0 0 24px;">${descs[type]}</p>
        <div style="display:flex;gap:10px;justify-content:center;margin-bottom:20px;">
            <button onclick="showToast('${titles[type]} started! 🎉','success');this.closest('.call-modal-overlay').remove();"
                style="padding:12px 28px;border-radius:12px;border:none;background:linear-gradient(135deg,#10b981,#059669);color:var(--text-primary);font-size:14px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(16,185,129,0.35);transition:all 0.2s;"
                onmouseover="this.style.transform='translateY(-1px)'" onmouseout="this.style.transform='none'">
                <i class="fas ${icons[type]}" style="margin-right:6px;"></i>Start ${type === 'screen' ? 'Sharing' : 'Call'}
            </button>
            <button onclick="this.closest('.call-modal-overlay').remove()"
                style="padding:12px 20px;border-radius:12px;border:1.5px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);font-size:14px;font-weight:600;cursor:pointer;transition:all 0.2s;"
                onmouseover="this.style.borderColor='var(--danger-500)';this.style.color='var(--danger-500)'" onmouseout="this.style.borderColor='var(--border-subtle)';this.style.color='var(--text-secondary)'">
                Cancel
            </button>
        </div>
        ${type === 'video' ? `
        <div style="background:var(--bg-surface-2);border-radius:10px;padding:10px 14px;font-size:12px;color:var(--text-secondary);">
            <i class="fas fa-shield-alt" style="color:var(--success-500);margin-right:6px;"></i>
            End-to-end encrypted · HD quality
        </div>` : ''}
    </div>`;
    document.body.appendChild(overlay);
};

window.getAISummary = function() {
    const overlay = document.createElement('div');
    overlay.className = 'call-modal-overlay';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    overlay.innerHTML = `
    <div class="call-modal-card" style="max-width:480px;text-align:left;">
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:20px;">
            <div style="width:44px;height:44px;border-radius:12px;background:linear-gradient(135deg,#6366f1,#8b5cf6);display:flex;align-items:center;justify-content:center;font-size:20px;flex-shrink:0;">✨</div>
            <div>
                <h3 style="font-size:17px;font-weight:800;color:var(--text-primary);margin:0;">AI Conversation Summary</h3>
                <div style="font-size:12px;color:var(--text-tertiary);">Generated by CampusAI</div>
            </div>
        </div>
        <div style="background:var(--bg-surface-2);border-radius:12px;padding:16px;margin-bottom:16px;border:1px solid var(--border-subtle);">
            <div style="font-size:13px;color:var(--text-primary);line-height:1.7;">
                <strong>📌 Key Points:</strong><br>
                • Team discussed the upcoming project deadline for the hackathon<br>
                • Arjun will handle the backend API integration<br>
                • Priya shared the ML model documentation<br>
                • Meeting scheduled for tomorrow at 5 PM<br><br>
                <strong>✅ Action Items:</strong><br>
                • Review the PR for authentication module<br>
                • Complete frontend components by Thursday<br>
                • Prepare demo slides for the presentation
            </div>
        </div>
        <div style="display:flex;gap:8px;">
            <button onclick="showToast('Summary copied!','success')" style="flex:1;padding:10px;border-radius:10px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-secondary);font-size:13px;font-weight:600;cursor:pointer;">
                <i class="fas fa-copy" style="margin-right:6px;"></i>Copy
            </button>
            <button onclick="showToast('Tasks extracted!','success')" style="flex:1;padding:10px;border-radius:10px;border:none;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:var(--text-primary);font-size:13px;font-weight:600;cursor:pointer;">
                <i class="fas fa-tasks" style="margin-right:6px;"></i>Extract Tasks
            </button>
            <button onclick="this.closest('.call-modal-overlay').remove()" style="width:42px;height:42px;border-radius:10px;border:1px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-tertiary);cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
                <i class="fas fa-times"></i>
            </button>
        </div>
    </div>`;
    document.body.appendChild(overlay);
};

window.getAISmartReply = function() {
    const row = document.getElementById('ai-suggestions-row');
    if (!row) return;
    const suggestions = [
        '👍 Sounds great!', '📅 Let me check my schedule', '🙌 Absolutely agree!',
        '⏰ Can we sync later today?', '✅ On it!', '🤔 Let me think about this'
    ];
    row.innerHTML = suggestions.map(s =>
        `<button class="smart-reply-chip" onclick="document.getElementById('chat-input').value='${s.replace(/'/g,"&#39;")}';document.getElementById('ai-suggestions-row').style.display='none';document.getElementById('chat-input').focus();">${s}</button>`
    ).join('');
    row.style.display = 'flex';
};

window.toggleDND = function() {
    isDND = !isDND;
    const btn = document.getElementById('dnd-btn');
    if (btn) {
        btn.innerHTML = isDND ? '<i class="fas fa-bell-slash"></i>' : '<i class="fas fa-bell"></i>';
        btn.style.background = isDND ? 'rgba(239,68,68,0.3)' : 'rgba(255,255,255,0.1)';
        btn.style.color = isDND ? '#f87171' : 'rgba(255,255,255,0.7)';
    }
    showToast(isDND ? '🔕 Do Not Disturb enabled' : '🔔 Notifications enabled', isDND ? 'warning' : 'success');
};

window.toggleMuteConv = function(id) {
    if (mutedConvs.has(id)) mutedConvs.delete(id); else mutedConvs.add(id);
    const btn = document.getElementById('mute-btn-header');
    if (btn) {
        const muted = mutedConvs.has(id);
        btn.innerHTML = `<i class="fas fa-bell${muted ? '-slash' : ''}"></i>`;
        btn.style.color = muted ? 'var(--brand-500)' : 'var(--text-secondary)';
    }
    showToast(mutedConvs.has(id) ? '🔕 Conversation muted' : '🔔 Conversation unmuted', 'info');
};

window.autoResizeTextarea = function(el) {
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 150) + 'px';
};

window.handleChatKey = function(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        document.getElementById('chat-form').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
    }
    if (e.key === 'Escape') {
        window.cancelReply();
        document.getElementById('emoji-picker-popup')?.remove();
        document.getElementById('input-emoji-picker').style.display = 'none';
    }
};

window.wrapText = function(before, after = '') {
    const input = document.getElementById('chat-input');
    if (!input) return;
    const start = input.selectionStart, end = input.selectionEnd;
    const selected = input.value.substring(start, end);
    const replacement = before + (selected || 'text') + (after || before);
    input.value = input.value.substring(0, start) + replacement + input.value.substring(end);
    input.focus();
    input.setSelectionRange(start + before.length, start + before.length + (selected || 'text').length);
    window.autoResizeTextarea(input);
};

window.insertList = function(prefix) {
    const input = document.getElementById('chat-input');
    if (!input) return;
    const pos = input.selectionStart;
    const before = input.value.substring(0, pos);
    const after = input.value.substring(pos);
    input.value = before + (before.endsWith('\n') || before === '' ? '' : '\n') + prefix + after;
    input.focus();
};

window.toggleInputEmoji = function() {
    const picker = document.getElementById('input-emoji-picker');
    if (!picker) return;
    const wrap = document.getElementById('chat-form-container');
    if (wrap) {
        const rect = wrap.getBoundingClientRect();
        picker.style.top = (rect.top - 210) + 'px';
        picker.style.left = rect.left + 'px';
    }
    picker.style.display = picker.style.display === 'none' ? 'flex' : 'none';
};

window.insertEmoji = function(emoji) {
    const input = document.getElementById('chat-input');
    if (!input) return;
    const pos = input.selectionStart;
    input.value = input.value.substring(0, pos) + emoji + input.value.substring(pos);
    input.focus();
    document.getElementById('input-emoji-picker').style.display = 'none';
};

window.handleFileAttach = function(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const names = files.map(f => f.name).join(', ');
    showToast(`📎 Attaching: ${names}`, 'info');
    // Simulate file message
    const win = document.getElementById('chat-window');
    if (win && currentConvId) {
        const now = new Date();
        const msg = {
            id: Date.now(), sender_id: state.currentUser.id,
            sender_name: state.currentUser.name, content: '',
            timestamp: `${now.toISOString().split('T')[0]} ${now.toTimeString().substring(0,5)}:00`,
            sender_photo: state.currentUser.profile_photo || '',
            fileAttachment: { name: files[0].name, size: (files[0].size/1024).toFixed(1) + ' KB' }
        };
        win.insertAdjacentHTML('beforeend', buildMessageBubble(msg, null));
        win.scrollTop = win.scrollHeight;
    }
};

window.handleMediaAttach = function(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    showToast(`🖼️ Media attached: ${files[0].name}`, 'success');
};

window.handleDrop = function(e) {
    e.preventDefault();
    const win = document.getElementById('chat-window');
    if (win) win.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files);
    if (files.length) showToast(`📎 Dropped ${files.length} file(s): ${files.map(f => f.name).join(', ')}`, 'info');
};

window.startVoiceMessage = function() {
    showToast('🎤 Voice message recording coming soon!', 'info');
};

window.openCreatePoll = function() {
    const overlay = document.createElement('div');
    overlay.className = 'call-modal-overlay';
    overlay.onclick = e => { if (e.target === overlay) overlay.remove(); };
    overlay.innerHTML = `
    <div class="call-modal-card" style="max-width:420px;text-align:left;">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:20px;">
            <h3 style="font-size:17px;font-weight:800;color:var(--text-primary);margin:0;display:flex;align-items:center;gap:8px;"><i class="fas fa-poll" style="color:var(--brand-500);"></i> Create Poll</h3>
            <button onclick="this.closest('.call-modal-overlay').remove()" style="background:none;border:none;color:var(--text-tertiary);cursor:pointer;font-size:16px;"><i class="fas fa-times"></i></button>
        </div>
        <input type="text" placeholder="Ask a question..." id="poll-question"
            style="width:100%;padding:10px 14px;border-radius:10px;border:1.5px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-primary);font-size:14px;font-family:inherit;outline:none;box-sizing:border-box;margin-bottom:12px;"
            onfocus="this.style.borderColor='var(--brand-300)'" onblur="this.style.borderColor='var(--border-subtle)'">
        <div id="poll-options-list">
            <input type="text" placeholder="Option 1" style="width:100%;padding:9px 14px;border-radius:8px;border:1.5px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-primary);font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;margin-bottom:8px;">
            <input type="text" placeholder="Option 2" style="width:100%;padding:9px 14px;border-radius:8px;border:1.5px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-primary);font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;margin-bottom:8px;">
        </div>
        <button onclick="window.addPollOption()" style="background:none;border:1px dashed var(--border-subtle);color:var(--text-tertiary);padding:8px;border-radius:8px;width:100%;font-size:13px;cursor:pointer;margin-bottom:16px;transition:all 0.15s;" onmouseover="this.style.borderColor='var(--brand-300)';this.style.color='var(--brand-500)'" onmouseout="this.style.borderColor='var(--border-subtle)';this.style.color='var(--text-tertiary)'">
            <i class="fas fa-plus" style="margin-right:6px;"></i>Add Option
        </button>
        <div style="display:flex;gap:10px;">
            <button onclick="this.closest('.call-modal-overlay').remove()" style="flex:1;padding:10px;border-radius:10px;border:1px solid var(--border-subtle);background:none;color:var(--text-secondary);font-size:13px;font-weight:600;cursor:pointer;">Cancel</button>
            <button onclick="window.sendPoll();this.closest('.call-modal-overlay').remove()" style="flex:2;padding:10px;border-radius:10px;border:none;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:var(--text-primary);font-size:13px;font-weight:700;cursor:pointer;">
                <i class="fas fa-paper-plane" style="margin-right:6px;"></i>Send Poll
            </button>
        </div>
    </div>`;
    document.body.appendChild(overlay);
};

window.addPollOption = function() {
    const list = document.getElementById('poll-options-list');
    if (!list || list.children.length >= 6) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = `Option ${list.children.length + 1}`;
    input.style.cssText = 'width:100%;padding:9px 14px;border-radius:8px;border:1.5px solid var(--border-subtle);background:var(--bg-surface-2);color:var(--text-primary);font-size:13px;font-family:inherit;outline:none;box-sizing:border-box;margin-bottom:8px;';
    list.appendChild(input);
};

window.sendPoll = function() {
    const question = document.getElementById('poll-question')?.value || 'Poll';
    const opts = Array.from(document.querySelectorAll('#poll-options-list input')).map(i => ({ text: i.value || 'Option', votes: Math.floor(Math.random() * 10) }));
    const win = document.getElementById('chat-window');
    if (win) {
        const now = new Date();
        const msg = {
            id: Date.now(), sender_id: state.currentUser.id,
            sender_name: state.currentUser.name, content: '',
            timestamp: `${now.toISOString().split('T')[0]} ${now.toTimeString().substring(0,5)}:00`,
            sender_photo: state.currentUser.profile_photo || '',
            poll: { question, options: opts, endsIn: 'Ends in 24 hours' }
        };
        win.insertAdjacentHTML('beforeend', buildMessageBubble(msg, null));
        win.scrollTop = win.scrollHeight;
        showToast('📊 Poll sent!', 'success');
    }
};

window.votePoll = function(optIndex) {
    showToast(`✅ Vote recorded for option ${optIndex + 1}!`, 'success');
};

window.openImagePreview = function(url) {
    const overlay = document.createElement('div');
    overlay.className = 'call-modal-overlay';
    overlay.onclick = () => overlay.remove();
    overlay.innerHTML = `<div style="max-width:90vw;max-height:90vh;position:relative;">
        <img loading="lazy" src="${url}" style="max-width:100%;max-height:85vh;border-radius:12px;object-fit:contain;">
        <button onclick="this.parentElement.parentElement.remove()" style="position:absolute;top:-12px;right:-12px;width:32px;height:32px;border-radius:50%;background:var(--bg-surface);border:1px solid var(--border-subtle);color:var(--text-primary);cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;box-shadow:var(--shadow-md);">✕</button>
    </div>`;
    document.body.appendChild(overlay);
};

// Expose fetchChatHistory globally for load-more button
window.fetchChatHistory = function(reset = false) {
    return fetchChatHistory(reset);
};

window.selectChatUser = selectChatUser;
window.filterChats = filterChats;
window.handleSendMessage = handleSendMessage;
window.simulateTypingReply = simulateTypingReply;
