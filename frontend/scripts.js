const API_BASE_URL = 'http://localhost:50002/api';

// 1. Check if user is already logged in when page loads
document.addEventListener('DOMContentLoaded', function() {
  const token = localStorage.getItem('userToken');
  const role = localStorage.getItem('userRole');
  
  if (token && role) {
    console.log('✅ User already logged in, redirecting...');
    // Redirect based on role
    window.location.href = role === 'admin' ? 'dashboard-admin.html' : 'dashboard-faculty.html';
  }
});

// 2. Form Submit Handler
document.getElementById('loginForm').addEventListener('submit', (e) => {
  e.preventDefault();
  
  const email = document.getElementById('email').value;
  const password = document.getElementById('password').value;
  
  // Hide previous errors
  hideLoginError();

  if (!email || !password) {
    showToast('Please enter both email and password', 'warning');
    return;
  }
  
  loginUser({ email, password });
});

// 3. Login Function
async function loginUser(credentials) {
  const btn = document.querySelector('button[type="submit"]');
  const originalText = btn.innerHTML;

  try {
    // UI Loading State
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Signing in...';

    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

    const data = await response.json();

    if (response.ok) {
      // ✅ SUCCESS
      // Save data
      localStorage.setItem('userToken', data.token);
      localStorage.setItem('userRole', data.user.role);
      localStorage.setItem('userData', JSON.stringify(data.user));
      
      showToast(`Welcome back, ${data.user.name}!`, 'success');
      
      // Delay slightly for UX before redirecting
      setTimeout(() => {
        window.location.href = data.user.role === 'admin' ? 'dashboard-admin.html' : 'dashboard-faculty.html';
      }, 1000);

    } else {
      // ❌ FAILURE (Show in the Red Box below button)
      showLoginError(data.message || 'Invalid email or password.');
    }
  } catch (error) {
    console.error('Login Error:', error);
    // Network errors show as a Toast
    showToast('Cannot connect to server. Please try again.', 'error');
  } finally {
    // Reset Button
    btn.disabled = false;
    btn.innerHTML = originalText;
  }
}

// ---------------------------------------------------------
// UI HELPERS (Error Box & Toasts)
// ---------------------------------------------------------

// Show the Red Box below the button
function showLoginError(msg) {
    const errorDiv = document.getElementById('login-error');
    const errorSpan = errorDiv.querySelector('span');
    
    if(errorSpan) errorSpan.textContent = msg;
    
    // Clear inline style that hides it
    errorDiv.style.display = '';
    
    // Make sure Bootstrap alert classes are visible
    errorDiv.classList.remove('d-none');
    errorDiv.style.display = 'flex'; // Force display
}

function hideLoginError() {
    const errorDiv = document.getElementById('login-error');
    errorDiv.style.display = 'none';
    errorDiv.classList.add('d-none');
}

// Toast Notification System (Same as Dashboards)
function showToast(message, type = 'info') {
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toast-container';
        toastContainer.className = 'toast-container position-fixed top-0 end-0 p-3';
        toastContainer.style.zIndex = '10000';
        document.body.appendChild(toastContainer);
    }

    let bgClass;
    let icon;

    switch (type) {
        case 'success': bgClass = 'text-bg-success'; icon = 'fa-check-circle'; break;
        case 'error':   bgClass = 'text-bg-danger';  icon = 'fa-exclamation-circle'; break;
        case 'warning': bgClass = 'text-bg-warning'; icon = 'fa-exclamation-triangle'; break;
        default:        bgClass = 'text-bg-primary'; icon = 'fa-info-circle'; break;
    }

    const toastId = 'toast-' + Date.now();
    const toastHtml = `
        <div id="${toastId}" class="toast align-items-center ${bgClass} border-0 mb-2 shadow-lg" role="alert" aria-live="assertive" aria-atomic="true">
            <div class="d-flex">
                <div class="toast-body fs-6">
                    <i class="fas ${icon} me-2"></i> ${message}
                </div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
            </div>
        </div>
    `;

    toastContainer.insertAdjacentHTML('beforeend', toastHtml);

    const toastElement = document.getElementById(toastId);
    if (toastElement && typeof bootstrap !== 'undefined') {
        const toast = new bootstrap.Toast(toastElement, { delay: 4000 });
        toast.show();
        toastElement.addEventListener('hidden.bs.toast', () => toastElement.remove());
    }
}