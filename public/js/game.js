// Design Survivor: Офисный Кошмар с Игнатием

class DesignSurvivor {
  constructor() {
    this.player = null;
    this.ws = null;
    this.currentTask = null;
    this.players = [];
    this.tasks = [];
    
    this.init();
  }
  
  init() {
    this.setupEventListeners();
    this.connectWebSocket();
  }
  
  setupEventListeners() {
    // Регистрация игрока
    document.getElementById('register-btn').addEventListener('click', () => this.registerPlayer());
    document.getElementById('player-name').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') this.registerPlayer();
    });
    
    // Использование кофе
    document.getElementById('use-coffee-btn').addEventListener('click', () => this.useCoffee());
    
    // Закрытие мини-игры
    document.getElementById('close-minigame').addEventListener('click', () => this.closeMinigame());
    
    // Отмазки
    document.querySelectorAll('.excuse-btn').forEach(btn => {
      btn.addEventListener('click', () => this.submitExcuse(btn.dataset.excuse));
    });
    
    document.getElementById('cancel-dodge').addEventListener('click', () => {
      document.getElementById('dodge-modal').classList.add('hidden');
    });
  }
  
  connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    this.ws = new WebSocket(`${protocol}//${window.location.host}`);
    
    this.ws.onopen = () => {
      console.log('Подключено к серверу');
    };
    
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.handleWebSocketMessage(data);
    };
    
    this.ws.onclose = () => {
      console.log('Соединение закрыто, переподключение...');
      setTimeout(() => this.connectWebSocket(), 3000);
    };
  }
  
  handleWebSocketMessage(data) {
    switch(data.type) {
      case 'init_state':
        this.players = data.state.players;
        this.tasks = data.state.tasks;
        this.updateLeaderboard();
        this.renderTasks();
        break;
        
      case 'player_joined':
        this.players.push(data.player);
        this.updateLeaderboard();
        this.showNotification(`🎉 ${data.player.name} присоединился к офису!`, 'success');
        break;
        
      case 'new_task':
        this.tasks.push(data.task);
        this.renderTasks();
        if (data.bossMessage) {
          this.showBossMessage(data.bossMessage);
        }
        break;
        
      case 'task_assigned':
        this.updateTask(data.task);
        break;
        
      case 'task_completed':
        this.updateTask(data.task);
        if (data.player.id === this.player.id) {
          this.player = data.player;
          this.updatePlayerStats();
          this.showNotification(`✅ Задача выполнена! +${data.task.reward}₽`, 'success');
        }
        break;
        
      case 'task_dodged':
        this.updateTask(data.task);
        if (data.player.id === this.player.id) {
          this.player = data.player;
          this.updatePlayerStats();
          if (data.success) {
            this.showNotification(`🎭 Отмазка удалась!`, 'success');
          } else {
            this.showNotification(`❌ Отмазка не прошла, стресс +15`, 'error');
          }
        }
        break;
        
      case 'coffee_used':
        if (data.player.id === this.player.id) {
          this.player = data.player;
          this.updatePlayerStats();
          this.showNotification(`☕ Кофе выпит! Энергия восстановлена`, 'success');
        }
        break;
    }
  }
  
  async registerPlayer() {
    const nameInput = document.getElementById('player-name');
    const name = nameInput.value.trim();
    
    if (!name) {
      this.showNotification('⚠️ Введите имя!', 'warning');
      return;
    }
    
    try {
      const response = await fetch('/api/player/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      
      const result = await response.json();
      
      if (result.success) {
        this.player = result.player;
        this.switchScreen('game-screen');
        this.updatePlayerStats();
        this.showNotification(`🎨 Добро пожаловать, ${this.player.name}!`, 'success');
      }
    } catch (error) {
      this.showNotification('❌ Ошибка регистрации', 'error');
      console.error(error);
    }
  }
  
  updatePlayerStats() {
    if (!this.player) return;
    
    document.getElementById('player-display-name').textContent = this.player.name;
    document.getElementById('player-level').textContent = this.player.level;
    document.getElementById('stress-bar').style.width = `${this.player.stress}%`;
    document.getElementById('stress-value').textContent = `${this.player.stress}%`;
    document.getElementById('energy-bar').style.width = `${this.player.energy}%`;
    document.getElementById('energy-value').textContent = `${this.player.energy}%`;
    document.getElementById('reputation-bar').style.width = `${this.player.reputation}%`;
    document.getElementById('reputation-value').textContent = this.player.reputation;
    document.getElementById('coffee-count').textContent = this.player.coffee;
    document.getElementById('salary-value').textContent = this.player.salary;
    document.getElementById('tasks-completed').textContent = this.player.tasksCompleted;
    document.getElementById('tasks-dodged').textContent = this.player.tasksDodged;
    
    // Проверка на выгорание
    if (this.player.stress >= 100) {
      this.showNotification('😵 Выгорание! Нужен отпуск!', 'error');
    }
  }
  
  updateLeaderboard() {
    const leaderboardList = document.getElementById('leaderboard-list');
    const sortedPlayers = [...this.players].sort((a, b) => b.salary - a.salary);
    
    leaderboardList.innerHTML = sortedPlayers.map(player => `
      <div class="leaderboard-item">
        <div>
          <div class="name">${player.name}</div>
          <div class="level">${player.level}</div>
        </div>
        <div class="score">${player.salary}₽</div>
      </div>
    `).join('');
    
    document.getElementById('player-count').textContent = this.players.length;
  }
  
  renderTasks() {
    const tasksList = document.getElementById('tasks-list');
    const pendingTasks = this.tasks.filter(t => t.status === 'pending');
    
    if (pendingTasks.length === 0) {
      tasksList.innerHTML = '<p style="text-align:center;color:#666;padding:2rem;">Пока задач нет... Игнатий отдыхает 😴</p>';
      return;
    }
    
    tasksList.innerHTML = pendingTasks.map(task => `
      <div class="task-card ${task.difficulty >= 4 ? 'urgent' : ''}">
        <div class="task-header">
          <span class="task-title">${task.title}</span>
          <span class="task-type">${task.type}</span>
        </div>
        <div class="task-meta">
          <span>😤 Стресс: ${task.stress}</span>
          <span>💰 Награда: ${task.reward}₽</span>
          <span>⭐ Сложность: ${'★'.repeat(task.difficulty)}</span>
        </div>
        <div class="task-actions">
          <button class="task-btn accept" onclick="game.acceptTask('${task.id}')">
            ✅ Выполнить
          </button>
          <button class="task-btn dodge" onclick="game.openDodgeModal('${task.id}')">
            🎭 Отмазаться
          </button>
        </div>
      </div>
    `).join('');
  }
  
  updateTask(updatedTask) {
    const index = this.tasks.findIndex(t => t.id === updatedTask.id);
    if (index !== -1) {
      this.tasks[index] = updatedTask;
      this.renderTasks();
    }
  }
  
  async acceptTask(taskId) {
    if (!this.player) return;
    
    try {
      const response = await fetch('/api/task/assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId, playerId: this.player.id })
      });
      
      const result = await response.json();
      
      if (result.success) {
        const task = this.tasks.find(t => t.id === taskId);
        this.currentTask = task;
        this.openMinigame(task);
      }
    } catch (error) {
      this.showNotification('❌ Ошибка принятия задачи', 'error');
      console.error(error);
    }
  }
  
  openDodgeModal(taskId) {
    this.currentTask = this.tasks.find(t => t.id === taskId);
    document.getElementById('dodge-modal').classList.remove('hidden');
  }
  
  async submitExcuse(excuse) {
    if (!this.player || !this.currentTask) return;
    
    try {
      const response = await fetch('/api/task/dodge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: this.currentTask.id,
          playerId: this.player.id,
          excuse
        })
      });
      
      const result = await response.json();
      document.getElementById('dodge-modal').classList.add('hidden');
      
      if (result.success) {
        // Уведомление покажется через WebSocket
      }
    } catch (error) {
      this.showNotification('❌ Ошибка отмазки', 'error');
      console.error(error);
    }
  }
  
  async useCoffee() {
    if (!this.player) return;
    
    try {
      const response = await fetch('/api/player/use-coffee', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: this.player.id })
      });
      
      const result = await response.json();
      
      if (result.success) {
        // Обновление придёт через WebSocket
      } else {
        this.showNotification(result.error, 'warning');
      }
    } catch (error) {
      this.showNotification('❌ Ошибка', 'error');
      console.error(error);
    }
  }
  
  openMinigame(task) {
    const minigameSection = document.getElementById('minigame-section');
    const minigameTitle = document.getElementById('minigame-title');
    const minigameContent = document.getElementById('minigame-content');
    
    minigameTitle.textContent = task.title;
    
    // Генерация мини-игры в зависимости от типа
    switch(task.type) {
      case 'clicker':
        this.renderClickerGame(task, minigameContent);
        break;
      case 'timer':
        this.renderTimerGame(task, minigameContent);
        break;
      case 'quiz':
        this.renderQuizGame(task, minigameContent);
        break;
      case 'qte':
        this.renderQTEGame(task, minigameContent);
        break;
      case 'search':
        this.renderSearchGame(task, minigameContent);
        break;
      case 'choice':
        this.renderChoiceGame(task, minigameContent);
        break;
      default:
        minigameContent.innerHTML = '<p>Игра в разработке...</p>';
    }
    
    minigameSection.classList.remove('hidden');
  }
  
  renderClickerGame(task, container) {
    let clicks = 0;
    const targetClicks = 10 + task.difficulty * 5;
    
    container.innerHTML = `
      <div style="text-align:center;">
        <p>Кликай быстро! Осталось кликов: <strong id="clicks-left">${targetClicks}</strong></p>
        <button id="click-btn" class="btn primary" style="font-size:2rem;padding:2rem 4rem;margin:2rem 0;">
          🖱️ КЛИК!
        </button>
        <div id="click-progress" style="background:#e9ecef;border-radius:10px;height:30px;">
          <div id="click-bar" style="background:linear-gradient(90deg,#667eea,#764ba2);height:100%;width:0%;border-radius:10px;transition:width 0.1s;"></div>
        </div>
      </div>
    `;
    
    const clickBtn = document.getElementById('click-btn');
    const clicksLeft = document.getElementById('clicks-left');
    const clickBar = document.getElementById('click-bar');
    
    clickBtn.addEventListener('click', () => {
      clicks++;
      const remaining = targetClicks - clicks;
      clicksLeft.textContent = remaining;
      clickBar.style.width = `${(clicks / targetClicks) * 100}%`;
      
      if (remaining <= 0) {
        this.completeTask(100);
      }
    });
  }
  
  renderTimerGame(task, container) {
    const timeLimit = 10 + task.difficulty * 3;
    let timeLeft = timeLimit;
    
    container.innerHTML = `
      <div style="text-align:center;">
        <p>Успей нажать кнопку до истечения времени!</p>
        <div id="timer-display" style="font-size:4rem;font-weight:700;color:#667eea;margin:2rem 0;">
          ${timeLeft}с
        </div>
        <button id="stop-btn" class="btn primary" style="font-size:1.5rem;padding:1.5rem 3rem;">
          ⏹️ СТОП!
        </button>
      </div>
    `;
    
    const timerDisplay = document.getElementById('timer-display');
    const stopBtn = document.getElementById('stop-btn');
    
    const timer = setInterval(() => {
      timeLeft--;
      timerDisplay.textContent = `${timeLeft}с`;
      
      if (timeLeft <= 0) {
        clearInterval(timer);
        this.completeTask(0);
      }
    }, 1000);
    
    stopBtn.addEventListener('click', () => {
      clearInterval(timer);
      const score = Math.max(0, timeLeft * 10);
      this.completeTask(score);
    });
  }
  
  renderQuizGame(task, container) {
    const questions = [
      { q: 'Что хотел заказчик?', a: ['Логотип побольше', 'Всё переделать', 'Сделать как у Apple', 'Не знает сам'] },
      { q: 'Какой цвет выбрать?', a: ['Синий', 'Красный', 'Зелёный', 'Все сразу'] },
      { q: 'Где разместить логотип?', a: ['В центре', 'В углу', 'На каждой странице', 'Пусть плавает'] }
    ];
    
    const currentQuestion = questions[Math.floor(Math.random() * questions.length)];
    
    container.innerHTML = `
      <div style="text-align:center;">
        <p style="font-size:1.3rem;margin-bottom:2rem;">${currentQuestion.q}</p>
        <div id="quiz-options" style="display:grid;gap:1rem;">
          ${currentQuestion.a.map((opt, i) => `
            <button class="btn secondary quiz-option" data-index="${i}" style="width:100%;">
              ${opt}
            </button>
          `).join('')}
        </div>
      </div>
    `;
    
    document.querySelectorAll('.quiz-option').forEach(btn => {
      btn.addEventListener('click', () => {
        const score = btn.dataset.index === '3' ? 100 : 50; // Последний вариант всегда правильный :)
        this.completeTask(score);
      });
    });
  }
  
  renderQTEGame(task, container) {
    const sequence = ['←', '→', '↑', '↓'].sort(() => Math.random() - 0.5).slice(0, 2 + task.difficulty);
    let currentIndex = 0;
    
    container.innerHTML = `
      <div style="text-align:center;">
        <p>Повторяй последовательность!</p>
        <div id="qte-sequence" style="font-size:3rem;margin:2rem 0;">
          ${sequence.map((s, i) => `<span id="qte-${i}" style="opacity:${i===0?1:0.3};margin:0 0.5rem;">${s}</span>`).join('')}
        </div>
        <div id="qte-controls" style="display:grid;grid-template-columns:repeat(2,1fr);gap:1rem;max-width:200px;margin:0 auto;">
          <button class="btn secondary qte-btn" data-key="ArrowLeft">←</button>
          <button class="btn secondary qte-btn" data-key="ArrowUp">↑</button>
          <button class="btn secondary qte-btn" data-key="ArrowDown">↓</button>
          <button class="btn secondary qte-btn" data-key="ArrowRight">→</button>
        </div>
      </div>
    `;
    
    const keyMap = { 'ArrowLeft': '←', 'ArrowRight': '→', 'ArrowUp': '↑', 'ArrowDown': '↓' };
    
    document.querySelectorAll('.qte-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pressedKey = keyMap[btn.dataset.key];
        if (pressedKey === sequence[currentIndex]) {
          document.getElementById(`qte-${currentIndex}`).style.opacity = '0.3';
          currentIndex++;
          
          if (currentIndex >= sequence.length) {
            this.completeTask(100);
          } else {
            document.getElementById(`qte-${currentIndex}`).style.opacity = '1';
          }
        } else {
          this.completeTask(0);
        }
      });
    });
  }
  
  renderSearchGame(task, container) {
    const positions = Array.from({length: 9}, (_, i) => i);
    const filePosition = Math.floor(Math.random() * 9);
    
    container.innerHTML = `
      <div style="text-align:center;">
        <p>Найди исчезнувший файл!</p>
        <div id="search-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;max-width:300px;margin:2rem auto;">
          ${positions.map(i => `
            <button class="btn secondary search-cell" data-index="${i}" style="padding:2rem;font-size:1.5rem;">
              📁
            </button>
          `).join('')}
        </div>
      </div>
    `;
    
    document.querySelectorAll('.search-cell').forEach(btn => {
      btn.addEventListener('click', () => {
        if (parseInt(btn.dataset.index) === filePosition) {
          btn.textContent = '💾';
          this.completeTask(100);
        } else {
          btn.textContent = '❌';
          btn.disabled = true;
        }
      });
    });
  }
  
  renderChoiceGame(task, container) {
    const responses = [
      'Хорошо, сделаю!',
      'Это невозможно...',
      'Нужно больше ТЗ',
      'Перенесём на следующую неделю?'
    ];
    
    container.innerHTML = `
      <div style="text-align:center;">
        <p>Выберите дипломатичный ответ:</p>
        <div style="display:grid;gap:1rem;margin-top:2rem;">
          ${responses.map((resp, i) => `
            <button class="btn secondary response-btn" data-index="${i}" style="width:100%;text-align:left;">
              ${resp}
            </button>
          `).join('')}
        </div>
      </div>
    `;
    
    document.querySelectorAll('.response-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const score = btn.dataset.index === '2' ? 100 : 50; // "Нужно больше ТЗ" - лучший ответ
        this.completeTask(score);
      });
    });
  }
  
  async completeTask(score) {
    if (!this.player || !this.currentTask) return;
    
    try {
      const response = await fetch('/api/task/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          taskId: this.currentTask.id,
          playerId: this.player.id,
          score
        })
      });
      
      const result = await response.json();
      
      if (result.success) {
        this.closeMinigame();
        // Обновление придёт через WebSocket
      }
    } catch (error) {
      this.showNotification('❌ Ошибка завершения задачи', 'error');
      console.error(error);
    }
  }
  
  closeMinigame() {
    document.getElementById('minigame-section').classList.add('hidden');
    this.currentTask = null;
  }
  
  switchScreen(screenId) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(screenId).classList.add('active');
  }
  
  showNotification(message, type = 'info') {
    const notifications = document.getElementById('notifications');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    notifications.appendChild(notification);
    
    setTimeout(() => {
      notification.style.animation = 'slideIn 0.3s reverse';
      setTimeout(() => notification.remove(), 300);
    }, 3000);
  }
  
  showBossMessage(message) {
    this.showNotification(`👔 ${message}`, 'warning');
  }
}

// Инициализация игры
const game = new DesignSurvivor();
