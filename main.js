const canvas = document.getElementById("clockwork-canvas");
const ctx = canvas.getContext("2d");

const introOverlay = document.getElementById("intro-overlay");
const enterBtn = document.getElementById("enter-btn");
const replayBtn = document.getElementById("replay-btn");
const hud = document.getElementById("hud");
const hudLevelLabel = document.getElementById("hud-level-label");
const hudRestartBtn = document.getElementById("hud-restart-btn");
const speedSlider = document.getElementById("speed-slider");

const levelSelectBtn = document.getElementById("level-select-btn");
const instructionsBtn = document.getElementById("instructions-btn");
const settingsBtn = document.getElementById("settings-btn");
const soundToggleBtn = document.getElementById("sound-toggle-btn");
const restartBtn = document.getElementById("restart-btn");

const modalOverlay = document.getElementById("modal-overlay");
const modalTitle = document.getElementById("modal-title");
const modalBody = document.getElementById("modal-body");
const modalCloseBtn = document.getElementById("modal-close-btn");

let width = 0;
let height = 0;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
let timeScale = 1;
let elapsed = 0;
let soundEnabled = true;
let parallaxEnabled = true;
let motesEnabled = true;
let currentLevel = 1;
let isPlaying = false;

const keys = { left: false, right: false, jump: false };

const player = {
  x: 0.16, // normalized X (0..1 of width)
  y: 200,  // pixel Y
  vx: 0,
  vy: 0,
  w: 28,
  h: 44,
  facing: 1,
  onGround: false,
  walkCycle: 0,
  keyAngle: 0,
  squash: 1,
};

const levels = [
  { id: 1, name: "I. The Sunken Escapement", desc: "Awaken the outer brass gears and aether channels.", tag: "Unlocked" },
  { id: 2, name: "II. Aether Conduit", desc: "Synchronize dual water-locks across copper bridges.", tag: "Unlocked" },
  { id: 3, name: "III. Pendulum Vault", desc: "Navigate the swinging counterweight chambers.", tag: "Unlocked" },
  { id: 4, name: "IV. Grand Interferometer", desc: "Align the celestial rings at the heart of the watch.", tag: "Unlocked" },
];

// Procedural entities
const motes = Array.from({ length: 70 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: 0.8 + Math.random() * 2.1,
  speedY: 0.012 + Math.random() * 0.028,
  drift: Math.random() * Math.PI * 2,
  aether: Math.random() > 0.55,
}));

const backdropGears = [
  { rx: 0.18, ry: 0.25, radius: 190, teeth: 24, speed: 0.06, color: "rgba(32, 46, 68, 0.45)" },
  { rx: 0.78, ry: 0.22, radius: 240, teeth: 30, speed: -0.045, color: "rgba(26, 38, 58, 0.42)" },
  { rx: 0.52, ry: 0.48, radius: 310, teeth: 36, speed: 0.028, color: "rgba(20, 30, 48, 0.36)" },
];

const midGears = [
  { rx: 0.14, ry: 0.62, radius: 105, teeth: 18, speed: 0.22, style: "brass" },
  { rx: 0.28, ry: 0.72, radius: 74, teeth: 13, speed: -0.31, style: "copper" },
  { rx: 0.74, ry: 0.58, radius: 120, teeth: 20, speed: -0.19, style: "brass" },
  { rx: 0.87, ry: 0.68, radius: 78, teeth: 14, speed: 0.29, style: "steel" },
  { rx: 0.50, ry: 0.30, radius: 88, teeth: 16, speed: 0.16, style: "brass" },
];

const platforms = [
  { rx: 0.06, ry: 0.76, rw: 0.26, h: 24 },
  { rx: 0.37, ry: 0.66, rw: 0.26, h: 24 },
  { rx: 0.68, ry: 0.74, rw: 0.26, h: 24 },
];

const waterChannels = [
  { rx: 0.0, ry: 0.84, rw: 1.0, h: 52, glow: "#38f2d6" },
  { rx: 0.39, ry: 0.66, rw: 0.22, h: 12, glow: "#38f2d6" },
];

const splitterTracks = [
  { rx: 0.14, ry: 0.48, rw: 0.30 },
  { rx: 0.56, ry: 0.42, rw: 0.30 },
];

