// --- views/chat.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export function renderChat() {
    return `
    <div class="container">
        <h1 class="mb-2"><i class="fas fa-comment-dots text-primary"></i> Messages</h1>
        <div style="display: flex; gap: 1rem; height: 70vh; flex-wrap:wrap;">
            
            <!-- Left Side: Conversation List -->
            <div class="card" style="flex:1; min-width: 280px; display: flex; flex-direction: column; padding: 0; background: var(--card-bg);">
                <div style="padding: 1rem; border-bottom: 1px solid var(--border);">
                    <div class="search-bar" style="width: 100%;">
                        <i class="fas fa-search"></i>
                        <input type="text" id="chat-search" placeholder="Search conversations..." style="width: 100%;" onkeyup="filterChats(event)">
                    </div>
                </div>
                <div id="chat-users-list" style="flex: 1; overflow-y: auto;">
                    <p class="text-center text-muted mt-2">Loading chats...</p>
                </div>
            </div>
            
            <!-- Right Side: Active Chat -->
            <div class="card" style="flex:2; min-width: 300px; display: flex; flex-direction: column; padding: 0; background: var(--card-bg);">
                <div id="chat-header" style="padding: 1rem 1.5rem; border-bottom: 1px solid var(--border); background: rgba(124, 58, 237, 0.05);">
                    <h3 style="margin: 0; color: var(--text-muted); text-align: center; margin-top: 1rem;">Select a conversation</h3>
                </div>
                
                <div id="chat-window" style="flex: 1; overflow-y: auto; padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem;">
                    <!-- Messages -->
                </div>
                
                <div id="typing-indicator" class="hidden" style="padding: 0.5rem 1.5rem; font-size: 0.8rem; color: var(--primary); font-style: italic;">
                    Typing<span class="dot-anim">...</span>
                </div>

                <div id="chat-form-container" style="padding: 1rem; border-top: 1px solid var(--border); display: none;">
                    <form id="chat-form" style="display: flex; gap: 0.8rem;" onsubmit="handleSendMessage(event)">
                        <input type="text" id="chat-input" style="flex: 1; border-radius: 20px;" placeholder="Type a message..." required oninput="handleTyping()">
                        <button type="submit" class="btn" style="border-radius: 50%; width: 45px; height: 45px; padding: 0; display:flex; justify-content:center; align-items:center;">
                            <i class="fas fa-paper-plane"></i>
                        </button>
                    </form>
                </div>
            </div>
        </div>
    </div>
    `;
}

let rawChatList = [];
let typingTimeout = null;
let currentChatCursor = null;

export async function fetchRecentChats() {
    try {
        const data = await apiCall('/recent_chats');
        rawChatList = data.recent_chats || [];
        renderChatList(rawChatList);
    } catch (e) { console.error(e); }
}

export async function fetchChatHistory(reset = true) {
    if (!state.selectedChatUser) return;
    
    if (reset) {
        currentChatCursor = null;
    }
    
    try {
        let url = `/chat/${state.selectedChatUser}`;
        if (currentChatCursor) {
            url += `?cursor=${encodeURIComponent(currentChatCursor)}`;
        }
        
        const data = await apiCall(url, 'GET');
        const win = document.getElementById('chat-window');
        if (!win) return;
        
        // Remove load more button
        const oldBtn = document.getElementById('load-more-chat-btn');
        if (oldBtn) oldBtn.remove();
        
        const msgsHtml = data.messages.map(m => {
            const isMine = m.sender_id === state.currentUser.id;
            return `
                <div style="display: flex; flex-direction: column; align-items: ${isMine ? 'flex-end' : 'flex-start'}; gap: 0.2rem;">
                    <div style="background: ${isMine ? 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)' : 'rgba(255,255,255,0.05)'}; 
                                color: ${isMine ? 'white' : 'var(--text-main)'}; 
                                border: 1px solid ${isMine ? 'transparent' : 'var(--border)'};
                                padding: 0.8rem 1.2rem; 
                                border-radius: ${isMine ? '16px 16px 0 16px' : '16px 16px 16px 0'}; 
                                max-width: 75%; box-shadow: 0 4px 6px rgba(0,0,0,0.05);">
                        <p style="margin:0; font-size: 0.95rem; line-height:1.4;">${m.content}</p>
                    </div>
                    <span style="font-size:0.7rem; color:var(--text-muted); padding: 0 0.5rem;">${m.timestamp.split(' ')[1].substring(0, 5)}</span>
                </div>
            `;
        }).join('');
        
        if (reset) {
            win.innerHTML = msgsHtml;
            win.scrollTop = win.scrollHeight;
        } else {
            // Prepend new messages and try to keep scroll position
            const oldScrollHeight = win.scrollHeight;
            win.insertAdjacentHTML('afterbegin', msgsHtml);
            win.scrollTop = win.scrollHeight - oldScrollHeight;
        }
        
        currentChatCursor = data.next_cursor;
        
        if (data.has_more) {
            win.insertAdjacentHTML('afterbegin', `
                <div id="load-more-chat-btn" class="text-center mb-2">
                    <button class="btn btn-outline" style="padding: 0.3rem 1rem; font-size: 0.8rem;" onclick="window.fetchChatHistory(false)">Load Older Messages</button>
                </div>
            `);
        }
    } catch (e) { console.error(e); }
}

