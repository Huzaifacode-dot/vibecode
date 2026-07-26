// --- views/ai_assistant.js ---

import { state, API_URL } from '../core/state.js';
import { apiCall } from '../core/api.js';

let styleInjected = false;

function injectAIStyles() {
    if (styleInjected) return;
    styleInjected = true;
    
    // Remove old style tag if it exists (for HMR or multiple injections)
    const oldStyle = document.getElementById('ai-assistant-styles');
    if (oldStyle) oldStyle.remove();
    
    const style = document.createElement('style');
    style.id = 'ai-assistant-styles';
    style.textContent = `
    .gpt-layout {
        display: flex;
        height: calc(100vh - 120px);
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-xl);
        overflow: hidden;
        box-shadow: var(--shadow-sm);
    }
    
    .gpt-sidebar {
        width: 260px;
        background: var(--bg-surface-2);
        border-right: 1px solid var(--border-subtle);
        display: flex;
        flex-direction: column;
        padding: var(--space-4);
    }
    @media (max-width: 768px) {
        .gpt-sidebar { display: none; }
    }
    
    .gpt-new-chat-btn {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        color: var(--text-primary);
        font-weight: 500;
        cursor: pointer;
        transition: background 0.2s;
        width: 100%;
        margin-bottom: var(--space-4);
    }
    .gpt-new-chat-btn:hover { background: var(--bg-surface-hover); }
    
    .gpt-history-section {
        flex: 1;
        overflow-y: auto;
    }
    .gpt-history-title {
        font-size: 11px;
        text-transform: uppercase;
        color: var(--text-tertiary);
        font-weight: 700;
        margin-bottom: 8px;
        padding-left: 8px;
    }
    .gpt-history-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 12px;
        color: var(--text-secondary);
        font-size: 13px;
        border-radius: var(--radius-md);
        cursor: pointer;
        transition: background 0.2s, color 0.2s;
        margin-bottom: 2px;
    }
    .gpt-history-item:hover, .gpt-history-item.active {
        background: var(--bg-surface);
        color: var(--text-primary);
    }
    
    .gpt-main {
        flex: 1;
        display: flex;
        flex-direction: column;
        position: relative;
        background: var(--bg-surface);
    }
    
    .gpt-chat-container {
        flex: 1;
        overflow-y: auto;
        padding: var(--space-6) 0;
        scroll-behavior: smooth;
    }
    
    .gpt-empty-state {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        padding: var(--space-8);
        height: 100%;
    }
    
    .gpt-logo-lg {
        width: 72px;
        height: 72px;
        border-radius: 20px;
        background: var(--brand-gradient);
        color: white;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 32px;
        margin-bottom: var(--space-4);
        box-shadow: var(--shadow-md);
    }
    
    .gpt-prompts-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: var(--space-4);
        max-width: 720px;
        width: 100%;
    }
    .gpt-prompt-card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-lg);
        padding: var(--space-4);
        text-align: left;
        cursor: pointer;
        transition: transform 0.2s, border-color 0.2s;
    }
    .gpt-prompt-card:hover {
        transform: translateY(-2px);
        border-color: var(--brand-300);
    }
    
    .gpt-input-area {
        padding: var(--space-4) var(--space-6);
        background: var(--bg-surface);
        border-top: 1px solid var(--border-subtle);
    }
    .gpt-input-box {
        display: flex;
        flex-direction: column;
        background: var(--bg-body);
        border: none;
        border-radius: var(--radius-xl);
        padding: 12px 16px;
        transition: box-shadow 0.2s, background 0.2s;
    }
    .gpt-input-box:focus-within {
        background: var(--bg-surface-2);
        box-shadow: 0 0 0 2px var(--brand-400);
    }
    
    .gpt-input-field {
        background: transparent !important;
        border: none !important;
        color: var(--text-primary);
        font-size: 15px;
        font-family: inherit;
        outline: none !important;
        box-shadow: none !important;
        resize: none;
        width: 100%;
        min-height: 24px;
        max-height: 200px;
        padding: 0 !important;
        margin: 0 !important;
    }
    
    .gpt-input-actions {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-top: 8px;
        border: none !important;
    }
    .gpt-action-btns {
        display: flex;
        gap: 6px;
    }
    .gpt-icon-btn {
        background: none;
        border: none;
        color: var(--text-tertiary);
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background 0.2s, color 0.2s;
        font-size: 14px;
    }
    .gpt-icon-btn:hover {
        background: var(--bg-surface-2);
        color: var(--text-secondary);
    }
    
    .gpt-send-btn {
        background: var(--brand-500);
        color: white;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: none;
        cursor: pointer;
        transition: background 0.2s;
    }
    .gpt-send-btn:hover { background: var(--brand-600); }
    
    .gpt-message-wrapper {
        padding: var(--space-4) var(--space-6);
        animation: fadeIn 0.3s ease-out;
    }
    .gpt-message-wrapper.user {
        background: transparent;
    }
    .gpt-message-wrapper.ai {
        background: var(--bg-surface-2);
    }
    
    .gpt-message-inner {
        max-width: 760px;
        margin: 0 auto;
        display: flex;
        gap: var(--space-4);
    }
    
    .gpt-avatar {
        width: 36px;
        height: 36px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-weight: 700;
        font-size: 15px;
        flex-shrink: 0;
    }
    .gpt-avatar.user {
        background: var(--brand-gradient);
        color: white;
    }
    .gpt-avatar.ai {
        background: var(--bg-surface);
        color: var(--brand-500);
        border: 1.5px solid var(--border-subtle);
    }
    
    .gpt-message-content {
        flex: 1;
        min-width: 0;
        color: var(--text-primary);
        font-size: 14px;
        line-height: 1.6;
    }
    
    .typing-dots {
        display: flex;
        gap: 4px;
        align-items: center;
        height: 24px;
    }
    .typing-dots span {
        width: 6px;
        height: 6px;
        background: var(--text-tertiary);
        border-radius: 50%;
        animation: typing 1.4s infinite ease-in-out both;
    }
    .typing-dots span:nth-child(1) { animation-delay: -0.32s; }
    .typing-dots span:nth-child(2) { animation-delay: -0.16s; }
    .typing-dots span:nth-child(3) { animation-delay: -0.08s; }
    
    @keyframes typing {
        0%, 80%, 100% { transform: scale(0); }
        40% { transform: scale(1); }
    }
    
    .attachment-preview-bar {
        display: flex;
        align-items: center;
        gap: 10px;
        background: var(--bg-surface-2);
        padding: 6px 12px;
        border-radius: 8px;
        margin-bottom: 8px;
        border: 1px solid var(--border-subtle);
        font-size: 12px;
        color: var(--text-secondary);
    }
    `;
    document.head.appendChild(style);
}

