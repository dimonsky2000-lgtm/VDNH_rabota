# Design Department Manager

A web-based task and team management system for design departments (up to 15 people), similar to Ujail.

## Features

- **Employee Profiles**: Team members can create and manage their own profiles
- **Task Management**: Create, assign, and track tasks with deadlines
- **Progress Tracking**: Update task progress with visual progress bars
- **Manager Controls**: Department managers can assign tasks to team members
- **Real-time Dashboard**: Everyone can see all tasks and team members
- **Data Persistence**: All data is saved locally in JSON format

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Start the Server
```bash
npm start
```

### 3. Open in Browser
Navigate to: http://localhost:3000

## Usage

### Adding Team Members
1. Click "+ Add Member" button
2. Fill in name, email, role, and optional avatar URL
3. Click "Add Member"

### Creating Tasks
1. Click "+ Create Task" button
2. Enter task details (title, description)
3. Assign to a team member
4. Set priority, start date, and end date
5. Click "Create Task"

### Updating Progress
1. Click "Update Progress" on any task card
2. Enter completion percentage (0-100%)
3. Task automatically marks as "completed" at 100%

## API Endpoints

### Employees
- `GET /api/employees` - Get all employees
- `POST /api/employees` - Create new employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Delete employee

### Tasks
- `GET /api/tasks` - Get all tasks
- `POST /api/tasks` - Create new task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `PATCH /api/tasks/:id/progress` - Update task progress

## File Structure

```
/workspace
├── server.js          # Express backend server
├── package.json       # Node.js dependencies
├── data.json          # Local data storage (auto-created)
└── public/
    └── index.html     # Frontend interface
```

## Technology Stack

- **Backend**: Node.js with Express
- **Frontend**: HTML5, CSS3, Vanilla JavaScript
- **Storage**: JSON file-based persistence
- **Styling**: Custom CSS with gradient themes

## Notes

- Data is stored locally in `data.json`
- Perfect for small teams (up to 15 members)
- No database setup required
- All team members share the same view
