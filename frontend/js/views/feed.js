// --- views/feed.js ---

import { state, API_URL } from '../core/state.js';
import { apiCall, getCookie } from '../core/api.js';
import { navigate } from '../core/router.js';
import { showToast, formatTimeAgo } from '../core/utils.js';

let currentFeedCursor = null;
let isLoadingFeed = false;
let bookmarkedPosts = new Set(JSON.parse(localStorage.getItem('bookmarks') || '[]'));
let selectedPostType = 'Regular';

const aiSuggestions = [
    "Share a learning resource that helped you this week 📚",
    "What's the hardest bug you fixed recently? 🐛",
    "Looking for teammates for the upcoming hackathon? 🚀",
    "Share your open-source contribution or side project! 💻",
    "What skill are you focused on mastering this semester? 🎯",
];


const reactions = [
    { emoji: '👍', label: 'Like', color: '#3b82f6' },
    { emoji: '🎉', label: 'Celebrate', color: '#eab308' },
    { emoji: '❤️', label: 'Love', color: '#ef4444' },
    { emoji: '💡', label: 'Insightful', color: '#a855f7' },
    { emoji: '👏', label: 'Clap', color: '#f59e0b' },
];

export function renderFeed() {
    const user = state.currentUser || {};
    const avatar = user.profile_photo ? `http://localhost:5000${user.profile_photo}` : `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'U')}&background=6366f1&color=fff&size=128`;
    const suggestion = aiSuggestions[Math.floor(Math.random() * aiSuggestions.length)];

    return `
    <div style="max-width: 1200px; margin: 0 auto; padding: 0 var(--space-4);">
        <div style="display: grid; grid-template-columns: 280px 1fr 300px; gap: var(--space-6); align-items: start;">

            <!-- LEFT: Profile & Trending -->
            <aside style="position: sticky; top: 80px;" class="flex flex-col gap-4">
                <div class="card" style="padding: 0; overflow: hidden;">
                    <div style="height: 72px; background: var(--brand-gradient);"></div>
                    <div style="padding: 0 var(--space-4) var(--space-4); margin-top: -36px; text-align: center;">
                        <img loading="lazy" src="${avatar}" style="width: 72px; height: 72px; border-radius: 50%; border: 3px solid var(--bg-surface); object-fit: cover; display: inline-block;">
                        <h3 class="font-700 m-0 mt-3" style="font-size: 16px;">${user.name || ''}</h3>
                        <p class="text-secondary text-xs m-0 mt-1">${user.branch || ''} · Year ${user.year || ''}</p>
                        
                        <div style="border-top: 1px solid var(--border-subtle); margin-top: var(--space-4); padding-top: var(--space-4);">
                            <div class="flex justify-between text-xs mb-2">
                                <span class="text-secondary">Network connections</span>
                                <span class="font-600 text-brand-600">42</span>
                            </div>
                        </div>
                        <button class="btn btn-outline w-full mt-2" onclick="navigate('profile')" style="font-size: 12px; height: 32px;">View Profile</button>
                    </div>
                </div>

            </aside>

            <!-- CENTER: Main Feed -->
            <main>
                <!-- Post Composer (LinkedIn/Notion inspired) -->
                <div class="card mb-4" style="padding: var(--space-5);">
                    <div class="flex gap-3 items-start">
                        <img loading="lazy" src="${avatar}" style="width: 44px; height: 44px; border-radius: 50%; object-fit: cover; flex-shrink: 0;">
                        <div style="flex: 1;">
                            <!-- AI Prompt suggestion -->
                            <div id="ai-suggestion" style="background: var(--brand-50); border: 1px solid var(--brand-100); border-radius: var(--radius-md); padding: var(--space-2) var(--space-3); margin-bottom: var(--space-3); cursor: pointer;" onclick="document.getElementById('post-content').value='${suggestion.replace(/'/g,"\\'")}'; document.getElementById('ai-suggestion').style.display='none';">
                                <span style="font-size: 10px; font-weight: 700; color: var(--brand-600); margin-right: 6px;">✨ AI SUGGESTION</span>
                                <span style="font-size: 12px; color: var(--text-secondary);">${suggestion}</span>
                            </div>

                            <form id="create-post-form" onsubmit="handleCreatePost(event)">
                                <div class="mb-3 flex flex-wrap gap-2">
                                    <span class="text-xs text-secondary font-bold mr-2 align-middle">Posting as:</span>
                                    <select id="post-type-selector" class="form-input m-0" style="padding: 2px 10px; font-size: 11px; width: auto; height: 24px; border-radius: 12px; background: var(--bg-surface-2);" onchange="window.selectPostType(this.value)">
                                        <option value="Regular">📝 Regular Post</option>
                                        <option value="Showcase">💻 Project Showcase</option>
                                        <option value="Achievement">🏆 Achievement</option>
                                        <option value="Hiring">💼 Hiring / Opportunity</option>
                                        <option value="Looking for Team">👥 Team Seeking</option>
                                        <option value="Looking for Mentor">🧠 Mentor Seeking</option>
                                        <option value="Open Source">📂 Open Source</option>
                                        <option value="Research">🔬 Research Proposal</option>
                                    </select>
                                </div>
                                
                                <textarea id="post-content" rows="3" placeholder="Share a project showcase, ask a question, or search for a mentor..." style="width: 100%; border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: var(--space-3); background: var(--bg-surface-2); color: var(--text-primary); resize: none; font-family: inherit; font-size: 14px;" onfocus="this.rows=4;"></textarea>
                                
                                <!-- File Upload Previews -->
                                <div id="image-preview-container" class="hidden mt-3">
                                    <div style="position: relative; display: inline-block;">
                                        <img loading="lazy" id="image-preview" style="max-height: 180px; border-radius: var(--radius-md); border: 1px solid var(--border-subtle);">
                                        <button type="button" onclick="clearImagePreview()" style="position: absolute; top: 4px; right: 4px; background: rgba(0,0,0,0.6); color: #fff; border: none; border-radius: 50%; width: 20px; height: 20px; cursor: pointer; font-size: 11px; display:flex; align-items:center; justify-content:center;"><i class="fas fa-times"></i></button>
                                    </div>
                                </div>

                                <div style="border-top: 1px solid var(--border-subtle); margin-top: var(--space-3); padding-top: var(--space-3); display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--space-2);">
                                    <div class="flex gap-1">
                                        <label style="display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: var(--radius-md); cursor: pointer; color: var(--text-secondary); font-size: 13px; font-weight: 500; transition: background 0.15s;" onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='transparent'">
                                            <i class="fas fa-image" style="color: var(--brand-500);"></i> Media
                                            <input type="file" id="post-image" accept="image/*" style="display:none;" onchange="previewPostImage(event)">
                                        </label>
                                        <button type="button" onclick="showToast('PDF attachment mock triggered', 'info')" style="display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: var(--radius-md); cursor: pointer; color: var(--text-secondary); font-size: 13px; font-weight: 500; border: none; background: transparent; transition: background 0.15s;" onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='transparent'">
                                            <i class="fas fa-file-pdf" style="color: var(--danger-500);"></i> PDF
                                        </button>
                                        <button type="button" onclick="insertPoll()" style="display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: var(--radius-md); cursor: pointer; color: var(--text-secondary); font-size: 13px; font-weight: 500; border: none; background: transparent; transition: background 0.15s;" onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='transparent'">
                                            <i class="fas fa-poll" style="color: var(--warning-500);"></i> Poll
                                        </button>
                                    </div>
                                    <button type="submit" class="btn btn-primary" style="min-width: 100px;">
                                        Post
                                    </button>
                                </div>

                                <div id="poll-creator" class="hidden mt-3" style="border: 1px solid var(--border-subtle); border-radius: var(--radius-md); padding: var(--space-4); background: var(--bg-surface-2);">
                                    <h4 class="font-600 m-0 mb-3 text-sm">Create a Poll</h4>
                                    <input type="text" placeholder="Option 1" class="form-input mb-2" style="font-size: 13px; padding: 6px 12px;">
                                    <input type="text" placeholder="Option 2" class="form-input mb-2" style="font-size: 13px; padding: 6px 12px;">
                                </div>
                            </form>
                        </div>
                    </div>
                </div>

                <!-- Feed Filter Tabs -->
                <div class="flex gap-1 mb-4" style="background: var(--bg-surface); border-radius: var(--radius-lg); padding: 4px; border: 1px solid var(--border-subtle);">
                    ${['All', 'Trending', 'Projects', 'Recruiting'].map((tab, i) => `
                        <button onclick="switchFeedTab(this, '${tab}')" class="feed-tab ${i===0?'active':''}" style="flex: 1; padding: 8px; border-radius: var(--radius-md); font-size: 13px; font-weight: 600; border: none; background: ${i===0 ? 'var(--brand-500)' : 'transparent'}; color: ${i===0 ? '#fff' : 'var(--text-secondary)'}; cursor: pointer; transition: all 0.2s;">${tab}</button>
                    `).join('')}
                </div>

                <div id="feed-container" class="flex flex-col gap-4"></div>
            </main>

            <!-- RIGHT COLUMN: Events and suggested connections -->
            <aside style="position: sticky; top: 80px;" class="flex flex-col gap-4">
                <div class="card" style="padding: var(--space-5);">
                    <h4 class="font-700 m-0 mb-4" style="font-size: 14px;"><i class="fas fa-calendar-alt text-brand-500 mr-2"></i>Upcoming Events</h4>
                    <div id="feed-events-list">
                        <div class="text-center text-secondary text-xs py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Loading events...</div>
                    </div>
                    <button onclick="navigate('events')" class="btn btn-outline w-full mt-3" style="font-size:12px;height:32px;">View All Events</button>
                </div>
                <div class="card" style="padding: var(--space-5);">
                    <h4 class="font-700 m-0 mb-3" style="font-size: 14px;"><i class="fas fa-user-friends text-brand-500 mr-2"></i>People You May Know</h4>
                    <div id="feed-suggestions-list">
                        <div class="text-center text-secondary text-xs py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Loading...</div>
                    </div>
                </div>
            </aside>
        </div>
    </div>
    `;
}