// Initialize with no history for real backend integration
let activeChatId = null;
let attachedFile = null;
let attachedImage = null;

export function renderAIAssistant() {
    injectAIStyles();
    
    const userName = state.currentUser ? state.currentUser.name : 'Student';
    const initialAvatar = userName.charAt(0).toUpperCase();

    // Load from local storage
    if (!localStorage.getItem('ai_chat_history')) {
        localStorage.setItem('ai_chat_history', JSON.stringify([]));
    }
    
    setTimeout(() => {
        loadAIHistorySidebar();
        loadActiveChatMessages();
    }, 100);

    return `
    <div class="container h-full">
        <div class="gpt-layout">
            <!-- Sidebar -->
            <div class="gpt-sidebar">
                <button class="gpt-new-chat-btn" onclick="window.startNewAIChat()">
                    <span class="flex items-center gap-2"><i class="fas fa-plus"></i> New Chat</span>
                    <i class="far fa-edit"></i>
                </button>
                
                <div class="gpt-history-section" id="gpt-sidebar-history">
                    <!-- Dynamic history goes here -->
                </div>
            </div>
            
            <!-- Main Chat Area -->
            <div class="gpt-main">
                <div id="gpt-chat-container" class="gpt-chat-container">
                    <!-- Active messages go here -->
                </div>
                
                <!-- Input Area -->
                <div class="gpt-input-area">
                    <!-- Attachment Preview -->
                    <div id="ai-attachment-preview" class="hidden"></div>
                    
                    <div class="gpt-input-box">
                        <textarea id="gpt-input-field" class="gpt-input-field" placeholder="Message CampusConnect AI..." rows="1" 
                            oninput="this.style.height = ''; this.style.height = Math.min(this.scrollHeight, 200) + 'px';" 
                            onkeydown="if(event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); window.submitAIChat(); }"></textarea>
                        
                        <div class="gpt-input-actions">
                            <div class="gpt-action-btns">
                                <button class="gpt-icon-btn" title="Attach File" onclick="document.getElementById('ai-file-uploader').click()"><i class="fas fa-paperclip"></i></button>
                                <button class="gpt-icon-btn" title="Image Analysis" onclick="document.getElementById('ai-image-uploader').click()"><i class="fas fa-camera"></i></button>
                                <button class="gpt-icon-btn" title="Voice Input" onclick="window.triggerAIVoice()"><i class="fas fa-microphone"></i></button>
                            </div>
                            <button id="gpt-send-btn" class="gpt-send-btn" onclick="window.submitAIChat()">
                                <i class="fas fa-arrow-up"></i>
                            </button>
                        </div>
                    </div>
                    
                    <!-- Hidden inputs -->
                    <input type="file" id="ai-file-uploader" style="display:none" onchange="window.handleAIFileSelect(event)">
                    <input type="file" id="ai-image-uploader" style="display:none" accept="image/*" onchange="window.handleAIImageSelect(event)">
                    
                    <div class="text-center text-tertiary mt-2" style="font-size: 11px;">
                        CampusConnect AI can make mistakes. Consider verifying important information.
                    </div>
                </div>
            </div>
        </div>
    </div>
    `;
}

