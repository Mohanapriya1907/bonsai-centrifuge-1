// G1103: Bonsai Centrifuge - Phase 1 Setup & Game Loop

const LOGICAL_WIDTH = 960;
const LOGICAL_HEIGHT = 600;

const TERRACE_LAYOUT = {
  centerX: LOGICAL_WIDTH / 2,
  centerY: 310,
  centrifugeRadius: 155,
  collectorOuterRadius: 235,
  leftTerrace: { x: 24, y: 150, width: 170, height: 320 },
  rightTerrace: { x: LOGICAL_WIDTH - 194, y: 150, width: 170, height: 320 },
};

const ORE_TYPES = [
  { id: "copper", label: "Copper", color: "#c4623d", stroke: "#8a3e22", shape: "hex" },
  { id: "jade", label: "Jade", color: "#4d7c4a", stroke: "#2b4d29", shape: "diamond" },
  { id: "amber", label: "Amber", color: "#c9963b", stroke: "#87611e", shape: "circle" },
  { id: "cobalt", label: "Cobalt", color: "#4a7c96", stroke: "#2c5063", shape: "square" },
];

const SUPPLY_POINTS = [
  { x: 230, y: 120 },
  { x: LOGICAL_WIDTH - 230, y: 120 },
  { x: 230, y: LOGICAL_HEIGHT - 100 },
  { x: LOGICAL_WIDTH - 230, y: LOGICAL_HEIGHT - 100 },
];

const GAME_STATES = {
  TITLE: "TITLE",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  LEVEL_COMPLETE: "LEVEL_COMPLETE",
  GAME_OVER: "GAME_OVER",
};

// DOM Elements
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");
const titleScreen = document.getElementById("title-screen");
const instructionsScreen = document.getElementById("instructions-screen");
const startBtn = document.getElementById("start-btn");
const instructionsBtn = document.getElementById("instructions-btn");
const backToMenuBtn = document.getElementById("back-to-menu-btn");
const pauseBtn = document.getElementById("pause-btn");
const restartBtn = document.getElementById("restart-btn");

const hudScore = document.getElementById("hud-score");
const hudLevel = document.getElementById("hud-level");
const hudTime = document.getElementById("hud-time");
const hudRpm = document.getElementById("hud-rpm");
const hudStability = document.getElementById("hud-stability");
const hudOres = document.getElementById("hud-ores");
const hudCorrect = document.getElementById("hud-correct");
const hudIncorrect = document.getElementById("hud-incorrect");
const hudChutes = document.getElementById("hud-chutes");
const hudBalance = document.getElementById("hud-balance");
const chuteBarLeft = document.getElementById("chute-bar-left");
const chuteBarRight = document.getElementById("chute-bar-right");
const chuteBtn = document.getElementById("chute-btn");
const soundBtn = document.getElementById("sound-btn");

const levelCompleteScreen = document.getElementById("level-complete-screen");
const levelCompleteTitle = document.getElementById("level-complete-title");
const levelCompleteStats = document.getElementById("level-complete-stats");
const nextLevelBtn = document.getElementById("next-level-btn");
const retryLevelBtn = document.getElementById("retry-level-btn");
const winRestartGameBtn = document.getElementById("win-restart-game-btn");
const winMenuBtn = document.getElementById("win-menu-btn");

const gameOverScreen = document.getElementById("game-over-screen");
const gameOverStats = document.getElementById("game-over-stats");
const gameOverRestartBtn = document.getElementById("gameover-restart-btn");
const loseRestartGameBtn = document.getElementById("lose-restart-game-btn");
const loseMenuBtn = document.getElementById("lose-menu-btn");

const touchLeftBtn = document.getElementById("touch-left-btn");
const touchRightBtn = document.getElementById("touch-right-btn");
const touchChuteBtn = document.getElementById("touch-chute-btn");

// Game State Variables
const gameState = {
  mode: GAME_STATES.TITLE,
  score: 0,
  level: 1,
  correctCount: 0,
  incorrectCount: 0,
  rpm: 0,
  targetRpm: 0,
  angularVelocity: 0,
  drumDirection: 1, // 1 = clockwise, -1 = counter-clockwise
  stability: 100,
  timeRemaining: 75,
  elapsedTime: 0,
  turntableAngle: 0,
  lastFrameTime: 0,
  bonsaiPots: [],
  ores: [],
  oresRemainingToSpawn: 16,
  spawnTimer: 0,
  spawnIndex: 0,
  particles: [],
  floatingTexts: [],
  collectorPulses: [0, 0, 0, 0],
  activeChute: 0, // 0 = Left chute, 1 = Right chute
  chuteCounts: [0, 0],
  branchKnots: [],
  soundEnabled: true,
  input: {
    left: false,
    right: false,
    pointerActive: false,
    pointerAngle: 0,
    pointerSide: 0,
  },
};

