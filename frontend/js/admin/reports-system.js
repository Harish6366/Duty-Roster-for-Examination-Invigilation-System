// ==================== REPORTS SYSTEM ====================
// File: js/admin/reports-system.js

console.log("Loading reports system...");

// Use same base URL as admin dashboard (if defined), else fallback:
const REPORTS_API_BASE_URL = typeof API_BASE_URL !== "undefined"
  ? API_BASE_URL
  : "http://localhost:50002/api";

// Path to your BITM letterhead PDF template
// ⚠️ Make sure this path is correct in your project
const LETTERHEAD_PDF_URL = "/frontend/assets/images/BITM_letterhead.pdf";

// -------------------- Fallback helpers (if admin-dashboard not loaded yet) --------------------
if (typeof checkAuthentication === "undefined") {
  window.checkAuthentication = function () {
    const token = localStorage.getItem("userToken");
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    return !!(token && userData.role === "admin");
  };
}

if (typeof showToast === "undefined") {
  window.showToast = function (message, type = "info") {
    console.log(`[${type.toUpperCase()}] ${message}`);
    alert(message);
  };
}

if (typeof showError === "undefined") {
  window.showError = function (message) {
    console.error("Error:", message);
    showToast(message, "error");
  };
}

if (typeof showButtonLoading === "undefined") {
  window.showButtonLoading = function (button, text = "Loading...") {
    if (!button) return;
    button.setAttribute("data-original-text", button.innerHTML);
    button.disabled = true;
    button.innerHTML =
      `<span class="spinner-border spinner-border-sm me-2"></span>${text}`;
  };
}

if (typeof hideButtonLoading === "undefined") {
  window.hideButtonLoading = function (button) {
    if (!button) return;
    const originalText = button.getAttribute("data-original-text");
    button.disabled = false;
    button.innerHTML = originalText || "Submit";
  };
}


function splitTextIntoLines(text, font, fontSize, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let currentLine = "";

  words.forEach(word => {
    const testLine = currentLine + word + " ";
    const testWidth = font.widthOfTextAtSize(testLine, fontSize);

    if (testWidth > maxWidth) {
      lines.push(currentLine.trim());
      currentLine = word + " ";
    } else {
      currentLine = testLine;
    }
  });

  if (currentLine.trim()) lines.push(currentLine.trim());
  return lines;
}

// ==================== DATA FETCHING HELPERS ====================

async function fetchFacultyDataForReports() {
  const token = localStorage.getItem("userToken");
  const res = await fetch(`${REPORTS_API_BASE_URL}/admin/faculty`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) throw new Error(`Failed to fetch faculty data: ${res.status}`);
  return res.json();
}

async function fetchExamsDataForReports() {
  const token = localStorage.getItem("userToken");
  const res = await fetch(`${REPORTS_API_BASE_URL}/admin/exams`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok) throw new Error(`Failed to fetch exams data: ${res.status}`);
  return res.json();
}

async function fetchAssignmentsDataForReports() {
  const token = localStorage.getItem("userToken");
  const res = await fetch(`${REPORTS_API_BASE_URL}/admin/duty-assignments`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });

  if (!res.ok)
    throw new Error(`Failed to fetch assignments data: ${res.status}`);
  return res.json();
}

// ==================== MAIN REPORTS PAGE RENDER ====================

