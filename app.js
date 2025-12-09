/**
 * Spin Wheel Application
 * ========================
 * Interactive spinning wheel with admin controls and predetermined results
 */

// ========================================
// STATE MANAGEMENT
// ========================================

const STORAGE_KEY = 'spinWheelData';
const ADMIN_CREDENTIALS = {
    id: '050306',
    password: 'Admin123'
};

// Default state
const defaultState = {
    mode: 'user',
    entries: [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
        { id: 3, name: 'Charlie' }
    ],
    predetermined: {
        sequence: [],
        currentIndex: 0
    }
};

// Load state from localStorage or use default
let state = loadState();

function loadState() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const parsed = JSON.parse(saved);
            // Ensure all required properties exist
            return {
                ...defaultState,
                ...parsed,
                predetermined: {
                    ...defaultState.predetermined,
                    ...parsed.predetermined
                }
            };
        }
    } catch (e) {
        console.error('Error loading state:', e);
    }
    return { ...defaultState };
}

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
        console.error('Error saving state:', e);
    }
}

// ========================================
// WHEEL COLORS
// ========================================

const WHEEL_COLORS = [
    '#6366f1', // Indigo
    '#8b5cf6', // Purple
    '#ec4899', // Pink
    '#f43f5e', // Rose
    '#f97316', // Orange
    '#eab308', // Yellow
    '#22c55e', // Green
    '#14b8a6', // Teal
    '#3b82f6', // Blue
    '#a855f7'  // Violet
];

// ========================================
// DOM ELEMENTS
// ========================================

const elements = {
    // Wheel
    canvas: document.getElementById('wheelCanvas'),
    spinBtn: document.getElementById('spinBtn'),

    // Admin
    adminBtn: document.getElementById('adminBtn'),
    adminPanel: document.getElementById('adminPanel'),
    logoutBtn: document.getElementById('logoutBtn'),

    // Login Modal
    loginModal: document.getElementById('loginModal'),
    loginForm: document.getElementById('loginForm'),
    adminId: document.getElementById('adminId'),
    adminPassword: document.getElementById('adminPassword'),
    loginError: document.getElementById('loginError'),
    cancelLoginBtn: document.getElementById('cancelLoginBtn'),

    // Entry Management
    entryList: document.getElementById('entryList'),
    newEntryInput: document.getElementById('newEntryInput'),
    addEntryBtn: document.getElementById('addEntryBtn'),

    // Sequence Management
    sequenceList: document.getElementById('sequenceList'),
    sequenceInput: document.getElementById('sequenceInput'),
    addSequenceBtn: document.getElementById('addSequenceBtn'),
    clearSequenceBtn: document.getElementById('clearSequenceBtn'),

    // Edit Modal
    editModal: document.getElementById('editModal'),
    editForm: document.getElementById('editForm'),
    editEntryInput: document.getElementById('editEntryInput'),
    editEntryId: document.getElementById('editEntryId'),
    cancelEditBtn: document.getElementById('cancelEditBtn'),

    // Winner Modal
    winnerModal: document.getElementById('winnerModal'),
    winnerName: document.getElementById('winnerName'),
    nextWinnerBtn: document.getElementById('nextWinnerBtn')
};

const ctx = elements.canvas.getContext('2d');

// ========================================
// WHEEL RENDERING
// ========================================

let currentRotation = 0;
let isSpinning = false;
let pendingWinner = null; // Store the winner until Next is clicked

function drawWheel() {
    const canvas = elements.canvas;
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;
    const radius = Math.min(centerX, centerY) - 10;

    const entries = state.entries;
    const numSegments = entries.length;

    if (numSegments === 0) {
        // Draw empty wheel
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
        ctx.fillStyle = '#2a2a3e';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#71717a';
        ctx.font = '600 16px Outfit';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Add entries to spin', centerX, centerY);
        return;
    }

    const segmentAngle = (2 * Math.PI) / numSegments;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(currentRotation);
    ctx.translate(-centerX, -centerY);

    // Draw segments
    for (let i = 0; i < numSegments; i++) {
        const startAngle = i * segmentAngle - Math.PI / 2;
        const endAngle = startAngle + segmentAngle;

        // Draw segment
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, startAngle, endAngle);
        ctx.closePath();

        ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw text
        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(startAngle + segmentAngle / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = '600 14px Outfit';

        // Truncate long names
        let name = entries[i].name;
        if (name.length > 12) {
            name = name.substring(0, 10) + '...';
        }

        ctx.fillText(name, radius - 20, 0);
        ctx.restore();
    }

    // Draw center circle
    ctx.beginPath();
    ctx.arc(centerX, centerY, 45, 0, 2 * Math.PI);
    ctx.fillStyle = '#1a1a2e';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.restore();
}