const waveSplitters = [
  { trackIndex: 0, t: 0.45, angle: 0.35 },
  { trackIndex: 1, t: 0.55, angle: -0.35 },
];
let activeSplitterIndex = 0;
let draggingSplitterIndex = -1;

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resize);
window.addEventListener("pointermove", (e) => {
  pointer.targetX = (e.clientX / Math.max(width, 1) - 0.5) * 2;
  pointer.targetY = (e.clientY / Math.max(height, 1) - 0.5) * 2;

  if (draggingSplitterIndex !== -1 && isPlaying) {
    const splitter = waveSplitters[draggingSplitterIndex];
    const track = splitterTracks[splitter.trackIndex];
    const trackX = track.rx * width - pointer.x * 30;
    const trackW = track.rw * width;
    splitter.t = Math.max(0.05, Math.min(0.95, (e.clientX - trackX) / Math.max(trackW, 1)));
  }
});

window.addEventListener("pointerdown", (e) => {
  if (!isPlaying) return;
  for (let i = 0; i < waveSplitters.length; i++) {
    const s = waveSplitters[i];
    const track = splitterTracks[s.trackIndex];
    const sx = (track.rx + track.rw * s.t) * width - pointer.x * 30;
    const sy = track.ry * height - pointer.y * 18;
    if (Math.hypot(e.clientX - sx, e.clientY - sy) < 28) {
      draggingSplitterIndex = i;
      activeSplitterIndex = i;
      playJumpTick();
      break;
    }
  }
});

window.addEventListener("pointerup", () => {
  draggingSplitterIndex = -1;
});

window.addEventListener("keydown", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;
  if (e.code === "KeyQ" && isPlaying) {
    const s = waveSplitters[activeSplitterIndex];
    s.t = Math.max(0.05, s.t - 0.04);
  }
  if (e.code === "KeyE" && isPlaying) {
    const s = waveSplitters[activeSplitterIndex];
    s.t = Math.min(0.95, s.t + 0.04);
  }
  if (e.code === "Tab" && isPlaying) {
    e.preventDefault();
    activeSplitterIndex = (activeSplitterIndex + 1) % waveSplitters.length;
  }
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
    if (!keys.jump && isPlaying && player.onGround) {
      player.vy = -560;
      player.onGround = false;
      player.squash = 1.22;
      playJumpTick();
    }
    keys.jump = true;
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") keys.jump = false;
});

function playWatchChime() {
  if (!soundEnabled) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const audio = new AudioCtx();
    const now = audio.currentTime;

    // Mechanical tick + resonant brass chime
    const freqs = [523.25, 659.25, 783.99];
    freqs.forEach((freq, idx) => {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = idx === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.08 / (idx + 1), now + idx * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 1.4);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 1.5);
    });
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

function playJumpTick() {
  if (!soundEnabled) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const audio = new AudioCtx();
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.09);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  } catch {
    // Ignore audio errors
  }
}

function resetPlayerPosition() {
  player.x = 0.16;
  player.y = platforms[0].ry * height - player.h - 40;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.squash = 1;
}

  function startLevel(levelId) {
    currentLevel = levelId;
    const lvl = levels.find((l) => l.id === levelId) || levels[0];
    hudLevelLabel.textContent = `LEVEL ${lvl.name.toUpperCase()}`;
    isPlaying = true;
    resetPlayerPosition();
    playWatchChime();
    closeModal();
    introOverlay.classList.add("is-hidden");
    hud.classList.remove("hidden");
}

function restartGame() {
  elapsed = 0;
  timeScale = 1;
  speedSlider.value = "1";
  resetPlayerPosition();
  playWatchChime();
}

function openModal(title, htmlContent) {
  modalTitle.textContent = title;
  modalBody.innerHTML = htmlContent;
  modalOverlay.classList.remove("is-hidden");
}

function closeModal() {
  modalOverlay.classList.add("is-hidden");
}

enterBtn.addEventListener("click", () => startLevel(currentLevel));

replayBtn.addEventListener("click", () => {
  isPlaying = false;
  introOverlay.classList.remove("is-hidden");
  hud.classList.add("hidden");
});

hudRestartBtn.addEventListener("click", restartGame);
restartBtn.addEventListener("click", () => {
  restartGame();
  startLevel(1);
});

soundToggleBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggleBtn.textContent = `Sound: ${soundEnabled ? "ON" : "OFF"}`;
  soundToggleBtn.setAttribute("aria-pressed", String(soundEnabled));
  if (soundEnabled) playWatchChime();
});