function displayReports() {
  const container = document.getElementById("reports-page");
  if (!container) {
    console.error("Reports page container not found!");
    return;
  }

  container.innerHTML = `
    <div id="reports-content">
      <div class="page-header">
        <h1 class="page-title"><i class="fas fa-chart-bar"></i> Reports & Analytics</h1>
        <button class="btn btn-primary" onclick="generateComprehensiveReport(this)">
          <i class="fas fa-download me-2"></i>Export Comprehensive Report
        </button>
      </div>

      <!-- Report Statistics -->
      <div class="row mb-4">
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon">
                <i class="fas fa-file-alt"></i>
              </div>
              <div class="stats-number" id="total-reports-count">0</div>
              <div class="stats-label">Available Reports</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon">
                <i class="fas fa-calendar-check"></i>
              </div>
              <div class="stats-number" id="exam-reports-count">0</div>
              <div class="stats-label">Exam Schedules</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon">
                <i class="fas fa-user-tie"></i>
              </div>
              <div class="stats-number" id="faculty-reports-count">0</div>
              <div class="stats-label">Faculty Duties</div>
            </div>
          </div>
        </div>
        <div class="col-md-3">
          <div class="card stats-card">
            <div class="card-body">
              <div class="stats-icon">
                <i class="fas fa-chart-line"></i>
              </div>
              <div class="stats-number" id="analytics-reports-count">0</div>
              <div class="stats-label">Analytics</div>
            </div>
          </div>
        </div>
      </div>

      <!-- Quick Report Actions -->
      <div class="row mb-4">
        <div class="col-md-4">
          <div class="card h-100">
            <div class="card-body text-center">
              <i class="fas fa-calendar-alt fa-3x text-primary mb-3"></i>
              <h5>Exam Schedule</h5>
              <p class="text-muted">Generate exam timetable report</p>
              <button class="btn btn-outline-primary btn-sm" onclick="generateExamScheduleReport(this)">
                Generate Report
              </button>
            </div>
          </div>
        </div>
        <div class="col-md-4">
          <div class="card h-100">
            <div class="card-body text-center">
              <i class="fas fa-user-clock fa-3x text-success mb-3"></i>
              <h5>Faculty Workload</h5>
              <p class="text-muted">Faculty duty distribution analysis</p>
              <button class="btn btn-outline-success btn-sm" onclick="generateFacultyWorkloadReport(this)">
                Generate Report
              </button>
            </div>
          </div>
        </div>
        <div class="col-md-4">
          <div class="card h-100">
            <div class="card-body text-center">
              <i class="fas fa-chart-pie fa-3x text-info mb-3"></i>
              <h5>Room Utilization</h5>
              <p class="text-muted">Room usage and capacity report</p>
              <button class="btn btn-outline-info btn-sm" onclick="generateRoomUtilizationReport(this)">
                Generate Report
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Report Settings -->
      <div class="card mb-4">
        <div class="card-header">
          <h5 class="mb-0"><i class="fas fa-cogs me-2"></i>Report Settings</h5>
        </div>
        <div class="card-body">
          <div class="row">
            <div class="col-md-4">
              <div class="mb-3">
                <label class="form-label">Report Format</label>
                <select class="form-select" id="report-format">
                  <option value="pdf">PDF (College Letterhead)</option>
                  <option value="excel">Excel (CSV)</option>
                  <option value="csv">CSV File</option>
                </select>
              </div>
            </div>
            <div class="col-md-4">
              <div class="mb-3">
                <label class="form-label">Date Range</label>
                <select class="form-select" id="report-date-range">
                  <option value="current_month">Current Month</option>
                  <option value="last_month">Last Month</option>
                  <option value="current_semester">Current Semester</option>
                  <option value="all">All Records</option>
                </select>
              </div>
            </div>
            <div class="col-md-4">
              <div class="mb-3">
                <label class="form-label">Include Charts (for PDF)</label>
                <div class="form-check form-switch">
                  <input class="form-check-input" type="checkbox" id="include-charts" checked>
                  <label class="form-check-label" for="include-charts">Embed summary charts</label>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Recent Reports (local metadata only) -->
      <div class="card">
        <div class="card-header d-flex justify-content-between align-items-center">
          <h5 class="mb-0"><i class="fas fa-history me-2"></i>Recently Generated Reports</h5>
          <button class="btn btn-sm btn-outline-primary" onclick="loadReportsData()">
            <i class="fas fa-sync-alt me-1"></i>Refresh
          </button>
        </div>
        <div class="card-body">
          <div class="table-responsive">
            <table class="table table-hover">
              <thead>
                <tr>
                  <th>Report Name</th>
                  <th>Type</th>
                  <th>Generated On</th>
                  <th>Size</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody id="recent-reports-list">
                <tr>
                  <td colspan="5" class="text-center py-4">
                    <div class="spinner-border text-primary" role="status">
                      <span class="visually-hidden">Loading...</span>
                    </div>
                    <p class="mt-2 mb-0">Loading reports data...</p>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;

  // Load initial stats + recent reports
  setTimeout(loadReportsData, 100);
}

// ==================== STATS / COUNTERS ====================

async function loadReportsStatistics() {
  try {
    const [faculty, exams, assignments] = await Promise.all([
      fetchFacultyDataForReports().catch(() => []),
      fetchExamsDataForReports().catch(() => []),
      fetchAssignmentsDataForReports().catch(() => []),
    ]);

    const totalReports = faculty.length + exams.length + assignments.length;
    updateStatisticsCounter("total-reports-count", totalReports);
    updateStatisticsCounter("exam-reports-count", exams.length);
    updateStatisticsCounter("faculty-reports-count", faculty.length);
    updateStatisticsCounter("analytics-reports-count", assignments.length);
  } catch (err) {
    console.error("Error loading reports statistics:", err);
    updateStatisticsCounter("total-reports-count", 0);
    updateStatisticsCounter("exam-reports-count", 0);
    updateStatisticsCounter("faculty-reports-count", 0);
    updateStatisticsCounter("analytics-reports-count", 0);
  }
}

function updateStatisticsCounter(id, target) {
  const el = document.getElementById(id);
  if (!el) return;

  const currentVal = parseInt(el.textContent) || 0;
  const duration = 800;
  const steps = 40;
  const stepTime = duration / steps;
  const inc = (target - currentVal) / steps;

  let curr = currentVal;
  let k = 0;

  const timer = setInterval(() => {
    k++;
    curr += inc;
    if (k >= steps) {
      el.textContent = target.toLocaleString();
      clearInterval(timer);
    } else {
      el.textContent = Math.round(curr).toLocaleString();
    }
  }, stepTime);
}

// ==================== LETTERHEAD PDF CORE ====================

// ==================== IMPROVED PDF GENERATION ====================
/*
async function generateLetterheadPdf({ title, subtitle, tableData, filename }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  // 1. DRAW LETTERHEAD PROGRAMMATICALLY
  // Use paths relative to web root (no /frontend)
  const bitmLogoUrl = "/frontend/assets/images/bitm_logo.jpg";
  const naacLogoUrl = "/frontend/assets/images/naac_logo.png";

  try {
    const bitmImg = await getBase64ImageFromURL(bitmLogoUrl);
    const naacImg = await getBase64ImageFromURL(naacLogoUrl);

    // Logos at top-left & top-right
    doc.addImage(bitmImg, "JPEG", 15, 10, 22, 22);   // x, y, w, h
    doc.addImage(naacImg, "PNG", 173, 10, 22, 22);
  } catch (e) {
    console.warn("Could not load logos", e);
  }

  // 🔹 Start header text BELOW logos
  const HEADER_TOP = 40; // was ~15–28 earlier

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text(
    "Basavarajeswari Group of Institutions",
    105,
    HEADER_TOP,
    { align: "center" }
  );

  doc.setFontSize(16);
  doc.setTextColor(0, 51, 153); // BITM Blue
  doc.text(
    "BALLARI INSTITUTE OF TECHNOLOGY & MANAGEMENT",
    105,
    HEADER_TOP + 7,
    { align: "center" }
  );

  doc.setFontSize(9);
  doc.setTextColor(80, 80, 80);
  doc.text(
    "Autonomous Institute under Visvesvaraya Technological University, Belagavi.",
    105,
    HEADER_TOP + 14,
    { align: "center" }
  );

  // Blue Address Bar under header
  const BAR_Y = HEADER_TOP + 22; // e.g. 62
  doc.setFillColor(0, 64, 128);
  doc.rect(0, BAR_Y, 210, 8, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.text(
    '"Jnana Gangotri" Campus, #873/2, Ballari-Hosapete Road, Near Allipur, Ballari-583104.',
    105,
    BAR_Y + 5,
    { align: "center" }
  );

  // 2. REPORT TITLES (now safely below header)
  let finalY = BAR_Y + 20; // ~80
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.text(title, 105, finalY, { align: "center" });

  if (subtitle) {
    finalY += 7;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(subtitle, 105, finalY, { align: "center" });
  }

  finalY += 10;
  doc.setFontSize(9);
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, finalY);

  // 3. AUTOMATIC TABLE
  const headers = tableData.length > 0 ? Object.keys(tableData[0]) : [];
  const body = tableData.map(row => Object.values(row));

  doc.autoTable({
    startY: finalY + 5,
    head: [headers],
    body,
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: 3,
      overflow: "linebreak"
    },
    headStyles: {
      fillColor: [0, 51, 153],
      textColor: 255,
      fontStyle: "bold"
    },
    alternateRowStyles: {
      fillColor: [245, 245, 245]
    },
    didDrawPage: function () {
      doc.setFontSize(8);
      doc.text(
        "Page " + doc.internal.getNumberOfPages(),
        200,
        290,
        { align: "right" }
      );
    }
  });

  doc.save(`${filename}.pdf`);
}

function getBase64ImageFromURL(url) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL("image/png"));
        };
        img.onerror = reject;
        img.src = url;
    });
}


*/


// ==================== GENERIC REPORT FILE HANDLER ====================

async function generateReportFile(tableData, filename, format, title, subtitle) {
  if (format === "pdf") {
    await generateLetterheadPdf({ title, subtitle, tableData, filename });
  } else if (format === "excel") {
    const csv = convertToCSV(tableData);
    downloadFile(csv, `${filename}.csv`, "text/csv");
  } else {
    const csv = convertToCSV(tableData);
    downloadFile(csv, `${filename}.csv`, "text/csv");
  }
}

// CSV helpers
function convertToCSV(data) {
  if (!data || !data.length) return "";
  const headers = Object.keys(data[0]);
  const rows = [
    headers.join(","),
    ...data.map((row) =>
      headers.map((h) => escapeCSV(row[h])).join(",")
    ),
  ];
  return rows.join("\n");
}

function escapeCSV(val) {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadFile(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==================== REPORT GENERATION FUNCTIONS ====================

// 1) Comprehensive system report (UPDATED)
async function generateComprehensiveReport(btn) {
  if (!checkAuthentication()) return;

  const button = btn || null;

  try {
    if (button) showButtonLoading(button, "Processing...");

    // 1. Fetch Data
    const results = await Promise.allSettled([
      fetchFacultyDataForReports(),
      fetchExamsDataForReports(),
      fetchAssignmentsDataForReports(),
    ]);

    const facultyData = results[0].status === "fulfilled" ? results[0].value : [];
    const examData = results[1].status === "fulfilled" ? results[1].value : [];
    const dutyData = results[2].status === "fulfilled" ? results[2].value : [];

    const format = document.getElementById("report-format")?.value || "pdf";

    // 2. Handle PDF Generation (The "Good Looking" Way)
    if (format === "pdf") {
      await generateComprehensivePdf({
        title: "Comprehensive System Report",
        subtitle: "Faculty, Exams, and Duty Allocations",
        facultyData,
        examData,
        dutyData,
        filename: "Comprehensive_System_Report"
      });
    }
    // 3. Handle Excel/CSV (Keep flat structure but cleaner)
    else {
      const combinedRows = [
        ...facultyData.map(f => ({ Type: "FACULTY", Detail1: f.name, Detail2: f.email, Detail3: f.department })),
        ...examData.map(e => ({ Type: "EXAM", Detail1: e.examName, Detail2: e.subject, Detail3: new Date(e.date).toLocaleDateString() })),
        ...dutyData.map(d => ({ Type: "DUTY", Detail1: d.exam?.examName, Detail2: d.faculty?.name, Detail3: d.room }))
      ];

      const csv = convertToCSV(combinedRows);
      downloadFile(csv, `Comprehensive_Report.${format === 'excel' ? 'csv' : 'csv'}`, "text/csv");
    }

    // 4. Save metadata
    addToRecentReports("Comprehensive System Report", "comprehensive", format);
    showToast("Comprehensive report generated successfully.", "success");

  } catch (err) {
    console.error("Comprehensive report error:", err);
    showError("Report generation failed: " + err.message);
  } finally {
    if (button) hideButtonLoading(button);
  }
}

// ==================== SPECIALIZED MULTI-TABLE PDF GENERATOR ====================
/* ==================== 1. STANDARD LETTERHEAD REPORT ==================== */
async function generateLetterheadPdf({ title, subtitle, tableData, filename }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  // --- 1. CONFIGURATION (TIGHTER SPACING) ---
  const LOGO_Y = 5;            // Moved up (was 12)
  const LOGO_SIZE = 20;        // Smaller size to prevent overlap (was 24)
  const HEADER_TEXT_Y = 9;     // Start text higher
  const BAR_Y = 32;            // Blue bar moved up
  const CONTENT_START_Y = 48;  // Body content starts earlier

  // --- 2. LOGOS ---
  // Ensure these paths are correct for your project
  const bitmLogoUrl = "/frontend/assets/images/bitm_logo.jpg";
  const naacLogoUrl = "/frontend/assets/images/naac_logo.png";

  try {
    const bitmImg = await getBase64ImageFromURL(bitmLogoUrl);
    const naacImg = await getBase64ImageFromURL(naacLogoUrl);

    // Left Logo (x=10)
    doc.addImage(bitmImg, "JPEG", 10, LOGO_Y, LOGO_SIZE, LOGO_SIZE);
    
    // Right Logo (x=180 to align right edge)
    doc.addImage(naacImg, "PNG", 180, LOGO_Y, LOGO_SIZE, LOGO_SIZE);
  } catch (e) {
    console.warn("Logos could not be loaded", e);
  }

  // --- 3. HEADER TEXT ---
  // Centered at x=105 (Half of A4 width 210mm)
  const centerX = 105;

  // Group Name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text("Basavarajeswari Group of Institutions", centerX, HEADER_TEXT_Y, { align: "center" });

  // College Name (The big blue text)
  doc.setFontSize(14); // Reduced slightly from 16 to fit between logos
  doc.setTextColor(0, 51, 153); // BITM Blue
  doc.text("BALLARI INSTITUTE OF TECHNOLOGY & MANAGEMENT", centerX, HEADER_TEXT_Y + 7, { align: "center" });

  // Affiliation Lines
  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text("Autonomous Institute under Visvesvaraya Technological University, Belagavi.", centerX, HEADER_TEXT_Y + 13, { align: "center" });
  doc.text("(Recognised by Government of Karnataka & AICTE, New Delhi)", centerX, HEADER_TEXT_Y + 17, { align: "center" });

  // --- 4. BLUE ADDRESS BAR ---
  doc.setFillColor(0, 64, 128);
  doc.rect(0, BAR_Y, 210, 7, "F"); 
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.text(
    '"Jnana Gangotri" Campus, #873/2, Ballari-Hosapete Road, Near Allipur, Ballari-583104.',
    centerX,
    BAR_Y + 4.5, // Vertically centered in the bar
    { align: "center" }
  );

  // --- 5. REPORT TITLES ---
  let finalY = CONTENT_START_Y;
  
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(title, centerX, finalY, { align: "center" });

  if (subtitle) {
    finalY += 6;
    doc.setFontSize(11);
    doc.setFont("helvetica", "normal");
    doc.text(subtitle, centerX, finalY, { align: "center" });
  }

  finalY += 8;
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Generated on: ${new Date().toLocaleString()}`, 14, finalY);

  // --- 6. TABLE GENERATION ---
  const headers = tableData.length > 0 ? Object.keys(tableData[0]) : [];
  const body = tableData.map(row => Object.values(row));

  doc.autoTable({
    startY: finalY + 5,
    head: [headers],
    body,
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [0, 51, 153], textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: [245, 245, 245] },
    didDrawPage: function (data) {
      // Footer: Page Numbers
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.text("Page " + doc.internal.getNumberOfPages(), 200, 290, { align: "right" });
    }
  });

  doc.save(`${filename}.pdf`);
}

