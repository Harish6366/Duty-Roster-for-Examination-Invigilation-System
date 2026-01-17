const API_BASE_URL = 'http://localhost:50002/api';

let currentToken = localStorage.getItem('userToken');
let currentUser = JSON.parse(localStorage.getItem('userData') || '{}');
let currentEditFacultyId = null;
let currentEditExamId = null;
let currentEditDutyId = null;
// Cache buildings for block/floor/room dropdowns
let BUILDING_CACHE = [];




// Helper to get latest token
function getToken() {
  return localStorage.getItem('userToken');
}

function authHeaders(isJson = true) {
  const h = { 'Authorization': `Bearer ${getToken()}` };
  if (isJson) h['Content-Type'] = 'application/json';
  return h;
}

// Authentication check
function checkAuthentication() {
  if (!currentToken || !currentUser || currentUser.role !== 'admin') {
    window.location.href = 'index.html';
    return false;
  }
  return true;
}

function setupEventListeners() {
  console.log('Setting up event listeners...');

  // Navigation
  document.querySelectorAll('.menu-item').forEach(item => {
    item.addEventListener('click', function () {
      if (!checkAuthentication()) return;
      const pageId = this.getAttribute('data-page') + '-page';
      
      document.querySelectorAll('.menu-item').forEach(i => i.classList.remove('active'));
      this.classList.add('active');
      showPage(pageId);
    });
  });

  // --- FACULTY FORM HANDLING (UPDATED) ---
  // We listen for the FORM submit, not the button click.
  // This triggers HTML5 validation before the JS runs.
  const addFacultyForm = document.getElementById('add-faculty-form');
  if (addFacultyForm) {
      addFacultyForm.addEventListener('submit', handleSaveFaculty);
  }

  // Exam Button (Keep as is or convert to form submit similarly if needed)
  const saveExamBtn = document.getElementById('save-exam-btn');
  if (saveExamBtn) saveExamBtn.addEventListener('click', handleSaveExam);

  // Duty Assignment Forms
  const assignForm = document.getElementById('assign-duty-form');
  if (assignForm) assignForm.addEventListener('submit', assignDuty);

  const autoAssignBtn = document.getElementById('auto-assign-btn');
  if (autoAssignBtn) autoAssignBtn.addEventListener('click', autoAssignDuties);

  // Logout
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', handleLogout);

  // Modal Resets
  const facultyModal = document.getElementById('addFacultyModal');
  if (facultyModal) facultyModal.addEventListener('hidden.bs.modal', resetFacultyForm);
  
  const examModal = document.getElementById('addExamModal');
  if (examModal) {
    examModal.addEventListener('hidden.bs.modal', resetExamForm);
    examModal.addEventListener('show.bs.modal', async () => {
      await loadBuildingsForExamForm();
      if (!currentEditExamId) resetBlockFloorRoomFields();
    });
  }
}

// Enhanced showPage function with better debugging
function showPage(pageId) {
  console.log('Showing page:', pageId);

  // Hide all pages
  document.querySelectorAll('.page').forEach(p => {
    p.classList.remove('active-page');
    p.style.display = 'none';
  });

  // Show the target page
  const target = document.getElementById(pageId);
  if (target) {
    target.style.display = 'block';
    // Use setTimeout to ensure display:block is applied before adding active-page class
    setTimeout(() => {
      target.classList.add('active-page');
      // Load data for the page
      loadPageData(pageId);
    }, 10);
  } else {
    console.error('Page not found:', pageId);
    // Fallback to dashboard
    const dashboard = document.getElementById('dashboard-page');
    if (dashboard) {
      dashboard.style.display = 'block';
      dashboard.classList.add('active-page');
      loadPageData('dashboard-page');
    }
  }
}

// Enhanced initialization to ensure dashboard is shown by default
function initAdminDashboard() {
  console.log('Initializing admin dashboard...');
  currentToken = getToken();
  currentUser = JSON.parse(localStorage.getItem('userData') || '{}');

  if (!checkAuthentication()) return;

  setupEventListeners();
  updateUI();

  // Force show dashboard on initial load
  const activePage = document.querySelector('.page.active-page');
  if (!activePage) {
    console.log('No active page found, showing dashboard...');
    showPage('dashboard-page');

    // Also activate the dashboard menu item
    const dashboardMenuItem = document.querySelector('.menu-item[data-page="dashboard"]');
    if (dashboardMenuItem) {
      dashboardMenuItem.classList.add('active');
    }
  } else {
    console.log('Active page found:', activePage.id);
    loadPageData(activePage.id);
  }
}

// Make sure all pages are hidden by default in CSS or add this style
function ensurePageStyles() {
  const style = document.createElement('style');
  style.textContent = `
    .page { 
      display: none; 
    }
    .page.active-page { 
      display: block; 
    }
  `;
  document.head.appendChild(style);
}

// Call this at the beginning
ensurePageStyles();

// UI updates
function updateUI() {
  const userInfo = document.getElementById('user-info');
  if (userInfo && currentUser) userInfo.textContent = `${currentUser.name} (Admin)`;

  const dateEl = document.getElementById('current-date');
  if (dateEl) {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    dateEl.textContent = new Date().toLocaleDateString('en-US', options);
  }
}

function loadPageData(pageId) {
  console.log('Loading data for page:', pageId);

  switch (pageId) {
    case 'dashboard-page':
      loadDashboardData();
      break;
    case 'faculty-management-page':
      setTimeout(() => {
        displayFacultyManagement();
      }, 100);
      break;
    case 'exam-management-page':
      setTimeout(() => {
        displayExamManagement();
      }, 100);
      break;
    case 'duty-assignment-page':
      setTimeout(() => {
        displayDutyAssignment();
      }, 100);
      break;
    case 'reports-page':
      setTimeout(() => {
        // Use the reports system function
        if (typeof window.displayReports === 'function') {
          window.displayReports();
        } else {
          console.error('Reports system not loaded');
          // Fallback: show basic reports page
          showBasicReportsFallback();
        }
      }, 100);
      break;
    default:
      loadDashboardData();
  }
}

// Fallback function if reports system fails to load
function showBasicReportsFallback() {
  const container = document.getElementById('reports-page');
  if (container) {
    container.innerHTML = `
      <div class="page-header">
        <h1 class="page-title"><i class="fas fa-chart-bar"></i> Reports & Analytics</h1>
      </div>
      <div class="alert alert-warning">
        <i class="fas fa-exclamation-triangle me-2"></i>
        Reports system is currently unavailable. Please refresh the page.
      </div>
    `;
  }
}

/* ==================== DASHBOARD FUNCTIONS ==================== */
async function loadDashboardData() {
  loadBuildingStats();
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/dashboard-stats`, { headers: authHeaders(false) });
    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error('Failed to fetch dashboard');
    const data = await res.json();
    document.getElementById('total-faculty').textContent = data.totalFaculty || 0;
    document.getElementById('total-exams').textContent = data.totalExams || 0;
    document.getElementById('total-assignments').textContent = data.totalAssignments || 0;
    document.getElementById('available-faculty').textContent = data.availableFaculty || 0;
  } catch (err) {
    console.error(err);
    showError('Failed to load dashboard data');
  }

  loadRecentAssignments();
  loadUpcomingExams();
}

async function loadBuildingStats() {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/buildings`, {
      headers: authHeaders(false)
    });

    if (!res.ok) return;

    const buildings = await res.json();

    let totalFloors = 0;
    let totalRooms = 0;

    buildings.forEach(b => {
      b.floors.forEach(f => {
        totalFloors += 1;
        totalRooms += f.rooms.length;
      });
    });

    if (document.getElementById('total-buildings'))
      document.getElementById('total-buildings').textContent = buildings.length;

    if (document.getElementById('total-rooms'))
      document.getElementById('total-rooms').textContent = totalRooms;

  } catch (err) {
    console.error("Building stats error:", err);
  }
}


async function loadRecentAssignments() {
  const container = document.getElementById("recent-assignments");
  if (!container) return;

  try {
    container.innerHTML = `<p class="text-center text-muted">Loading assignments...</p>`;

    const token = localStorage.getItem("userToken");

    const res = await fetch(`${API_BASE_URL}/admin/duty-assignments`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (!res.ok) throw new Error("Failed to load assignments");

    const assignments = await res.json();

    if (assignments.length === 0) {
      container.innerHTML = `
                <p class="text-center text-muted">No assignments found</p>
            `;
      return;
    }

    // Take last 5, reverse them to show newest first
    container.innerHTML = assignments.slice(-5).reverse().map(a => {
      const exam = a.exam || {};
      const faculty = a.faculty || {};

      const date = a.date
        ? new Date(a.date).toLocaleDateString()
        : "N/A";

      const room = a.room || "N/A";

      // ✅ FIX: Handle floor '0' correctly (Ground Floor)
      // If we use || "N/A", 0 becomes "N/A". This checks if it's actually undefined/null.
      const block = exam.block !== undefined && exam.block !== null ? exam.block : "N/A";
      const floor = exam.floor !== undefined && exam.floor !== null ? exam.floor : "N/A";

      return `
        <div class="card shadow-sm p-3 mb-3" style="border-radius: 12px; border-left: 4px solid #4361ee;">

            <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="fw-bold m-0 text-truncate" style="max-width: 70%;" title="${exam.examName}">
                    ${exam.examName || "Exam"}  
                </h6>
                <span class="badge bg-info">${room}</span>
            </div>

            <div class="small text-muted mb-2">
                <span class="text-primary fw-semibold">${exam.subject || "Subject"}</span>
                <span class="mx-1">|</span>
                <span>${exam.department || "Dept"}</span>
            </div>

            <div class="d-flex justify-content-between small mb-2 text-secondary">
                <span><i class="far fa-calendar-alt me-1"></i> ${date}</span>
                <span><i class="far fa-clock me-1"></i> ${exam.startTime || "--"} – ${exam.endTime || "--"}</span>
            </div>

            <!-- Faculty & Location Row -->
            <div class="d-flex justify-content-between align-items-center bg-light p-2 rounded">
                <div class="fw-semibold text-dark text-truncate" style="max-width: 60%;">
                    <i class="fas fa-user-tie me-1 text-secondary"></i> ${faculty.name || "Unassigned"}
                </div>
                
                <div class="text-end text-muted" style="font-size: 0.8rem; line-height: 1.2;">
                    <div>Block: <strong>${block}</strong></div>
                    <div>Floor: <strong>${floor}</strong></div>
                </div>
            </div>

        </div>
      `;
    }).join("");

  } catch (err) {
    console.error(err);
    container.innerHTML = `<p class="text-center text-danger">Failed to load assignments</p>`;
  }
}

// Load Upcoming Exams (Updated with Block/Floor)
async function loadUpcomingExams() {
  const container = document.getElementById("upcoming-exams");
  if (!container) return;

  try {
    container.innerHTML = `<p class="text-center text-muted">Loading exams...</p>`;

    const res = await fetch(`${API_BASE_URL}/admin/exams`, {
      headers: authHeaders(false) // Use your auth helper
    });

    if (!res.ok) throw new Error("Failed to fetch exams");

    const exams = await res.json();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const upcoming = exams.filter(e => {
      const d = new Date(e.date);
      d.setHours(0, 0, 0, 0);
      return d >= today;
    });

    if (upcoming.length === 0) {
      container.innerHTML = `<p class="text-center text-muted">No upcoming exams</p>`;
      return;
    }

    // Sort by Date
    upcoming.sort((a, b) => new Date(a.date) - new Date(b.date));

    container.innerHTML = upcoming.map(e => {
      const examDate = new Date(e.date);
      examDate.setHours(0, 0, 0, 0);

      const diffDays = Math.ceil((examDate - today) / (1000 * 60 * 60 * 24));

      let statusBadge = `<span class="badge bg-primary">Upcoming</span>`;
      if (diffDays === 0) statusBadge = `<span class="badge bg-success">Today</span>`;
      else if (diffDays === 1) statusBadge = `<span class="badge bg-warning text-dark">Tomorrow</span>`;

      let countdownText = "";
      if (diffDays > 1) countdownText = `<small class="text-muted">In ${diffDays} days</small>`;
      else if (diffDays === 1) countdownText = `<small class="text-muted">Tomorrow</small>`;
      else if (diffDays === 0) countdownText = `<small class="text-success fw-bold">Happening Today</small>`;

      // Format Rooms
      const rooms = (e.rooms || [])
        .map(r => `<span class="badge bg-info me-1">${r.roomNumber || r}</span>`)
        .join("");

      return `
        <div class="card shadow-sm p-3 mb-3" style="border-radius: 12px; border-left: 4px solid #3a0ca3;">
            
            <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="fw-bold m-0 text-truncate">
                    ${e.examName}  
                </h6>
                ${statusBadge}
            </div>

            <div class="mb-2 text-muted small">
                 <span class="text-primary fw-semibold">${e.subject}</span>
                 <span class="mx-1">|</span>
                 <span>${e.department || "Dept"}</span>
            </div>

            <!-- ✅ NEW: Block & Floor Display -->
            <div class="mb-2 small">
                <i class="fas fa-map-marker-alt me-1 text-danger"></i>
                Block: <strong>${e.block || "N/A"}</strong> | Floor: <strong>${e.floor || "N/A"}</strong>
            </div>

            <div class="d-flex justify-content-between align-items-center bg-light p-2 rounded mb-2">
                <div class="small">
                    <i class="far fa-calendar-alt me-1"></i> ${examDate.toLocaleDateString()}
                </div>
                <div class="small fw-bold">
                    <i class="far fa-clock me-1"></i> ${e.startTime} – ${e.endTime}
                </div>
            </div>

            <div>
                <i class="fas fa-door-open me-1 text-secondary"></i>
                ${rooms || `<span class="text-muted small">No rooms assigned</span>`}
            </div>
            
            <div class="text-end mt-1">
                ${countdownText}
            </div>
        </div>
      `;
    }).join("");

  } catch (err) {
    console.error(err);
    container.innerHTML = `<p class="text-center text-danger">Failed to load exams</p>`;
  }
}



/* ==================== ENHANCED FACULTY MANAGEMENT ==================== */
function displayFacultyManagement() {
  const container = document.getElementById('faculty-management-page');
  if (!container) {
    console.error('Faculty management page container not found!');
    return;
  }

  console.log('Displaying faculty management page...');

  // Clear and create content
  container.innerHTML = `
    <div id="faculty-management-content">
      <div class="page-header">
        <h1 class="page-title"><i class="fas fa-chalkboard-teacher"></i> Faculty Management</h1>
        
        <!-- ✅ MODIFIED SECTION START: Wrapper div for buttons -->
        <div>
            <button class="btn btn-info text-white me-2" onclick="showAvailabilityModal()">
                <i class="fas fa-calendar-alt me-2"></i>Check Availability
            </button>
            
            <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#addFacultyModal">
              <i class="fas fa-plus me-2"></i>Add Faculty
            </button>
        </div>
        <!-- ✅ MODIFIED SECTION END -->

      </div>

      <!-- Faculty Statistics Cards -->
      <div class="row mb-4">
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon">
                <i class="fas fa-users"></i>
              </div>
              <div class="stats-number" id="total-faculty-count">0</div>
              <div class="stats-label">Total Faculty</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon">
                <i class="fas fa-user-check"></i>
              </div>
              <div class="stats-number" id="available-faculty-count">0</div>
              <div class="stats-label">Available</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon">
                <i class="fas fa-user-times"></i>
              </div>
              <div class="stats-number" id="unavailable-faculty-count">0</div>
              <div class="stats-label">Unavailable</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon">
                <i class="fas fa-tasks"></i>
              </div>
              <div class="stats-number" id="active-duties-count">0</div>
              <div class="stats-label">Active Duties</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Search and Filters -->
      <div class="card mb-4">
        <div class="card-body">
          <div class="row">
            <div class="col-md-6">
              <div class="input-group">
                <span class="input-group-text"><i class="fas fa-search"></i></span>
                <input type="text" class="form-control" id="faculty-search" placeholder="Search faculty by name, email, or department...">
              </div>
            </div>
            <div class="col-md-3">
              <select class="form-select" id="availability-filter">
                <option value="">All Status</option>
                <option value="available">Available</option>
                <option value="unavailable">Unavailable</option>
              </select>
            </div>
            <div class="col-md-3">
              <select class="form-select" id="department-filter">
                <option value="">All Departments</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <!-- Faculty List Table -->
      <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="mb-0"><i class="fas fa-list me-2"></i>Faculty List</h5>
          <div>
            <button class="btn btn-sm btn-outline-secondary me-2" onclick="exportFacultyData()">
              <i class="fas fa-download me-1"></i>Export
            </button>
            <button class="btn btn-sm btn-outline-primary" onclick="loadFacultyList()">
              <i class="fas fa-sync-alt me-1"></i>Refresh
            </button>
          </div>
        </div>
        <div class="card-body">
          <div class="table-responsive">
            <table class="table table-hover table-striped">
              <thead class="table-dark">
                <tr>
                  <th>
                    <input type="checkbox" id="select-all-faculty" onchange="toggleSelectAllFaculty()">
                  </th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Employee ID</th>
                  <th>Department</th>
                  <th>Status</th>
                  <th>Last Active</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="faculty-list">
                <tr>
                  <td colspan="8" class="text-center py-4">
                    <div class="spinner-border text-primary" role="status">
                      <span class="visually-hidden">Loading...</span>
                    </div>
                    <p class="mt-2 mb-0">Loading faculty data...</p>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Bulk Actions -->
      <div class="card mt-3" id="bulk-actions-card" style="display: none;">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-center">
            <span id="selected-count">0 faculty members selected</span>
            <div>
              <button class="btn btn-sm btn-outline-success me-2" onclick="bulkUpdateAvailability(true)">
                <i class="fas fa-user-check me-1"></i>Mark Available
              </button>
              <button class="btn btn-sm btn-outline-danger me-2" onclick="bulkUpdateAvailability(false)">
                <i class="fas fa-user-times me-1"></i>Mark Unavailable
              </button>
              <button class="btn btn-sm btn-outline-danger" onclick="bulkDeleteFaculty()">
                <i class="fas fa-trash me-1"></i>Delete Selected
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Set up event listeners after a short delay to ensure DOM is ready
  setTimeout(() => {
    // Add event listeners for search and filters
    const searchInput = document.getElementById('faculty-search');
    const availabilityFilter = document.getElementById('availability-filter');
    const departmentFilter = document.getElementById('department-filter');

    if (searchInput) searchInput.addEventListener('input', filterFacultyList);
    if (availabilityFilter) availabilityFilter.addEventListener('change', filterFacultyList);
    if (departmentFilter) departmentFilter.addEventListener('change', filterFacultyList);
  }, 200);

  // Load faculty data
  loadFacultyList();
}

// Load faculty list with enhanced features
async function loadFacultyList() {
  if (!checkAuthentication()) return;

  try {
    showLoadingState('faculty-list');

    const res = await fetch(`${API_BASE_URL}/admin/faculty`, { headers: authHeaders(false) });
    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error('Failed to fetch faculty');

    const faculty = await res.json();
    displayFacultyList(faculty);
    updateFacultyStatistics(faculty);
    populateDepartmentFilter(faculty);
  } catch (err) {
    console.error(err);
    showErrorState('faculty-list', 'Failed to load faculty data');
  }
}

// Show loading state
function showLoadingState(containerId) {
  const container = document.getElementById(containerId);
  container.innerHTML = `
    <tr>
      <td colspan="8" class="text-center py-4">
        <div class="spinner-border text-primary" role="status">
          <span class="visually-hidden">Loading...</span>
        </div>
        <p class="mt-2 mb-0">Loading faculty data...</p>
      </td>
    </tr>
  `;
}

// Show error state
function showErrorState(containerId, message) {
  const container = document.getElementById(containerId);
  container.innerHTML = `
    <tr>
      <td colspan="8" class="text-center py-4">
        <div class="text-danger">
          <i class="fas fa-exclamation-triangle fa-2x mb-3"></i>
          <p class="mb-1">${message}</p>
          <button class="btn btn-sm btn-primary mt-2" onclick="loadFacultyList()">
            <i class="fas fa-sync-alt me-1"></i>Try Again
          </button>
        </div>
      </td>
    </tr>
  `;
}

// Display faculty list with enhanced features
function displayFacultyList(faculty) {
  const container = document.getElementById('faculty-list');

  // Update Header to show "Designation" instead of "Last Active"
  const thead = document.querySelector('#faculty-list').closest('table').querySelector('thead tr');
  // Assuming 6th column is Status, 7th was Last Active. We change 7th header.
  if (thead && thead.children[6]) thead.children[6].textContent = "Designation";


  if (faculty.length > 0) {
    let html = '';
    faculty.forEach(facultyMember => {
      
      // ✅ Determine Badge Color based on Designation
      let desigBadgeClass = "bg-info text-dark"; // Assistant Prof (Default)
      if (facultyMember.designation === 'Associate Professor') desigBadgeClass = "bg-primary";
      if (facultyMember.designation === 'Professor') desigBadgeClass = "bg-warning text-dark"; // Exempt

      html += `
      <tr data-faculty-id="${facultyMember._id}">
        <td>
          <input type="checkbox" class="faculty-checkbox" value="${facultyMember._id}" onchange="updateBulkActions()">
        </td>
        <td>
          <div class="d-flex align-items-center">
            <div class="user-avatar-sm me-3">
              <i class="fas fa-user"></i>
            </div>
            <div>
              <strong>${facultyMember.name}</strong>
              ${facultyMember.isAvailable ? '<i class="fas fa-circle text-success ms-2" style="font-size: 0.6rem;" title="Online"></i>' : ''}
            </div>
          </div>
        </td>
        <td>${facultyMember.email}</td>
        <td>
          <span class="badge bg-light text-dark">${facultyMember.employeeId || 'N/A'}</span>
        </td>
        <td>
          <span class="department-badge">${facultyMember.department}</span>
        </td>
        <td>
          <span class="badge ${facultyMember.isAvailable ? 'bg-success' : 'bg-danger'}">
            <i class="fas ${facultyMember.isAvailable ? 'fa-check' : 'fa-times'} me-1"></i>
            ${facultyMember.isAvailable ? 'Available' : 'Unavailable'}
          </span>
        </td>
        
        <!-- ✅ REPLACED "Last Active" WITH "Designation" -->
        <td>
          <span class="badge ${desigBadgeClass}">${facultyMember.designation || 'Asst. Prof'}</span>
        </td>

        <td>
          <div class="btn-group btn-group-sm">
            <button class="btn btn-outline-primary" onclick="viewFacultyDetails('${facultyMember._id}')" title="View Details">
              <i class="fas fa-eye"></i>
            </button>
            <button class="btn btn-outline-warning" onclick="editFaculty('${facultyMember._id}')" title="Edit">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn btn-outline-info" onclick="showPasswordResetModal('${facultyMember._id}', '${facultyMember.name}')" title="Reset Password">
              <i class="fas fa-key"></i>
            </button>
            <button class="btn btn-outline-danger" onclick="deleteFaculty('${facultyMember._id}')" title="Delete">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
    });
    container.innerHTML = html;
  } else {
    // Keep empty state HTML same
    container.innerHTML = `<tr><td colspan="8" class="text-center py-5">...No Faculty Found...</td></tr>`;
  }
}