window.selectPostType = (val) => {
    selectedPostType = val;
};

export async function fetchFeed(reset = true) {
    if (isLoadingFeed && !reset) return;
    isLoadingFeed = true;

    const container = document.getElementById('feed-container');
    if (reset && container) {
        container.innerHTML = `
        <div class="card p-4 mb-4 skeleton">
            <div class="flex items-center gap-3 mb-4">
                <div class="skeleton-avatar"></div>
                <div>
                    <div class="skeleton-text" style="width: 120px;"></div>
                    <div class="skeleton-text" style="width: 80px;"></div>
                </div>
            </div>
            <div class="skeleton-text" style="width: 100%;"></div>
            <div class="skeleton-text" style="width: 90%;"></div>
            <div class="skeleton-text" style="width: 60%;"></div>
            <div class="skeleton-text" style="height: 150px; margin-top: 16px;"></div>
        </div>
        `.repeat(3);
    }

    try {
        const data = await apiCall('/feed', 'GET');
        if (!container) return;

        if (reset) container.innerHTML = '';

        if (!data.feed || data.feed.length === 0) {
            container.innerHTML = `
                <div class="card text-center" style="padding: var(--space-12);">
                    <div style="font-size: 40px; margin-bottom: var(--space-4); opacity: 0.5;">📝</div>
                    <h3 class="font-600 m-0">No posts yet</h3>
                    <p class="text-secondary mt-2">Be the first to share something with your campus community!</p>
                </div>`;
            return;
        }

        container.innerHTML = data.feed.map(post => buildPostCard(post)).join('');
    } catch (e) {
        if(container) container.innerHTML = `<p class="text-sm text-danger-500">Failed to load posts.</p>`;
    } finally {
        isLoadingFeed = false;
    }

    // Load right sidebar data in parallel
    fetchFeedSidebar();
}

