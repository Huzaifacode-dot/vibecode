// --- core/error.js ---


export function renderErrorScreen(message) {
    const app = document.getElementById('app');
    if(app) {
        app.innerHTML = `
            <div class="page-404-container error-boundary-screen" style="text-align: center; padding: 50px;">
                <i class="fas fa-exclamation-triangle" style="font-size: 4rem; color: var(--danger); margin-bottom: 20px;"></i>
                <h2>Oops! Something went wrong.</h2>
                <p style="color: var(--text-muted); margin-bottom: 20px;">${message}</p>
                <button class="btn btn-primary" onclick="window.location.reload()">Reload Page</button>
                <button class="btn" style="background:var(--bg-secondary); color:var(--text-main); margin-left: 10px;" onclick="navigate('dashboard')">Go to Dashboard</button>
            </div>
        `;
    }
}

export function render404() {
    return `
        <div class="page-404-container" style="text-align: center; padding: 50px; min-height: 70vh; display: flex; flex-direction: column; justify-content: center; align-items: center;">
            <i class="fas fa-compass" style="font-size: 5rem; color: var(--primary); margin-bottom: 20px;"></i>
            <h2 style="font-size: 2.5rem; margin-bottom: 10px;">404 - Page Not Found</h2>
            <p style="color: var(--text-muted); font-size: 1.1rem; margin-bottom: 30px;">The section you're looking for doesn't exist or has been moved.</p>
            <button class="btn btn-primary" style="padding: 10px 30px; font-size: 1.1rem;" onclick="navigate('dashboard')">Back to Home</button>
        </div>
    `;
}