// Lightweight Web Audio API Sound Effects
const AudioEngine = {
  ctx: null,
  ensureContext() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  },
  playTone(freq, duration, type = "sine", gainVal = 0.12) {
    if (!gameState.soundEnabled) return;
    this.ensureContext();
    if (!this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  },
  playCollect() {
    this.playTone(587.33, 0.14, "sine", 0.12);
    setTimeout(() => this.playTone(880, 0.18, "sine", 0.1), 60);
  },
  playError() {
    this.playTone(170, 0.22, "triangle", 0.14);
  },
  playChute() {
    this.playTone(340, 0.07, "sine", 0.08);
  },
  playLevelComplete() {
    this.playTone(523.25, 0.15, "sine", 0.12);
    setTimeout(() => this.playTone(659.25, 0.15, "sine", 0.12), 110);
    setTimeout(() => this.playTone(783.99, 0.28, "sine", 0.14), 220);
  },
};

function toggleSound() {
  gameState.soundEnabled = !gameState.soundEnabled;
  soundBtn.textContent = gameState.soundEnabled ? "Sound: On" : "Sound: Off";
}

function initCanvasSize() {
  canvas.width = LOGICAL_WIDTH;
  canvas.height = LOGICAL_HEIGHT;
}

function resetGameState(keepLevel = false) {
  if (!keepLevel) {
    gameState.score = 0;
    gameState.level = 1;
  }
  gameState.correctCount = 0;
  gameState.incorrectCount = 0;
  gameState.rpm = 0;
  gameState.targetRpm = 0;
  gameState.angularVelocity = 0;
  gameState.drumDirection = 1;
  gameState.stability = 100;
  gameState.timeRemaining = gameState.level === 1 ? 75 : 65;
  gameState.elapsedTime = 0;
  gameState.turntableAngle = 0;
  gameState.bonsaiPots = [];
  gameState.ores = [];
  gameState.oresRemainingToSpawn = gameState.level === 1 ? 8 : 12 + gameState.level * 4;
  gameState.spawnTimer = 0.8;
  gameState.spawnIndex = 0;
  gameState.particles = [];
  gameState.floatingTexts = [];
  gameState.collectorPulses = [0, 0, 0, 0];
  gameState.activeChute = 0;
  gameState.chuteCounts = [0, 0];
  initBranchKnots();
  updateHud();
}

function initBranchKnots() {
  const cx = TERRACE_LAYOUT.centerX;
  const cy = TERRACE_LAYOUT.centerY;
  const knots = [
    // Static branch knots
    { type: "static", x: cx - 185, y: cy - 30, radius: 15 },
    { type: "static", x: cx + 185, y: cy + 30, radius: 15 },
    // Moving branch knots orbiting between drum and collector rings
    { type: "moving", orbitRadius: 190, angle: 0.8, speed: 0.75, radius: 14, x: 0, y: 0 },
    { type: "moving", orbitRadius: 190, angle: 3.9, speed: -0.65, radius: 14, x: 0, y: 0 },
  ];

  if (gameState.level >= 2) {
    knots.push(
      { type: "static", x: cx, y: cy - 195, radius: 14 },
      { type: "moving", orbitRadius: 190, angle: 2.3, speed: 0.95, radius: 14, x: 0, y: 0 }
    );
  }

  gameState.branchKnots = knots;
}

function updateHud() {
  hudScore.textContent = Math.floor(gameState.score);
  hudLevel.textContent = gameState.level;
  const secs = Math.max(0, Math.ceil(gameState.timeRemaining));
  hudTime.textContent = `${secs}s`;
  hudTime.style.color = secs <= 15 ? "#f28b79" : "";
  hudRpm.textContent = Math.round(gameState.rpm);
  hudStability.textContent = `${Math.max(0, Math.round(gameState.stability))}%`;
  hudOres.textContent = gameState.oresRemainingToSpawn + gameState.ores.length;
  hudCorrect.textContent = gameState.correctCount;
  hudIncorrect.textContent = gameState.incorrectCount;
  hudChutes.textContent = `${gameState.chuteCounts[0]} / ${gameState.chuteCounts[1]}`;
  const totalChutes = gameState.chuteCounts[0] + gameState.chuteCounts[1];
  const leftPct = totalChutes > 0 ? (gameState.chuteCounts[0] / totalChutes) * 100 : 50;
  chuteBarLeft.style.width = `${leftPct}%`;
  chuteBarRight.style.width = `${100 - leftPct}%`;

  const imbalanced = Math.abs(gameState.chuteCounts[0] - gameState.chuteCounts[1]) > 3;
  hudBalance.textContent = imbalanced ? "Imbalanced" : "Balanced";
  hudBalance.style.color = imbalanced ? "#f28b79" : "#9bd496";

  chuteBtn.textContent = gameState.activeChute === 0 ? "Chute: Left" : "Chute: Right";
}

function startGame(keepLevel = false) {
  resetGameState(keepLevel);
  gameState.mode = GAME_STATES.PLAYING;
  titleScreen.classList.add("hidden");
  instructionsScreen.classList.add("hidden");
  levelCompleteScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  pauseBtn.disabled = false;
  pauseBtn.textContent = "Pause";
  restartBtn.disabled = false;
  chuteBtn.disabled = false;
}

function restartGame() {
  startGame(true);
}

function restartFullGame() {
  startGame(false);
}

function returnToMainMenu() {
  resetGameState(false);
  gameState.mode = GAME_STATES.TITLE;
  levelCompleteScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  instructionsScreen.classList.add("hidden");
  titleScreen.classList.remove("hidden");
  pauseBtn.disabled = true;
  restartBtn.disabled = true;
  chuteBtn.disabled = true;
}