async function fetchFeedSidebar() {
    // Load events
    try {
        const evData = await apiCall('/events', 'GET');
        const eventsList = document.getElementById('feed-events-list');
        if (eventsList) {
            const events = (evData.events || []).slice(0, 3);
            if (events.length === 0) {
                eventsList.innerHTML = `<p class="text-xs text-secondary text-center py-2">No upcoming events</p>`;
            } else {
                const colors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];
                eventsList.innerHTML = events.map((ev, i) => {
                    const d = ev.date ? new Date(ev.date) : new Date();
                    const mon = d.toLocaleString('default', { month: 'short' }).toUpperCase();
                    const day = d.getDate();
                    const col = colors[i % colors.length];
                    return `
                    <div class="flex gap-3 items-center mb-3 cursor-pointer" onclick="navigate('events')" 
                        style="padding: 8px; border-radius: var(--radius-md); transition: background 0.15s;"
                        onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='transparent'">
                        <div style="min-width:44px;height:44px;background:${col}18;border-radius:var(--radius-md);display:flex;flex-direction:column;align-items:center;justify-content:center;border:1px solid ${col}33;flex-shrink:0;">
                            <span style="font-size:10px;font-weight:700;color:${col};text-transform:uppercase;">${mon}</span>
                            <span style="font-size:16px;font-weight:700;color:${col};line-height:1;">${day}</span>
                        </div>
                        <div style="min-width:0;">
                            <div style="font-size:13px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${ev.title}</div>
                            <div style="font-size:11px;color:var(--text-secondary);margin-top:2px;">${ev.description ? ev.description.slice(0,40) + '...' : 'Campus Event'}</div>
                        </div>
                    </div>`;
                }).join('');
            }
        }
    } catch (e) {
        const eventsList = document.getElementById('feed-events-list');
        if (eventsList) eventsList.innerHTML = `<p class="text-xs text-secondary text-center">Could not load events</p>`;
    }

    // Load suggested connections
    try {
        const sugData = await apiCall('/connections/people', 'GET');
        const sugList = document.getElementById('feed-suggestions-list');
        if (sugList) {
            const suggestions = (sugData.people || sugData.recommended_students || sugData || []).slice(0, 3);
            if (!suggestions.length) {
                sugList.innerHTML = `<p class="text-xs text-secondary text-center py-2">No suggestions yet</p>`;
            } else {
                sugList.innerHTML = suggestions.map(s => {
                    const av = s.profile_photo
                        ? `http://localhost:5000${s.profile_photo}`
                        : `https://ui-avatars.com/api/?name=${encodeURIComponent(s.name)}&background=6366f1&color=fff&size=64`;
                    return `
                    <div class="flex gap-3 items-center mb-4">
                        <img loading="lazy" src="${av}" style="width:40px;height:40px;border-radius:50%;object-fit:cover;flex-shrink:0;">
                        <div style="flex:1;min-width:0;">
                            <div style="font-size:13px;font-weight:700;color:var(--text-primary);">${s.name}</div>
                            <div style="font-size:11px;color:var(--text-secondary);">${s.branch || 'Computer Science'}</div>
                        </div>
                        <button onclick="window.navigate('people')" class="btn btn-outline" style="padding:4px 10px;font-size:11px;flex-shrink:0;">Connect</button>
                    </div>`;
                }).join('');
            }
        }
    } catch (e) {}
}

