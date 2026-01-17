// Faculty Dashboard JavaScript
const API_BASE_URL = 'http://localhost:50002/api';

// Global variables
let currentToken = localStorage.getItem('userToken');
let currentUser = JSON.parse(localStorage.getItem('userData') || '{}');
let selectedDutyIdForSub = null;

let tempUnavailableDates = []; // Stores dates locally before saving
let selectedDutyIdForAccept = null;

function authHeaders(includeJson = true) {
    const headers = {
        "Authorization": `Bearer ${currentToken}`
    };
    if (includeJson) {
        headers["Content-Type"] = "application/json";
    }
    return headers;
}


// Enhanced initialization to ensure proper page display
function initFacultyDashboard() {
    console.log('Initializing faculty dashboard...');

    // Check authentication on page load
    if (!checkAuthentication()) return;

    // Set up event listeners
    setupEventListeners();

    // Update UI
    updateUI();

    // Check if any page is active, if not activate dashboard
    const activePage = document.querySelector('.page.active-page');
    if (!activePage) {
        console.log('No active page found, activating dashboard...');
        showPage('dashboard-page');

        // Also activate the dashboard menu item
        const dashboardMenuItem = document.querySelector('.menu-item[data-page="dashboard"]');
        if (dashboardMenuItem) {
            dashboardMenuItem.classList.add('active');
        }

        // Load dashboard data
        loadDashboardData();
    } else {
        console.log('Active page found:', activePage.id);
        loadPageData(activePage.id);
    }
}

// Check authentication and redirect if needed
function checkAuthentication() {
    if (!currentToken || !currentUser || currentUser.role !== 'faculty') {
        alert('Please login as faculty to access this page');
        window.location.href = 'index.html';
        return false;
    }
    return true;
}

// Enhanced setup event listeners for navigation
function setupEventListeners() {
    console.log('Setting up event listeners...');

    // 1. Sidebar Navigation
    document.querySelectorAll('.menu-item').forEach(item => {
        item.addEventListener('click', function () {
            if (!checkAuthentication()) return;

            const pageId = this.getAttribute('data-page') + '-page';
            
            document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
            this.classList.add('active');

            showPage(pageId);
            loadPageData(pageId);
        });
    });

    // 2. Logout Button
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    // 3. Availability Form
    const availabilityForm = document.getElementById('availability-form');
    if (availabilityForm) {
        availabilityForm.addEventListener('submit', handleUpdateAvailability);
    }

    // 4. Profile Form
    const profileForm = document.getElementById('profile-form');
    if (profileForm && typeof updateProfile === 'function') {
        profileForm.addEventListener('submit', updateProfile);
    }

    // 5. SUBSTITUTION MODAL SUBMIT BUTTON
    const confirmSubBtn = document.getElementById('confirm-substitution-btn');
    if (confirmSubBtn) {
        confirmSubBtn.addEventListener('click', async () => {
            const reasonInput = document.getElementById('substitution-reason');
            const reason = reasonInput.value.trim();

            if (!reason) {
                showToast('Please enter a reason.', 'warning');
                return;
            }
            if (!selectedDutyIdForSub) return;

            const originalText = confirmSubBtn.innerText;
            confirmSubBtn.innerText = "Submitting...";
            confirmSubBtn.disabled = true;

            try {
                const res = await fetch(`${API_BASE_URL}/faculty/request-substitution`, {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify({ 
                        dutyId: selectedDutyIdForSub, 
                        reason: reason 
                    })
                });

                const data = await res.json();

                if (res.ok) {
                    showToast('Request sent successfully!', 'success');
                    const modalEl = document.getElementById('substitutionReasonModal');
                    if (modalEl) bootstrap.Modal.getInstance(modalEl).hide();
                    loadDashboardData();
                    loadMyDuties(); 
                } else {
                    showToast(data.message, 'error');
                }
            } catch (err) {
                console.error(err);
                showToast('Error sending request.', 'error');
            } finally {
                confirmSubBtn.innerText = originalText;
                confirmSubBtn.disabled = false;
                selectedDutyIdForSub = null;
            }
        });
    }

    // ✅ 6. ACCEPT DUTY CONFIRM BUTTON (NEW)
     const confirmAcceptBtn = document.getElementById('confirm-accept-btn');
    if (confirmAcceptBtn) {
        confirmAcceptBtn.addEventListener('click', handleConfirmAccept);
    }
}

// Global variable for Accept Logic (Ensure this is at the top of your file too)
// let selectedDutyIdForAccept = null; 

async function handleConfirmAccept() {
    if (!selectedDutyIdForAccept) return;

    // UI Loading
    const btn = document.getElementById('confirm-accept-btn');
    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner-border spinner-border-sm text-light"></div> Processing...';

    try {
        const res = await fetch(`${API_BASE_URL}/faculty/duty-status`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ dutyId: selectedDutyIdForAccept, status: 'accepted' })
        });

        if (res.ok) {
            showToast('Duty Accepted Successfully!', 'success');
            
            // Close Modal
            const modalEl = document.getElementById('acceptDutyModal');
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();

            // Refresh UI
            await loadDashboardData(); 
            await loadMyDuties();
        } else {
            const data = await res.json();
            showToast('Error: ' + (data.message || 'Failed'), 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Connection error', 'error');
    } finally {
        btn.disabled = false;
        btn.innerText = originalText;
        selectedDutyIdForAccept = null;
    }
}

// Update UI elements
function updateUI() {
    if (currentUser) {
        document.getElementById('user-info').textContent = `${currentUser.name} (Faculty)`;
    }

    // Update date display
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('current-date').textContent = new Date().toLocaleDateString('en-US', options);
}

// Show specific page
// Enhanced show specific page function
function showPage(pageId) {
    console.log('Showing page:', pageId);

    // Hide all pages
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active-page');
        page.style.display = 'none';
    });

    // Show the target page
    const targetPage = document.getElementById(pageId);
    if (targetPage) {
        targetPage.style.display = 'block';
        // Use timeout to ensure display is applied before adding class
        setTimeout(() => {
            targetPage.classList.add('active-page');
        }, 10);
    } else {
        console.error('Page not found:', pageId);
        // Fallback to dashboard
        showPage('dashboard-page');
    }
}

// Load data for current page
function loadCurrentPageData() {
    const activePage = document.querySelector('.page.active-page');
    if (activePage) {
        const pageId = activePage.id;
        loadPageData(pageId);
    }
}

// Load data for specific page
function loadPageData(pageId) {
    console.log("loading page data for page ", pageId);
    switch (pageId) {
        case 'dashboard-page':
            loadDashboardData();
            break;
        case 'my-duties-page':
            loadMyDuties();
            break;
        case 'availability-page':
            loadAvailability();
            break;
        case 'substitution-page':
            loadMyDuties();
            break;
        case 'profile-page':
            loadProfile();
            break;
        default:
            loadDashboardData();
    }
}

// Load dashboard data
// Load dashboard data - Enhanced version
// =========================================================
// 1. DASHBOARD & UPCOMING DUTIES (Fixes Null Error)
// =========================================================
async function loadDashboardData() {
    if (!checkAuthentication()) return;

    // 1. Get the Page Container
    const container = document.getElementById('dashboard-page');
    if (!container) return;

    // 2. INJECT HTML STRUCTURE FIRST (This fixes the "null" error)
    // We explicitly write the HTML so the IDs (total-duties, etc.) definitely exist.
    container.innerHTML = `
        <div class="page-header">
            <h1 class="page-title"><i class="fas fa-tachometer-alt"></i> Faculty Dashboard</h1>
            <div class="date-display" id="current-date">
                ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </div>
        </div>

        <!-- Stats Row -->
        <div class="row">
            <div class="col-md-3">
                <div class="card stats-card">
                    <div class="card-body">
                        <div class="stats-icon"><i class="fas fa-tasks"></i></div>
                        <div class="stats-number" id="total-duties">...</div>
                        <div class="stats-label">Total Duties</div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card stats-card">
                    <div class="card-body">
                        <div class="stats-icon"><i class="fas fa-check-circle"></i></div>
                        <div class="stats-number" id="completed-duties">...</div>
                        <div class="stats-label">Completed</div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card stats-card">
                    <div class="card-body">
                        <div class="stats-icon"><i class="fas fa-clock"></i></div>
                        <div class="stats-number" id="upcoming-duties">...</div>
                        <div class="stats-label">Upcoming</div>
                    </div>
                </div>
            </div>
            <div class="col-md-3">
                <div class="card stats-card">
                    <div class="card-body">
                        <div class="stats-icon"><i class="fas fa-exchange-alt"></i></div>
                        <div class="stats-number" id="pending-requests">...</div>
                        <div class="stats-label">Pending Requests</div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Lists Row -->
        <div class="row mt-2">
            <!-- Upcoming Duties Column -->
            <div class="col-md-6">
                <div class="card h-100">
                    <div class="card-header bg-primary text-white">
                        <h5 class="mb-0"><i class="fas fa-calendar me-2"></i>Upcoming Duties</h5>
                    </div>
                    <div class="card-body" id="upcoming-duties-list">
                        <div class="text-center py-3"><div class="spinner-border text-primary"></div></div>
                    </div>
                </div>
            </div>
            
            <!-- Notifications Column -->
            <div class="col-md-6">
                <div class="card h-100">
                    <div class="card-header bg-info text-white">
                        <h5 class="mb-0"><i class="fas fa-bell me-2"></i>Recent Notifications</h5>
                    </div>
                    <div class="card-body" id="notifications-list">
                        <div class="text-center py-3"><div class="spinner-border text-info"></div></div>
                    </div>
                </div>
            </div>
        </div>
    `;

    // 3. FETCH DATA FROM BACKEND
    try {
        const res = await fetch(`${API_BASE_URL}/faculty/dashboard`, { headers: authHeaders() });
        
        if (res.status === 401) return handleUnauthorized();
        if (!res.ok) throw new Error("Failed to fetch dashboard data");

        const data = await res.json();

        // 4. SAFELY UPDATE UI (IDs definitely exist now)
        document.getElementById('total-duties').textContent = data.totalDuties || 0;
        document.getElementById('completed-duties').textContent = data.completedDuties || 0;
        document.getElementById('upcoming-duties').textContent = 
            Array.isArray(data.upcomingDuties) ? data.upcomingDuties.length : (data.upcomingDuties || 0);
        document.getElementById('pending-requests').textContent = data.pendingRequests || 0;

        // 5. RENDER LISTS
        loadUpcomingDuties(data.upcomingDuties);
        loadNotifications();

    } catch (err) {
        console.error("Dashboard Load Error:", err);
        // Clean error handling
        ['total-duties', 'completed-duties', 'upcoming-duties', 'pending-requests'].forEach(id => {
            const el = document.getElementById(id);
            if(el) el.textContent = "-";
        });
        showToast('Error loading dashboard data', 'error');
    }
}

