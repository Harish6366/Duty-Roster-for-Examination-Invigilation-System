# 🎓 Duty Roster for Examination Invigilation System

A robust full-stack web application designed to automate the scheduling of faculty for examination invigilation duties. This system replaces manual spreadsheet-based processes with an intelligent Auto-Allocation Algorithm that considers faculty seniority, availability, workload, and scheduling constraints.

## 🚀 Key Features

- **Role-Based Access Control (RBAC):** Secure login for Admins and Faculty.
- **Intelligent Auto-Assignment:** Automatically assigns invigilation duties while considering:
  - **Seniority:** Professors are exempted from invigilation duties.
  - **Availability:** Respects blocked dates submitted by faculty.
  - **Workload:** Limits faculty to a maximum of two duties per day.
  - **Time Conflicts:** Prevents double-booking of faculty.
- **Substitution Workflow:** Faculty can request duty substitutions, which Admins can approve or reject.
- **Exam Management:** Manage examinations, blocks, floors, and room capacities.
- **Reporting:** Generate PDF reports for examination schedules and faculty workloads.
- **Real-Time Status:** Automatically updates examination statuses to Upcoming, Ongoing, and Completed.

## 📸 Screenshots

### 1. Secure Login Page
![Login Page](screenshots/login.png)

### 2. Admin Dashboard
![Admin Dashboard](screenshots/admin-dashboard.png)

### 3. Faculty Management
![Faculty Management](screenshots/faculty-management.png)

### 4. Exam Management
![Exam Management](screenshots/exam-management.png)

### 5. Manual Duty Allocation
![Manual Duty Allocation](screenshots/manual-assignment.png)

### 6. Automatic Duty Allocation
![Automatic Duty Allocation](screenshots/auto-allocation.png)

### 7. Faculty Dashboard
![Faculty Dashboard](screenshots/faculty-dashboard.png)


### 8. Faculty Duty Schedule
![Faculty Duty Schedule](screenshots/faculty-dashboard.png)



### 9. Faculty Availability Updates
![Faculty Availability Updates](screenshots/faculty-availability.png)


### 10. Substitution Request/Status
![Substitution Management](screenshots/sub_request.png)

### 11. Substitution Management
![Substitution Management](screenshots/substitution.png)

### 12. Reports
![Reports](screenshots/reports.png)

## 🛠️ Technology Stack

**Frontend**
- HTML5
- CSS3
- Bootstrap 5
- Vanilla JavaScript (ES6+)

**Backend**
- Node.js
- Express.js

**Database**
- MongoDB
- Mongoose ODM

**Authentication & Security**
- JSON Web Tokens (JWT)
- Bcrypt.js

**Tools & Libraries**
- Visual Studio Code
- Postman
- jsPDF

## 📋 Prerequisites

Before running the project, ensure the following are installed:

- [Node.js](https://nodejs.org/) (v14 or higher)
- [MongoDB](https://www.mongodb.com/try/download/community) or a MongoDB Atlas account
- [Visual Studio Code](https://code.visualstudio.com/)
- Live Server extension for VS Code (recommended)

## ⚙️ Installation & Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Harish6366/YOUR-REPOSITORY-NAME.git
```

Navigate into the project directory:

```bash
cd YOUR-REPOSITORY-NAME
```

### 2. Backend Setup

Navigate to the backend directory:

```bash
cd backend
```

Install the required dependencies:

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file inside the `backend` directory and add:

```env
PORT=50002
MONGO_URI=mongodb://localhost:27017/exam_scheduler
JWT_SECRET=your_secret_key_here
```

**Note:** If you are using MongoDB Atlas, replace `MONGO_URI` with your MongoDB Atlas connection string.

### 4. Start the Backend Server

Run the following command from the backend directory:

```bash
npm start
```

The server should start on port `50002`, and the terminal should indicate that MongoDB is connected.

### 5. Frontend Setup

Open the project root folder in VS Code.

Navigate to the `frontend` directory, right-click on `index.html`, and select **Open with Live Server**.

Alternatively, open `index.html` directly in your browser. Some API features may require proper CORS configuration.

## 🔐 Test Credentials

Use the following credentials to explore the application.

### Administrator Login

| Field | Value |
|---|---|
| Email | admin@college.edu |
| Password | admin123 |

**Admin capabilities:**
- Add and manage faculty.
- Create and manage examinations.
- Run automatic duty allocation.
- Assign duties manually.
- Approve or reject substitution requests.
- Generate reports.

### Faculty Login

| Field | Value |
|---|---|
| Email | faculty@college.edu |
| Password | password123 |

**Faculty capabilities:**
- View assigned duty schedules.
- Manage availability by blocking dates.
- Request duty substitutions.

*Note: These are demonstration credentials. Ensure demo accounts and passwords are changed or removed before deploying the application publicly.*

## 🔮 Future Improvements

- Enhanced scheduling and optimization algorithms.
- Advanced faculty workload analytics.
- Email notifications for duty assignments and substitutions.
- Improved reporting and dashboard visualizations.

## 👨‍💻 Author

**Harish Naik**

GitHub: [Harish6366](https://github.com/Harish6366)