// --- core/socket.js ---
import { API_URL, state } from './state.js';
import { showToast } from './utils.js';

export let socket = null;

export function initSocket() {
    if (socket) return;
    const socketUrl = API_URL.replace('/api/v1', '');
    socket = io(socketUrl);
    
    socket.on('connect', () => {
        console.log('Socket connected:', socket.id);
        const userStr = localStorage.getItem('user');
        if (userStr) {
            window.fetchNotifications();
            const user = JSON.parse(userStr);
            socket.emit('join_user_room', { user_id: user.id });
        }
    });

    socket.on('receive_message', (msg) => {
        console.log('New message received via socket', msg);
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
        }
        if (document.getElementById('recent-chats-list')) {
            window.fetchRecentChats(); 
        }
    });

    socket.on('new_notification', (notif) => {
        showToast(notif.content || 'New notification', 'info');
        window.fetchNotifications(); 
    });
}
