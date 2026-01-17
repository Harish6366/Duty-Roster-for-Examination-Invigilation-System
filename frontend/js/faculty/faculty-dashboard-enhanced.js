// faculty-dashboard-enhanced.js
// Enhanced features for Faculty Dashboard

// ==================== GLOBAL DEPENDENCIES ====================
// These should match your main faculty-dashboard.js

/*
const API_BASE_URL = 'http://localhost:50002/api';
let currentToken = localStorage.getItem('userToken');

// Utility functions that might be missing
function getStatusBadgeClass(status) {
    switch(status) {
        case 'assigned': return 'bg-primary';
        case 'accepted': return 'bg-success';
        case 'completed': return 'bg-info';
        case 'substitution_requested': return 'bg-warning';
        case 'rejected': return 'bg-danger';
        default: return 'bg-secondary';
    }
}

function showToast(message, type = 'info', duration = 5000) {
    // Simple fallback - in production, use your actual toast system
    console.log(`[${type.toUpperCase()}] ${message}`);
    
    // Fallback to alert for now
    if (type === 'error') {
        alert('Error: ' + message);
    } else if (type === 'success') {
        alert('Success: ' + message);
    }
    // info and warning can be silent or use console
}

function handleLogout() {
    localStorage.removeItem('userToken');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userData');
    window.location.href = 'index.html';
}

// ==================== MODAL SYSTEM FOR DUTY DETAILS ====================

class DutyModalSystem {
    constructor() {
        this.modal = null;
        this.init();
    }

    init() {
        this.createModalStructure();
        this.setupEventListeners();
    }

    createModalStructure() {
        // Only create if modal doesn't exist
        if (!document.getElementById('dutyDetailsModal')) {
            const modalHTML = `
            <div class="modal fade" id="dutyDetailsModal" tabindex="-1" aria-labelledby="dutyDetailsModalLabel" aria-hidden="true">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title" id="dutyDetailsModalLabel">
                                <i class="fas fa-info-circle me-2"></i>Duty Details
                            </h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                        </div>
                        <div class="modal-body">
                            <div id="duty-modal-loading" class="text-center py-4">
                                <div class="spinner-border text-primary" role="status">
                                    <span class="visually-hidden">Loading...</span>
                                </div>
                                <p class="mt-2 text-muted">Loading duty details...</p>
                            </div>
                            <div id="duty-modal-content" style="display: none;">
                                <!-- Content will be populated dynamically -->
                            </div>
                            <div id="duty-modal-error" class="text-center py-4" style="display: none;">
                                <i class="fas fa-exclamation-triangle fa-2x text-danger mb-3"></i>
                                <p class="text-muted">Failed to load duty details</p>
                                <button class="btn btn-primary btn-sm" onclick="window.dutyModal.retryLoad()">Retry</button>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Close</button>
                            <button type="button" class="btn btn-primary" id="duty-modal-action-btn" style="display: none;">
                                <i class="fas fa-check me-1"></i>Accept Duty
                            </button>
                        </div>
                    </div>
                </div>
            </div>`;

            document.body.insertAdjacentHTML('beforeend', modalHTML);
        }

        // Initialize Bootstrap modal
        const modalElement = document.getElementById('dutyDetailsModal');
        if (modalElement && typeof bootstrap !== 'undefined') {
            this.modal = new bootstrap.Modal(modalElement);
        }
    }

    setupEventListeners() {
        const modalElement = document.getElementById('dutyDetailsModal');
        if (modalElement) {
            modalElement.addEventListener('hidden.bs.modal', () => {
                this.resetModal();
            });
        }
    }

    async showDutyDetails(dutyId) {
        this.currentDutyId = dutyId;
        this.showLoadingState();
        
        if (this.modal) {
            this.modal.show();
        }

        try {
            const duty = await this.fetchDutyDetails(dutyId);
            this.populateModalContent(duty);
        } catch (error) {
            console.error('Error loading duty details:', error);
            this.showErrorState();
        }
    }

    async fetchDutyDetails(dutyId) {
        const response = await fetch(`${API_BASE_URL}/faculty/duties/${dutyId}`, {
            headers: {
                'Authorization': `Bearer ${currentToken}`
            }
        });

        if (!response.ok) {
            throw new Error('Failed to fetch duty details');
        }

        return await response.json();
    }

    populateModalContent(duty) {
        const contentDiv = document.getElementById('duty-modal-content');
        const actionBtn = document.getElementById('duty-modal-action-btn');

        if (!contentDiv) return;

        const dutyDetailsHTML = `
            <div class="row">
                <div class="col-md-6">
                    <h6 class="text-muted">Exam Information</h6>
                    <p><strong>Exam Name:</strong> ${duty.exam?.examName || 'N/A'}</p>
                    <p><strong>Subject:</strong> ${duty.exam?.subject || 'N/A'}</p>
                    <p><strong>Course:</strong> ${duty.exam?.course || 'N/A'}</p>
                    <p><strong>Semester:</strong> ${duty.exam?.semester || 'N/A'}</p>
                </div>
                <div class="col-md-6">
                    <h6 class="text-muted">Duty Information</h6>
                    <p><strong>Date:</strong> ${new Date(duty.date).toLocaleDateString()}</p>
                    <p><strong>Time:</strong> ${duty.startTime} - ${duty.endTime}</p>
                    <p><strong>Room:</strong> ${duty.room}</p>
                    <p><strong>Status:</strong> <span class="badge ${getStatusBadgeClass(duty.status)}">${duty.status}</span></p>
                </div>
            </div>
            <div class="row mt-3">
                <div class="col-12">
                    <h6 class="text-muted">Additional Information</h6>
                    <p><strong>Invigilation Type:</strong> ${duty.invigilationType || 'Regular'}</p>
                    <p><strong>Students Count:</strong> ${duty.studentsCount || 'N/A'}</p>
                    ${duty.instructions ? `<p><strong>Special Instructions:</strong> ${duty.instructions}</p>` : ''}
                </div>
            </div>
            ${duty.substitutionRequest ? `
            <div class="row mt-3">
                <div class="col-12">
                    <div class="alert alert-warning">
                        <h6><i class="fas fa-exchange-alt me-2"></i>Substitution Request</h6>
                        <p class="mb-1"><strong>Reason:</strong> ${duty.substitutionRequest.reason}</p>
                        <p class="mb-0"><strong>Status:</strong> ${duty.substitutionRequest.status}</p>
                        <small class="text-muted">Requested: ${new Date(duty.substitutionRequest.requestedAt).toLocaleString()}</small>
                    </div>
                </div>
            </div>
            ` : ''}
        `;

        contentDiv.innerHTML = dutyDetailsHTML;
        this.setupActionButton(actionBtn, duty);
        this.showContentState();
    }

    setupActionButton(button, duty) {
        if (!button) return;

        button.style.display = 'block';
        button.onclick = null;

        switch(duty.status) {
            case 'assigned':
                button.innerHTML = '<i class="fas fa-check me-1"></i>Accept Duty';
                button.className = 'btn btn-success';
                button.onclick = () => {
                    this.modal.hide();
                    // Use global function from main dashboard
                    if (typeof window.acceptDuty === 'function') {
                        window.acceptDuty(duty._id);
                    }
                };
                break;
            case 'accepted':
                button.innerHTML = '<i class="fas fa-flag-checkered me-1"></i>Mark Complete';
                button.className = 'btn btn-primary';
                button.onclick = () => {
                    this.modal.hide();
                    // Use global function from main dashboard
                    if (typeof window.completeDuty === 'function') {
                        window.completeDuty(duty._id);
                    }
                };
                break;
            default:
                button.style.display = 'none';
        }
    }

    showLoadingState() {
        this.toggleModalSection('duty-modal-loading', true);
        this.toggleModalSection('duty-modal-content', false);
        this.toggleModalSection('duty-modal-error', false);
    }

    showContentState() {
        this.toggleModalSection('duty-modal-loading', false);
        this.toggleModalSection('duty-modal-content', true);
        this.toggleModalSection('duty-modal-error', false);
    }

    showErrorState() {
        this.toggleModalSection('duty-modal-loading', false);
        this.toggleModalSection('duty-modal-content', false);
        this.toggleModalSection('duty-modal-error', true);
    }

    toggleModalSection(sectionId, show) {
        const section = document.getElementById(sectionId);
        if (section) {
            section.style.display = show ? 'block' : 'none';
        }
    }

    resetModal() {
        this.currentDutyId = null;
        const contentDiv = document.getElementById('duty-modal-content');
        const actionBtn = document.getElementById('duty-modal-action-btn');
        
        if (contentDiv) contentDiv.innerHTML = '';
        if (actionBtn) actionBtn.style.display = 'none';
    }

    retryLoad() {
        if (this.currentDutyId) {
            this.showDutyDetails(this.currentDutyId);
        }
    }
}

// ==================== SIMPLIFIED ENHANCED DASHBOARD ====================

class EnhancedFacultyDashboard {
    constructor() {
        this.modalSystem = new DutyModalSystem();
        this.initialized = false;
    }

    initialize() {
        if (this.initialized) return;
        
        console.log('Initializing enhanced faculty dashboard features...');
        
        this.setupEnhancedViewDutyDetails();
        this.injectExportButtons();
        this.setupPersistedFilters();
        
        this.initialized = true;
    }

    setupEnhancedViewDutyDetails() {
        // Override the global viewDutyDetails function if it exists
        if (typeof window.viewDutyDetails === 'function') {
            window.originalViewDutyDetails = window.viewDutyDetails;
            window.viewDutyDetails = (dutyId) => {
                this.modalSystem.showDutyDetails(dutyId);
            };
            console.log('Enhanced duty details modal system activated');
        }
    }

    injectExportButtons() {
        // This will be called when the duties page loads
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                if (mutation.type === 'childList') {
                    this.tryInjectExportButtons();
                }
            });
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    tryInjectExportButtons() {
        const dutiesPage = document.getElementById('my-duties-page');
        if (dutiesPage && !document.getElementById('export-buttons')) {
            const exportHTML = `
            <div class="card mb-3">
                <div class="card-body">
                    <div class="d-flex justify-content-between align-items-center">
                        <h6 class="mb-0"><i class="fas fa-download me-2"></i>Export Duties</h6>
                        <div class="btn-group">
                            <button class="btn btn-outline-primary btn-sm" onclick="enhancedDashboard.exportCSV()">
                                <i class="fas fa-file-csv me-1"></i>CSV
                            </button>
                            <button class="btn btn-outline-danger btn-sm" onclick="enhancedDashboard.exportPDF()">
                                <i class="fas fa-file-pdf me-1"></i>PDF
                            </button>
                            <button class="btn btn-outline-secondary btn-sm" onclick="enhancedDashboard.exportPrint()">
                                <i class="fas fa-print me-1"></i>Print
                            </button>
                        </div>
                    </div>
                </div>
            </div>`;
            
            const firstCard = dutiesPage.querySelector('.card');
            if (firstCard) {
                firstCard.insertAdjacentHTML('beforebegin', exportHTML);
            }
        }
    }

    setupPersistedFilters() {
        // Simple filter persistence
        const searchInput = document.getElementById('duties-search');
        if (searchInput) {
            // Load saved search
            const savedSearch = localStorage.getItem('faculty_duties_search');
            if (savedSearch) {
                searchInput.value = savedSearch;
            }
            
            // Save on input
            searchInput.addEventListener('input', (e) => {
                localStorage.setItem('faculty_duties_search', e.target.value);
            });
        }
    }

    async exportCSV() {
        showToast('CSV export feature would be implemented here', 'info');
        // Implementation would go here
    }

    exportPDF() {
        showToast('PDF export feature would be implemented here', 'info');
        // Implementation would go here
    }

    exportPrint() {
        window.print();
    }
}

// ==================== GLOBAL INITIALIZATION ====================

let enhancedDashboard;

// Wait for DOM and main dashboard to be ready
function initializeEnhancedDashboard() {
    if (typeof currentToken === 'undefined' || !currentToken) {
        console.log('User not authenticated, skipping enhanced features');
        return;
    }

    enhancedDashboard = new EnhancedFacultyDashboard();
    enhancedDashboard.initialize();
    
    // Make enhanced features available globally
    window.dutyModal = enhancedDashboard.modalSystem;
    window.enhancedDashboard = enhancedDashboard;
    
    console.log('Enhanced faculty dashboard features loaded');
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeEnhancedDashboard);
} else {
    initializeEnhancedDashboard();
}

// Also initialize when the main dashboard loads (fallback)
setTimeout(initializeEnhancedDashboard, 1000);
*/