async function generateComprehensivePdf({ title, subtitle, facultyData, examData, dutyData, filename }) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();

  // --- 1. CONFIGURATION ---
  const LOGO_Y = 5;
  const LOGO_SIZE = 20;
  const HEADER_TEXT_Y = 9;
  const BAR_Y = 32;
  const CONTENT_START_Y = 48;

  // --- 2. LOGOS ---
  const bitmLogoUrl = "/frontend/assets/images/bitm_logo.jpg";
  const naacLogoUrl = "/frontend/assets/images/naac_logo.png";

  try {
    const bitmImg = await getBase64ImageFromURL(bitmLogoUrl);
    const naacImg = await getBase64ImageFromURL(naacLogoUrl);
    doc.addImage(bitmImg, "JPEG", 10, LOGO_Y, LOGO_SIZE, LOGO_SIZE);
    doc.addImage(naacImg, "PNG", 180, LOGO_Y, LOGO_SIZE, LOGO_SIZE);
  } catch (e) {
    console.warn("Logos missing", e);
  }

  // --- 3. HEADER TEXT ---
  const centerX = 105;
  
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text("Basavarajeswari Group of Institutions", centerX, HEADER_TEXT_Y, { align: "center" });

  doc.setFontSize(14); // Adjusted size
  doc.setTextColor(0, 51, 153);
  doc.text("BALLARI INSTITUTE OF TECHNOLOGY & MANAGEMENT", centerX, HEADER_TEXT_Y + 7, { align: "center" });

  doc.setFontSize(8);
  doc.setTextColor(80, 80, 80);
  doc.text("Autonomous Institute under Visvesvaraya Technological University, Belagavi.", centerX, HEADER_TEXT_Y + 13, { align: "center" });
  doc.text("(Recognised by Government of Karnataka & AICTE, New Delhi)", centerX, HEADER_TEXT_Y + 17, { align: "center" });

  // --- 4. ADDRESS BAR ---
  doc.setFillColor(0, 64, 128);
  doc.rect(0, BAR_Y, 210, 7, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(7);
  doc.text(
    '"Jnana Gangotri" Campus, #873/2, Ballari-Hosapete Road, Near Allipur, Ballari-583104.',
    centerX,
    BAR_Y + 4.5,
    { align: "center" }
  );

  // --- 5. REPORT CONTENT ---
  let finalY = CONTENT_START_Y;
  
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text(title, centerX, finalY, { align: "center" });
  
  finalY += 6;
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(subtitle, centerX, finalY, { align: "center" });
  
  finalY += 12;

  // --- SECTION 1: FACULTY ---
  doc.setFontSize(12);
  doc.setTextColor(0, 51, 153);
  doc.setFont("helvetica", "bold");
  doc.text("1. Faculty Details", 14, finalY);

  const facultyRows = facultyData.map(f => [
    f.name, f.department, f.email, f.isAvailable ? "Available" : "Unavailable"
  ]);

  doc.autoTable({
    startY: finalY + 3,
    head: [["Name", "Dept", "Email", "Status"]],
    body: facultyRows,
    theme: "grid",
    headStyles: { fillColor: [0, 51, 153] },
    styles: { fontSize: 8 }
  });

  finalY = doc.lastAutoTable.finalY + 15;

  // --- SECTION 2: EXAMS ---
  // Auto-page break check
  if (finalY > 250) { doc.addPage(); finalY = 20; }
  
  doc.setFontSize(12);
  doc.setTextColor(0, 51, 153);
  doc.text("2. Exam Schedule", 14, finalY);

  const examRows = examData.map(e => [
    e.examName,
    e.subject,
    new Date(e.date).toLocaleDateString(),
    `${e.startTime}-${e.endTime}`,
    (e.rooms || []).length + " Rooms"
  ]);

  doc.autoTable({
    startY: finalY + 3,
    head: [["Exam Name", "Subject", "Date", "Time", "Rooms"]],
    body: examRows,
    theme: "grid",
    headStyles: { fillColor: [40, 167, 69] },
    styles: { fontSize: 8 }
  });

  finalY = doc.lastAutoTable.finalY + 15;

  // --- SECTION 3: DUTIES ---
  if (finalY > 250) { doc.addPage(); finalY = 20; }
  
  doc.setFontSize(12);
  doc.setTextColor(0, 51, 153);
  doc.text("3. Duty Allocations", 14, finalY);

  const dutyRows = dutyData.map(d => [
    d.exam?.examName || "-",
    d.faculty?.name || "-",
    d.room || "-",
    new Date(d.date).toLocaleDateString(),
    d.status
  ]);

  doc.autoTable({
    startY: finalY + 3,
    head: [["Exam", "Faculty", "Room", "Date", "Status"]],
    body: dutyRows,
    theme: "grid",
    headStyles: { fillColor: [220, 53, 69] },
    styles: { fontSize: 8 }
  });

  // Footer: Page Numbers
  const pageCount = doc.internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.setTextColor(150);
    doc.text(`Page ${i} of ${pageCount}`, 200, 290, { align: "right" });
  }

  doc.save(`${filename}.pdf`);
}