// Load Upcoming Duties (Dashboard Cards)
function loadUpcomingDuties(upcomingDuties) {
    const container = document.getElementById('upcoming-duties-list');
    if (!container) return;

    if (!upcomingDuties || upcomingDuties.length === 0) {
        container.innerHTML = `
            <div class="text-center text-muted py-4">
                <i class="fas fa-calendar-times fa-3x mb-3"></i>
                <p>No upcoming duties</p>
            </div>
        `;
        return;
    }

    let html = '';

    upcomingDuties.slice(0, 5).forEach(duty => {
        const sub = duty.substitutionRequest;
        const subStatus = sub?.status; // pending, approved, rejected
        const status = duty.status;    // assigned, accepted, completed

        let statusLabel = '';
        let actionButtons = '';

        // ============================================================
        // 🚀 STATUS PRIORITY LOGIC (Kept exactly as yours)
        // ============================================================

        // 1. PRIORITY: ACCEPTED (Green)
        if (status === 'accepted') {
            // Ensure getCountdown helper exists in your file
            const countdown = typeof getCountdown === 'function' ? getCountdown(duty.date) : '';
            statusLabel = `
                <div class="text-end">
                    <span class="badge bg-success mb-1">Accepted</span>
                    <div class="badge bg-info text-dark" style="font-size: 0.75rem;">${countdown}</div>
                </div>
            `;
            
            actionButtons = `
                <button class="btn btn-sm btn-dark flex-fill" 
                    onclick="completeDuty('${duty._id}')">
                    <i class="fas fa-flag-checkered me-1"></i>Complete
                </button>
                <button class="btn btn-sm btn-outline-warning flex-fill" 
                    onclick="requestSubstitution('${duty._id}')">
                    <i class="fas fa-exchange-alt me-1"></i>Sub Request
                </button>
            `;
        }
        // 2. PRIORITY: PENDING SUBSTITUTION (Yellow)
        else if (subStatus === 'pending') {
            statusLabel = `<span class="badge bg-warning text-dark">Sub Pending</span>`;
            actionButtons = `
                <button class="btn btn-sm btn-danger flex-fill" 
                    onclick="cancelSubstitution('${duty._id}')">
                    <i class="fas fa-times me-1"></i>Cancel
                </button>
            `;
        }
        // 3. PRIORITY: REJECTED SUBSTITUTION (Red)
        else if (subStatus === 'rejected') {
            statusLabel = `<span class="badge bg-danger">Sub Rejected</span>`;
            actionButtons = `
                <button class="btn btn-sm btn-success flex-fill" 
                    onclick="acceptDuty('${duty._id}')">
                    <i class="fas fa-check me-1"></i>Accept
                </button>
                <button class="btn btn-sm btn-outline-warning flex-fill" 
                    onclick="requestSubstitution('${duty._id}')">
                    <i class="fas fa-exchange-alt me-1"></i>Sub Request
                </button>
            `;
        }
        // 4. PRIORITY: APPROVED (Gray)
        else if (subStatus === 'approved') {
            statusLabel = `<span class="badge bg-secondary">Replaced</span>`;
            actionButtons = `<span class="text-muted small">Duty Reassigned</span>`;
        }
        // 5. PRIORITY: COMPLETED (Gray)
        else if (status === 'completed') {
            statusLabel = `<span class="badge bg-secondary">Completed</span>`;
        }
        // 6. DEFAULT: ASSIGNED (Blue)
        else {
            statusLabel = `<span class="badge bg-primary">Assigned</span>`;
            actionButtons = `
                <button class="btn btn-sm btn-success flex-fill" 
                    onclick="acceptDuty('${duty._id}')">
                    <i class="fas fa-check me-1"></i>Accept
                </button>
                <button class="btn btn-sm btn-outline-warning flex-fill" 
                    onclick="requestSubstitution('${duty._id}')">
                    <i class="fas fa-exchange-alt me-1"></i>Sub Request
                </button>
            `;
        }

        // ============================================================
        // RENDER CARD (Updated with Block & Floor)
        // ============================================================
        
        // Extract Location Data
        const block = duty.exam?.block || 'N/A';
        const floor = duty.exam?.floor !== undefined ? duty.exam.floor : '-';

        html += `
            <div class="duty-item card-hover mb-3 border rounded p-3">
                <div class="d-flex justify-content-between align-items-start">
                    <div>
                        <h6 class="fw-bold mb-1">${duty.exam?.examName || 'Exam'}</h6>
                        
                        <p class="mb-2 text-muted small">
                            <i class="fas fa-calendar me-1"></i>${new Date(duty.date).toLocaleDateString()}
                            <span class="mx-1">|</span>
                            <i class="fas fa-clock me-1"></i>${duty.startTime}
                        </p>

                        <!-- ✅ NEW: Block / Floor / Room Badges -->
                        <div class="d-flex flex-wrap gap-2 mb-1">
                            <span class="badge bg-light text-dark border" title="Block">
                                <i class="fas fa-building me-1 text-secondary"></i> ${block}
                            </span>
                            <span class="badge bg-light text-dark border" title="Floor">
                                <i class="fas fa-layer-group me-1 text-secondary"></i> Flr ${floor}
                            </span>
                            <span class="badge bg-info text-dark" title="Room">
                                <i class="fas fa-door-open me-1"></i> ${duty.room}
                            </span>
                        </div>
                    </div>
                    
                    <div class="ms-2">
                        ${statusLabel}
                    </div>
                </div>

                <div class="mt-3 d-flex gap-2 border-top pt-2">
                    ${actionButtons}
                </div>
            </div>
        `;
    });

    container.innerHTML = html;
}