// Update faculty statistics
function updateFacultyStatistics(faculty) {
  const totalFaculty = faculty.length;
  const availableFaculty = faculty.filter(f => f.isAvailable).length;
  const unavailableFaculty = totalFaculty - availableFaculty;

  document.getElementById('total-faculty-count').textContent = totalFaculty;
  document.getElementById('available-faculty-count').textContent = availableFaculty;
  document.getElementById('unavailable-faculty-count').textContent = unavailableFaculty;

  // For active duties count, we might need an additional API call
  // For now, we'll show a placeholder
  document.getElementById('active-duties-count').textContent = '0';
}

// Populate department filter
function populateDepartmentFilter(faculty) {
  const departments = [...new Set(faculty.map(f => f.department).filter(Boolean))];
  const filter = document.getElementById('department-filter');

  // Clear existing options except the first one
  while (filter.options.length > 1) {
    filter.remove(1);
  }

  // Add department options
  departments.forEach(dept => {
    const option = document.createElement('option');
    option.value = dept;
    option.textContent = dept;
    filter.appendChild(option);
  });
}

// REPLACE your existing filterFacultyList function with this:
function filterFacultyList() {
  const searchTerm = document.getElementById('faculty-search').value.toLowerCase().trim();
  const availabilityFilter = document.getElementById('availability-filter').value;
  const departmentFilter = document.getElementById('department-filter').value;

  const rows = document.querySelectorAll('#faculty-list tr[data-faculty-id]');

  rows.forEach(row => {
    // 1. Name is in Cell 1 (Avatar + Name div)
    const nameText = row.cells[1].textContent.toLowerCase();
    
    // 2. Email is in Cell 2
    const emailText = row.cells[2].textContent.toLowerCase();
    
    // 3. Department is in Cell 4
    const deptText = row.cells[4].textContent.trim(); // Crucial: trim whitespace
    
    // 4. Status is in Cell 5
    const statusText = row.cells[5].textContent.toLowerCase();

    // -- Logic --
    const matchesSearch = 
        nameText.includes(searchTerm) || 
        emailText.includes(searchTerm) || 
        deptText.toLowerCase().includes(searchTerm);

    const matchesAvailability = !availabilityFilter ||
      (availabilityFilter === 'available' && statusText.includes('available')) ||
      (availabilityFilter === 'unavailable' && statusText.includes('unavailable'));

    // Exact match for dropdown, but ignore empty filter
    const matchesDepartment = !departmentFilter || deptText === departmentFilter;

    // Toggle Visibility
    row.style.display = (matchesSearch && matchesAvailability && matchesDepartment) ? '' : 'none';
  });
}
// View faculty details
async function viewFacultyDetails(facultyId) {
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/faculty/${facultyId}`, { headers: authHeaders(false) });
    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error('Failed to fetch faculty details');

    const faculty = await res.json();
    showFacultyDetailsModal(faculty);
  } catch (err) {
    console.error(err);
    alert('Error loading faculty details: ' + err.message);
  }
}

// Show faculty details modal
function showFacultyDetailsModal(faculty) {
  // Create modal HTML if it doesn't exist
  if (!document.getElementById('facultyDetailsModal')) {
    const modalHTML = `
      <div class="modal fade" id="facultyDetailsModal" tabindex="-1">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">Faculty Details</h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body" id="faculty-details-content">
              <!-- Content will be populated dynamically -->
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
              <button type="button" class="btn btn-primary" onclick="editFacultyFromDetails()">Edit</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  // Populate modal content
  const content = document.getElementById('faculty-details-content');
  content.innerHTML = `
    <div class="row">
      <div class="col-md-4 text-center">
        <div class="user-avatar-large mb-3">
          <i class="fas fa-user-graduate fa-4x"></i>
        </div>
        <h4>${faculty.name}</h4>
        <span class="badge ${faculty.isAvailable ? 'bg-success' : 'bg-danger'}">
          ${faculty.isAvailable ? 'Available' : 'Unavailable'}
        </span>
      </div>
      <div class="col-md-8">
        <div class="row mb-3">
          <div class="col-sm-4"><strong>Email:</strong></div>
          <div class="col-sm-8">${faculty.email}</div>
        </div>
        <div class="row mb-3">
          <div class="col-sm-4"><strong>Employee ID:</strong></div>
          <div class="col-sm-8">${faculty.employeeId || 'Not provided'}</div>
        </div>
        <div class="row mb-3">
          <div class="col-sm-4"><strong>Department:</strong></div>
          <div class="col-sm-8">${faculty.department}</div>
        </div>
        <div class="row mb-3">
          <div class="col-sm-4"><strong>Role:</strong></div>
          <div class="col-sm-8">${faculty.role}</div>
        </div>
        <div class="row mb-3">
          <div class="col-sm-4"><strong>Member Since:</strong></div>
          <div class="col-sm-8">${new Date(faculty.createdAt).toLocaleDateString()}</div>
        </div>
        ${faculty.lastLogin ? `
        <div class="row">
          <div class="col-sm-4"><strong>Last Login:</strong></div>
          <div class="col-sm-8">${new Date(faculty.lastLogin).toLocaleString()}</div>
        </div>
        ` : ''}
      </div>
    </div>
  `;

  // Store faculty ID for edit action
  currentEditFacultyId = faculty._id;

  // Show modal
  const modal = new bootstrap.Modal(document.getElementById('facultyDetailsModal'));
  modal.show();
}

// Edit faculty from details modal
function editFacultyFromDetails() {
  const modal = bootstrap.Modal.getInstance(document.getElementById('facultyDetailsModal'));
  modal.hide();

  // Use the existing edit function
  if (currentEditFacultyId) {
    editFaculty(currentEditFacultyId);
  }
}

// Enhanced password reset with modal
function showPasswordResetModal(facultyId, facultyName) {
  // Create modal if it doesn't exist
  if (!document.getElementById('passwordResetModal')) {
    const modalHTML = `
        <div class="modal fade" id="passwordResetModal" tabindex="-1">
            <div class="modal-dialog">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">
                            <i class="fas fa-key me-2"></i>Reset Password
                        </h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <div class="mb-3">
                            <label for="newPasswordInput" class="form-label">New Password for <strong id="reset-faculty-name"></strong></label>
                            <input type="password" class="form-control" id="newPasswordInput" 
                                   placeholder="Enter new password (min. 6 characters)">
                            <div class="form-text">
                                <i class="fas fa-info-circle me-1"></i>
                                Password must be at least 6 characters long
                            </div>
                        </div>
                        <div class="mb-3">
                            <label for="confirmPasswordInput" class="form-label">Confirm Password</label>
                            <input type="password" class="form-control" id="confirmPasswordInput" 
                                   placeholder="Confirm new password">
                        </div>
                        <div class="alert alert-info">
                            <i class="fas fa-exclamation-triangle me-2"></i>
                            The faculty member will need to use this new password to login.
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                        <button type="button" class="btn btn-primary" id="confirmPasswordReset">
                            <i class="fas fa-save me-2"></i>Reset Password
                        </button>
                    </div>
                </div>
            </div>
        </div>`;
    document.body.insertAdjacentHTML('beforeend', modalHTML);
  }

  // Set faculty name
  document.getElementById('reset-faculty-name').textContent = facultyName;

  // Clear previous inputs
  document.getElementById('newPasswordInput').value = '';
  document.getElementById('confirmPasswordInput').value = '';

  // Remove previous event listeners
  const confirmBtn = document.getElementById('confirmPasswordReset');
  const newConfirmBtn = confirmBtn.cloneNode(true);
  confirmBtn.parentNode.replaceChild(newConfirmBtn, confirmBtn);

  // Add new event listener
  newConfirmBtn.addEventListener('click', async () => {
    await handlePasswordReset(facultyId, facultyName);
  });

  // Show modal
  const modal = new bootstrap.Modal(document.getElementById('passwordResetModal'));
  modal.show();

  // Focus on password input
  setTimeout(() => {
    document.getElementById('newPasswordInput').focus();
  }, 500);
}

// Loading state functions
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