function nextLevel() {
  gameState.level += 1;
  startGame(true);
}

function toggleChute() {
  if (gameState.mode !== GAME_STATES.PLAYING) return;
  gameState.activeChute = gameState.activeChute === 0 ? 1 : 0;
  AudioEngine.playChute();
  updateHud();
}

function restartGame() {
  startGame();
}

function showInstructions() {
  titleScreen.classList.add("hidden");
  instructionsScreen.classList.remove("hidden");
}

function hideInstructions() {
  instructionsScreen.classList.add("hidden");
  titleScreen.classList.remove("hidden");
}

function togglePause() {
  if (gameState.mode === GAME_STATES.PLAYING) {
    gameState.mode = GAME_STATES.PAUSED;
    pauseBtn.textContent = "Resume";
  } else if (gameState.mode === GAME_STATES.PAUSED) {
    gameState.mode = GAME_STATES.PLAYING;
    pauseBtn.textContent = "Pause";
  }
}

function update(dt) {
  if (gameState.mode !== GAME_STATES.PLAYING) {
    return;
  }

  gameState.elapsedTime += dt;
  gameState.timeRemaining = Math.max(0, gameState.timeRemaining - dt);

  // Determine player-controlled target angular velocity (rad/s)
  const maxSpeed = 4.2; // ~40 RPM max responsive control
  let steer = 0;
  if (gameState.input.left) steer -= 1;
  if (gameState.input.right) steer += 1;
  if (gameState.input.pointerActive && steer === 0) {
    steer = gameState.input.pointerSide;
  }

  const targetVel = steer * maxSpeed;
  const accel = steer !== 0 ? 7.5 : 3.5; // Smooth acceleration & natural damping
  gameState.angularVelocity += (targetVel - gameState.angularVelocity) * Math.min(1, dt * accel);

  if (Math.abs(gameState.angularVelocity) > 0.05) {
    gameState.drumDirection = gameState.angularVelocity >= 0 ? 1 : -1;
  }

  gameState.turntableAngle = (gameState.turntableAngle + gameState.angularVelocity * dt) % (Math.PI * 2);
  gameState.rpm = Math.abs((gameState.angularVelocity * 60) / (Math.PI * 2));

  // Controlled mixed ore generation
  if (gameState.oresRemainingToSpawn > 0) {
    gameState.spawnTimer -= dt;
    if (gameState.spawnTimer <= 0) {
      spawnMixedOre();
      gameState.oresRemainingToSpawn -= 1;
      gameState.spawnTimer = gameState.level === 1 ? 1.45 : Math.max(0.7, 1.15 - gameState.level * 0.1);
    }
  }

  // Move ores from supply points toward the central rotating drum
  updateBranchKnots(dt);
  updateOres(dt);
  updateParticles(dt);

  // Penalize stability if the two output chutes are heavily imbalanced
  const chuteDiff = Math.abs(gameState.chuteCounts[0] - gameState.chuteCounts[1]);
  if (chuteDiff > 3) {
    gameState.stability = Math.max(0, gameState.stability - 3 * dt);
  }

  // Check Level Complete or Game Over
  if (gameState.stability <= 0 || gameState.timeRemaining <= 0) {
    gameState.mode = GAME_STATES.GAME_OVER;
    const reason = gameState.timeRemaining <= 0 ? "Time's Up!" : "Stability Lost!";
    gameOverStats.textContent = `${reason} • Score: ${Math.floor(gameState.score)} • Correct: ${gameState.correctCount} • Errors: ${gameState.incorrectCount}`;
    gameOverScreen.classList.remove("hidden");
  } else if (gameState.oresRemainingToSpawn === 0 && gameState.ores.length === 0) {
    const balanced = Math.abs(gameState.chuteCounts[0] - gameState.chuteCounts[1]) <= 2;
    const balanceBonus = balanced ? 250 * gameState.level : 0;
    gameState.score += balanceBonus;
    gameState.mode = GAME_STATES.LEVEL_COMPLETE;
    AudioEngine.playLevelComplete();
    const isFinalVictory = gameState.level >= 2;
    levelCompleteTitle.textContent = isFinalVictory ? "Victory! Terrace Mastered!" : `Level ${gameState.level} Complete!`;
    nextLevelBtn.style.display = isFinalVictory ? "none" : "";
    levelCompleteStats.textContent = `Final Score: ${Math.floor(gameState.score)} • Correct: ${gameState.correctCount} • Errors: ${gameState.incorrectCount}${balanced ? ` • Balance Bonus: +${balanceBonus}` : ""}`;
    levelCompleteScreen.classList.remove("hidden");
  }

  updateHud();
}

function spawnMixedOre() {
  const type = ORE_TYPES[gameState.spawnIndex % ORE_TYPES.length];
  // Route through active chute: Left = indices 0, 2; Right = indices 1, 3
  const chuteOffset = gameState.activeChute === 0 ? 0 : 1;
  const supplyIndex = chuteOffset + (gameState.spawnIndex % 2) * 2;
  const supply = SUPPLY_POINTS[supplyIndex];

  gameState.chuteCounts[gameState.activeChute] += 1;
  gameState.spawnIndex += 1;

  gameState.ores.push({
    type,
    x: supply.x,
    y: supply.y,
    radius: 11,
    speed: 95 + gameState.level * 6,
    state: "incoming", // "incoming" | "in_drum"
    drumAngleOffset: 0,
    drumDist: 0,
  });
}