// Load notifications
async function loadNotifications() {
    try {
        const response = await fetch(`${API_BASE_URL}/faculty/notifications`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        if (response.ok) {
            const notifications = await response.json();
            const container = document.getElementById('notifications-list');

            if (notifications && notifications.length > 0) {
                let html = '';
                notifications.slice(0, 5).forEach(notification => {
                    html += `
                    <div class="duty-item">
                        <div class="d-flex justify-content-between align-items-start">
                            <div class="flex-grow-1">
                                <p class="mb-1">${notification.message}</p>
                                <small class="text-muted">
                                    <i class="fas fa-clock me-1"></i>
                                    ${new Date(notification.time).toLocaleDateString()} at 
                                    ${new Date(notification.time).toLocaleTimeString()}
                                </small>
                            </div>
                            ${!notification.read ? '<span class="badge bg-danger ms-2">New</span>' : ''}
                        </div>
                    </div>
                `;
                });
                container.innerHTML = html;
            } else {
                container.innerHTML = '<p class="text-center text-muted">No notifications</p>';
            }
        }
    } catch (error) {
        console.error('Error loading notifications:', error);
        const container = document.getElementById('notifications-list');
        container.innerHTML = '<p class="text-center text-muted">Error loading notifications</p>';
    }
}

async function loadMyDuties() {
    try {
        const res = await fetch(`${API_BASE_URL}/faculty/duties`, { headers: authHeaders() });
        const duties = await res.json();
        const container = document.getElementById('my-duties-list');

        if (!duties.length) {
            // Span 8 columns to match the new HTML header
            container.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-4">No duties assigned</td></tr>';
            return;
        }

        let html = '';
        duties.forEach(duty => {
            // Use the Helper to get the correct Badge and Buttons
            const { statusBadge, actionButtons } = getDutyStatusAndActions(duty);

            html += `
                <tr>
                    <!-- 1. Exam Name -->
                    <td>
                        <div class="fw-bold text-dark">${duty.exam?.examName || 'Exam'}</div>
                        <div class="small text-muted">${duty.exam?.subject || ''}</div>
                    </td>
                    
                    <!-- 2. Department -->
                    <td>
                        <span class="badge bg-light text-dark border">
                            ${duty.exam?.department || '-'}
                        </span>
                    </td>
                    
                    <!-- 3. Date -->
                    <td>${new Date(duty.date).toLocaleDateString()}</td>
                    
                    <!-- 4. Time -->
                    <td>${duty.startTime} - ${duty.endTime}</td>
                    
                    <!-- 5. Room -->
                    <td><span class="fw-bold text-primary">${duty.room}</span></td>
                    
                    <!-- 6. Location (Block/Floor) -->
                    <td>
                        <div class="small">Blk: ${duty.exam?.block || '-'}</div>
                        <div class="small text-muted">Flr: ${duty.exam?.floor || '-'}</div>
                    </td>

                    <!-- 7. Status (Badge) -->
                    <td>${statusBadge}</td>
                    
                    <!-- 8. Actions (Buttons) -->
                    <td>
                        <div class="d-flex gap-1">
                            <button class="btn btn-outline-info btn-sm" onclick="viewDutyDetails('${duty._id}')" title="View Details">
                                <i class="fas fa-eye"></i>
                            </button>
                            ${actionButtons}
                        </div>
                    </td>
                </tr>
            `;
        });
        container.innerHTML = html;

    } catch (err) {
        console.error("Load Duties Error:", err);
        const container = document.getElementById('my-duties-list');
        if(container) container.innerHTML = '<tr><td colspan="8" class="text-center text-danger">Error loading duties</td></tr>';
    }
}
function displayMyDuties(duties) {
    const container = document.getElementById('my-duties-list');

    if (duties && duties.length > 0) {
        let html = '';
        duties.forEach(duty => {
            const sub = duty.substitutionRequest;
            const subStatus = sub?.status;
            const status = duty.status;

            let statusBadge = '';
            let actionButtons = '';

            // ============================================================
            // 🚀 PRIORITY ORDER FIXED
            // ============================================================

            // 1. COMPLETED
            if (status === 'completed') {
                statusBadge = `<span class="badge bg-secondary">Completed</span>`;
            }
            // 2. PENDING SUB (Yellow)
            else if (subStatus === 'pending') {
                statusBadge = `<span class="badge bg-warning text-dark">Sub Pending</span>`;
                actionButtons = `
                    <button class="btn btn-outline-danger btn-sm" onclick="cancelSubstitution('${duty._id}')" title="Cancel Request">
                        <i class="fas fa-times"></i>
                    </button>
                `;
            }
            // 3. REPLACED (Gray)
            else if (subStatus === 'approved') {
                statusBadge = `<span class="badge bg-secondary">Replaced</span>`;
            }
            // 4. ACCEPTED (Green)
            // ✅ FIX: This check now comes BEFORE Rejected check
            else if (status === 'accepted') {
                statusBadge = `<span class="badge bg-success">Accepted</span>`;
                actionButtons = `
                    <button class="btn btn-outline-dark btn-sm" onclick="completeDuty('${duty._id}')" title="Mark Completed">
                        <i class="fas fa-flag-checkered"></i>
                    </button>
                    <button class="btn btn-outline-warning btn-sm" onclick="requestSubstitution('${duty._id}')" title="Emergency Sub">
                        <i class="fas fa-exchange-alt"></i>
                    </button>
                `;
            }
            // 5. REJECTED SUB (Red)
            else if (subStatus === 'rejected') {
                statusBadge = `<span class="badge bg-danger">Sub Rejected</span>`;
                // Show Accept button so they can accept the rejection
                actionButtons = `
                    <button class="btn btn-outline-success btn-sm" onclick="acceptDuty('${duty._id}')" title="Accept Duty">
                        <i class="fas fa-check"></i>
                    </button>
                    <button class="btn btn-outline-warning btn-sm" onclick="requestSubstitution('${duty._id}')" title="Request Sub">
                        <i class="fas fa-exchange-alt"></i>
                    </button>
                `;
            }
            // 6. ASSIGNED (Blue - Default)
            else {
                statusBadge = `<span class="badge bg-primary">Assigned</span>`;
                actionButtons = `
                    <button class="btn btn-outline-success btn-sm" onclick="acceptDuty('${duty._id}')" title="Accept">
                        <i class="fas fa-check"></i>
                    </button>
                    <button class="btn btn-outline-warning btn-sm" onclick="requestSubstitution('${duty._id}')" title="Sub Request">
                        <i class="fas fa-exchange-alt"></i>
                    </button>
                `;
            }

            // --- RENDER ROW ---
            html += `
            <tr>
                <!-- Exam -->
                <td>
                    <div class="fw-bold text-dark">${duty.exam?.examName || 'Exam'}</div>
                    <div class="small text-muted">${duty.exam?.subject || ''}</div>
                </td>
                <!-- Dept -->
                <td><span class="badge bg-light text-dark border">${duty.exam?.department || '-'}</span></td>
                <!-- Date -->
                <td>${new Date(duty.date).toLocaleDateString()}</td>
                <!-- Time -->
                <td>${duty.startTime} - ${duty.endTime}</td>
                <!-- Room -->
                <td><span class="fw-bold text-primary">${duty.room}</span></td>
                <!-- Location -->
                <td>
                    <div class="small">Blk: ${duty.exam?.block || '-'}</div>
                    <div class="small text-muted">Flr: ${duty.exam?.floor || '-'}</div>
                </td>
                <!-- Status -->
                <td>${statusBadge}</td>
                <!-- Actions -->
                <td>
                    <div class="d-flex gap-1">
                        <button class="btn btn-outline-info btn-sm" onclick="viewDutyDetails('${duty._id}')" title="View Details">
                            <i class="fas fa-eye"></i>
                        </button>
                        ${actionButtons}
                    </div>
                </td>
            </tr>
            `;
        });
        container.innerHTML = html;
    } else {
        container.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-4">No duties assigned</td></tr>`;
    }
}
// Load availability data
async function loadAvailability() {
    if (!checkAuthentication()) return;

    try {
        const response = await fetch(`${API_BASE_URL}/faculty/availability`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        if (response.ok) {
            const availability = await response.json();
            displayAvailabilityForm(availability);
        } else if (response.status === 401) {
            handleUnauthorized();
        }
    } catch (error) {
        console.error('Error loading availability:', error);
        showError('Failed to load availability data');
    }
}


function displayAvailabilityForm(availability) {
    const container = document.getElementById('availability-page');

    // 1. Initialize local state from backend data
    // We store them as strings 'YYYY-MM-DD' for easy comparison
    tempUnavailableDates = (availability.unavailableDates || [])
        .map(d => new Date(d).toISOString().split('T')[0]);

    // 2. Create HTML Structure
    const formHtml = `
        <div class="card">
            <div class="card-header bg-primary text-white">
                <h5 class="mb-0"><i class="fas fa-calendar-check me-2"></i>Manage Availability</h5>
            </div>
            <div class="card-body">
                <form id="availability-form">
                    
                    <!-- Global Toggle -->
                    <div class="mb-4 p-3 bg-light rounded border">
                        <div class="d-flex justify-content-between align-items-center">
                            <div>
                                <label class="fw-bold mb-0">Global Status</label>
                                <div class="text-muted small">Are you generally available for duties?</div>
                            </div>
                            <div class="form-check form-switch">
                                <input class="form-check-input" type="checkbox" id="isAvailable" style="transform: scale(1.5);">
                            </div>
                        </div>
                        <div class="mt-2 text-end">
                            <span id="status-text" class="badge bg-success">Available</span>
                        </div>
                    </div>

                    <!-- Date Picker Section -->
                    <div class="mb-3">
                        <label class="form-label fw-bold">Block Specific Dates</label>
                        <div class="input-group">
                            <span class="input-group-text"><i class="fas fa-calendar-times"></i></span>
                            <input type="date" id="date-picker" class="form-control">
                            <button type="button" class="btn btn-warning" onclick="addBlockedDate()">
                                <i class="fas fa-plus-circle me-1"></i> Block Date
                            </button>
                        </div>
                        <div class="form-text">Select a date and click "Block Date" to add it to your list.</div>
                    </div>

                    <!-- Blocked Dates List (Chips) -->
                    <div class="mb-4">
                        <label class="form-label fw-bold">Your Blocked Dates:</label>
                        <div id="blocked-dates-container" class="d-flex flex-wrap gap-2 p-3 border rounded bg-white" style="min-height: 60px;">
                            <!-- Dates will be injected here via JS -->
                            <span class="text-muted fst-italic">No specific dates blocked.</span>
                        </div>
                    </div>
                    
                    <hr>

                    <div class="d-flex justify-content-end">
                        <button type="submit" class="btn btn-primary px-4">
                            <i class="fas fa-save me-2"></i>Save Changes
                        </button>
                    </div>
                </form>
            </div>
        </div>
    `;

    container.innerHTML = formHtml;

    // 3. Set Initial State
    const toggle = document.getElementById('isAvailable');
    if (toggle) {
        toggle.checked = availability.isAvailable || false;
        toggle.addEventListener('change', updateAvailabilityUI);
        updateAvailabilityUI(); // Set initial badge text
    }

    // 4. Render the list of dates
    renderBlockedDatesList();

    // 5. Attach Submit Listener
    document.getElementById('availability-form').addEventListener('submit', handleUpdateAvailability);
}

// UI Helper for the Toggle Switch
function updateAvailabilityUI() {
    const isChecked = document.getElementById('isAvailable').checked;
    const badge = document.getElementById('status-text');
    if (isChecked) {
        badge.className = 'badge bg-success';
        badge.textContent = 'Available for Duties';
    } else {
        badge.className = 'badge bg-danger';
        badge.textContent = 'Globally Unavailable';
    }
}

// Update availability preview
function updateAvailabilityPreview() {
    const isAvailable = document.getElementById('isAvailable').checked;
    document.getElementById('available-badge').style.display = isAvailable ? 'inline-block' : 'none';
    document.getElementById('unavailable-badge').style.display = isAvailable ? 'none' : 'inline-block';
    document.getElementById('availability-label').textContent = isAvailable ?
        'Available for duties' : 'Not available for duties';
}

// Handle update availability
async function handleUpdateAvailability(e) {
    e.preventDefault();
    if (!checkAuthentication()) return;

    const isAvailable = document.getElementById('isAvailable').checked;
    const btn = e.target.querySelector('button[type="submit"]');

    // UI Loading
    const originalText = btn.innerHTML;
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Saving...';
    btn.disabled = true;

    try {
        const response = await fetch(`${API_BASE_URL}/faculty/availability`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({
                isAvailable,
                unavailableDates: tempUnavailableDates // Send the global array we modified
            })
        });

        if (response.ok) {
            showToast('Availability updated successfully!', 'success');
        } else {
            const data = await response.json();
            showToast('Error: ' + data.message, 'error');
        }
    } catch (error) {
        console.error(error);
        showToast('Update failed', 'error');
    } finally {
        btn.innerHTML = originalText;
        btn.disabled = false;
    }
}
// Load substitution requests
async function loadSubstitutionRequests() {
    if (!checkAuthentication()) return;

    try {
        const dutiesResponse = await fetch(`${API_BASE_URL}/faculty/substitution-requests`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });


        if (dutiesResponse.ok) {
            const duties = await dutiesResponse.json();
            displaySubstitutionRequests(duties);
        }
    } catch (error) {
        console.error('Error loading substitution requests:', error);
        showError('Failed to load substitution requests');
    }
}

