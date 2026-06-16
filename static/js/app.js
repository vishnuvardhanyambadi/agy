// State Management
let allReleases = [];
let filteredReleases = [];
let activeCategory = 'all';
let searchQuery = '';

// DOM Elements
const feedContainer = document.getElementById('feed-container');
const skeletonLoader = document.getElementById('skeleton-loader');
const emptyState = document.getElementById('empty-state');
const refreshBtn = document.getElementById('refresh-btn');
const refreshSpinner = document.getElementById('refresh-spinner');
const lastUpdatedTime = document.getElementById('last-updated-time');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const categoryItems = document.querySelectorAll('#category-list li');
const filterStatusRow = document.getElementById('filter-status-row');
const filterStatusText = document.getElementById('filter-status-text');
const resetFiltersBtn = document.getElementById('reset-filters-btn');
const emptyResetBtn = document.getElementById('empty-reset-btn');

// Stats and Badges Elements
const statTotal = document.getElementById('stat-total');
const statFeatures = document.getElementById('stat-features');
const badgeAll = document.getElementById('badge-all');
const badgeFeature = document.getElementById('badge-feature');
const badgeBreaking = document.getElementById('badge-breaking');
const badgeIssue = document.getElementById('badge-issue');
const badgeChange = document.getElementById('badge-change');
const badgeAnnouncement = document.getElementById('badge-announcement');

// Tweet Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalCancelBtn = document.getElementById('modal-cancel-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const tweetSourcePreview = document.getElementById('tweet-source-preview');
const charCountSpan = document.getElementById('char-count');
const progressRingCircle = document.querySelector('.progress-ring__circle');
const tweetSubmitBtn = document.getElementById('tweet-submit-btn');

// Progress ring calculations
const circleRadius = 14;
const circleCircumference = 2 * Math.PI * circleRadius;
if (progressRingCircle) {
    progressRingCircle.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
    progressRingCircle.style.strokeDashoffset = circleCircumference;
}

// Initialize application
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Event Listeners setup
function setupEventListeners() {
    refreshBtn.addEventListener('click', fetchReleases);
    
    // Search inputs
    searchInput.addEventListener('input', handleSearch);
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        handleSearch();
    });
    
    // Category selection
    categoryItems.forEach(item => {
        item.addEventListener('click', () => {
            categoryItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
            activeCategory = item.dataset.category;
            applyFilters();
        });
    });
    
    // Reset filters
    resetFiltersBtn.addEventListener('click', resetFilters);
    emptyResetBtn.addEventListener('click', resetFilters);
    
    // Modal events
    modalCloseBtn.addEventListener('click', closeTweetModal);
    modalCancelBtn.addEventListener('click', closeTweetModal);
    tweetTextarea.addEventListener('input', updateCharCount);
    tweetSubmitBtn.addEventListener('click', submitTweet);
    
    // Close modal on outside click
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });
}

// Fetch Releases from Flask API
async function fetchReleases() {
    showLoading(true);
    showToast('info', 'Checking for new releases...');
    
    try {
        const response = await fetch('/api/releases');
        const data = await response.json();
        
        if (data.success) {
            allReleases = data.releases;
            updateStatsAndBadges();
            applyFilters();
            
            // Format time
            const now = new Date();
            const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            lastUpdatedTime.textContent = timeString;
            
            showToast('success', `Loaded ${allReleases.length} updates successfully.`);
        } else {
            console.error(data.error);
            showToast('error', `Failed to load release notes: ${data.error}`);
            showEmptyState(true);
        }
    } catch (error) {
        console.error('Fetch error:', error);
        showToast('error', 'Network error. Please make sure the backend is running.');
        showEmptyState(true);
    } finally {
        showLoading(false);
    }
}