function buildPostCard(post) {
    const authorName = post.author_name || 'Student';
    const avatar = post.author_photo
        ? `http://localhost:5000${post.author_photo}`
        : `https://ui-avatars.com/api/?name=${encodeURIComponent(authorName)}&background=6366f1&color=fff&size=96`;
    const isLiked = post.user_has_liked;
    const isOwner = post.user_id === state.currentUser?.id;

    const reactionBar = reactions.map(r => `
        <button onclick="setReaction(${post.id}, '${r.emoji}')" title="${r.label}"
            style="background:none; border:none; font-size:18px; cursor:pointer; padding: 2px 4px; transition: transform 0.15s;"
            onmouseover="this.style.transform='scale(1.3)'" onmouseout="this.style.transform='scale(1)'">
            ${r.emoji}
        </button>`).join('');

    return `
    <div class="card feed-post-card" style="padding: 0; overflow: hidden; border-radius: var(--radius-lg); margin-bottom: var(--space-4);">
        <!-- Post Header -->
        <div style="padding: var(--space-4) var(--space-4) 0;">
            <div class="flex justify-between items-start">
                <div class="flex gap-3 items-center" style="cursor:pointer;" onclick="navigate('profile')">
                    <img loading="lazy" src="${avatar}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;border:1px solid var(--border-subtle);flex-shrink:0;">
                    <div>
                        <div class="font-700" style="font-size:14px;color:var(--text-primary);">${authorName}</div>
                        <div class="text-xs text-secondary">${formatTimeAgo(post.created_at)} · <i class="fas fa-globe-asia" style="font-size:9px;"></i> Network</div>
                    </div>
                </div>
                <div class="flex items-center gap-2">
                    <span class="badge" style="background: var(--bg-surface-2); color: var(--text-secondary); font-size: 10px;">${post.category || 'Regular'}</span>
                    ${isOwner ? `<button onclick="window.deletePost(${post.id})" style="background:none;border:none;color:var(--text-tertiary);cursor:pointer;padding:4px;font-size:12px;" onmouseover="this.style.color='var(--danger-500)'" onmouseout="this.style.color='var(--text-tertiary)'" title="Delete Post"><i class="fas fa-trash"></i></button>` : ''}
                </div>
            </div>
        </div>

        <!-- Post Content -->
        <div style="padding: var(--space-3) var(--space-4);">
            <p style="font-size:14px;line-height:1.6;color:var(--text-primary);white-space:pre-wrap;margin:0;">${post.content}</p>
        </div>

        <!-- Post Image -->
        ${post.image_url ? `
        <div style="margin: 0;">
            <img loading="lazy" src="http://localhost:5000${post.image_url}" style="width:100%;max-height:360px;object-fit:cover;display:block;">
        </div>` : ''}

        <!-- Action Bar -->
        <div style="padding: 0 var(--space-2);">
            <div class="flex" style="border-top: 1px solid var(--border-subtle);">
                <div style="position:relative; flex:1;">
                    <button id="like-btn-${post.id}" onclick="likePost(${post.id})"
                        onmouseenter="showReactionPicker(${post.id})"
                        style="width:100%; display:flex; align-items:center; justify-content:center; gap:6px; padding: 10px; border:none; background:none; cursor:pointer; font-size:12px; font-weight:600; color:${isLiked ? 'var(--brand-500)' : 'var(--text-secondary)'};"
                        onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='none'">
                        <i class="far fa-thumbs-up" style="font-size:14px;"></i>
                        ${isLiked ? 'Liked' : 'Like'}
                    </button>
                    <div id="reaction-picker-${post.id}" style="display:none; position:absolute; bottom:calc(100% + 4px); left:50%; transform:translateX(-50%); background:var(--bg-surface); border:1px solid var(--border-subtle); border-radius:30px; padding:6px 10px; box-shadow:var(--shadow-lg); z-index:100; white-space:nowrap; gap:4px; align-items:center;"
                        onmouseleave="hideReactionPicker(${post.id})">
                        ${reactionBar}
                    </div>
                </div>

                <button onclick="toggleComments(${post.id})" style="flex:1; display:flex; align-items:center; justify-content:center; gap:6px; padding: 10px; border:none; background:none; cursor:pointer; font-size:12px; font-weight:600; color:var(--text-secondary);" onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='none'">
                    <i class="far fa-comment" style="font-size:14px;"></i> Comment
                </button>
                <button onclick="window.toggleBookmark(${post.id}, this)" style="flex:1; display:flex; align-items:center; justify-content:center; gap:6px; padding: 10px; border:none; background:none; cursor:pointer; font-size:12px; font-weight:600; color:var(--text-secondary);" onmouseover="this.style.background='var(--bg-surface-2)'" onmouseout="this.style.background='none'">
                    <i class="far fa-bookmark" style="font-size:14px;"></i> Save
                </button>
            </div>
        </div>

        <!-- Comments Area -->
        <div id="comment-box-${post.id}" class="hidden" style="padding: var(--space-4); background: var(--bg-surface-2);">
            <div class="flex gap-3 mb-3">
                <form onsubmit="handleCommentPost(event, ${post.id})" style="flex:1;display:flex;gap:8px;">
                    <input type="text" id="comment-input-${post.id}" class="form-input m-0" style="flex:1;border-radius:20px;font-size:12px;padding: 6px 14px;" placeholder="Add a comment...">
                    <button type="submit" class="btn btn-primary" style="padding: 0 14px; height: 32px; font-size: 12px; border-radius: 16px;">Post</button>
                </form>
            </div>
            
            <div id="comments-list-${post.id}" class="flex flex-col gap-2">
                <!-- Direct injection of comments if loaded -->
                ${post.comments_data ? post.comments_data.map(c => `
                    <div class="flex gap-2">
                        <div style="background:var(--bg-surface);border-radius:var(--radius-md);padding: 6px 10px; flex:1;">
                            <div style="font-size:11px;font-weight:700;color:var(--text-primary);">${c.author_name}</div>
                            <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${c.content}</div>
                        </div>
                    </div>
                `).join('') : ''}
            </div>
        </div>
    </div>`;
}

