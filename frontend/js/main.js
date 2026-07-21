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
import { renderAIAssistant, handleAIChat } from './views/ai_assistant.js';
window.renderAIAssistant = renderAIAssistant;
window.handleAIChat = handleAIChat;
import { renderAttendance, fetchAttendanceSummary, markAttendance, predictAttendanceRisk } from './views/attendance.js';
window.renderAttendance = renderAttendance;
window.fetchAttendanceSummary = fetchAttendanceSummary;
window.markAttendance = markAttendance;
window.predictAttendanceRisk = predictAttendanceRisk;
import { logout, renderLogin, renderSignup, handleLogin, handleSignup } from './views/auth.js';
window.logout = logout;
window.renderLogin = renderLogin;
window.renderSignup = renderSignup;
window.handleLogin = handleLogin;
window.handleSignup = handleSignup;
import { renderChat, fetchRecentChats, renderChatList, filterChats, selectChatUser, handleTyping, simulateTypingReply, handleSendMessage, fetchChatHistory } from './views/chat.js';
window.renderChat = renderChat;
window.fetchRecentChats = fetchRecentChats;
window.renderChatList = renderChatList;
window.filterChats = filterChats;
window.selectChatUser = selectChatUser;
window.handleTyping = handleTyping;
window.simulateTypingReply = simulateTypingReply;
window.handleSendMessage = handleSendMessage;
window.fetchChatHistory = fetchChatHistory;
import { renderDashboard, initDashboardCharts, fetchRecommendations } from './views/dashboard.js';
window.renderDashboard = renderDashboard;
window.initDashboardCharts = initDashboardCharts;
window.fetchRecommendations = fetchRecommendations;
import { renderEvents, toggleEventModal, handleCreateEvent, fetchEvents, joinEvent } from './views/events.js';
window.renderEvents = renderEvents;
window.toggleEventModal = toggleEventModal;
window.handleCreateEvent = handleCreateEvent;
window.fetchEvents = fetchEvents;
window.joinEvent = joinEvent;
import { renderFeed, fetchFeed, handleCreatePost, likePost, handleCommentPost } from './views/feed.js';
window.renderFeed = renderFeed;
window.fetchFeed = fetchFeed;
window.handleCreatePost = handleCreatePost;
window.likePost = likePost;
window.handleCommentPost = handleCommentPost;
import { fetchNotifications, markNotifRead } from './views/notifications.js';
window.fetchNotifications = fetchNotifications;
window.markNotifRead = markNotifRead;
import { renderPeople, fetchPeople, fetchPendingRequests, sendConnectionRequest, respondToConnection } from './views/people.js';
window.renderPeople = renderPeople;
window.fetchPeople = fetchPeople;
window.fetchPendingRequests = fetchPendingRequests;
window.sendConnectionRequest = sendConnectionRequest;
window.respondToConnection = respondToConnection;
import { renderProfile, handleProfileUpdate, handlePhotoUpload, viewPublicProfile, renderPublicProfile } from './views/profile.js';
window.renderProfile = renderProfile;
window.handleProfileUpdate = handleProfileUpdate;
window.handlePhotoUpload = handlePhotoUpload;
window.viewPublicProfile = viewPublicProfile;
window.renderPublicProfile = renderPublicProfile;
import { renderSkillGap, fetchProjectsForSkillGap, analyzeSkillGap } from './views/skill_gap.js';
window.renderSkillGap = renderSkillGap;
window.fetchProjectsForSkillGap = fetchProjectsForSkillGap;
window.analyzeSkillGap = analyzeSkillGap;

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