levelSelectBtn.addEventListener("click", () => {
  const html = levels
    .map(
      (l) => `
      <div class="level-item" data-level="${l.id}">
        <div>
          <strong>${l.name}</strong>
          <small>${l.desc}</small>
        </div>
        <span class="level-tag">${l.tag}</span>
      </div>`
    )
    .join("");
  openModal("Level Select", html);
  modalBody.querySelectorAll(".level-item").forEach((el) => {
    el.addEventListener("click", () => startLevel(Number(el.dataset.level)));
  });
});

instructionsBtn.addEventListener("click", () => {
  openModal(
    "Instructions",
    `
    <p><strong>Objective:</strong> Restore the Great Pocket Watch by synchronizing its brass gears and guiding luminous aether-water through the interferometer.</p>
    <p><strong>Movement:</strong> Use <strong>A / D</strong> or <strong>Left / Right Arrows</strong> to move, and <strong>W / Up / Space</strong> to jump across metallic platforms.</p>
    <p><strong>Wave-Splitters:</strong> Drag splitters with the <strong>Mouse</strong>, or press <strong>Q / E</strong> to shift them along the mechanism (<strong>Tab</strong> to switch).</p>
    <p><strong>Perspective:</strong> Move your cursor to shift the parallax depth across the clockwork chamber.</p>
    <p><strong>Chronos Flow:</strong> Use the HUD slider to slow down or accelerate gear rotation and water currents.</p>
    <p><strong>Restart:</strong> Reset the clockwork cycle at any time from the Main Menu or HUD.</p>
    `
  );
});

settingsBtn.addEventListener("click", () => {
  openModal(
    "Settings",
    `
    <div class="setting-row">
      <span>Sound Effects</span>
      <button id="modal-sound-btn" class="btn-ghost" type="button">${soundEnabled ? "ON" : "OFF"}</button>
    </div>
    <div class="setting-row">
      <span>Parallax Depth</span>
      <button id="modal-parallax-btn" class="btn-ghost" type="button">${parallaxEnabled ? "ON" : "OFF"}</button>
    </div>
    <div class="setting-row">
      <span>Ambient Aether Motes</span>
      <button id="modal-motes-btn" class="btn-ghost" type="button">${motesEnabled ? "ON" : "OFF"}</button>
    </div>
    `
  );

  document.getElementById("modal-sound-btn").addEventListener("click", (e) => {
    soundEnabled = !soundEnabled;
    e.target.textContent = soundEnabled ? "ON" : "OFF";
    soundToggleBtn.textContent = `Sound: ${soundEnabled ? "ON" : "OFF"}`;
    soundToggleBtn.setAttribute("aria-pressed", String(soundEnabled));
  });

  document.getElementById("modal-parallax-btn").addEventListener("click", (e) => {
    parallaxEnabled = !parallaxEnabled;
    e.target.textContent = parallaxEnabled ? "ON" : "OFF";
    if (!parallaxEnabled) {
      pointer.targetX = 0;
      pointer.targetY = 0;
    }
  });

  document.getElementById("modal-motes-btn").addEventListener("click", (e) => {
    motesEnabled = !motesEnabled;
    e.target.textContent = motesEnabled ? "ON" : "OFF";
  });
});

modalCloseBtn.addEventListener("click", closeModal);
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) closeModal();
});

speedSlider.addEventListener("input", (e) => {
  timeScale = parseFloat(e.target.value) || 1;
});