// Display substitution requests
function displaySubstitutionRequests(duties) {
    const container = document.getElementById('substitution-page');

    // Filter duties that have pending substitution requests
    // Backend uses status 'sub_pending' and substitutionRequest.status 'pending'
    const substitutionRequests = duties.filter(duty =>
        duty.status === "substitution_requested" ||
        (duty.substitutionRequest && duty.substitutionRequest.status === 'pending')
    );

    if (substitutionRequests.length > 0) {
        let html = `
            <div class="card">
                <div class="card-header">
                    <h5 class="mb-0"><i class="fas fa-exchange-alt me-2"></i>Pending Substitution Requests</h5>
                </div>
                <div class="card-body">
        `;

        substitutionRequests.forEach(request => {
            html += `
                <div class="duty-item mb-3 p-3 border rounded">
                    <div class="d-flex justify-content-between align-items-start">
                        <div class="flex-grow-1">
                            <h6>${request.exam?.examName || 'Unknown Exam'}</h6>
                            <div class="row mt-2">
                                <div class="col-md-6">
                                    <p class="mb-1"><i class="fas fa-calendar me-2"></i><strong>Date:</strong> ${new Date(request.date).toLocaleDateString()}</p>
                                    <p class="mb-1"><i class="fas fa-clock me-2"></i><strong>Time:</strong> ${request.startTime} - ${request.endTime}</p>
                                    <p class="mb-1"><i class="fas fa-door-open me-2"></i><strong>Room:</strong> ${request.room}</p>
                                </div>
                                <div class="col-md-6">
                                    <p class="mb-1"><i class="fas fa-comment me-2"></i><strong>Reason:</strong> ${request.substitutionRequest?.reason || 'No reason provided'}</p>
                                    <small class="text-muted">
                                        <i class="fas fa-clock me-1"></i>
                                        Requested: ${request.substitutionRequest?.requestedAt ?
                    new Date(request.substitutionRequest.requestedAt).toLocaleDateString() : 'N/A'}
                                    </small>
                                </div>
                            </div>
                        </div>
                        <div>
                            <span class="badge bg-warning">Pending Approval</span>
                        </div>
                    </div>
                    
                    <!-- Current duty status -->
                    <div class="mt-2">
                        <small class="text-muted">
                            Duty status: 
                            <span class="badge ${getStatusBadgeClass(request.status)} ms-1">
                                ${request.status === "substitution_requested" ? 'Substitution Requested' : 'Assigned'}
                            </span>
                        </small>
                    </div>
                </div>
            `;
        });

        html += `</div></div>`;
        container.innerHTML = html;
    } else {
        container.innerHTML = `
            <div class="card">
                <div class="card-body text-center text-muted">
                    <i class="fas fa-exchange-alt fa-3x mb-3"></i>
                    <h5>No Pending Substitution Requests</h5>
                    <p>You haven't requested any substitutions yet.</p>
                    <button class="btn btn-primary mt-2" onclick="showPage('my-duties-page')">
                        <i class="fas fa-list me-2"></i>View My Duties
                    </button>
                </div>
            </div>
        `;
    }
}
async function cancelSubstitution(dutyId) {
    // NEW: Replace confirm() with async toast confirmation
    const isConfirmed = await showConfirmToast(
        "Are you sure you want to cancel your substitution request?",
        "Cancel Request"
    );

    if (!isConfirmed) return;

    try {
        const res = await fetch(`${API_BASE_URL}/faculty/cancel-substitution`, {
            method: "PUT",
            headers: authHeaders(true),
            body: JSON.stringify({ dutyId })
        });

        const data = await res.json();

        if (!res.ok) throw new Error(data.message);

        showToast("Substitution request cancelled.", "success");

        // Refresh updated info
        loadMyDuties();
        loadDashboardData();

        // Close modal (if open)
        const modalEl = document.getElementById("dutyDetailsModal");
        if (modalEl) {
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();
        }

    } catch (err) {
        console.error(err);
        showToast("Failed to cancel substitution request", "error");
    }
}

// Load profile data
async function loadProfile() {
    if (!checkAuthentication()) return;

    try {
        const response = await fetch(`${API_BASE_URL}/faculty/profile`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        if (response.ok) {
            const profile = await response.json();
            displayProfile(profile);
        } else if (response.status === 401) {
            handleUnauthorized();
        }
    } catch (error) {
        console.error('Error loading profile:', error);
        showError('Failed to load profile data');
    }
}

// Display profile information (Updated with Designation)
function displayProfile(profile) {
    const container = document.getElementById('profile-page');
    
    // Fallback if designation is missing
    const designation = profile.designation || 'Faculty Member';

    const profileHtml = `
        <div class="row">
            <!-- Left Card: Avatar & Status -->
            <div class="col-md-4">
                <div class="card shadow-sm">
                    <div class="card-body text-center p-4">
                        <div class="user-avatar-large mb-3 mx-auto bg-light rounded-circle d-flex align-items-center justify-content-center" style="width: 100px; height: 100px;">
                            <i class="fas fa-user-graduate fa-4x text-primary"></i>
                        </div>
                        <h4 class="fw-bold text-dark mb-1">${profile.name}</h4>
                        
                        <!-- ✅ NEW: Designation Badge -->
                        <div class="badge bg-info text-dark mb-2">${designation}</div>
                        
                        <p class="text-muted small mb-3">${profile.department}</p>
                        
                        <span class="badge ${profile.isAvailable ? 'bg-success' : 'bg-danger'} px-3 py-2 rounded-pill">
                            <i class="fas ${profile.isAvailable ? 'fa-check-circle' : 'fa-ban'} me-1"></i>
                            ${profile.isAvailable ? 'Available' : 'Unavailable'}
                        </span>
                    </div>
                </div>
            </div>

            <!-- Right Card: Details -->
            <div class="col-md-8">
                <div class="card shadow-sm">
                    <div class="card-header bg-white border-bottom-0 pt-4 px-4">
                        <h5 class="mb-0 light-grey-text">
    <i class="fas fa-info-circle me-2"></i>Profile Information
</h5>

                    </div>
                    <div class="card-body p-4">
                        <div class="row mb-3 border-bottom pb-2">
                            <div class="col-sm-4 text-muted fw-bold">Email</div>
                            <div class="col-sm-8 text-dark">${profile.email}</div>
                        </div>
                        <div class="row mb-3 border-bottom pb-2">
                            <div class="col-sm-4 text-muted fw-bold">Employee ID</div>
                            <div class="col-sm-8 text-dark">${profile.employeeId || 'Not provided'}</div>
                        </div>
                        
                        <!-- ✅ NEW: Designation Row -->
                        <div class="row mb-3 border-bottom pb-2">
                            <div class="col-sm-4 text-muted fw-bold">Designation</div>
                            <div class="col-sm-8 text-dark">${designation}</div>
                        </div>

                        <div class="row mb-3 border-bottom pb-2">
                            <div class="col-sm-4 text-muted fw-bold">Department</div>
                            <div class="col-sm-8 text-dark">${profile.department}</div>
                        </div>
                        <div class="row mb-3 border-bottom pb-2">
                            <div class="col-sm-4 text-muted fw-bold">Role</div>
                            <div class="col-sm-8 text-dark text-capitalize">${profile.role}</div>
                        </div>
                        <div class="row">
                            <div class="col-sm-4 text-muted fw-bold">Member Since</div>
                            <div class="col-sm-8 text-dark">${new Date(profile.createdAt).toLocaleDateString()}</div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;

    container.innerHTML = profileHtml;
}

function acceptDuty(dutyId) {
    if (!checkAuthentication()) return;

    // 1. Store ID globally so the modal knows which duty to accept
    selectedDutyIdForAccept = dutyId;

    // 2. Open the Modal
    const modalEl = document.getElementById('acceptDutyModal');
    if (modalEl) {
        const modal = new bootstrap.Modal(modalEl);
        modal.show();
    } else {
        console.error("Error: Accept Duty Modal not found in HTML");
    }
}


// Complete a duty - Standard Version
async function completeDuty(dutyId) {
    if (!checkAuthentication()) return;

    if (!confirm('Mark this duty as completed?')) return;

    // UI Loading
    const button = document.querySelector(`button[onclick="completeDuty('${dutyId}')"]`);
    let originalText = "";
    if (button) {
        originalText = button.innerHTML;
        button.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        button.disabled = true;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/faculty/duty-status`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ dutyId, status: 'completed' })
        });

        const data = await response.json();

        if (response.ok) {
            showToast('✅ Duty marked as completed!', 'success');
            await loadDashboardData(); 
            await loadMyDuties(); 
        } else {
            // 🚨 THIS LINE SHOWS THE TOAST FOR THE ERROR 🚨
            // Backend sends: "Cannot mark as completed yet. Exam ends..."
            showToast("❌ " + data.message, 'error');
        }
    } catch (error) {
        console.error('Error completing duty:', error);
        showToast('Connection error. Please check internet.', 'error');
    } finally {
        if (button) {
            button.innerHTML = originalText;
            button.disabled = false;
        }
    }
}



