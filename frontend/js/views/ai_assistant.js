// --- views/ai_assistant.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export function renderAIAssistant() {
    return `
    <div class="container" style="max-width: 800px;">
        <h1 class="mb-1"><i class="fas fa-robot" style="color: var(--secondary)"></i> CampusConnect AI Assistant</h1>
        <p class="text-muted mb-2">Ask me about events, attendance, projects, skills, and more!</p>
        
        <div class="card" style="display: flex; flex-direction: column; height: 65vh; padding: 0;">
            <!-- Chat Messages -->
            <div id="ai-chat-window" style="flex: 1; overflow-y: auto; padding: 1.5rem; display: flex; flex-direction: column; gap: 1rem;">
                <div style="display: flex; flex-direction: column; align-items: flex-start; gap: 0.3rem;">
                    <div style="background: rgba(124, 58, 237, 0.1); border: 1px solid var(--border); padding: 1rem 1.2rem; border-radius: 16px 16px 16px 0; max-width: 80%;">
                        <p style="margin:0; color: var(--text-main);">👋 Hi ${state.currentUser.name.split(' ')[0]}! I'm your CampusConnect AI assistant. Try asking about:<br><br>
                        <strong>attendance</strong> • <strong>events</strong> • <strong>projects</strong> • <strong>skills</strong> • <strong>recommendations</strong><br><br>
                        Or just type <strong>help</strong> to see all options!</p>
                    </div>
                </div>
            </div>
            
            <!-- Input -->
            <div style="padding: 1rem; border-top: 1px solid var(--border);">
                <form id="ai-chat-form" style="display: flex; gap: 0.8rem;" onsubmit="handleAIChat(event)">
                    <input type="text" id="ai-input" style="flex: 1; border-radius: 20px;" placeholder="Ask me anything about CampusConnect..." required>
                    <button type="submit" class="btn" style="border-radius: 50%; width: 45px; height: 45px; padding: 0; display:flex; justify-content:center; align-items:center;">
                        <i class="fas fa-paper-plane"></i>
                    </button>
                </form>
            </div>
        </div>
    </div>
    `;
}

export async function handleAIChat(e) {
    e.preventDefault();
    const input = document.getElementById('ai-input');
    const message = input.value.trim();
    if (!message) return;
    
    const win = document.getElementById('ai-chat-window');
    
    // Show user message
    win.innerHTML += `
        <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 0.2rem;">
            <div style="background: linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%); color: white; padding: 0.8rem 1.2rem; border-radius: 16px 16px 0 16px; max-width: 80%;">
                <p style="margin:0;">${message}</p>
            </div>
        </div>
    `;
    input.value = '';
    win.scrollTop = win.scrollHeight;
    
    // Show typing indicator
    const typingId = 'ai-typing-' + Date.now();
    win.innerHTML += `<div id="${typingId}" style="display: flex; align-items: center; gap: 0.5rem; color: var(--text-muted); font-style: italic; font-size: 0.9rem;"><i class="fas fa-circle-notch fa-spin"></i> Thinking...</div>`;
    win.scrollTop = win.scrollHeight;
    
    try {
        const data = await apiCall('/ai/chat', 'POST', { message });
        document.getElementById(typingId)?.remove();
        
        win.innerHTML += `
            <div style="display: flex; flex-direction: column; align-items: flex-start; gap: 0.3rem;">
                <div style="background: rgba(124, 58, 237, 0.08); border: 1px solid var(--border); padding: 1rem 1.2rem; border-radius: 16px 16px 16px 0; max-width: 80%;">
                    <p style="margin:0; color: var(--text-main);">${data.response.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>')}</p>
                </div>
            </div>
        `;
    } catch(e) {
        document.getElementById(typingId)?.remove();
        win.innerHTML += `<div style="color: var(--danger); font-size: 0.9rem;">Sorry, I couldn't process that right now. Please try again.</div>`;
    }
    win.scrollTop = win.scrollHeight;
}