// Handle password reset from modal
async function handlePasswordReset(facultyId, facultyName) {
  const newPassword = document.getElementById('newPasswordInput').value;
  const confirmPassword = document.getElementById('confirmPasswordInput').value;

  // Validation
  if (!newPassword || !confirmPassword) {
    alert('Please fill in both password fields.');
    return;
  }

  if (newPassword.length < 6) {
    alert('Password must be at least 6 characters long.');
    return;
  }

  if (newPassword !== confirmPassword) {
    alert('Passwords do not match. Please confirm your password.');
    return;
  }

  const confirmBtn = document.getElementById('confirmPasswordReset');
  showButtonLoading(confirmBtn, 'Resetting...');

  try {
    // Try the most common endpoint first
    const response = await fetch(`${API_BASE_URL}/admin/faculty/${facultyId}/password`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${currentToken}`
      },
      body: JSON.stringify({
        password: newPassword
      })
    });

    if (response.ok) {
      const result = await response.json().catch(() => ({}));

      // Close modal
      const modal = bootstrap.Modal.getInstance(document.getElementById('passwordResetModal'));
      modal.hide();

      // Show success message
      showToast(`Password reset successfully for ${facultyName}`, 'success');

      // Log the action
      console.log(`Password reset for faculty: ${facultyName} (ID: ${facultyId})`);

    } else if (response.status === 404) {
      // Try alternative endpoint
      const altResponse = await fetch(`${API_BASE_URL}/admin/faculty/${facultyId}/reset-password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${currentToken}`
        },
        body: JSON.stringify({
          newPassword: newPassword
        })
      });

      if (altResponse.ok) {
        const modal = bootstrap.Modal.getInstance(document.getElementById('passwordResetModal'));
        modal.hide();
        showToast(`Password reset successfully for ${facultyName}`, 'success');
      } else {
        throw new Error(`Alternative endpoint failed: ${altResponse.status}`);
      }
    } else {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `HTTP ${response.status}`);
    }

  } catch (err) {
    console.error('Password reset error:', err);

    let errorMessage = 'Failed to reset password. ';
    if (err.message.includes('network') || err.message.includes('fetch')) {
      errorMessage += 'Network error. Please check your connection.';
    } else {
      errorMessage += err.message;
    }

    alert(errorMessage);
  } finally {
    hideButtonLoading(confirmBtn);
  }
}

// Bulk actions functions
function toggleSelectAllFaculty() {
  const selectAll = document.getElementById('select-all-faculty');
  const checkboxes = document.querySelectorAll('.faculty-checkbox');

  checkboxes.forEach(checkbox => {
    checkbox.checked = selectAll.checked;
  });

  updateBulkActions();
}

function updateBulkActions() {
  const selectedCount = document.querySelectorAll('.faculty-checkbox:checked').length;
  const bulkActionsCard = document.getElementById('bulk-actions-card');
  const selectedCountSpan = document.getElementById('selected-count');

  if (selectedCount > 0) {
    bulkActionsCard.style.display = 'block';
    selectedCountSpan.textContent = `${selectedCount} faculty member${selectedCount > 1 ? 's' : ''} selected`;
  } else {
    bulkActionsCard.style.display = 'none';
  }
}

async function bulkUpdateAvailability(isAvailable) {
  const selectedIds = Array.from(document.querySelectorAll('.faculty-checkbox:checked'))
    .map(checkbox => checkbox.value);

  if (selectedIds.length === 0) return;

  if (!confirm(`Are you sure you want to mark ${selectedIds.length} faculty member${selectedIds.length > 1 ? 's' : ''} as ${isAvailable ? 'available' : 'unavailable'}?`)) {
    return;
  }

  try {
    // Update one by one (would be better with bulk endpoint)
    for (const facultyId of selectedIds) {
      const res = await fetch(`${API_BASE_URL}/admin/faculty/${facultyId}`, {
        method: 'PUT',
        headers: authHeaders(true),
        body: JSON.stringify({ isAvailable })
      });
      if (!res.ok) throw new Error(`Failed to update faculty ${facultyId}`);
    }

    alert(`Successfully updated ${selectedIds.length} faculty member${selectedIds.length > 1 ? 's' : ''}`);
    loadFacultyList();
  } catch (err) {
    console.error('Error in bulk update:', err);
    alert('An error occurred during bulk update');
  }
}

async function bulkDeleteFaculty() {
  const selectedIds = Array.from(document.querySelectorAll('.faculty-checkbox:checked'))
    .map(checkbox => checkbox.value);

  if (selectedIds.length === 0) return;

  if (!confirm(`Are you sure you want to delete ${selectedIds.length} faculty member${selectedIds.length > 1 ? 's' : ''}? This action cannot be undone.`)) {
    return;
  }

  try {
    for (const facultyId of selectedIds) {
      const res = await fetch(`${API_BASE_URL}/admin/faculty/${facultyId}`, {
        method: 'DELETE',
        headers: authHeaders(false)
      });
      if (!res.ok) throw new Error(`Failed to delete faculty ${facultyId}`);
    }

    alert(`Successfully deleted ${selectedIds.length} faculty member${selectedIds.length > 1 ? 's' : ''}`);
    loadFacultyList();
  } catch (err) {
    console.error('Error in bulk delete:', err);
    alert('An error occurred during bulk deletion');
  }
}

// Export faculty data
function exportFacultyData() {
  alert('Export functionality would be implemented here.\nThis would export faculty data to CSV/Excel format.');
}

/* ==================== ENHANCED EXAM MANAGEMENT ==================== */
async function displayExamManagement() {
  const container = document.getElementById('exam-management-page');
  if (!container) {
    console.error('Exam management page container not found!');
    return;
  }

  console.log('Displaying exam management page...');

  container.innerHTML = `
    <div id="exam-management-content">
      <div class="page-header">
        <h1 class="page-title"><i class="fas fa-book"></i> Exam Management</h1>
        <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#addExamModal" onclick="prepareExamModal()">
          <i class="fas fa-plus me-2"></i>Add Exam
        </button>
      </div>

      <!-- Exam Statistics Cards -->
      <div class="row mb-4">
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon"><i class="fas fa-book"></i></div>
              <div class="stats-number" id="total-exams-count">0</div>
              <div class="stats-label">Total Exams</div>
            </div>
          </div>
        </div>

        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon"><i class="fas fa-calendar-day"></i></div>
              <div class="stats-number" id="upcoming-exams-count">0</div>
              <div class="stats-label">Upcoming</div>
            </div>
          </div>
        </div>

        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon"><i class="fas fa-door-open"></i></div>
              <div class="stats-number" id="total-rooms-count">0</div>
              <div class="stats-label">Total Rooms</div>
            </div>
          </div>
        </div>

        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon"><i class="fas fa-user-clock"></i></div>
              <div class="stats-number" id="invigilators-needed">0</div>
              <div class="stats-label">Invigilators Needed</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Search + Filters -->
      <div class="card mb-4">
        <div class="card-body">
          <div class="row g-3">
            <div class="col-md-4">
              <div class="input-group">
                <span class="input-group-text"><i class="fas fa-search"></i></span>
                <input type="text" class="form-control" id="exam-search" placeholder="Search exams...">
              </div>
            </div>

            <div class="col-md-3">
              <select class="form-select" id="semester-filter">
                <option value="">All Semesters</option>
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
                <option value="3">Semester 3</option>
                <option value="4">Semester 4</option>
                <option value="5">Semester 5</option>
                <option value="6">Semester 6</option>
                <option value="7">Semester 7</option>
                <option value="8">Semester 8</option>
              </select>
            </div>

            <div class="col-md-3">
              <input type="date" class="form-control" id="date-filter">
            </div>

            <div class="col-md-2">
              <button class="btn btn-outline-secondary w-100" onclick="clearExamFilters()">
                <i class="fas fa-times"></i> Clear
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Exam List -->
      <div class="card">
        <div class="card-header d-flex justify-content-between">
          <h5 class="mb-0"><i class="fas fa-list me-2"></i>Exam Schedule</h5>
          <span class="badge bg-light text-dark" id="exam-count-badge">0 Exams</span>
        </div>

        <div class="card-body">
          <div class="table-responsive">
            <table class="table table-hover">
              <thead class="table-dark">
                <tr>
                  <th>Exam Name</th>
                  <th>Subject</th>
                  <th>Semester</th>
                  <th>Department</th>
                  <th>Date & Time</th>
                  <th>Block / Floor</th>
                  <th>Rooms</th>
                  <th>Invigilators</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="exam-list">
                <tr>
                  <td colspan="9" class="text-center py-4">
                    <div class="spinner-border text-primary"></div>
                    <p class="mt-2">Loading exam data...</p>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  // Setup search/filter listeners
  setTimeout(() => {
    const examSearch = document.getElementById('exam-search');
    const semesterFilter = document.getElementById('semester-filter');
    const dateFilter = document.getElementById('date-filter');

    examSearch?.addEventListener('input', filterExamList);
    semesterFilter?.addEventListener('change', filterExamList);
    dateFilter?.addEventListener('change', filterExamList);
  }, 200);

  // Load exam list
  loadExamList();
}


// Load exam list with enhanced features
async function loadExamList() {
  if (!checkAuthentication()) return;

  try {
    showExamLoadingState();

    const res = await fetch(`${API_BASE_URL}/admin/exams`, {
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error('Failed to fetch exams');

    const exams = await res.json();

    // Ensure array structure
    if (!Array.isArray(exams)) {
      console.error("Unexpected exam response:", exams);
      throw new Error("Invalid exam data");
    }

    // 🔹 Save exams globally for quick access
    window._examsCache = exams;

    // 🔹 Render UI
    displayExamList(exams);
    updateExamStatistics(exams);

  } catch (err) {
    console.error("loadExamList Error:", err);
    showExamErrorState('Failed to load exam data');
  }
}

// Show loading state for exams
function showExamLoadingState() {
  const container = document.getElementById('exam-list');
  if (!container) return;

  const columnCount =
    container.closest("table")?.querySelectorAll("thead th").length || 8;

  container.innerHTML = `
    <tr>
      <td colspan="${columnCount}" class="text-center py-4">
        <div class="spinner-border text-primary" role="status">
          <span class="visually-hidden">Loading...</span>
        </div>
        <p class="mt-2 mb-0">Loading exam data...</p>
      </td>
    </tr>
  `;
}

// Show error state for exams
function showExamErrorState(message) {
  const container = document.getElementById('exam-list');
  if (!container) return;

  const columnCount =
    container.closest("table")?.querySelectorAll("thead th").length || 8;

  container.innerHTML = `
    <tr>
      <td colspan="${columnCount}" class="text-center py-4">
        <div class="text-danger">
          <i class="fas fa-exclamation-triangle fa-2x mb-3"></i>
          <p class="mb-1">${message}</p>
          <button class="btn btn-sm btn-primary mt-2" onclick="loadExamList()">
            <i class="fas fa-sync-alt me-1"></i>Try Again
          </button>
        </div>
      </td>
    </tr>
  `;
}


// Determine exam status: Completed, Ongoing, or Upcoming
function getExamTimeStatus(exam) {
  if (!exam.date || !exam.startTime || !exam.endTime) return "Unknown";

  const now = new Date();
  const examStart = new Date(`${exam.date}T${exam.startTime}`);
  const examEnd = new Date(`${exam.date}T${exam.endTime}`);

  if (now < examStart) {
    return "Upcoming";          // NOT READY until assignedFaculty == required
  }
  else if (now >= examStart && now <= examEnd) {
    return "Ongoing";
  }
  else if (now > examEnd) {
    return "Completed";
  }

  return "Unknown";
}



// Display exam list
function displayExamList(exams) {
  const container = document.getElementById('exam-list');
  if (!container) return;

  if (exams.length === 0) {
    container.innerHTML = `
      <tr>
        <td colspan="9" class="text-center py-5">
          <div class="text-muted">
            <i class="fas fa-book fa-3x mb-3"></i>
            <h5>No Exams Scheduled</h5>
            <button class="btn btn-primary" data-bs-toggle="modal" data-bs-target="#addExamModal">
              <i class="fas fa-plus me-2"></i>Add Exam
            </button>
          </div>
        </td>
      </tr>
    `;
    return;
  }

  let html = '';

  exams.forEach(exam => {
    // Rooms formatting
    const roomsList = (exam.rooms || []).map(r => {
      const rn = r.roomNumber || r;
      const cap = r.capacity ? ` (${r.capacity})` : '';
      return `<span class="room-badge">${rn}${cap}</span>`;
    }).join(' ');

    // Invigilators
    const assigned = exam.assignedInvigilators || 0;
    const total = exam.totalInvigilatorsRequired || 0;
    const remaining = total - assigned;

    // Status (using backend status)
    let status = exam.status || 'Upcoming'; // 'Upcoming' | 'Ongoing' | 'Completed'

    // For upcoming exams, refine into Pending / Ready
    if (status === 'Upcoming') {
      status = remaining > 0 ? 'Pending' : 'Ready';
    }

    const statusClass =
      status === 'Completed' ? 'bg-secondary' :
        status === 'Ongoing' ? 'bg-info' :
          status === 'Pending' ? 'bg-warning text-dark' :
            status === 'Ready' ? 'bg-success' :
              'bg-primary';

    html += `
      <tr data-exam-id="${exam._id}">
        <!-- Exam Name -->
        <td><strong>${exam.examName}</strong></td>

        <!-- Subject -->
        <td>${exam.subject || '-'}</td>

        <!-- Semester -->
        <td><span class="badge bg-secondary">${exam.semester || '-'}</span></td>

        <!-- Department -->
        <td>${exam.department || '-'}</td>

        <!-- Date & Time -->
        <td>
          <div>
            <strong>${exam.date ? new Date(exam.date).toLocaleDateString() : '-'}</strong><br>
            <small class="text-muted">${exam.startTime || '--:--'} - ${exam.endTime || '--:--'}</small>
          </div>
        </td>

        <!-- Block / Floor -->
        <td>
          <div>
            <span class="badge bg-dark">${exam.block || 'N/A'}</span>
            <span class="badge bg-secondary">Floor ${exam.floor ?? '-'}</span>
          </div>
        </td>

        <!-- Rooms -->
        <td>${roomsList || '<span class="text-muted">No rooms</span>'}</td>

        <!-- Invigilators (+ status badge) -->
        <td>
          <div>
            <span class="invigilator-count
              ${assigned < total ? 'text-warning' : 'text-success'}"
              onclick="showFacultyAssigned('${exam._id}')">
              ${assigned}/${total}
            </span>
            <br/>
            <span class="badge ${statusClass} mt-1">${status}</span>
          </div>
        </td>

        <!-- Actions -->
        <td>
          <div class="btn-group btn-group-sm">
            <button class="btn btn-outline-info" onclick="viewExamDetails('${exam._id}')">
              <i class="fas fa-eye"></i>
            </button>
            <button class="btn btn-outline-warning" onclick="editExam('${exam._id}')">
              <i class="fas fa-edit"></i>
            </button>
            <button class="btn btn-outline-success" onclick="assignDutyToExam('${exam._id}')">
              <i class="fas fa-user-plus"></i>
            </button>
            <button class="btn btn-outline-danger" onclick="deleteExam('${exam._id}')">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </td>
      </tr>
    `;
  });

  container.innerHTML = html;

  const badge = document.getElementById('exam-count-badge');
  if (badge) badge.textContent = `${exams.length} exams`;
}



// Update exam statistics
function updateExamStatistics(exams) {
  const totalExams = exams.length;

  const upcomingExams = exams.filter(e => new Date(e.date) >= new Date()).length;

  const totalRooms = exams.reduce((sum, e) => sum + (e.rooms?.length || 0), 0);

  const totalInvigilatorsNeeded =
    exams.reduce((sum, e) => sum + (e.totalInvigilatorsRequired || 0), 0);

  document.getElementById('total-exams-count').textContent = totalExams;
  document.getElementById('upcoming-exams-count').textContent = upcomingExams;
  document.getElementById('total-rooms-count').textContent = totalRooms;
  document.getElementById('invigilators-needed').textContent = totalInvigilatorsNeeded;
}

// REPLACE your existing filterExamList function with this:
function filterExamList() {
  const search = document.getElementById('exam-search').value.toLowerCase().trim();
  const semFilter = document.getElementById('semester-filter').value;
  const dateInput = document.getElementById('date-filter').value;

  const rows = document.querySelectorAll('#exam-list tr[data-exam-id]');

  rows.forEach(row => {
    // Match these indices to your displayExamList HTML generation:
    // [0] Name, [1] Subject, [2] Sem, [3] Dept, [4] Date/Time
    
    const examName = row.cells[0].textContent.toLowerCase();
    const subject = row.cells[1].textContent.toLowerCase(); 
    const semester = row.cells[2].textContent.trim(); 
    // const dept = row.cells[3].textContent; // (If you want to search dept later)
    const dateText = row.cells[4].textContent; 

    // 1. Search Text (Name or Subject)
    const matchesSearch = 
      examName.includes(search) || 
      subject.includes(search);

    // 2. Semester Filter (Exact check inside text)
    const matchesSemester = 
      !semFilter || semester.includes(semFilter);

    // 3. Date Filter
    // Note: This relies on the table displaying the date in a standard locale format
    let matchesDate = true;
    if (dateInput) {
        // Convert input (YYYY-MM-DD) to locale string to match table display
        // or compare raw string if possible. 
        // Simple approach: Check if the row contains the formatted date parts
        const inputDateObj = new Date(dateInput);
        if (!isNaN(inputDateObj)) {
            // Create a search string like "12/15/2025" or however your system formats it
            const localDateString = inputDateObj.toLocaleDateString(); 
            matchesDate = dateText.includes(localDateString);
        }
    }

    row.style.display = 
      matchesSearch && matchesSemester && matchesDate ? '' : 'none';
  });
}
// Clear exam filters
function clearExamFilters() {
  document.getElementById('exam-search').value = '';
  document.getElementById('semester-filter').value = '';
  document.getElementById('date-filter').value = '';
  filterExamList();
}
async function viewExamDetails(examId) {
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/exams/${examId}`, {
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error('Failed to fetch exam details');

    const exam = await res.json();
    showExamDetailsModal(exam);

  } catch (err) {
    console.error(err);
    alert('Error loading exam details: ' + err.message);
  }
}

function showExamDetailsModal(exam) {

  if (!document.getElementById('examDetailsModal')) {
    document.body.insertAdjacentHTML('beforeend', `
      <div class="modal fade" id="examDetailsModal" tabindex="-1">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">

            <div class="modal-header">
              <h5 class="modal-title">Exam Details</h5>
              <button class="btn-close" data-bs-dismiss="modal"></button>
            </div>

            <div class="modal-body" id="exam-details-content"></div>

            <div class="modal-footer">
              <button class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
              <button class="btn btn-primary" onclick="editExamFromDetails()">Edit</button>
            </div>

          </div>
        </div>
      </div>
    `);
  }

  const roomsInfo = (exam.rooms || [])
    .map(r => `${r.roomNumber}${r.capacity ? ` (Capacity: ${r.capacity})` : ''}`)
    .join('<br>');

  document.getElementById('exam-details-content').innerHTML = `
    <div class="row">

      <div class="col-md-6">
        <h6>Basic Information</h6>
        <table class="table table-sm">
          <tr><td><strong>Exam Name:</strong></td><td>${exam.examName}</td></tr>
          <tr><td><strong>Semester:</strong></td><td>${exam.semester}</td></tr>
          <tr><td><strong>Subject:</strong></td><td>${exam.subject}</td></tr>
          <tr><td><strong>Date:</strong></td><td>${new Date(exam.date).toLocaleDateString()}</td></tr>
          <tr><td><strong>Time:</strong></td><td>${exam.startTime} - ${exam.endTime}</td></tr>
        </table>
      </div>

      <div class="col-md-6">
        <h6>Location & Rooms</h6>
        <table class="table table-sm">
          <tr><td><strong>Block:</strong></td><td>${exam.block}</td></tr>
          <tr><td><strong>Floor:</strong></td><td>${exam.floor}</td></tr>
          <tr><td><strong>Total Rooms:</strong></td><td>${exam.rooms?.length || 0}</td></tr>
        </table>
      </div>

    </div>

    <div class="mt-3">
      <h6>Room Details</h6>
      <div class="bg-light p-3 rounded">
        ${roomsInfo || 'No room details available'}
      </div>
    </div>
  `;

  currentEditExamId = exam._id;

  new bootstrap.Modal(document.getElementById('examDetailsModal')).show();
}
// ---------------------------------------------------------
// Edit Exam (from details modal)
// ---------------------------------------------------------
function editExamFromDetails() {
  const modal = bootstrap.Modal.getInstance(document.getElementById('examDetailsModal'));
  modal.hide();

  if (currentEditExamId) {
    editExam(currentEditExamId);
  }
}

// ---------------------------------------------------------
// Assign Duty to Specific Exam
// ---------------------------------------------------------
function assignDutyToExam(examId) {

  // 1) Navigate to Duty Assignment Page
  showPage('duty-assignment-page');

  // 2) Delay ensures exam dropdown is rendered
  setTimeout(() => {
    const examSelect = document.getElementById('assign-exam');

    if (examSelect) {
      examSelect.value = examId;
    } else {
      console.warn("assign-exam dropdown not found yet.");
    }
  }, 350);
}

// ---------------------------------------------------------
// Export / Quick Actions
// ---------------------------------------------------------
function generateExamSchedule() {
  alert('This will generate a PDF schedule of all exams.');
}

function exportExamData() {
  alert('Exporting exam data to CSV format.');
}

function viewExamCalendar() {
  alert('Opening calendar view for exams.');
}



// ---------------------------------------------------------
// AUTO ASSIGNMENT MODAL (FULLY UPDATED)
// ---------------------------------------------------------
async function showAutoAssignmentSettings() {
  console.log("Opening Auto Assignment Settings...");

  const modalElement = document.getElementById("autoAssignModal");
  const examSelect = document.getElementById("examSelect");
  const resultDiv = document.getElementById("autoAssignResult");

  // Reset UI
  examSelect.innerHTML = '<option value="">Loading exams...</option>';
  resultDiv.textContent = "";

  try {
    // Fetch exams
    const response = await fetch(`${API_BASE_URL}/admin/exams`, {
      headers: { "Authorization": `Bearer ${localStorage.getItem("userToken")}` }
    });

    const exams = await response.json();
    if (!response.ok) throw new Error(exams.message || "Failed to load exams");

    // Filter exams needing invigilators
    const pendingExams = exams.filter(e =>
      (e.totalInvigilatorsRequired || 0) > (e.assignedInvigilators || 0)
    );

    // Populate dropdown
    examSelect.innerHTML = '<option value="">Select an exam...</option>';

    if (pendingExams.length === 0) {
      examSelect.innerHTML = '<option value="">All exams fully assigned</option>';
    } else {
      pendingExams.forEach(exam => {
        const assigned = exam.assignedInvigilators || 0;
        const total = exam.totalInvigilatorsRequired || 0;

        const option = document.createElement("option");
        option.value = exam._id;
        option.textContent = `${exam.examName} (${assigned}/${total} assigned)`;
        examSelect.appendChild(option);
      });
    }

    // Show modal
    const modal = new bootstrap.Modal(modalElement);
    modal.show();

    // -----------------------------------------------------
    // Confirm Auto Assign Button Logic
    // -----------------------------------------------------
    document.getElementById("confirmAutoAssignBtn").onclick = async () => {
      const examId = examSelect.value;

      if (!examId) {
        resultDiv.textContent = "⚠️ Please select an exam first.";
        return;
      }

      resultDiv.textContent = "Assigning invigilators...";

      try {
        const res = await fetch(`${API_BASE_URL}/admin/auto-assign`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${localStorage.getItem("userToken")}`
          },
          body: JSON.stringify({ examId })
        });

        const data = await res.json();

        if (res.ok) {
          resultDiv.innerHTML = `✅ <strong>${data.message}</strong>`;

          // Refresh exam page
          setTimeout(() => {
            modal.hide();
            if (typeof displayExamManagement === "function") {
              displayExamManagement();
            }
          }, 1000);

        } else {
          resultDiv.innerHTML = `❌ ${data.message || "Auto assignment failed"}`;
        }

      } catch (err) {
        resultDiv.innerHTML = `❌ ${err.message}`;
      }
    };

  } catch (error) {
    console.error("Auto-assign error:", error);
    examSelect.innerHTML = '<option value="">Error loading exams</option>';
  }
}


