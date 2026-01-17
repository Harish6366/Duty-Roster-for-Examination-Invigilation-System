document.addEventListener('DOMContentLoaded', () => {
    const token = localStorage.getItem('userToken');
    const role = localStorage.getItem('userRole');
    const userData = JSON.parse(localStorage.getItem('userData') || '{}');

    if (!token || !role) {
        window.location.href = "index.html";
        return;
    }

    const path = window.location.pathname;

    if (path.includes("dashboard-admin") && role !== "admin") {
        alert("Access denied! Admin only.");
        window.location.href = "dashboard-faculty.html";
        return;
    }

    if (path.includes("dashboard-faculty") && role !== "faculty") {
        alert("Access denied! Faculty only.");
        window.location.href = "dashboard-admin.html";
        return;
    }

    if (document.getElementById("user-info")) {
        document.getElementById("user-info").textContent =
            `${userData.name} (${userData.role})`;
    }

    if (document.getElementById("logout-btn")) {
        document.getElementById("logout-btn").addEventListener("click", () => {
            localStorage.clear();
            window.location.href = "index.html";
        });
    }

    if (document.getElementById("current-date")) {
        const options = {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        };
        document.getElementById('current-date').textContent =
            new Date().toLocaleDateString('en-US', options);
    }
});