export function renderChatList(list) {
    const container = document.getElementById('chat-users-list');
    if (!container) return;

    if (list.length === 0) {
        container.innerHTML = '<p class="text-center text-muted mt-2">No active conversations.</p>';
        return;
    }

    container.innerHTML = list.map(c => `
        <div style="padding: 1rem; border-bottom: 1px solid var(--border); cursor: pointer; display: flex; gap: 1rem; align-items: center; transition: background 0.2s;" 
             onclick="selectChatUser(${c.other_user_id}, '${c.other_user_name.replace(/'/g, "\\'")}', '${c.other_user_photo || ''}')" class="hover-bg">
            <div style="position: relative;">
                <img src="${c.other_user_photo ? 'http://127.0.0.1:5000' + c.other_user_photo : 'https://via.placeholder.com/40'}" class="avatar-small">
                ${c.is_unread ? '<span class="badge-dot" style="width:12px; height:12px; border: 2px solid white; right: 0;"></span>' : ''}
            </div>
            <div style="flex: 1; overflow: hidden;">
                <div style="display: flex; justify-content: space-between; align-items: baseline;">
                    <strong style="color: var(--text-main); font-size: 0.95rem;">${c.other_user_name}</strong>
                    <span style="font-size: 0.75rem; color: var(--text-muted);">${c.timestamp.split(' ')[1].substring(0, 5)}</span>
                </div>
                <p style="margin: 0; font-size: 0.85rem; color: ${c.is_unread ? 'var(--text-main)' : 'var(--text-muted)'}; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: ${c.is_unread ? '600' : 'normal'};">
                    ${c.latest_message}
                </p>
            </div>
        </div>
    `).join('');
}

export function filterChats(e) {
    const term = e.target.value.toLowerCase();
    const filtered = rawChatList.filter(c => c.other_user_name.toLowerCase().includes(term) || c.latest_message.toLowerCase().includes(term));
    renderChatList(filtered);
}

export function selectChatUser(id, name, photoUrl) {
    state.selectedChatUser = id;  // Store as ID (number) so socket msg comparison works

    // Update Header
    document.getElementById('chat-header').innerHTML = `
        <div style="display: flex; align-items: center; gap: 1rem;">
            <img src="${photoUrl ? 'http://127.0.0.1:5000' + photoUrl : 'https://via.placeholder.com/40'}" class="avatar-small">
            <h3 style="margin: 0; color: var(--text-main);">${name}</h3>
        </div>
    `;

    document.getElementById('chat-form-container').style.display = 'block';
    fetchChatHistory();
}

export function handleTyping() {
    // In a real app with WebSockets, this emits a 'typing' event.
    // We are simulating it as requested.
}

export function simulateTypingReply() {
    clearTimeout(typingTimeout);
    typingTimeout = setTimeout(() => {
        const ind = document.getElementById('typing-indicator');
        if (ind) {
            ind.classList.remove('hidden');
            setTimeout(() => {
                if (ind) ind.classList.add('hidden');
            }, 3000);
        }
    }, 2000);
}

export async function handleSendMessage(e) {
    e.preventDefault();
    if (!state.selectedChatUser) return;
    const input = document.getElementById('chat-input');
    const content = input.value;
    if (!content.trim()) return;

    // Optimistic UI append
    const win = document.getElementById('chat-window');
    win.innerHTML += `
        <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.2rem;">
            <div style="background: linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%); 
                        color: white; padding: 0.8rem 1.2rem; border-radius: 16px 16px 0 16px; max-width: 75%; opacity: 0.7;">
                <p style="margin:0; font-size: 0.95rem;">${content}</p>
            </div>
            <span style="font-size:0.7rem; color:var(--text-muted); padding: 0 0.5rem;">Sending...</span>
        </div>
    `;
    win.scrollTop = win.scrollHeight;
    input.value = '';

    try {
        await apiCall('/chat', 'POST', { receiver_id: state.selectedChatUser, content });
        fetchChatHistory();
        fetchRecentChats(); // refresh list to bump to top
    } catch (e) { console.error(e); }
}