/* ==================== ENHANCED DUTY ASSIGNMENT ==================== */
/* ==================== ENHANCED DUTY ASSIGNMENT ==================== */
function displayDutyAssignment() {
  const container = document.getElementById('duty-assignment-page');
  if (!container) {
    console.error('Duty assignment page container not found!');
    return;
  }

  console.log('Displaying duty assignment page...');

  container.innerHTML = `
    <div id="duty-assignment-content">
      <div class="page-header">
        <h1 class="page-title"><i class="fas fa-tasks"></i> Duty Assignment</h1>
      </div>

      <!-- Assignment Statistics -->
      <div class="row mb-4">
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon"><i class="fas fa-list-check"></i></div>
              <div class="stats-number" id="total-assignments-count">0</div>
              <div class="stats-label">Total Assignments</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon"><i class="fas fa-user-check"></i></div>
              <div class="stats-number" id="accepted-assignments">0</div>
              <div class="stats-label">Accepted</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon"><i class="fas fa-clock"></i></div>
              <div class="stats-number" id="pending-assignments">0</div>
              <div class="stats-label">Pending</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon"><i class="fas fa-exchange-alt"></i></div>
              <div class="stats-number" id="substitution-requests">0</div>
              <div class="stats-label">Substitution Requests</div>
            </div>
          </div>
        </div>
      </div>

      <ul class="nav nav-tabs mb-4" id="dutyTabs" role="tablist">
        <li class="nav-item" role="presentation">
          <button class="nav-link active" id="manual-tab" data-bs-toggle="tab" data-bs-target="#manual" type="button" role="tab">
            <i class="fas fa-user-plus me-2"></i>Manual Assignment
          </button>
        </li>
        <li class="nav-item" role="presentation">
          <button class="nav-link" id="auto-tab" data-bs-toggle="tab" data-bs-target="#auto" type="button" role="tab">
            <i class="fas fa-magic me-2"></i>Auto Assignment
          </button>
        </li>
      </ul>

      <div class="tab-content" id="dutyTabsContent">
        <!-- Manual Assignment Tab (Unchanged) -->
        <div class="tab-pane fade show active" id="manual" role="tabpanel">
          <div class="card">
            <div class="card-header"><h5 class="mb-0"><i class="fas fa-user-plus me-2"></i>Assign Duty Manually</h5></div>
            <div class="card-body">
              <form id="assign-duty-form">
                <div class="row">
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label for="assign-exam" class="form-label">Select Exam</label>
                      <select class="form-control" id="assign-exam" required onchange="onManualExamSelect()">
                          <option value="">Select an exam</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-6">
                    <div class="mb-3">
                      <label for="assign-faculty" class="form-label">Select Faculty</label>
                      <select class="form-control" id="assign-faculty" required>
                        <option value="">Select a faculty member</option>
                      </select>
                      <div class="form-text">Only available faculty members are shown</div>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-md-4">
                    <div class="mb-3">
                      <label for="assign-room" class="form-label">Room</label>
                      <select class="form-control" id="assign-room" required>
                        <option value="">Select room</option>
                      </select>
                    </div>
                  </div>
                  <div class="col-md-4">
                    <div class="mb-3">
                      <label for="assign-date" class="form-label">Date</label>
                      <input type="date" class="form-control" id="assign-date" required>
                    </div>
                  </div>
                  <div class="col-md-2">
                    <div class="mb-3">
                      <label for="assign-start-time" class="form-label">Start Time</label>
                      <input type="time" class="form-control" id="assign-start-time" required>
                    </div>
                  </div>
                  <div class="col-md-2">
                    <div class="mb-3">
                      <label for="assign-end-time" class="form-label">End Time</label>
                      <input type="time" class="form-control" id="assign-end-time" required>
                    </div>
                  </div>
                </div>
                <div class="row">
                  <div class="col-12">
                    <button type="submit" class="btn btn-primary">
                      <i class="fas fa-save me-2"></i>Assign Duty
                    </button>
                    <button type="button" class="btn btn-outline-secondary" onclick="clearDutyForm()">
                      <i class="fas fa-times me-2"></i>Clear Form
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>

        <!-- Auto Assignment Tab (Unchanged) -->
        <div class="tab-pane fade" id="auto" role="tabpanel">
          <div class="card">
            <div class="card-header"><h5 class="mb-0"><i class="fas fa-magic me-2"></i>Auto Assignment</h5></div>
            <div class="card-body">
              <p class="text-muted">Automatically assign duties based on availability.</p>
              <div class="row mt-3">
                <div class="col-md-8">
                  <div class="mb-3">
                    <label for="auto-exam" class="form-label">Select Exam</label>
                    <select class="form-control" id="auto-exam"><option value="">Select an exam</option></select>
                    <div class="form-text">Only exams needing more invigilators are shown</div>
                  </div>
                </div>
                <div class="col-md-4 d-flex align-items-end">
                  <button class="btn btn-primary w-100" id="auto-assign-btn" style="margin-bottom : 40px">
                    <i class="fas fa-cogs me-2"></i>Run Auto Assignment
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

      <!-- Current Duty Assignments (UPDATED TABLE) -->
      <div class="card mt-4">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="mb-0"><i class="fas fa-list me-2"></i>Current Duty Assignments</h5>
          <div>
            <button class="btn btn-sm btn-outline-primary me-2" onclick="loadDutyAssignments()">
              <i class="fas fa-sync-alt me-1"></i>Refresh
            </button>
            <button class="btn btn-sm btn-outline-warning" onclick="loadSubstitutionRequests()">
              <i class="fas fa-exchange-alt me-1"></i>Manage Substitution Requests
            </button>
          </div>
        </div>

        <div class="card-body">
          <div class="table-responsive">
            <table class="table table-hover align-middle">
              <thead class="table-dark">
                <tr>
                  <!-- ✅ NEW HEADERS -->
                  <th>Exam & Subject</th>
                  <th>Faculty</th>
                  <th>Location</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="duty-assignments-list">
                <tr><td colspan="7" class="text-center py-4">Loading...</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  setTimeout(() => { initializeDutyAssignmentPage(); }, 150);
}

function clearDutyForm() {
  const form = document.getElementById('assign-duty-form');
  if (!form) return;

  form.reset();

  // Reset date to today again
  const dateInput = document.getElementById('assign-date');
  if (dateInput) {
    const today = new Date();
    dateInput.value = today.toISOString().split('T')[0];
  }

  console.log("Duty assignment form cleared");
}


// Initialize duty assignment page
async function initializeDutyAssignmentPage() {
  console.log('Initializing duty assignment page...');

  // Load dropdowns
  await loadExamOptions();       // loads exams + stores _examsCache
  await loadFacultyOptions();    // loads only available faculty

  // Attach exam change listener (to auto-load date/time + rooms)
  const examSelect = document.getElementById('assign-exam');
  if (examSelect) {
    examSelect.addEventListener('change', onAssignExamChange);
  }

  // Set default date to today ONLY if no exam is selected
  const dateInput = document.getElementById('assign-date');
  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    if (!dateInput.value) dateInput.value = today;
  }

  // Setup form submission
  const assignForm = document.getElementById('assign-duty-form');
  if (assignForm) {
    assignForm.addEventListener('submit', function (e) {
      e.preventDefault();
      assignDuty(e);
    });
  }

  // Auto-assign button
  const autoAssignBtn = document.getElementById('auto-assign-btn');
  if (autoAssignBtn) {
    autoAssignBtn.addEventListener('click', autoAssignDuties);
  }

  // Load assignments, stats, substitution data
  refreshDutyAssignmentData();
}
async function loadFacultyForExam(exam) {
    try {
        // 1. Fetch All Faculty
        const res = await fetch(`${API_BASE_URL}/admin/faculty`, {
            headers: authHeaders(false)
        });
        const allFaculty = await res.json();

        // 2. Fetch existing assignments for this specific exam
        // (To filter out faculty who are already assigned to THIS exam)
        const dutiesRes = await fetch(
            `${API_BASE_URL}/admin/duty-assignments?examId=${exam._id}`,
            { headers: authHeaders(false) }
        );
        const existingDuties = await dutiesRes.json();

        const facultySelect = document.getElementById("assign-faculty");
        facultySelect.innerHTML = `<option value="">Select a faculty member</option>`;

        for (const fac of allFaculty) {
            // Check if this faculty is already assigned to this specific exam
            const isAlreadyAssigned = existingDuties.some(d => d.faculty._id === fac._id);

            // Filter: Must be Available AND Not already in this exam
            if (fac.isAvailable && !isAlreadyAssigned) {
                
                const option = document.createElement("option");
                option.value = fac._id;

                // ✅ CRITICAL FIX: Add Designation Attribute (for the warning popup)
                const designation = fac.designation || 'Assistant Professor';
                option.setAttribute('data-designation', designation);

                // ✅ CRITICAL FIX: Add Visual Prefix
                const prefix = designation === 'Professor' ? '[Prof] ' : '';
                option.textContent = `${prefix}${fac.name} (${fac.department})`;

                facultySelect.appendChild(option);
            }
        }

    } catch (err) {
        console.error("loadFacultyForExam ERROR:", err);
    }
}

// Called whenever exam is changed
async function onManualExamSelect() {
    console.log("onManualExamSelect() triggered");

    const examId = document.getElementById("assign-exam")?.value;
    if (!examId) return;

    try {
        const res = await fetch(`${API_BASE_URL}/admin/exams/${examId}`, {
            headers: authHeaders(false)
        });

        const exam = await res.json();
        if (!exam) return;

        // Fill exam-related fields automatically
        document.getElementById("assign-date").value = exam.date.split("T")[0];
        document.getElementById("assign-start-time").value = exam.startTime;
        document.getElementById("assign-end-time").value = exam.endTime;

        // Load room options
        const roomSelect = document.getElementById("assign-room");
        roomSelect.innerHTML = `<option value="">Select room</option>`;

        (exam.rooms || []).forEach(r => {
            const roomLabel = r.roomNumber || r; 
            roomSelect.innerHTML += `
                <option value="${roomLabel}">
                    ${roomLabel}
                </option>
            `;
        });

        // Load available faculty based on NO TIME CLASH
        await loadFacultyForExam(exam);

    } catch (err) {
        console.error("Manual exam load error:", err);
    }
}


async function validateRoomCapacityBeforeAssign(examId, roomLabel) {
  const res = await fetch(`${API_BASE_URL}/admin/exams/${examId}`, {
    headers: authHeaders(false)
  });

  if (!res.ok) return { allowed: false };

  const exam = await res.json();

  const roomObj = exam.rooms.find(r =>
    (r.roomNumber || r) === roomLabel
  );

  const capacity = roomObj?.capacity || 1;

  const assignedCountRes = await fetch(
    `${API_BASE_URL}/admin/duty-assignments?examId=${examId}&room=${roomLabel}`,
    { headers: authHeaders(false) }
  );

  const assigned = assignedCountRes.ok
    ? await assignedCountRes.json()
    : [];

  if (assigned.length >= capacity) {
    return { allowed: false, capacity };
  }

  return { allowed: true };
}


// ================== FIX: Missing Function ==================
function onAssignExamChange() {
  console.log("onAssignExamChange() triggered");

  const examId = document.getElementById("assign-exam")?.value;
  if (!examId) return;

  // Auto-fill date/time from selected exam
  const exam = window._examsCache?.find(e => e._id === examId);
  if (!exam) return;

  document.getElementById("assign-date").value = exam.date || "";
  document.getElementById("assign-start-time").value = exam.startTime || "";
  document.getElementById("assign-end-time").value = exam.endTime || "";

  // Load available rooms into dropdown
  const roomSelect = document.getElementById("assign-room");
  if (roomSelect) {
    roomSelect.innerHTML = "";

    (exam.rooms || []).forEach(r => {
      const opt = document.createElement("option");
      opt.value = r.roomNumber || r;
      opt.textContent = r.roomNumber || r;
      roomSelect.appendChild(opt);
    });
  }

  console.log("Exam rooms loaded:", exam.rooms);
}


async function loadDutyAssignments() {
  if (!checkAuthentication()) return;

  try {
    console.log("Loading duty assignments...");

    const res = await fetch(`${API_BASE_URL}/admin/duty-assignments`, {
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error("Failed to load duty assignments");

    const assignments = await res.json();
    const container = document.getElementById("duty-assignments-list");

    if (!container) return;

    if (!Array.isArray(assignments) || assignments.length === 0) {
      container.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted">No assignments found</td></tr>`;
      return;
    }

    // Sort by date ascending  
    assignments.sort((a, b) => new Date(a.date) - new Date(b.date));

    container.innerHTML = assignments.map((a) => {
        // Data Extraction
        const examName = a.exam?.examName || "Unknown";
        const subject = a.exam?.subject || ""; 
        const facultyName = a.faculty?.name || "Unknown";
        
        // Location
        const room = a.room || "N/A";
        const block = a.exam?.block || "-";
        const floor = a.exam?.floor !== undefined ? a.exam.floor : "-";

        const date = a.date ? new Date(a.date).toLocaleDateString() : "N/A";
        const time = `${a.startTime || ""} - ${a.endTime || ""}`;
        const status = a.status || "assigned";

        // Badges
        const badgeMap = {
          assigned: "bg-primary",
          pending: "bg-warning text-dark",
          accepted: "bg-success",
          completed: "bg-secondary",
          substitution_requested: "bg-info text-dark"
        };
        
        let statusLabel = status.replace("_", " ").toUpperCase();
        if(status === 'substitution_requested') statusLabel = "SUB REQUESTED";

        const badgeClass = badgeMap[status] || "bg-secondary";

        return `
        <tr>
          <!-- 1. Exam & Subject -->
          <td>
            <div class="fw-bold text-dark">${examName}</div>
            <div class="small text-muted"><i class="fas fa-book me-1"></i>${subject}</div>
          </td>

          <!-- 2. Faculty -->
          <td>
             <div class="fw-semibold text-secondary"><i class="fas fa-user-tie me-1"></i>${facultyName}</div>
          </td>

          <!-- 3. Location (Room/Block/Floor) -->
          <td>
            <div class="d-flex align-items-center">
                <span class="badge bg-light text-dark border me-2" style="font-size: 0.9rem;">${room}</span>
                <div class="small text-muted" style="line-height: 1.2;">
                    <div>Blk: <strong>${block}</strong></div>
                    <div>Flr: <strong>${floor}</strong></div>
                </div>
            </div>
          </td>

          <!-- 4. Date -->
          <td>${date}</td>

          <!-- 5. Time -->
          <td>${time}</td>

          <!-- 6. Status -->
          <td><span class="badge ${badgeClass}">${statusLabel}</span></td>

          <!-- 7. Actions -->
          <td>
            <div class="btn-group btn-group-sm">
              <button class="btn btn-outline-primary" onclick="editDuty('${a._id}')" title="Edit">
                <i class="fas fa-edit"></i>
              </button>

              ${status === "substitution_requested"
                ? `<button class="btn btn-outline-warning" onclick="loadSubstitutionRequests()" title="Manage Sub Request">
                     <i class="fas fa-exchange-alt"></i>
                   </button>`
                : ""
              }

              <button class="btn btn-outline-danger" onclick="deleteDuty('${a._id}')" title="Delete">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>`;
      })
      .join("");

  } catch (err) {
    console.error("Error loading duty assignments:", err);
    // Error handling...
  }
}
// Enhanced updateDutyStatistics function
async function updateDutyStatistics() {
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/duty-assignments`, {
      headers: authHeaders(false)
    });

    if (!res.ok) return;

    const assignments = await res.json();
    if (!Array.isArray(assignments)) return;

    const total = assignments.length;
    const accepted = assignments.filter(a => a.status === "accepted").length;
    const pending = assignments.filter(a => a.status === "pending" || a.status === "assigned").length;
    const substitution = assignments.filter(a => a.status === "substitution_requested").length;

    document.getElementById("total-assignments-count").textContent = total;
    document.getElementById("accepted-assignments").textContent = accepted;
    document.getElementById("pending-assignments").textContent = pending;
    document.getElementById("substitution-requests").textContent = substitution;

  } catch (err) {
    console.error("Error updating duty statistics:", err);
  }
}

// Update the refreshDutyAssignmentData function
function refreshDutyAssignmentData() {
  loadDutyAssignments();
  updateDutyStatistics();
}

// Enhanced loadExamOptions for duty assignment
// Enhanced loadExamOptions (With detailed text: Name | Dept | Subject | Date)
async function loadExamOptions() {
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/exams`, { headers: authHeaders(false) });
    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error("Failed to fetch exams");

    const exams = await res.json();
    
    // ✅ Cache exams globally so onManualExamSelect can find details later
    window._examsCache = exams; 

    const examSelect = document.getElementById("assign-exam");
    const autoExamSelect = document.getElementById("auto-exam");

    if (!examSelect || !autoExamSelect) {
      console.error("Exam select elements not found");
      return;
    }

    // Clear existing options (keep the first 'Select...' option)
    while (examSelect.options.length > 1) examSelect.remove(1);
    while (autoExamSelect.options.length > 1) autoExamSelect.remove(1);

    // Sort exams: Upcoming first
    exams.sort((a, b) => new Date(a.date) - new Date(b.date));

    exams.forEach(exam => {
      const examDate = exam.date ? new Date(exam.date).toLocaleDateString() : "No date";
      const assigned = exam.assignedInvigilators || 0;
      const required = exam.totalInvigilatorsRequired || 0;
      
      const dept = exam.department || 'Gen';
      const subject = exam.subject || 'Subject';

      // ✅ 1. MANUAL ASSIGN TEXT FORMAT
      // "2nd Internal | CSE | Mathematics | 12/16/2025"
      const manualText = `${exam.examName} | ${dept} | ${subject} | ${examDate}`;
      
      const o1 = document.createElement("option");
      o1.value = exam._id;
      o1.textContent = manualText;
      examSelect.appendChild(o1);

      // ✅ 2. AUTO ASSIGN TEXT (Only show if slots remaining)
      const remaining = required - assigned;
      
      if (remaining > 0) {
        const autoText = `${manualText} (Needs ${remaining})`;
        const o2 = document.createElement("option");
        o2.value = exam._id;
        o2.textContent = autoText;
        autoExamSelect.appendChild(o2);
      }
    });

    console.log("Exam options loaded:", exams.length);

  } catch (err) {
    console.error("Error loading exam options:", err);
  }
}