// Open the Substitution Modal
function requestSubstitution(dutyId) {
    if (!checkAuthentication()) return;

    // 1. Store the ID globally so the Submit button knows which duty to update
    selectedDutyIdForSub = dutyId;

    // 2. Clear previous reason text
    const reasonInput = document.getElementById('substitution-reason');
    if (reasonInput) reasonInput.value = '';

    // 3. Show the Modal
    const modalEl = document.getElementById('substitutionReasonModal');
    if (modalEl) {
        const modal = new bootstrap.Modal(modalEl);
        modal.show();
    } else {
        console.error("Error: Substitution Modal HTML not found in the DOM.");
    }
}
// 2. Add this Event Listener inside your 'setupEventListeners()' function
//    OR just paste it at the bottom of your file (outside any function)
document.addEventListener('DOMContentLoaded', () => {
    const confirmBtn = document.getElementById('confirm-substitution-btn');

    if (confirmBtn) {
        confirmBtn.addEventListener('click', async () => {
            const reasonInput = document.getElementById('substitution-reason');
            const reason = reasonInput.value.trim();

            if (!reason) {
                alert("Please provide a reason.");
                return;
            }

            if (!selectedDutyIdForSub) return;

            // UI Loading
            confirmBtn.disabled = true;
            confirmBtn.innerText = "Submitting...";

            try {
                const res = await fetch(`${API_BASE_URL}/faculty/request-substitution`, {
                    method: 'POST',
                    headers: authHeaders(),
                    body: JSON.stringify({
                        dutyId: selectedDutyIdForSub,
                        reason: reason
                    })
                });

                const data = await res.json();

                if (res.ok) {
                    showToast("Substitution request sent successfully!", "success");

                    // Close Modal
                    const modalEl = document.getElementById('substitutionReasonModal');
                    const modal = bootstrap.Modal.getInstance(modalEl);
                    modal.hide();

                    // Refresh Data
                    loadDashboardData();
                    loadMyDuties();
                } else {
                    showToast(data.message, "error");
                }
            } catch (err) {
                console.error(err);
                showToast("Error submitting request.", "error");
            } finally {
                confirmBtn.innerText = "Submit Request";
                confirmBtn.disabled = false;
                selectedDutyIdForSub = null;
            }
        });
    }
});

async function viewDutyDetails(dutyId) {
    try {
        // Fetch fresh data
        const res = await fetch(`${API_BASE_URL}/faculty/duties`, {
            headers: authHeaders(false)
        });

        if (!res.ok) throw new Error("Failed to load duties");

        const duties = await res.json();
        const duty = duties.find(d => d._id === dutyId);

        if (!duty) {
            alert("Duty not found.");
            return;
        }

        // --- 1. STATUS BADGE LOGIC ---
        const sub = duty.substitutionRequest;
        const subStatus = sub?.status;
        let statusBadge = `<span class="badge bg-primary">Assigned</span>`;
        
        if (subStatus === "pending") {
            statusBadge = `<span class="badge bg-warning text-dark"><i class="fas fa-clock me-1"></i>Sub Pending</span>`;
        } else if (subStatus === "rejected") {
            statusBadge = `<span class="badge bg-danger"><i class="fas fa-times me-1"></i>Sub Rejected</span>`;
        } else if (subStatus === "approved") {
            statusBadge = `<span class="badge bg-secondary"><i class="fas fa-check me-1"></i>Replaced</span>`;
        } else if (duty.status === "accepted") {
            statusBadge = `<span class="badge bg-success"><i class="fas fa-check-circle me-1"></i>Accepted</span>`;
        } else if (duty.status === "completed") {
            statusBadge = `<span class="badge bg-secondary"><i class="fas fa-flag-checkered me-1"></i>Completed</span>`;
        }

        // --- 2. TIMELINE / HISTORY ---
        let timelineHTML = "";
        
        // Show Accepted Time if applicable
        if (duty.status === 'accepted' || duty.status === 'completed') {
            const acceptedTime = new Date(duty.updatedAt).toLocaleString();
            timelineHTML += `<li class="text-success"><strong>Accepted On:</strong> ${acceptedTime}</li>`;
        }

        // Show Substitution History
        if (sub) {
            timelineHTML += `
                <li class="mt-2"><strong>Sub Requested:</strong> ${new Date(sub.requestedAt).toLocaleString()}</li>
                <li class="text-muted"><em>Reason: ${sub.reason}</em></li>
                ${sub.approvedAt ? `<li class="text-success"><strong>Approved:</strong> ${new Date(sub.approvedAt).toLocaleString()}</li>` : ""}
                ${sub.rejectedAt ? `<li class="text-danger"><strong>Rejected:</strong> ${new Date(sub.rejectedAt).toLocaleString()}</li>` : ""}
            `;
        }

        if (!timelineHTML) timelineHTML = "<li class='text-muted'>No activity history.</li>";

        // --- 3. CANCEL BUTTON (Only if Pending) ---
        let cancelButton = "";
        if (subStatus === "pending") {
            cancelButton = `
                <hr>
                <button class="btn btn-danger w-100" onclick="cancelSubstitution('${dutyId}')">
                    <i class="fas fa-ban me-1"></i>Cancel Substitution Request
                </button>
            `;
        }

        // --- 4. BUILD MODAL HTML ---
        const html = `
            <!-- Header Info -->
            <div class="mb-3">
                <h5 class="text-primary mb-1">${duty.exam?.examName || 'Exam'}</h5>
                <div class="text-muted small">${duty.exam?.subject || 'Subject'}</div>
                <div class="mt-2">${statusBadge}</div>
            </div>

            <!-- Location & Time Details -->
            <div class="card bg-light border-0 mb-3">
                <div class="card-body">
                    <div class="row g-2">
                        <div class="col-6">
                            <small class="text-muted d-block">Date</small>
                            <strong>${new Date(duty.date).toLocaleDateString()}</strong>
                        </div>
                        <div class="col-6">
                            <small class="text-muted d-block">Time</small>
                            <strong>${duty.startTime} - ${duty.endTime}</strong>
                        </div>
                        <div class="col-12"><hr class="my-2"></div>
                        <div class="col-4">
                            <small class="text-muted d-block">Block</small>
                            <strong>${duty.exam?.block || 'N/A'}</strong>
                        </div>
                        <div class="col-4">
                            <small class="text-muted d-block">Floor</small>
                            <strong>${duty.exam?.floor || 'N/A'}</strong>
                        </div>
                        <div class="col-4">
                            <small class="text-muted d-block">Room</small>
                            <span class="badge bg-white text-primary border">${duty.room}</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- History Section -->
            <h6><i class="fas fa-history me-1"></i> Activity Log</h6>
            <ul class="list-unstyled small ps-2 border-start border-3 border-light">
                ${timelineHTML}
            </ul>

            ${cancelButton}
        `;

        document.getElementById("dutyDetailsBody").innerHTML = html;

        const modal = new bootstrap.Modal(document.getElementById("dutyDetailsModal"));
        modal.show();

    } catch (err) {
        console.error(err);
        showToast("Error loading duty details.", "error");
    }
}


