// --- core/socket.js ---
import { API_URL, state } from './state.js';
import { showToast } from './utils.js';

export let socket = null;

export function initSocket() {
    if (socket) return;
    // Real-time sockets need a long-running server; serverless hosts (e.g. Vercel)
    // can't keep them open, so chat falls back to plain REST there.
    if (typeof io === 'undefined' || window.location.hostname.endsWith('.vercel.app')) return;
    const socketUrl = API_URL.replace('/api/v1', '');
    socket = io(socketUrl);
    
    socket.on('connect', () => {
        if (state.currentUser) {
            socket.emit('join_user_room', { user_id: state.currentUser.id });
        }
    });

    socket.on('receive_message', (msg) => {
        if (state.selectedChatUser && (msg.sender_id === state.selectedChatUser || msg.receiver_id === state.selectedChatUser)) {
            const container = document.getElementById('chat-messages');
            if (container) {
                const isMe = msg.sender_id !== state.selectedChatUser;
                const msgDiv = document.createElement('div');
                msgDiv.className = `message ${isMe ? 'sent' : 'received'}`;
                msgDiv.innerHTML = `<div class="content">${msg.content}</div>`;
                container.appendChild(msgDiv);
                container.scrollTop = container.scrollHeight;
            }
            // Send read receipt if we received a message from the active user
            if (msg.sender_id === state.selectedChatUser) {
                socket.emit('message_read', { sender_id: state.currentUser.id, receiver_id: state.selectedChatUser, message_id: msg.id });
            }
        }
        if (document.getElementById('recent-chats-list')) {
            window.fetchRecentChats(); 
        }
    });

    socket.on('new_notification', (notif) => {
        showToast(notif.content || 'New notification', 'info');
        window.fetchNotifications(); 
    });

    socket.on('user_typing', (data) => {
        if (state.selectedChatUser && data.sender_id === state.selectedChatUser) {
            const typingInd = document.getElementById('typing-indicator');
            if (typingInd) typingInd.style.display = 'flex';
        }
    });

    socket.on('user_stop_typing', (data) => {
        if (state.selectedChatUser && data.sender_id === state.selectedChatUser) {
            const typingInd = document.getElementById('typing-indicator');
            if (typingInd) typingInd.style.display = 'none';
        }
    });

    socket.on('message_read_receipt', (data) => {
        if (state.selectedChatUser && data.sender_id === state.selectedChatUser) {
            // Find the message element and add a read tick
            const msgs = document.querySelectorAll('.message.sent');
            msgs.forEach(msg => {
                if (!msg.querySelector('.read-receipt')) {
                    const receipt = document.createElement('span');
                    receipt.className = 'read-receipt';
                    receipt.innerHTML = ' <i class="fas fa-check-double text-[10px] text-brand-500"></i>';
                    msg.querySelector('.content').appendChild(receipt);
                }
            });
        }
    });
}