function loadAIHistorySidebar() {
    const list = JSON.parse(localStorage.getItem('ai_chat_history') || '[]');
    const container = document.getElementById('gpt-sidebar-history');
    if (!container) return;

    const pinned = list.filter(c => c.isPinned);
    const regular = list.filter(c => !c.isPinned);

    let html = '';

    if (pinned.length > 0) {
        html += `<div class="gpt-history-title">Pinned</div>`;
        pinned.forEach(c => {
            html += `
            <div class="gpt-history-item ${activeChatId === c.id ? 'active' : ''}" onclick="window.selectAIChat('${c.id}')">
                <span class="flex items-center gap-2"><i class="fas fa-thumbtack text-brand-500"></i> ${c.title}</span>
                <i class="fas fa-trash text-xs opacity-0 hover:opacity-100" style="color:var(--danger-500);cursor:pointer;" onclick="event.stopPropagation(); window.deleteAIChat('${c.id}')"></i>
            </div>`;
        });
    }

    html += `<div class="gpt-history-title mt-4">Conversations</div>`;
    if (regular.length === 0 && pinned.length === 0) {
        html += `<div class="text-xs text-tertiary pl-2">No previous conversations.</div>`;
    } else {
        regular.forEach(c => {
            html += `
            <div class="gpt-history-item ${activeChatId === c.id ? 'active' : ''}" onclick="window.selectAIChat('${c.id}')">
                <span class="flex items-center gap-2"><i class="far fa-comment-alt"></i> ${c.title}</span>
                <i class="fas fa-trash text-xs opacity-0 hover:opacity-100" style="color:var(--danger-500);cursor:pointer;" onclick="event.stopPropagation(); window.deleteAIChat('${c.id}')"></i>
            </div>`;
        });
    }

    container.innerHTML = html;
}