async function loadFacultyOptions() {
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/faculty`, {
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) return;

    const data = await res.json();
    const facultySelect = document.getElementById('assign-faculty');

    if (!facultySelect) return;

    // Clear existing
    while (facultySelect.options.length > 1) {
      facultySelect.remove(1);
    }

    const availableFaculty = data.filter(f => f.isAvailable);

    availableFaculty.forEach(faculty => {
      const option = document.createElement('option');
      option.value = faculty._id;
      
      // ✅ CRITICAL: Store the designation here
      const desig = faculty.designation || 'Assistant Professor';
      option.setAttribute('data-designation', desig); 
      
      // Visual indicator in dropdown text
      const prefix = desig === 'Professor' ? '[Prof] ' : '';
      option.textContent = `${prefix}${faculty.name} (${faculty.department || 'No dept'})`;
      
      facultySelect.appendChild(option);
    });

    console.log("Faculty options loaded with designations.");

  } catch (err) {
    console.error('Error loading faculty options:', err);
  }
}


/* ===================================================
   MANUAL ASSIGN (Updated with Toasts & Prof Check)
  /* ===================================================
   MANUAL ASSIGN (Robust Professor Check)
   =================================================== */
async function assignDuty(e) {
  e.preventDefault();
  
  // Auth Check
  if (typeof checkAuthentication === 'function' && !checkAuthentication()) return;

  const examId = document.getElementById('assign-exam').value;
  const facultySelect = document.getElementById('assign-faculty'); 
  const facultyId = facultySelect.value;
  const room = document.getElementById('assign-room').value;
  const date = document.getElementById('assign-date').value;
  const startTime = document.getElementById('assign-start-time').value;
  const endTime = document.getElementById('assign-end-time').value;

  // 1. Basic Validation
  if (!examId || !facultyId || !room || !date || !startTime || !endTime) {
    showToast('Please fill in all required fields', 'error');
    return;
  }

  // ============================================
  // ⚠️ ROBUST PROFESSOR WARNING CHECK
  // ============================================
  const selectedOption = facultySelect.options[facultySelect.selectedIndex];
  
  // Get raw value
  const rawDesignation = selectedOption ? selectedOption.getAttribute('data-designation') : '';
  
  // Normalize (remove spaces, make lowercase)
  const cleanDesignation = rawDesignation ? rawDesignation.trim().toLowerCase() : '';

  // DEBUGGING LOG (Check your browser console!)
  console.log(`Selected Faculty: ${selectedOption.text}`);
  console.log(`Raw Designation: '${rawDesignation}'`);
  console.log(`Clean Designation: '${cleanDesignation}'`);

  // Check for 'professor' (handles 'Professor', 'professor ', 'PROFESSOR')
  if (cleanDesignation === 'professor') {
      const proceed = await showConfirmToast(
          "⚠️ <strong>WARNING: SENIOR FACULTY SELECTED</strong><br><br>" +
          `You are assigning a duty to a <strong>${rawDesignation}</strong>.<br>` +
          "Professors are usually exempt from invigilation duties.<br><br>" +
          "Do you strictly want to proceed?",
          "Senior Faculty Warning"
      );
      
      if (!proceed) return; // Stop if Admin clicked Cancel
  }
  // ============================================

  try {
    // ... (Rest of your code for room checks and API calls remains exactly the same) ...
    // Copy the rest of the try/catch block from your previous code here.
    
    // 1. Frontend Checks (Room & Duplicate)
    const dutiesRes = await fetch(`${API_BASE_URL}/admin/duty-assignments?examId=${examId}`, { headers: authHeaders(false) });
    const existingDuties = await dutiesRes.json();

    const roomTaken = existingDuties.find(d => d.room === room && d.status === 'assigned');
    if (roomTaken) {
      showToast(`Action Blocked: Room "${room}" is already assigned.`, 'error');
      return; 
    }

    const facultyAssigned = existingDuties.some(d => d.faculty._id === facultyId);
    if (facultyAssigned) {
      showToast('This faculty is already assigned to this exam.', 'error');
      return;
    }

    // 2. Send to Backend
    const res = await fetch(`${API_BASE_URL}/admin/assign-duty`, {
      method: 'POST',
      headers: authHeaders(true),
      body: JSON.stringify({ examId, facultyId, room, date, startTime, endTime })
    });

    const data = await res.json();

    if (!res.ok) {
      showToast(`❌ ${data.message}`, 'error');
      return;
    }

    showToast('✅ Duty assigned successfully!', 'success');
    document.getElementById('assign-duty-form').reset();
    
    loadFacultyOptions(); 
    loadDutyAssignments();
    updateDutyStatistics();

  } catch (err) {
    console.error('Frontend Error:', err);
    showToast('System Error: ' + err.message, 'error');
  }
}
/* ===================================================
   AUTO ASSIGN (With Clarity on Exclusions)
   =================================================== */
async function autoAssignDuties() {
  if (!checkAuthentication()) return;

  const examId = document.getElementById('auto-exam').value;

  if (!examId) {
    await showConfirmToast('Please select an exam for auto assignment.', 'Action Required');
    return;
  }

  // ✅ NEW: Updated message to explicitly mention Professor Exclusion
  const userConfirmed = await showConfirmToast(
    "This will automatically assign faculty based on availability, daily limits (Max 2), and fairness.\n\nNOTE: Professors are EXCLUDED from auto-assignment.\n\nProceed?",
    "Start Auto-Assignment?"
  );

  if (!userConfirmed) {
    return; // User pressed Cancel
  }

  try {
    console.log('Starting auto assignment for exam:', examId);

    // Show loading
    const autoAssignBtn = document.getElementById('auto-assign-btn');
    const originalText = autoAssignBtn.innerHTML;
    autoAssignBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Analyzing & Assigning...';
    autoAssignBtn.disabled = true;

    // Backend API call
    const res = await fetch(`${API_BASE_URL}/admin/auto-assign`, {
      method: 'POST',
      headers: authHeaders(true),
      body: JSON.stringify({ examId })
    });

    const data = await res.json();

    if (res.status === 401) return handleUnauthorized();

    // Show modal with assignment log (Success or Failure details)
    showAutoAssignResultModal(data);

    // Refresh UI only if successful
    if (res.ok) {
      loadDutyAssignments();
      updateDutyStatistics();
      loadExamOptions();
      
      // Optional: Background toast
      if (typeof showToast === 'function') {
         showToast(`Processed: ${data.assignments?.length || 0} assigned.`, 'success');
      }
    } else {
      console.warn("Auto assign finished with warnings/errors", data);
    }

  } catch (err) {
    console.error('Error in auto assignment:', err);
    alert('System Error: ' + (err.message || err));
  } finally {
    // Reset button
    const autoAssignBtn = document.getElementById('auto-assign-btn');
    if (autoAssignBtn) {
      autoAssignBtn.innerHTML = '<i class="fas fa-cogs me-2"></i>Run Auto Assignment';
      autoAssignBtn.disabled = false;
    }
  }
}

/* =============================================================
   HELPER: AUTO-ASSIGN RESULT MODAL
   ============================================================= */
/* =============================================================
   HELPER: AUTO-ASSIGN RESULT MODAL
   ============================================================= */
function showAutoAssignResultModal(data) {
    // 1. Create Modal HTML dynamically if it doesn't exist
    if (!document.getElementById('autoAssignResultModal')) {
        const modalHtml = `
        <div class="modal fade" id="autoAssignResultModal" tabindex="-1">
            <div class="modal-dialog modal-lg modal-dialog-scrollable">
                <div class="modal-content">
                    <div class="modal-header bg-light">
                        <h5 class="modal-title"><i class="fas fa-magic me-2 text-primary"></i>Auto-Assignment Report</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <!-- 1. Summary Status -->
                        <div id="aa-summary-alert" class="alert"></div>

                        <!-- 2. Success Table -->
                        <h6 class="text-success border-bottom pb-2"><i class="fas fa-check-circle me-2"></i>Successfully Assigned</h6>
                        <div class="table-responsive mb-4">
                            <table class="table table-sm table-bordered table-striped align-middle">
                                <thead class="table-light">
                                    <tr>
                                        <th>Faculty Name</th>
                                        <th>Room</th>
                                        <th>Email</th>
                                    </tr>
                                </thead>
                                <tbody id="aa-success-body"></tbody>
                            </table>
                            <div id="aa-no-success" class="text-muted small fst-italic p-2 text-center">No new assignments created.</div>
                        </div>

                        <!-- 3. Skipped / Unavailable Log -->
                        <h6 class="text-warning border-bottom pb-2"><i class="fas fa-exclamation-triangle me-2"></i>Skipped / Unavailable</h6>
                        <div class="bg-light p-3 rounded border" style="max-height: 250px; overflow-y: auto;">
                            <ul id="aa-skipped-list" class="list-unstyled mb-0 small text-danger" style="line-height: 1.6;"></ul>
                            <div id="aa-no-skipped" class="text-muted small fst-italic text-center">No faculty were skipped.</div>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                    </div>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }

    const assignments = data.assignments || [];
    const skipped = data.skippedLog || [];

    // A. Configure Summary Alert
    const summaryEl = document.getElementById('aa-summary-alert');
    if (assignments.length > 0) {
        summaryEl.className = 'alert alert-success d-flex align-items-center';
        summaryEl.innerHTML = `<i class="fas fa-check-circle fa-2x me-3"></i><div><strong>Success!</strong><br>Assigned ${assignments.length} faculty members.</div>`;
    } else {
        summaryEl.className = 'alert alert-warning d-flex align-items-center';
        summaryEl.innerHTML = `<i class="fas fa-info-circle fa-2x me-3"></i><div><strong>Process Completed.</strong><br>${data.message || 'No assignments made.'}</div>`;
    }

    // B. Fill Success Table
    const successBody = document.getElementById('aa-success-body');
    const noSuccessMsg = document.getElementById('aa-no-success');
    
    if (assignments.length > 0) {
        successBody.innerHTML = assignments.map(a => `
            <tr>
                <td class="fw-bold">${a.faculty?.name || 'Unknown'}</td>
                <td><span class="badge bg-primary" style="font-size: 0.9em">${a.room}</span></td>
                <td class="text-muted small">${a.faculty?.email || '-'}</td>
            </tr>
        `).join('');
        successBody.parentElement.style.display = 'table';
        noSuccessMsg.style.display = 'none';
    } else {
        successBody.parentElement.style.display = 'none';
        noSuccessMsg.style.display = 'block';
    }

    // C. Fill Skipped List
    const skippedList = document.getElementById('aa-skipped-list');
    const noSkippedMsg = document.getElementById('aa-no-skipped');

    if (skipped.length > 0) {
        skippedList.innerHTML = skipped.map(s => `
            <li class="mb-1 border-bottom pb-1 border-light">
                <i class="fas fa-times-circle me-2"></i>${s}
            </li>`).join('');
        skippedList.parentElement.style.display = 'block';
        noSkippedMsg.style.display = 'none';
    } else {
        skippedList.parentElement.style.display = 'none';
        noSkippedMsg.style.display = 'block';
    }

    // D. Show Modal
    const modal = new bootstrap.Modal(document.getElementById('autoAssignResultModal'));
    modal.show();
}