function drawGear(cx, cy, radius, teeth, angle, styleOrColor, isBackdrop = false) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  const innerR = radius * 0.82;
  const toothDepth = radius * 0.14;
  const step = (Math.PI * 2) / teeth;

  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.32;
    const a3 = a0 + step * 0.68;
    const a4 = a0 + step * 0.78;

    const rOuter = radius + toothDepth;
    if (i === 0) {
      ctx.moveTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
    } else {
      ctx.lineTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
    }
    ctx.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
    ctx.lineTo(Math.cos(a2) * rOuter, Math.sin(a2) * rOuter);
    ctx.lineTo(Math.cos(a3) * rOuter, Math.sin(a3) * rOuter);
    ctx.lineTo(Math.cos(a4) * radius, Math.sin(a4) * radius);
  }
  ctx.closePath();

  if (isBackdrop) {
    ctx.fillStyle = styleOrColor;
    ctx.fill();
    ctx.restore();
    return;
  }

  const palettes = {
    brass: ["#f0cf7b", "#b8842c", "#5e4114"],
    copper: ["#e79c73", "#a85634", "#4d2314"],
    steel: ["#b8c7d9", "#697b91", "#2b3542"],
  };
  const [light, mid, dark] = palettes[styleOrColor] || palettes.brass;

  const grad = ctx.createLinearGradient(-radius, -radius, radius, radius);
  grad.addColorStop(0, light);
  grad.addColorStop(0.55, mid);
  grad.addColorStop(1, dark);

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 236, 179, 0.35)";
  ctx.stroke();

  // Inner cutout ring & spokes
  ctx.beginPath();
  ctx.arc(0, 0, innerR * 0.78, 0, Math.PI * 2);
  ctx.fillStyle = "#080d16";
  ctx.fill();
  ctx.strokeStyle = "rgba(200, 155, 60, 0.45)";
  ctx.stroke();

  // Spokes
  const spokes = 5;
  ctx.strokeStyle = mid;
  ctx.lineWidth = Math.max(4, radius * 0.08);
  for (let s = 0; s < spokes; s++) {
    const sa = (s * Math.PI * 2) / spokes;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(sa) * innerR * 0.8, Math.sin(sa) * innerR * 0.8);
    ctx.stroke();
  }

  // Center hub
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = light;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = "#0a101a";
  ctx.fill();

  ctx.restore();
}

function drawAstrolabeDial(cx, cy, t) {
  ctx.save();
  ctx.translate(cx, cy);

  const rings = [210, 290, 370];
  rings.forEach((r, i) => {
    ctx.save();
    ctx.rotate(t * (i % 2 === 0 ? 0.03 : -0.02));
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = i === 1 ? "rgba(56, 242, 214, 0.12)" : "rgba(200, 155, 60, 0.14)";
    ctx.lineWidth = i === 1 ? 1.5 : 1;
    ctx.setLineDash(i === 2 ? [6, 12] : []);
    ctx.stroke();
    ctx.restore();
  });

  ctx.restore();
}

