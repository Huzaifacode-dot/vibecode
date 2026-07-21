export const API_URL = 'http://127.0.0.1:5000/api/v1';
export let state = {
    currentUser: JSON.parse(localStorage.getItem('user')) || null,
    selectedChatUser: null
};

export function setCurrentUser(user) {
    state.currentUser = user;
    if(user) localStorage.setItem('user', JSON.stringify(user));
    else localStorage.removeItem('user');
}

export function setSelectedChatUser(userId) {
    state.selectedChatUser = userId;
}