// Enhanced smart auto assignment that considers existing assignments
async function performSmartAutoAssignment(exam, availableFaculty, availableRooms, existingAssignments, remainingRequired) {
  console.log('Performing smart auto assignment for remaining slots...', {
    availableFaculty: availableFaculty.length,
    availableRooms: availableRooms.length,
    existingAssignments: existingAssignments.length,
    remainingRequired
  });

  const newAssignments = [];

  // Analyze current room assignments
  const roomAssignments = {};
  existingAssignments.forEach(assignment => {
    const room = assignment.room;
    if (!roomAssignments[room]) {
      roomAssignments[room] = [];
    }
    roomAssignments[room].push(assignment.faculty);
  });

  console.log('Current room assignments:', roomAssignments);

  // Shuffle faculty for fair distribution
  const shuffledFaculty = [...availableFaculty].sort(() => Math.random() - 0.5);

  // Strategy: Try to fill rooms evenly first
  let assignmentsMade = 0;
  let facultyIndex = 0;

  while (assignmentsMade < remainingRequired && facultyIndex < shuffledFaculty.length) {
    const faculty = shuffledFaculty[facultyIndex];

    // Find the best room for this faculty (room with least assignments)
    let bestRoom = null;
    let minAssignments = Infinity;

    availableRooms.forEach(room => {
      const roomNumber = room.roomNumber || room;
      const currentRoomAssignments = roomAssignments[roomNumber] ? roomAssignments[roomNumber].length : 0;
      const roomCapacity = room.capacity || 2; // Default capacity of 2 invigilators per room

      // Check if room has capacity and has fewer assignments than others
      if (currentRoomAssignments < roomCapacity && currentRoomAssignments < minAssignments) {
        bestRoom = roomNumber;
        minAssignments = currentRoomAssignments;
      }
    });

    // If no room found with capacity, use round-robin as fallback
    if (!bestRoom) {
      bestRoom = availableRooms[assignmentsMade % availableRooms.length].roomNumber ||
        availableRooms[assignmentsMade % availableRooms.length];
    }

    // Create assignment
    newAssignments.push({
      facultyId: faculty._id,
      facultyName: faculty.name,
      department: faculty.department,
      room: bestRoom,
      date: exam.date,
      startTime: exam.startTime,
      endTime: exam.endTime,
      examId: exam._id
    });

    // Update room assignments tracking
    if (!roomAssignments[bestRoom]) {
      roomAssignments[bestRoom] = [];
    }
    roomAssignments[bestRoom].push(faculty);

    assignmentsMade++;
    facultyIndex++;
  }

  console.log('New assignments created:', newAssignments);
  return newAssignments;
}