function drawWaterChannel(x, y, w, h, t) {
  ctx.save();

  // Outer aether glow
  const glowGrad = ctx.createLinearGradient(x, y - 18, x, y + h + 18);
  glowGrad.addColorStop(0, "rgba(56, 242, 214, 0)");
  glowGrad.addColorStop(0.5, "rgba(56, 242, 214, 0.26)");
  glowGrad.addColorStop(1, "rgba(56, 242, 214, 0)");
  ctx.fillStyle = glowGrad;
  ctx.fillRect(x, y - 18, w, h + 36);

  // Main luminous water body
  const waterGrad = ctx.createLinearGradient(x, y, x, y + h);
  waterGrad.addColorStop(0, "#7affec");
  waterGrad.addColorStop(0.3, "#27d7c4");
  waterGrad.addColorStop(1, "#0b4b5c");
  ctx.fillStyle = waterGrad;
  ctx.fillRect(x, y, w, h);

  // Animated surface ripples
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  for (let px = 0; px <= w; px += 14) {
    const wave = Math.sin(px * 0.035 + t * 2.8) * 2.5;
    ctx.lineTo(x + px, y + 4 + wave);
  }
  ctx.strokeStyle = "rgba(210, 255, 248, 0.75)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}

function drawMetallicPlatform(x, y, w, h) {
  ctx.save();

  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, "#6d7d94");
  grad.addColorStop(0.2, "#3a4659");
  grad.addColorStop(1, "#18202c");

  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  // Top brass trim
  ctx.fillStyle = "#c89b3c";
  ctx.fillRect(x, y, w, 3);

  // Bottom aether reflection
  ctx.fillStyle = "rgba(56, 242, 214, 0.22)";
  ctx.fillRect(x, y + h - 2, w, 2);

  // Rivets
  ctx.fillStyle = "#d9b45b";
  for (let rx = x + 16; rx < x + w - 12; rx += 28) {
    ctx.beginPath();
    ctx.arc(rx, y + h * 0.55, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function updatePlayer(dt) {
  if (!isPlaying) return;

  const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  const accel = 1600;
  const maxSpeed = 300;
  const friction = 0.84;

  if (moveDir !== 0) {
    player.vx += (moveDir * accel * dt) / Math.max(width, 1);
    player.facing = moveDir;
  } else {
    player.vx *= friction;
  }

  const maxNormVx = maxSpeed / Math.max(width, 1);
  player.vx = Math.max(-maxNormVx, Math.min(maxNormVx, player.vx));

  // Gravity
  player.vy += 1350 * dt;

  const prevY = player.y;
  player.x += player.vx * dt * timeScale;
  player.y += player.vy * dt;

  // Keep within screen bounds
  player.x = Math.max(0.03, Math.min(0.97, player.x));

  // Platform collision detection
  player.onGround = false;
  const px = player.x * width;
  const halfW = player.w * 0.45;

  for (const p of platforms) {
    const platX = p.rx * width;
    const platY = p.ry * height;
    const platW = p.rw * width;

    const withinX = px + halfW > platX && px - halfW < platX + platW;
    const wasAbove = prevY + player.h <= platY + 8;
    const nowBelowTop = player.y + player.h >= platY;

    if (withinX && player.vy >= 0 && wasAbove && nowBelowTop) {
      if (player.vy > 180) player.squash = 0.78;
      player.y = platY - player.h;
      player.vy = 0;
      player.onGround = true;
      break;
    }
  }

  // Respawn if fallen into the aether water channel
  if (player.y > height * 0.86) {
    resetPlayerPosition();
    playWatchChime();
  }

  // Clockwork animations
  const speedRatio = Math.abs(player.vx * width) / maxSpeed;
  if (player.onGround && speedRatio > 0.05) {
    player.walkCycle += dt * (8 + speedRatio * 8) * timeScale;
  } else if (player.onGround) {
    player.walkCycle *= 0.85;
  }
  player.keyAngle += dt * (2.2 + speedRatio * 6.5) * timeScale;
  player.squash += (1 - player.squash) * 0.16;
}

function drawPlayer() {
  if (!isPlaying) return;

  const px = player.x * width - pointer.x * 38;
  const py = player.y - pointer.y * 20;
  const cx = px;
  const bottomY = py + player.h;

  ctx.save();
  ctx.translate(cx, bottomY);
  ctx.scale(player.facing * (2 - player.squash), player.squash);

  const legSwing = player.onGround ? Math.sin(player.walkCycle) * 7 : 4;
  const armSwing = player.onGround ? -Math.sin(player.walkCycle) * 6 : -5;

  // Wind-up key on back
  ctx.save();
  ctx.translate(-12, -26);
  ctx.rotate(Math.sin(player.keyAngle) * 0.45);
  ctx.strokeStyle = "#f2d282";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-12, -3, 3.5, 0, Math.PI * 2);
  ctx.arc(-12, 3, 3.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Legs
  ctx.strokeStyle = "#8a99ad";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, -12);
  ctx.lineTo(-4 + legSwing, 0);
  ctx.moveTo(4, -12);
  ctx.lineTo(4 - legSwing, 0);
  ctx.stroke();

  // Brass torso
  const torsoGrad = ctx.createLinearGradient(-10, -32, 10, -12);
  torsoGrad.addColorStop(0, "#f0cf7b");
  torsoGrad.addColorStop(1, "#8c5f1c");
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.roundRect(-10, -32, 20, 20, 5);
  ctx.fill();
  ctx.strokeStyle = "#f2d282";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glowing aether core
  ctx.beginPath();
  ctx.arc(1, -22, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = "#38f2d6";
  ctx.shadowColor = "#38f2d6";
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;

  // Arm
  ctx.strokeStyle = "#c89b3c";
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.lineTo(armSwing, -16);
  ctx.stroke();

  // Head / Visor
  ctx.fillStyle = "#3a4659";
  ctx.beginPath();
  ctx.roundRect(-8, -44, 16, 12, 4);
  ctx.fill();
  ctx.strokeStyle = "#c89b3c";
  ctx.stroke();

  // Glowing eye
  ctx.fillStyle = "#38f2d6";
  ctx.fillRect(2, -40, 4, 3);

  ctx.restore();
}

function drawPocketWatchInterior(cx, cy, t) {
  ctx.save();
  ctx.translate(cx, cy);
  const dialR = Math.min(width, height) * 0.44;

  // Outer brass case ring
  ctx.beginPath();
  ctx.arc(0, 0, dialR, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(200, 155, 60, 0.25)";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Roman numerals
  const numerals = ["XII", "III", "VI", "IX"];
  ctx.fillStyle = "rgba(242, 210, 130, 0.32)";
  ctx.font = "600 18px Cinzel, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  numerals.forEach((num, idx) => {
    const a = (idx * Math.PI) / 2 - Math.PI / 2;
    ctx.fillText(num, Math.cos(a) * (dialR - 22), Math.sin(a) * (dialR - 22));
  });

  // Oscillating balance wheel
  ctx.save();
  ctx.rotate(Math.sin(t * 2.1) * 0.65);
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(200, 155, 60, 0.35)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-56, 0);
  ctx.lineTo(56, 0);
  ctx.moveTo(0, -56);
  ctx.lineTo(0, 56);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawWaveSplitters(t) {
  splitterTracks.forEach((track) => {
    const tx = track.rx * width - pointer.x * 30;
    const ty = track.ry * height - pointer.y * 18;
    const tw = track.rw * width;

    // Mechanical rail channel
    ctx.fillStyle = "#1a2433";
    ctx.fillRect(tx, ty - 4, tw, 8);
    ctx.strokeStyle = "rgba(200, 155, 60, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(tx, ty - 4, tw, 8);
  });

  waveSplitters.forEach((s, idx) => {
    const track = splitterTracks[s.trackIndex];
    const sx = (track.rx + track.rw * s.t) * width - pointer.x * 30;
    const sy = track.ry * height - pointer.y * 18;
    const isActive = idx === activeSplitterIndex;

    // Refracted aether wave beams
    ctx.save();
    ctx.strokeStyle = isActive ? "rgba(56, 242, 214, 0.55)" : "rgba(56, 242, 214, 0.28)";
    ctx.lineWidth = isActive ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 75, sy + 120 + Math.sin(t * 3 + idx) * 8);
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 75, sy + 120 + Math.cos(t * 3 + idx) * 8);
    ctx.stroke();

    // Brass & crystal prism housing
    ctx.translate(sx, sy);
    ctx.fillStyle = isActive ? "#f2d282" : "#c89b3c";
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#38f2d6";
    ctx.fill();
    ctx.restore();
  });
}

