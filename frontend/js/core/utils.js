// --- core/utils.js ---
export function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast show ${type}`;
    setTimeout(() => { toast.className = 'toast hidden'; }, 3000);
}

export function formatTimeAgo(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000) - (now.getTimezoneOffset() * 60);

    const seconds = Math.max(0, diff);

    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + "y";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + "mo";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + "d";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + "h";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + "m";
    return Math.floor(seconds) + "s";
}

let peopleSearchTimeout = null;

export function debounceSearch() {
    clearTimeout(peopleSearchTimeout);
    peopleSearchTimeout = setTimeout(() => window.fetchPeople(), 400);
}

export function toggleTheme() {
    const isDark = document.body.classList.contains('dark-mode');
    if (isDark) {
        document.body.classList.remove('dark-mode');
        document.body.classList.add('light-mode');
        localStorage.setItem('theme', 'light');
        const toggleIcon = document.querySelector('#theme-toggle i');
        if(toggleIcon) toggleIcon.className = 'fas fa-moon';
    } else {
        document.body.classList.remove('light-mode');
        document.body.classList.add('dark-mode');
        localStorage.setItem('theme', 'dark');
        const toggleIcon = document.querySelector('#theme-toggle i');
        if (toggleIcon) toggleIcon.className = 'fas fa-sun';
    }

    if (document.getElementById('trustChart')) {
        window.initDashboardCharts();
    }
}