// Ensure this helper exists
function getBase64ImageFromURL(url) {
  return new Promise((resolve, reject) => {
    var img = new Image();
    img.setAttribute("crossOrigin", "anonymous");
    img.onload = () => {
      var canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      var ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);
      var dataURL = canvas.toDataURL("image/png");
      resolve(dataURL);
    };
    img.onerror = error => reject(error);
    img.src = url;
  });
}


async function generateExamScheduleReport(btn) {
  if (!checkAuthentication()) return;

  try {
    showButtonLoading(btn, "Generating...");

    const exams = await fetchExamsDataForReports();
    const format = document.getElementById("report-format")?.value || "pdf";
    const now = new Date(); // Get current time for comparison

    const rows = exams.map((e) => {
      // 1. Calculate Status Dynamically based on Current Time
      // Ensure date is YYYY-MM-DD
      const dateStr = new Date(e.date).toISOString().split('T')[0]; 
      const startDt = new Date(`${dateStr}T${e.startTime}`);
      const endDt = new Date(`${dateStr}T${e.endTime}`);
      
      let derivedStatus = "Upcoming";
      
      if (now > endDt) {
        derivedStatus = "Completed";
      } else if (now >= startDt && now <= endDt) {
        derivedStatus = "Ongoing";
      }

      return {
        "Exam Name": e.examName,
        Semester: e.semester,
        Subject: e.subject,
        Date: new Date(e.date).toLocaleDateString(),
        "Start Time": e.startTime,
        "End Time": e.endTime,
        Rooms: (e.rooms || []).map((r) => r.roomNumber || r).join(", "),
        "Total Invigilators": e.totalInvigilatorsRequired || 0,
        Status: derivedStatus, 
      };
    });

    await generateReportFile(
      rows,
      "Exam_Schedule_Report",
      format,
      "Exam Schedule Report",
      "Department-wise exam timetable and room allocation"
    );

    addToRecentReports("Exam Schedule Report", "schedule", format);
    showToast("Exam schedule report generated.", "success");
  } catch (err) {
    console.error(err);
    showToast("Failed to generate exam schedule report: " + err.message, "error");
  } finally {
    hideButtonLoading(btn);
  }
}