export async function handleCreatePost(e) {
    e.preventDefault();
    const content = document.getElementById('post-content').value.trim();
    if (!content) {
        showToast('Please type a message first!', 'error');
        return;
    }
    const btn = e.target.querySelector('[type="submit"]');
    btn.disabled = true;
    btn.innerHTML = 'Posting...';

    try {
        await apiCall('/create_post', 'POST', { content, category: selectedPostType });
        showToast('Post shared with your community!', 'success');
        document.getElementById('post-content').value = '';
        fetchFeed();
    } catch(err) {
        showToast('Error creating post.', 'error');
    } finally {
        btn.disabled = false;
        btn.innerHTML = 'Post';
    }
}

export async function likePost(postId) {
    try {
        await apiCall('/like_post', 'POST', { post_id: postId });
        fetchFeed(false);
    } catch(e) {}
}

export async function handleCommentPost(e, postId) {
    e.preventDefault();
    const input = document.getElementById(`comment-input-${postId}`);
    const content = input.value.trim();
    if (!content) return;
    try {
        await apiCall('/comment_post', 'POST', { post_id: postId, content });
        input.value = '';
        fetchFeed(false);
    } catch(e) {}
}

window.toggleComments = (postId) => {
    const box = document.getElementById(`comment-box-${postId}`);
    if (box) box.classList.toggle('hidden');
};