let lastTime = performance.now();

function render(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  elapsed += dt * timeScale;

  // Smooth pointer parallax
  if (parallaxEnabled) {
    pointer.x += (pointer.targetX - pointer.x) * 0.06;
    pointer.y += (pointer.targetY - pointer.y) * 0.06;
  } else {
    pointer.x += (0 - pointer.x) * 0.08;
    pointer.y += (0 - pointer.y) * 0.08;
  }

  // Atmospheric clockwork chamber backdrop
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.42,
    40,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.85
  );
  bgGrad.addColorStop(0, "#132036");
  bgGrad.addColorStop(0.55, "#09101c");
  bgGrad.addColorStop(1, "#04060b");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Astrolabe dial rings & pocket watch interior
  drawAstrolabeDial(width * 0.5 - pointer.x * 10, height * 0.45 - pointer.y * 10, elapsed);
  drawPocketWatchInterior(width * 0.5 - pointer.x * 12, height * 0.45 - pointer.y * 12, elapsed);

  // Distant silhouette gears
  backdropGears.forEach((g) => {
    drawGear(
      g.rx * width - pointer.x * 14,
      g.ry * height - pointer.y * 14,
      g.radius,
      g.teeth,
      elapsed * g.speed,
      g.color,
      true
    );
  });

  // Midground metallic gears
  midGears.forEach((g) => {
    drawGear(
      g.rx * width - pointer.x * 26,
      g.ry * height - pointer.y * 26,
      g.radius,
      g.teeth,
      elapsed * g.speed,
      g.style,
      false
    );
  });

  // Glowing water channels
  waterChannels.forEach((c) => {
    drawWaterChannel(
      c.rx * width - pointer.x * 34,
      c.ry * height - pointer.y * 18,
      c.rw * width + 80,
      c.h,
      elapsed
    );
  });

  // Metallic platforms
  platforms.forEach((p) => {
    drawMetallicPlatform(
      p.rx * width - pointer.x * 38,
      p.ry * height - pointer.y * 20,
      p.rw * width,
      p.h
    );
  });

  drawWaveSplitters(elapsed);
  updatePlayer(dt);
  drawPlayer();

  // Drifting golden & aether motes
    if (motesEnabled) {
      motes.forEach((m) => {
        m.y -= m.speedY * dt * timeScale;
        if (m.y < -0.05) m.y = 1.05;
        const mx = (m.x * width + Math.sin(elapsed + m.drift) * 18) - pointer.x * 42;
        const my = m.y * height - pointer.y * 28;

      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fillStyle = m.aether ? "rgba(56, 242, 214, 0.55)" : "rgba(242, 210, 130, 0.5)";
      ctx.fill();
    });
}

requestAnimationFrame(render);
}

resize();
requestAnimationFrame(render);