// Get status badge class
function getStatusBadgeClass(duty) {

    const subStatus = duty.substitutionRequest?.status;
    const mainStatus = duty.status; // assigned | substitution_requested

    // 🔥 Highest priority badges first
    if (subStatus === 'pending') return 'bg-warning';       // Yellow
    if (subStatus === 'rejected') return 'bg-danger';       // Red
    if (subStatus === 'approved') return 'bg-success';      // Green

    // 🔵 Default states
    if (mainStatus === 'assigned') return 'bg-primary';
    if (mainStatus === 'substitution_requested') return 'bg-warning';

    return 'bg-secondary';
}


// Show error message
function showError(message) {
    // Remove existing error alerts
    document.querySelectorAll('.alert.alert-danger').forEach(alert => alert.remove());

    const errorDiv = document.createElement('div');
    errorDiv.className = 'alert alert-danger alert-dismissible fade show';
    errorDiv.innerHTML = `
        <i class="fas fa-exclamation-triangle me-2"></i>
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;

    const mainContent = document.querySelector('.main-content');
    if (mainContent) {
        mainContent.prepend(errorDiv);

        // Auto remove after 5 seconds
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.remove();
            }
        }, 5000);
    }
}

// Handle unauthorized access
function handleUnauthorized() {
    alert('Your session has expired. Please login again.');
    handleLogout();
}

// Handle logout
function handleLogout() {
    localStorage.removeItem('userToken');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userData');
    window.location.href = 'index.html';
}

// Enhanced error handling for fetch requests
async function handleFetchResponse(response) {
    if (!response.ok) {
        if (response.status === 401) {
            handleUnauthorized();
            throw new Error('Unauthorized');
        }
        const errorData = await response.json().catch(() => ({ message: 'Unknown error occurred' }));
        throw new Error(errorData.message || `HTTP error! status: ${response.status}`);
    }
    return response.json();
}

// Utility function for making API calls with error handling
async function apiCall(url, options = {}) {
    try {
        const response = await fetch(url, {
            headers: {
                'Authorization': `Bearer ${currentToken}`,
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        return await handleFetchResponse(response);
    } catch (error) {
        console.error('API call failed:', error);
        showError(error.message || 'An error occurred while processing your request');
        throw error;
    }
}

// Enhanced load functions with better error handling
async function enhancedLoadData(endpoint, errorMessage) {
    try {
        return await apiCall(`${API_BASE_URL}${endpoint}`);
    } catch (error) {
        console.error(`Error loading ${endpoint}:`, error);
        showError(errorMessage);
        return null;
    }
}

// Enhanced dashboard data loading
async function enhancedLoadDashboardData() {
    const data = await enhancedLoadData('/faculty/dashboard', 'Failed to load dashboard data');
    if (data) {
        // Update stats cards
        document.getElementById('total-duties').textContent = data.totalDuties || 0;
        document.getElementById('completed-duties').textContent = data.completedDuties || 0;
        document.getElementById('upcoming-duties').textContent = data.upcomingDuties?.length || 0;
        document.getElementById('pending-requests').textContent = data.pendingRequests || 0;

        // Load upcoming duties
        loadUpcomingDuties(data.upcomingDuties || []);

        // Load notifications
        loadNotifications();
    }
}

// Enhanced duties loading
async function enhancedLoadMyDuties() {
    const duties = await enhancedLoadData('/faculty/duties', 'Failed to load duties');
    if (duties) {
        displayMyDuties(duties);
    }
}

// Enhanced availability loading
async function enhancedLoadAvailability() {
    const availability = await enhancedLoadData('/faculty/availability', 'Failed to load availability data');
    if (availability) {
        displayAvailabilityForm(availability);
    }
}

// Enhanced profile loading
async function enhancedLoadProfile() {
    const profile = await enhancedLoadData('/faculty/profile', 'Failed to load profile data');
    if (profile) {
        displayProfile(profile);
    }
}

// Enhanced duty actions with better error handling
/*
async function enhancedDutyAction(dutyId, action, endpoint, successMessage) {
    if (!checkAuthentication()) return;

    if (!confirm(`Are you sure you want to ${action} this duty?`)) {
        return;
    }

    try {
        await apiCall(`${API_BASE_URL}${endpoint}`, {
            method: 'PUT',
            body: JSON.stringify({ dutyId, status: action })
        });
        alert(successMessage);
        loadCurrentPageData(); // Reload current page data
    } catch (error) {
        // Error is already handled in apiCall
    }
}
  

// Update the original functions to use enhanced versions
async function updateLoadFunctions() {
    // Replace original functions with enhanced versions
    const originalLoadDashboardData = loadDashboardData;
    loadDashboardData = enhancedLoadDashboardData;

    const originalLoadMyDuties = loadMyDuties;
    loadMyDuties = enhancedLoadMyDuties;

    const originalLoadAvailability = loadAvailability;
    loadAvailability = enhancedLoadAvailability;

    const originalLoadProfile = loadProfile;
    loadProfile = enhancedLoadProfile;

    const originalAcceptDuty = acceptDuty;
    acceptDuty = (dutyId) => enhancedDutyAction(dutyId, 'accepted', '/faculty/duty-status', 'Duty accepted successfully!');

    const originalCompleteDuty = completeDuty;
    completeDuty = (dutyId) => enhancedDutyAction(dutyId, 'completed', '/faculty/duty-status', 'Duty marked as completed!');

    const originalRequestSubstitution = requestSubstitution;
    // requestSubstitution = enhancedRequestSubstitution;
}

*/

// Add these corrected functions to your existing code

// Real-time notifications system
function initializeRealTimeFeatures() {
    // Simulate real-time updates (in real app, use WebSockets)
    setInterval(() => {
        const activePage = document.querySelector('.page.active-page');
        if (activePage && activePage.id === 'dashboard-page') {
            loadNotifications();
        }
    }, 30000); // Update every 30 seconds

    // Online status indicator
    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();
}

function updateOnlineStatus() {
    const statusElement = document.getElementById('online-status') || createOnlineStatusIndicator();
    statusElement.className = `badge ${navigator.onLine ? 'bg-success' : 'bg-danger'}`;
    statusElement.innerHTML = navigator.onLine ?
        '<i class="fas fa-wifi me-1"></i>Online' :
        '<i class="fas fa-wifi-slash me-1"></i>Offline';
}

function createOnlineStatusIndicator() {
    const statusElement = document.createElement('div');
    statusElement.id = 'online-status';
    statusElement.className = 'badge bg-success';
    const navbarNav = document.querySelector('.navbar-nav');
    if (navbarNav) {
        navbarNav.prepend(statusElement);
    }
    return statusElement;
}

// Loading states and animations
function showLoadingState(container, message = 'Loading...') {
    if (!container) return;

    container.innerHTML = `
        <div class="text-center py-5">
            <div class="spinner-border text-primary mb-3" role="status">
                <span class="visually-hidden">Loading...</span>
            </div>
            <p class="text-muted">${message}</p>
        </div>
    `;
}

function showButtonLoading(button, text = 'Loading...') {
    if (!button) return;

    button.setAttribute('data-original-text', button.innerHTML);
    button.disabled = true;
    button.innerHTML = `
        <span class="spinner-border spinner-border-sm me-2" role="status"></span>
        ${text}
    `;
}

function hideButtonLoading(button) {
    if (!button) return;

    const originalText = button.getAttribute('data-original-text');
    button.disabled = false;
    button.innerHTML = originalText || 'Submit';
}

/* =============================================================
   HELPER: TOAST NOTIFICATION SYSTEM
   ============================================================= */

function showToast(message, type = 'info') {
  // 1. Create toast container if it doesn't exist
  let toastContainer = document.getElementById('toast-container');
  if (!toastContainer) {
    toastContainer = document.createElement('div');
    toastContainer.id = 'toast-container';
    // Bootstrap classes for positioning + high z-index to sit over modals
    toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
    toastContainer.style.zIndex = '10000'; 
    document.body.appendChild(toastContainer);
  }

  // 2. Determine Bootstrap Class and Icon
  // Using 'text-bg-X' classes automatically handles text color contrast
  let bgClass;
  switch (type) {
    case 'success': bgClass = 'text-bg-success'; break; // Green
    case 'error':   bgClass = 'text-bg-danger';  break; // Red
    case 'warning': bgClass = 'text-bg-warning'; break; // Yellow/Orange
    default:        bgClass = 'text-bg-primary'; break; // Blue (Info)
  }

  const icon = getToastIcon(type);
  const toastId = 'toast-' + Date.now();

  // 3. Toast HTML Structure
  const toastHtml = `
        <div id="${toastId}" class="toast align-items-center ${bgClass} border-0 mb-2 shadow-lg" role="alert" aria-live="assertive" aria-atomic="true">
            <div class="d-flex">
                <div class="toast-body fs-6">
                    <i class="fas ${icon} me-2"></i>
                    ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        </div>
    `;

  // 4. Append to Container
  toastContainer.insertAdjacentHTML('beforeend', toastHtml);

  // 5. Initialize Bootstrap Toast
  const toastElement = document.getElementById(toastId);
  if (toastElement && typeof bootstrap !== 'undefined') {
    const toast = new bootstrap.Toast(toastElement, { delay: 4000 }); // 4 seconds
    toast.show();

    // Remove from DOM after it hides
    toastElement.addEventListener('hidden.bs.toast', () => {
      toastElement.remove();
    });
  }
}

function getToastIcon(type) {
  switch (type) {
    case 'success': return 'fa-check-circle';
    case 'error':   return 'fa-exclamation-circle';
    case 'warning': return 'fa-exclamation-triangle';
    default:        return 'fa-info-circle';
  }
}
// Search and filter functionality
function initializeSearchFilters() {
    // Add search to duties page
    const dutiesPage = document.getElementById('my-duties-page');
    if (dutiesPage && !document.getElementById('duties-search')) {
        const firstCard = dutiesPage.querySelector('.card');
        if (firstCard) {
            const searchHtml = `
                <div class="card mb-4">
                    <div class="card-body">
                        <div class="row g-3">
                            <div class="col-md-6">
                                <input type="text" id="duties-search" class="form-control" placeholder="Search duties...">
                            </div>
                            <div class="col-md-3">
                                <select id="status-filter" class="form-select">
                                    <option value="">All Statuses</option>
                                    <option value="assigned">Assigned</option>
                                    <option value="accepted">Accepted</option>
                                    <option value="completed">Completed</option>
                                </select>
                            </div>
                            <div class="col-md-3">
                                <button id="clear-filters" class="btn btn-outline-secondary w-100">
                                    <i class="fas fa-times me-1"></i>Clear
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            firstCard.insertAdjacentHTML('beforebegin', searchHtml);

            // Add event listeners
            const searchInput = document.getElementById('duties-search');
            const statusFilter = document.getElementById('status-filter');
            const clearFilters = document.getElementById('clear-filters');

            if (searchInput) searchInput.addEventListener('input', filterDuties);
            if (statusFilter) statusFilter.addEventListener('change', filterDuties);
            if (clearFilters) clearFilters.addEventListener('click', clearFiltersHandler);
        }
    }
}

