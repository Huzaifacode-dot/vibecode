// --- views/feed.js ---

import { state, API_URL, setCurrentUser, setSelectedChatUser } from '../core/state.js';
import { apiCall, getCookie, forceLogout } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo, debounceSearch } from '../core/utils.js';
import { renderErrorScreen } from '../core/error.js';

export function renderFeed() {
    return `
    <div class="container" style="max-width: 800px; margin: 0 auto;">
        <h1 class="mb-2"><i class="fas fa-stream text-primary"></i> Social Feed</h1>
        
        <!-- Create Post Card -->
        <div class="card mb-2" style="background: var(--card-bg); padding: 1.5rem;">
            <div style="display: flex; gap: 1rem; align-items: flex-start;">
                <img src="${(state.currentUser && state.currentUser.profile_photo) ? 'http://127.0.0.1:5000' + state.currentUser.profile_photo : 'https://via.placeholder.com/40'}" class="avatar-small">
                <form id="create-post-form" style="flex:1; display:flex; flex-direction:column; gap:0.5rem;" onsubmit="handleCreatePost(event)">
                    <textarea id="post-content" rows="3" placeholder="What's on your mind? Start a discussion..." style="width: 100%; border: none; background: transparent; resize: none; color: var(--text-main); outline: none;" required></textarea>
                    <hr style="border: 0; border-top: 1px solid var(--border); margin: 0.5rem 0;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <label style="cursor: pointer; color: var(--primary); display: flex; align-items: center; gap: 0.5rem;">
                            <i class="fas fa-image"></i> Photo
                            <input type="file" id="post-image" accept="image/png, image/jpeg" style="display:none;">
                        </label>
                        <button type="submit" class="btn" style="padding: 0.4rem 1.5rem;">Post</button>
                    </div>
                </form>
            </div>
        </div>

        <div id="feed-container">
            <div class="text-center text-muted mt-2">Loading feed...</div>
        </div>
    </div>
    `;
}

let currentFeedCursor = null;