// ========================================
// SPIN LOGIC
// ========================================

function getNextResult() {
    const { sequence, currentIndex } = state.predetermined;

    // Check predetermined sequence - skip entries that don't exist in wheel
    while (sequence.length > 0 && state.predetermined.currentIndex < sequence.length) {
        const predeterminedName = sequence[state.predetermined.currentIndex];

        // Find if this name exists in entries
        const entryIndex = state.entries.findIndex(
            e => e.name.toLowerCase() === predeterminedName.toLowerCase()
        );

        if (entryIndex !== -1) {
            // Found the name in entries - use it
            state.predetermined.currentIndex++;
            saveState();
            return {
                entry: state.entries[entryIndex],
                index: entryIndex,
                isPredetermined: true
            };
        } else {
            // Name not found in entries - skip to next in sequence
            state.predetermined.currentIndex++;
            saveState();
            // Continue loop to check next sequence item
        }
    }

    // No valid predetermined result - use random
    const randomIndex = Math.floor(Math.random() * state.entries.length);
    return {
        entry: state.entries[randomIndex],
        index: randomIndex,
        isPredetermined: false
    };
}

// Detect which segment is currently under the pointer based on wheel rotation
function getSegmentAtPointer() {
    const numSegments = state.entries.length;
    if (numSegments === 0) return null;

    const segmentAngle = (2 * Math.PI) / numSegments;

    // Normalize rotation to [0, 2π)
    let normalizedRotation = currentRotation % (2 * Math.PI);
    if (normalizedRotation < 0) normalizedRotation += 2 * Math.PI;

    // The pointer is at the top (-π/2 in screen coordinates)
    // After rotation, we need to find which segment is now at the top
    // When wheel rotates clockwise by θ, the segment at top was originally at angle -θ
    // So we calculate: (2π - rotation) to find which segment moved to top
    const adjustedAngle = (2 * Math.PI - normalizedRotation) % (2 * Math.PI);
    let segmentIndex = Math.floor(adjustedAngle / segmentAngle) % numSegments;

    return state.entries[segmentIndex];
}