function filterDuties() {
    const searchTerm = document.getElementById('duties-search')?.value.toLowerCase() || '';
    const statusFilter = document.getElementById('status-filter')?.value || '';
    const rows = document.querySelectorAll('#my-duties-list tr');

    rows.forEach(row => {
        const text = row.textContent.toLowerCase();
        const statusBadge = row.querySelector('.badge');
        const status = statusBadge ? statusBadge.textContent.toLowerCase().replace(/_/g, ' ') : '';

        const matchesSearch = text.includes(searchTerm);
        const matchesStatus = !statusFilter || status.includes(statusFilter);

        row.style.display = matchesSearch && matchesStatus ? '' : 'none';
    });
}

function clearFiltersHandler() {
    const searchInput = document.getElementById('duties-search');
    const statusFilter = document.getElementById('status-filter');

    if (searchInput) searchInput.value = '';
    if (statusFilter) statusFilter.value = '';
    filterDuties();
}

// Keyboard shortcuts
function initializeKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
        // Ctrl/Cmd + K for search
        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            const searchInput = document.getElementById('duties-search');
            if (searchInput) {
                searchInput.focus();
            }
        }

        // Escape to clear filters
        if (e.key === 'Escape') {
            clearFiltersHandler();
        }
    });
}

// Session management and auto-logout
function initializeSessionManagement() {
    let inactivityTime;

    function resetInactivityTimer() {
        clearTimeout(inactivityTime);
        inactivityTime = setTimeout(() => {
            showToast('Session timeout due to inactivity', 'warning');
            handleLogout();
        }, 30 * 60 * 1000); // 30 minutes
    }

    // Reset timer on user activity
    ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'].forEach(event => {
        document.addEventListener(event, resetInactivityTimer, false);
    });

    resetInactivityTimer();
}

// Enhanced initialization
function enhancedInitFacultyDashboard() {
    console.log('Enhanced faculty dashboard initialization...');

    // Check authentication on page load
    if (!checkAuthentication()) return;

    // Set up all enhanced features
    setupEnhancedEventListeners();
    initializeRealTimeFeatures();
    initializeSearchFilters();
    initializeKeyboardShortcuts();
    initializeSessionManagement();

    // Update UI
    updateUI();

    // Check if any page is active, if not activate dashboard
    const activePage = document.querySelector('.page.active-page');
    if (!activePage) {
        showPage('dashboard-page');

        // Also activate the dashboard menu item
        const dashboardMenuItem = document.querySelector('.menu-item[data-page="dashboard"]');
        if (dashboardMenuItem) {
            dashboardMenuItem.classList.add('active');
        }

        // Load dashboard data
        loadDashboardData();
    } else {
        loadPageData(activePage.id);
    }
}

function setupEnhancedEventListeners() {
    // Original event listeners
    setupEventListeners();

    // Add enhanced listeners
    document.addEventListener('click', (e) => {
        // Add ripple effect to buttons
        if (e.target.closest('.btn')) {
            createRippleEffect(e);
        }
    });
}

function createRippleEffect(event) {
    const button = event.target.closest('.btn');
    if (!button) return;

    const ripple = document.createElement('span');
    const rect = button.getBoundingClientRect();

    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;

    ripple.style.width = ripple.style.height = size + 'px';
    ripple.style.left = x + 'px';
    ripple.style.top = y + 'px';
    ripple.classList.add('ripple');

    button.style.position = 'relative';
    button.style.overflow = 'hidden';

    const existingRipple = button.querySelector('.ripple');
    if (existingRipple) {
        existingRipple.remove();
    }

    button.appendChild(ripple);

    setTimeout(() => {
        ripple.remove();
    }, 600);
}

// Enhanced API calls with retry logic
async function enhancedApiCall(url, options = {}, retries = 3) {
    for (let i = 0; i < retries; i++) {
        try {
            const response = await fetch(url, {
                headers: {
                    'Authorization': `Bearer ${currentToken}`,
                    'Content-Type': 'application/json',
                    ...options.headers
                },
                ...options
            });

            if (response.status === 429) { // Too Many Requests
                const retryAfter = response.headers.get('Retry-After') || Math.pow(2, i);
                await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
                continue;
            }

            return await handleFetchResponse(response);
        } catch (error) {
            if (i === retries - 1) throw error;
            await new Promise(resolve => setTimeout(resolve, Math.pow(2, i) * 1000));
        }
    }
}

// Enhanced error handling with user-friendly messages
function enhancedShowError(error, context = '') {
    console.error(`Error in ${context}:`, error);

    let userMessage = 'An unexpected error occurred';

    if (error.message.includes('NetworkError') || error.message.includes('Failed to fetch')) {
        userMessage = 'Network error: Please check your internet connection';
    } else if (error.message.includes('401')) {
        userMessage = 'Session expired. Please login again.';
        setTimeout(handleLogout, 2000);
    } else if (error.message.includes('500')) {
        userMessage = 'Server error. Please try again later.';
    }

    showToast(userMessage, 'error');
}

// Add CSS for enhanced features
function injectEnhancedStyles() {
    if (document.getElementById('enhanced-styles')) return;

    const styles = `
        .ripple {
            position: absolute;
            border-radius: 50%;
            background-color: rgba(255, 255, 255, 0.7);
            transform: scale(0);
            animation: ripple-animation 0.6s linear;
        }
        
        @keyframes ripple-animation {
            to {
                transform: scale(4);
                opacity: 0;
            }
        }
        
        .skeleton-loading {
            background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
            background-size: 200% 100%;
            animation: loading 1.5s infinite;
        }
        
        @keyframes loading {
            0% { background-position: 200% 0; }
            100% { background-position: -200% 0; }
        }
        
        .card-hover {
            transition: transform 0.2s ease-in-out, box-shadow 0.2s ease-in-out;
        }
        
        .card-hover:hover {
            transform: translateY(-2px);
            box-shadow: 0 4px 8px rgba(0,0,0,0.1);
        }
        
        #online-status {
            margin-right: 10px;
        }
    `;

    const styleSheet = document.createElement('style');
    styleSheet.id = 'enhanced-styles';
    styleSheet.textContent = styles;
    document.head.appendChild(styleSheet);
}



function showBlockedDatesModal() {
    const dates = window.currentUserUnavailableDates || [];
    const today = new Date().toISOString().split('T')[0];

    // Filter future dates
    const futureDates = dates.filter(d => d >= today).sort();

    const listHtml = futureDates.length > 0
        ? `<ul class="list-group">${futureDates.map(d => `<li class="list-group-item">${d}</li>`).join('')}</ul>`
        : `<p class="text-muted">No future dates blocked.</p>`;

    // Simple Bootstrap Modal HTML
    const modalHtml = `
        <div class="modal fade" id="blockedDatesModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">My Blocked Dates</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        ${listHtml}
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                    </div>
                </div>
            </div>
        </div>`;

    // Remove old if exists
    const old = document.getElementById('blockedDatesModal');
    if (old) old.remove();

    document.body.insertAdjacentHTML('beforeend', modalHtml);
    new bootstrap.Modal(document.getElementById('blockedDatesModal')).show();
}
/* =============================================================
   AVAILABILITY DATE MANAGEMENT HELPERS
   ============================================================= */