function updateBranchKnots(dt) {
  const cx = TERRACE_LAYOUT.centerX;
  const cy = TERRACE_LAYOUT.centerY;

  for (const knot of gameState.branchKnots) {
    if (knot.type === "moving") {
      knot.angle = (knot.angle + knot.speed * dt) % (Math.PI * 2);
      knot.x = cx + Math.cos(knot.angle) * knot.orbitRadius;
      knot.y = cy + Math.sin(knot.angle) * knot.orbitRadius;
    }
  }
}

function updateOres(dt) {
  const cx = TERRACE_LAYOUT.centerX;
  const cy = TERRACE_LAYOUT.centerY;
  const drumRim = TERRACE_LAYOUT.centrifugeRadius - 24;
  const collectorRadius = TERRACE_LAYOUT.collectorOuterRadius - 12;
  const spinSpeed = Math.abs(gameState.angularVelocity);

  for (let i = gameState.ores.length - 1; i >= 0; i--) {
    const ore = gameState.ores[i];

    if (ore.state === "incoming") {
      const dx = cx - ore.x;
      const dy = cy - ore.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= drumRim) {
        ore.state = "in_drum";
        ore.drumDist = Math.max(38, dist * 0.72);
        ore.drumAngleOffset = Math.atan2(ore.y - cy, ore.x - cx) - gameState.turntableAngle;
      } else if (dist > 0) {
        ore.x += (dx / dist) * ore.speed * dt;
        ore.y += (dy / dist) * ore.speed * dt;
      }
    } else if (ore.state === "in_drum") {
      // Centrifugal force pushes ore outward when drum spins
      if (spinSpeed > 0.35) {
        ore.drumDist += spinSpeed * 26 * dt;
      }

      const worldAngle = gameState.turntableAngle + ore.drumAngleOffset;
      ore.x = cx + Math.cos(worldAngle) * ore.drumDist;
      ore.y = cy + Math.sin(worldAngle) * ore.drumDist;

      if (ore.drumDist >= TERRACE_LAYOUT.centrifugeRadius - 6) {
        ore.state = "separating";
        ore.exitAngle = worldAngle;
        ore.exitSpeed = 210 + spinSpeed * 35;
      }
    } else if (ore.state === "separating") {
      ore.x += Math.cos(ore.exitAngle) * ore.exitSpeed * dt;
      ore.y += Math.sin(ore.exitAngle) * ore.exitSpeed * dt;

      const dist = Math.hypot(ore.x - cx, ore.y - cy);
      if (dist >= collectorRadius && !ore.collected) {
        ore.collected = true;
        resolveOreCollector(ore);
        gameState.ores.splice(i, 1);
        continue;
      }
    }

    // Check collision with branch knot obstacles
    if (ore.hitCooldown > 0) {
      ore.hitCooldown -= dt;
    } else if (ore.state === "incoming" || ore.state === "separating") {
      for (const knot of gameState.branchKnots) {
        const kDist = Math.hypot(ore.x - knot.x, ore.y - knot.y);
        if (kDist < ore.radius + knot.radius) {
          ore.hitCooldown = 0.6;
          gameState.stability = Math.max(0, gameState.stability - 8);
          gameState.timeRemaining = Math.max(0, gameState.timeRemaining - 3);
          AudioEngine.playError();
          spawnFeedback(ore.x, ore.y, "Knot Hit! -3s", "#b33a2b", "#7c5838");
          break;
        }
      }
    }
  }
}

function normalizeAngle(angle) {
  let a = angle % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a;
}

function resolveOreCollector(ore) {
  const angle = normalizeAngle(ore.exitAngle);
  const sectorIndex = Math.floor(angle / (Math.PI / 2)) % 4;
  const targetType = ORE_TYPES[sectorIndex];

  gameState.collectorPulses[sectorIndex] = 1.0;

  if (targetType.id === ore.type.id) {
    const pts = 100 * gameState.level;
    gameState.score += pts;
    gameState.correctCount += 1;
    gameState.stability = Math.min(100, gameState.stability + 2);
    AudioEngine.playCollect();
    spawnFeedback(ore.x, ore.y, `+${pts}`, "#2f5d34", ore.type.color);
  } else {
    gameState.incorrectCount += 1;
    gameState.stability = Math.max(0, gameState.stability - 12);
    gameState.timeRemaining = Math.max(0, gameState.timeRemaining - 3);
    AudioEngine.playError();
    spawnFeedback(ore.x, ore.y, "Mismatch! -3s", "#b33a2b", "#d9534f");
  }
  updateHud();
}

function spawnFeedback(x, y, text, textColor, particleColor) {
  gameState.floatingTexts.push({
    x,
    y,
    text,
    color: textColor,
    life: 0.9,
    maxLife: 0.9,
  });

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
    const speed = 50 + Math.random() * 70;
    gameState.particles.push({
      x,
      y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      radius: 3 + Math.random() * 2,
      color: particleColor,
      life: 0.45,
      maxLife: 0.45,
    });
  }
}

