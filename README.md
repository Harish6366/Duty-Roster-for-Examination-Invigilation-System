🎓 Duty Roster for Examination Invigilation System
A robust Full-Stack Web Application designed to automate the scheduling of faculty for exam invigilation duties. This system replaces manual spreadsheet processes with an intelligent Auto-Allocation Algorithm that respects seniority, availability, and workload constraints.

🚀 Key Features
Role-Based Access Control (RBAC): Secure login for Admins and Faculty.
Intelligent Auto-Assignment: Automatically assigns duties while checking:
⛔ Seniority: Professors are exempted.
📅 Availability: Respects blocked dates set by faculty.
⚖️ Workload: Limits faculty to a maximum of 2 duties per day.
⚔️ Time Conflicts: Prevents double-booking.
Substitution Workflow: Faculty can request duty substitutions; Admins approve/reject them.
Exam Management: Manage Exams, Blocks, Floors, and Room Capacities.
Reporting: Auto-generate PDF reports for schedules and faculty workload.
Real-Time Status: Automated updates for "Upcoming", "Ongoing", and "Completed" exams.

🛠️ Technology Stack
Frontend: HTML5, CSS3, Bootstrap 5, Vanilla JavaScript (ES6+).
Backend: Node.js, Express.js.
Database: MongoDB (Mongoose ODM).
Authentication: JWT (JSON Web Token) & Bcrypt.js.
Tools: VS Code, Postman, jsPDF (for reports).

📋 Prerequisites
Before running the project, ensure you have the following installed:
Node.js (v14 or higher) - Download
MongoDB (Locally installed or MongoDB Atlas account) - Download
VS Code (Recommended editor).
Live Server Extension for VS Code (Recommended for running the frontend).

⚙️ Installation & Setup Steps

1. Clone or Download the Project
   Extract the project folder to your local machine.

2. Backend Setup
   Open the terminal and navigate to the backend folder:
   code
   Bash
   cd backend
   Install the required dependencies:
   code
   Bash
   npm install

Configure Environment Variables:
Create a new file named .env inside the backend folder.
Paste the following configuration inside it:
code
Env
PORT=50002
MONGO_URI=mongodb://localhost:27017/exam_scheduler
JWT_SECRET=your_secret_key_here
(Note: If using MongoDB Atlas, replace the MONGO_URI with your cloud connection string).

3. Run the Backend Server
   In the backend terminal, run:
   code
   Bash
   npm start
   You should see: Server running on port 50002 and MongoDB Connected.

4. Frontend Setup
   Open the project root folder in VS Code.
   Navigate to the frontend folder.
   Right-click on index.html and select "Open with Live Server".
   (If you don't have Live Server, you can just open the file in Chrome, but some API features might be blocked by CORS policies).

🖥️ Usage Guide (Test Credentials)

Once the application is running, use the following credentials to test the system:
👨‍💼 Administrator Login
Email: admin@college.edu
Password: admin123
Capabilities: Add Faculty, Create Exams, Run Auto-Assign,Manual Assignment, Approve Substitutions, Generate Reports.

👩‍🏫 Faculty Login
Email: faculty@college.edu (or add a new one via Admin)
Password: password123
Capabilities: View Schedule, Block Dates (Availability), Request Substitution.