// Update stats dashboard and sidebar badges count
function updateStatsAndBadges() {
    const total = allReleases.length;
    const counts = {
        Feature: 0,
        Breaking: 0,
        Issue: 0,
        Change: 0,
        Announcement: 0
    };
    
    allReleases.forEach(item => {
        if (counts[item.type] !== undefined) {
            counts[item.type]++;
        }
    });
    
    // Update dashboard panels
    statTotal.textContent = total;
    statFeatures.textContent = counts.Feature;
    
    // Update sidebar badges
    badgeAll.textContent = total;
    badgeFeature.textContent = counts.Feature;
    badgeBreaking.textContent = counts.Breaking;
    badgeIssue.textContent = counts.Issue;
    badgeChange.textContent = counts.Change;
    badgeAnnouncement.textContent = counts.Announcement;
}

// Handle Search Input
function handleSearch() {
    searchQuery = searchInput.value.trim().toLowerCase();
    
    // Toggle clear button
    if (searchQuery.length > 0) {
        clearSearchBtn.style.display = 'block';
    } else {
        clearSearchBtn.style.display = 'none';
    }
    
    applyFilters();
}

// Apply Active Filters (Category & Search)
function applyFilters() {
    filteredReleases = allReleases.filter(item => {
        // Category check
        const matchesCategory = (activeCategory === 'all' || item.type === activeCategory);
        
        // Search text check
        const contentText = (item.content_text || '').toLowerCase();
        const typeText = (item.type || '').toLowerCase();
        const dateText = (item.date || '').toLowerCase();
        const matchesSearch = !searchQuery || 
            contentText.includes(searchQuery) || 
            typeText.includes(searchQuery) || 
            dateText.includes(searchQuery);
            
        return matchesCategory && matchesSearch;
    });
    
    renderFeed();
}

// Reset Filters helper
function resetFilters() {
    searchInput.value = '';
    clearSearchBtn.style.display = 'none';
    searchQuery = '';
    
    // Reset category to "all"
    categoryItems.forEach(i => i.classList.remove('active'));
    document.querySelector('#category-list li[data-category="all"]').classList.add('active');
    activeCategory = 'all';
    
    applyFilters();
}

// Toggle loading state spinner & skeleton cards
function showLoading(isLoading) {
    if (isLoading) {
        refreshSpinner.classList.add('spin');
        refreshBtn.disabled = true;
        skeletonLoader.style.display = 'block';
        feedContainer.querySelectorAll('.release-card').forEach(c => c.style.display = 'none');
        emptyState.style.display = 'none';
        filterStatusRow.style.display = 'none';
    } else {
        refreshSpinner.classList.remove('spin');
        refreshBtn.disabled = false;
        skeletonLoader.style.display = 'none';
    }
}

// Show Empty State UI
function showEmptyState(isEmpty) {
    if (isEmpty) {
        feedContainer.querySelectorAll('.release-card').forEach(c => c.style.display = 'none');
        emptyState.style.display = 'flex';
        filterStatusRow.style.display = 'none';
    } else {
        emptyState.style.display = 'none';
    }
}

// Render release note feed list
function renderFeed() {
    // Remove existing cards
    const existingCards = feedContainer.querySelectorAll('.release-card');
    existingCards.forEach(c => c.remove());
    
    if (filteredReleases.length === 0) {
        showEmptyState(true);
        return;
    }
    
    showEmptyState(false);
    
    // Toggle active filter banner info
    const hasActiveFilters = activeCategory !== 'all' || searchQuery.length > 0;
    if (hasActiveFilters) {
        filterStatusRow.style.display = 'flex';
        filterStatusText.textContent = `Showing ${filteredReleases.length} results matching filter criteria`;
    } else {
        filterStatusRow.style.display = 'none';
    }
    
    // Render new cards
    filteredReleases.forEach((item, index) => {
        const card = document.createElement('article');
        card.className = `release-card category-${item.type}`;
        
        // Setup details
        const typeBadgeClass = `bg-${item.type.toLowerCase()}`;
        
        card.innerHTML = `
            <div class="card-header">
                <div class="card-metadata">
                    <span class="card-date">${item.date}</span>
                    <span class="card-type-badge ${typeBadgeClass}">${item.type}</span>
                </div>
                <div class="card-actions">
                    <button class="card-action-btn copy-btn" title="Copy link to this release">
                        <i class="fa-regular fa-copy"></i>
                    </button>
                    <button class="card-action-btn tweet-btn" title="Tweet this update">
                        <i class="fa-brands fa-x-twitter"></i>
                    </button>
                </div>
            </div>
            <div class="card-content">
                ${item.content_html}
            </div>
        `;
        
        // Add button actions
        const copyBtn = card.querySelector('.copy-btn');
        copyBtn.addEventListener('click', () => copyToClipboard(item));
        
        const tweetBtn = card.querySelector('.tweet-btn');
        tweetBtn.addEventListener('click', () => openTweetModal(item));
        
        feedContainer.appendChild(card);
    });
}