window.toggleBookmark = (postId, btn) => {
    if (bookmarkedPosts.has(postId)) {
        bookmarkedPosts.delete(postId);
        btn.innerHTML = '<i class="far fa-bookmark"></i> Save';
        showToast('Bookmark removed', 'info');
    } else {
        bookmarkedPosts.add(postId);
        btn.innerHTML = '<i class="fas fa-bookmark"></i> Saved';
        showToast('Post bookmarked!', 'success');
    }
    localStorage.setItem('bookmarks', JSON.stringify([...bookmarkedPosts]));
};

window.showReactionPicker = (postId) => {
    const picker = document.getElementById(`reaction-picker-${postId}`);
    if (picker) picker.style.display = 'flex';
};

window.hideReactionPicker = (postId) => {
    const picker = document.getElementById(`reaction-picker-${postId}`);
    if (picker) picker.style.display = 'none';
};

window.setReaction = (postId, emoji) => {
    window.hideReactionPicker(postId);
    likePost(postId);
    showToast(`You reacted with ${emoji}`, 'success');
};

window.previewPostImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
        document.getElementById('image-preview').src = ev.target.result;
        document.getElementById('image-preview-container').classList.remove('hidden');
    };
    reader.readAsDataURL(file);
};

window.clearImagePreview = () => {
    document.getElementById('image-preview-container').classList.add('hidden');
    document.getElementById('post-image').value = '';
};

window.insertPoll = () => {
    document.getElementById('poll-creator').classList.toggle('hidden');
};

window.switchFeedTab = (btn, tab) => {
    document.querySelectorAll('.feed-tab').forEach(t => {
        t.style.background = 'transparent';
        t.style.color = 'var(--text-secondary)';
    });
    btn.style.background = 'var(--brand-500)';
    btn.style.color = '#fff';
    fetchFeed(true);
};

window.deletePost = (postId) => {
    // Show inline confirmation toast instead of browser confirm()
    const toastEl = document.getElementById('toast');
    const prev = toastEl ? toastEl.innerHTML : '';
    if (toastEl) {
        toastEl.className = 'toast show';
        toastEl.style.cssText = 'display:flex!important;align-items:center;gap:12px;background:var(--bg-surface);border:1px solid var(--border-subtle);color:var(--text-primary);padding:12px 16px;border-radius:12px;box-shadow:0 8px 32px rgba(0,0,0,0.18);max-width:360px;min-width:260px;';
        toastEl.innerHTML = `
            <i class="fas fa-trash" style="color:#ef4444;"></i>
            <span style="flex:1;font-size:13px;font-weight:600;">Delete this post?</span>
            <button onclick="window._confirmDeletePost(${postId})" style="background:#ef4444;color:#fff;border:none;border-radius:8px;padding:5px 12px;font-size:12px;font-weight:700;cursor:pointer;">Delete</button>
            <button onclick="document.getElementById('toast').className='toast hidden'" style="background:var(--bg-surface-2);color:var(--text-secondary);border:none;border-radius:8px;padding:5px 10px;font-size:12px;cursor:pointer;">Cancel</button>
        `;
        setTimeout(() => { if (toastEl.classList.contains('show')) toastEl.className = 'toast hidden'; }, 6000);
    }
};

window._confirmDeletePost = async (postId) => {
    const toastEl = document.getElementById('toast');
    if (toastEl) toastEl.className = 'toast hidden';
    try {
        await apiCall(`/post/${postId}`, 'DELETE');
        showToast('Post deleted', 'success');
        fetchFeed(true);
    } catch(err) {
        showToast('Error deleting post.', 'error');
    }
};