// Enhanced assignment preview that shows existing + new assignments
async function showAssignmentPreview(newAssignments, exam, existingAssignments) {
  return new Promise((resolve) => {
    const totalRequired = exam.totalInvigilatorsRequired || 0;
    const currentTotal = existingAssignments.length + newAssignments.length;

    // Create preview modal
    const modalHtml = `
      <div class="modal fade" id="assignmentPreviewModal" tabindex="-1">
        <div class="modal-dialog modal-lg">
          <div class="modal-content">
            <div class="modal-header">
              <h5 class="modal-title">
                <i class="fas fa-eye me-2"></i>Assignment Preview - ${exam.examName}
              </h5>
              <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
            </div>
            <div class="modal-body">
              <div class="alert alert-info">
                <i class="fas fa-info-circle me-2"></i>
                <strong>Assignment Summary:</strong><br>
                • Required: ${totalRequired} invigilators<br>
                • Already assigned: ${existingAssignments.length} invigilators<br>
                • New assignments: ${newAssignments.length} invigilators<br>
                • After this: ${currentTotal}/${totalRequired} assigned
              </div>
              
              ${existingAssignments.length > 0 ? `
              <div class="mb-4">
                <h6>Existing Assignments:</h6>
                <div class="table-responsive">
                  <table class="table table-sm table-hover">
                    <thead class="table-light">
                      <tr>
                        <th>Faculty</th>
                        <th>Room</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${existingAssignments.map(assignment => `
                        <tr>
                          <td>${assignment.faculty.name}</td>
                          <td><span class="badge bg-secondary">${assignment.room}</span></td>
                          <td><span class="badge bg-success">Already Assigned</span></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
              ` : ''}
              
              <div class="mb-3">
                <h6>New Assignments:</h6>
                <div class="table-responsive">
                  <table class="table table-sm table-hover">
                    <thead class="table-light">
                      <tr>
                        <th>Faculty</th>
                        <th>Room</th>
                        <th>Department</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${newAssignments.map(assignment => `
                        <tr>
                          <td>${assignment.facultyName}</td>
                          <td><span class="badge bg-primary">${assignment.room}</span></td>
                          <td>${assignment.department || 'N/A'}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              </div>
              
              <div class="mt-3">
                <strong>Final Room Distribution:</strong>
                ${getEnhancedRoomDistributionSummary(existingAssignments, newAssignments)}
              </div>
            </div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
              <button type="button" class="btn btn-success" id="confirmAssignmentsBtn">
                <i class="fas fa-check me-2"></i>Confirm ${newAssignments.length} New Assignments
              </button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Remove existing modal if any
    const existingModal = document.getElementById('assignmentPreviewModal');
    if (existingModal) existingModal.remove();

    // Add modal to DOM
    document.body.insertAdjacentHTML('beforeend', modalHtml);

    // Set up event listeners
    const modalElement = document.getElementById('assignmentPreviewModal');
    const confirmBtn = document.getElementById('confirmAssignmentsBtn');

    const modal = new bootstrap.Modal(modalElement);

    confirmBtn.onclick = () => {
      modal.hide();
      resolve(true);
    };

    modalElement.addEventListener('hidden.bs.modal', () => {
      resolve(false);
      setTimeout(() => modalElement.remove(), 300);
    });

    modal.show();
  });
}

// Enhanced room distribution summary
function getEnhancedRoomDistributionSummary(existingAssignments, newAssignments) {
  const roomCounts = {};

  // Count existing assignments
  existingAssignments.forEach(assignment => {
    roomCounts[assignment.room] = (roomCounts[assignment.room] || 0) + 1;
  });

  // Count new assignments
  newAssignments.forEach(assignment => {
    roomCounts[assignment.room] = (roomCounts[assignment.room] || 0) + 1;
  });

  return Object.entries(roomCounts).map(([room, count]) =>
    `<span class="badge bg-light text-dark me-2 mb-1">${room}: ${count} faculty</span>`
  ).join('');
}
// Enhanced editDuty function
async function editDuty(dutyId) {
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/duty-assignments/${dutyId}`, {
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error('Failed to fetch duty assignment');

    const assignment = await res.json();

    // For now, just show an alert with assignment details
    // In a real implementation, you'd open a modal to edit
    alert(`Edit Duty Assignment:\n\nExam: ${assignment.exam?.examName || 'N/A'}\nFaculty: ${assignment.faculty?.name || 'N/A'}\nRoom: ${assignment.room}\nDate: ${assignment.date}\nTime: ${assignment.startTime} - ${assignment.endTime}\n\nEdit functionality would open a modal in a full implementation.`);

  } catch (err) {
    console.error('Error editing duty:', err);
    alert('Error loading duty assignment: ' + err.message);
  }
}

// Enhanced deleteDuty function
async function deleteDuty(dutyId) {
  if (!checkAuthentication()) return;

  if (!confirm('Are you sure you want to delete this duty assignment?')) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/duty-assignments/${dutyId}`, {
      method: 'DELETE',
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || 'Delete failed');
    }

    showToast('Duty assignment deleted successfully', 'success');

    // Reload duty assignments and statistics
    if (typeof loadDutyAssignments === 'function') {
      loadDutyAssignments();
    }
    if (typeof updateDutyStatistics === 'function') {
      updateDutyStatistics();
    }

  } catch (err) {
    console.error('Error deleting duty:', err);
    showToast('Error deleting duty assignment: ' + err.message, 'error');
  }
}

/* ==================== UPDATED EXAM EDIT (BLOCK → FLOOR → ROOMS SUPPORT) ==================== */
async function editExam(examId) {
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/exams/${examId}`, {
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error('Failed to fetch exam');

    const exam = await res.json();
    currentEditExamId = exam._id;

    // Change modal title
    document.getElementById('examModalTitle').textContent = "Edit Exam";

    // STEP 1 → load buildings BEFORE assigning block/floor/rooms
    await loadBuildingsForExamForm();

    // STEP 2 → fill basic exam fields
    
    // ✅ NEW: Populate Name Fields Logic
    const standardOptions = ["1st Internal", "2nd Internal", "SEE"];
    const selectEl = document.getElementById("exam-name-select");
    const customInput = document.getElementById("exam-name-custom");

    if (standardOptions.includes(exam.examName)) {
        // Standard Name
        selectEl.value = exam.examName;
        customInput.style.display = 'none';
        customInput.value = '';
    } else {
        // Custom Name
        selectEl.value = 'Others';
        customInput.style.display = 'block';
        customInput.value = exam.examName;
    }

    document.getElementById("exam-semester").value = exam.semester || "";
    document.getElementById("exam-subject").value = exam.subject || "";
    document.getElementById("exam-department").value = exam.department || "";
    document.getElementById("exam-start-time").value = exam.startTime || "";
    document.getElementById("exam-end-time").value = exam.endTime || "";
    document.getElementById("exam-total-invigilators").value =
      exam.totalInvigilatorsRequired || 0;

    // Convert date → YYYY-MM-DD
    if (exam.date) {
      const d = new Date(exam.date);
      document.getElementById("exam-date").value = d.toISOString().split("T")[0];
    }

    // STEP 3 → Set BLOCK
    const blockSelect = document.getElementById("exam-block");
    const floorSelect = document.getElementById("exam-floor");
    const roomsSelect = document.getElementById("exam-rooms");

    if (exam.block) {
      blockSelect.value = exam.block;
      await onBlockChange();     // Load floors for that block
    }

    // STEP 4 → Set FLOOR
    if (exam.floor !== undefined && exam.floor !== null) {
      floorSelect.value = String(exam.floor);
      await onFloorChange();     // Load rooms for that floor
    }

    // STEP 5 → Select rooms in multi-select
    if (exam.rooms && exam.rooms.length > 0) {
      const examRooms = exam.rooms.map(r => r.roomNumber || r);

      Array.from(roomsSelect.options).forEach(opt => {
        opt.selected = examRooms.includes(opt.value);
      });
    }

    // Finally show modal
    const modal = new bootstrap.Modal(document.getElementById("addExamModal"));
    modal.show();

  } catch (err) {
    console.error("Edit Exam Error:", err);
    alert("Error loading exam: " + err.message);
  }
}
async function deleteExam(examId) {
  // ✅ Use Custom Confirm Toast instead of window.confirm
  const confirmed = await showConfirmToast(
      "Are you sure you want to delete this exam? This will remove all related duty assignments.",
      "Delete Exam?"
  );

  if (!confirmed) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/exams/${examId}`, { 
        method: 'DELETE', 
        headers: authHeaders(false) 
    });

    if (res.status === 401) return handleUnauthorized();
    
    const data = await res.json();
    
    if (!res.ok) {
        throw new Error(data.message || 'Delete failed');
    }

    // ✅ Success Toast
    showToast('Exam deleted successfully.', 'success');
    loadExamList();

  } catch (err) {
    console.error(err);
    // ✅ Error Toast
    showToast('Error deleting exam: ' + err.message, 'error');
  }
}
// Fetch buildings from backend (cached)
async function loadBuildingsForExamForm() {
  try {
    if (!checkAuthentication()) return;

    if (!BUILDING_CACHE.length) {
      const res = await fetch(`${API_BASE_URL}/admin/buildings`, { headers: authHeaders(false) });
      if (res.status === 401) return handleUnauthorized();
      if (!res.ok) throw new Error('Failed to load buildings');
      BUILDING_CACHE = await res.json();
    }

    populateBlockDropdown();
  } catch (err) {
    console.error('Error loading buildings:', err);
  }
}


// =============================================
// SAFE Exam Modal Initialization
// =============================================
function prepareExamModal() {
  console.log("Preparing exam modal...");

  // 1️⃣ Reset form safely
  resetExamForm();

  // 2️⃣ Load buildings (async)
  loadBuildingsForExamForm();

  // 3️⃣ Fix: Remove leftover modals before creating new one
  const modalEl = document.getElementById("addExamModal");

  // Ensure no broken modal backdrop remains
  document.querySelectorAll(".modal-backdrop").forEach(e => e.remove());

  modalEl.classList.remove("show");
  modalEl.style.display = "none";

  // 4️⃣ Now create new Bootstrap modal safely
  const modal = new bootstrap.Modal(modalEl, {
    backdrop: 'static',   // prevents clicking outside from freezing UI
    keyboard: true        // ESC works
  });

  modal.show();
}


function populateBlockDropdown() {
  const blockSelect = document.getElementById('exam-block');
  if (!blockSelect) return;

  // Keep current selection if editing
  const currentValue = blockSelect.value;

  blockSelect.innerHTML = '<option value="">Select block...</option>';
  BUILDING_CACHE.forEach(b => {
    const opt = document.createElement('option');
    opt.value = b.block;             // e.g. "Mechanical"
    opt.textContent = b.block;       // label
    blockSelect.appendChild(opt);
  });

  if (currentValue) {
    blockSelect.value = currentValue;
    onBlockChange();   // refresh floors
  }

  // Attach change handlers once
  blockSelect.onchange = onBlockChange;
  const floorSelect = document.getElementById('exam-floor');
  if (floorSelect) floorSelect.onchange = onFloorChange;
}

function resetBlockFloorRoomFields() {
  const blockSelect = document.getElementById('exam-block');
  const floorSelect = document.getElementById('exam-floor');
  const roomsSelect = document.getElementById('exam-rooms');

  if (blockSelect) blockSelect.value = '';
  if (floorSelect) floorSelect.innerHTML = '<option value="">Select block first</option>';
  if (roomsSelect) roomsSelect.innerHTML = '';
}

function onBlockChange() {
  const blockSelect = document.getElementById('exam-block');
  const floorSelect = document.getElementById('exam-floor');
  const roomsSelect = document.getElementById('exam-rooms');
  if (!blockSelect || !floorSelect || !roomsSelect) return;

  const selectedBlock = blockSelect.value;
  const building = BUILDING_CACHE.find(b => b.block === selectedBlock);

  roomsSelect.innerHTML = ''; // clear rooms

  if (!building) {
    floorSelect.innerHTML = '<option value="">No floors</option>';
    return;
  }

  floorSelect.innerHTML = '<option value="">Select floor...</option>';
  (building.floors || []).forEach(f => {
    const opt = document.createElement('option');
    opt.value = f.number;           // numeric value
    opt.textContent = f.label || `Floor ${f.number}`;
    floorSelect.appendChild(opt);
  });
}

function onFloorChange() {
  const blockSelect = document.getElementById('exam-block');
  const floorSelect = document.getElementById('exam-floor');
  const roomsSelect = document.getElementById('exam-rooms');
  if (!blockSelect || !floorSelect || !roomsSelect) return;

  const block = blockSelect.value;
  const floorNumber = parseInt(floorSelect.value, 10);

  const building = BUILDING_CACHE.find(b => b.block === block);
  if (!building) {
    roomsSelect.innerHTML = '';
    return;
  }

  const floor = (building.floors || []).find(f => f.number === floorNumber);
  if (!floor) {
    roomsSelect.innerHTML = '';
    return;
  }

  roomsSelect.innerHTML = '';
  (floor.rooms || []).forEach(r => {
    const opt = document.createElement('option');
    opt.value = r.roomNumber;        // e.g., "LH03"
    opt.textContent = `${r.roomNumber}${r.capacity ? ` (Cap: ${r.capacity})` : ''}`;
    roomsSelect.appendChild(opt);
  });
}
/* ===================================================
   SAVE EXAM (With Room count == Invigilator count check)
   =================================================== */
async function handleSaveExam() {
  if (!checkAuthentication()) return;

  const btn = document.getElementById('save-exam-btn');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Saving...`;
  }

  try {
    // 1. Determine Exam Name
    const selectValue = document.getElementById('exam-name-select').value;
    let examName = selectValue;
    if (selectValue === 'Others') {
        examName = document.getElementById('exam-name-custom').value.trim();
    }

    // 2. Get Form Values
    const semester = document.getElementById('exam-semester').value;
    const subject = document.getElementById('exam-subject').value.trim();
    const department = document.getElementById('exam-department').value.trim();
    const date = document.getElementById('exam-date').value;
    const startTime = document.getElementById('exam-start-time').value;
    const endTime = document.getElementById('exam-end-time').value;
    const totalInv = parseInt(document.getElementById('exam-total-invigilators').value || '0', 10);

    const block = document.getElementById('exam-block').value;
    const floor = document.getElementById('exam-floor').value;
    const roomsSelect = document.getElementById('exam-rooms');

    // 3. Basic Field Validation
    if (!examName || !semester || !subject || !department || !date || !startTime || !endTime || !block || !floor) {
      showToast('Please fill in all required fields.', 'warning');
      return; // Stop execution
    }

    // 4. Get Selected Rooms
    const selectedRoomOptions = Array.from(roomsSelect ? roomsSelect.selectedOptions : []);
    const totalSelectedRooms = selectedRoomOptions.length;

    // =========================================================
    // ⚠️ NEW: VALIDATE ROOM COUNT vs INVIGILATOR COUNT
    // =========================================================
    if (totalSelectedRooms !== totalInv) {
        showToast(
            `Mismatch Error: You selected ${totalSelectedRooms} rooms, but set "Total Invigilators" to ${totalInv}. They must match.`, 
            'error'
        );
        return; // Stop execution
    }
    // =========================================================

    // 5. Build Room Objects
    const building = BUILDING_CACHE.find(b => b.block === block);
    const floorObj = building?.floors?.find(f => f.number === Number(floor));

    const rooms = selectedRoomOptions.map(o => {
      const roomDB = floorObj?.rooms?.find(r => r.roomNumber === o.value);
      return {
        roomNumber: o.value,
        capacity: roomDB?.capacity || null
      };
    });

    const payload = {
      examName,
      semester,
      subject,
      department,
      block,
      floor: Number(floor),
      date,
      startTime,
      endTime,
      rooms,
      totalInvigilatorsRequired: totalInv
    };

    // 6. Send to Backend
    let method = 'POST';
    let url = `${API_BASE_URL}/admin/exams`;

    if (currentEditExamId) {
      method = 'PUT';
      url = `${API_BASE_URL}/admin/exams/${currentEditExamId}`;
    }

    const res = await fetch(url, {
      method,
      headers: authHeaders(true),
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.message || 'Failed to save exam');
    }

    // 7. Success
    const modalEl = document.getElementById('addExamModal');
    const modal = bootstrap.Modal.getInstance(modalEl);
    if (modal) modal.hide();

    displayExamManagement();

    showToast(
        currentEditExamId ? 'Exam updated successfully!' : 'Exam created successfully!', 
        'success'
    );

  } catch (err) {
    console.error(err);
    showToast(err.message, 'error');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i class="fas fa-save me-2"></i>Save Exam`;
    }
  }
}

function resetExamForm() {
  currentEditExamId = null;

  const form = document.getElementById('exam-form');
  if (form) form.reset();

  // ✅ NEW: Reset Custom Input Visibility
  const customInput = document.getElementById('exam-name-custom');
  if(customInput) {
      customInput.style.display = 'none';
      customInput.required = false;
  }
  // Reset Dropdown to default
  const selectEl = document.getElementById('exam-name-select');
  if(selectEl) selectEl.value = "";


  const roomsSelect = document.getElementById('exam-rooms');
  if (roomsSelect) roomsSelect.innerHTML = '';

  const floorSelect = document.getElementById('exam-floor');
  if (floorSelect) floorSelect.innerHTML = '<option value="">Select block first</option>';

  const blockSelect = document.getElementById('exam-block');
  if (blockSelect) blockSelect.value = '';

  const title = document.getElementById('examModalTitle');
  if (title) title.textContent = 'Add Exam';
}

// Helper: Toggle Custom Exam Name Input
function toggleCustomExamInput() {
    const select = document.getElementById('exam-name-select');
    const customInput = document.getElementById('exam-name-custom');

    if (!select || !customInput) return;

    if (select.value === 'Others') {
        customInput.style.display = 'block';
        customInput.required = true;
        customInput.focus();
    } else {
        customInput.style.display = 'none';
        customInput.required = false;
        customInput.value = '';
    }
}

async function handleSaveFaculty(e) {
  // ✅ 1. Prevent default form submission
  e.preventDefault(); 

  const name = document.getElementById('faculty-name').value.trim();
  const email = document.getElementById('faculty-email').value.trim();
  const password = document.getElementById('faculty-password').value;
  const department = document.getElementById('faculty-department').value.trim();
  const designation = document.getElementById('faculty-designation').value;

  // ❌ REMOVED employeeId from validation (It is auto-generated)
  if (!name || !email || !department || !designation) {
    showToast("Please fill in all required fields.", "error");
    return;
  }

  // ✅ Construct Payload (Excluding employeeId initially)
  const payload = { name, email, department, designation };

  if (password) payload.password = password;

  // UI Loading State
  const btn = document.getElementById('save-faculty-btn');
  const originalText = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Saving...';

  try {
    let res;

    if (currentEditFacultyId) {
      // ✅ EDIT MODE: We don't change employeeId, so no need to send it
      if (!password) delete payload.password;
      
      res = await fetch(`${API_BASE_URL}/admin/faculty/${currentEditFacultyId}`, {
        method: 'PUT',
        headers: authHeaders(true),
        body: JSON.stringify(payload)
      });
    } else {
      // ✅ CREATE MODE: Backend handles Employee ID generation
      res = await fetch(`${API_BASE_URL}/admin/faculty`, {
        method: 'POST',
        headers: authHeaders(true),
        body: JSON.stringify(payload)
      });
    }

    if (res.status === 401) return handleUnauthorized();
    const data = await res.json();
    
    if (!res.ok) throw new Error(data.message || 'Save failed');

    // Success
    bootstrap.Modal.getInstance(document.getElementById('addFacultyModal')).hide();
    resetFacultyForm();
    loadFacultyList();
    
    // Show ID in success message if available
    const idMsg = data.faculty?.employeeId ? ` (${data.faculty.employeeId})` : '';
    showToast(currentEditFacultyId ? 'Faculty updated successfully' : `Faculty added successfully${idMsg}`, 'success');

  } catch (err) {
    console.error(err);
    showToast('Error: ' + (err.message || err), 'error');
  } finally {
    // Reset Button
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}


async function resetFacultyForm() {
  const form = document.getElementById('add-faculty-form');
  if (form) form.reset();

  currentEditFacultyId = null;

  document.querySelector('#addFacultyModal .modal-title').textContent = 'Add Faculty Member';
  document.getElementById('save-faculty-btn').textContent = 'Save Faculty';

  const emailField = document.getElementById('faculty-email');
  if (emailField) emailField.disabled = false;

  const idField = document.getElementById('faculty-employee-id');
  if (idField) {
      idField.value = 'Loading...';
      idField.disabled = true; 
      
      // ✅ Fetch the next ID immediately
      try {
        const res = await fetch(`${API_BASE_URL}/admin/faculty/preview-id`, { 
            headers: authHeaders(false) 
        });
        if(res.ok) {
            const data = await res.json();
            idField.value = data.employeeId;
        } else {
            idField.value = 'FAC???';
        }
      } catch(e) {
          console.error(e);
          idField.value = 'Error';
      }
  }

  const desigSelect = document.getElementById('faculty-designation');
  if (desigSelect) desigSelect.value = 'Assistant Professor';
}


/* ==================== AUTH / UTIL ==================== */
function handleUnauthorized() {
  alert('Your session has expired. Please login again.');
  handleLogout();
}

function handleLogout() {
  localStorage.removeItem('userToken');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userData');
  window.location.href = 'index.html';
}

function showError(message) {
  document.querySelectorAll('.alert.alert-danger').forEach(a => a.remove());
  const err = document.createElement('div');
  err.className = 'alert alert-danger alert-dismissible fade show';
  err.innerHTML = `<i class="fas fa-exclamation-triangle me-2"></i>${message}
    <button type="button" class="btn-close" data-bs-dismiss="alert"></button>`;
  document.querySelector('.main-content')?.prepend(err);
  setTimeout(() => err.remove(), 5000);
}

/* ==================== FACULTY CRUD FUNCTIONS ==================== */
async function editFaculty(facultyId) {
  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/faculty/${facultyId}`, {
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) throw new Error('Failed to fetch faculty data');

    const faculty = await res.json();

    // Populate Fields
    document.getElementById('faculty-name').value = faculty.name || '';
    document.getElementById('faculty-email').value = faculty.email || '';
    document.getElementById('faculty-email').disabled = true; // Prevent email edit
    
    // ✅ SHOW THE ID (Read-only)
    document.getElementById('faculty-employee-id').value = faculty.employeeId || '';
    
    document.getElementById('faculty-department').value = faculty.department || '';
    
    // Set Designation
    const desigSelect = document.getElementById('faculty-designation');
    if (desigSelect) desigSelect.value = faculty.designation || 'Assistant Professor';

    document.getElementById('faculty-password').value = '';

    // Update UI Titles
    document.querySelector('#addFacultyModal .modal-title').textContent = 'Edit Faculty Member';
    document.getElementById('save-faculty-btn').textContent = 'Update Faculty';

    currentEditFacultyId = facultyId;

    new bootstrap.Modal(document.getElementById('addFacultyModal')).show();

  } catch (err) {
    console.error('Error editing faculty:', err);
    showToast('Error loading faculty data: ' + err.message, 'error');
  }
}

async function deleteFaculty(facultyId) {
  if (!checkAuthentication()) return;

  if (!confirm(
    'Are you sure you want to delete this faculty?\n\n' +
    '• Their account will be removed\n' +
    '• All their duty assignments will be deleted\n' +
    '• This action cannot be undone!'
  )) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/faculty/${facultyId}`, {
      method: 'DELETE',
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();

    const data = await res.json();

    if (!res.ok) throw new Error(data.message || 'Failed to delete faculty');

    showToast('Faculty deleted successfully!', 'success');
    loadFacultyList();

  } catch (err) {
    console.error('Error deleting faculty:', err);
    showToast('Error deleting faculty: ' + (err.message || err), 'error');
  }
}

// Email validation helper
function isValidEmail(email) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

// 1. Show the Availability Modal
async function showAvailabilityModal() {
    if (!checkAuthentication()) return;

    // Create Modal HTML dynamically if it doesn't exist
    if (!document.getElementById('availabilityModal')) {
        const modalHtml = `
        <div class="modal fade" id="availabilityModal" tabindex="-1">
            <div class="modal-dialog modal-lg modal-dialog-scrollable">
                <div class="modal-content">
                    <div class="modal-header bg-info text-white">
                        <h5 class="modal-title"><i class="fas fa-calendar-alt me-2"></i>Faculty Availability Overview</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                        <!-- Search in Modal -->
                        <div class="input-group mb-3">
                            <span class="input-group-text"><i class="fas fa-search"></i></span>
                            <input type="text" class="form-control" id="avail-modal-search" 
                                   placeholder="Search faculty or department..." onkeyup="filterAvailabilityTable()">
                        </div>

                        <!-- Data Table -->
                        <div class="table-responsive">
                            <table class="table table-hover table-bordered">
                                <thead class="table-light">
                                    <tr>
                                        <th>Faculty Name</th>
                                        <th>Department</th>
                                        <th>Global Status</th>
                                        <th>Specific Unavailable Dates (Upcoming)</th>
                                    </tr>
                                </thead>
                                <tbody id="availability-modal-body">
                                    <tr><td colspan="4" class="text-center">Loading...</td></tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                    </div>
                </div>
            </div>
        </div>`;
        document.body.insertAdjacentHTML('beforeend', modalHtml);
    }

    const modal = new bootstrap.Modal(document.getElementById('availabilityModal'));
    modal.show();

    // Fetch and Render Data
    await loadAvailabilityData();
}

// 2. Fetch and Render Data (Debug & Fix Version)
async function loadAvailabilityData() {
    try {
        console.log("Fetching faculty availability...");
        const res = await fetch(`${API_BASE_URL}/admin/faculty`, { headers: authHeaders(false) });
        if (!res.ok) throw new Error("Failed to load faculty");
        
        const facultyList = await res.json();
        
        const tbody = document.getElementById('availability-modal-body');
        
        if (facultyList.length === 0) {
            tbody.innerHTML = `<tr><td colspan="4" class="text-center">No faculty found</td></tr>`;
            return;
        }

        // 1. Get Today at Midnight (Local Time)
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        tbody.innerHTML = facultyList.map(f => {
            // 🔍 DEBUG: Check Harish's data specifically
            if (f.name.toLowerCase().includes('harish')) {
                console.log(`[DEBUG] Data for ${f.name}:`, f.unavailableDates);
            }

            const rawDates = f.unavailableDates || [];

            // 2. Filter & Sort Logic
            const futureDates = rawDates
                .map(d => {
                    // Convert DB string to Date Object
                    const dateObj = new Date(d);
                    // Reset time to midnight to ignore timezone offsets/time parts
                    dateObj.setHours(0, 0, 0, 0); 
                    return dateObj;
                })
                .filter(d => d.getTime() >= today.getTime()) // Check if date is today or future
                .sort((a, b) => a - b);

            // 3. Generate Badges
            const dateBadges = futureDates.length > 0 
                ? futureDates.map(d => `<span class="badge bg-danger me-1">${d.toLocaleDateString()}</span>`).join(' ')
                : `<span class="text-muted small">No specific dates blocked</span>`;

            const statusBadge = f.isAvailable 
                ? `<span class="badge bg-success">Available</span>` 
                : `<span class="badge bg-secondary">Global Unavailable</span>`;

            return `
                <tr>
                    <td class="fw-bold">${f.name}</td>
                    <td>${f.department || '-'}</td>
                    <td>${statusBadge}</td>
                    <td>${dateBadges}</td>
                </tr>
            `;
        }).join('');

    } catch (err) {
        console.error("Load Availability Error:", err);
        document.getElementById('availability-modal-body').innerHTML = 
            `<tr><td colspan="4" class="text-danger text-center">Error loading data</td></tr>`;
    }
}
// 3. Search Logic inside Modal
function filterAvailabilityTable() {
    const input = document.getElementById('avail-modal-search');
    const filter = input.value.toLowerCase();
    const tbody = document.getElementById('availability-modal-body');
    const rows = tbody.getElementsByTagName('tr');

    for (let i = 0; i < rows.length; i++) {
        // Cells: 0=Name, 1=Dept
        const nameCell = rows[i].getElementsByTagName("td")[0];
        const deptCell = rows[i].getElementsByTagName("td")[1];
        
        if (nameCell || deptCell) {
            const nameText = nameCell.textContent || nameCell.innerText;
            const deptText = deptCell.textContent || deptCell.innerText;

            if (nameText.toLowerCase().indexOf(filter) > -1 || deptText.toLowerCase().indexOf(filter) > -1) {
                rows[i].style.display = "";
            } else {
                rows[i].style.display = "none";
            }
        }       
    }
}



/*
async function showSubstitutionRequests() {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/substitution-requests`, {
      headers: authHeaders(false)
    });
    const requests = await res.json();

    if (!Array.isArray(requests) || requests.length === 0) {
      alert('No pending substitution requests');
      return;
    }

    const req = requests[0]; // process one at a time for now

    document.getElementById("subFaculty").textContent = req.faculty?.name || 'Unknown';
    document.getElementById("subExam").textContent = req.exam?.examName || 'Unknown';
    document.getElementById("subReason").textContent = req.substitutionRequest.reason || 'None';

    // Fetch available faculty for replacement
    const facRes = await fetch(`${API_BASE_URL}/admin/faculty`, {
      headers: authHeaders(false)
    });
    const allFaculty = await facRes.json();

    const select = document.getElementById("replacementFaculty");
    select.innerHTML = '<option value="">Select Replacement Faculty</option>';
    allFaculty.filter(f => f.isAvailable && f._id !== req.faculty._id)
      .forEach(f => {
        const opt = document.createElement("option");
        opt.value = f._id;
        opt.textContent = `${f.name} (${f.department})`;
        select.appendChild(opt);
      });

    const modal = new bootstrap.Modal(document.getElementById("subRequestModal"));
    modal.show();

    document.getElementById("approveSubBtn").onclick = () => handleSubRequest(req._id, "approve");
    document.getElementById("rejectSubBtn").onclick = () => handleSubRequest(req._id, "reject");

  } catch (err) {
    console.error(err);
    alert("Failed to load substitution requests");
  }
}
*/

async function handleSubRequest(dutyId, action) {
  const newFacultyId = document.getElementById("replacementFaculty").value;

  if (action === "approve" && !newFacultyId) {
    document.getElementById("subError").textContent = "Please select a replacement faculty";
    return;
  }

  try {
    const res = await fetch(`${API_BASE_URL}/admin/handle-substitution`, {
      method: "PUT",
      headers: authHeaders(true),
      body: JSON.stringify({ dutyId, action, newFacultyId })
    });

    const data = await res.json();
    alert(data.message);

    bootstrap.Modal.getInstance(document.getElementById("subRequestModal")).hide();
    loadDutyAssignments();
    updateDutyStatistics();

  } catch (err) {
    alert("Failed to process request");
  }
}

// Enhanced substitution management
async function loadSubstitutionRequests() {
  console.log("Loading substitution requests...");

  if (!checkAuthentication()) return;

  try {
    const res = await fetch(`${API_BASE_URL}/admin/substitution-requests`, {
      headers: authHeaders(false)
    });

    if (res.status === 401) return handleUnauthorized();
    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`HTTP ${res.status}: ${errorText}`);
    }

    const requests = await res.json();

    let modalElement = document.getElementById("substitutionModal");
    if (!modalElement) {
      const modalHTML = `
        <div class="modal fade" id="substitutionModal" tabindex="-1">
          <div class="modal-dialog modal-xl">
            <div class="modal-content">
              <div class="modal-header bg-warning">
                <h5 class="modal-title"><i class="fas fa-exchange-alt me-2"></i>Pending Substitution Requests</h5>
                <button class="btn-close" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body" id="substitutionContent"></div>
              <div class="modal-footer">
                <button class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
              </div>
            </div>
          </div>
        </div>`;
      document.body.insertAdjacentHTML("beforeend", modalHTML);
      modalElement = document.getElementById("substitutionModal");
    }

    const content = document.getElementById("substitutionContent");

    if (!Array.isArray(requests) || requests.length === 0) {
      content.innerHTML = `
        <div class="text-center py-4">
          <i class="fas fa-inbox fa-3x text-muted mb-3"></i>
          <h5>No Pending Substitution Requests</h5>
        </div>`;
    } else {
      let tableHTML = `
        <div class="table-responsive">
          <table class="table table-hover">
            <thead class="table-warning">
              <tr>
                <th>#</th>
                <th>Faculty</th>
                <th>Exam</th>
                <th>Date & Time</th>
                <th>Room</th>
                <th>Reason</th>
                <th>Requested On</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
      `;

      requests.forEach((req, index) => {
        const rId = req._id;
        const faculty = req.faculty?.name || "Unknown Faculty";
        const dept = req.faculty?.department || "";
        const exam = req.exam?.examName || "Unknown Exam";
        const date = req.date ? new Date(req.date).toLocaleDateString() : "N/A";
        const time = `${req.startTime} - ${req.endTime}`;
        const room = req.room || "N/A";
        const reason = req.substitutionRequest?.reason || "N/A";
        const requestedOn = req.substitutionRequest?.requestedAt
          ? new Date(req.substitutionRequest.requestedAt).toLocaleDateString()
          : "N/A";

        tableHTML += `
          <tr id="sub-row-${index}">
            <td>${index + 1}</td>
            <td><strong>${faculty}</strong><br><small>${dept}</small></td>
            <td><strong>${exam}</strong></td>
            <td>${date}<br><small>${time}</small></td>
            <td>${room}</td>
            <td>${reason}</td>
            <td>${requestedOn}</td>
            <td>
              <button class="btn btn-outline-success btn-sm" 
                onclick="showReplacementDropdown('${rId}', ${index})">
                <i class="fas fa-check"></i> Approve
              </button>

              <button class="btn btn-outline-danger btn-sm" 
                onclick="rejectSubstitution('${rId}')">
                <i class="fas fa-times"></i> Reject
              </button>
            </td>
          </tr>
        `;
      });

      tableHTML += "</tbody></table></div>";
      content.innerHTML = tableHTML;
    }

    new bootstrap.Modal(modalElement).show();

  } catch (err) {
    console.error("Error:", err);
    document.getElementById("substitutionContent").innerHTML = `
      <div class="alert alert-danger">${err.message}</div>`;
  }
}
function showReplacementDropdown(requestId, index) {
  document.querySelectorAll(".replacement-dropdown-row").forEach(e => e.remove());

  const row = document.getElementById("sub-row-" + index);

  row.insertAdjacentHTML("afterend", `
    <tr class="replacement-dropdown-row" id="dropdown-row-${index}">
      <td colspan="8">
        <label>Select Replacement Faculty</label>
        <select class="form-select" id="replacement-${requestId}">
          <option>Loading...</option>
        </select>

        <div class="mt-2">
          <button class="btn btn-success btn-sm"
            onclick="confirmApprove('${requestId}', ${index})">
            Confirm
          </button>

          <button class="btn btn-secondary btn-sm"
            onclick="closeDropdown(${index})">
            Cancel
          </button>
        </div>
      </td>
    </tr>
  `);

  loadAvailableFaculty(requestId);
}