// 3) Faculty Workload report
async function generateFacultyWorkloadReport(btn) {
  if (!checkAuthentication()) return;

  try {
    showButtonLoading(btn, "Generating...");

    const [faculty, assignments] = await Promise.all([
      fetchFacultyDataForReports(),
      fetchAssignmentsDataForReports(),
    ]);
    const format =
      document.getElementById("report-format")?.value || "pdf";

    const rows = faculty.map((f) => {
      const facAssign = assignments.filter(
        (a) => a.faculty && a.faculty._id === f._id
      );

      const totalDuties = facAssign.length;
      const substitutionReq = facAssign.filter(
        (a) => a.status === "substitution_requested"
      ).length;
      const activeAssigned = facAssign.filter(
        (a) => a.status === "assigned"
      ).length;

      return {
        "Faculty Name": f.name,
        Department: f.department || "N/A",
        Email: f.email,
        "Employee ID": f.employeeId || "N/A",
        "Total Duties": totalDuties,
        "Active Assigned": activeAssigned,
        "Substitution Requested": substitutionReq,
        Availability: f.isAvailable ? "Available" : "Unavailable",
      };
    });

    await generateReportFile(
      rows,
      "Faculty_Workload_Report",
      format,
      "Faculty Workload Report",
      "Duty distribution across departments"
    );

    addToRecentReports("Faculty Workload Report", "analytics", format);
    showToast("Faculty workload report generated.", "success");
  } catch (err) {
    console.error(err);
    showToast("Failed to generate workload report: " + err.message, "error");
  } finally {
    hideButtonLoading(btn);
  }
}