// 1. Add Date to List
function addBlockedDate() {
    const dateInput = document.getElementById('date-picker');
    const dateVal = dateInput.value;

    if (!dateVal) {
        showToast("Please select a date first.", "warning");
        return;
    }

    // Check Duplicate
    if (tempUnavailableDates.includes(dateVal)) {
        showToast(`Date ${dateVal} is already in your blocked list.`, "warning");
        return;
    }

    // Check Past Date (Optional but good UX)
    const selected = new Date(dateVal);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (selected < today) {
        showToast("You cannot block past dates.", "warning");
        return;
    }

    // Add and Sort
    tempUnavailableDates.push(dateVal);
    tempUnavailableDates.sort();

    // Update UI
    renderBlockedDatesList();
    dateInput.value = ''; // Reset picker
}

// 2. Remove Date from List
function removeBlockedDate(dateStr) {
    // Filter out the clicked date
    tempUnavailableDates = tempUnavailableDates.filter(d => d !== dateStr);
    renderBlockedDatesList();
}

// 3. Render the List visually
function renderBlockedDatesList() {
    const container = document.getElementById('blocked-dates-container');

    if (tempUnavailableDates.length === 0) {
        container.innerHTML = '<span class="text-muted fst-italic">No specific dates blocked.</span>';
        return;
    }

    // Generate HTML for badges with Trash icon
    container.innerHTML = tempUnavailableDates.map(date => `
        <span class="badge bg-danger d-flex align-items-center p-2" style="font-size: 0.9rem;">
            <i class="fas fa-calendar-day me-2"></i> ${date}
            <i class="fas fa-trash-alt ms-2 text-white" 
               style="cursor: pointer; opacity: 0.8;" 
               onmouseover="this.style.opacity=1" 
               onmouseout="this.style.opacity=0.8"
               onclick="removeBlockedDate('${date}')"
               title="Remove this date">
            </i>
        </span>
    `).join('');
}

// HELPER: Calculate Days Remaining
// HELPER: Date Countdown
function getCountdown(dateStr) {
    const today = new Date();
    today.setHours(0,0,0,0); // Normalize to midnight
    
    const dutyDate = new Date(dateStr);
    dutyDate.setHours(0,0,0,0);
    
    const diffTime = dutyDate - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return "Started / Past";
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Tomorrow";
    return `In ${diffDays} days`;
}

// HELPER: Central Logic for Status Badges & Buttons
// HELPER: Generates Status Badges & Buttons Logic
function getDutyStatusAndActions(duty) {
    const sub = duty.substitutionRequest;
    const subStatus = sub?.status; // pending, approved, rejected
    const status = duty.status;    // assigned, accepted, completed

    let statusBadge = '';
    let actionButtons = '';
    let rowClass = '';

    // --- PRIORITY 1: COMPLETED ---
    if (status === 'completed') {
        statusBadge = `<span class="badge bg-secondary">Completed</span>`;
        // No actions
    }
    // --- PRIORITY 2: PENDING SUBSTITUTION (Freezes actions) ---
    else if (subStatus === 'pending') {
        statusBadge = `<span class="badge bg-warning text-dark">Sub Pending</span>`;
        actionButtons = `
            <button class="btn btn-outline-danger btn-sm" onclick="cancelSubstitution('${duty._id}')">Cancel</button>
        `;
    }
    // --- PRIORITY 3: REPLACED (Sub Approved) ---
    else if (subStatus === 'approved') {
        statusBadge = `<span class="badge bg-secondary">Replaced</span>`;
    }
    // --- PRIORITY 4: ACCEPTED (Shows Countdown) ---
    // ✅ FIX: This check comes BEFORE 'rejected' check. 
    // Even if a sub was rejected previously, if I accept now, it is Accepted.
    else if (status === 'accepted') {
        const countdown = getCountdown(duty.date);
        statusBadge = `
            <div class="d-flex flex-column">
                <span class="badge bg-success mb-1">Upcoming</span>
                <small class="text-success fw-bold" style="font-size: 0.75rem;">${countdown}</small>
            </div>
        `;
        actionButtons = `
            <button class="btn btn-dark btn-sm" onclick="completeDuty('${duty._id}')">Done</button>
            <button class="btn btn-warning btn-sm" onclick="requestSubstitution('${duty._id}')">Sub</button>
        `;
    }
    // --- PRIORITY 5: SUBSTITUTION REJECTED (Must Accept) ---
    else if (subStatus === 'rejected') {
        statusBadge = `
            <div class="d-flex flex-column">
                <span class="badge bg-danger mb-1">Sub Rejected</span>
                <small class="text-danger" style="font-size: 0.7rem;">Admin declined</small>
            </div>
        `;
        actionButtons = `
            <button class="btn btn-success btn-sm" onclick="acceptDuty('${duty._id}')">Accept</button>
            <!-- Usually can't request sub again immediately, or you can leave it allowed -->
        `;
    }
    // --- PRIORITY 6: ASSIGNED (Default) ---
    else {
        statusBadge = `<span class="badge bg-primary">Assigned</span>`;
        actionButtons = `
            <button class="btn btn-success btn-sm" onclick="acceptDuty('${duty._id}')">Accept</button>
            <button class="btn btn-warning btn-sm" onclick="requestSubstitution('${duty._id}')">Sub</button>
        `;
    }

    return { statusBadge, actionButtons, rowClass };
}

/* =============================================================
   HELPER: CUSTOM CONFIRMATION TOAST (Promise Based)
   ============================================================= */
function showConfirmToast(message, title = "Confirmation Required") {
    return new Promise((resolve) => {
        // 1. Create Elements
        const overlay = document.createElement('div');
        overlay.className = 'custom-confirm-overlay';
        
        const box = document.createElement('div');
        box.className = 'custom-confirm-box';
        
        box.innerHTML = `
            <div class="custom-confirm-title">
                <i class="fas fa-question-circle"></i> ${title}
            </div>
            <div class="custom-confirm-text">${message}</div>
            <div class="custom-confirm-actions">
                <button class="btn btn-sm btn-secondary" id="btn-cancel">Cancel</button>
                <button class="btn btn-sm btn-primary" id="btn-confirm">OK</button>
            </div>
        `;

        overlay.appendChild(box);
        document.body.appendChild(overlay);

        // Animation Entry
        requestAnimationFrame(() => {
            overlay.classList.add('confirm-open');
        });

        // 2. Handle Clicks
        const btnConfirm = box.querySelector('#btn-confirm');
        const btnCancel = box.querySelector('#btn-cancel');

        function cleanup() {
            overlay.classList.remove('confirm-open');
            setTimeout(() => overlay.remove(), 200); 
        }

        btnConfirm.addEventListener('click', () => {
            cleanup();
            resolve(true); 
        });

        btnCancel.addEventListener('click', () => {
            cleanup();
            resolve(false); 
        });

        // Close on background click (Optional)
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                cleanup();
                resolve(false);
            }
        });
    });
}
// ✅ NEW: Handle the API call when "Yes" is clicked in the modal
async function handleConfirmAccept() {
    if (!selectedDutyIdForAccept) return;

    // UI Loading
    const btn = document.getElementById('confirm-accept-btn');
    const originalText = btn.innerText;
    btn.disabled = true;
    btn.innerHTML = '<div class="spinner-border spinner-border-sm text-light"></div> Processing...';

    try {
        const res = await fetch(`${API_BASE_URL}/faculty/duty-status`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ dutyId: selectedDutyIdForAccept, status: 'accepted' })
        });

        if (res.ok) {
            showToast('Duty Accepted Successfully!', 'success');
            
            // Close Modal
            const modalEl = document.getElementById('acceptDutyModal');
            const modal = bootstrap.Modal.getInstance(modalEl);
            if (modal) modal.hide();

            // Refresh UI
            await loadDashboardData(); 
            await loadMyDuties();
        } else {
            const data = await res.json();
            showToast('Error: ' + (data.message || 'Failed'), 'error');
        }
    } catch (err) {
        console.error(err);
        showToast('Connection error', 'error');
    } finally {
        btn.disabled = false;
        btn.innerText = originalText;
        selectedDutyIdForAccept = null;
    }
}



// Initialize enhanced functions
// updateLoadFunctions();

// Make functions globally available for HTML onclick attributes
window.acceptDuty = acceptDuty;
window.completeDuty = completeDuty;
window.requestSubstitution = requestSubstitution;
window.viewDutyDetails = viewDutyDetails;

// Initialize enhanced dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', function () {
    injectEnhancedStyles();
    enhancedInitFacultyDashboard();
});
window.addBlockedDate = addBlockedDate;
window.removeBlockedDate = removeBlockedDate;