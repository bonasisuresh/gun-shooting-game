(() => {
  'use strict';

  const ROUND_DURATION = 60;
  const BEST_SCORE_KEY = 'neon_range_best_v1';
  const HIGH_BEST_SCORE_KEY = 'neon_range_high_best_v1';

  const WEAPONS = [
    {
      id: 'pistol',
      name: 'PULSE-9',
      role: 'PISTOL',
      mag: 12,
      reloadTime: 0.85,
      fireInterval: 0.135,
      auto: false,
      damage: 1,
      baseSpread: 1.5,
      maxSpread: 6,
      spreadPerShot: 1.8,
      spreadDecay: 16,
      recoilKick: 12,
      shake: 3.5,
      bullseyeMult: 2,
      pierceRadius: 0,
      color: '#b8860b',
      glow: 'rgba(184, 134, 11, 0.45)',
    },
    {
      id: 'smg',
      name: 'VECTOR-X',
      role: 'SMG',
      mag: 30,
      reloadTime: 1.25,
      fireInterval: 0.088,
      auto: true,
      damage: 1,
      baseSpread: 2.5,
      maxSpread: 14,
      spreadPerShot: 1.55,
      spreadDecay: 24,
      recoilKick: 8,
      shake: 2.6,
      bullseyeMult: 1.75,
      pierceRadius: 0,
      color: '#d98200',
      glow: 'rgba(217, 130, 0, 0.45)',
    },
    {
      id: 'sniper',
      name: 'RAIL-77',
      role: 'SNIPER',
      mag: 5,
      reloadTime: 1.5,
      fireInterval: 0.72,
      auto: false,
      damage: 3,
      baseSpread: 0,
      maxSpread: 0,
      spreadPerShot: 0,
      spreadDecay: 10,
      recoilKick: 28,
      shake: 9.5,
      bullseyeMult: 2.25,
      pierceRadius: 16,
      color: '#7a5400',
      glow: 'rgba(122, 84, 0, 0.5)',
    },
  ];

  const COMBO_TIERS = [
    { mult: 1, min: 0 },
    { mult: 2, min: 3 },
    { mult: 3, min: 6 },
    { mult: 4, min: 10 },
    { mult: 5, min: 15 },
  ];

  const HIGH_COMBO_TIERS = [
    { mult: 1, min: 0 },
    { mult: 2, min: 3 },
    { mult: 3, min: 6 },
    { mult: 4, min: 10 },
    { mult: 5, min: 15 },
    { mult: 6, min: 20 },
    { mult: 7, min: 25 },
    { mult: 8, min: 32 },
  ];

  // Procedural Web Audio sound engine
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.noiseBuffer = null;
    }

    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
        this.noiseBuffer = this._createNoiseBuffer();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    _createNoiseBuffer() {
      const length = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return buffer;
    }

    _ready() {
      return !this.muted && this.ctx && this.ctx.state === 'running';
    }

    playShot(weaponId) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;

      if (weaponId === 'pistol') {
        this._tone('triangle', 320, 75, 0.09, 0.19, t);
        this._tone('sawtooth', 980, 260, 0.06, 0.08, t);
        this._noise(0.06, 1800, 'bandpass', 0.14, t);
      } else if (weaponId === 'smg') {
        const jitter = (Math.random() - 0.5) * 60;
        this._tone('square', 460 + jitter, 110, 0.055, 0.085, t);
        this._noise(0.04, 2400 + jitter * 4, 'bandpass', 0.11, t);
      } else if (weaponId === 'sniper') {
        this._tone('sawtooth', 240, 38, 0.34, 0.28, t);
        this._tone('sine', 1650, 180, 0.24, 0.14, t);
        this._noise(0.22, 1200, 'lowpass', 0.26, t);
        this._noise(0.05, 4200, 'highpass', 0.16, t);
      }
    }

    playHit(kind, isBullseye, isDestroy) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      if (kind === 'civilian') {
        this._tone('sawtooth', 190, 130, 0.18, 0.2, t);
        this._tone('sawtooth', 142, 95, 0.24, 0.18, t + 0.08);
        return;
      }
      if (kind === 'armor_crack') {
        this._tone('triangle', 820, 340, 0.09, 0.16, t);
        this._noise(0.04, 3400, 'highpass', 0.1, t);
        return;
      }
      if (kind === 'bonus') {
        this._tone('sine', 920, 1680, 0.11, 0.16, t);
        this._tone('triangle', 1240, 2100, 0.13, 0.1, t + 0.04);
        return;
      }
      if (isBullseye) {
        this._tone('sine', 880, 1480, 0.09, 0.18, t);
        this._tone('triangle', 1320, 1980, 0.08, 0.1, t + 0.035);
      } else if (isDestroy) {
        this._tone('triangle', 540, 860, 0.075, 0.14, t);
        this._noise(0.045, 2900, 'bandpass', 0.07, t);
      } else {
        this._tone('sine', 420, 560, 0.06, 0.1, t);
      }
    }

    playMiss() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._noise(0.045, 900, 'lowpass', 0.06, t);
    }

    playDryFire() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._tone('square', 1100, 620, 0.025, 0.07, t);
    }

    playReloadStart() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._tone('triangle', 320, 180, 0.07, 0.1, t);
      this._noise(0.05, 1600, 'bandpass', 0.06, t + 0.02);
    }

    playReloadDone() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._tone('triangle', 520, 780, 0.06, 0.12, t);
      this._tone('sine', 960, 1280, 0.09, 0.12, t + 0.065);
    }

    playSwap() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._tone('sine', 480, 690, 0.045, 0.08, t);
    }

    playComboUp(mult) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const base = 440 + mult * 110;
      this._tone('triangle', base, base * 1.25, 0.09, 0.12, t);
      this._tone('sine', base * 1.5, base * 1.8, 0.12, 0.09, t + 0.055);
    }

    playTick(finalSec) {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      const freq = finalSec ? 1120 : 760;
      this._tone('sine', freq, freq * 0.92, 0.055, finalSec ? 0.14 : 0.07, t);
    }

    playRoundEnd() {
      if (!this._ready()) return;
      const t = this.ctx.currentTime;
      this._tone('triangle', 523.25, 523.25, 0.16, 0.14, t);
      this._tone('triangle', 659.25, 659.25, 0.16, 0.14, t + 0.12);
      this._tone('triangle', 783.99, 1046.5, 0.36, 0.16, t + 0.24);
    }

    _tone(type, startFreq, endFreq, dur, vol, startTime) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, startTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + dur);
      gain.gain.setValueAtTime(vol, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.01);
    }

    _noise(dur, freq, filterType, vol, startTime) {
      if (!this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(freq, startTime);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, startTime);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(startTime);
      src.stop(startTime + dur + 0.01);
    }
  }

  // DOM refs
  const shell = document.getElementById('game-shell');
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  const hudTop = document.getElementById('hud-top');
  const hudBottom = document.getElementById('hud-bottom');
  const scoreCard = document.querySelector('.score-card');
  const hudScore = document.getElementById('hud-score');
  const hudBestInline = document.getElementById('hud-best-inline');
  const timerCard = document.getElementById('timer-card');
  const hudTime = document.getElementById('hud-time');
  const timerFill = document.getElementById('timer-fill');
  const comboCard = document.getElementById('combo-card');
  const hudMult = document.getElementById('hud-multiplier');
  const hudStreak = document.getElementById('hud-streak');
  const comboFill = document.getElementById('combo-fill');

  const damageVignette = document.getElementById('damage-vignette');
  const flashOverlay = document.getElementById('flash-overlay');

  const weaponButtons = Array.from(document.querySelectorAll('.weapon-slot'));
  const ammoEls = [
    document.getElementById('ammo-0'),
    document.getElementById('ammo-1'),
    document.getElementById('ammo-2'),
  ];
  const wbarEls = [
    document.getElementById('wbar-0'),
    document.getElementById('wbar-1'),
    document.getElementById('wbar-2'),
  ];

  const overlayMenu = document.getElementById('overlay-menu');
  const overlayAuth = document.getElementById('overlay-auth');
  const overlayPause = document.getElementById('overlay-pause');
  const overlayGameover = document.getElementById('overlay-gameover');
  const menuBest = document.getElementById('menu-best');
  const hudModeBadge = document.getElementById('hud-mode-badge');

  const btnModeNormal = document.getElementById('btn-mode-normal');
  const btnModeHigh = document.getElementById('btn-mode-high');
  const highLockIcon = document.getElementById('high-lock-icon');
  const highModeSub = document.getElementById('high-mode-sub');
  const authUserBar = document.getElementById('auth-user-bar');
  const authUserLabel = document.getElementById('auth-user-label');
  const btnLogout = document.getElementById('btn-logout');

  const authForm = document.getElementById('auth-form');
  const authIdInput = document.getElementById('auth-id');
  const authPassInput = document.getElementById('auth-password');
  const authErrorEl = document.getElementById('auth-error');
  const btnAuthSubmit = document.getElementById('btn-auth-submit');
  const btnAuthCancel = document.getElementById('btn-auth-cancel');

  const btnStart = document.getElementById('btn-start');
  const btnPause = document.getElementById('btn-pause');
  const btnMute = document.getElementById('btn-mute');
  const iconSoundOn = document.getElementById('icon-sound-on');
  const iconSoundOff = document.getElementById('icon-sound-off');
  const btnResume = document.getElementById('btn-resume');
  const btnRestartPause = document.getElementById('btn-restart-pause');
  const btnMenuPause = document.getElementById('btn-menu-pause');
  const btnPlayAgain = document.getElementById('btn-play-again');
  const btnMenuOver = document.getElementById('btn-menu-over');

  const resScore = document.getElementById('res-score');
  const resBestNote = document.getElementById('res-best-note');
  const resGrade = document.getElementById('res-grade');
  const resAccuracy = document.getElementById('res-accuracy');
  const resShots = document.getElementById('res-shots');
  const resBullseyes = document.getElementById('res-bullseyes');
  const resCombo = document.getElementById('res-combo');
  const resCleared = document.getElementById('res-cleared');
  const resCivilians = document.getElementById('res-civilians');

  // Game state
  const sfx = new SoundFX();
  let width = 1280;
  let height = 720;
  let dpr = 1;
  let lanes = [];
  let ambientDust = [];

  let mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
  let gameMode = 'normal'; // 'normal' | 'high'
  let highModeUnlocked = false;
  let highUser = null; // { id, label }
  let sbClient = null;

  let bestScore = loadScore(BEST_SCORE_KEY);
  let highBestScore = loadScore(HIGH_BEST_SCORE_KEY);
  menuBest.textContent = bestScore.toLocaleString();
  hudBestInline.textContent = `BEST ${bestScore.toLocaleString()}`;

  let timeLeft = ROUND_DURATION;
  let elapsed = 0;
  let lastCountdownSec = ROUND_DURATION;
  let score = 0;
  let streak = 0;
  let maxComboMult = 1;
  let shotsFired = 0;
  let shotsHit = 0;
  let bullseyes = 0;
  let targetsCleared = 0;
  let civiliansHit = 0;
  let scoreBumpTimer = 0;

  let activeWeaponIdx = 0;
  let weaponStates = [];
  let fireCooldown = 0;
  let spreadBloom = 0;
  let recoilOffset = 0;
  let swapAnim = 0;
  let muzzleFlash = 0;

  let pointerX = 640;
  let pointerY = 360;
  let mouseDown = false;
  let hitmarkerTimer = 0;
  let hitmarkerType = 'normal'; // 'normal' | 'bullseye' | 'civilian' | 'armor'
  let shakeMag = 0;
  let damageFlash = 0;
  let shotFlash = 0;
  let hitStop = 0;
  let spawnTimer = 0;
  let bonusTimer = 6.5;

  let targets = [];
  let particles = [];
  let tracers = [];
  let floatingTexts = [];
  let decals = [];
  let shells = [];
  let shockwaves = [];

  let lastFrameTime = performance.now();
  let globalTime = 0;

  function loadScore(key) {
    try {
      const raw = localStorage.getItem(key);
      const val = parseInt(raw || '0', 10);
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  }

  function saveScore(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch {
      // Ignore storage errors
    }
  }

  function getActiveBest() {
    return gameMode === 'high' ? highBestScore : bestScore;
  }

  function initSupabase() {
    const cfg = window.SUPABASE_CONFIG;
    if (!cfg || !cfg.url || !cfg.anonKey || !window.supabase || typeof window.supabase.createClient !== 'function') {
      updateModeUI();
      return;
    }
    try {
      sbClient = window.supabase.createClient(cfg.url, cfg.anonKey);
    } catch {
      sbClient = null;
    }
    updateModeUI();
  }

  async function syncHighScoreToSupabase(newBest) {
    if (!sbClient || !highUser) return;
    try {
      await sbClient.rpc('save_high_mode_score', {
        p_id: highUser.id,
        p_password: highUser.password,
        p_score: newBest,
      });
    } catch {
      // Non-fatal if offline or function missing
    }
  }

  function updateModeUI() {
    if (!highModeUnlocked && gameMode === 'high') {
      gameMode = 'normal';
    }
    const isHigh = gameMode === 'high';
    btnModeNormal.classList.toggle('active', !isHigh);
    btnModeHigh.classList.toggle('active', isHigh);
    btnModeHigh.classList.toggle('high-active', isHigh);

    highLockIcon.textContent = highModeUnlocked ? '🔓' : '🔒';
    highModeSub.textContent = highModeUnlocked
      ? '1.5x pts · x8 combo · Fast targets'
      : 'ID & Password required';

    authUserBar.classList.toggle('hidden', !highModeUnlocked);
    if (highUser) authUserLabel.textContent = highUser.label.toUpperCase();

    const activeBest = getActiveBest();
    menuBest.textContent = activeBest.toLocaleString();
    hudBestInline.textContent = `BEST ${activeBest.toLocaleString()}`;
    hudModeBadge.classList.toggle('hidden', !isHigh);
  }

  function showAuthError(msg) {
    authErrorEl.textContent = msg;
    authErrorEl.classList.remove('hidden');
  }

  function openAuthModal() {
    authErrorEl.classList.add('hidden');
    authPassInput.value = '';
    overlayAuth.classList.remove('hidden');
    setTimeout(() => authIdInput.focus(), 30);
  }

  function closeAuthModal() {
    overlayAuth.classList.add('hidden');
  }

  function initWeaponStates() {
    weaponStates = WEAPONS.map((w) => ({
      ammo: w.mag,
      reloading: false,
      reloadProgress: 0,
    }));
  }

  function resize() {
    const rect = shell.getBoundingClientRect();
    width = Math.max(320, rect.width);
    height = Math.max(320, rect.height);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 3 perspective shooting lanes between top HUD and bottom dock
    lanes = [
      {
        index: 0,
        railY: height * 0.405,
        scale: 0.68,
        speedMult: 1.28,
        barricadeH: 22,
        baseRadius: Math.min(34, Math.max(22, height * 0.044)),
        glowColor: 'rgba(184, 134, 11, 0.28)',
      },
      {
        index: 1,
        railY: height * 0.565,
        scale: 0.9,
        speedMult: 1.0,
        barricadeH: 30,
        baseRadius: Math.min(39, Math.max(26, height * 0.05)),
        glowColor: 'rgba(201, 147, 0, 0.34)',
      },
      {
        index: 2,
        railY: height * 0.745,
        scale: 1.12,
        speedMult: 0.85,
        barricadeH: 38,
        baseRadius: Math.min(43, Math.max(29, height * 0.055)),
        glowColor: 'rgba(154, 109, 0, 0.38)',
      },
    ];

    ambientDust = Array.from({ length: 28 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.85,
      r: 0.8 + Math.random() * 1.6,
      vx: (Math.random() - 0.5) * 10,
      vy: -4 - Math.random() * 10,
      alpha: 0.14 + Math.random() * 0.22,
      color: Math.random() > 0.4 ? '#d4a017' : '#f4b400',
    }));

    pointerX = Math.min(width, Math.max(0, pointerX));
    pointerY = Math.min(height, Math.max(0, pointerY));
  }

  function getComboInfo(currentStreak) {
    const tiers = gameMode === 'high' ? HIGH_COMBO_TIERS : COMBO_TIERS;
    let tierIdx = 0;
    for (let i = tiers.length - 1; i >= 0; i--) {
      if (currentStreak >= tiers[i].min) {
        tierIdx = i;
        break;
      }
    }
    const tier = tiers[tierIdx];
    const next = tiers[tierIdx + 1];
    let progress = 1;
    if (next) {
      progress = (currentStreak - tier.min) / (next.min - tier.min);
    }
    return { mult: tier.mult, progress };
  }

  function getLaneMargin() {
    return Math.max(70, width * 0.09);
  }

  function spawnTarget(forceType = null, forceLane = null, attract = false) {
    const progress = attract ? 0.35 : Math.min(1, elapsed / ROUND_DURATION);
    const isHigh = !attract && gameMode === 'high';

    let type = forceType;
    if (!type) {
      const r = Math.random();
      const civChance = attract ? 0.2 : (isHigh ? 0.25 : 0.19) + progress * 0.06;
      const armorChance = attract ? 0.16 : (isHigh ? 0.24 : 0.12) + progress * 0.14;
      if (r < civChance) type = 'civilian';
      else if (r < civChance + armorChance) type = 'armored';
      else type = 'hostile';
    }

    let laneIdx = forceLane;
    if (laneIdx === null) {
      if (type === 'bonus') {
        laneIdx = 0;
      } else {
        const counts = [0, 0, 0];
        for (const t of targets) {
          if (t.state !== 'down') counts[t.laneIdx]++;
        }
        const weights = counts.map((c) => Math.max(0.2, 2.2 - c * 0.75));
        const total = weights[0] + weights[1] + weights[2];
        let pick = Math.random() * total;
        laneIdx = 0;
        for (let i = 0; i < 3; i++) {
          pick -= weights[i];
          if (pick <= 0) {
            laneIdx = i;
            break;
          }
        }
      }
    }

    const lane = lanes[laneIdx];
    const margin = getLaneMargin();
    const usableW = Math.max(240, width - margin * 2);

    const maxAttempts = 12;
    let x = margin + Math.random() * usableW;
    let motion = 'static';
    let dir = Math.random() > 0.5 ? 1 : -1;

    if (type === 'bonus') {
      motion = 'zip';
      x = dir > 0 ? -70 : width + 70;
    } else {
      const slideChance = laneIdx === 0 ? 0.78 : laneIdx === 1 ? 0.54 : 0.34;
      if (Math.random() < slideChance) motion = 'slide';
      else if (Math.random() < 0.45) motion = 'peek';

      for (let a = 0; a < maxAttempts; a++) {
        const candX = margin + Math.random() * usableW;
        const tooClose = targets.some(
          (other) => other.laneIdx === laneIdx && other.state !== 'down' && Math.abs(other.x - candX) < lane.baseRadius * 2.7
        );
        if (!tooClose) {
          x = candX;
          break;
        }
      }
    }

    const speedBase =
      (type === 'bonus' ? 320 : 85 + progress * 90) *
      lane.speedMult *
      (0.85 + Math.random() * 0.38) *
      (isHigh ? 1.38 : 1);
    const radius =
      type === 'bonus'
        ? lane.baseRadius * 0.72
        : type === 'armored'
          ? lane.baseRadius * 1.05
          : type === 'civilian'
            ? lane.baseRadius * 0.96
            : lane.baseRadius;

    const maxHp = type === 'armored' ? 2 : 1;
    const baseLife =
      (type === 'bonus'
        ? 9
        : type === 'civilian'
          ? 2.2 + Math.random() * 1.3 - progress * 0.35
          : type === 'armored'
            ? 3.8 + Math.random() * 1.4 - progress * 0.65
            : 3.1 + Math.random() * 1.6 - progress * 0.85) * (isHigh ? 0.76 : 1);
    const basePts =
      type === 'bonus' ? 350 : type === 'armored' ? 250 : laneIdx === 0 ? 150 : laneIdx === 1 ? 120 : 100;

    targets.push({
      id: Math.random().toString(36).slice(2),
      type,
      laneIdx,
      x,
      anchorX: x,
      vx: motion === 'slide' || motion === 'zip' ? dir * speedBase : 0,
      motion,
      dir,
      radius,
      hp: maxHp,
      maxHp,
      rise: motion === 'zip' ? 1 : 0,
      state: motion === 'zip' ? 'up' : 'rising', // 'rising' | 'up' | 'falling' | 'down'
      timer: 0,
      life: Math.max(1.4, baseLife),
      bobPhase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      wobble: 0,
      points: isHigh ? Math.round(basePts * 1.5) : basePts,
      hitBy: false,
      wrongHit: false,
      trail: [],
    });
  }

  function getTargetGeometry(t) {
    const lane = lanes[t.laneIdx];
    const r = t.radius;
    const stemH = t.type === 'bonus' ? r * 1.9 : r * 1.35;
    const bob =
      t.type === 'bonus'
        ? Math.sin(globalTime * 7 + t.bobPhase) * 8
        : t.state === 'up'
          ? Math.sin(globalTime * 3.1 + t.bobPhase) * 3.5
          : 0;
    const standOffset = (t.type === 'civilian' ? r * 2.05 : stemH + r * 0.65);
    const cy = lane.railY - t.rise * standOffset + bob;
    const cx = t.x;
    return { cx, cy, r, railY: lane.railY, bullseyeR: r * 0.34, innerR: r * 0.66 };
  }

  function startGame() {
    if (gameMode === 'high' && !highModeUnlocked) {
      gameMode = 'normal';
      updateModeUI();
      openAuthModal();
      return;
    }
    sfx.unlock();
    mode = 'playing';
    timeLeft = ROUND_DURATION;
    elapsed = 0;
    lastCountdownSec = ROUND_DURATION;
    score = 0;
    streak = 0;
    maxComboMult = 1;
    shotsFired = 0;
    shotsHit = 0;
    bullseyes = 0;
    targetsCleared = 0;
    civiliansHit = 0;
    activeWeaponIdx = 0;
    initWeaponStates();
    fireCooldown = 0;
    spreadBloom = 0;
    recoilOffset = 0;
    swapAnim = 0;
    muzzleFlash = 0;
    hitmarkerTimer = 0;
    shakeMag = 0;
    damageFlash = 0;
    shotFlash = 0;
    hitStop = 0;
    mouseDown = false;

    targets = [];
    particles = [];
    tracers = [];
    floatingTexts = [];
    decals = [];
    shells = [];
    shockwaves = [];

    spawnTimer = 0.2;
    bonusTimer = 7 + Math.random() * 4;

    // Seed initial gallery targets right away
    spawnTarget('hostile', 1);
    spawnTarget('hostile', 2);
    spawnTarget('hostile', 0);

    overlayMenu.classList.add('hidden');
    overlayAuth.classList.add('hidden');
    overlayPause.classList.add('hidden');
    overlayGameover.classList.add('hidden');
    hudTop.classList.remove('hidden');
    hudBottom.classList.remove('hidden');
    shell.classList.add('playing');
    updateModeUI();

    updateHUD();
  }

  function pauseGame() {
    if (mode !== 'playing') return;
    mode = 'paused';
    mouseDown = false;
    overlayPause.classList.remove('hidden');
    shell.classList.remove('playing');
  }

  function resumeGame() {
    if (mode !== 'paused') return;
    sfx.unlock();
    mode = 'playing';
    lastFrameTime = performance.now();
    overlayPause.classList.add('hidden');
    shell.classList.add('playing');
  }

  function goToMenu() {
    mode = 'menu';
    mouseDown = false;
    targets = [];
    particles = [];
    tracers = [];
    floatingTexts = [];
    decals = [];
    shells = [];
    shockwaves = [];
    overlayPause.classList.add('hidden');
    overlayGameover.classList.add('hidden');
    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    overlayMenu.classList.remove('hidden');
    shell.classList.remove('playing');
    updateModeUI();
    spawnTarget('hostile', 0, true);
    spawnTarget('armored', 1, true);
    spawnTarget('civilian', 2, true);
  }

  function endGame() {
    mode = 'gameover';
    mouseDown = false;
    sfx.playRoundEnd();

    const currentBest = getActiveBest();
    const isNewBest = score > currentBest;
    if (isNewBest) {
      if (gameMode === 'high') {
        highBestScore = score;
        saveScore(HIGH_BEST_SCORE_KEY, highBestScore);
        syncHighScoreToSupabase(highBestScore);
      } else {
        bestScore = score;
        saveScore(BEST_SCORE_KEY, bestScore);
      }
    }

    const acc = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0;
    const gradeInfo = getGrade(score);

    resScore.textContent = score.toLocaleString();
    resBestNote.classList.toggle('hidden', !isNewBest);
    resGrade.textContent = gradeInfo.label;
    resGrade.className = `res-grade ${gradeInfo.cls}`;
    resAccuracy.textContent = `${acc}%`;
    resShots.textContent = `${shotsHit} / ${shotsFired}`;
    resBullseyes.textContent = String(bullseyes);
    resCombo.textContent = `x${maxComboMult}`;
    resCleared.textContent = String(targetsCleared);
    resCivilians.textContent = String(civiliansHit);

    hudTop.classList.add('hidden');
    hudBottom.classList.add('hidden');
    overlayGameover.classList.remove('hidden');
    shell.classList.remove('playing');
    updateModeUI();
  }

  function getGrade(s) {
    if (s >= 10000) return { label: 'S+', cls: 'grade-sp' };
    if (s >= 7200) return { label: 'S', cls: 'grade-s' };
    if (s >= 4800) return { label: 'A', cls: '' };
    if (s >= 3000) return { label: 'B', cls: '' };
    if (s >= 1600) return { label: 'C', cls: '' };
    return { label: 'D', cls: 'grade-low' };
  }

  function switchWeapon(idx) {
    if (idx < 0 || idx >= WEAPONS.length || idx === activeWeaponIdx) return;
    // Cancel active reload on previous weapon so ammo stays accurate
    const prev = weaponStates[activeWeaponIdx];
    if (prev && prev.reloading) {
      prev.reloading = false;
      prev.reloadProgress = 0;
    }
    activeWeaponIdx = idx;
    spreadBloom *= 0.35;
    swapAnim = 1;
    fireCooldown = Math.max(fireCooldown * 0.45, 0.1);
    sfx.playSwap();
    updateWeaponDock();
  }

  function triggerReload() {
    if (mode !== 'playing') return;
    const w = WEAPONS[activeWeaponIdx];
    const ws = weaponStates[activeWeaponIdx];
    if (ws.reloading || ws.ammo >= w.mag) return;
    ws.reloading = true;
    ws.reloadProgress = 0;
    sfx.playReloadStart();
    addFloatingText(pointerX, pointerY - 26, 'RELOADING', '#b8860b', 13, 0.55);
    updateWeaponDock();
  }

  function tryFire() {
    if (mode !== 'playing') return;
    if (fireCooldown > 0) return;

    const w = WEAPONS[activeWeaponIdx];
    const ws = weaponStates[activeWeaponIdx];

    if (ws.reloading) return;

    if (ws.ammo <= 0) {
      sfx.playDryFire();
      triggerReload();
      return;
    }

    ws.ammo -= 1;
    shotsFired += 1;
    fireCooldown = w.fireInterval;
    recoilOffset = Math.min(36, recoilOffset + w.recoilKick);
    muzzleFlash = 1;
    shakeMag = Math.max(shakeMag, w.shake);
    shotFlash = w.id === 'sniper' ? 0.5 : w.id === 'pistol' ? 0.14 : 0.08;

    // Calculate shot position with weapon spread
    const totalSpread = w.baseSpread + spreadBloom;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.random() * totalSpread;
    const sx = pointerX + Math.cos(angle) * dist;
    const sy = pointerY + Math.sin(angle) * dist;
    spreadBloom = Math.min(w.maxSpread, spreadBloom + w.spreadPerShot);

    sfx.playShot(w.id);

    // Muzzle origin near bottom-right viewmodel
    const muzzleX = width * 0.72 + (pointerX - width * 0.5) * 0.28;
    const muzzleY = height * 0.88 + (pointerY - height * 0.5) * 0.12;
    tracers.push({
      x1: muzzleX,
      y1: muzzleY,
      x2: sx,
      y2: sy,
      color: w.color,
      life: w.id === 'sniper' ? 0.28 : 0.1,
      maxLife: w.id === 'sniper' ? 0.28 : 0.1,
      width: w.id === 'sniper' ? 6 : w.id === 'pistol' ? 2.5 : 1.9,
      sniper: w.id === 'sniper',
    });

    // Eject brass/energy shell casing
    shells.push({
      x: muzzleX - 18,
      y: muzzleY - 8,
      vx: 110 + Math.random() * 140,
      vy: -170 - Math.random() * 140,
      rot: Math.random() * Math.PI,
      vrot: (Math.random() - 0.5) * 20,
      color: w.color,
      life: 0.75,
    });

    // Hit detection (front-to-back, sniper pierces!)
    const sorted = targets
      .filter((t) => t.state !== 'down' && t.state !== 'falling' && t.rise > 0.42)
      .sort((a, b) => b.laneIdx - a.laneIdx);

    const hits = [];
    for (const t of sorted) {
      const hitRes = checkTargetHit(t, sx, sy, w.pierceRadius);
      if (hitRes.hit) {
        hits.push({ target: t, isBullseye: hitRes.isBullseye, geom: hitRes.geom });
        if (w.id !== 'sniper') break;
      }
    }

    if (hits.length === 0) {
      // Missed shot: break combo and spawn spark decal
      if (streak > 0) {
        addFloatingText(sx, sy - 22, 'COMBO LOST', '#c62828', 12, 0.7);
      }
      streak = 0;
      sfx.playMiss();
      spawnMissDecal(sx, sy, w.color);
      spawnParticles(sx, sy, '#8c6d1f', 7, 130, 0.3);
    } else {
      let hostileHitCount = 0;
      let hitCivilian = false;
      const prevMult = getComboInfo(streak).mult;

      for (const h of hits) {
        const { target, isBullseye, geom } = h;
        if (target.type === 'civilian') {
          const penalty = gameMode === 'high' ? 250 : 150;
          hitCivilian = true;
          civiliansHit += 1;
          streak = 0;
          score = Math.max(0, score - penalty);
          target.wrongHit = true;
          target.state = 'falling';
          target.hitFlash = 1;
          damageFlash = 0.75;
          shakeMag = Math.max(shakeMag, 10);
          hitmarkerType = 'civilian';
          hitmarkerTimer = 0.24;
          sfx.playHit('civilian', false, false);
          spawnParticles(sx, sy, '#c62828', 18, 220, 0.52);
          shockwaves.push({ x: geom.cx, y: geom.cy, r: 8, maxR: geom.r * 2.1, color: '#c62828', life: 0.28, maxLife: 0.28 });
          addFloatingText(geom.cx, geom.cy - geom.r - 10, `−${penalty} CIVILIAN!`, '#c62828', 17, 0.95);
          continue;
        }

        // Hostile / Armored / Bonus
        hostileHitCount += 1;
        target.hp -= w.damage;
        target.hitFlash = 1;
        target.wobble = 1;

        if (target.hp > 0) {
          // Armored cracked!
          streak += 1;
          hitmarkerType = 'armor';
          hitmarkerTimer = 0.16;
          sfx.playHit('armor_crack', false, false);
          spawnParticles(sx, sy, '#c98a00', 14, 190, 0.42);
          addFloatingText(geom.cx, geom.cy - geom.r - 6, 'CRACKED!', '#9a6d00', 14, 0.65);
          continue;
        }

        // Target destroyed
        const bonusStreak = target.type === 'bonus' ? 2 : 1;
        streak += bonusStreak;
        const { mult } = getComboInfo(streak);
        if (mult > maxComboMult) maxComboMult = mult;

        let pts = target.points;
        if (isBullseye) {
          pts = Math.round(pts * w.bullseyeMult);
          bullseyes += 1;
        }
        const awarded = pts * mult;
        score += awarded;
        scoreBumpTimer = 0.16;
        targetsCleared += 1;
        target.hitBy = true;
        target.state = 'falling';

        const isBonus = target.type === 'bonus';
        const burstColor = isBonus ? '#e0a800' : target.type === 'armored' ? '#8a6100' : isBullseye ? '#b8860b' : '#d4a017';
        hitmarkerType = isBullseye ? 'bullseye' : 'normal';
        hitmarkerTimer = isBullseye ? 0.2 : 0.14;
        sfx.playHit(isBonus ? 'bonus' : target.type, isBullseye, true);

        spawnParticles(geom.cx, geom.cy, burstColor, isBonus ? 24 : isBullseye ? 20 : 14, 240, 0.48);
        shockwaves.push({
          x: geom.cx,
          y: geom.cy,
          r: 6,
          maxR: geom.r * (isBullseye ? 2.2 : 1.75),
          color: burstColor,
          life: 0.24,
          maxLife: 0.24,
        });

        let label = `+${awarded}`;
        if (isBonus) label = `+${awarded} ZIP!`;
        else if (isBullseye) label = `+${awarded} CORE!`;
        else if (mult > 1) label = `+${awarded} x${mult}`;
        addFloatingText(geom.cx, geom.cy - geom.r * 0.85, label, isBullseye || isBonus ? '#7a5400' : '#9a6d00', isBullseye || isBonus ? 18 : 15, 0.82);

        if (isBonus) {
          // Small reload reward feel: +2 rounds in active weapon
          ws.ammo = Math.min(w.mag, ws.ammo + 2);
          addFloatingText(geom.cx, geom.cy - geom.r * 1.45, '+2 AMMO', '#0f766e', 12, 0.85);
        }

        if (w.id === 'sniper' && (isBullseye || target.type === 'armored')) {
          hitStop = Math.max(hitStop, 0.025);
        }
      }

      if (hostileHitCount > 0 && !hitCivilian) {
        shotsHit += 1;
        const newMult = getComboInfo(streak).mult;
        if (newMult > prevMult) {
          sfx.playComboUp(newMult);
          addFloatingText(pointerX, pointerY - 40, `COMBO x${newMult}!`, newMult >= 5 ? '#7a5400' : '#b8860b', 20, 0.9);
        }
        if (hostileHitCount > 1) {
          addFloatingText(sx, sy + 24, `PIERCE x${hostileHitCount}!`, '#7a5400', 16, 0.95);
        }
      }
    }

    if (ws.ammo === 0) {
      // Auto-reload seamlessly after emptying magazine
      setTimeout(() => {
        if (mode === 'playing' && weaponStates[activeWeaponIdx] === ws && ws.ammo === 0 && !ws.reloading) {
          triggerReload();
        }
      }, 90);
    }

    updateHUD();
  }

  function checkTargetHit(t, x, y, extraRadius) {
    const geom = getTargetGeometry(t);
    if (t.type === 'civilian') {
      // Head + torso cutout hit area
      const headY = geom.cy - geom.r * 0.72;
      const headR = geom.r * 0.36 + extraRadius * 0.4;
      const dxH = x - geom.cx;
      const dyH = y - headY;
      if (dxH * dxH + dyH * dyH <= headR * headR) {
        return { hit: true, isBullseye: false, geom };
      }
      const halfW = geom.r * 0.7 + extraRadius * 0.4;
      const topY = geom.cy - geom.r * 0.36;
      const botY = geom.cy + geom.r * 0.95;
      if (x >= geom.cx - halfW && x <= geom.cx + halfW && y >= topY && y <= botY) {
        return { hit: true, isBullseye: false, geom };
      }
      return { hit: false, isBullseye: false, geom };
    }

    const dx = x - geom.cx;
    const dy = y - geom.cy;
    const d = Math.hypot(dx, dy);
    const hitR = geom.r + extraRadius * 0.55;
    if (d <= hitR) {
      const isBullseye = d <= geom.bullseyeR + extraRadius * 0.25;
      return { hit: true, isBullseye, geom };
    }
    return { hit: false, isBullseye: false, geom };
  }

  function spawnMissDecal(x, y, color) {
    decals.push({ x, y, r: 4 + Math.random() * 2.5, color, life: 4.5, maxLife: 4.5 });
    if (decals.length > 36) decals.shift();
  }

  function spawnParticles(x, y, color, count, speed, life) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.28 + Math.random() * 0.92);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        size: 2 + Math.random() * 3.8,
        color,
        life: life * (0.65 + Math.random() * 0.55),
        maxLife: life,
      });
    }
  }

  function addFloatingText(x, y, text, color, size, life) {
    floatingTexts.push({ x, y, text, color, size, life, maxLife: life, vy: -52 });
  }

  function updateHUD() {
    hudScore.textContent = score.toLocaleString();
    scoreCard.classList.toggle('bump', scoreBumpTimer > 0);
    hudBestInline.textContent = `BEST ${Math.max(getActiveBest(), score).toLocaleString()}`;

    const displayTime = Math.max(0, timeLeft);
    hudTime.textContent = displayTime.toFixed(1);
    timerFill.style.width = `${(displayTime / ROUND_DURATION) * 100}%`;
    timerCard.classList.toggle('urgent', displayTime <= 10 && mode === 'playing');

    const combo = getComboInfo(streak);
    hudMult.textContent = `x${combo.mult}`;
    hudStreak.textContent = `${streak} HIT${streak === 1 ? '' : 'S'}`;
    comboFill.style.width = `${Math.round(combo.progress * 100)}%`;
    comboCard.classList.toggle('hot', combo.mult >= 2 && combo.mult < 5);
    comboCard.classList.toggle('max', combo.mult >= 5);

    updateWeaponDock();
  }

  function updateWeaponDock() {
    WEAPONS.forEach((w, idx) => {
      const ws = weaponStates[idx];
      if (!ws) return;
      const btn = weaponButtons[idx];
      btn.classList.toggle('active', idx === activeWeaponIdx);
      btn.classList.toggle('reloading', ws.reloading);
      btn.classList.toggle('empty', ws.ammo === 0);
      ammoEls[idx].textContent = ws.reloading ? '...' : String(ws.ammo);
      const ratio = ws.reloading ? ws.reloadProgress : ws.ammo / w.mag;
      wbarEls[idx].style.width = `${Math.max(0, Math.min(1, ratio)) * 100}%`;
    });
  }

  function update(dt) {
    globalTime += dt;

    // Ambient cyber dust
    for (const d of ambientDust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y < -10) {
        d.y = height * 0.85;
        d.x = Math.random() * width;
      }
      if (d.x < -10) d.x = width + 10;
      if (d.x > width + 10) d.x = -10;
    }

    if (mode === 'paused') return;

    if (hitStop > 0) {
      hitStop -= dt;
      return;
    }

    if (mode === 'menu') {
      updateTargets(dt, true);
      spawnTimer -= dt;
      if (spawnTimer <= 0 && targets.length < 5) {
        spawnTarget(null, null, true);
        spawnTimer = 1.4;
      }
      return;
    }

    if (mode === 'gameover') {
      updateEffects(dt);
      return;
    }

    // Active gameplay
    elapsed += dt;
    timeLeft -= dt;

    const wholeSec = Math.ceil(Math.max(0, timeLeft));
    if (wholeSec < lastCountdownSec) {
      lastCountdownSec = wholeSec;
      if (wholeSec <= 10 && wholeSec > 0) {
        sfx.playTick(wholeSec <= 3);
      }
    }

    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHUD();
      endGame();
      return;
    }

    const w = WEAPONS[activeWeaponIdx];
    const ws = weaponStates[activeWeaponIdx];

    if (fireCooldown > 0) fireCooldown -= dt;
    spreadBloom = Math.max(0, spreadBloom - w.spreadDecay * dt);
    recoilOffset = Math.max(0, recoilOffset - 95 * dt);
    swapAnim = Math.max(0, swapAnim - dt * 5.2);
    muzzleFlash = Math.max(0, muzzleFlash - dt * 14);
    hitmarkerTimer = Math.max(0, hitmarkerTimer - dt);
    scoreBumpTimer = Math.max(0, scoreBumpTimer - dt);
    shakeMag = Math.max(0, shakeMag - 38 * dt);
    damageFlash = Math.max(0, damageFlash - dt * 2.4);
    shotFlash = Math.max(0, shotFlash - dt * 4.5);

    damageVignette.style.opacity = damageFlash.toFixed(2);
    flashOverlay.style.opacity = shotFlash.toFixed(2);

    if (ws.reloading) {
      ws.reloadProgress += dt / w.reloadTime;
      if (ws.reloadProgress >= 1) {
        ws.reloadProgress = 0;
        ws.reloading = false;
        ws.ammo = w.mag;
        sfx.playReloadDone();
        addFloatingText(pointerX, pointerY - 26, 'READY!', w.color, 13, 0.5);
      }
    }

    if (mouseDown && w.auto) {
      tryFire();
    }

    // Dynamic spawn pacing over the 60s round
    const progress = Math.min(1, elapsed / ROUND_DURATION);
    const isHigh = gameMode === 'high';
    const maxTargets = isHigh
      ? (progress < 0.3 ? 7 : progress < 0.65 ? 8 : 10)
      : (progress < 0.33 ? 5 : progress < 0.68 ? 6 : 8);
    const minInterval = isHigh
      ? (progress < 0.3 ? 0.68 : progress < 0.65 ? 0.48 : 0.34)
      : (progress < 0.33 ? 0.92 : progress < 0.68 ? 0.68 : 0.48);

    spawnTimer -= dt;
    const activeCount = targets.filter((t) => t.state !== 'down').length;
    if (spawnTimer <= 0 && activeCount < maxTargets) {
      spawnTarget();
      spawnTimer = minInterval * (0.72 + Math.random() * 0.55);
    } else if (activeCount < (isHigh ? 3 : 2)) {
      spawnTarget();
      spawnTimer = 0.4;
    }

    bonusTimer -= dt;
    if (bonusTimer <= 0) {
      spawnTarget('bonus', 0);
      bonusTimer = isHigh ? 5.5 + Math.random() * 3.5 : 9 + Math.random() * 5;
    }

    updateTargets(dt, false);
    updateEffects(dt);
    updateHUD();
  }

  function updateTargets(dt, attract) {
    const margin = getLaneMargin();
    for (const t of targets) {
      t.hitFlash = Math.max(0, t.hitFlash - dt * 6);
      t.wobble = Math.max(0, t.wobble - dt * 4.5);

      if (t.type === 'bonus') {
        t.x += t.vx * dt;
        const g = getTargetGeometry(t);
        t.trail.push({ x: g.cx, y: g.cy, life: 0.22 });
        if (t.trail.length > 10) t.trail.shift();
        if (t.state === 'falling') {
          t.rise -= dt * 7;
          if (t.rise <= 0) t.state = 'down';
        } else if (t.x < -120 || t.x > width + 120) {
          t.state = 'down';
        }
        continue;
      }

      if (t.motion === 'slide') {
        t.x += t.vx * dt;
        if (t.x < margin) {
          t.x = margin;
          t.vx = Math.abs(t.vx);
        } else if (t.x > width - margin) {
          t.x = width - margin;
          t.vx = -Math.abs(t.vx);
        }
      } else if (t.motion === 'peek') {
        t.x = t.anchorX + Math.sin(globalTime * 2.1 + t.bobPhase) * (t.radius * 0.85);
      }

      if (t.state === 'rising') {
        t.rise = Math.min(1, t.rise + dt * 5.2);
        if (t.rise >= 1) t.state = 'up';
      } else if (t.state === 'up') {
        t.timer += dt;
        if (t.timer >= t.life) t.state = 'falling';
      } else if (t.state === 'falling') {
        const dropSpeed = t.hitBy || t.wrongHit ? 8.2 : 4.2;
        t.rise = Math.max(0, t.rise - dt * dropSpeed);
        if (t.rise <= 0) {
          t.state = 'down';
          if (attract) continue;
        }
      }
    }

    targets = targets.filter((t) => t.state !== 'down');
  }

  function updateEffects(dt) {
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      p.life -= dt;
    }
    particles = particles.filter((p) => p.life > 0);

    for (const tr of tracers) tr.life -= dt;
    tracers = tracers.filter((tr) => tr.life > 0);

    for (const sw of shockwaves) {
      sw.life -= dt;
      const pct = 1 - sw.life / sw.maxLife;
      sw.r = sw.maxR * (1 - Math.pow(1 - pct, 3));
    }
    shockwaves = shockwaves.filter((sw) => sw.life > 0);

    for (const ft of floatingTexts) {
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      ft.life -= dt;
    }
    floatingTexts = floatingTexts.filter((ft) => ft.life > 0);

    for (const dc of decals) dc.life -= dt;
    decals = decals.filter((dc) => dc.life > 0);

    for (const sh of shells) {
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.vy += 760 * dt;
      sh.rot += sh.vrot * dt;
      sh.life -= dt;
    }
    shells = shells.filter((sh) => sh.life > 0);
  }

  // Rendering
  function render() {
    ctx.save();

    if (shakeMag > 0.2) {
      const sx = (Math.random() - 0.5) * shakeMag * 2;
      const sy = (Math.random() - 0.5) * shakeMag * 2;
      ctx.translate(sx, sy);
    }

    drawCyberRangeBackdrop();
    drawDecals();

    // Render lanes from back to front with barricades hiding rising targets
    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[i];
      drawLaneRail(lane);

      for (const t of targets) {
        if (t.laneIdx === i) drawTarget(t);
      }

      drawLaneBarricade(lane);
    }

    drawShockwaves();
    drawTracers();
    drawParticles();
    drawShells();
    drawFloatingTexts();

    if (mode === 'playing') {
      drawWeaponViewmodel();
      drawReticle();
    }

    // Overdrive border pulse in final 15 seconds
    if (mode === 'playing' && timeLeft <= 15) {
      const pulse = 0.25 + 0.25 * (0.5 + 0.5 * Math.sin(globalTime * 8));
      ctx.strokeStyle = `rgba(198, 40, 40, ${pulse})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, width - 6, height - 6);
    }

    ctx.restore();
  }

  function drawCyberRangeBackdrop() {
    // Pure crisp white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    // Subtle floating gold dust motes
    ctx.save();
    for (const d of ambientDust) {
      ctx.globalAlpha = d.alpha;
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawLaneRail(lane) {
    const y = lane.railY;
    ctx.save();
    ctx.strokeStyle = 'rgba(184, 134, 11, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    ctx.restore();
  }

  function drawLaneBarricade(lane) {
    const y = lane.railY;
    const h = lane.barricadeH;
    ctx.save();
    // Solid white cover bar so emerging targets appear cleanly from the rail line
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, y + 1, width, h);

    // Subtle gold top lip marking the rail edge
    ctx.strokeStyle = lane.glowColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y + 1);
    ctx.lineTo(width, y + 1);
    ctx.stroke();
    ctx.restore();
  }

  function drawTarget(t) {
    const g = getTargetGeometry(t);
    const { cx, cy, r, railY, bullseyeR, innerR } = g;

    ctx.save();

    // Clip below the rail lip so pop-ups emerge cleanly from inside the slot
    if (t.type !== 'bonus') {
      ctx.beginPath();
      ctx.rect(0, 0, width, railY + 2);
      ctx.clip();
    }

    // Wobble tilt on armor hit
    if (t.wobble > 0) {
      const tilt = Math.sin(t.wobble * 24) * 0.14 * t.wobble;
      ctx.translate(cx, railY);
      ctx.rotate(tilt);
      ctx.translate(-cx, -railY);
    }

    // Bonus zip disc golden trail
    if (t.type === 'bonus' && t.trail.length > 1) {
      for (let i = 0; i < t.trail.length; i++) {
        const pt = t.trail[i];
        const a = (i / t.trail.length) * 0.42;
        ctx.fillStyle = `rgba(244, 180, 0, ${a})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r * 0.45 * (i / t.trail.length), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stand/stem
    if (t.type !== 'bonus') {
      ctx.strokeStyle = t.type === 'civilian' ? 'rgba(15, 118, 110, 0.55)' : 'rgba(154, 109, 0, 0.65)';
      ctx.lineWidth = Math.max(4, r * 0.16);
      ctx.beginPath();
      ctx.moveTo(cx, railY + 4);
      ctx.lineTo(cx, cy + r * 0.4);
      ctx.stroke();

      // Base slider carriage
      ctx.fillStyle = t.type === 'civilian' ? '#0f766e' : '#8a6100';
      ctx.fillRect(cx - r * 0.42, railY - 6, r * 0.84, 8);
    }

    if (t.type === 'civilian') {
      drawCivilianCutout(cx, cy, r, t.hitFlash, t.wrongHit);
    } else if (t.type === 'armored') {
      drawArmoredTarget(cx, cy, r, innerR, bullseyeR, t.hp, t.maxHp, t.hitFlash);
    } else if (t.type === 'bonus') {
      drawBonusTarget(cx, cy, r, t.hitFlash);
    } else {
      drawHostileTarget(cx, cy, r, innerR, bullseyeR, t.hitFlash);
    }

    // Diegetic remaining-time arc for standing targets
    if (t.state === 'up' && t.type !== 'bonus') {
      const remain = Math.max(0, 1 - t.timer / t.life);
      ctx.strokeStyle =
        t.type === 'civilian' ? 'rgba(15, 118, 110, 0.45)' : remain < 0.28 ? '#c62828' : 'rgba(154, 109, 0, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, t.type === 'civilian' ? cy - r * 0.1 : cy, r + 6, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remain);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawHostileTarget(cx, cy, r, innerR, bullseyeR, hitFlash) {
    // Rich metallic gold target disc
    ctx.shadowColor = 'rgba(184, 134, 11, 0.42)';
    ctx.shadowBlur = 12;

    const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, '#ffe066');
    grad.addColorStop(0.5, '#e0a800');
    grad.addColorStop(1, '#9e6f00');

    ctx.fillStyle = hitFlash > 0.2 ? '#fff8d6' : grad;
    ctx.strokeStyle = '#7a5400';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;

    // Inner gleaming ring
    ctx.strokeStyle = 'rgba(255, 248, 214, 0.92)';
    ctx.lineWidth = Math.max(3, r * 0.14);
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.stroke();

    // Bullseye core
    ctx.fillStyle = '#fff9db';
    ctx.beginPath();
    ctx.arc(cx, cy, bullseyeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8a5d00';
    ctx.beginPath();
    ctx.arc(cx, cy, bullseyeR * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Precision crosshair ticks
    ctx.strokeStyle = 'rgba(122, 84, 0, 0.6)';
    ctx.lineWidth = 1.6;
    const tIn = r * 0.72;
    const tOut = r * 0.98;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * tIn, cy + Math.sin(a) * tIn);
      ctx.lineTo(cx + Math.cos(a) * tOut, cy + Math.sin(a) * tOut);
      ctx.stroke();
    }
  }

  function drawArmoredTarget(cx, cy, r, innerR, bullseyeR, hp, maxHp, hitFlash) {
    // Heavy antique-gold hexagon target
    ctx.shadowColor = 'rgba(122, 84, 0, 0.4)';
    ctx.shadowBlur = 12;

    const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    grad.addColorStop(0, hp === 1 ? '#ffd166' : '#f4c430');
    grad.addColorStop(0.55, '#b8860b');
    grad.addColorStop(1, '#5e3f00');

    ctx.fillStyle = hitFlash > 0.2 ? '#fff4c2' : grad;
    ctx.strokeStyle = hp === 1 ? '#a44a00' : '#4a3100';
    ctx.lineWidth = 3.5;

    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = cx + Math.cos(a) * (r * 1.06);
      const py = cy + Math.sin(a) * (r * 1.06);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Inner ring
    ctx.strokeStyle = 'rgba(255, 244, 194, 0.85)';
    ctx.lineWidth = Math.max(2.5, r * 0.13);
    ctx.beginPath();
    ctx.arc(cx, cy, innerR * 0.95, 0, Math.PI * 2);
    ctx.stroke();

    // Core
    ctx.fillStyle = hp === 1 ? '#ffe082' : '#fff8dc';
    ctx.beginPath();
    ctx.arc(cx, cy, bullseyeR * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Crack lines when damaged
    if (hp < maxHp) {
      ctx.strokeStyle = '#3b2400';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.55, cy - r * 0.55);
      ctx.lineTo(cx - r * 0.12, cy - r * 0.08);
      ctx.lineTo(cx + r * 0.2, cy + r * 0.15);
      ctx.lineTo(cx + r * 0.52, cy + r * 0.48);
      ctx.moveTo(cx - r * 0.12, cy - r * 0.08);
      ctx.lineTo(cx - r * 0.42, cy + r * 0.35);
      ctx.stroke();
    }

    // HP pips above target
    for (let i = 0; i < maxHp; i++) {
      const px = cx + (i - (maxHp - 1) / 2) * 14;
      const py = cy - r - 14;
      ctx.fillStyle = i < hp ? '#b8860b' : 'rgba(27, 29, 36, 0.18)';
      ctx.fillRect(px - 5, py - 3, 10, 5);
    }
  }

  function drawBonusTarget(cx, cy, r, hitFlash) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(globalTime * 2.5);
    ctx.shadowColor = 'rgba(244, 180, 0, 0.55)';
    ctx.shadowBlur = 14;

    const grad = ctx.createLinearGradient(-r, -r, r, r);
    grad.addColorStop(0, '#fff3a1');
    grad.addColorStop(0.5, '#f4b400');
    grad.addColorStop(1, '#b8860b');

    ctx.fillStyle = hitFlash > 0.2 ? '#ffffff' : grad;
    ctx.strokeStyle = '#7a5400';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 1.15, 0);
    ctx.lineTo(0, r * 1.15);
    ctx.lineTo(-r * 1.15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCivilianCutout(cx, cy, r, hitFlash, wrongHit) {
    const strokeCol = wrongHit || hitFlash > 0.25 ? '#c62828' : '#0f766e';
    const fillCol = wrongHit ? 'rgba(198, 40, 40, 0.22)' : '#d9f5f0';

    ctx.shadowColor = 'rgba(15, 118, 110, 0.2)';
    ctx.shadowBlur = 8;
    ctx.fillStyle = fillCol;
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 2.6;

    // Friendly hands-up silhouette torso
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.54, cy - r * 0.3, r * 1.08, r * 1.22, r * 0.22);
    ctx.fill();
    ctx.stroke();

    // Raised open arms (clear friendly posture)
    ctx.beginPath();
    ctx.roundRect(cx - r * 0.86, cy - r * 0.52, r * 0.28, r * 0.72, r * 0.14);
    ctx.roundRect(cx + r * 0.58, cy - r * 0.52, r * 0.28, r * 0.72, r * 0.14);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.72, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Friendly badge label
    ctx.fillStyle = wrongHit ? '#c62828' : '#0b4f4a';
    ctx.font = `700 ${Math.max(9, Math.round(r * 0.32))}px Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(wrongHit ? 'NO!' : 'CIV', cx, cy + r * 0.24);
  }

  function drawDecals() {
    for (const d of decals) {
      const a = Math.min(1, d.life / 1.5) * 0.55;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = '#05070e';
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = d.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r + 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTracers() {
    for (const tr of tracers) {
      const a = tr.life / tr.maxLife;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.strokeStyle = tr.color;
      ctx.shadowColor = tr.color;
      ctx.shadowBlur = tr.sniper ? 22 : 10;
      ctx.lineWidth = tr.width * (0.4 + 0.6 * a);
      ctx.beginPath();
      ctx.moveTo(tr.x1, tr.y1);
      ctx.lineTo(tr.x2, tr.y2);
      ctx.stroke();

      // White hot core for sniper rail
      if (tr.sniper) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2 * a;
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1);
        ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawShockwaves() {
    for (const sw of shockwaves) {
      const a = sw.life / sw.maxLife;
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 3 * a;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawShells() {
    for (const sh of shells) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sh.life / 0.75);
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.rot);
      ctx.fillStyle = '#d4a017';
      ctx.fillRect(-4, -2, 8, 4);
      ctx.strokeStyle = '#7a5400';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(-4, -2, 8, 4);
      ctx.restore();
    }
  }

  function drawFloatingTexts() {
    for (const ft of floatingTexts) {
      const a = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.font = `800 ${ft.size}px "Bahnschrift", "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(255, 255, 255, 0.9)';
      ctx.shadowBlur = 4;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  function drawWeaponViewmodel() {
    const w = WEAPONS[activeWeaponIdx];
    const ws = weaponStates[activeWeaponIdx];
    const baseX = width * 0.78 + (pointerX - width * 0.5) * 0.24;
    const reloadDip = ws.reloading ? Math.sin(ws.reloadProgress * Math.PI) * 76 : 0;
    const swapDip = swapAnim * 95;
    const baseY = height * 0.96 + (pointerY - height * 0.5) * 0.08 + recoilOffset * 0.9 + reloadDip + swapDip;
    const angle = -0.35 + (pointerY - height * 0.5) / height * 0.35 + (pointerX - width * 0.72) / width * 0.16;

    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.rotate(angle - (ws.reloading ? 0.38 : 0));

    // Sleek dark-slate & gold gun silhouette for high contrast on white
    ctx.fillStyle = '#20242e';
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.2)';
    ctx.shadowBlur = 10;

    if (w.id === 'pistol') {
      ctx.beginPath();
      ctx.roundRect(-84, -34, 126, 30, 5);
      ctx.roundRect(-24, -4, 34, 72, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = w.color;
      ctx.fillRect(-72, -23, 88, 5);
    } else if (w.id === 'smg') {
      ctx.beginPath();
      ctx.roundRect(-118, -38, 178, 38, 5);
      ctx.roundRect(-48, 0, 26, 74, 5);
      ctx.roundRect(12, 0, 30, 68, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = w.color;
      ctx.fillRect(-104, -24, 120, 6);
    } else {
      // Rail sniper barrel + scope
      ctx.beginPath();
      ctx.roundRect(-175, -24, 240, 26, 4);
      ctx.roundRect(-62, -52, 86, 22, 6);
      ctx.roundRect(22, 2, 34, 72, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = w.color;
      ctx.fillRect(-165, -14, 180, 5);
    }

    // Muzzle flash star
    if (muzzleFlash > 0.05) {
      const mx = w.id === 'sniper' ? -184 : w.id === 'smg' ? -128 : -94;
      const my = w.id === 'sniper' ? -12 : -20;
      const fr = (w.id === 'sniper' ? 56 : w.id === 'pistol' ? 32 : 24) * muzzleFlash;
      ctx.shadowColor = w.color;
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(mx, my, fr * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = w.color;
      ctx.globalAlpha = muzzleFlash * 0.7;
      ctx.beginPath();
      ctx.arc(mx, my, fr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawReticle() {
    const w = WEAPONS[activeWeaponIdx];
    const ws = weaponStates[activeWeaponIdx];
    const x = pointerX;
    const y = pointerY;

    ctx.save();

    // Subtle sniper laser beam hint from bottom-right barrel to reticle
    if (w.id === 'sniper' && !ws.reloading) {
      const mx = width * 0.72 + (pointerX - width * 0.5) * 0.28;
      const my = height * 0.88 + (pointerY - height * 0.5) * 0.12;
      ctx.strokeStyle = 'rgba(122, 84, 0, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 8]);
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const gap = 8 + spreadBloom * 1.15 + recoilOffset * 0.35;
    const len = w.id === 'sniper' ? 18 : w.id === 'smg' ? 11 : 10;

    ctx.translate(x, y);

    // Reload radial progress ring around crosshair
    if (ws.reloading) {
      ctx.strokeStyle = 'rgba(27, 29, 36, 0.18)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#c99300';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ws.reloadProgress);
      ctx.stroke();

      ctx.fillStyle = '#7a5400';
      ctx.font = '700 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('RELOAD', 0, 38);
    } else {
      // Diegetic mini ammo arc under reticle
      const ammoRatio = ws.ammo / w.mag;
      ctx.strokeStyle = ws.ammo === 0 ? '#c62828' : w.color;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 21, Math.PI * 0.2, Math.PI * 0.2 + Math.PI * 0.6 * ammoRatio);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Crosshair lines
    ctx.strokeStyle = w.color;
    ctx.lineWidth = 2.2;
    ctx.shadowBlur = 0;

    ctx.beginPath();
    ctx.moveTo(-gap - len, 0);
    ctx.lineTo(-gap, 0);
    ctx.moveTo(gap, 0);
    ctx.lineTo(gap + len, 0);
    ctx.moveTo(0, -gap - len);
    ctx.lineTo(0, -gap);
    ctx.moveTo(0, gap);
    ctx.lineTo(0, gap + len);
    ctx.stroke();

    if (w.id === 'sniper') {
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.stroke();
    } else if (w.id === 'smg') {
      ctx.beginPath();
      ctx.arc(0, 0, gap + 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Center dot (dark for crisp visibility on pure white)
    ctx.fillStyle = '#1b1d24';
    ctx.beginPath();
    ctx.arc(0, 0, w.id === 'sniper' ? 2.5 : 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Hitmarker diagonal ticks
    if (hitmarkerTimer > 0) {
      const col =
        hitmarkerType === 'civilian'
          ? '#c62828'
          : hitmarkerType === 'bullseye'
            ? '#7a5400'
            : hitmarkerType === 'armor'
              ? '#c98a00'
              : '#1b1d24';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.6;
      const hmIn = 6;
      const hmOut = hitmarkerType === 'bullseye' ? 18 : 14;
      ctx.beginPath();
      ctx.moveTo(-hmOut, -hmOut);
      ctx.lineTo(-hmIn, -hmIn);
      ctx.moveTo(hmOut, -hmOut);
      ctx.lineTo(hmIn, -hmIn);
      ctx.moveTo(-hmOut, hmOut);
      ctx.lineTo(-hmIn, hmIn);
      ctx.moveTo(hmOut, hmOut);
      ctx.lineTo(hmIn, hmIn);
      ctx.stroke();
    }

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
    lastFrameTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Event listeners
  window.addEventListener('resize', resize);

  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointerX = e.clientX - rect.left;
    pointerY = e.clientY - rect.top;
  });

  canvas.addEventListener('pointerdown', (e) => {
    sfx.unlock();
    const rect = canvas.getBoundingClientRect();
    pointerX = e.clientX - rect.left;
    pointerY = e.clientY - rect.top;

    if (mode !== 'playing') return;
    if (e.button === 2) {
      triggerReload();
      return;
    }
    if (e.button === 0) {
      mouseDown = true;
      tryFire();
    }
  });

  window.addEventListener('pointerup', (e) => {
    if (e.button === 0) mouseDown = false;
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('wheel', (e) => {
    if (mode !== 'playing') return;
    const delta = e.deltaY > 0 ? 1 : -1;
    const next = (activeWeaponIdx + delta + WEAPONS.length) % WEAPONS.length;
    switchWeapon(next);
  }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (!overlayAuth.classList.contains('hidden')) {
      if (e.key === 'Escape') closeAuthModal();
      return;
    }
    const k = e.key.toLowerCase();
    if (k === 'm') {
      toggleMute();
      return;
    }
    if (k === 'p' || k === 'escape') {
      if (mode === 'playing') pauseGame();
      else if (mode === 'paused') resumeGame();
      return;
    }
    if (mode === 'menu' && (k === 'enter' || k === ' ')) {
      e.preventDefault();
      startGame();
      return;
    }
    if (mode === 'gameover' && (k === 'enter' || k === ' ')) {
      e.preventDefault();
      startGame();
      return;
    }
    if (mode !== 'playing') return;

    if (k === '1') switchWeapon(0);
    else if (k === '2') switchWeapon(1);
    else if (k === '3') switchWeapon(2);
    else if (k === 'q') switchWeapon((activeWeaponIdx + 1) % WEAPONS.length);
    else if (k === 'r') triggerReload();
  });

  weaponButtons.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      sfx.unlock();
      const idx = parseInt(btn.dataset.weapon, 10);
      switchWeapon(idx);
    });
  });

  function toggleMute() {
    sfx.unlock();
    sfx.muted = !sfx.muted;
    iconSoundOn.classList.toggle('hidden', sfx.muted);
    iconSoundOff.classList.toggle('hidden', !sfx.muted);
  }

  btnStart.addEventListener('click', startGame);
  btnPlayAgain.addEventListener('click', startGame);

  btnModeNormal.addEventListener('click', () => {
    gameMode = 'normal';
    updateModeUI();
  });

  btnModeHigh.addEventListener('click', () => {
    if (highModeUnlocked) {
      gameMode = 'high';
      updateModeUI();
    } else {
      openAuthModal();
    }
  });

  btnAuthCancel.addEventListener('click', closeAuthModal);

  btnLogout.addEventListener('click', () => {
    highModeUnlocked = false;
    highUser = null;
    if (gameMode === 'high') gameMode = 'normal';
    updateModeUI();
  });

  authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    authErrorEl.classList.add('hidden');

    if (!sbClient) {
      showAuthError('Supabase is not configured yet. Add url and anonKey in supabase-config.js.');
      return;
    }

    const rawId = authIdInput.value.trim();
    const password = authPassInput.value;
    if (!rawId || !password) {
      showAuthError('Please enter your ID and password.');
      return;
    }

    btnAuthSubmit.disabled = true;
    btnAuthSubmit.textContent = 'VERIFYING...';
    try {
      const { data, error } = await sbClient.rpc('verify_high_mode_login', {
        p_id: rawId,
        p_password: password,
      });
      if (error) {
        showAuthError(error.message || 'Database check failed. Run supabase-setup.sql first.');
        return;
      }
      const row = Array.isArray(data) ? data[0] : data;
      if (!row || !row.allowed) {
        showAuthError('Invalid ID or password.');
        return;
      }

      highModeUnlocked = true;
      highUser = { id: row.player_id, password, label: row.player_id };
      const remoteBest = Number(row.best_high_score) || 0;
      if (remoteBest > highBestScore) {
        highBestScore = remoteBest;
        saveScore(HIGH_BEST_SCORE_KEY, highBestScore);
      }
      gameMode = 'high';
      updateModeUI();
      closeAuthModal();
    } catch {
      showAuthError('Unable to reach Supabase right now.');
    } finally {
      btnAuthSubmit.disabled = false;
      btnAuthSubmit.textContent = 'UNLOCK HIGH MODE';
    }
  });
  btnPause.addEventListener('click', (e) => {
    e.stopPropagation();
    pauseGame();
  });
  btnMute.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMute();
  });
  btnResume.addEventListener('click', resumeGame);
  btnRestartPause.addEventListener('click', startGame);
  btnMenuPause.addEventListener('click', goToMenu);
  btnMenuOver.addEventListener('click', goToMenu);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'playing') {
      pauseGame();
    }
  });

  // Boot
  resize();
  initWeaponStates();
  initSupabase();
  spawnTarget('hostile', 0, true);
  spawnTarget('armored', 1, true);
  spawnTarget('civilian', 2, true);
  requestAnimationFrame(loop);
})();