export async function fetchFeed(reset = true) {
    if (reset) {
        currentFeedCursor = null;
        const container = document.getElementById('feed-container');
        if (container) {
            const skeletonHTML = `
                <div class="card mb-2 skeleton-card">
                    <div style="display: flex; gap: 1rem; align-items: center;">
                        <div class="skeleton skeleton-avatar"></div>
                        <div style="flex: 1;">
                            <div class="skeleton skeleton-title"></div>
                            <div class="skeleton skeleton-text" style="width: 30%"></div>
                        </div>
                    </div>
                    <div style="margin-top: 1rem;">
                        <div class="skeleton skeleton-text"></div>
                        <div class="skeleton skeleton-text"></div>
                        <div class="skeleton skeleton-text"></div>
                    </div>
                </div>
            `;
            // Render 3 skeletons
            container.innerHTML = skeletonHTML.repeat(3);
        }
    }
    
    try {
        let url = '/feed';
        if (currentFeedCursor) {
            url += `?cursor=${encodeURIComponent(currentFeedCursor)}`;
        }
        
        const data = await apiCall(url, 'GET');
        const container = document.getElementById('feed-container');
        if (!container) return;

        if (reset) {
            container.innerHTML = '';
        }

        if (data.feed.length === 0 && reset) {
            container.innerHTML = '<div class="text-center text-muted">No posts yet. Be the first to post!</div>';
            return;
        }
        
        // Remove old load more button if exists
        const oldBtn = document.getElementById('load-more-feed-btn');
        if (oldBtn) oldBtn.remove();

        const postsHtml = data.feed.map(post => `
            <div class="card mb-2" style="padding: 1.5rem;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
                    <div style="display: flex; gap: 1rem; align-items: center;">
                        <img src="${post.author_photo ? 'http://127.0.0.1:5000' + post.author_photo : 'https://via.placeholder.com/40'}" class="avatar-small">
                        <div>
                            <h4 style="margin: 0; color: var(--text-main);">${post.author_name}</h4>
                            <span style="font-size: 0.8rem; color: var(--text-muted);">${formatTimeAgo(post.created_at)}</span>
                        </div>
                    </div>
                </div>
                
                <p style="margin-bottom: 1rem; white-space: pre-wrap; color: var(--text-main);">${post.content}</p>
                
                ${post.image_url ? `<img src="http://127.0.0.1:5000${post.image_url}" style="max-width: 100%; border-radius: 8px; margin-bottom: 1rem;">` : ''}
                
                <div style="display: flex; gap: 1rem; border-top: 1px solid var(--border); padding-top: 0.8rem;">
                    <button class="icon-btn ${post.user_has_liked ? 'text-danger' : 'text-muted'}" style="color: ${post.user_has_liked ? 'var(--danger)' : 'var(--text-muted)'}; display:flex; align-items:center; gap:0.4rem;" onclick="window.likePost(${post.id})">
                        <i class="${post.user_has_liked ? 'fas' : 'far'} fa-heart"></i> ${post.likes_count}
                    </button>
                    <button class="icon-btn text-muted" style="display:flex; align-items:center; gap:0.4rem;" onclick="document.getElementById('comment-box-${post.id}').classList.toggle('hidden')">
                        <i class="far fa-comment"></i> ${post.comments_count}
                    </button>
                </div>

                <div id="comment-box-${post.id}" class="hidden mt-1">
                    <form onsubmit="window.handleCommentPost(event, ${post.id})" style="display:flex; gap:0.5rem; margin-top: 1rem;">
                        <input type="text" id="comment-input-${post.id}" placeholder="Write a comment..." required style="flex:1;">
                        <button type="submit" class="btn" style="padding: 0.4rem 1rem;"><i class="fas fa-paper-plane"></i></button>
                    </form>
                    <div style="margin-top: 1rem; display: flex; flex-direction: column; gap: 0.8rem;">
                        ${post.comments_data.map(c => `
                            <div style="display: flex; gap: 0.8rem;">
                                <img src="${c.author_photo ? 'http://127.0.0.1:5000' + c.author_photo : 'https://via.placeholder.com/30'}" style="width:30px; height:30px; border-radius:50%; object-fit:cover;">
                                <div style="background: rgba(124, 58, 237, 0.05); padding: 0.6rem 0.8rem; border-radius: 8px; flex: 1;">
                                    <strong style="font-size: 0.85rem; color: var(--text-main);">${c.author_name}</strong>
                                    <p style="font-size: 0.85rem; margin: 0; color: var(--text-main);">${c.content}</p>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `).join('');

        container.insertAdjacentHTML('beforeend', postsHtml);
        
        currentFeedCursor = data.next_cursor;
        
        if (data.has_more) {
            container.insertAdjacentHTML('beforeend', `
                <div id="load-more-feed-btn" class="text-center mt-2 mb-2">
                    <button class="btn btn-outline" onclick="window.fetchFeed(false)">Load More Posts</button>
                </div>
            `);
        }
    } catch (e) { console.error(e); }
}

export async function handleCreatePost(e) {
    e.preventDefault();
    const content = document.getElementById('post-content').value;
    const imageInput = document.getElementById('post-image');

    if (!content && (!imageInput.files || imageInput.files.length === 0)) return;

    const formData = new FormData();
    formData.append('content', content);
    if (imageInput.files[0]) {
        formData.append('image', imageInput.files[0]);
    }

    try {
        const headers = {};
        const csrfToken = getCookie('csrf_token');
        if (csrfToken) headers['X-CSRF-Token'] = csrfToken;
        
        const response = await fetch(API_URL + '/create_post', {
            method: 'POST',
            headers: headers,
            credentials: 'include',
            body: formData
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);

        showToast('Post created!', 'success');
        fetchFeed(); // refresh
    } catch (e) {
        showToast(e.message, 'error');
    }
}

export async function likePost(postId) {
    try {
        await apiCall('/like_post', 'POST', { post_id: postId });
        fetchFeed(); // silent refresh
    } catch (e) { console.error(e); }
}

export async function handleCommentPost(e, postId) {
    e.preventDefault();
    const contentInput = document.getElementById(`comment-input-${postId}`);
    const content = contentInput.value;
    if (!content) return;

    try {
        await apiCall('/comment_post', 'POST', { post_id: postId, content: content });
        contentInput.value = '';
        fetchFeed(); // refresh
    } catch (e) { console.error(e); }
}