function loadActiveChatMessages() {
    const list = JSON.parse(localStorage.getItem('ai_chat_history') || '[]');
    const chat = list.find(c => c.id === activeChatId);
    const container = document.getElementById('gpt-chat-container');
    if (!container) return;

    if (!chat || chat.messages.length === 0) {
        container.innerHTML = `
        <div class="gpt-empty-state" id="gpt-empty-state">
            <div class="gpt-logo-lg"><i class="fas fa-robot"></i></div>
            <h2 class="text-2xl font-bold text-primary mb-1">AI Workspace</h2>
            <p class="text-secondary text-xs mb-6">Choose a workspace tool or ask anything below</p>
            
            <div class="gpt-prompts-grid">
                <div class="gpt-prompt-card" onclick="window.sendAIPrompt('[Resume Builder] Help me draft a professional resume summary.')">
                    <div class="font-600 text-primary text-sm mb-1"><i class="fas fa-file-alt text-brand-500 mr-2"></i>Resume Builder</div>
                    <div class="text-xs text-secondary">Draft summary & experience sections</div>
                </div>
                <div class="gpt-prompt-card" onclick="window.sendAIPrompt('[ATS Analysis] Suggest resume keywords for: Software Engineer.')">
                    <div class="font-600 text-primary text-sm mb-1"><i class="fas fa-check-circle text-success-500 mr-2"></i>ATS Analysis</div>
                    <div class="text-xs text-secondary">Check keyword matches & score</div>
                </div>
                <div class="gpt-prompt-card" onclick="window.sendAIPrompt('[Interview Coach] Start a mock interview for a developer role.')">
                    <div class="font-600 text-primary text-sm mb-1"><i class="fas fa-user-tie text-warning-500 mr-2"></i>Interview Coach</div>
                    <div class="text-xs text-secondary">Interactive technical & behavioral prep</div>
                </div>
                <div class="gpt-prompt-card" onclick="window.sendAIPrompt('[Study Planner] Create a study plan for Machine Learning.')">
                    <div class="font-600 text-primary text-sm mb-1"><i class="fas fa-calendar-alt text-info-500 mr-2"></i>Study Planner</div>
                    <div class="text-xs text-secondary">Organize subjects & track progress</div>
                </div>
            </div>
        </div>`;
        return;
    }

    const userName = state.currentUser ? state.currentUser.name : 'Student';
    const initialAvatar = userName.charAt(0).toUpperCase();

    container.innerHTML = chat.messages.map(m => {
        if (m.sender === 'user') {
            return `
            <div class="gpt-message-wrapper user">
                <div class="gpt-message-inner">
                    <div class="gpt-avatar user">${initialAvatar}</div>
                    <div class="gpt-message-content">
                        <p class="m-0 font-600">${m.content}</p>
                        ${m.fileName ? `<div class="attachment-preview-bar mt-2"><i class="fas fa-file"></i> ${m.fileName}</div>` : ''}
                        ${m.imageUrl ? `<img loading="lazy" src="${m.imageUrl}" style="max-width:300px;border-radius:8px;margin-top:8px;display:block;">` : ''}
                    </div>
                </div>
            </div>`;
        } else {
            return `
            <div class="gpt-message-wrapper ai">
                <div class="gpt-message-inner">
                    <div class="gpt-avatar ai"><i class="fas fa-robot"></i></div>
                    <div class="gpt-message-content">
                        ${parseMarkdown(m.content)}
                    </div>
                </div>
            </div>`;
        }
    }).join('');
    container.scrollTop = container.scrollHeight;
}

window.selectAIChat = (id) => {
    activeChatId = id;
    loadAIHistorySidebar();
    loadActiveChatMessages();
};

window.startNewAIChat = () => {
    const list = JSON.parse(localStorage.getItem('ai_chat_history') || '[]');
    const newId = 'chat_' + Date.now();
    list.push({ id: newId, title: "New Conversation", isPinned: false, messages: [] });
    localStorage.setItem('ai_chat_history', JSON.stringify(list));
    
    activeChatId = newId;
    loadAIHistorySidebar();
    loadActiveChatMessages();
    
    document.getElementById('gpt-input-field').focus();
};

window.deleteAIChat = (id) => {
    let list = JSON.parse(localStorage.getItem('ai_chat_history') || '[]');
    list = list.filter(c => c.id !== id);
    localStorage.setItem('ai_chat_history', JSON.stringify(list));
    
    if (activeChatId === id) {
        activeChatId = list.length > 0 ? list[0].id : '';
    }
    loadAIHistorySidebar();
    loadActiveChatMessages();
};

window.handleAIFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    attachedFile = file;
    
    const preview = document.getElementById('ai-attachment-preview');
    preview.innerHTML = `
        <div class="attachment-preview-bar">
            <i class="fas fa-file"></i>
            <span>${file.name} (${(file.size/1024).toFixed(1)} KB)</span>
            <i class="fas fa-times" style="cursor:pointer;margin-left:auto;" onclick="window.clearAIAttachments()"></i>
        </div>`;
    preview.classList.remove('hidden');
};

window.handleAIImageSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (ev) => {
        attachedImage = ev.target.result;
        const preview = document.getElementById('ai-attachment-preview');
        preview.innerHTML = `
            <div class="attachment-preview-bar">
                <i class="fas fa-image"></i>
                <span>${file.name}</span>
                <i class="fas fa-times" style="cursor:pointer;margin-left:auto;" onclick="window.clearAIAttachments()"></i>
            </div>
            <img loading="lazy" src="${attachedImage}" style="max-height:80px;border-radius:6px;margin-bottom:8px;display:block;">`;
        preview.classList.remove('hidden');
    };
    reader.readAsDataURL(file);
};

window.clearAIAttachments = () => {
    attachedFile = null;
    attachedImage = null;
    const preview = document.getElementById('ai-attachment-preview');
    preview.innerHTML = '';
    preview.classList.add('hidden');
};