// Copy release note content link & details
function copyToClipboard(item) {
    // Generate simple text to copy
    const copyText = `BigQuery Release Note (${item.date} - ${item.type}):\n\n${item.content_text}\n\nRead more: ${item.link}`;
    
    navigator.clipboard.writeText(copyText).then(() => {
        showToast('success', 'Release details copied to clipboard!');
    }).catch(err => {
        console.error('Failed to copy: ', err);
        showToast('error', 'Failed to copy to clipboard.');
    });
}

// Tweet Composer Modal Logic
function openTweetModal(item) {
    // Generate optimized default tweet text
    let summary = item.content_text;
    
    // Strip double spaces and limit length
    summary = summary.replace(/\s+/g, ' ').trim();
    
    // Standard template
    const header = `📢 BigQuery Update (${item.date}) - ${item.type}:\n\n`;
    const footer = `\n\nRead details: ${item.link} #BigQuery #GoogleCloud`;
    
    // Target length available for summary
    const availableLength = 280 - header.length - footer.length;
    
    if (summary.length > availableLength) {
        summary = summary.substring(0, availableLength - 3) + '...';
    }
    
    const defaultTweet = `${header}${summary}${footer}`;
    
    // Set content in composer
    tweetTextarea.value = defaultTweet;
    tweetSourcePreview.textContent = `${item.date} • ${item.type}`;
    
    // Open modal
    tweetModal.classList.add('active');
    updateCharCount();
}

function closeTweetModal() {
    tweetModal.classList.remove('active');
}

// Calculate tweet character count and update progress circle
function updateCharCount() {
    const text = tweetTextarea.value;
    const len = text.length;
    const remaining = 280 - len;
    
    charCountSpan.textContent = remaining;
    
    // Colors based on remaining characters
    if (remaining < 0) {
        charCountSpan.style.color = '#ef4444';
        tweetSubmitBtn.disabled = true;
        tweetSubmitBtn.style.opacity = 0.5;
        if (progressRingCircle) progressRingCircle.style.stroke = '#ef4444';
    } else {
        charCountSpan.style.color = 'var(--text-secondary)';
        tweetSubmitBtn.disabled = false;
        tweetSubmitBtn.style.opacity = 1;
        
        if (remaining <= 20) {
            if (progressRingCircle) progressRingCircle.style.stroke = '#f59e0b'; // warning orange
        } else {
            if (progressRingCircle) progressRingCircle.style.stroke = 'var(--color-primary)';
        }
    }
    
    // Update progress ring offset
    if (progressRingCircle) {
        const percentage = Math.min(len / 280, 1);
        const offset = circleCircumference - (percentage * circleCircumference);
        progressRingCircle.style.strokeDashoffset = offset;
    }
}

// Launch Twitter Web Intent
function submitTweet() {
    const text = tweetTextarea.value;
    if (text.length > 280) {
        showToast('error', 'Tweet exceeds the 280-character limit!');
        return;
    }
    
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(twitterUrl, '_blank', 'width=550,height=420');
    
    closeTweetModal();
    showToast('success', 'Opening X composer...');
}

// Toast Notifications Manager
function showToast(type, message) {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let iconClass = 'fa-solid fa-circle-info';
    if (type === 'success') iconClass = 'fa-solid fa-circle-check';
    if (type === 'error') iconClass = 'fa-solid fa-circle-exclamation';
    
    toast.innerHTML = `
        <i class="${iconClass}"></i>
        <span>${message}</span>
    `;
    
    container.appendChild(toast);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
        toast.style.animation = 'toast-fade-in 0.3s cubic-bezier(0.16, 1, 0.3, 1) reverse forwards';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 4000);
}
