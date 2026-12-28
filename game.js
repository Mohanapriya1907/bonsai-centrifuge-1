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

const GAME_STATES = {
  TITLE: "TITLE",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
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
const hudRpm = document.getElementById("hud-rpm");
const hudStability = document.getElementById("hud-stability");

// Game State Variables
const gameState = {
  mode: GAME_STATES.TITLE,
  score: 0,
  level: 1,
  rpm: 0,
  targetRpm: 60,
  stability: 100,
  elapsedTime: 0,
  turntableAngle: 0,
  lastFrameTime: 0,
  bonsaiPots: [],
  particles: [],
  input: {
    left: false,
    right: false,
    pointerActive: false,
    pointerX: 0,
    pointerY: 0,
  },
};

function initCanvasSize() {
  canvas.width = LOGICAL_WIDTH;
  canvas.height = LOGICAL_HEIGHT;
}

function resetGameState() {
  gameState.score = 0;
  gameState.level = 1;
  gameState.rpm = 0;
  gameState.targetRpm = 60;
  gameState.stability = 100;
  gameState.elapsedTime = 0;
  gameState.turntableAngle = 0;
  gameState.bonsaiPots = [];
  gameState.particles = [];
  updateHud();
}

function updateHud() {
  hudScore.textContent = Math.floor(gameState.score);
  hudLevel.textContent = gameState.level;
  hudRpm.textContent = Math.round(gameState.rpm);
  hudStability.textContent = `${Math.max(0, Math.round(gameState.stability))}%`;
}

function startGame() {
  resetGameState();
  gameState.mode = GAME_STATES.PLAYING;
  titleScreen.classList.add("hidden");
  instructionsScreen.classList.add("hidden");
  pauseBtn.disabled = false;
  pauseBtn.textContent = "Pause";
  restartBtn.disabled = false;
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

  // Gentle centrifuge spin-up preview for Phase 1
  gameState.rpm += (gameState.targetRpm - gameState.rpm) * Math.min(1, dt * 1.5);
  const angularVelocity = (gameState.rpm * Math.PI * 2) / 60;
  gameState.turntableAngle = (gameState.turntableAngle + angularVelocity * dt) % (Math.PI * 2);

  updateHud();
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

  // Foliage clouds
  const leaves = [
    { x: -18, y: -38, r: 15, color: "#3d6e3f" },
    { x: 14, y: -42, r: 18, color: "#4d7c4a" },
    { x: 0, y: -56, r: 20, color: "#2f5d34" },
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

  // Inner stone/moss platter
  ctx.beginPath();
  ctx.arc(0, 0, radius - 16, 0, Math.PI * 2);
  ctx.fillStyle = "#e6dfd1";
  ctx.fill();

  // Radial guide lines to show rotation
  ctx.strokeStyle = "rgba(92, 63, 38, 0.22)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(angle) * (radius - 18), Math.sin(angle) * (radius - 18));
    ctx.stroke();
  }

  // Center hub
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, Math.PI * 2);
  ctx.fillStyle = "#4d7c4a";
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#2f5d34";
  ctx.stroke();

  ctx.restore();
}

function render() {
  ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  renderTerraceBackground();
  renderCentrifugeTurntable();

  if (gameState.mode === GAME_STATES.PAUSED) {
    ctx.fillStyle = "rgba(30, 38, 28, 0.45)";
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.fillStyle = "#f5f2ea";
    ctx.font = "bold 36px 'Segoe UI', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2);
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

window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    gameState.input.left = true;
  }
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    gameState.input.right = true;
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

// Initialize & Start Loop
initCanvasSize();
updateHud();
requestAnimationFrame(gameLoop);