async function loadAvailableFaculty(requestId) {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/faculty`, {
      headers: authHeaders(false)
    });

    const list = await res.json();
    const dropdown = document.getElementById(`replacement-${requestId}`);
    dropdown.innerHTML = `<option value="">Select faculty</option>`;

    list.filter(f => f.isAvailable).forEach(f => {
      dropdown.innerHTML += `<option value="${f._id}">${f.name} (${f.department})</option>`;
    });

  } catch (e) {
    alert("Error loading faculty");
  }
}

async function confirmApprove(requestId, index) {
  const newFacultyId = document.getElementById(`replacement-${requestId}`).value;

  if (!newFacultyId) {
    alert("Select a faculty member.");
    return;
  }

  // Find the button to show loading state (Optional but good UX)
  // const btn = document.querySelector(...) 

  try {
    const res = await fetch(`${API_BASE_URL}/admin/handle-substitution`, {
      method: "PUT",
      headers: authHeaders(true),
      body: JSON.stringify({
        dutyId: requestId,
        action: "approve",
        newFacultyId
      })
    });

    const data = await res.json();

    // 🛑 STOP IF ERROR
    if (!res.ok) {
      alert("❌ Failed: " + data.message);
      return; // Do NOT reload table
    }

    // ✅ SUCCESS
    alert("✅ " + data.message);
    
    // Close the dropdown row
    closeDropdown(index); 
    
    // Refresh the table
    loadSubstitutionRequests();

  } catch (err) {
    console.error(err);
    alert("Network Error: " + err.message);
  }
}

function closeDropdown(index) {
  document.getElementById(`dropdown-row-${index}`)?.remove();
}



// Show approval modal with faculty selection
async function showApproveSubstitutionModal(dutyId, facultyName, examName) {
  try {
    console.log('Opening approval modal for duty:', dutyId);

    // Fetch available faculty
    const res = await fetch(`${API_BASE_URL}/admin/faculty`, {
      headers: authHeaders(false)
    });

    if (!res.ok) throw new Error('Failed to fetch faculty list');
    const allFaculty = await res.json();

    // Filter available faculty
    const availableFaculty = allFaculty.filter(f => f.isAvailable);

    if (availableFaculty.length === 0) {
      alert('No available faculty members found for substitution.');
      return;
    }

    // Create approval modal
    let modalElement = document.getElementById("approveSubstitutionModal");
    if (!modalElement) {
      const modalHTML = `
        <div class="modal fade" id="approveSubstitutionModal" tabindex="-1">
          <div class="modal-dialog">
            <div class="modal-content">
              <div class="modal-header">
                <h5 class="modal-title">
                  <i class="fas fa-user-check me-2"></i>Approve Substitution
                </h5>
                <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
              </div>
              <div class="modal-body">
                <p>Approving substitution request for:</p>
                <ul class="list-group mb-3">
                  <li class="list-group-item"><strong>Faculty:</strong> ${facultyName}</li>
                  <li class="list-group-item"><strong>Exam:</strong> ${examName}</li>
                </ul>
                <div class="mb-3">
                  <label for="replacementFacultySelect" class="form-label">Select Replacement Faculty:</label>
                  <select class="form-select" id="replacementFacultySelect">
                    <option value="">Choose a faculty member...</option>
                  </select>
                </div>
                <div id="approveSubError" class="text-danger small"></div>
              </div>
              <div class="modal-footer">
                <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                <button type="button" class="btn btn-success" id="confirmApproveSubBtn">
                  <i class="fas fa-check me-2"></i>Approve Substitution
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', modalHTML);
      modalElement = document.getElementById("approveSubstitutionModal");
    }

    // Populate faculty dropdown
    const select = document.getElementById("replacementFacultySelect");
    select.innerHTML = '<option value="">Choose a faculty member...</option>';
    availableFaculty.forEach(faculty => {
      const option = document.createElement("option");
      option.value = faculty._id;
      option.textContent = `${faculty.name} (${faculty.department || 'No Department'}) - ${faculty.employeeId || 'No ID'}`;
      select.appendChild(option);
    });

    // Clear previous error
    const errorElement = document.getElementById("approveSubError");
    if (errorElement) errorElement.textContent = "";

    // Set up confirm button
    const confirmBtn = document.getElementById("confirmApproveSubBtn");
    confirmBtn.onclick = () => approveSubstitution(dutyId);

    // Show modal
    const modal = new bootstrap.Modal(modalElement);
    modal.show();

  } catch (err) {
    console.error("Error setting up approval modal:", err);
    alert("Error loading faculty list: " + err.message);
  }
}


async function handleSubstitutionAction(dutyId, action) {
  const newFacultyId = action === 'approve'
    ? prompt("Enter replacement faculty ID (or leave blank to cancel):")
    : null;

  if (action === 'approve' && !newFacultyId) return alert("Approval cancelled.");

  try {
    const res = await fetch(`${API_BASE_URL}/admin/handle-substitution`, {
      method: "PUT",
      headers: authHeaders(true),
      body: JSON.stringify({ dutyId, action, newFacultyId })
    });

    if (res.status === 401) return handleUnauthorized();

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

    alert(data.message || "Action completed.");
    loadSubstitutionRequests();
  } catch (err) {
    console.error("Error handling substitution:", err);
    alert("Error updating substitution request: " + err.message);
  }
}

// Approve substitution
async function approveSubstitution(dutyId) {
  const replacementFacultyId = document.getElementById("replacementFacultySelect")?.value;

  if (!replacementFacultyId) {
    document.getElementById("approveSubError").textContent = "Please select a replacement faculty member.";
    return;
  }

  const confirmBtn = document.getElementById("confirmApproveSubBtn");
  const originalText = confirmBtn.innerHTML;

  try {
    // Show loading state
    confirmBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>Approving...';
    confirmBtn.disabled = true;

    const res = await fetch(`${API_BASE_URL}/admin/handle-substitution`, {
      method: "PUT",
      headers: authHeaders(true),
      body: JSON.stringify({
        dutyId,
        action: "approve",
        newFacultyId: replacementFacultyId
      })
    });

    if (res.status === 401) return handleUnauthorized();

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || `HTTP ${res.status}: Approval failed`);
    }

    // Success
    showToast(`Substitution approved successfully!`, 'success');

    // Close modals
    const approveModal = bootstrap.Modal.getInstance(document.getElementById("approveSubstitutionModal"));
    const mainModal = bootstrap.Modal.getInstance(document.getElementById("substitutionModal"));

    approveModal.hide();
    if (mainModal) mainModal.hide();

    // Refresh data
    setTimeout(() => {
      loadSubstitutionRequests();
      if (typeof loadDutyAssignments === 'function') loadDutyAssignments();
      if (typeof updateDutyStatistics === 'function') updateDutyStatistics();
    }, 500);

  } catch (err) {
    console.error("Error approving substitution:", err);
    document.getElementById("approveSubError").textContent = err.message || "Approval failed. Please try again.";
  } finally {
    // Reset button
    confirmBtn.innerHTML = originalText;
    confirmBtn.disabled = false;
  }
}
// Reject substitution
async function rejectSubstitution(dutyId) {
  if (!confirm("Are you sure you want to reject this substitution request?\n\nThe faculty member will be notified and must attend their original duty assignment.")) {
    return;
  }

  try {
    const res = await fetch(`${API_BASE_URL}/admin/handle-substitution`, {
      method: "PUT",
      headers: authHeaders(true),
      body: JSON.stringify({ dutyId, action: "reject" })
    });

    if (res.status === 401) return handleUnauthorized();

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.message || `HTTP ${res.status}: Rejection failed`);
    }

    // Success
    showToast("Substitution request rejected.", 'warning');

    // Refresh the modal content
    loadSubstitutionRequests();

    // Also refresh duty assignments
    if (typeof loadDutyAssignments === 'function') loadDutyAssignments();
    if (typeof updateDutyStatistics === 'function') updateDutyStatistics();

  } catch (err) {
    console.error("Error rejecting substitution:", err);
    showToast("Error rejecting substitution: " + (err.message || err), 'error');
  }
}

function showFacultyAssigned(examId) {
  const exam = window._examsCache?.find(e => e._id === examId);
  if (!exam || !exam.assignedFaculty || exam.assignedFaculty.length === 0) {
    alert("No faculty assigned for this exam yet.");
    return;
  }

  const list = exam.assignedFaculty.map(f =>
    `<li class="list-group-item d-flex justify-content-between align-items-center">
      <span>
        <strong>${f.name}</strong> 
        <small class="text-muted">(${f.department})</small>
      </span>
      <span class="badge bg-primary">${f.room || 'Room N/A'}</span>
    </li>`
  ).join('');

  const html = `
    <div class="modal fade" id="assignedFacultyModal" tabindex="-1">
      <div class="modal-dialog modal-md">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title">Faculty Assigned</h5>
            <button class="btn-close" data-bs-dismiss="modal"></button>
          </div>
          <div class="modal-body">
            <ul class="list-group">${list}</ul>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML('beforeend', html);
  const modal = new bootstrap.Modal(document.getElementById('assignedFacultyModal'));
  modal.show();

  setTimeout(() => document.getElementById('assignedFacultyModal')?.remove(), 8000);
}


// ===== FIX SCROLL ISSUE AFTER MODAL CLOSE =====
document.addEventListener('hidden.bs.modal', function () {
  document.body.classList.remove('modal-open');

  // Remove leftover backdrop manually
  const backdrops = document.querySelectorAll('.modal-backdrop');
  backdrops.forEach(b => b.remove());

  // Restore scroll
  document.body.style.overflow = 'auto';
});
setTimeout(() => {
  document.body.classList.remove('modal-open');
  document.body.style.overflow = 'auto';
}, 300);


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
            setTimeout(() => overlay.remove(), 200); // Wait for animation
        }

        btnConfirm.addEventListener('click', () => {
            cleanup();
            resolve(true); // ✅ User clicked OK
        });

        btnCancel.addEventListener('click', () => {
            cleanup();
            resolve(false); // ❌ User clicked Cancel
        });

        // Optional: Close on background click
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                cleanup();
                resolve(false);
            }
        });
    });
}
document.addEventListener('DOMContentLoaded', () => {
  const deptSelect = document.getElementById('faculty-department');
  const empIdInput = document.getElementById('faculty-employee-id');

  if (!deptSelect || !empIdInput) return;

  deptSelect.addEventListener('change', async () => {
    const department = deptSelect.value;
    if (!department || currentEditFacultyId) {
      empIdInput.value = '';
      return;
    }

    try {
      const res = await fetch(
        `${API_BASE_URL}/admin/faculty/preview-id?department=${department}`,
        { headers: authHeaders(false) }
      );

      const data = await res.json();
      empIdInput.value = data.employeeId || 'Auto-generated';

    } catch (err) {
      console.error('Preview ID error:', err);
      empIdInput.value = 'Auto-generated';
    }
  });
});



async function loadEmployeeIdPreview() {
  try {
    const res = await fetch(`${API_BASE_URL}/admin/faculty/preview-id`, {
      headers: authHeaders(false) // JWT header
    });

    if (!res.ok) throw new Error("Failed to load employee ID");

    const data = await res.json();

    document.getElementById('faculty-employee-id').value = data.employeeId;

  } catch (err) {
    console.error("Employee ID preview error:", err);
  }
}
document
  .getElementById('addFacultyModal')
  .addEventListener('shown.bs.modal', () => {
    if (!currentEditFacultyId) {
      loadEmployeeIdPreview();
    }
  });



// Init
document.addEventListener('DOMContentLoaded', initAdminDashboard);

// Expose ALL functions used by onclick in HTML
window.editFaculty = editFaculty;
window.deleteFaculty = deleteFaculty;
window.editExam = editExam;
window.deleteExam = deleteExam;
window.editDuty = editDuty;
window.deleteDuty = deleteDuty;
window.viewFacultyDetails = viewFacultyDetails;
window.resetFacultyPassword = showPasswordResetModal;
window.toggleSelectAllFaculty = toggleSelectAllFaculty;
window.updateBulkActions = updateBulkActions;
window.bulkUpdateAvailability = bulkUpdateAvailability;
window.bulkDeleteFaculty = bulkDeleteFaculty;
window.exportFacultyData = exportFacultyData;
window.filterFacultyList = filterFacultyList;
window.editFacultyFromDetails = editFacultyFromDetails;

// Enhanced functions
window.displayExamManagement = displayExamManagement;
window.displayDutyAssignment = displayDutyAssignment;
window.displayReports = displayReports;
window.filterExamList = filterExamList;
window.clearExamFilters = clearExamFilters;
window.viewExamDetails = viewExamDetails;
window.assignDutyToExam = assignDutyToExam;
window.generateExamSchedule = generateExamSchedule;
window.exportExamData = exportExamData;
window.viewExamCalendar = viewExamCalendar;
window.showAutoAssignmentSettings = showAutoAssignmentSettings;

window.loadSubstitutionRequests = loadSubstitutionRequests;
window.showApproveSubstitutionModal = showApproveSubstitutionModal;
window.approveSubstitution = approveSubstitution;
window.rejectSubstitution = rejectSubstitution;

// Add to your window exports
window.resetFacultyPassword = showPasswordResetModal;
window.showPasswordResetModal = showPasswordResetModal;
window.refreshDutyAssignmentData = refreshDutyAssignmentData;

// Add to your window exports at the bottom of the file
window.autoAssignDuties = autoAssignDuties;
window.performSmartAutoAssignment = performSmartAutoAssignment;
window.showAssignmentPreview = showAssignmentPreview;

// Ensure functions are accessible globally
window.showAvailabilityModal = showAvailabilityModal;
window.filterAvailabilityTable = filterAvailabilityTable;

window.toggleCustomExamInput = toggleCustomExamInput;