function updateParticles(dt) {
  for (let i = gameState.particles.length - 1; i >= 0; i--) {
    const p = gameState.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) gameState.particles.splice(i, 1);
  }

  for (let i = gameState.floatingTexts.length - 1; i >= 0; i--) {
    const ft = gameState.floatingTexts[i];
    ft.y -= 28 * dt;
    ft.life -= dt;
    if (ft.life <= 0) gameState.floatingTexts.splice(i, 1);
  }

  for (let i = 0; i < gameState.collectorPulses.length; i++) {
    if (gameState.collectorPulses[i] > 0) {
      gameState.collectorPulses[i] = Math.max(0, gameState.collectorPulses[i] - dt * 2.5);
    }
  }
}

function drawWoodenPlatform(x, y, width, height) {
  // Platform shadow
  ctx.fillStyle = "rgba(40, 32, 22, 0.16)";
  ctx.fillRect(x + 4, y + 6, width, height);

  // Main wooden plank
  ctx.fillStyle = "#8d6542";
  ctx.fillRect(x, y, width, height);

  // Top highlight & bottom trim
  ctx.fillStyle = "#a57952";
  ctx.fillRect(x, y, width, 4);
  ctx.fillStyle = "#624328";
  ctx.fillRect(x, y + height - 3, width, 3);

  // Support legs
  ctx.fillStyle = "#6b4a2d";
  ctx.fillRect(x + 12, y + height, 10, 18);
  ctx.fillRect(x + width - 22, y + height, 10, 18);
}

