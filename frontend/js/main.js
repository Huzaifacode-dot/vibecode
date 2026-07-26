// --- MAIN ENTRY POINT ---

import { getCookie, apiCall, tryRefreshToken, forceLogout } from './core/api.js';
window.getCookie = getCookie;
window.apiCall = apiCall;
window.tryRefreshToken = tryRefreshToken;
window.forceLogout = forceLogout;
import { renderErrorScreen, render404 } from './core/error.js';
window.renderErrorScreen = renderErrorScreen;
window.render404 = render404;
import { initApp, navigate } from './core/router.js';
window.initApp = initApp;
window.navigate = navigate;
import { initSocket } from './core/socket.js';
window.initSocket = initSocket;

import { showToast, formatTimeAgo, debounceSearch, toggleTheme } from './core/utils.js';
window.showToast = showToast;
window.formatTimeAgo = formatTimeAgo;
window.debounceSearch = debounceSearch;
window.toggleTheme = toggleTheme;
import { renderAIAssistant } from './views/ai_assistant.js?v=15';
window.renderAIAssistant = renderAIAssistant;


import { logout, renderLogin, renderSignup, handleLogin, handleSignup, renderRoleSelection, renderAdminLogin, handleAdminLogin } from './views/auth.js?v=15';
window.logout = logout;
window.renderLogin = renderLogin;
window.renderSignup = renderSignup;
window.handleLogin = handleLogin;
window.handleSignup = handleSignup;
window.renderRoleSelection = renderRoleSelection;
window.renderAdminLogin = renderAdminLogin;
window.handleAdminLogin = handleAdminLogin;
import { renderChat, fetchRecentChats, renderChatList, filterChats, selectChatUser, handleTyping, simulateTypingReply, handleSendMessage, fetchChatHistory } from './views/chat.js?v=15';
window.renderChat = renderChat;
window.fetchRecentChats = fetchRecentChats;
window.renderChatList = renderChatList;
window.filterChats = filterChats;
window.selectChatUser = selectChatUser;
window.handleTyping = handleTyping;
window.simulateTypingReply = simulateTypingReply;
window.handleSendMessage = handleSendMessage;
window.fetchChatHistory = fetchChatHistory;
import { renderEvents, toggleEventModal, handleCreateEvent, fetchEvents, toggleEvent } from './views/events.js?v=15';
window.renderEvents = renderEvents;
window.toggleEventModal = toggleEventModal;
window.handleCreateEvent = handleCreateEvent;
window.fetchEvents = fetchEvents;
window.toggleEvent = toggleEvent;
import { renderFeed, fetchFeed, handleCreatePost, likePost, handleCommentPost } from './views/feed.js?v=15';
window.renderFeed = renderFeed;
window.fetchFeed = fetchFeed;
window.handleCreatePost = handleCreatePost;
window.likePost = likePost;
window.handleCommentPost = handleCommentPost;
import { fetchNotifications, markNotifRead } from './views/notifications.js?v=15';
window.fetchNotifications = fetchNotifications;
window.markNotifRead = markNotifRead;
import { renderPeople, fetchPeople, fetchPendingRequests, sendConnectionRequest, respondToConnection } from './views/people.js?v=15';
window.renderPeople = renderPeople;
window.fetchPeople = fetchPeople;
window.fetchPendingRequests = fetchPendingRequests;
window.sendConnectionRequest = sendConnectionRequest;
window.respondToConnection = respondToConnection;
import { renderProfile, handleProfileUpdate, handlePhotoUpload, viewPublicProfile, renderPublicProfile } from './views/profile.js?v=15';
window.renderProfile = renderProfile;
window.handleProfileUpdate = handleProfileUpdate;
window.handlePhotoUpload = handlePhotoUpload;
window.viewPublicProfile = viewPublicProfile;
window.renderPublicProfile = renderPublicProfile;

import { renderOnboarding, initOnboarding } from './views/onboarding.js';
window.renderOnboarding = renderOnboarding;
window.initOnboarding = initOnboarding;


// Expose state mutators for legacy support if needed
import { state, setCurrentUser, setSelectedChatUser } from './core/state.js';
window.state = state;
window.setCurrentUser = setCurrentUser;
window.setSelectedChatUser = setSelectedChatUser;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    if (localStorage.getItem('theme') === 'dark') {
        document.body.classList.remove('light-mode');
        document.body.classList.add('dark-mode');
        const icon = document.querySelector('#theme-toggle i');
        if (icon) icon.className = 'fas fa-sun';
    }
    window.initApp();
});