// 4) Room Utilization report
async function generateRoomUtilizationReport(btn) {
  if (!checkAuthentication()) return;

  try {
    showButtonLoading(btn, "Generating...");

    const exams = await fetchExamsDataForReports();
    const format =
      document.getElementById("report-format")?.value || "pdf";

    // We will create ONE ROW per (room, exam)
    const rows = [];

    exams.forEach((e) => {
      (e.rooms || []).forEach((room) => {
        const roomName = room.roomNumber || room;
        const capacity = room.capacity || "N/A";
        const examName = e.examName || "N/A";
        const subject = e.subject || "N/A";
        const department = e.department || "N/A";
        const date = e.date ? new Date(e.date).toLocaleDateString() : "-";
        const timeSlot = `${e.startTime || "--"} - ${e.endTime || "--"}`;

        rows.push({
          "Room Number": roomName,
          "Capacity": capacity,
          "Exam Name": examName,
          "Subject": subject,
          "Department": department,
          "Date": date,
          "Time Slot": timeSlot
        });
      });
    });

    await generateReportFile(
      rows,
      "Room_Utilization_Report",
      format,
      "Room Utilization Report",
      "Room-wise exam, subject and department details"
    );

    addToRecentReports("Room Utilization Report", "analytics", format);
    showToast("Room utilization report generated.", "success");
  } catch (err) {
    console.error(err);
    showToast(
      "Failed to generate room utilization report: " + err.message,
      "error"
    );
  } finally {
    hideButtonLoading(btn);
  }
}


