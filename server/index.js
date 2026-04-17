const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, '../public')));
app.use(express.json());

// Игровое состояние
const gameState = {
  players: new Map(), // id -> {id, name, role, stress, energy, coffee, reputation, salary, level}
  tasks: [], // активные задачи
  boss: { name: 'Игнатий', mood: 'neutral' },
  gameStarted: false,
  day: 1
};

// Генератор случайных задач от Игнатия
const taskTemplates = [
  { title: 'Срочные правки логотипа', type: 'clicker', difficulty: 1, stress: 10, reward: 50 },
  { title: 'Переделать всё с нуля', type: 'qte', difficulty: 3, stress: 25, reward: 150 },
  { title: 'Угадай что хотел заказчик', type: 'quiz', difficulty: 2, stress: 15, reward: 80 },
  { title: 'Горящий дедлайн', type: 'timer', difficulty: 4, stress: 30, reward: 200 },
  { title: 'Найти исчезнувший файл', type: 'search', difficulty: 2, stress: 20, reward: 100 },
  { title: 'Ответить на письмо счастья', type: 'choice', difficulty: 1, stress: 5, reward: 30 },
  { title: 'Сделать за вчера', type: 'timer', difficulty: 5, stress: 40, reward: 300 },
  { title: 'Правки после утверждения', type: 'clicker', difficulty: 2, stress: 15, reward: 60 }
];

function generateTask() {
  const template = taskTemplates[Math.floor(Math.random() * taskTemplates.length)];
  return {
    id: uuidv4(),
    ...template,
    assignedTo: null,
    createdAt: Date.now(),
    status: 'pending'
  };
}

// REST API
app.get('/api/game/state', (req, res) => {
  res.json({
    players: Array.from(gameState.players.values()),
    tasks: gameState.tasks,
    boss: gameState.boss,
    gameStarted: gameState.gameStarted,
    day: gameState.day
  });
});

app.post('/api/player/register', (req, res) => {
  const { name } = req.body;
  if (!name || name.trim().length === 0) {
    return res.status(400).json({ error: 'Имя обязательно' });
  }
  
  const playerId = uuidv4();
  const player = {
    id: playerId,
    name: name.trim(),
    role: 'designer',
    stress: 0,
    energy: 100,
    coffee: 3,
    reputation: 50,
    salary: 1000,
    level: 'Junior',
    tasksCompleted: 0,
    tasksDodged: 0
  };
  
  gameState.players.set(playerId, player);
  broadcast({ type: 'player_joined', player });
  
  res.json({ success: true, player });
});

app.post('/api/task/assign', (req, res) => {
  const { taskId, playerId } = req.body;
  const task = gameState.tasks.find(t => t.id === taskId);
  const player = gameState.players.get(playerId);
  
  if (!task || !player) {
    return res.status(404).json({ error: 'Задача или игрок не найдены' });
  }
  
  task.assignedTo = playerId;
  task.status = 'in_progress';
  broadcast({ type: 'task_assigned', task, player });
  
  res.json({ success: true });
});

app.post('/api/task/dodge', (req, res) => {
  const { taskId, playerId, excuse } = req.body;
  const task = gameState.tasks.find(t => t.id === taskId);
  const player = gameState.players.get(playerId);
  
  if (!task || !player) {
    return res.status(404).json({ error: 'Задача или игрок не найдены' });
  }
  
  // Шанс успешной отмазки зависит от репутации
  const successChance = player.reputation / 100;
  const success = Math.random() < successChance;
  
  if (success) {
    task.status = 'dodged';
    player.tasksDodged++;
    player.reputation = Math.max(0, player.reputation - 5);
    broadcast({ type: 'task_dodged', task, player, success: true, excuse });
  } else {
    player.stress = Math.min(100, player.stress + 15);
    broadcast({ type: 'task_dodged', task, player, success: false, excuse });
  }
  
  res.json({ success: true, dodged: success });
});

app.post('/api/task/complete', (req, res) => {
  const { taskId, playerId, score } = req.body;
  const task = gameState.tasks.find(t => t.id === taskId);
  const player = gameState.players.get(playerId);
  
  if (!task || !player) {
    return res.status(404).json({ error: 'Задача или игрок не найдены' });
  }
  
  task.status = 'completed';
  player.salary += task.reward;
  player.reputation = Math.min(100, player.reputation + 5);
  player.tasksCompleted++;
  player.stress = Math.min(100, player.stress + task.stress);
  
  // Проверка уровня
  if (player.tasksCompleted >= 5 && player.level === 'Junior') player.level = 'Middle';
  if (player.tasksCompleted >= 15 && player.level === 'Middle') player.level = 'Senior';
  if (player.tasksCompleted >= 30 && player.level === 'Senior') player.level = 'Lead';
  
  broadcast({ type: 'task_completed', task, player, score });
  
  res.json({ success: true });
});

app.post('/api/player/use-coffee', (req, res) => {
  const { playerId } = req.body;
  const player = gameState.players.get(playerId);
  
  if (!player || player.coffee <= 0) {
    return res.status(400).json({ error: 'Нет кофе или игрок не найден' });
  }
  
  player.coffee--;
  player.energy = Math.min(100, player.energy + 30);
  player.stress = Math.max(0, player.stress - 10);
  
  broadcast({ type: 'coffee_used', player });
  
  res.json({ success: true, player });
});

// WebSocket для реального времени
wss.on('connection', (ws) => {
  console.log('Новое подключение');
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      if (data.type === 'boss_task') {
        // Игнатий ставит новую задачу
        const newTask = generateTask();
        gameState.tasks.push(newTask);
        broadcast({ type: 'new_task', task: newTask });
      }
    } catch (e) {
      console.error('Ошибка обработки сообщения:', e);
    }
  });
  
  // Отправляем текущее состояние при подключении
  ws.send(JSON.stringify({
    type: 'init_state',
    state: {
      players: Array.from(gameState.players.values()),
      tasks: gameState.tasks,
      boss: gameState.boss
    }
  }));
});

function broadcast(message) {
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(message));
    }
  });
}

// Периодическая генерация задач от Игнатия
setInterval(() => {
  if (gameState.tasks.length < 10) {
    const newTask = generateTask();
    gameState.tasks.push(newTask);
    broadcast({ type: 'new_task', task: newTask, bossMessage: `Игнатий: "${newTask.title}" - сделать ещё вчера!` });
  }
}, 15000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🎮 Design Survivor запущен на порту ${PORT}`);
  console.log(`👔 Начальник Игнатий уже готов ставить задачи!`);
});