function drawGardenRock(x, y, rx, ry, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "#8c8577";
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 255, 255, 0.18)";
  ctx.beginPath();
  ctx.ellipse(-rx * 0.2, -ry * 0.25, rx * 0.5, ry * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStoneLantern(x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Base & post
  ctx.fillStyle = "#8b8476";
  ctx.fillRect(-12, 0, 24, 8);
  ctx.fillRect(-6, -24, 12, 24);

  // Lantern chamber
  ctx.fillStyle = "#9b9384";
  ctx.fillRect(-11, -40, 22, 16);
  ctx.fillStyle = "#f2cf7e";
  ctx.fillRect(-5, -36, 10, 8);

  // Roof
  ctx.fillStyle = "#7a7366";
  ctx.beginPath();
  ctx.moveTo(-18, -40);
  ctx.lineTo(0, -54);
  ctx.lineTo(18, -40);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawBambooCluster(x, y, height, count) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const bx = x + i * 11;
    const bh = height - (i % 2) * 24;
    ctx.strokeStyle = "rgba(86, 128, 78, 0.45)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx, y);
    ctx.lineTo(bx, y - bh);
    ctx.stroke();

    // Bamboo nodes
    ctx.strokeStyle = "rgba(60, 95, 54, 0.5)";
    ctx.lineWidth = 2;
    for (let ny = y - 24; ny > y - bh; ny -= 26) {
      ctx.beginPath();
      ctx.moveTo(bx - 3, ny);
      ctx.lineTo(bx + 3, ny);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMiniatureBonsai(x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ceramic pot
  ctx.fillStyle = "#b55b3c";
  ctx.fillRect(-26, 0, 52, 18);
  ctx.fillStyle = "#8f4329";
  ctx.fillRect(-30, -4, 60, 6);

  // Main trunk & secondary branch
  ctx.strokeStyle = "#5c4028";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.quadraticCurveTo(-12, -26, 4, -44);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-4, -22);
  ctx.quadraticCurveTo(-18, -28, -20, -36);
  ctx.stroke();

  // Foliage clouds with gentle breeze sway
  const sway = Math.sin(gameState.elapsedTime * 1.8 + x * 0.02) * 2.5;
  const leaves = [
    { x: -18 + sway * 0.7, y: -38, r: 15, color: "#3d6e3f" },
    { x: 14 + sway * 0.8, y: -42, r: 18, color: "#4d7c4a" },
    { x: sway, y: -56, r: 20, color: "#2f5d34" },
  ];
  for (const leaf of leaves) {
    ctx.beginPath();
    ctx.arc(leaf.x, leaf.y, leaf.r, 0, Math.PI * 2);
    ctx.fillStyle = leaf.color;
    ctx.fill();
  }

  ctx.restore();
}

function renderCentralDeck() {
  const { centerX, centerY, collectorOuterRadius } = TERRACE_LAYOUT;

  // Recessed stone deck for centrifuge & outer collector rings
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, centerY, collectorOuterRadius + 18, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(232, 225, 210, 0.72)";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#9c876c";
  ctx.stroke();

  // Subtle collector ring guide track
  ctx.beginPath();
  ctx.arc(centerX, centerY, collectorOuterRadius - 12, 0, Math.PI * 2);
  ctx.setLineDash([10, 8]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(92, 63, 38, 0.28)";
  ctx.stroke();
  ctx.restore();
}

function renderTerraceBackground() {
  // Sky / garden backdrop
  const skyGrad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  skyGrad.addColorStop(0, "#d7e6d6");
  skyGrad.addColorStop(0.62, "#efe9da");
  skyGrad.addColorStop(1, "#c8bea9");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle background bamboo clusters
  drawBambooCluster(215, 430, 210, 3);
  drawBambooCluster(LOGICAL_WIDTH - 245, 430, 195, 3);

  // Distant misty garden hills
  ctx.fillStyle = "rgba(116, 148, 110, 0.24)";
  ctx.beginPath();
  ctx.moveTo(0, 390);
  ctx.quadraticCurveTo(220, 310, 480, 370);
  ctx.quadraticCurveTo(740, 420, LOGICAL_WIDTH, 340);
  ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ctx.lineTo(0, LOGICAL_HEIGHT);
  ctx.closePath();
  ctx.fill();

  // Terrace stone floor
  ctx.fillStyle = "#c4baa6";
  ctx.fillRect(0, LOGICAL_HEIGHT * 0.72, LOGICAL_WIDTH, LOGICAL_HEIGHT * 0.28);

  // Wooden terrace railing & posts
  ctx.fillStyle = "#7c5838";
  ctx.fillRect(0, LOGICAL_HEIGHT * 0.7, LOGICAL_WIDTH, 12);
  for (let x = 60; x < LOGICAL_WIDTH; x += 180) {
    ctx.fillRect(x, LOGICAL_HEIGHT * 0.7, 14, LOGICAL_HEIGHT * 0.3);
  }

  // Left & right tiered wooden bonsai platforms
  drawWoodenPlatform(30, 388, 145, 14);
  drawWoodenPlatform(48, 252, 110, 12);
  drawWoodenPlatform(LOGICAL_WIDTH - 175, 388, 145, 14);
  drawWoodenPlatform(LOGICAL_WIDTH - 158, 252, 110, 12);

  // Miniature bonsai trees on terraces
  drawMiniatureBonsai(102, 370, 0.95);
  drawMiniatureBonsai(103, 234, 0.72);
  drawMiniatureBonsai(LOGICAL_WIDTH - 102, 370, 0.95);
  drawMiniatureBonsai(LOGICAL_WIDTH - 103, 234, 0.72);

  // Decorative stone lantern & garden rocks
  drawStoneLantern(155, 518, 0.85);
  drawGardenRock(75, 524, 20, 10, 0.1);
  drawGardenRock(104, 529, 13, 7, -0.2);
  drawGardenRock(LOGICAL_WIDTH - 90, 524, 22, 11, -0.1);
  drawGardenRock(LOGICAL_WIDTH - 122, 530, 12, 6, 0.2);

  // Central centrifuge & collector ring deck
  renderCentralDeck();
}

function renderCentrifugeTurntable() {
  const cx = TERRACE_LAYOUT.centerX;
  const cy = TERRACE_LAYOUT.centerY;
  const radius = TERRACE_LAYOUT.centrifugeRadius;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(gameState.turntableAngle);

  // Outer wooden rim
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fillStyle = "#8a6240";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "#5c3f26";
  ctx.stroke();

  // 4 visible density drum chambers
  const chamberColors = [
    "rgba(196, 98, 61, 0.22)",
    "rgba(77, 124, 74, 0.22)",
    "rgba(181, 146, 76, 0.22)",
    "rgba(88, 128, 148, 0.22)",
  ];
  const innerRadius = radius - 14;
  for (let i = 0; i < 4; i++) {
    const startAngle = (i * Math.PI) / 2;
    const endAngle = startAngle + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, innerRadius, startAngle, endAngle);
    ctx.closePath();
    ctx.fillStyle = "#e6dfd1";
    ctx.fill();
    ctx.fillStyle = chamberColors[i];
    ctx.fill();
  }

  // Canopy-pruning baffle dividers
  ctx.strokeStyle = "#5c3f26";
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * innerRadius, Math.sin(angle) * innerRadius);
    ctx.stroke();
  }

  // Center hub
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fillStyle = "#4d7c4a";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#2f5d34";
  ctx.stroke();

  // Concentric inner pruning ring for advanced visual alignment
  ctx.beginPath();
  ctx.arc(0, 0, innerRadius * 0.55, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(92, 63, 38, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();

  // Centrifuge state badge below hub
  const speed = Math.abs(gameState.angularVelocity);
  const stateLabel = speed > 2.2 ? "HIGH RPM" : speed > 0.35 ? "SEPARATING" : "IDLE";
  ctx.save();
  ctx.fillStyle = speed > 0.35 ? "#2f5d34" : "#6b5b4b";
  ctx.font = "bold 11px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(stateLabel, cx, cy + 40);
  ctx.restore();

  // Direction indicator arc around the drum rim
  if (Math.abs(gameState.angularVelocity) > 0.08) {
    const dir = gameState.drumDirection;
    const indicatorRadius = radius + 12;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = "#c4623d";
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (dir > 0) {
      ctx.arc(0, 0, indicatorRadius, -0.45, 0.45);
    } else {
      ctx.arc(0, 0, indicatorRadius, Math.PI - 0.45, Math.PI + 0.45);
    }
    ctx.stroke();

    // Arrowhead
    const tipAngle = dir > 0 ? 0.45 : Math.PI - 0.45;
    const tx = Math.cos(tipAngle) * indicatorRadius;
    const ty = Math.sin(tipAngle) * indicatorRadius;
    ctx.fillStyle = "#c4623d";
    ctx.beginPath();
    ctx.arc(tx, ty, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function renderSupplyPoints() {
  for (let i = 0; i < SUPPLY_POINTS.length; i++) {
    const sp = SUPPLY_POINTS[i];
    const isLeft = i % 2 === 0;
    const isActive = (isLeft && gameState.activeChute === 0) || (!isLeft && gameState.activeChute === 1);

    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.beginPath();
    ctx.arc(0, 0, isActive ? 16 : 12, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? "rgba(196, 98, 61, 0.3)" : "rgba(92, 63, 38, 0.16)";
    ctx.fill();
    ctx.lineWidth = isActive ? 3 : 1.5;
    ctx.strokeStyle = isActive ? "#c4623d" : "#7c5838";
    ctx.stroke();
    ctx.restore();
  }
}

function renderOres() {
  for (const ore of gameState.ores) {
    const { x, y, radius, type } = ore;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = type.color;
    ctx.strokeStyle = type.stroke;
    ctx.lineWidth = 2;

    if (type.shape === "circle") {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Inner ring pattern
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2);
      ctx.strokeStyle = "#fff8e8";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (type.shape === "diamond") {
      ctx.beginPath();
      ctx.moveTo(0, -radius);
      ctx.lineTo(radius, 0);
      ctx.lineTo(0, radius);
      ctx.lineTo(-radius, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner cross pattern
      ctx.strokeStyle = "#eef7ed";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.moveTo(0, -4);
      ctx.lineTo(0, 4);
      ctx.stroke();
    } else if (type.shape === "hex") {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * radius;
        const py = Math.sin(a) * radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Inner dot pattern
      ctx.fillStyle = "#fff0e6";
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Rounded square
      const s = radius * 0.85;
      ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.strokeRect(-s, -s, s * 2, s * 2);
      // Inner stripe pattern
      ctx.strokeStyle = "#e6f2f8";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-s + 3, 0);
      ctx.lineTo(s - 3, 0);
      ctx.stroke();
    }

    ctx.restore();
  }
}

function renderCollectorRings() {
  const { centerX, centerY, collectorOuterRadius } = TERRACE_LAYOUT;
  const ringRadius = collectorOuterRadius - 8;

  ctx.save();
  ctx.translate(centerX, centerY);

  for (let i = 0; i < 4; i++) {
    const type = ORE_TYPES[i];
    const pulse = gameState.collectorPulses[i];
    const startAngle = (i * Math.PI) / 2 + 0.06;
    const endAngle = ((i + 1) * Math.PI) / 2 - 0.06;

    // Outer dark trim for distinct ring definition
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius + pulse * 4, startAngle, endAngle);
    ctx.lineWidth = 18 + pulse * 6;
    ctx.strokeStyle = type.stroke;
    ctx.lineCap = "round";
    ctx.stroke();

    // Main colored collector arc
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius + pulse * 4, startAngle, endAngle);
    ctx.lineWidth = 12 + pulse * 4;
    ctx.strokeStyle = type.color;
    ctx.lineCap = "round";
    ctx.stroke();

    // Label at arc midpoint
    const midAngle = (startAngle + endAngle) / 2;
    const lx = Math.cos(midAngle) * (ringRadius + 24);
    const ly = Math.sin(midAngle) * (ringRadius + 24);
    ctx.fillStyle = type.stroke;
    ctx.font = "bold 12px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(type.label.toUpperCase(), lx, ly);
  }

  ctx.restore();
}

function renderFeedback() {
  for (const p of gameState.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const ft of gameState.floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = ft.color;
    ctx.font = "bold 16px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

function renderBranchKnots() {
  for (const knot of gameState.branchKnots) {
    ctx.save();
    ctx.translate(knot.x, knot.y);

    // Subtle danger aura
    ctx.beginPath();
    ctx.arc(0, 0, knot.radius + 5, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(196, 62, 45, 0.22)";
    ctx.fill();

    // Gnarled branch knot body
    ctx.beginPath();
    ctx.arc(0, 0, knot.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#4f3622";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#c43e2d";
    ctx.stroke();

    // Inner wood swirl
    ctx.beginPath();
    ctx.arc(-2, -2, knot.radius * 0.45, 0, Math.PI * 1.5);
    ctx.strokeStyle = "#8d6542";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }
}

function renderGuidedHint() {
  if (gameState.mode !== GAME_STATES.PLAYING) return;

  let hint = "";
  if (gameState.level === 1) {
    if (gameState.elapsedTime < 6) {
      hint = "Step 1: Use Arrow Keys / A & D (or Touch/Click) to rotate the centrifuge drum.";
    } else if (gameState.score === 0) {
      hint = "Step 2: Spin the drum to fling ores into their matching outer collector rings.";
    } else {
      hint = "Step 3: Press Space / C (or Chute button) to balance Left & Right output chutes!";
    }
  } else if (gameState.elapsedTime < 5) {
    hint = `Level ${gameState.level}: Dual-Target Challenge — Balance both chutes & dodge extra branch knots!`;
  } else {
    return;
  }

  ctx.save();
  ctx.fillStyle = "rgba(36, 44, 34, 0.84)";
  ctx.fillRect(140, 14, LOGICAL_WIDTH - 280, 34);
  ctx.strokeStyle = "#8d6542";
  ctx.lineWidth = 2;
  ctx.strokeRect(140, 14, LOGICAL_WIDTH - 280, 34);

  ctx.fillStyle = "#f5f2ea";
  ctx.font = "600 13px 'Segoe UI', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(hint, LOGICAL_WIDTH / 2, 31);
  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  renderTerraceBackground();
  renderCollectorRings();
  renderSupplyPoints();
  renderCentrifugeTurntable();
  renderBranchKnots();
  renderOres();
  renderFeedback();
  renderGuidedHint();

  if (gameState.mode === GAME_STATES.PAUSED) {
    ctx.fillStyle = "rgba(30, 38, 28, 0.45)";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.fillStyle = "#f5f2ea";
    ctx.font = "bold 36px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2);
  } else if (gameState.mode === GAME_STATES.LEVEL_COMPLETE) {
    ctx.fillStyle = "rgba(30, 44, 28, 0.58)";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.fillStyle = "#f5f2ea";
    ctx.font = "bold 36px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`LEVEL ${gameState.level} COMPLETE!`, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 16);
    ctx.font = "600 18px 'Segoe UI', sans-serif";
    ctx.fillText(`Score: ${Math.floor(gameState.score)}  •  Press Restart to play again`, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 22);
  } else if (gameState.mode === GAME_STATES.GAME_OVER) {
    ctx.fillStyle = "rgba(44, 24, 24, 0.62)";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.fillStyle = "#f5f2ea";
    ctx.font = "bold 36px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("TERRACE UNSTABLE", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 - 16);
    ctx.font = "600 18px 'Segoe UI', sans-serif";
    ctx.fillText(`Final Score: ${Math.floor(gameState.score)}  •  Press Restart to try again`, LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2 + 22);
  }
}

function gameLoop(timestamp) {
  if (!gameState.lastFrameTime) {
    gameState.lastFrameTime = timestamp;
  }
  const dt = Math.min(0.05, (timestamp - gameState.lastFrameTime) / 1000);
  gameState.lastFrameTime = timestamp;

  update(dt);
  render();

  requestAnimationFrame(gameLoop);
}

// Event Listeners
startBtn.addEventListener("click", startGame);
instructionsBtn.addEventListener("click", showInstructions);
backToMenuBtn.addEventListener("click", hideInstructions);
pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", restartGame);
chuteBtn.addEventListener("click", toggleChute);
soundBtn.addEventListener("click", toggleSound);
nextLevelBtn.addEventListener("click", nextLevel);
retryLevelBtn.addEventListener("click", restartGame);
winRestartGameBtn.addEventListener("click", restartFullGame);
winMenuBtn.addEventListener("click", returnToMainMenu);
gameOverRestartBtn.addEventListener("click", restartGame);
loseRestartGameBtn.addEventListener("click", restartFullGame);
loseMenuBtn.addEventListener("click", returnToMainMenu);

window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    gameState.input.left = true;
  }
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    gameState.input.right = true;
  }
  if (e.key === " " || e.key === "c" || e.key === "C") {
    e.preventDefault();
    toggleChute();
  }
  if (e.key === "Escape" || e.key === "p" || e.key === "P") {
    if (gameState.mode === GAME_STATES.PLAYING || gameState.mode === GAME_STATES.PAUSED) {
      togglePause();
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    gameState.input.left = false;
  }
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    gameState.input.right = false;
  }
});

function updatePointerInput(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = LOGICAL_WIDTH / rect.width;
  const x = (e.clientX - rect.left) * scaleX;
  gameState.input.pointerSide = x < TERRACE_LAYOUT.centerX ? -1 : 1;
}

canvas.addEventListener("pointerdown", (e) => {
  if (gameState.mode !== GAME_STATES.PLAYING) return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = LOGICAL_WIDTH / rect.width;
  const x = (e.clientX - rect.left) * scaleX;

  // Clicking far left or far right supply zones switches active chute directly
  if (x < TERRACE_LAYOUT.centerX - 210) {
    gameState.activeChute = 0;
    updateHud();
    return;
  }
  if (x > TERRACE_LAYOUT.centerX + 210) {
    gameState.activeChute = 1;
    updateHud();
    return;
  }

  gameState.input.pointerActive = true;
  updatePointerInput(e);
});

canvas.addEventListener("pointermove", (e) => {
  if (!gameState.input.pointerActive) return;
  updatePointerInput(e);
});

window.addEventListener("pointerup", () => {
  gameState.input.pointerActive = false;
  gameState.input.pointerSide = 0;
});

// Mobile Touch Button Controls
touchLeftBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  gameState.input.left = true;
});
touchLeftBtn.addEventListener("pointerup", () => {
  gameState.input.left = false;
});
touchLeftBtn.addEventListener("pointerleave", () => {
  gameState.input.left = false;
});
touchLeftBtn.addEventListener("pointercancel", () => {
  gameState.input.left = false;
});

touchRightBtn.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  gameState.input.right = true;
});
touchRightBtn.addEventListener("pointerup", () => {
  gameState.input.right = false;
});
touchRightBtn.addEventListener("pointerleave", () => {
  gameState.input.right = false;
});
touchRightBtn.addEventListener("pointercancel", () => {
  gameState.input.right = false;
});

touchChuteBtn.addEventListener("click", toggleChute);

// Initialize & Start Loop
initCanvasSize();
updateHud();
requestAnimationFrame(gameLoop);