// ==================== RECENT REPORTS (LOCAL METADATA) ====================

function addToRecentReports(name, type, format) {
  const key = "admin_recent_reports";
  const list = JSON.parse(localStorage.getItem(key) || "[]");

  list.unshift({
    id: Date.now().toString(),
    name,
    type,
    format,
    generatedOn: new Date().toISOString(),
    size: estimateReportSize(format),
  });

  localStorage.setItem(key, JSON.stringify(list.slice(0, 10)));
  loadRecentReports();
}

function estimateReportSize(format) {
  if (format === "pdf") return "260 KB";
  if (format === "excel") return "190 KB";
  return "160 KB";
}

async function loadRecentReports() {
  const container = document.getElementById("recent-reports-list");
  if (!container) return;

  try {
    const list = JSON.parse(
      localStorage.getItem("admin_recent_reports") || "[]"
    );

    if (!list.length) {
      container.innerHTML = `
        <tr>
          <td colspan="5" class="text-center py-5 text-muted">
            <i class="fas fa-file-alt fa-3x mb-3"></i>
            <h5>No Reports Generated</h5>
            <p>Generate a report to see it listed here.</p>
          </td>
        </tr>`;
      return;
    }

    const typeBadge = {
      comprehensive: "bg-primary",
      schedule: "bg-success",
      analytics: "bg-info",
    };

    container.innerHTML = list
      .map(
        (r) => `
      <tr>
        <td>${r.name}</td>
        <td><span class="badge ${typeBadge[r.type] || "bg-secondary"
          }">${r.type}</span></td>
        <td>${new Date(r.generatedOn).toLocaleString()}</td>
        <td>${r.size}</td>
        <td>
          <button class="btn btn-sm btn-outline-primary me-1"
            onclick="downloadReport('${r.id}', '${r.name}', '${r.type}')">
            <i class="fas fa-download"></i>
          </button>
          <button class="btn btn-sm btn-outline-danger"
            onclick="deleteReport('${r.id}')">
            <i class="fas fa-trash"></i>
          </button>
        </td>
      </tr>`
      )
      .join("");
  } catch (err) {
    console.error("Error loading recent reports:", err);
    container.innerHTML = `
      <tr>
        <td colspan="5" class="text-center text-danger py-4">
          <i class="fas fa-exclamation-triangle me-2"></i>
          Failed to load recent reports
        </td>
      </tr>`;
  }
}

