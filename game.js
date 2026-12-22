(() => {
  "use strict";

  // =========================================================================
  // DOM References
  // =========================================================================
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const progressWrap = document.getElementById("progressWrap");
  const scoreValue = document.getElementById("scoreValue");
  const seedsValue = document.getElementById("seedsValue");
  const carriedValue = document.getElementById("carriedValue");
  const plantedValue = document.getElementById("plantedValue");
  const timerValue = document.getElementById("timerValue");
  const stageValue = document.getElementById("stageValue");
  const breezeFill = document.getElementById("breezeFill");
  const windArrow = document.getElementById("windArrow");
  const windLabel = document.getElementById("windLabel");
  const weatherValue = document.getElementById("weatherValue");
  const achievementToast = document.getElementById("achievementToast");
  const achTitle = document.getElementById("achTitle");
  const achDesc = document.getElementById("achDesc");
  const petalsContainer = document.getElementById("petalsContainer");
  const biomeLabel = document.getElementById("biomeLabel");
  const distanceValue = document.getElementById("distanceValue");
  const progressFill = document.getElementById("progressFill");

  const startOverlay = document.getElementById("startOverlay");
  const pauseOverlay = document.getElementById("pauseOverlay");
  const levelCompleteOverlay = document.getElementById("levelCompleteOverlay");
  const gameOverOverlay = document.getElementById("gameOverOverlay");

  const startBtn = document.getElementById("startBtn");
  const resumeBtn = document.getElementById("resumeBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  const nextLevelBtn = document.getElementById("nextLevelBtn");
  const replayLevelBtn = document.getElementById("replayLevelBtn");
  const restartBtn = document.getElementById("restartBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const hudRestartBtn = document.getElementById("hudRestartBtn");
  const soundBtn = document.getElementById("soundBtn");
  const soundIconOn = document.getElementById("soundIconOn");
  const soundIconOff = document.getElementById("soundIconOff");

  const startBestValue = document.getElementById("startBestValue");
  const finalScoreValue = document.getElementById("finalScoreValue");
  const finalBestValue = document.getElementById("finalBestValue");
  const finalStageValue = document.getElementById("finalStageValue");
  const finalDistValue = document.getElementById("finalDistValue");
  const finalSeedsValue = document.getElementById("finalSeedsValue");
  const lcScoreValue = document.getElementById("lcScoreValue");
  const lcPlantedValue = document.getElementById("lcPlantedValue");
  const lcTimeValue = document.getElementById("lcTimeValue");
  const endMessage = document.getElementById("endMessage");

  // =========================================================================
  // Safe Storage
  // =========================================================================
  const STORAGE_KEY = "seed_journey_best_v1";

  function loadBestScore() {
    try {
      const val = Number(localStorage.getItem(STORAGE_KEY));
      return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore(value) {
    try {
      localStorage.setItem(STORAGE_KEY, String(Math.floor(value)));
    } catch {
      // Ignore storage errors in restricted environments
    }
  }

  // =========================================================================
  // Procedural Web Audio (No external assets)
  // =========================================================================
  class NatureAudio {
    constructor() {
      this.enabled = true;
      this.ctx = null;
      this.ambienceGain = null;
      this.ambienceStarted = false;
    }

    ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ambienceStarted) {
        this.startAmbience();
      }
      return this.ctx;
    }

    startAmbience() {
      if (!this.ctx || this.ambienceStarted) return;
      this.ambienceStarted = true;

      // Soft procedural meadow breeze using filtered noise
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 340;
      filter.Q.value = 0.9;

      const lfo = this.ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 0.14;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 110;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = this.enabled ? 0.035 : 0.0001;

      noise.connect(filter);
      filter.connect(this.ambienceGain);
      this.ambienceGain.connect(this.ctx.destination);

      noise.start();
      lfo.start();
    }

    tone(freqStart, freqEnd, duration, type = "sine", volume = 0.08, delay = 0) {
      const ac = this.ensureContext();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freqStart, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    flutter() {
      this.tone(240, 410, 0.14, "triangle", 0.045);
    }

    dew() {
      this.tone(587.33, 880, 0.16, "sine", 0.06);
      this.tone(880, 1174.66, 0.18, "sine", 0.04, 0.05);
    }

    sunbeam() {
      this.tone(523.25, 659.25, 0.2, "sine", 0.06);
      this.tone(659.25, 783.99, 0.22, "sine", 0.055, 0.06);
      this.tone(1046.5, 1318.5, 0.28, "triangle", 0.04, 0.11);
    }

    bloom() {
      const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
      notes.forEach((n, i) => {
        this.tone(n, n * 1.02, 0.35, "sine", 0.055, i * 0.07);
      });
    }

    hit() {
      this.tone(175, 75, 0.24, "sawtooth", 0.05);
      this.tone(130, 62, 0.28, "triangle", 0.06, 0.02);
    }

    toggle() {
      this.enabled = !this.enabled;
      soundIconOn.classList.toggle("hidden", !this.enabled);
      soundIconOff.classList.toggle("hidden", this.enabled);
      if (this.ambienceGain && this.ctx) {
        this.ambienceGain.gain.setTargetAtTime(
          this.enabled ? 0.035 : 0.0001,
          this.ctx.currentTime,
          0.12
        );
      }
      if (this.enabled) {
        this.ensureContext();
        this.tone(520, 660, 0.12, "sine", 0.05);
      }
    }
  }

  const audio = new NatureAudio();

  // =========================================================================
  // Nature Biomes (Smoothly interpolated as the journey progresses)
  // =========================================================================
  const BIOMES = [
    {
      name: "Morning Mist",
      skyTop: [126, 198, 219],
      skyMid: [197, 232, 221],
      skyLow: [250, 241, 206],
      sunColor: [255, 246, 196],
      sunGlow: "rgba(255, 242, 179, 0.42)",
      hillFar: [124, 176, 152],
      hillMid: [96, 158, 108],
      hillNear: [74, 136, 70],
      groundTop: [96, 158, 66],
      groundBot: [52, 97, 46],
      grassTint: "#74ba56",
      cloudColor: "rgba(255, 253, 245, 0.78)",
      moteColor: "rgba(255, 249, 205, 0.75)",
    },
    {
      name: "Sunlit Meadow",
      skyTop: [96, 181, 224],
      skyMid: [167, 221, 232],
      skyLow: [249, 239, 192],
      sunColor: [255, 242, 168],
      sunGlow: "rgba(255, 230, 138, 0.45)",
      hillFar: [108, 166, 136],
      hillMid: [82, 148, 86],
      hillNear: [62, 128, 56],
      groundTop: [88, 152, 56],
      groundBot: [46, 88, 38],
      grassTint: "#6db946",
      cloudColor: "rgba(255, 255, 250, 0.84)",
      moteColor: "rgba(255, 244, 175, 0.82)",
    },
    {
      name: "Golden Canopy",
      skyTop: [148, 162, 198],
      skyMid: [232, 205, 168],
      skyLow: [252, 214, 148],
      sunColor: [255, 224, 148],
      sunGlow: "rgba(255, 200, 108, 0.48)",
      hillFar: [128, 148, 122],
      hillMid: [102, 134, 78],
      hillNear: [78, 114, 52],
      groundTop: [112, 138, 52],
      groundBot: [62, 82, 34],
      grassTint: "#a2b94e",
      cloudColor: "rgba(255, 242, 218, 0.78)",
      moteColor: "rgba(255, 224, 138, 0.86)",
    },
    {
      name: "Amber Clearing",
      skyTop: [112, 122, 172],
      skyMid: [222, 168, 150],
      skyLow: [252, 202, 148],
      sunColor: [255, 204, 132],
      sunGlow: "rgba(255, 168, 96, 0.48)",
      hillFar: [114, 118, 126],
      hillMid: [88, 110, 78],
      hillNear: [64, 94, 52],
      groundTop: [96, 122, 54],
      groundBot: [48, 66, 36],
      grassTint: "#99ab52",
      cloudColor: "rgba(255, 226, 206, 0.74)",
      moteColor: "rgba(255, 232, 148, 0.9)",
    },
  ];

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(c1, c2, t) {
    return `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;
  }

  function getBlendedPalette(progress) {
    const count = BIOMES.length;
    const scaled = ((progress % count) + count) % count;
    const idxA = Math.floor(scaled);
    const idxB = (idxA + 1) % count;
    const t = scaled - idxA;
    const a = BIOMES[idxA];
    const b = BIOMES[idxB];
    return {
      name: a.name,
      skyTop: lerpColor(a.skyTop, b.skyTop, t),
      skyMid: lerpColor(a.skyMid, b.skyMid, t),
      skyLow: lerpColor(a.skyLow, b.skyLow, t),
      sunColor: lerpColor(a.sunColor, b.sunColor, t),
      sunGlow: a.sunGlow,
      hillFar: lerpColor(a.hillFar, b.hillFar, t),
      hillMid: lerpColor(a.hillMid, b.hillMid, t),
      hillNear: lerpColor(a.hillNear, b.hillNear, t),
      groundTop: lerpColor(a.groundTop, b.groundTop, t),
      groundBot: lerpColor(a.groundBot, b.groundBot, t),
      grassTint: a.grassTint,
      cloudColor: a.cloudColor,
      moteColor: a.moteColor,
    };
  }

  // =========================================================================
  // Game State & World Sizing
  // =========================================================================
  const STATES = {
    START: "start",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETE: "level_complete",
    GAMEOVER: "gameover",
  };

  let width = 960;
  let height = 580;
  let dpr = 1;
  let groundHeight = 76;

  let state = STATES.START;
  let lastTime = 0;
  let worldTime = 0;

  const STAGE_LENGTH = 260; // meters per meadow clearing
  const ROUND_TIME = 60; // seconds
  const PLANT_GOAL = 5; // seeds to plant before time runs out
  let score = 0;
  let seedCount = 0;
  let plantedCount = 0;
  let timeRemaining = ROUND_TIME;
  let tutorialStep = 0; // 0: move, 1: collect, 2: plant, 3: complete
  let tutorialDoneTimer = 0;
  let bestScore = loadBestScore();
  let stage = 1;
  let distance = 0;
  let lives = 3;
  const maxLives = 3;
  let speed = 175; // world px/s
  let combo = 0;
  let comboTimer = 0;
  let screenShake = 0;
  let biomeProgress = 0;
  let scrollX = 0;

  // Player seed
  const seed = {
    x: 200,
    y: 220,
    vx: 0,
    vy: 0,
    radius: 13,
    angle: 0,
    flutterCooldown: 0,
    breezeEnergy: 100,
    invulnTimer: 0,
    squash: 0,
    trail: [],
    wingPhase: 0,
  };

  // Dynamic Wind System
  const WIND_PRESETS = [
    { vx: 78, vy: 0, label: "E" },
    { vx: 66, vy: -52, label: "NE" },
    { vx: 0, vy: -76, label: "N" },
    { vx: -66, vy: -52, label: "NW" },
    { vx: -78, vy: 0, label: "W" },
    { vx: -62, vy: 48, label: "SW" },
    { vx: 62, vy: 48, label: "SE" },
  ];

  const wind = {
    vx: 68,
    vy: -24,
    targetVx: 68,
    targetVy: -24,
    angle: Math.atan2(-24, 68),
    strength: 72,
    timer: 5.5,
    label: "E",
  };

  let windArrows = [];

  // Dynamic Weather System (sunlight, cloudy, rain)
  const WEATHER_TYPES = ["sunlight", "cloudy", "rain"];
  const weather = {
    target: "sunlight",
    timer: 12,
    sunIntensity: 1,
    cloudIntensity: 0,
    rainIntensity: 0,
  };
  let raindrops = [];

  // Achievement System
  const ACHIEVEMENTS = {
    collector: { title: "Seed Gatherer", desc: "Collected 10+ seeds in a journey" },
    planter: { title: "Meadow Gardener", desc: "Planted seeds in fertile soil" },
    level1: { title: "First Meadow", desc: "Completed Level 1 objective" },
    speedster: { title: "Swift Breeze", desc: "Finished Level 1 with 20s+ remaining" },
  };
  const unlockedAchievements = new Set();
  let achToastTimer = null;

  function unlockAchievement(id) {
    if (unlockedAchievements.has(id) || !ACHIEVEMENTS[id]) return;
    unlockedAchievements.add(id);
    const ach = ACHIEVEMENTS[id];
    achTitle.textContent = `Achievement: ${ach.title}`;
    achDesc.textContent = ach.desc;
    achievementToast.classList.remove("hidden");
    audio.sunbeam();
    clearTimeout(achToastTimer);
    achToastTimer = setTimeout(() => {
      achievementToast.classList.add("hidden");
    }, 3200);
  }

  // Input tracking
  const keys = {
    left: false,
    right: false,
    up: false,
    down: false,
  };

  // World scene layers & entities
  let clouds = [];
  let treesFar = [];
  let treesMid = [];
  let flowers = [];
  let motes = [];
  let grassBlades = [];
  let soilPebbles = [];
  let rocks = [];
  let hills = [];
  let gaps = [];
  let platforms = [];
  let obstacles = [];
  let collectibles = [];
  let updrafts = [];
  let birds = [];
  let particles = [];
  let floatingTexts = [];
  let bloomClearings = [];
  let fertileSpots = [];
  let carriedSeeds = [];

  let obstacleTimer = 1.6;
  let collectibleTimer = 0.8;
  let updraftTimer = 4.2;
  let birdTimer = 6.5;
  let rockTimer = 2.6;
  let hillTimer = 4.2;
  let gapTimer = 5.4;
  let platformTimer = 1.8;
  let fertileTimer = 4.8;
  let nextClearingDist = STAGE_LENGTH;

  // =========================================================================
  // Initialization & Resize
  // =========================================================================
  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    width = Math.max(320, Math.floor(rect.width));
    height = Math.max(260, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    groundHeight = Math.max(58, Math.min(86, Math.round(height * 0.14)));

    if (seed.x > width - seed.radius - 16) {
      seed.x = width - seed.radius - 16;
    }
    if (seed.y > height - groundHeight - seed.radius) {
      seed.y = height - groundHeight - seed.radius - 10;
    }

    initAmbientWorld();
  }

  function initAmbientWorld() {
    clouds = Array.from({ length: 7 }, (_, i) => ({
      x: (i / 7) * (width + 260) - 80,
      y: 44 + Math.random() * (height * 0.32),
      scale: 0.65 + Math.random() * 0.85,
      speed: 8 + Math.random() * 14,
      puffs: 3 + Math.floor(Math.random() * 3),
    }));

    treesFar = Array.from({ length: 18 }, (_, i) => ({
      x: (i / 18) * (width + 220),
      h: 22 + Math.random() * 28,
      w: 16 + Math.random() * 18,
      kind: Math.random() < 0.55 ? "pine" : "round",
    }));

    treesMid = Array.from({ length: 7 }, (_, i) => ({
      x: (i / 7) * (width + 320) + 40,
      trunkH: 76 + Math.random() * 54,
      trunkW: 12 + Math.random() * 8,
      canopyR: 34 + Math.random() * 20,
      kind: pick(["oak", "birch", "pine"]),
      swayOffset: Math.random() * Math.PI * 2,
    }));

    soilPebbles = Array.from({ length: 38 }, () => ({
      x: Math.random() * (width + 120),
      yOffset: 16 + Math.random() * Math.max(12, groundHeight - 24),
      rx: 3 + Math.random() * 5.5,
      ry: 2 + Math.random() * 3,
      rot: (Math.random() - 0.5) * 0.6,
      shade: pick(["rgba(88, 60, 38, 0.55)", "rgba(116, 84, 56, 0.5)", "rgba(66, 44, 28, 0.5)"]),
    }));

    if (rocks.length === 0 && platforms.length === 0) {
      seedInitialTerrain();
    }

    flowers = Array.from({ length: 22 }, () => ({
      x: Math.random() * (width + 180),
      offsetY: 10 + Math.random() * (groundHeight - 28),
      size: 3.5 + Math.random() * 3.5,
      color: pick(["#fff6c9", "#ffd1dc", "#d7f0ff", "#ffdf85", "#ffffff"]),
      swayOffset: Math.random() * Math.PI * 2,
    }));

    grassBlades = Array.from({ length: 85 }, () => ({
      x: Math.random() * (width + 60),
      h: 10 + Math.random() * 16,
      lean: (Math.random() - 0.5) * 8,
      phase: Math.random() * Math.PI * 2,
      shade: Math.random() * 0.25,
    }));

    motes = Array.from({ length: 34 }, () => ({
      x: Math.random() * width,
      y: Math.random() * (height - groundHeight),
      r: 1.5 + Math.random() * 2.4,
      vx: -10 - Math.random() * 22,
      vy: (Math.random() - 0.5) * 14,
      alpha: 0.25 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
    }));

    windArrows = Array.from({ length: 12 }, () => ({
      x: Math.random() * width,
      y: 40 + Math.random() * Math.max(80, height - groundHeight - 60),
      len: 18 + Math.random() * 14,
      alpha: 0.22 + Math.random() * 0.28,
      speedScale: 0.8 + Math.random() * 0.5,
    }));

    raindrops = Array.from({ length: 65 }, () => ({
      x: Math.random() * (width + 120) - 60,
      y: Math.random() * Math.max(100, height - groundHeight),
      len: 12 + Math.random() * 12,
      speed: 380 + Math.random() * 160,
      alpha: 0.3 + Math.random() * 0.35,
    }));
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function renderPetalsHUD() {
    petalsContainer.innerHTML = "";
    for (let i = 0; i < maxLives; i++) {
      const span = document.createElement("span");
      span.className = "petal-icon" + (i >= lives ? " is-lost" : "");
      span.innerHTML = `
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
          <path d="M12 21C12 21 5 15.2 5 9.2C5 5.4 8.1 3 12 3C15.9 3 19 5.4 19 9.2C19 15.2 12 21 12 21Z"
                fill="${i < lives ? "#7bc45a" : "#b8c7b0"}"
                stroke="${i < lives ? "#3f7a2d" : "#86997e"}" stroke-width="1.6"/>
          <path d="M12 6.5V17" stroke="${i < lives ? "#e8f8dc" : "#d8e0d3"}" stroke-width="1.3" stroke-linecap="round"/>
        </svg>
      `;
      petalsContainer.appendChild(span);
    }
  }

  function updateHUD() {
    scoreValue.textContent = String(Math.floor(score));
    seedsValue.textContent = String(seedCount);
    carriedValue.textContent = String(carriedSeeds.length);
    plantedValue.textContent = stage === 1 ? `${plantedCount}/${PLANT_GOAL}` : String(plantedCount);
    const secs = Math.max(0, Math.ceil(timeRemaining));
    timerValue.textContent = `${secs}s`;
    timerValue.parentElement.classList.toggle("is-low", secs <= 10 && state === STATES.PLAYING);
    stageValue.textContent = String(stage);
    breezeFill.style.width = `${Math.max(0, Math.min(100, seed.breezeEnergy))}%`;
    windArrow.style.transform = `rotate(${wind.angle}rad)`;
    windLabel.textContent = wind.label;
    weatherValue.textContent =
      weather.target === "sunlight" ? "Sunny" : weather.target === "cloudy" ? "Cloudy" : "Rainy";
    distanceValue.textContent = `${Math.floor(distance)} m`;
    const stageProgress = ((distance % STAGE_LENGTH) / STAGE_LENGTH) * 100;
    progressFill.style.width = `${Math.min(100, stageProgress)}%`;
    biomeLabel.textContent = BIOMES[(stage - 1) % BIOMES.length].name;
    startBestValue.textContent = String(bestScore);
  }

  // =========================================================================
  // Game Lifecycle
  // =========================================================================
  function resetGame() {
    score = 0;
    seedCount = 0;
    plantedCount = 0;
    timeRemaining = ROUND_TIME;
    tutorialStep = 0;
    tutorialDoneTimer = 0;
    stage = 1;
    distance = 0;
    lives = maxLives;
    speed = 175;
    combo = 0;
    comboTimer = 0;
    screenShake = 0;
    biomeProgress = 0;
    scrollX = 0;
    nextClearingDist = STAGE_LENGTH;

    seed.x = Math.round(width * 0.24);
    seed.y = Math.round(height * 0.4);
    seed.vx = 0;
    seed.vy = -30;
    seed.angle = 0;
    seed.flutterCooldown = 0;
    seed.breezeEnergy = 100;
    seed.invulnTimer = 0;
    seed.squash = 0;
    seed.onGround = false;
    seed.trail = [];

    rocks = [];
    hills = [];
    gaps = [];
    platforms = [];
    obstacles = [];
    collectibles = [];
    updrafts = [];
    birds = [];
    particles = [];
    floatingTexts = [];
    bloomClearings = [];
    fertileSpots = [];
    carriedSeeds = [];

    const startWind = WIND_PRESETS[0];
    wind.vx = startWind.vx;
    wind.vy = startWind.vy;
    wind.targetVx = startWind.vx;
    wind.targetVy = startWind.vy;
    wind.angle = Math.atan2(wind.vy, wind.vx);
    wind.label = startWind.label;
    wind.timer = 5.0;

    weather.target = "sunlight";
    weather.timer = 12;
    weather.sunIntensity = 1;
    weather.cloudIntensity = 0;
    weather.rainIntensity = 0;

    seedInitialTerrain();

    obstacleTimer = 4.2;
    collectibleTimer = 0.7;
    updraftTimer = 3.2;
    birdTimer = 10.5;
    rockTimer = 3.2;
    hillTimer = 4.6;
    gapTimer = 8.0;
    platformTimer = 1.6;
    fertileTimer = 4.0;

    renderPetalsHUD();
    updateHUD();
  }

  function startGame() {
    audio.ensureContext();
    resetGame();
    state = STATES.PLAYING;
    startOverlay.classList.add("hidden");
    pauseOverlay.classList.add("hidden");
    levelCompleteOverlay.classList.add("hidden");
    gameOverOverlay.classList.add("hidden");
    hud.classList.remove("is-hidden");
    progressWrap.classList.remove("is-hidden");
    triggerFlutter(true);
  }

  function togglePause() {
    if (state === STATES.PLAYING) {
      state = STATES.PAUSED;
      pauseOverlay.classList.remove("hidden");
    } else if (state === STATES.PAUSED) {
      state = STATES.PLAYING;
      lastTime = performance.now();
      pauseOverlay.classList.add("hidden");
    }
  }

  function completeLevel1() {
    state = STATES.LEVEL_COMPLETE;
    if (score > bestScore) {
      bestScore = Math.floor(score);
      saveBestScore(bestScore);
    }
    audio.bloom();
    unlockAchievement("level1");
    if (timeRemaining >= 20) {
      unlockAchievement("speedster");
    }
    lcScoreValue.textContent = String(Math.floor(score));
    lcPlantedValue.textContent = `${plantedCount}/${PLANT_GOAL}`;
    lcTimeValue.textContent = `${Math.max(0, Math.ceil(timeRemaining))}s`;
    levelCompleteOverlay.classList.remove("hidden");
  }

  function continueToNextLevel() {
    stage = 2;
    timeRemaining = ROUND_TIME;
    tutorialStep = 3;
    levelCompleteOverlay.classList.add("hidden");

    // Configure harder Level 2 environment: more obstacles, stronger wind, difficult terrain, and extra fertile spots
    const playableH = height - groundHeight;
    rocks.push(
      { x: width + 80, w: 64, h: 42, mossOffset: 3, variant: 0.4 },
      { x: width + 320, w: 72, h: 46, mossOffset: 6, variant: 0.8 }
    );
    hills.push(
      { x: width + 160, w: 170, h: 58 },
      { x: width + 520, w: 190, h: 64 }
    );
    gaps.push(
      { x: width + 390, w: 96 },
      { x: width + 740, w: 108 }
    );
    fertileSpots.push(
      { x: width + 240, w: 80, planted: 0, flowers: [], pulsePhase: 0.4 },
      { x: width + 610, w: 80, planted: 0, flowers: [], pulsePhase: 1.8 }
    );
    platforms.push({
      x: width + 370,
      y: Math.max(96, playableH * 0.52),
      baseY: Math.max(96, playableH * 0.52),
      w: 104,
      h: 18,
      kind: "stone",
      leafPhase: 0.5,
      moveAmp: 36,
      moveFreq: 1.9,
      movePhase: 0,
      dy: 0,
    });

    obstacleTimer = 1.1;
    birdTimer = 3.2;
    rockTimer = 1.8;
    hillTimer = 2.8;
    gapTimer = 3.2;
    fertileTimer = 3.4;

    state = STATES.PLAYING;
    lastTime = performance.now();
    updateHUD();
  }

  function endGame(reason) {
    state = STATES.GAMEOVER;
    if (score > bestScore) {
      bestScore = Math.floor(score);
      saveBestScore(bestScore);
    }
    finalScoreValue.textContent = String(Math.floor(score));
    finalBestValue.textContent = String(bestScore);
    finalStageValue.textContent = String(stage);
    finalDistValue.textContent = `${Math.floor(distance)} m`;
    finalSeedsValue.textContent = String(seedCount);
    endMessage.textContent = reason;
    startBestValue.textContent = String(bestScore);
    gameOverOverlay.classList.remove("hidden");
  }

  // =========================================================================
  // Actions & Particles
  // =========================================================================
  function triggerFlutter(free = false) {
    if (state !== STATES.PLAYING) return;
    if (!free && (seed.flutterCooldown > 0 || seed.breezeEnergy < 12)) return;

    seed.vy = Math.min(seed.vy - 210, -205);
    seed.vy = Math.max(seed.vy, -320);
    seed.squash = 0.35;
    seed.flutterCooldown = 0.14;
    if (!free) {
      seed.breezeEnergy = Math.max(0, seed.breezeEnergy - 13);
    }
    audio.flutter();

    // Swirling breeze puff
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.2 + Math.random() * Math.PI * 0.6;
      const spd = 40 + Math.random() * 65;
      particles.push({
        x: seed.x + (Math.random() - 0.5) * 14,
        y: seed.y + 8,
        vx: -Math.cos(a) * spd - 35,
        vy: Math.sin(a) * spd * 0.7,
        size: 2.5 + Math.random() * 3.5,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.67,
        color: i % 2 === 0 ? "#ffffff" : "#dff7ef",
        kind: "puff",
      });
    }
  }

  function spawnBurst(x, y, color, count = 12, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = (55 + Math.random() * 110) * speedScale;
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        size: 2.5 + Math.random() * 3.5,
        life: 0.55 + Math.random() * 0.4,
        maxLife: 0.95,
        color,
        kind: "spark",
      });
    }
  }

  function addFloatingText(x, y, text, color = "#244723") {
    floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }

  function damageSeed(reason) {
    if (seed.invulnTimer > 0 || state !== STATES.PLAYING) return;
    lives -= 1;
    combo = 0;
    comboTimer = 0;
    seed.invulnTimer = 1.4;
    screenShake = 8;
    audio.hit();
    spawnBurst(seed.x, seed.y, "#f7d58c", 14, 1.1);
    renderPetalsHUD();

    if (lives <= 0) {
      endGame(reason);
    } else {
      // Gentle upward bounce to recover
      seed.vy = -195;
      addFloatingText(seed.x, seed.y - 24, "Ouch!", "#b04632");
    }
  }

  // =========================================================================
  // Spawning Logic
  // =========================================================================
  function spawnObstacle() {
    const playableH = height - groundHeight;
    const isTop = Math.random() < 0.42;
    const diffBoost = Math.min(1, (stage - 1) * 0.14);
    const minH = playableH * 0.18;
    const maxH = playableH * (0.38 + diffBoost * 0.12);
    const h = minH + Math.random() * (maxH - minH);
    const w = 34 + Math.random() * 14;

    obstacles.push({
      x: width + w + 20,
      y: isTop ? 0 : height - groundHeight - h,
      w,
      h,
      fromTop: isTop,
      thorns: Array.from({ length: Math.max(4, Math.floor(h / 26)) }, (_, i) => ({
        side: i % 2 === 0 ? -1 : 1,
        t: (i + 0.5) / Math.max(4, Math.floor(h / 26)),
        len: 7 + Math.random() * 5,
      })),
      leafPhase: Math.random() * Math.PI * 2,
    });
  }

  function spawnCollectibleCluster() {
    const playableH = height - groundHeight;
    const pattern = Math.random();
    const baseY = 66 + Math.random() * (playableH - 138);

    if (pattern < 0.42) {
      // Arc of glowing dewdrops
      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        collectibles.push({
          x: width + 40 + i * 44,
          y: baseY - Math.sin((i / (count - 1)) * Math.PI) * 34,
          r: 11,
          kind: "dew",
          phase: i * 0.6,
          collected: false,
        });
      }
    } else if (pattern < 0.8) {
      // Collectible seeds placed in varied heights (sky, mid-air, or near meadow grass)
      const zone = Math.random();
      const seedY =
        zone < 0.34
          ? 74 + Math.random() * Math.max(40, playableH * 0.25)
          : zone < 0.68
            ? playableH * 0.42 + Math.random() * 60
            : height - groundHeight - 30;
      const count = 1 + (Math.random() < 0.45 ? 1 : 0);
      for (let i = 0; i < count; i++) {
        collectibles.push({
          x: width + 46 + i * 48,
          y: seedY - i * 18,
          r: 12,
          kind: "seed",
          phase: Math.random() * Math.PI * 2,
          collected: false,
        });
      }
    } else {
      // Radiant sunbeam pollen orb
      collectibles.push({
        x: width + 40,
        y: baseY,
        r: 15,
        kind: "sun",
        phase: Math.random() * Math.PI * 2,
        collected: false,
      });
    }
  }

  function spawnUpdraft() {
    const w = 68 + Math.random() * 34;
    updrafts.push({
      x: width + 60,
      w,
      strength: 470 + Math.random() * 140,
      phase: Math.random() * Math.PI * 2,
    });
  }

  function spawnBird() {
    const playableH = height - groundHeight;
    const y = 70 + Math.random() * (playableH * 0.58);
    birds.push({
      x: width + 60,
      y,
      baseY: y,
      speed: speed * (1.28 + Math.random() * 0.25),
      r: 14,
      wing: Math.random() * Math.PI * 2,
      bobAmp: 12 + Math.random() * 16,
      bobFreq: 2.2 + Math.random() * 1.4,
    });
  }

  function spawnBloomClearing() {
    bloomClearings.push({
      x: width + 90,
      bloomed: false,
      bloomAnim: 0,
      flowerColor: pick(["#ff9eb5", "#ffe066", "#ffb36b", "#b8e9ff", "#e8c4ff"]),
    });
  }

  function seedInitialTerrain() {
    const playableH = height - groundHeight;
    // Place visible rocks and platforms across the initial scene
    const initialRocks = [
      { x: width * 0.42, w: 54, h: 32 },
      { x: width * 0.78, w: 66, h: 38 },
    ];
    for (const r of initialRocks) {
      rocks.push({
        x: r.x,
        w: r.w,
        h: r.h,
        mossOffset: Math.random() * 6,
        variant: Math.random(),
      });
    }

    const initialPlatforms = [
      { x: width * 0.16, y: playableH * 0.62, w: 120, kind: "branch" },
      { x: width * 0.52, y: playableH * 0.46, w: 132, kind: "stone" },
      { x: width * 0.82, y: playableH * 0.66, w: 112, kind: "branch" },
    ];
    for (const p of initialPlatforms) {
      const platY = Math.max(96, Math.min(playableH - 58, p.y));
      platforms.push({
        x: p.x,
        y: platY,
        w: p.w,
        h: 18,
        kind: p.kind,
        leafPhase: Math.random() * Math.PI * 2,
      });
      // Place a collectible seed perched on each initial platform
      collectibles.push({
        x: p.x + p.w * 0.5,
        y: platY - 22,
        r: 12,
        kind: "seed",
        phase: Math.random() * Math.PI * 2,
        collected: false,
      });
    }

    // Place initial collectible seeds above a rock and in the meadow sky
    collectibles.push(
      {
        x: width * 0.42 + 27,
        y: height - groundHeight - 62,
        r: 12,
        kind: "seed",
        phase: 0.8,
        collected: false,
      },
      {
        x: width * 0.68,
        y: playableH * 0.28,
        r: 12,
        kind: "seed",
        phase: 2.1,
        collected: false,
      }
    );

    // Place an initial fertile location, hill, and gap in the meadow
    fertileSpots.push({
      x: width * 0.64,
      w: 84,
      planted: 0,
      flowers: [],
      pulsePhase: 0,
    });

    hills.push({
      x: width * 0.28,
      w: 150,
      h: 44,
    });

    gaps.push({
      x: width * 0.88,
      w: 82,
    });
  }

  function isSpanClear(x, w) {
    for (const g of gaps) {
      if (x < g.x + g.w + 30 && x + w + 30 > g.x) return false;
    }
    for (const h of hills) {
      if (x < h.x + h.w + 20 && x + w + 20 > h.x) return false;
    }
    for (const fs of fertileSpots) {
      if (x < fs.x + fs.w * 0.5 + 24 && x + w + 24 > fs.x - fs.w * 0.5) return false;
    }
    return true;
  }

  function spawnHill() {
    const w = (stage >= 2 ? 150 : 130) + Math.random() * 80;
    const h = (stage >= 2 ? 46 : 34) + Math.random() * 28;
    const x = width + 40;
    if (!isSpanClear(x, w)) return;
    hills.push({
      x,
      w,
      h,
      baseH: h,
      shiftAmp: stage >= 2 ? 14 : 0,
      shiftPhase: Math.random() * Math.PI * 2,
    });
  }

  function spawnGap() {
    const w = (stage >= 2 ? 88 : 72) + Math.random() * 44;
    const x = width + 40;
    if (!isSpanClear(x, w)) return;
    for (const r of rocks) {
      if (x < r.x + r.w + 24 && x + w + 24 > r.x) return;
    }
    gaps.push({ x, w });
  }

  function spawnFertileSpot() {
    fertileSpots.push({
      x: width + 90,
      w: 84,
      planted: 0,
      flowers: [],
      pulsePhase: Math.random() * Math.PI * 2,
    });
  }

  function spawnRock() {
    const w = 44 + Math.random() * 34;
    const h = 26 + Math.random() * 20;
    const rx = width + w + 24;
    for (const g of gaps) {
      if (rx < g.x + g.w + 20 && rx + w + 20 > g.x) return;
    }
    rocks.push({
      x: rx,
      w,
      h,
      mossOffset: Math.random() * 8,
      variant: Math.random(),
    });
    if (Math.random() < 0.65) {
      collectibles.push({
        x: rx + w * 0.5,
        y: height - groundHeight - h - 28,
        r: 12,
        kind: "seed",
        phase: Math.random() * Math.PI * 2,
        collected: false,
      });
    }
  }

  function spawnPlatform() {
    const playableH = height - groundHeight;
    const w = 96 + Math.random() * 56;
    const y = 98 + Math.random() * Math.max(60, playableH - 165);
    const px = width + 40;
    const isMoving = stage >= 2 && Math.random() < 0.75;
    platforms.push({
      x: px,
      y,
      baseY: y,
      w,
      h: 18,
      kind: Math.random() < 0.58 ? "branch" : "stone",
      leafPhase: Math.random() * Math.PI * 2,
      moveAmp: isMoving ? 26 + Math.random() * 22 : 0,
      moveFreq: 1.5 + Math.random() * 0.9,
      movePhase: Math.random() * Math.PI * 2,
      dy: 0,
    });
    if (Math.random() < 0.75) {
      collectibles.push({
        x: px + w * 0.5,
        y: y - 22,
        r: 12,
        kind: "seed",
        phase: Math.random() * Math.PI * 2,
        collected: false,
      });
    }
  }

  // =========================================================================
  // Update Loop
  // =========================================================================
  function update(dt) {
    worldTime += dt;

    // Gentle living meadow on Start screen
    if (state === STATES.START) {
      scrollX += 42 * dt;
      updateAmbient(dt, 42);
      seed.x = width * 0.28 + Math.sin(worldTime * 0.8) * 26;
      seed.y = height * 0.42 + Math.sin(worldTime * 1.7) * 20;
      seed.angle = Math.sin(worldTime * 1.5) * 0.16;
      seed.wingPhase += dt * 4.5;
      updateTrail(dt, 42);
      return;
    }

    if (state !== STATES.PLAYING) {
      return;
    }

    // Countdown timer
    timeRemaining = Math.max(0, timeRemaining - dt);
    if (timeRemaining <= 0 && plantedCount < PLANT_GOAL) {
      updateHUD();
      endGame(`Time ran out before planting ${PLANT_GOAL} seeds.`);
      return;
    }

    // Training progression (Level 1 / Meadow 1)
    if (stage === 1) {
      if (tutorialStep === 0 && (keys.left || keys.right || keys.up || keys.down)) {
        tutorialStep = 1;
      }
      if (tutorialStep === 1 && seedCount > 0) {
        tutorialStep = 2;
      }
      if (tutorialStep === 2 && plantedCount > 0) {
        tutorialStep = 3;
        tutorialDoneTimer = 4.0;
      }
      if (tutorialStep === 3 && tutorialDoneTimer > 0) {
        tutorialDoneTimer = Math.max(0, tutorialDoneTimer - dt);
      }
    }

    // Difficulty progression (gentle pace in Level 1 training)
    const targetSpeed =
      stage === 1 ? 145 : 175 + Math.min(130, (stage - 1) * 20 + distance * 0.045);
    speed = lerp(speed, targetSpeed, dt * 1.2);
    scrollX += speed * dt;
    distance += (speed * dt) / 14;
    score += dt * 4.5;
    biomeProgress = distance / STAGE_LENGTH;

    if (comboTimer > 0) {
      comboTimer -= dt;
      if (comboTimer <= 0) combo = 0;
    }
    if (screenShake > 0) {
      screenShake = Math.max(0, screenShake - dt * 28);
    }

    // Check stage clearing milestone
    if (distance >= nextClearingDist - 12) {
      nextClearingDist += STAGE_LENGTH;
      spawnBloomClearing();
    }

    // Update dynamic wind system (stronger gusts & faster direction shifts in Level 2+)
    wind.timer -= dt;
    if (wind.timer <= 0) {
      const next = pick(WIND_PRESETS);
      const windMult = stage >= 2 ? 1.65 : 1.0;
      wind.targetVx = next.vx * windMult;
      wind.targetVy = next.vy * windMult;
      wind.label = next.label;
      wind.timer = stage >= 2 ? 2.2 + Math.random() * 1.6 : 5.0 + Math.random() * 3.0;
    }
    const gustPulse = stage >= 2 ? 1 + Math.sin(worldTime * 3.4) * 0.18 : 1;
    wind.vx = lerp(wind.vx, wind.targetVx * gustPulse, dt * (stage >= 2 ? 2.2 : 1.4));
    wind.vy = lerp(wind.vy, wind.targetVy * gustPulse, dt * (stage >= 2 ? 2.2 : 1.4));
    wind.angle = Math.atan2(wind.vy, wind.vx);
    wind.strength = Math.hypot(wind.vx, wind.vy);

    // Update dynamic weather system with smooth transitions
    weather.timer -= dt;
    if (weather.timer <= 0) {
      const choices = WEATHER_TYPES.filter((w) => w !== weather.target);
      weather.target = pick(choices);
      weather.timer = 11 + Math.random() * 6;
    }
    weather.sunIntensity = lerp(weather.sunIntensity, weather.target === "sunlight" ? 1 : 0, dt * 0.8);
    weather.cloudIntensity = lerp(weather.cloudIntensity, weather.target === "cloudy" ? 1 : 0, dt * 0.8);
    weather.rainIntensity = lerp(weather.rainIntensity, weather.target === "rain" ? 1 : 0, dt * 0.8);

    // Update raindrops aligned with wind direction
    if (weather.rainIntensity > 0.02) {
      const groundTopY = height - groundHeight;
      for (const rd of raindrops) {
        rd.x += wind.vx * 1.4 * dt;
        rd.y += (rd.speed + wind.vy * 0.5) * dt;
        if (rd.y > groundTopY) {
          rd.y = -20 - Math.random() * 40;
          rd.x = Math.random() * (width + 160) - 80;
        }
        if (rd.x > width + 80) rd.x = -60;
        if (rd.x < -80) rd.x = width + 60;
      }
    }

    // Update ambient layers
    updateAmbient(dt, speed);

    // Seed 4-directional movement (Arrow keys & WASD) + Wind push (responsive counter-steering)
    let moveX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    let moveY = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const moveAccel = stage >= 2 ? 1350 : 1150;
    const maxSpeed = stage >= 2 ? 285 : 270;
    const carryWindMult = 1 + Math.min(0.45, carriedSeeds.length * 0.08);

    if (moveX !== 0) {
      seed.vx += moveX * moveAccel * dt;
    } else {
      seed.vx *= Math.pow(0.02, dt);
    }
    seed.vx += wind.vx * 1.35 * carryWindMult * dt;
    seed.vx = Math.max(-maxSpeed, Math.min(maxSpeed, seed.vx));

    if (moveY !== 0) {
      seed.vy += moveY * moveAccel * dt;
    } else {
      // Gentle buoyant float when no vertical key is held
      seed.vy += 95 * dt;
      seed.vy *= Math.pow(0.18, dt);
    }
    seed.vy += wind.vy * 1.35 * carryWindMult * dt;
    seed.vy = Math.max(-maxSpeed, Math.min(maxSpeed, seed.vy));

    // Push carried seeds in the wind direction
    for (const cs of carriedSeeds) {
      cs.windOffsetX = lerp(cs.windOffsetX || 0, wind.vx * 0.24, dt * 5);
      cs.windOffsetY = lerp(cs.windOffsetY || 0, wind.vy * 0.18, dt * 5);
    }

    // Breeze energy slowly recharges in the air
    seed.breezeEnergy = Math.min(100, seed.breezeEnergy + 22 * dt);
    if (seed.flutterCooldown > 0) seed.flutterCooldown -= dt;
    if (seed.invulnTimer > 0) seed.invulnTimer -= dt;
    if (seed.squash > 0) seed.squash = Math.max(0, seed.squash - dt * 1.8);

    // Apply updrafts
    let inUpdraft = false;
    for (let i = updrafts.length - 1; i >= 0; i--) {
      const u = updrafts[i];
      u.x -= speed * dt;
      if (seed.x > u.x && seed.x < u.x + u.w && seed.y < height - groundHeight) {
        seed.vy -= u.strength * 0.55 * dt;
        seed.breezeEnergy = Math.min(100, seed.breezeEnergy + 42 * dt);
        inUpdraft = true;
      }
      if (u.x + u.w < -40) updrafts.splice(i, 1);
    }
    if (inUpdraft && Math.random() < 0.35) {
      particles.push({
        x: seed.x + (Math.random() - 0.5) * 20,
        y: seed.y + 12,
        vx: -25 + (Math.random() - 0.5) * 20,
        vy: -90 - Math.random() * 50,
        size: 2.2 + Math.random() * 2,
        life: 0.38,
        maxLife: 0.38,
        color: "rgba(235, 255, 248, 0.85)",
        kind: "puff",
      });
    }

    // Move seed and resolve all physical collision boundaries
    const prevY = seed.y;
    seed.x += seed.vx * dt;
    seed.y += seed.vy * dt;
    resolveWorldCollisions(prevY);

    // Organic tilt & wing phase
    const targetAngle = Math.max(-0.45, Math.min(0.45, seed.vy * 0.0014 + seed.vx * 0.0009));
    seed.angle = lerp(seed.angle, targetAngle, dt * 10);
    seed.wingPhase += dt * (5.5 + Math.abs(seed.vy) * 0.015);
    updateTrail(dt, speed);

    // Spawn timers (harder density in Level 2+)
    rockTimer -= dt;
    if (rockTimer <= 0) {
      spawnRock();
      rockTimer = stage >= 2 ? 1.7 + Math.random() * 1.4 : 2.6 + Math.random() * 2.2;
    }

    hillTimer -= dt;
    if (hillTimer <= 0) {
      spawnHill();
      hillTimer = stage >= 2 ? 2.8 + Math.random() * 1.8 : 4.2 + Math.random() * 2.6;
    }

    gapTimer -= dt;
    if (gapTimer <= 0) {
      spawnGap();
      gapTimer = stage >= 2 ? 3.2 + Math.random() * 2.0 : 5.0 + Math.random() * 3.0;
    }

    platformTimer -= dt;
    if (platformTimer <= 0) {
      spawnPlatform();
      platformTimer = 1.9 + Math.random() * 1.4;
    }

    obstacleTimer -= dt;
    if (obstacleTimer <= 0) {
      spawnObstacle();
      const baseGap = Math.max(1.05, 2.35 - (stage - 1) * 0.3);
      obstacleTimer = baseGap + Math.random() * 0.55;
    }

    collectibleTimer -= dt;
    if (collectibleTimer <= 0) {
      spawnCollectibleCluster();
      collectibleTimer = 1.65 + Math.random() * 1.1;
    }

    updraftTimer -= dt;
    if (updraftTimer <= 0) {
      spawnUpdraft();
      updraftTimer = 5.4 + Math.random() * 3.2;
    }

    birdTimer -= dt;
    if (birdTimer <= 0) {
      spawnBird();
      const minB = Math.max(3.4, 7.2 - (stage - 1) * 0.6);
      birdTimer = minB + Math.random() * 3.2;
    }

    fertileTimer -= dt;
    if (fertileTimer <= 0) {
      spawnFertileSpot();
      fertileTimer = stage >= 2 ? 3.4 + Math.random() * 2.0 : 5.5 + Math.random() * 3.0;
    }

    // Update fertile soil locations & transport/planting delivery
    const groundTopY = height - groundHeight;
    for (let i = fertileSpots.length - 1; i >= 0; i--) {
      const fs = fertileSpots[i];
      fs.x -= speed * dt;
      fs.pulsePhase += dt * 3.2;

      for (const fl of fs.flowers) {
        fl.growth = Math.min(1, fl.growth + dt * 0.45);
        if (fl.growth >= 1 && !fl.rewarded) {
          fl.rewarded = true;
          score += 25;
          spawnBurst(fs.x + fl.offsetX, groundTopY - fl.height, fl.color, 8, 0.85);
          addFloatingText(fs.x + fl.offsetX, groundTopY - fl.height - 14, "+25 Bloom!", "#2e6b22");
          updateHUD();
        }
      }

      if (
        carriedSeeds.length > 0 &&
        Math.abs(seed.x - fs.x) < fs.w * 0.62 &&
        seed.y >= groundTopY - 82
      ) {
        const count = carriedSeeds.length;
        carriedSeeds.length = 0;
        plantedCount += count;
        fs.planted += count;

        const bonus = count * 50;
        score += bonus;
        seed.breezeEnergy = 100;
        audio.bloom();
        unlockAchievement("planter");

        const petalColors = ["#ff9eb5", "#ffe066", "#ffb36b", "#b8e9ff", "#e8c4ff"];
        const spawnCount = Math.min(6, count);
        for (let k = 0; k < spawnCount; k++) {
          fs.flowers.push({
            offsetX: (Math.random() - 0.5) * (fs.w * 0.65),
            height: 28 + Math.random() * 24,
            color: pick(petalColors),
            growth: 0.05,
            rewarded: false,
          });
        }

        spawnBurst(fs.x, groundTopY - 10, "#ffe47a", 16, 1.2);
        spawnBurst(fs.x, groundTopY - 10, "#8ce66b", 12, 1.0);
        addFloatingText(
          fs.x,
          groundTopY - 46,
          `Planted ${count} Seed${count > 1 ? "s" : ""}! +${bonus}`,
          "#2d6622"
        );
        updateHUD();
        if (stage === 1 && plantedCount >= PLANT_GOAL) {
          completeLevel1();
          return;
        }
      }

      if (fs.x + fs.w < -60) fertileSpots.splice(i, 1);
    }

    // Update hills & gaps (shifting terrain in Level 2+)
    for (let i = hills.length - 1; i >= 0; i--) {
      const h = hills[i];
      h.x -= speed * dt;
      if (h.shiftAmp) {
        h.h = Math.max(20, h.baseH + Math.sin(worldTime * 1.4 + h.shiftPhase) * h.shiftAmp);
      }
      if (h.x + h.w < -60) hills.splice(i, 1);
    }

    for (let i = gaps.length - 1; i >= 0; i--) {
      const g = gaps[i];
      g.x -= speed * dt;
      if (stage >= 2) {
        g.w = Math.max(64, g.w + Math.sin(worldTime * 1.2 + i) * 6 * dt);
      }
      if (g.x + g.w < -60) gaps.splice(i, 1);
    }

    // Update rocks (solid terrain)
    for (let i = rocks.length - 1; i >= 0; i--) {
      const r = rocks[i];
      r.x -= speed * dt;
      if (r.x + r.w < -60) rocks.splice(i, 1);
    }

    // Update platforms (moving platforms in Level 2+)
    for (let i = platforms.length - 1; i >= 0; i--) {
      const p = platforms[i];
      p.x -= speed * dt;
      if (p.moveAmp) {
        const prevPlatY = p.y;
        p.y = p.baseY + Math.sin(worldTime * p.moveFreq + p.movePhase) * p.moveAmp;
        p.dy = p.y - prevPlatY;
      } else {
        p.dy = 0;
      }
      if (p.x + p.w < -60) platforms.splice(i, 1);
    }

    // Update obstacles + solid collision (prevent passing through)
    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.x -= speed * dt;
      if (resolveCircleRect(o.x + 4, o.y + 3, o.w - 8, o.h - 6)) {
        damageSeed("Your seed got tangled in a thorny bramble.");
      }
      if (o.x + o.w < -50) obstacles.splice(i, 1);
    }

    // Update collectibles
    for (let i = collectibles.length - 1; i >= 0; i--) {
      const c = collectibles[i];
      c.x -= speed * dt;
      c.phase += dt * 3.5;
      const drawY = c.y + Math.sin(c.phase) * 5;
      const dist = Math.hypot(seed.x - c.x, seed.y - drawY);
      if (!c.collected && dist < seed.radius + c.r + 5) {
        c.collected = true;
        combo += 1;
        comboTimer = 3.2;
        if (c.kind === "seed") {
          seedCount += 1;
          if (seedCount >= 10) {
            unlockAchievement("collector");
          }
          carriedSeeds.push({
            phase: Math.random() * Math.PI * 2,
            windOffsetX: wind.vx * 0.24,
            windOffsetY: wind.vy * 0.18,
          });
          const pts = 15 + Math.min(20, combo * 2);
          score += pts;
          seed.breezeEnergy = Math.min(100, seed.breezeEnergy + 18);
          audio.dew();
          spawnBurst(c.x, drawY, "#9ae068", 11, 0.95);
          spawnBurst(c.x, drawY, "#ffe082", 6, 0.8);
          addFloatingText(c.x, drawY - 14, `+1 Seed`, "#3b7328");
          updateHUD();
        } else if (c.kind === "sun") {
          const pts = 25 + Math.min(25, combo * 2);
          score += pts;
          seed.breezeEnergy = Math.min(100, seed.breezeEnergy + 35);
          audio.sunbeam();
          spawnBurst(c.x, drawY, "#ffe066", 14, 1.0);
          addFloatingText(c.x, drawY - 14, `+${pts}`, "#9a6c11");
        } else {
          const pts = 10 + Math.min(15, combo);
          score += pts;
          seed.breezeEnergy = Math.min(100, seed.breezeEnergy + 14);
          audio.dew();
          spawnBurst(c.x, drawY, "#8ce0f5", 9, 0.85);
          addFloatingText(c.x, drawY - 12, `+${pts}`, "#226c82");
        }
        collectibles.splice(i, 1);
        continue;
      }
      if (c.x < -50) collectibles.splice(i, 1);
    }

    // Update darting birds / dragonflies
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i];
      b.x -= b.speed * dt;
      b.wing += dt * 11;
      b.y = b.baseY + Math.sin(worldTime * b.bobFreq + b.wing * 0.1) * b.bobAmp;
      if (Math.hypot(seed.x - b.x, seed.y - b.y) < seed.radius + b.r - 3) {
        damageSeed("A hurried meadow sparrow bumped your seed off course.");
      }
      if (b.x < -70) birds.splice(i, 1);
    }

    // Update bloom clearings
    for (let i = bloomClearings.length - 1; i >= 0; i--) {
      const bc = bloomClearings[i];
      bc.x -= speed * dt;
      if (!bc.bloomed && bc.x < seed.x + 20) {
        bc.bloomed = true;
        stage += 1;
        score += 100;
        if (lives < maxLives) {
          lives += 1;
          renderPetalsHUD();
          addFloatingText(seed.x, seed.y - 44, "+1 Petal", "#3e7d2e");
        }
        audio.bloom();
        spawnBurst(bc.x, height - groundHeight - 16, bc.flowerColor, 20, 1.35);
        spawnBurst(bc.x, height - groundHeight - 16, "#ffe880", 12, 1.0);
        addFloatingText(seed.x, seed.y - 22, `Meadow ${stage}! +100`, "#2e5e25");
      }
      if (bc.bloomed) {
        bc.bloomAnim = Math.min(1, bc.bloomAnim + dt * 2.2);
      }
      if (bc.x < -120) bloomClearings.splice(i, 1);
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "spark") {
        p.vy += 120 * dt;
      } else {
        p.x -= speed * 0.25 * dt;
      }
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y -= 36 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    if (score > bestScore) {
      bestScore = Math.floor(score);
      saveBestScore(bestScore);
    }

    updateHUD();
  }

  function updateAmbient(dt, worldSpeed) {
    for (const c of clouds) {
      c.x -= (c.speed + worldSpeed * 0.08) * dt;
      if (c.x < -220) {
        c.x = width + 180 + Math.random() * 120;
        c.y = 36 + Math.random() * (height * 0.3);
      }
    }

    for (const t of treesFar) {
      t.x -= worldSpeed * 0.24 * dt;
      if (t.x < -60) {
        t.x = width + 60 + Math.random() * 80;
      }
    }

    for (const t of treesMid) {
      t.x -= worldSpeed * 0.62 * dt;
      if (t.x < -110) {
        t.x = width + 100 + Math.random() * 140;
      }
    }

    for (const sp of soilPebbles) {
      sp.x -= worldSpeed * dt;
      if (sp.x < -20) {
        sp.x = width + 20 + Math.random() * 80;
      }
    }

    for (const f of flowers) {
      f.x -= worldSpeed * dt;
      if (f.x < -40) {
        f.x = width + 30 + Math.random() * 140;
      }
    }

    for (const g of grassBlades) {
      g.x -= worldSpeed * dt;
      if (g.x < -20) {
        g.x = width + 20 + Math.random() * 40;
      }
    }

    for (const m of motes) {
      m.phase += dt * 1.4;
      m.x += (m.vx - worldSpeed * 0.14 + wind.vx * 0.55) * dt;
      m.y += (m.vy + Math.sin(m.phase) * 8 + wind.vy * 0.55) * dt;
      if (m.x < -20) {
        m.x = width + 20;
        m.y = Math.random() * (height - groundHeight);
      } else if (m.x > width + 20) {
        m.x = -20;
        m.y = Math.random() * (height - groundHeight);
      }
      if (m.y < -10) m.y = height - groundHeight - 10;
      if (m.y > height - groundHeight) m.y = 10;
    }

    for (const wa of windArrows) {
      wa.x += wind.vx * 1.8 * wa.speedScale * dt;
      wa.y += wind.vy * 1.8 * wa.speedScale * dt;
      if (wa.x > width + 40) wa.x = -30;
      if (wa.x < -40) wa.x = width + 30;
      if (wa.y > height - groundHeight) wa.y = 24;
      if (wa.y < 16) wa.y = height - groundHeight - 12;
    }
  }

  function updateTrail(dt, worldSpeed) {
    seed.trail.push({ x: seed.x, y: seed.y, life: 0.48 });
    for (let i = seed.trail.length - 1; i >= 0; i--) {
      const pt = seed.trail[i];
      pt.x -= worldSpeed * 0.7 * dt;
      pt.life -= dt;
      if (pt.life <= 0) seed.trail.splice(i, 1);
    }
    if (seed.trail.length > 24) seed.trail.shift();
  }

  function circleRectHit(cx, cy, r, rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(cx, rx + rw));
    const closestY = Math.max(ry, Math.min(cy, ry + rh));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < r * r;
  }

  function resolveCircleRect(rx, ry, rw, rh) {
    const closestX = Math.max(rx, Math.min(seed.x, rx + rw));
    const closestY = Math.max(ry, Math.min(seed.y, ry + rh));
    const dx = seed.x - closestX;
    const dy = seed.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= seed.radius * seed.radius) return false;

    if (distSq > 0.0001) {
      const dist = Math.sqrt(distSq);
      const overlap = seed.radius - dist;
      const nx = dx / dist;
      const ny = dy / dist;
      seed.x += nx * overlap;
      seed.y += ny * overlap;

      const vn = seed.vx * nx + seed.vy * ny;
      if (vn < 0) {
        seed.vx -= vn * nx;
        seed.vy -= vn * ny;
      }
      if (ny < -0.5) seed.onGround = true;
    } else {
      // Fallback if center is inside rect: push upward out of top
      seed.y = ry - seed.radius;
      if (seed.vy > 0) seed.vy = 0;
      seed.onGround = true;
    }
    return true;
  }

  function resolveWorldCollisions(prevY) {
    seed.onGround = false;
    const groundTopY = height - groundHeight;

    // 1. Platform top-surface collision (semi-solid, supports moving platforms)
    if (seed.vy >= 0 && !keys.down) {
      for (const p of platforms) {
        const horizOverlap =
          seed.x + seed.radius * 0.6 > p.x + 4 &&
          seed.x - seed.radius * 0.6 < p.x + p.w - 4;
        const tolerance = 10 + Math.abs(p.dy || 0);
        if (horizOverlap && prevY + seed.radius <= p.y + tolerance && seed.y + seed.radius >= p.y) {
          seed.y = p.y - seed.radius;
          seed.vy = 0;
          seed.onGround = true;
          break;
        }
      }
    }

    // 2. Rock solid physical collision boundaries
    for (const r of rocks) {
      const rockTop = groundTopY - r.h;
      resolveCircleRect(r.x + 5, rockTop + 5, r.w - 10, r.h - 4);
    }

    // 3. Playable foreground hill collision boundaries (sloped solid dome)
    for (const h of hills) {
      if (seed.x + seed.radius > h.x && seed.x - seed.radius < h.x + h.w) {
        const clampedX = Math.max(h.x, Math.min(h.x + h.w, seed.x));
        const t = (clampedX - h.x) / h.w;
        const hillY = groundTopY - h.h * Math.sin(t * Math.PI);
        if (seed.y + seed.radius > hillY) {
          seed.y = hillY - seed.radius;
          if (seed.vy > 0) seed.vy = 0;
          seed.onGround = true;
        }
      }
    }

    // 4. Soil & grass floor boundary (with terrain gaps & cliff wall collisions)
    let inGap = null;
    for (const g of gaps) {
      if (seed.x > g.x + seed.radius * 0.4 && seed.x < g.x + g.w - seed.radius * 0.4) {
        inGap = g;
        break;
      }
    }

    if (inGap) {
      // Prevent passing through left/right earthen cliff walls inside the gap
      if (seed.y + seed.radius > groundTopY + 4) {
        const leftWall = inGap.x + seed.radius;
        const rightWall = inGap.x + inGap.w - seed.radius;
        if (seed.x < leftWall) {
          seed.x = leftWall;
          if (seed.vx < 0) seed.vx = 0;
        } else if (seed.x > rightWall) {
          seed.x = rightWall;
          if (seed.vx > 0) seed.vx = 0;
        }
      }
      // Falling deep into a gap causes damage and lifts the seed back up
      if (seed.y > height + seed.radius) {
        seed.y = groundTopY - 96;
        seed.vy = -180;
        damageSeed("Your seed drifted into a deep meadow chasm.");
      }
    } else {
      const floorY = groundTopY - seed.radius - 2;
      if (seed.y > floorY) {
        seed.y = floorY;
        if (seed.vy > 0) seed.vy = 0;
        seed.onGround = true;
      }
    }

    // 4. Screen perimeter boundaries
    const minX = seed.radius + 14;
    const maxX = Math.max(minX + 40, width - seed.radius - 14);
    if (seed.x < minX) {
      seed.x = minX;
      if (seed.vx < 0) seed.vx = 0;
    } else if (seed.x > maxX) {
      seed.x = maxX;
      if (seed.vx > 0) seed.vx = 0;
    }

    const minY = seed.radius + 20;
    if (seed.y < minY) {
      seed.y = minY;
      if (seed.vy < 0) seed.vy = 0;
    }
  }

  // =========================================================================
  // Rendering (Organized by Scene Layer)
  // =========================================================================
  function render() {
    const palette = getBlendedPalette(biomeProgress);

    ctx.save();
    if (screenShake > 0) {
      const sx = (Math.random() - 0.5) * screenShake;
      const sy = (Math.random() - 0.5) * screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Atmosphere
    drawSkyAndSun(palette);
    drawClouds(palette);
    drawMotes(palette);
    drawWindArrows();

    // 2. Background & Midground Nature
    drawParallaxHills(palette);
    drawMidgroundTrees();

    // 3. Playable Terrain & Structures
    drawBloomClearings();
    drawFertileSpots();
    drawHills(palette);
    drawPlatforms();
    drawRocks();
    drawSoilAndGrass(palette);

    // 4. Interactive Elements
    drawUpdrafts();
    drawObstacles();
    drawCollectibles();
    drawBirds();

    // 5. Player Character & Carried Seeds
    drawSeedTrail();
    drawCarriedSeeds();
    drawSeed();

    // 6. Foreground FX, Weather & Training Guide
    drawParticles();
    drawWeatherOverlay();
    drawFloatingTexts();
    drawTrainingGuide();

    ctx.restore();
  }

  function drawSkyAndSun(p) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, height - groundHeight);
    skyGrad.addColorStop(0, p.skyTop);
    skyGrad.addColorStop(0.58, p.skyMid);
    skyGrad.addColorStop(1, p.skyLow);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, height);

    // Warm sun & soft god rays
    const sunX = width * 0.78;
    const sunY = height * 0.22;

    ctx.save();
    const glow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, Math.max(width, height) * 0.36);
    glow.addColorStop(0, p.sunGlow);
    glow.addColorStop(1, "rgba(255, 245, 200, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Subtle diagonal sunbeams
    ctx.translate(sunX, sunY);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      const angle = 2.05 + i * 0.24 + Math.sin(worldTime * 0.25 + i) * 0.04;
      ctx.rotate(angle);
      const beamGrad = ctx.createLinearGradient(0, 0, height * 0.9, 0);
      beamGrad.addColorStop(0, "rgba(255, 250, 218, 0.14)");
      beamGrad.addColorStop(1, "rgba(255, 250, 218, 0)");
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(height * 0.95, -56);
      ctx.lineTo(height * 0.95, 56);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Sun disc
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fillStyle = p.sunColor;
    ctx.fill();
  }

  function drawClouds(p) {
    ctx.fillStyle = p.cloudColor;
    for (const c of clouds) {
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale, c.scale);
      ctx.beginPath();
      ctx.ellipse(0, 0, 38, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(-26, 4, 24, 12, 0, 0, Math.PI * 2);
      ctx.ellipse(26, 4, 26, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(-8, -10, 22, 14, 0, 0, Math.PI * 2);
      ctx.ellipse(14, -8, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawHillLayer(color, baseY, amp1, freq1, amp2, freq2, parallax) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, height);
    const step = 18;
    const offset = scrollX * parallax;
    for (let x = 0; x <= width + step; x += step) {
      const wx = x + offset;
      const y = baseY + Math.sin(wx * freq1) * amp1 + Math.sin(wx * freq2 + 1.3) * amp2;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  }

  function drawParallaxHills(p) {
    const base = height - groundHeight;
    // Far rolling ridge
    drawHillLayer(p.hillFar, base - 92, 26, 0.0042, 14, 0.009, 0.12);

    // Mid ridge
    drawHillLayer(p.hillMid, base - 52, 22, 0.006, 11, 0.013, 0.24);

    // Distant silhouette trees on mid ridge
    ctx.fillStyle = p.hillMid;
    for (const t of treesFar) {
      const wy = base - 52 + Math.sin((t.x + scrollX * 0.24) * 0.006) * 22 + Math.sin((t.x + scrollX * 0.24) * 0.013 + 1.3) * 11;
      if (t.kind === "pine") {
        ctx.beginPath();
        ctx.moveTo(t.x, wy - t.h);
        ctx.lineTo(t.x - t.w * 0.52, wy + 4);
        ctx.lineTo(t.x + t.w * 0.52, wy + 4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(t.x, wy - t.h * 0.42, t.w * 0.48, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Near lush hill
    drawHillLayer(p.hillNear, base - 20, 14, 0.0082, 7, 0.019, 0.45);
  }

  function drawMotes(p) {
    ctx.fillStyle = p.moteColor;
    for (const m of motes) {
      ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(m.phase * 2));
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawWindArrows() {
    if (wind.strength < 5) return;
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 245, 0.72)";
    ctx.fillStyle = "rgba(255, 255, 245, 0.72)";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const wa of windArrows) {
      ctx.save();
      ctx.globalAlpha = wa.alpha;
      ctx.translate(wa.x, wa.y);
      ctx.rotate(wind.angle);

      // Arrow shaft
      ctx.beginPath();
      ctx.moveTo(-wa.len * 0.5, 0);
      ctx.lineTo(wa.len * 0.5, 0);
      ctx.stroke();

      // Arrowhead
      ctx.beginPath();
      ctx.moveTo(wa.len * 0.5, 0);
      ctx.lineTo(wa.len * 0.5 - 6, -4.2);
      ctx.lineTo(wa.len * 0.5 - 6, 4.2);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
    ctx.restore();
  }

  function drawMidgroundTrees() {
    const groundY = height - groundHeight;
    for (const t of treesMid) {
      const sway = Math.sin(worldTime * 1.4 + t.swayOffset) * 3;
      const baseX = t.x;
      const topY = groundY - t.trunkH;

      // Trunk & roots
      ctx.fillStyle = t.kind === "birch" ? "#d6cfc2" : "#6c4b32";
      ctx.beginPath();
      ctx.moveTo(baseX - t.trunkW * 0.72, groundY + 4);
      ctx.quadraticCurveTo(baseX - t.trunkW * 0.45, groundY - t.trunkH * 0.5, baseX - t.trunkW * 0.35 + sway * 0.4, topY);
      ctx.lineTo(baseX + t.trunkW * 0.35 + sway * 0.4, topY);
      ctx.quadraticCurveTo(baseX + t.trunkW * 0.45, groundY - t.trunkH * 0.5, baseX + t.trunkW * 0.72, groundY + 4);
      ctx.closePath();
      ctx.fill();

      if (t.kind === "birch") {
        ctx.fillStyle = "rgba(70, 62, 54, 0.35)";
        ctx.fillRect(baseX - 3, groundY - t.trunkH * 0.72, 6, 2.5);
        ctx.fillRect(baseX - 4, groundY - t.trunkH * 0.42, 7, 2.5);
      }

      // Canopy
      if (t.kind === "pine") {
        for (let layer = 0; layer < 3; layer++) {
          const ly = topY + layer * 22;
          const lw = t.canopyR * (0.85 + layer * 0.25);
          ctx.fillStyle = layer === 0 ? "#4f8d46" : layer === 1 ? "#427c3b" : "#366931";
          ctx.beginPath();
          ctx.moveTo(baseX + sway, ly - 34);
          ctx.lineTo(baseX - lw + sway * 0.5, ly + 10);
          ctx.lineTo(baseX + lw + sway * 0.5, ly + 10);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        const cx = baseX + sway * 0.7;
        const cy = topY - 4;
        ctx.fillStyle = t.kind === "birch" ? "#68a84a" : "#4b8a40";
        ctx.beginPath();
        ctx.arc(cx - t.canopyR * 0.45, cy + 6, t.canopyR * 0.65, 0, Math.PI * 2);
        ctx.arc(cx + t.canopyR * 0.45, cy + 6, t.canopyR * 0.62, 0, Math.PI * 2);
        ctx.arc(cx, cy - t.canopyR * 0.25, t.canopyR * 0.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(154, 214, 102, 0.32)";
        ctx.beginPath();
        ctx.arc(cx - t.canopyR * 0.18, cy - t.canopyR * 0.35, t.canopyR * 0.46, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawRocks() {
    const groundY = height - groundHeight;
    for (const r of rocks) {
      const topY = groundY - r.h;
      const cx = r.x + r.w * 0.5;

      // Ground contact shadow
      ctx.fillStyle = "rgba(28, 46, 24, 0.26)";
      ctx.beginPath();
      ctx.ellipse(cx, groundY + 2, r.w * 0.52, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main boulder body
      const rockGrad = ctx.createLinearGradient(r.x, topY, r.x + r.w, groundY);
      rockGrad.addColorStop(0, "#979c94");
      rockGrad.addColorStop(0.55, "#747a73");
      rockGrad.addColorStop(1, "#525751");
      ctx.fillStyle = rockGrad;
      ctx.strokeStyle = "#454a44";
      ctx.lineWidth = 1.6;

      ctx.beginPath();
      ctx.moveTo(r.x + 4, groundY + 2);
      ctx.quadraticCurveTo(r.x, topY + r.h * 0.35, r.x + r.w * 0.28, topY + 2);
      ctx.quadraticCurveTo(cx + r.w * 0.1, topY - 4, r.x + r.w * 0.78, topY + 6);
      ctx.quadraticCurveTo(r.x + r.w, topY + r.h * 0.45, r.x + r.w - 3, groundY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sunlit highlight & moss cap
      ctx.fillStyle = "rgba(224, 230, 218, 0.28)";
      ctx.beginPath();
      ctx.ellipse(r.x + r.w * 0.36, topY + r.h * 0.28, r.w * 0.2, r.h * 0.14, -0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#629e44";
      ctx.beginPath();
      ctx.ellipse(r.x + r.w * 0.38 + r.mossOffset * 0.3, topY + 4, r.w * 0.26, 5.5, -0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlatforms() {
    for (const p of platforms) {
      const sway = Math.sin(worldTime * 2.2 + p.leafPhase) * 2.5;
      if (p.kind === "branch") {
        // Wooden branch platform
        const barkGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        barkGrad.addColorStop(0, "#8a623f");
        barkGrad.addColorStop(1, "#593c23");
        ctx.fillStyle = barkGrad;
        ctx.strokeStyle = "#422b18";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, 9);
        ctx.fill();
        ctx.stroke();

        // Lush moss strip on top
        ctx.fillStyle = "#6db34c";
        ctx.beginPath();
        ctx.roundRect(p.x + 6, p.y - 2, p.w - 12, 6, 4);
        ctx.fill();

        // Sprouting leaves on ends
        ctx.fillStyle = "#76bf52";
        ctx.beginPath();
        ctx.ellipse(p.x + p.w - 6, p.y + 4, 10, 4.5, 0.35 + sway * 0.03, 0, Math.PI * 2);
        ctx.ellipse(p.x + 8, p.y + 10, 8, 4, -0.4 - sway * 0.03, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Mossy stone ledge platform
        const stoneGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        stoneGrad.addColorStop(0, "#8f978e");
        stoneGrad.addColorStop(1, "#5d645c");
        ctx.fillStyle = stoneGrad;
        ctx.strokeStyle = "#464c45";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(p.x, p.y, p.w, p.h, [6, 6, 10, 10]);
        ctx.fill();
        ctx.stroke();

        // Soft moss cushion on top
        ctx.fillStyle = "#64a648";
        ctx.beginPath();
        ctx.roundRect(p.x + 4, p.y - 2, p.w - 8, 6.5, 4);
        ctx.fill();
      }
    }
  }

  function isXInGap(x) {
    for (const g of gaps) {
      if (x > g.x && x < g.x + g.w) return true;
    }
    return false;
  }

  function drawHills(p) {
    const groundY = height - groundHeight;
    for (const h of hills) {
      // Soil body of hill
      ctx.fillStyle = "#6c482b";
      ctx.beginPath();
      ctx.moveTo(h.x, groundY + 4);
      const steps = 18;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const hx = h.x + t * h.w;
        const hy = groundY - h.h * Math.sin(t * Math.PI);
        ctx.lineTo(hx, hy + 10);
      }
      ctx.lineTo(h.x + h.w, groundY + 4);
      ctx.closePath();
      ctx.fill();

      // Lush grass cap along hill crest
      ctx.fillStyle = p.groundTop;
      ctx.strokeStyle = p.groundBot;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(h.x, groundY + 2);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const hx = h.x + t * h.w;
        const hy = groundY - h.h * Math.sin(t * Math.PI);
        ctx.lineTo(hx, hy);
      }
      for (let i = steps; i >= 0; i--) {
        const t = i / steps;
        const hx = h.x + t * h.w;
        const hy = groundY - h.h * Math.sin(t * Math.PI);
        ctx.lineTo(hx, hy + 12);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawSoilAndGrass(p) {
    const topY = height - groundHeight;
    const turfH = Math.min(18, Math.round(groundHeight * 0.26));

    // Build solid ground segments excluding terrain gaps
    const sortedGaps = [...gaps].sort((a, b) => a.x - b.x);
    const segments = [];
    let cursor = 0;
    for (const g of sortedGaps) {
      const gx1 = Math.max(0, g.x);
      const gx2 = Math.min(width, g.x + g.w);
      if (gx1 > cursor) segments.push({ x1: cursor, x2: gx1 });
      cursor = Math.max(cursor, gx2);
    }
    if (cursor < width) segments.push({ x1: cursor, x2: width });

    // Deep chasm shadow inside gaps
    for (const g of sortedGaps) {
      const chasmGrad = ctx.createLinearGradient(0, topY, 0, height);
      chasmGrad.addColorStop(0, "rgba(24, 34, 24, 0.22)");
      chasmGrad.addColorStop(1, "rgba(18, 22, 18, 0.72)");
      ctx.fillStyle = chasmGrad;
      ctx.fillRect(g.x, topY, g.w, groundHeight);
    }

    // Draw each solid ground segment
    for (const seg of segments) {
      const segW = seg.x2 - seg.x1;
      if (segW <= 0) continue;

      // Deep layered soil earth
      const soilGrad = ctx.createLinearGradient(0, topY + turfH - 4, 0, height);
      soilGrad.addColorStop(0, "#755033");
      soilGrad.addColorStop(0.45, "#593b24");
      soilGrad.addColorStop(1, "#3d2717");
      ctx.fillStyle = soilGrad;
      ctx.fillRect(seg.x1, topY + turfH - 4, segW, groundHeight - turfH + 4);

      // Lush grass turf cap
      const turfGrad = ctx.createLinearGradient(0, topY, 0, topY + turfH);
      turfGrad.addColorStop(0, p.groundTop);
      turfGrad.addColorStop(1, p.groundBot);
      ctx.fillStyle = turfGrad;
      ctx.fillRect(seg.x1, topY, segW, turfH);

      // Sunlit top grass rim
      ctx.fillStyle = "rgba(190, 236, 128, 0.4)";
      ctx.fillRect(seg.x1, topY, segW, 3);
    }

    // Draw earthen cliff walls on gap edges
    ctx.fillStyle = "#3f2818";
    for (const g of sortedGaps) {
      ctx.fillRect(g.x - 4, topY + 4, 4, groundHeight - 4);
      ctx.fillRect(g.x + g.w, topY + 4, 4, groundHeight - 4);
    }

    // Embedded soil pebbles (skip inside gaps)
    for (const sp of soilPebbles) {
      if (isXInGap(sp.x)) continue;
      ctx.save();
      ctx.translate(sp.x, topY + sp.yOffset);
      ctx.rotate(sp.rot);
      ctx.fillStyle = sp.shade;
      ctx.beginPath();
      ctx.ellipse(0, 0, sp.rx, sp.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Swaying grass blades along the ridge (skip inside gaps)
    ctx.lineCap = "round";
    for (const g of grassBlades) {
      if (isXInGap(g.x)) continue;
      const sway = Math.sin(worldTime * 2.6 + g.phase) * 4;
      ctx.strokeStyle = g.shade > 0.12 ? "#89c95d" : "#5e9e42";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(g.x, topY + 2);
      ctx.quadraticCurveTo(g.x + g.lean * 0.5 + sway * 0.5, topY - g.h * 0.55, g.x + g.lean + sway, topY - g.h);
      ctx.stroke();
    }

    // Little meadow wildflowers (skip inside gaps)
    for (const f of flowers) {
      if (isXInGap(f.x)) continue;
      const fy = topY + Math.min(turfH - 2, f.offsetY * 0.35);
      const sway = Math.sin(worldTime * 2 + f.swayOffset) * 2.2;
      ctx.strokeStyle = "rgba(42, 82, 34, 0.65)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(f.x, fy + 7);
      ctx.lineTo(f.x + sway, fy);
      ctx.stroke();

      ctx.fillStyle = f.color;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + worldTime * 0.2;
        ctx.beginPath();
        ctx.arc(f.x + sway + Math.cos(a) * f.size * 0.62, fy + Math.sin(a) * f.size * 0.62, f.size * 0.52, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#f2c14e";
      ctx.beginPath();
      ctx.arc(f.x + sway, fy, f.size * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawUpdrafts() {
    for (const u of updrafts) {
      const topY = 0;
      const botY = height - groundHeight;
      const grad = ctx.createLinearGradient(u.x, botY, u.x, topY);
      grad.addColorStop(0, "rgba(220, 255, 245, 0.3)");
      grad.addColorStop(0.65, "rgba(220, 255, 245, 0.12)");
      grad.addColorStop(1, "rgba(220, 255, 245, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(u.x, topY, u.w, botY - topY);

      // Rising wind ribbons
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let r = 0; r < 3; r++) {
        const rx = u.x + ((r + 0.5) / 3) * u.w;
        const cycle = (worldTime * 1.45 + r * 0.35 + u.phase) % 1;
        const ry = botY - cycle * (botY - 30);
        const len = 44;
        ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.75;
        ctx.beginPath();
        ctx.moveTo(rx + Math.sin(worldTime * 5 + r) * 5, ry);
        ctx.quadraticCurveTo(
          rx - Math.sin(worldTime * 5 + r) * 7,
          ry - len * 0.5,
          rx + Math.sin(worldTime * 5 + r) * 4,
          ry - len
        );
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawBloomClearings() {
    const gy = height - groundHeight;
    for (const bc of bloomClearings) {
      // Soft fertile soil mound
      ctx.fillStyle = "#6c482c";
      ctx.beginPath();
      ctx.ellipse(bc.x, gy + 2, 46, 12, 0, Math.PI, 0, false);
      ctx.fill();

      // Radiant beam up into sky
      const rayGrad = ctx.createLinearGradient(bc.x, gy, bc.x, 0);
      rayGrad.addColorStop(0, "rgba(255, 236, 148, 0.34)");
      rayGrad.addColorStop(1, "rgba(255, 236, 148, 0)");
      ctx.fillStyle = rayGrad;
      ctx.fillRect(bc.x - 24, 0, 48, gy);

      // Sprouting flower when passed
      const growth = bc.bloomed ? bc.bloomAnim : 0.22;
      const stemH = 68 * growth;
      ctx.strokeStyle = "#4d8e39";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(bc.x, gy - 2);
      ctx.quadraticCurveTo(bc.x + 8, gy - stemH * 0.5, bc.x, gy - stemH);
      ctx.stroke();

      if (growth > 0.35) {
        const flowerSize = 14 * growth;
        ctx.fillStyle = bc.flowerColor;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI * 2) / 6 + worldTime * 0.5;
          ctx.beginPath();
          ctx.ellipse(
            bc.x + Math.cos(a) * flowerSize * 0.9,
            gy - stemH + Math.sin(a) * flowerSize * 0.9,
            flowerSize * 0.72,
            flowerSize * 0.45,
            a,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.fillStyle = "#ffe066";
        ctx.beginPath();
        ctx.arc(bc.x, gy - stemH, flowerSize * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawObstacles() {
    for (const o of obstacles) {
      const grad = ctx.createLinearGradient(o.x, o.y, o.x + o.w, o.y);
      grad.addColorStop(0, "#4c3622");
      grad.addColorStop(0.5, "#6b4d31");
      grad.addColorStop(1, "#3b2919");

      // Rounded bramble stalk
      const r = Math.min(12, o.w * 0.4);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(o.x, o.y, o.w, o.h, o.fromTop ? [0, 0, r, r] : [r, r, 0, 0]);
      ctx.fill();

      // Subtle bark highlight
      ctx.strokeStyle = "rgba(182, 146, 102, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(o.x + 8, o.y + 8);
      ctx.lineTo(o.x + 8, o.y + o.h - 8);
      ctx.stroke();

      // Sharp thorns along sides
      ctx.fillStyle = "#3c2418";
      for (const th of o.thorns) {
        const ty = o.y + th.t * o.h;
        const tx = th.side < 0 ? o.x : o.x + o.w;
        ctx.beginPath();
        ctx.moveTo(tx, ty - 5);
        ctx.lineTo(tx + th.side * th.len, ty);
        ctx.lineTo(tx, ty + 5);
        ctx.closePath();
        ctx.fill();
      }

      // Mossy cap / vine leaves
      const capY = o.fromTop ? o.y + o.h - 6 : o.y + 4;
      const sway = Math.sin(worldTime * 2.5 + o.leafPhase) * 3;
      ctx.fillStyle = "#5c9944";
      ctx.beginPath();
      ctx.ellipse(o.x + o.w * 0.5 - 10, capY, 12, 6, -0.35 + sway * 0.04, 0, Math.PI * 2);
      ctx.ellipse(o.x + o.w * 0.5 + 10, capY, 12, 6, 0.35 + sway * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawCollectibles() {
    for (const c of collectibles) {
      const y = c.y + Math.sin(c.phase) * 5;
      ctx.save();
      ctx.translate(c.x, y);

      if (c.kind === "seed") {
        // Warm glowing collectible seed with tiny sprout leaves
        const pulse = 1 + Math.sin(worldTime * 4.5 + c.phase) * 0.08;
        ctx.scale(pulse, pulse);

        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
        glow.addColorStop(0, "rgba(184, 238, 122, 0.65)");
        glow.addColorStop(1, "rgba(184, 238, 122, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();

        // Sprouting leaves
        ctx.fillStyle = "#76c44e";
        ctx.strokeStyle = "#3f7a29";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(-4.5, -6, 5.5, 2.8, -0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(4.5, -6, 5.5, 2.8, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Seed body
        const seedGrad = ctx.createRadialGradient(-2, 1, 1, 0, 3, 8);
        seedGrad.addColorStop(0, "#f5d487");
        seedGrad.addColorStop(1, "#9a6632");
        ctx.fillStyle = seedGrad;
        ctx.strokeStyle = "#5c3b1b";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 3, 6.2, 8.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (c.kind === "dew") {
        // Soft halo
        const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 22);
        glow.addColorStop(0, "rgba(130, 226, 250, 0.55)");
        glow.addColorStop(1, "rgba(130, 226, 250, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();

        // Droplet shape
        ctx.fillStyle = "#6fd1ed";
        ctx.strokeStyle = "#2d89a8";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, -12);
        ctx.bezierCurveTo(10, -1, 10, 11, 0, 11);
        ctx.bezierCurveTo(-10, 11, -10, -1, 0, -12);
        ctx.fill();
        ctx.stroke();

        // Specular shine
        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.beginPath();
        ctx.ellipse(-3, 2, 2.2, 4.2, -0.25, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Golden sunbeam pollen orb
        const pulse = 1 + Math.sin(worldTime * 6 + c.phase) * 0.1;
        ctx.scale(pulse, pulse);
        const glow = ctx.createRadialGradient(0, 0, 3, 0, 0, 28);
        glow.addColorStop(0, "rgba(255, 232, 128, 0.82)");
        glow.addColorStop(1, "rgba(255, 220, 90, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(worldTime * 1.4);
        ctx.fillStyle = "#ffd85e";
        ctx.strokeStyle = "#c98e1e";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const rad = i % 2 === 0 ? 13 : 6.5;
          const a = (i * Math.PI) / 4;
          if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
          else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fff9dc";
        ctx.beginPath();
        ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawBirds() {
    for (const b of birds) {
      ctx.save();
      ctx.translate(b.x, b.y);
      const flap = Math.sin(b.wing) * 10;

      // Tail
      ctx.fillStyle = "#4b3f36";
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(22, -5);
      ctx.lineTo(20, 4);
      ctx.closePath();
      ctx.fill();

      // Body
      ctx.fillStyle = "#6e5a49";
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 8, -0.06, 0, Math.PI * 2);
      ctx.fill();

      // Warm breast highlight
      ctx.fillStyle = "#d99d66";
      ctx.beginPath();
      ctx.ellipse(-4, 3, 7.5, 4.2, 0, 0, Math.PI);
      ctx.fill();

      // Flapping wing
      ctx.fillStyle = "#564538";
      ctx.beginPath();
      ctx.moveTo(-2, -1);
      ctx.quadraticCurveTo(6, -15 + flap, 15, -6 + flap);
      ctx.quadraticCurveTo(7, 2, -2, -1);
      ctx.fill();

      // Beak & eye
      ctx.fillStyle = "#e8b449";
      ctx.beginPath();
      ctx.moveTo(-13, -1);
      ctx.lineTo(-20, 1.5);
      ctx.lineTo(-13, 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#1f1b18";
      ctx.beginPath();
      ctx.arc(-8.5, -2, 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  function drawSeedTrail() {
    if (seed.trail.length < 2) return;
    ctx.save();
    ctx.lineCap = "round";
    for (let i = 1; i < seed.trail.length; i++) {
      const a = seed.trail[i - 1];
      const b = seed.trail[i];
      const alpha = Math.max(0, b.life / 0.48) * 0.45;
      ctx.strokeStyle = `rgba(255, 252, 232, ${alpha})`;
      ctx.lineWidth = (b.life / 0.48) * 5.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFertileSpots() {
    const gy = height - groundHeight;
    for (const fs of fertileSpots) {
      const pulse = 0.65 + 0.35 * Math.sin(fs.pulsePhase);

      // Soft inviting glow when player is carrying seeds
      if (carriedSeeds.length > 0 && fs.planted === 0) {
        const aura = ctx.createRadialGradient(fs.x, gy - 16, 4, fs.x, gy - 16, 56);
        aura.addColorStop(0, `rgba(166, 238, 114, ${0.42 * pulse})`);
        aura.addColorStop(1, "rgba(166, 238, 114, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(fs.x, gy - 16, 56, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rich dark fertile soil mound
      ctx.fillStyle = "#4d3019";
      ctx.strokeStyle = "#362010";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(fs.x, gy + 2, fs.w * 0.5, 11, 0, Math.PI, 0, false);
      ctx.fill();
      ctx.stroke();

      // Subtle glowing target ring above fertile patch
      ctx.strokeStyle =
        carriedSeeds.length > 0
          ? `rgba(195, 250, 128, ${0.55 + 0.35 * pulse})`
          : "rgba(218, 240, 178, 0.32)";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(fs.x, gy - 10, fs.w * 0.36, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw growing plants through stages: Sprout -> Leafy Stem -> Bud -> Full Bloom
      for (const fl of fs.flowers) {
        const fx = fs.x + fl.offsetX;
        const g = fl.growth;
        const h = fl.height * g;

        // Stem
        ctx.strokeStyle = "#4e9238";
        ctx.lineWidth = 2.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(fx, gy);
        ctx.quadraticCurveTo(fx + 4, gy - h * 0.5, fx, gy - h);
        ctx.stroke();

        // Stage 1+: Unfolding leaves
        if (g >= 0.28) {
          const leafScale = Math.min(1, (g - 0.28) / 0.35);
          ctx.fillStyle = "#6db84b";
          ctx.beginPath();
          ctx.ellipse(fx - 5 * leafScale, gy - h * 0.45, 5.5 * leafScale, 2.6 * leafScale, -0.45, 0, Math.PI * 2);
          ctx.ellipse(fx + 5 * leafScale, gy - h * 0.6, 5.5 * leafScale, 2.6 * leafScale, 0.45, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stage 2: Closed bud before full bloom
        if (g >= 0.65 && g < 0.92) {
          ctx.fillStyle = fl.color;
          ctx.beginPath();
          ctx.ellipse(fx, gy - h - 2, 4, 5.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Stage 3: Full bloom
        if (g >= 0.92) {
          const r = 6.5 * Math.min(1, (g - 0.7) / 0.3);
          ctx.fillStyle = fl.color;
          for (let p = 0; p < 5; p++) {
            const a = (p * Math.PI * 2) / 5 + worldTime * 0.4;
            ctx.beginPath();
            ctx.arc(fx + Math.cos(a) * r, gy - h + Math.sin(a) * r, r * 0.65, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#ffe066";
          ctx.beginPath();
          ctx.arc(fx, gy - h, r * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawCarriedSeeds() {
    if (carriedSeeds.length === 0) return;

    const visibleCount = Math.min(5, carriedSeeds.length);
    const spacing = 14;
    const startX = -((visibleCount - 1) * spacing) / 2;

    for (let i = 0; i < visibleCount; i++) {
      const cs = carriedSeeds[i];
      const swayX = Math.sin(worldTime * 4.5 + cs.phase + i) * 3 - seed.vx * 0.025 + (cs.windOffsetX || 0);
      const bobY = Math.cos(worldTime * 3.8 + cs.phase) * 2.2 + (cs.windOffsetY || 0);
      const sx = seed.x + startX + i * spacing + swayX;
      const sy = seed.y + 24 + (i % 2) * 4 + bobY;

      // Delicate glowing wind tether from player seed to carried seed
      ctx.strokeStyle = "rgba(255, 250, 215, 0.65)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(seed.x, seed.y + 12);
      ctx.quadraticCurveTo((seed.x + sx) * 0.5, seed.y + 18, sx, sy - 4);
      ctx.stroke();

      // Carried seed body + tiny sprout leaf
      ctx.save();
      ctx.translate(sx, sy);

      ctx.fillStyle = "#76c44e";
      ctx.beginPath();
      ctx.ellipse(-2.5, -5, 3.2, 1.6, -0.5, 0, Math.PI * 2);
      ctx.ellipse(2.5, -5, 3.2, 1.6, 0.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#d99d4e";
      ctx.strokeStyle = "#5c3b1b";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 5.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    if (carriedSeeds.length > visibleCount) {
      ctx.save();
      ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#2b4f24";
      ctx.fillText(`+${carriedSeeds.length - visibleCount}`, seed.x, seed.y + 42);
      ctx.restore();
    }
  }

  function drawSeed() {
    ctx.save();
    ctx.translate(seed.x, seed.y);

    // Blink during brief invulnerability
    if (seed.invulnTimer > 0 && Math.floor(seed.invulnTimer * 14) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    ctx.rotate(seed.angle);
    const sx = 1 + seed.squash * 0.28;
    const sy = 1 - seed.squash * 0.22;
    ctx.scale(sx, sy);

    // Soft aura
    const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    aura.addColorStop(0, "rgba(255, 252, 214, 0.72)");
    aura.addColorStop(1, "rgba(255, 252, 214, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();

    // Silky dandelion parachute wisps
    const flutter = Math.sin(seed.wingPhase) * 0.14;
    ctx.strokeStyle = "rgba(255, 255, 245, 0.92)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    for (let i = -3; i <= 3; i++) {
      const spread = i * 0.26 + flutter * (i < 0 ? -1 : 1);
      const ex = Math.sin(spread) * 20;
      const ey = -Math.cos(spread) * 20 - 4;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.quadraticCurveTo(ex * 0.45, -13, ex, ey);
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 255, 245, 0.92)";
      ctx.beginPath();
      ctx.arc(ex, ey, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Little green sprout leaves
    ctx.fillStyle = "#76ba52";
    ctx.strokeStyle = "#3c752b";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(-6, -1, 6, 3.2, -0.45 - flutter, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(6, -1, 6, 3.2, 0.45 + flutter, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Seed stem
    ctx.strokeStyle = "#5f8c3e";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, 7);
    ctx.stroke();

    // Warm acorn-like seed body
    const bodyGrad = ctx.createRadialGradient(-2, 8, 1, 0, 10, 9);
    bodyGrad.addColorStop(0, "#f2cf88");
    bodyGrad.addColorStop(1, "#8c5c30");
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = "#5c3b1e";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 10, 6.5, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute calm eyes
    ctx.fillStyle = "#382311";
    ctx.beginPath();
    ctx.arc(-2.2, 9.5, 1.15, 0, Math.PI * 2);
    ctx.arc(2.2, 9.5, 1.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      const t = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === "puff" ? 0.6 + (1 - t) * 0.8 : t), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawWeatherOverlay() {
    const groundY = height - groundHeight;

    // Cloudy / Rainy soft overcast atmosphere
    const overcast = Math.min(0.32, weather.cloudIntensity * 0.22 + weather.rainIntensity * 0.3);
    if (overcast > 0.01) {
      ctx.fillStyle = `rgba(74, 92, 108, ${overcast})`;
      ctx.fillRect(0, 0, width, height);
    }

    // Sunlight warm golden wash
    if (weather.sunIntensity > 0.05) {
      ctx.fillStyle = `rgba(255, 240, 175, ${weather.sunIntensity * 0.08})`;
      ctx.fillRect(0, 0, width, groundY);
    }

    // Slanted rain streaks aligned with wind direction
    if (weather.rainIntensity > 0.03) {
      ctx.save();
      ctx.strokeStyle = `rgba(205, 236, 255, ${weather.rainIntensity * 0.65})`;
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";
      const slantX = wind.vx * 0.045;
      for (const rd of raindrops) {
        ctx.globalAlpha = rd.alpha * weather.rainIntensity;
        ctx.beginPath();
        ctx.moveTo(rd.x, rd.y);
        ctx.lineTo(rd.x + slantX, rd.y + rd.len);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawTrainingGuide() {
    if (state !== STATES.PLAYING || stage !== 1) return;
    if (tutorialStep === 3 && tutorialDoneTimer <= 0) return;

    const messages = [
      "Training 1/3: Use Arrow Keys or WASD to move (Space = Breeze Boost)",
      "Training 2/3: Touch a glowing Seed to collect and carry it",
      "Training 3/3: Fly over the glowing Fertile Soil to plant your Seed!",
      "Training Complete! Keep planting seeds & reach the Meadow Clearing!",
    ];
    const text = messages[tutorialStep] || "";
    if (!text) return;

    ctx.save();
    ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
    const padX = 18;
    const boxW = Math.min(width - 32, ctx.measureText(text).width + padX * 2);
    const boxH = 34;
    const bx = (width - boxW) * 0.5;
    const by = 74;

    ctx.fillStyle = "rgba(252, 249, 238, 0.9)";
    ctx.strokeStyle = "rgba(79, 138, 65, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#264223";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width * 0.5, by + boxH * 0.5);
    ctx.restore();
  }

  function drawFloatingTexts() {
    ctx.save();
    ctx.font = "800 16px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    for (const ft of floatingTexts) {
      const alpha = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(255, 253, 245, 0.9)";
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  // =========================================================================
  // Main Loop
  // =========================================================================
  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const rawDt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    const dt = Math.min(rawDt, 0.05);

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================
  window.addEventListener("resize", resizeCanvas);

  window.addEventListener("keydown", (e) => {
    const code = e.code;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code)) {
      e.preventDefault();
    }

    if (code === "ArrowLeft" || code === "KeyA") keys.left = true;
    if (code === "ArrowRight" || code === "KeyD") keys.right = true;
    if (code === "ArrowUp" || code === "KeyW") {
      if (!keys.up && state === STATES.PLAYING) triggerFlutter();
      keys.up = true;
    }
    if (code === "ArrowDown" || code === "KeyS") keys.down = true;

    if (code === "Space") {
      if (state === STATES.START) startGame();
      else if (state === STATES.GAMEOVER) startGame();
      else if (state === STATES.PLAYING) triggerFlutter();
    } else if (code === "KeyP" || code === "Escape") {
      if (state === STATES.PLAYING || state === STATES.PAUSED) togglePause();
    } else if (code === "KeyR") {
      if (state === STATES.PLAYING || state === STATES.PAUSED || state === STATES.GAMEOVER) {
        startGame();
      }
    } else if (code === "KeyM") {
      audio.toggle();
    }
  });

  window.addEventListener("keyup", (e) => {
    const code = e.code;
    if (code === "ArrowLeft" || code === "KeyA") keys.left = false;
    if (code === "ArrowRight" || code === "KeyD") keys.right = false;
    if (code === "ArrowUp" || code === "KeyW") keys.up = false;
    if (code === "ArrowDown" || code === "KeyS") keys.down = false;
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
    keys.up = false;
    keys.down = false;
  });

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    audio.ensureContext();
    if (state === STATES.PLAYING) {
      triggerFlutter();
    }
  });

  startBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", startGame);
  pauseRestartBtn.addEventListener("click", startGame);
  nextLevelBtn.addEventListener("click", continueToNextLevel);
  replayLevelBtn.addEventListener("click", startGame);
  resumeBtn.addEventListener("click", togglePause);
  pauseBtn.addEventListener("click", togglePause);
  hudRestartBtn.addEventListener("click", startGame);
  soundBtn.addEventListener("click", () => audio.toggle());

  // =========================================================================
  // Boot
  // =========================================================================
  resizeCanvas();
  renderPetalsHUD();
  updateHUD();
  hud.classList.add("is-hidden");
  progressWrap.classList.add("is-hidden");
  requestAnimationFrame(loop);
})();