function calculateTargetRotation(targetIndex) {
    const numSegments = state.entries.length;
    const segmentAngle = (2 * Math.PI) / numSegments;

    // Add random offset within the segment (not at edges) to land in the middle
    const randomOffset = 0.2 * segmentAngle + Math.random() * 0.6 * segmentAngle;

    // The exact rotation needed for targetIndex to be at the pointer
    // Based on getSegmentAtPointer: segmentIndex = floor((2π - rotation) / segmentAngle)
    // We want floor((2π - finalRotation) / segmentAngle) = targetIndex
    // So: (2π - finalRotation) should be in range [targetIndex * segmentAngle, (targetIndex + 1) * segmentAngle)
    // Therefore: finalRotation = 2π - (targetIndex * segmentAngle + offset), where 0 < offset < segmentAngle
    const finalAngle = (2 * Math.PI) - (targetIndex * segmentAngle + randomOffset);

    // Normalize finalAngle to [0, 2π)
    const normalizedFinal = ((finalAngle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

    // Normalize current rotation to [0, 2π)
    const normalizedCurrent = ((currentRotation % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

    // Add 5-7 full rotations for dramatic effect
    const fullSpins = Math.floor(5 + Math.random() * 2) * 2 * Math.PI;

    // Calculate total rotation needed
    let extraRotation = normalizedFinal - normalizedCurrent;
    if (extraRotation <= 0) extraRotation += 2 * Math.PI;

    return currentRotation + fullSpins + extraRotation;
}

function spin() {
    if (isSpinning || state.entries.length === 0) return;

    // Normalize currentRotation to prevent floating point drift
    currentRotation = ((currentRotation % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

    const result = getNextResult();

    const numSegments = state.entries.length;
    const segmentAngle = (2 * Math.PI) / numSegments;

    // Random offset within segment to land in middle
    const randomOffset = 0.2 * segmentAngle + Math.random() * 0.6 * segmentAngle;

    // Calculate the target final rotation to land on result.index
    // Based on getSegmentAtPointer: floor((2π - rotation) / segmentAngle) = index
    // So target rotation = 2π - (index * segmentAngle + offset)
    const targetFinalAngle = (2 * Math.PI) - (result.index * segmentAngle + randomOffset);
    const normalizedTarget = ((targetFinalAngle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

    // Calculate how much to rotate from current position
    let rotationNeeded = normalizedTarget - currentRotation;
    if (rotationNeeded <= 0) rotationNeeded += 2 * Math.PI;

    // Add full spins for visual effect
    const fullSpins = Math.floor(5 + Math.random() * 2) * 2 * Math.PI;
    const targetRotation = currentRotation + fullSpins + rotationNeeded;

    isSpinning = true;
    elements.spinBtn.disabled = true;

    const startRotation = currentRotation;
    const totalRotation = targetRotation - startRotation;
    const duration = 5000 + Math.random() * 1000; // 5-6 seconds
    const startTime = performance.now();

    function animate(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Easing function: easeOutCubic for realistic deceleration
        const easeProgress = 1 - Math.pow(1 - progress, 3);

        currentRotation = startRotation + totalRotation * easeProgress;
        drawWheel();

        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            // Spin complete
            isSpinning = false;
            elements.spinBtn.disabled = false;

            // Detect the actual segment under the pointer and show winner popup
            const actualWinner = getSegmentAtPointer();
            if (actualWinner) {
                showWinnerModal(actualWinner);
            }
        }
    }

    requestAnimationFrame(animate);
}

// ========================================
// WINNER MODAL
// ========================================

function showWinnerModal(winner) {
    pendingWinner = winner;
    elements.winnerName.textContent = winner.name;
    elements.winnerModal.classList.remove('hidden');

    // Reset animation
    elements.winnerName.style.animation = 'none';
    void elements.winnerName.offsetWidth;
    elements.winnerName.style.animation = '';
}

function hideWinnerModal() {
    elements.winnerModal.classList.add('hidden');
}

function handleNextWinner() {
    if (pendingWinner) {
        removeWinnerFromWheel(pendingWinner.id);
        pendingWinner = null;
    }
    hideWinnerModal();
}

function removeWinnerFromWheel(winnerId) {
    // Remove the winner entry from the state
    state.entries = state.entries.filter(e => e.id !== winnerId);
    saveState();

    // Reset rotation for cleaner visual
    currentRotation = 0;

    // Redraw the wheel without the winner
    drawWheel();

    // Also update the entry list and sequence list if admin panel is visible
    if (state.mode === 'admin') {
        renderEntryList();
        renderSequenceList();
    }
}

// ========================================
// ADMIN AUTHENTICATION
// ========================================

function showLoginModal() {
    elements.loginModal.classList.remove('hidden');
    elements.adminId.value = '';
    elements.adminPassword.value = '';
    elements.loginError.classList.add('hidden');
    elements.adminId.focus();
}

function hideLoginModal() {
    elements.loginModal.classList.add('hidden');
}

function handleLogin(e) {
    e.preventDefault();

    const id = elements.adminId.value.trim();
    const password = elements.adminPassword.value;

    if (id === ADMIN_CREDENTIALS.id && password === ADMIN_CREDENTIALS.password) {
        state.mode = 'admin';
        saveState();
        hideLoginModal();
        updateUI();
    } else {
        elements.loginError.classList.remove('hidden');
        elements.adminPassword.value = '';
        elements.adminPassword.focus();
    }
}

function handleLogout() {
    state.mode = 'user';
    saveState();
    updateUI();
}

// ========================================
// ENTRY MANAGEMENT
// ========================================

function renderEntryList() {
    elements.entryList.innerHTML = '';

    state.entries.forEach(entry => {
        const li = document.createElement('li');
        li.innerHTML = `
            <span class="entry-name">${escapeHtml(entry.name)}</span>
            <div class="entry-actions">
                <button class="btn btn-edit" data-id="${entry.id}" title="Edit">✏️</button>
                <button class="btn btn-delete" data-id="${entry.id}" title="Delete">🗑️</button>
            </div>
        `;
        elements.entryList.appendChild(li);
    });

    // Add event listeners
    elements.entryList.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', () => editEntry(parseInt(btn.dataset.id)));
    });

    elements.entryList.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', () => deleteEntry(parseInt(btn.dataset.id)));
    });
}

function addEntry() {
    const name = elements.newEntryInput.value.trim();
    if (!name) return;

    const newId = state.entries.length > 0
        ? Math.max(...state.entries.map(e => e.id)) + 1
        : 1;

    state.entries.push({ id: newId, name });
    saveState();

    elements.newEntryInput.value = '';
    renderEntryList();
    drawWheel();
}

function editEntry(id) {
    const entry = state.entries.find(e => e.id === id);
    if (!entry) return;

    elements.editEntryId.value = id;
    elements.editEntryInput.value = entry.name;
    elements.editModal.classList.remove('hidden');
    elements.editEntryInput.focus();
}

function saveEdit(e) {
    e.preventDefault();

    const id = parseInt(elements.editEntryId.value);
    const name = elements.editEntryInput.value.trim();

    if (!name) return;

    const entry = state.entries.find(e => e.id === id);
    if (entry) {
        entry.name = name;
        saveState();
        renderEntryList();
        drawWheel();
    }

    elements.editModal.classList.add('hidden');
}

function deleteEntry(id) {
    state.entries = state.entries.filter(e => e.id !== id);
    saveState();
    renderEntryList();
    drawWheel();
}

// ========================================
// SEQUENCE MANAGEMENT
// ========================================

function renderSequenceList() {
    elements.sequenceList.innerHTML = '';

    const { sequence, currentIndex } = state.predetermined;

    sequence.forEach((name, index) => {
        const li = document.createElement('li');
        const isUsed = index < currentIndex;
        const isCurrent = index === currentIndex;

        li.innerHTML = `
            <div>
                <span class="sequence-number" style="${isUsed ? 'opacity: 0.3' : ''}">${index + 1}</span>
                <span style="${isUsed ? 'text-decoration: line-through; opacity: 0.5' : ''}">${escapeHtml(name)}</span>
                ${isCurrent ? '<span style="color: #22c55e; margin-left: 8px">(Next)</span>' : ''}
            </div>
            <button class="btn btn-delete" data-index="${index}" title="Remove">🗑️</button>
        `;
        elements.sequenceList.appendChild(li);
    });

    // Add event listeners
    elements.sequenceList.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', () => removeFromSequence(parseInt(btn.dataset.index)));
    });
}

function addToSequence() {
    const name = elements.sequenceInput.value.trim();
    if (!name) return;

    state.predetermined.sequence.push(name);
    saveState();

    elements.sequenceInput.value = '';
    renderSequenceList();
}

function removeFromSequence(index) {
    state.predetermined.sequence.splice(index, 1);

    // Adjust currentIndex if needed
    if (state.predetermined.currentIndex > index) {
        state.predetermined.currentIndex--;
    }
    if (state.predetermined.currentIndex >= state.predetermined.sequence.length) {
        state.predetermined.currentIndex = state.predetermined.sequence.length;
    }

    saveState();
    renderSequenceList();
}

function clearSequence() {
    state.predetermined.sequence = [];
    state.predetermined.currentIndex = 0;
    saveState();
    renderSequenceList();
}

// ========================================
// UI UPDATE
// ========================================

function updateUI() {
    const isAdmin = state.mode === 'admin';

    // Update admin button
    elements.adminBtn.classList.toggle('active', isAdmin);
    elements.adminBtn.innerHTML = isAdmin
        ? '<span class="icon">🔓</span><span>Admin</span>'
        : '<span class="icon">🔐</span><span>Admin</span>';

    // Show/hide admin panel
    elements.adminPanel.classList.toggle('hidden', !isAdmin);

    // Render lists if admin
    if (isAdmin) {
        renderEntryList();
        renderSequenceList();
    }
}

// ========================================
// UTILITIES
// ========================================

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ========================================
// EVENT LISTENERS
// ========================================

function initEventListeners() {
    // Spin
    elements.spinBtn.addEventListener('click', spin);

    // Admin button
    elements.adminBtn.addEventListener('click', () => {
        if (state.mode === 'admin') {
            handleLogout();
        } else {
            showLoginModal();
        }
    });

    // Login modal
    elements.loginForm.addEventListener('submit', handleLogin);
    elements.cancelLoginBtn.addEventListener('click', hideLoginModal);
    elements.loginModal.querySelector('.modal-backdrop').addEventListener('click', hideLoginModal);

    // Logout
    elements.logoutBtn.addEventListener('click', handleLogout);

    // Entry management
    elements.addEntryBtn.addEventListener('click', addEntry);
    elements.newEntryInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addEntry();
        }
    });

    // Edit modal
    elements.editForm.addEventListener('submit', saveEdit);
    elements.cancelEditBtn.addEventListener('click', () => {
        elements.editModal.classList.add('hidden');
    });
    elements.editModal.querySelector('.modal-backdrop').addEventListener('click', () => {
        elements.editModal.classList.add('hidden');
    });

    // Sequence management
    elements.addSequenceBtn.addEventListener('click', addToSequence);
    elements.sequenceInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            addToSequence();
        }
    });
    elements.clearSequenceBtn.addEventListener('click', clearSequence);

    // Winner modal
    elements.nextWinnerBtn.addEventListener('click', handleNextWinner);
    elements.winnerModal.querySelector('.modal-backdrop').addEventListener('click', handleNextWinner);

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            hideLoginModal();
            hideWinnerModal();
            elements.editModal.classList.add('hidden');
        }
        if (e.key === ' ' && !isSpinning && document.activeElement.tagName !== 'INPUT') {
            e.preventDefault();
            spin();
        }
    });
}

// ========================================
// INITIALIZATION
// ========================================

function init() {
    initEventListeners();
    updateUI();
    drawWheel();
}

// Start the app
init();