window.triggerAIVoice = () => {
    showToast('🎤 Voice input listening...', 'success');
    const input = document.getElementById('gpt-input-field');
    input.value = "Listening...";
    setTimeout(() => {
        input.value = "Create a custom Python script to train a decision tree model.";
    }, 2000);
};

window.sendAIPrompt = (text) => {
    const input = document.getElementById('gpt-input-field');
    if (input) {
        input.value = text;
        input.style.height = 'auto';
        window.submitAIChat();
    }
};

window.submitAIChat = async () => {
    const input = document.getElementById('gpt-input-field');
    const message = input.value.trim();
    if (!message && !attachedFile && !attachedImage) return;

    input.value = '';
    input.style.height = 'auto';
    
    // Hide attachment preview
    window.clearAIAttachments();

    // Check if we have an active chat ID
    const list = JSON.parse(localStorage.getItem('ai_chat_history') || '[]');
    let chat = list.find(c => c.id === activeChatId);
    if (!chat) {
        const newId = 'chat_' + Date.now();
        chat = { id: newId, title: message.substring(0, 30) + '...', isPinned: false, messages: [] };
        list.push(chat);
        activeChatId = newId;
    } else if (chat.messages.length === 0) {
        chat.title = message.substring(0, 30) + '...';
    }

    // Add user message to history
    const userMsgObj = { sender: 'user', content: message };
    if (attachedFile) userMsgObj.fileName = attachedFile.name;
    if (attachedImage) userMsgObj.imageUrl = attachedImage;
    chat.messages.push(userMsgObj);
    localStorage.setItem('ai_chat_history', JSON.stringify(list));

    loadAIHistorySidebar();
    loadActiveChatMessages();

    // Render AI Typing dot indicator
    const container = document.getElementById('gpt-chat-container');
    const typingId = 'typing-' + Date.now();
    container.innerHTML += `
        <div class="gpt-message-wrapper ai" id="${typingId}">
            <div class="gpt-message-inner">
                <div class="gpt-avatar ai"><i class="fas fa-robot"></i></div>
                <div class="gpt-message-content">
                    <div class="typing-dots">
                        <span></span><span></span><span></span>
                    </div>
                </div>
            </div>
        </div>`;
    container.scrollTop = container.scrollHeight;

    // Call API
    try {
        let promptText = message;
        if (attachedFile) promptText += ` [Attached File: ${attachedFile.name}]`;
        if (attachedImage) promptText += ` [Attached Image processed]`;

        const data = await apiCall('/ai/chat', 'POST', { message: promptText });
        document.getElementById(typingId)?.remove();

        // Add AI message to history
        chat.messages.push({ sender: 'ai', content: data.response });
        localStorage.setItem('ai_chat_history', JSON.stringify(list));
        
        loadActiveChatMessages();
    } catch (err) {
        document.getElementById(typingId)?.remove();
        container.innerHTML += `
            <div class="gpt-message-wrapper ai">
                <div class="gpt-message-inner">
                    <div class="gpt-avatar ai bg-danger-500"><i class="fas fa-exclamation-triangle"></i></div>
                    <div class="gpt-message-content text-danger-500">
                        Sorry, I encountered an error. Please try again.
                    </div>
                </div>
            </div>`;
    }
};

// Very basic markdown parser for frontend rendering of AI responses
function parseMarkdown(text) {
    let html = text;
    
    // Code blocks
    html = html.replace(/\`\`\`(.*?)\n([\s\S]*?)\`\`\?/g, '<pre><code>$2</code></pre>');
    // Inline code
    html = html.replace(/\`([^`]+)\`/g, '<code>$1</code>');
    // Bold
    html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    // Italic
    html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');
    
    // Simple list items
    html = html.replace(/^\s*-\s+(.*)$/gm, '<li>$1</li>');
    
    // Paragraphs
    html = html.split('\n\n').map(p => {
        if(p.trim().startsWith('<pre>') || p.trim().startsWith('<li>')) return p;
        return `<p>${p.trim().replace(/\n/g, '<br>')}</p>`;
    }).join('');
    
    // Wrap loose <li> tags in <ul>
    html = html.replace(/(<li>[\s\S]*?<\/li>)/g, '<ul>$1</ul>');
    // Clean up adjacent uls
    html = html.replace(/<\/ul>\s*<ul>/g, '');
    
    return html;
}
