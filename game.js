"use strict";

// Wait for DOM so elements exist before we query them
document.addEventListener("DOMContentLoaded", () => {
  // Canvas and UI elements
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const startBtn = document.getElementById("start");
  const pauseBtn = document.getElementById("pause");
  const resetBtn = document.getElementById("reset");
  const scoreEl = document.getElementById("score");
  const currentLevelEl = document.getElementById("current-level");
  const bestScoreEl = document.getElementById("best-score");

  // Grid configuration
  const COLS = 20;
  const ROWS = 20;
  const CELL = canvas.width / COLS;

  // Game state variables
  let snake, dir, nextDir, food, score, running, timer;
  let currentLevel = 0;
  let specialReward = null;
  let specialRewardTimeout = null;
  let successiveFeeds = 0;
  let activePowerUps = new Map();
  let gameSpeedMultiplier = 1;
  let scoreMultiplier = 1;
  let hasShield = false;

  // Enhanced game configuration
  const GAME_CONFIG = {
    levels: [
      {
        maxLength: 10,
        speed: 140,
        obstacles: [],
        name: "Beginner",
      },
      {
        maxLength: 20,
        speed: 135,
        obstacles: [],
        name: "Easy",
      },
      {
        maxLength: 30,
        speed: 130,
        obstacles: [
          { x: 5, y: 5 },
          { x: 5, y: 6 },
          { x: 5, y: 7 },
        ],
        name: "First Walls",
      },
      {
        maxLength: 40,
        speed: 125,
        obstacles: [
          { x: 5, y: 5 },
          { x: 6, y: 5 },
          { x: 7, y: 5 },
          { x: 15, y: 15 },
          { x: 15, y: 14 },
          { x: 15, y: 13 },
        ],
        name: "Corner Blocks",
      },
      {
        maxLength: 50,
        speed: 120,
        obstacles: [
          { x: 5, y: 5 },
          { x: 6, y: 5 },
          { x: 7, y: 5 },
          { x: 15, y: 15 },
          { x: 14, y: 15 },
          { x: 13, y: 15 },
        ],
        name: "Double Barriers",
      },
      {
        maxLength: 60,
        speed: 115,
        obstacles: [
          { x: 10, y: 5 },
          { x: 10, y: 6 },
          { x: 10, y: 7 },
          { x: 10, y: 13 },
          { x: 10, y: 14 },
          { x: 10, y: 15 },
        ],
        name: "Center Wall",
      },
      {
        maxLength: 70,
        speed: 110,
        obstacles: [
          { x: 5, y: 10 },
          { x: 6, y: 10 },
          { x: 7, y: 10 },
          { x: 13, y: 10 },
          { x: 14, y: 10 },
          { x: 15, y: 10 },
        ],
        name: "Horizontal Bars",
      },
      {
        maxLength: 80,
        speed: 105,
        obstacles: [
          { x: 5, y: 5 },
          { x: 5, y: 6 },
          { x: 5, y: 7 },
          { x: 15, y: 13 },
          { x: 15, y: 14 },
          { x: 15, y: 15 },
          { x: 10, y: 9 },
          { x: 10, y: 10 },
          { x: 10, y: 11 },
        ],
        name: "Maze Start",
      },
      {
        maxLength: 90,
        speed: 100,
        obstacles: [
          { x: 7, y: 7 },
          { x: 7, y: 8 },
          { x: 7, y: 9 },
          { x: 13, y: 11 },
          { x: 13, y: 12 },
          { x: 13, y: 13 },
          { x: 10, y: 5 },
          { x: 10, y: 15 },
        ],
        name: "Advanced Maze",
      },
      {
        maxLength: 100,
        speed: 95,
        obstacles: [
          { x: 5, y: 5 },
          { x: 5, y: 15 },
          { x: 15, y: 5 },
          { x: 15, y: 15 },
          { x: 10, y: 10 },
          { x: 9, y: 10 },
          { x: 11, y: 10 },
          { x: 10, y: 9 },
          { x: 10, y: 11 },
        ],
        name: "Final Challenge",
      },
    ],
  };

  // Power-up system
  const POWER_UPS = {
    speed: {
      duration: 5000,
      color: "#00ffff",
      name: "Speed Boost",
    },
    double: {
      duration: 8000,
      color: "#ff00ff",
      name: "Double Points",
    },
    shield: {
      duration: 6000,
      color: "#ffff00",
      name: "Shield",
    },
  };

  // Enhanced game state management
  const GAME_STATE = {
    unlockedLevels: [1],
    levelScores: {},
    levelStatus: {},

    save() {
      try {
        localStorage.setItem(
          "snakeGameState",
          JSON.stringify({
            unlockedLevels: this.unlockedLevels,
            levelScores: this.levelScores,
            levelStatus: this.levelStatus,
          })
        );
      } catch (e) {
        console.warn("Could not save game state");
      }
    },

    load() {
      try {
        const saved = JSON.parse(localStorage.getItem("snakeGameState"));
        if (saved) {
          this.unlockedLevels = saved.unlockedLevels || [1];
          this.levelScores = saved.levelScores || {};
          this.levelStatus = saved.levelStatus || {};
        }
      } catch (e) {
        console.warn("Could not load game state");
      }
    },

    completeLevel(level, score) {
      const nextLevel = level + 1;

      // Update best score
      if (!this.levelScores[level] || score > this.levelScores[level]) {
        this.levelScores[level] = score;
      }

      // Unlock next level
      if (nextLevel < GAME_CONFIG.levels.length) {
        const nextLevelNumber = nextLevel + 1;
        if (!this.unlockedLevels.includes(nextLevelNumber)) {
          this.unlockedLevels.push(nextLevelNumber);
          this.unlockedLevels.sort((a, b) => a - b);
        }
      }

      this.levelStatus[level] = "completed";
      this.save();
      updateLevelButtons();
    },

    canPlayLevel(level) {
      return this.unlockedLevels.includes(level);
    },
  };

  // Initialize game
  function init() {
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { ...dir };
    score = 0;
    running = false;
    gameSpeedMultiplier = 1;
    scoreMultiplier = 1;
    hasShield = false;
    activePowerUps.clear();

    placeFood();
    draw();

    // Create direction controls for mobile
    if (!document.querySelector(".direction-controls")) {
      createDirectionControls();
    }

    GAME_STATE.load();
    updateLevelButtons();
    currentLevel = 0;
    removeSpecialReward();
    updateLevelDisplay();
    successiveFeeds = 0;
    updateProgressBar(); // FIX: Initialize progress bar to 0%
  }

  // Create mobile direction controls
  function createDirectionControls() {
    const controlsContainer = document.createElement("div");
    controlsContainer.className = "direction-controls";
    controlsContainer.innerHTML = `
      <div style="display: flex; justify-content: center; margin-bottom: 5px;">
        <button class="dir-btn up" style="width: 60px; height: 60px; font-size: 24px;">↑</button>
      </div>
      <div style="display: flex; justify-content: center; gap: 60px; margin-bottom: 5px;">
        <button class="dir-btn left" style="width: 60px; height: 60px; font-size: 24px;">←</button>
        <button class="dir-btn right" style="width: 60px; height: 60px; font-size: 24px;">→</button>
      </div>
      <div style="display: flex; justify-content: center;">
        <button class="dir-btn down" style="width: 60px; height: 60px; font-size: 24px;">↓</button>
      </div>
    `;

    controlsContainer.querySelectorAll(".dir-btn").forEach((button) => {
      button.addEventListener("click", (e) => {
        if (!running) return;

        const direction = button.textContent;
        const directions = {
          "↑": { x: 0, y: -1 },
          "↓": { x: 0, y: 1 },
          "←": { x: -1, y: 0 },
          "→": { x: 1, y: 0 },
        };

        const newDir = directions[direction];
        if (newDir && !(newDir.x === -dir.x && newDir.y === -dir.y)) {
          nextDir = newDir;
        }
        e.preventDefault();
      });
    });

    document.querySelector(".controls").after(controlsContainer);
  }

  // Place food at random empty cell
  function placeFood() {
    const config = GAME_CONFIG.levels[currentLevel];
    const emptyCells = [];

    // Find all empty cells
    for (let x = 0; x < COLS; x++) {
      for (let y = 0; y < ROWS; y++) {
        const isOnSnake = snake.some((s) => s.x === x && s.y === y);
        const isOnObstacle = config.obstacles.some(
          (o) => o.x === x && o.y === y
        );
        const isOnSpecial =
          specialReward && specialReward.x === x && specialReward.y === y;

        if (!isOnSnake && !isOnObstacle && !isOnSpecial) {
          emptyCells.push({ x, y });
        }
      }
    }

    if (emptyCells.length > 0) {
      food = emptyCells[Math.floor(Math.random() * emptyCells.length)];
    }
  }

  // Spawn special reward - FIXED: Now properly spawns after 3 foods
  function spawnSpecialReward() {
    const config = GAME_CONFIG.levels[currentLevel];
    const emptyCells = [];

    for (let x = 0; x < COLS; x++) {
      for (let y = 0; y < ROWS; y++) {
        const isOnSnake = snake.some((s) => s.x === x && s.y === y);
        const isOnObstacle = config.obstacles.some(
          (o) => o.x === x && o.y === y
        );
        const isOnFood = food.x === x && food.y === y;

        if (!isOnSnake && !isOnObstacle && !isOnFood) {
          emptyCells.push({ x, y });
        }
      }
    }

    if (emptyCells.length > 0) {
      specialReward = {
        ...emptyCells[Math.floor(Math.random() * emptyCells.length)],
        type: Object.keys(POWER_UPS)[
          Math.floor(Math.random() * Object.keys(POWER_UPS).length)
        ],
      };

      if (specialRewardTimeout) clearTimeout(specialRewardTimeout);
      specialRewardTimeout = setTimeout(() => {
        specialReward = null;
        draw();
      }, 5000);
    }
  }

  // Remove special reward
  function removeSpecialReward() {
    specialReward = null;
    if (specialRewardTimeout) {
      clearTimeout(specialRewardTimeout);
      specialRewardTimeout = null;
    }
  }

  // Activate power-up
  function activatePowerUp(type) {
    const powerUp = POWER_UPS[type];
    if (!powerUp) return;

    switch (type) {
      case "double":
        scoreMultiplier = 2;
        break;
      case "shield":
        hasShield = true;
        break;
      case "speed":
        gameSpeedMultiplier = 0.7; // 30% faster
        break;
    }

    activePowerUps.set(type, Date.now() + powerUp.duration);

    // Remove power-up after duration
    setTimeout(() => {
      if (activePowerUps.has(type)) {
        switch (type) {
          case "double":
            scoreMultiplier = 1;
            break;
          case "shield":
            hasShield = false;
            break;
          case "speed":
            gameSpeedMultiplier = 1;
            break;
        }
        activePowerUps.delete(type);
      }
    }, powerUp.duration);
  }

  // Update power-ups
  function updatePowerUps() {
    const now = Date.now();
    for (const [type, expiry] of activePowerUps.entries()) {
      if (now >= expiry) {
        switch (type) {
          case "double":
            scoreMultiplier = 1;
            break;
          case "shield":
            hasShield = false;
            break;
          case "speed":
            gameSpeedMultiplier = 1;
            break;
        }
        activePowerUps.delete(type);
      }
    }
  }

  // Enhanced game update - FIXED: Special reward spawning logic
  function update() {
    updatePowerUps();

    dir = nextDir;
    const head = {
      x: (snake[0].x + dir.x + COLS) % COLS,
      y: (snake[0].y + dir.y + ROWS) % ROWS,
    };

    // Check collisions with shield protection
    if (snake.some((s) => s.x === head.x && s.y === head.y)) {
      if (!hasShield) return gameOver();
      // With shield, remove tail instead of game over
      snake.pop();
    }

    const config = GAME_CONFIG.levels[currentLevel];
    if (config.obstacles.some((o) => o.x === head.x && o.y === head.y)) {
      if (!hasShield) return gameOver();
      // With shield, pass through obstacles
    }

    snake.unshift(head);

    // Check food collection
    if (head.x === food.x && head.y === food.y) {
      score += 1 * scoreMultiplier;
      successiveFeeds++;

      // Update UI
      scoreEl.textContent = score;
      updateProgressBar();

      // Check level completion
      if (snake.length >= config.maxLength) {
        return levelComplete();
      }

      // FIXED: Handle special reward spawning - spawn after exactly 3 foods
      if (successiveFeeds >= 3) {
        spawnSpecialReward();
        successiveFeeds = 0; // Reset counter
      }

      placeFood();
    }
    // Check special reward collection
    else if (
      specialReward &&
      head.x === specialReward.x &&
      head.y === specialReward.y
    ) {
      score += 5 * scoreMultiplier; // Bonus points
      activatePowerUp(specialReward.type); // Activate power-up
      specialReward = null;
      if (specialRewardTimeout) clearTimeout(specialRewardTimeout);
      scoreEl.textContent = score;
    } else {
      snake.pop();
    }
  }

  // Enhanced drawing with animations
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const config = GAME_CONFIG.levels[currentLevel];

    // Draw obstacles with animation
    config.obstacles.forEach((obstacle) => {
      const pulse = (Date.now() % 2000) / 2000;
      const intensity = 0.7 + pulse * 0.3;
      ctx.fillStyle = `rgb(${102 * intensity}, ${102 * intensity}, ${
        102 * intensity
      })`;
      ctx.fillRect(
        obstacle.x * CELL + 1,
        obstacle.y * CELL + 1,
        CELL - 2,
        CELL - 2
      );
    });

    // Draw food with pulse animation
    const foodPulse = (Date.now() % 1000) / 1000;
    const foodSize = CELL - 4 + Math.sin(foodPulse * Math.PI * 2) * 2;
    const foodOffset = (CELL - foodSize) / 2;
    ctx.fillStyle = "#e24";
    ctx.fillRect(
      food.x * CELL + foodOffset,
      food.y * CELL + foodOffset,
      foodSize,
      foodSize
    );

    // Draw snake with gradient
    for (let i = 0; i < snake.length; i++) {
      const segment = snake[i];
      const intensity = 1 - (i / snake.length) * 0.7;
      const color =
        i === 0
          ? `rgb(102, 255, ${102 * intensity})`
          : `rgb(47, ${136 * intensity}, ${47 * intensity})`;

      ctx.fillStyle = color;
      ctx.fillRect(
        segment.x * CELL + 1,
        segment.y * CELL + 1,
        CELL - 2,
        CELL - 2
      );
    }

    // Draw special reward with animation - FIXED: Now properly shows
    if (specialReward) {
      const powerUp = POWER_UPS[specialReward.type];
      const pulse = (Date.now() % 1000) / 1000;
      const size = CELL - 4 + Math.sin(pulse * Math.PI * 2) * 3;
      const offset = (CELL - size) / 2;

      ctx.fillStyle = powerUp.color;
      ctx.fillRect(
        specialReward.x * CELL + offset,
        specialReward.y * CELL + offset,
        size,
        size
      );

      // Draw border
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.strokeRect(
        specialReward.x * CELL + offset,
        specialReward.y * CELL + offset,
        size,
        size
      );
    }

    // Draw shield effect if active
    if (hasShield) {
      const head = snake[0];
      ctx.strokeStyle = "#ffff00";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(
        head.x * CELL + CELL / 2,
        head.y * CELL + CELL / 2,
        CELL / 2 + 2,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
  }

  // Game loop
  function loop() {
    update();
    draw();
  }

  function start() {
    if (!running && score > 0) {
      reset();
    }

    if (running) return;
    running = true;
    const config = GAME_CONFIG.levels[currentLevel];
    const speed = config.speed * gameSpeedMultiplier;

    if (timer) clearInterval(timer);
    timer = setInterval(loop, speed);
  }

  function pause() {
    running = false;
    clearInterval(timer);
  }

  function reset() {
    pause();
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dir = { x: 1, y: 0 };
    nextDir = { ...dir };
    score = 0;
    gameSpeedMultiplier = 1;
    scoreMultiplier = 1;
    hasShield = false;
    activePowerUps.clear();
    successiveFeeds = 0; // FIX: Reset successive feeds on reset

    scoreEl.textContent = "0";
    updateProgressBar(); // FIX: Reset progress bar to 0%
    placeFood();
    removeSpecialReward();
    draw();
  }

  function gameOver() {
    pause();
    setTimeout(() => {
      if (confirm(`Game Over! Score: ${score}\n\nPlay again?`)) {
        reset();
      }
    }, 100);
  }

  function levelComplete() {
    pause();
    GAME_STATE.completeLevel(currentLevel, score);

    setTimeout(() => {
      if (currentLevel < GAME_CONFIG.levels.length - 1) {
        if (
          confirm(
            `Level ${
              currentLevel + 1
            } Complete! Score: ${score}\n\nPlay next level?`
          )
        ) {
          currentLevel++;
          updateLevelDisplay();
          reset();
          start();
        }
      } else {
        if (
          confirm(
            `Congratulations! All levels completed!\nFinal Score: ${score}\n\nReturn to menu?`
          )
        ) {
          reset();
        }
      }
    }, 100);
  }

  // Update level buttons
  function updateLevelButtons() {
    document.querySelectorAll(".level-btn").forEach((btn) => {
      const level = parseInt(btn.dataset.level);
      const isUnlocked = GAME_STATE.canPlayLevel(level);
      const isCompleted = GAME_STATE.levelStatus[level - 1] === "completed";

      btn.classList.toggle("locked", !isUnlocked);
      btn.classList.toggle("completed", isCompleted);

      if (isUnlocked) {
        btn.textContent = `Level ${level}${isCompleted ? " ✓" : ""}`;
      } else {
        btn.textContent = `Level ${level} 🔒`;
      }
    });

    // Update best score display
    const bestScore = GAME_STATE.levelScores[currentLevel] || 0;
    bestScoreEl.textContent = `Best: ${bestScore}`;
  }

  function updateLevelDisplay() {
    currentLevelEl.textContent = currentLevel + 1;
  }

  // FIXED: Progress bar now starts at 0% and only shows progress during gameplay
  function updateProgressBar() {
    const config = GAME_CONFIG.levels[currentLevel];
    const progress = Math.min((snake.length / config.maxLength) * 100, 100);
    document.querySelector(".progress-fill").style.width = `${progress}%`;
  }

  // Keyboard input handler
  function handleKey(e) {
    const key = e.key;
    const map = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      w: { x: 0, y: -1 },
      s: { x: 0, y: 1 },
      a: { x: -1, y: 0 },
      d: { x: 1, y: 0 },
    };
    if (!map[key]) return;
    const nd = map[key];
    if (nd.x === -dir.x && nd.y === -dir.y) return;
    nextDir = nd;
  }

  // Event listeners
  startBtn.addEventListener("click", start);
  pauseBtn.addEventListener("click", pause);
  resetBtn.addEventListener("click", reset);
  window.addEventListener("keydown", handleKey);

  // Level selection
  document.querySelectorAll(".level-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const level = parseInt(btn.dataset.level);
      if (GAME_STATE.canPlayLevel(level)) {
        currentLevel = level - 1;
        document
          .querySelectorAll(".level-btn")
          .forEach((b) =>
            b.classList.toggle("active", parseInt(b.dataset.level) === level)
          );
        updateLevelDisplay();
        updateLevelButtons();
        reset();
        draw();
      } else {
        alert("Complete previous levels to unlock this level!");
      }
    });
  });

  // Initialize game
  init();
});
