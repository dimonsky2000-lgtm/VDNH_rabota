const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// Initialize data file if it doesn't exist
if (!fs.existsSync(DATA_FILE)) {
    const initialData = {
        employees: [],
        tasks: []
    };
    fs.writeFileSync(DATA_FILE, JSON.stringify(initialData, null, 2));
}

// Load data
function loadData() {
    const data = fs.readFileSync(DATA_FILE);
    return JSON.parse(data);
}

// Save data
function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// API Routes

// Get all employees
app.get('/api/employees', (req, res) => {
    const data = loadData();
    res.json(data.employees);
});

// Create employee profile
app.post('/api/employees', (req, res) => {
    const data = loadData();
    const newEmployee = {
        id: Date.now(),
        name: req.body.name,
        email: req.body.email,
        role: req.body.role,
        avatar: req.body.avatar || '',
        createdAt: new Date().toISOString()
    };
    data.employees.push(newEmployee);
    saveData(data);
    res.json(newEmployee);
});

// Update employee
app.put('/api/employees/:id', (req, res) => {
    const data = loadData();
    const index = data.employees.findIndex(e => e.id === parseInt(req.params.id));
    if (index !== -1) {
        data.employees[index] = { ...data.employees[index], ...req.body };
        saveData(data);
        res.json(data.employees[index]);
    } else {
        res.status(404).json({ error: 'Employee not found' });
    }
});

// Delete employee
app.delete('/api/employees/:id', (req, res) => {
    const data = loadData();
    data.employees = data.employees.filter(e => e.id !== parseInt(req.params.id));
    saveData(data);
    res.json({ success: true });
});

// Get all tasks
app.get('/api/tasks', (req, res) => {
    const data = loadData();
    res.json(data.tasks);
});

// Create task
app.post('/api/tasks', (req, res) => {
    const data = loadData();
    const newTask = {
        id: Date.now(),
        title: req.body.title,
        description: req.body.description,
        assignedTo: req.body.assignedTo,
        createdBy: req.body.createdBy,
        status: req.body.status || 'pending',
        priority: req.body.priority || 'medium',
        startDate: req.body.startDate,
        endDate: req.body.endDate,
        progress: req.body.progress || 0,
        createdAt: new Date().toISOString()
    };
    data.tasks.push(newTask);
    saveData(data);
    res.json(newTask);
});

// Update task
app.put('/api/tasks/:id', (req, res) => {
    const data = loadData();
    const index = data.tasks.findIndex(t => t.id === parseInt(req.params.id));
    if (index !== -1) {
        data.tasks[index] = { ...data.tasks[index], ...req.body };
        saveData(data);
        res.json(data.tasks[index]);
    } else {
        res.status(404).json({ error: 'Task not found' });
    }
});

// Delete task
app.delete('/api/tasks/:id', (req, res) => {
    const data = loadData();
    data.tasks = data.tasks.filter(t => t.id !== parseInt(req.params.id));
    saveData(data);
    res.json({ success: true });
});

// Update task progress
app.patch('/api/tasks/:id/progress', (req, res) => {
    const data = loadData();
    const index = data.tasks.findIndex(t => t.id === parseInt(req.params.id));
    if (index !== -1) {
        data.tasks[index].progress = req.body.progress;
        if (req.body.progress >= 100) {
            data.tasks[index].status = 'completed';
        }
        saveData(data);
        res.json(data.tasks[index]);
    } else {
        res.status(404).json({ error: 'Task not found' });
    }
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