function downloadReport(id, name, type) {
  if (!checkAuthentication()) return;
  showToast(`Rebuilding "${name}" for download...`, "info");

  // We regenerate from live data instead of storing full data in localStorage
  setTimeout(async () => {
    try {
      const format =
        document.getElementById("report-format")?.value || "pdf";

      if (type === "comprehensive") {
        await generateComprehensiveReport(
          null /* we won't pass button here */
        );
      } else if (type === "schedule") {
        await generateExamScheduleReport(null);
      } else if (type === "analytics") {
        // re-use workload as analytics demo
        await generateFacultyWorkloadReport(null);
      }

      showToast(`${name} regenerated and downloaded.`, "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to download report: " + err.message, "error");
    }
  }, 500);
}

function deleteReport(id) {
  if (!confirm("Are you sure you want to delete this report entry?")) return;

  const key = "admin_recent_reports";
  const list = JSON.parse(localStorage.getItem(key) || "[]");
  const filtered = list.filter((r) => r.id !== id);
  localStorage.setItem(key, JSON.stringify(filtered));
  loadRecentReports();
  showToast("Report entry removed.", "success");
}

// ==================== GLOBAL LOADER ====================

async function loadReportsData() {
  if (!checkAuthentication()) return;
  try {
    await loadReportsStatistics();
    await loadRecentReports();
  } catch (err) {
    console.error("Error loading reports data:", err);
    showError("Failed to load reports data");
  }
}

// ==================== EXPORT TO WINDOW FOR ADMIN DASHBOARD ====================

window.displayReports = displayReports;
window.generateComprehensiveReport = generateComprehensiveReport;
window.generateExamScheduleReport = generateExamScheduleReport;
window.generateFacultyWorkloadReport = generateFacultyWorkloadReport;
window.generateRoomUtilizationReport = generateRoomUtilizationReport;
window.loadReportsData = loadReportsData;
window.loadRecentReports = loadRecentReports;
window.downloadReport = downloadReport;
window.deleteReport = deleteReport;
