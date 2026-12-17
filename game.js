'use strict';
// Fire Fox vs Ice Wolf: Frozen Siege. Desktop keyboard-only, no dependencies.
(() => {
  const canvas = document.getElementById('game');
  if (!canvas || !canvas.getContext) return;
  const g = canvas.getContext('2d');
  if (!g) return;
  const W = canvas.width, H = canvas.height;
  const shrine = { x: W / 2, y: H - 95 };
  const STORAGE_KEY = 'fireFoxVsIceWolf_scoreboard_v1';
  const MAX_SCORES = 5;
  const LEVELS = [
    { name: 'FROZEN AWAKENING', theme: 'The first frost spreads across the ancient battlefield.' },
    { name: 'CRYSTAL STORM', theme: 'Ice crystals descend through violent snowstorms.' },
    { name: 'FROZEN FORTRESS', theme: 'Ancient frozen defenses guard the path forward.' },
    { name: 'GLACIER VALLEY', theme: 'Towering glaciers surround a treacherous valley.' },
    { name: 'FROSTBITE PASS', theme: 'Bitter winds sweep through a narrow mountain passage.' },
    { name: 'THE FROZEN KINGDOM', theme: 'A kingdom lies buried beneath eternal snow.' },
    { name: 'SHIVERING WOODS', theme: 'Haunted trees conceal dangerous icy creatures.' },
    { name: 'FROSTFANG CANYON', theme: 'Jagged ice formations rise from a deadly canyon.' },
    { name: 'THE CRYSTAL LABYRINTH', theme: 'An ancient maze of glowing ice crystals.' },
    { name: 'BLIZZARD RIDGE', theme: 'Relentless blizzards cover the mountain peaks.' },
    { name: 'SHATTERED GLACIER', theme: 'A fractured glacier reveals ancient powers.' },
    { name: 'THE FROZEN ABYSS', theme: 'A dark abyss filled with supernatural frost.' },
    { name: "WINTER'S CURSE", theme: 'An ancient curse strengthens the enemy.' },
    { name: 'THE ICEBOUND CITADEL', theme: 'The fortified heart of the frozen empire.' },
    { name: 'ETERNAL FROST', theme: 'The coldest territory of the frozen wasteland.' },
    { name: "THE WOLF KING'S DOMAIN", theme: 'The forbidden territory of the Ice Wolf.' }
  ];
  const keys = new Set();
  let mode = 'menu', level = 0, wave = 0, lives = 3, score = 0;
  let aim = { x: W / 2, y: 320 }, enemies = [], shots = [], hazards = [], powerups = [], boss = null;
  let clock = 0, last = 0, nextWave = null, shootCooldown = 0, bossAttack = 0, bossBreath = 0;
  let rapidUntil = 0, twinUntil = 0, shieldActive = false, novaWave = null;
  let notice = '', noticeUntil = 0, muted = false, audioCtx = null;

  let scoreboard = loadScoreboard();
  let showMenuBoard = false;
  let playerName = '';
  let scoreSaved = false;
  let lastSavedId = null;

  function loadScoreboard() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .filter(item => item && typeof item.name === 'string' && typeof item.score === 'number')
        .map(item => ({
          id: item.id || String(Math.random()),
          name: item.name.slice(0, 14) || 'FOX',
          score: Math.max(0, Math.floor(item.score)),
          levelLabel: typeof item.levelLabel === 'string' ? item.levelLabel : 'LVL 1'
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_SCORES);
    } catch {
      return [];
    }
  }

  function persistScoreboard() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(scoreboard.slice(0, MAX_SCORES)));
    } catch {
      // Ignore storage quota or privacy-mode errors.
    }
  }

  function currentLevelLabel() {
    return level === LEVELS.length ? 'BOSS' : `LVL ${level + 1}`;
  }

  function submitScore() {
    if (scoreSaved) return;
    const cleanName = (playerName.trim() || 'FOX').slice(0, 14);
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      score: Math.max(0, Math.floor(score)),
      levelLabel: currentLevelLabel()
    };
    scoreboard = [...scoreboard, entry]
      .sort((a, b) => b.score - a.score)
      .slice(0, MAX_SCORES);
    lastSavedId = entry.id;
    scoreSaved = true;
    persistScoreboard();
  }

  function enterEndMode(nextMode) {
    mode = nextMode;
    notice = '';
    scoreSaved = false;
    lastSavedId = null;
  }

  const bg = new Image();
  let bgReady = false;
  bg.onload = () => { bgReady = true; };
  bg.onerror = () => { bgReady = false; };
  bg.src = './assets/background.png';

  const foxImg = new Image();
  let foxReady = false;
  foxImg.onload = () => { foxReady = true; };
  foxImg.onerror = () => { foxReady = false; };
  foxImg.src = './assets/fox-shrine.png';

  const wolfImg = new Image();
  let wolfReady = false;
  wolfImg.onload = () => { wolfReady = true; };
  wolfImg.onerror = () => { wolfReady = false; };
  wolfImg.src = './assets/ice-wolf.png';

  function unlockAudio() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!audioCtx) audioCtx = new AudioContext();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }
  function tone(freq, endFreq, duration, type = 'triangle', gainPeak = 0.08, delay = 0) {
    if (muted) return;
    const ctx = unlockAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }
  function playShoot() { tone(520, 210, 0.065, 'triangle', 0.055); }
  function playHit() { tone(340, 180, 0.05, 'sine', 0.045); }
  function playShatter() {
    tone(780, 1180, 0.08, 'sine', 0.06);
    tone(420, 140, 0.11, 'sawtooth', 0.035, 0.02);
  }
  function playPowerup() {
    tone(440, 554, 0.08, 'triangle', 0.07, 0);
    tone(554, 659, 0.08, 'triangle', 0.07, 0.06);
    tone(659, 880, 0.12, 'triangle', 0.08, 0.12);
  }
  function playNova() {
    tone(190, 65, 0.34, 'sawtooth', 0.07, 0);
    tone(620, 1320, 0.28, 'sine', 0.07, 0.04);
  }
  function playDamage() {
    tone(165, 58, 0.24, 'sawtooth', 0.09, 0);
    tone(110, 48, 0.26, 'square', 0.05, 0.04);
  }
  function playPhaseShift() {
    tone(220, 440, 0.14, 'sawtooth', 0.06, 0);
    tone(440, 660, 0.18, 'triangle', 0.07, 0.09);
  }
  function playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => tone(n, n * 1.02, 0.18, 'triangle', 0.08, idx * 0.1));
  }

  function difficulty(index, waveNumber) {
    return {
      waves: Math.min(6, 3 + Math.floor(index / 2)),
      count: Math.min(10, 3 + index + Math.floor((waveNumber - 1) / 2)),
      hp: Math.min(10, 1 + Math.floor(index / 2) + Math.floor((waveNumber - 1) / 3)),
      speed: Math.min(65, 19 + index * 5 + (waveNumber - 1) * 2)
    };
  }
  function getBossPhase(hp) {
    if (hp <= 30) return 3;
    if (hp <= 65) return 2;
    return 1;
  }
  function message(s, duration = 1.8) { notice = s; noticeUntil = clock + duration; }
  function reset() {
    keys.clear(); level = 0; wave = 0; lives = 3; score = 0; clock = 0;
    aim = { x: W / 2, y: 320 }; enemies = []; shots = []; hazards = []; powerups = [];
    boss = null; nextWave = null; shootCooldown = 0; bossBreath = 0; notice = '';
    rapidUntil = 0; twinUntil = 0; shieldActive = false; novaWave = null;
    scoreSaved = false; lastSavedId = null; showMenuBoard = false;
    startWave();
  }
  function startWave() {
    wave += 1;
    const cfg = difficulty(level, wave);
    enemies = []; shots = []; hazards = []; powerups = []; boss = null; nextWave = null;
    for (let i = 0; i < cfg.count; i++) {
      const col = i % 5, row = Math.floor(i / 5);
      enemies.push({ x: 80 + col * 95, y: 140 + row * 76, radius: 22,
        hp: cfg.hp, maxHp: cfg.hp, speed: cfg.speed, phase: i * 1.7 });
    }
    if (wave === 1) mode = 'intro';
    else { mode = 'playing'; message(`WAVE ${wave}/${cfg.waves}`, 1.6); }
  }
  function startBoss() {
    level = LEVELS.length; wave = 1;
    enemies = []; shots = []; hazards = []; powerups = []; nextWave = null;
    boss = { x: W / 2, y: 175, hp: 100, maxHp: 100, phase: 0, tier: 1, pulseRing: 0 };
    bossAttack = 2.2; bossBreath = 0; mode = 'bossIntro';
  }
  function spawnPowerup(x, y) {
    if (Math.random() > 0.45) return;
    const kinds = ['rapid', 'twin', 'ward', 'nova'];
    const type = kinds[Math.floor(Math.random() * kinds.length)];
    powerups.push({ x, y, vy: 82, r: 16, type, phase: Math.random() * Math.PI * 2 });
  }
  function triggerFoxfireNova() {
    const sparks = [];
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
      const distFactor = 0.65 + Math.random() * 0.45;
      const size = 3 + Math.random() * 4;
      sparks.push({ ang, distFactor, size });
    }
    novaWave = {
      x: shrine.x,
      y: shrine.y - 20,
      radius: 24,
      maxRadius: Math.max(W, H),
      spin: 0,
      sparks
    };
    hazards = [];
    playNova();
    for (const e of enemies) {
      if (e.dead) continue;
      e.hp -= 2;
      score += 20;
      if (e.hp <= 0) {
        e.dead = true;
        score += 40;
      }
    }
    enemies = enemies.filter(e => !e.dead);
    if (boss) {
      boss.hp = Math.max(0, boss.hp - 6);
      score += 50;
      if (boss.hp <= 0) {
        boss = null;
        score += 1000;
        playVictory();
        enterEndMode('win');
      }
    }
    message('FOXFIRE NOVA! SCREEN CLEARED', 1.7);
  }
  function collectPowerup(type) {
    score += 30;
    if (type === 'nova') {
      triggerFoxfireNova();
      return;
    }
    playPowerup();
    if (type === 'rapid') {
      rapidUntil = clock + 10;
      message('RAPID EMBER ACTIVE! 2x FIRE RATE', 1.7);
    } else if (type === 'twin') {
      twinUntil = clock + 10;
      message('TWIN FOXFIRE ACTIVE! DOUBLE SHOTS', 1.7);
    } else if (type === 'ward') {
      if (lives < 5) {
        lives += 1;
        message('SHRINE WARD! +1 LIFE', 1.7);
      } else {
        shieldActive = true;
        message('SHRINE WARD! HIT SHIELD ACTIVE', 1.7);
      }
    }
  }
  function damage() {
    playDamage();
    if (shieldActive) {
      shieldActive = false;
      message('SHIELD ABSORBED HIT!', 1.4);
      return;
    }
    lives = Math.max(0, lives - 1);
    if (!lives) enterEndMode('gameover');
    else message('SHRINE HIT! -1 LIFE', 1.4);
  }
  function createShot(x, y, angleOffset = 0, isTwin = false) {
    const baseAngle = Math.atan2(aim.y - y, aim.x - x) + angleOffset;
    shots.push({
      x,
      y,
      px: x,
      py: y,
      vx: Math.cos(baseAngle) * 700,
      vy: Math.sin(baseAngle) * 700,
      radius: isTwin ? 8 : 7,
      twin: isTwin
    });
  }
  function fire() {
    const originY = shrine.y - 22;
    const hasTwin = clock < twinUntil;
    if (hasTwin) {
      createShot(shrine.x - 16, originY, -0.06, true);
      createShot(shrine.x + 16, originY, 0.06, true);
    } else {
      createShot(shrine.x, originY, 0, false);
    }
    playShoot();
    shootCooldown = clock < rapidUntil ? 0.06 : 0.12;
  }
  function spawnBossPattern(tier) {
    const originY = boss.y + 74;
    if (tier === 1) {
      hazards.push({ x: boss.x, y: originY, vx: 0, vy: 175 });
    } else if (tier === 2) {
      hazards.push({ x: boss.x - 26, y: originY, vx: -42, vy: 195 });
      hazards.push({ x: boss.x + 26, y: originY, vx: 42, vy: 195 });
    } else {
      hazards.push({ x: boss.x, y: originY, vx: 0, vy: 230 });
      hazards.push({ x: boss.x - 36, y: originY - 6, vx: -75, vy: 210 });
      hazards.push({ x: boss.x + 36, y: originY - 6, vx: 75, vy: 210 });
    }
  }
  // Segment-circle intersection prevents fast bullets from passing through targets.
  function intersects(s, target, radius) {
    const dx = s.x - s.px, dy = s.y - s.py;
    const lengthSq = dx * dx + dy * dy;
    const amount = lengthSq ? Math.max(0, Math.min(1,
      ((target.x - s.px) * dx + (target.y - s.py) * dy) / lengthSq)) : 0;
    const x = s.px + amount * dx - target.x;
    const y = s.py + amount * dy - target.y;
    return x * x + y * y <= radius * radius;
  }
  function update(dt) {
    if (mode !== 'playing') return;
    clock += dt;
    if (bossBreath > 0) bossBreath = Math.max(0, bossBreath - dt);
    if (novaWave) {
      novaWave.radius += 1350 * dt;
      novaWave.spin += 3.5 * dt;
      if (novaWave.radius >= novaWave.maxRadius) novaWave = null;
    }
    const step = 360 * dt;
    if (keys.has('ArrowLeft')) aim.x -= step;
    if (keys.has('ArrowRight')) aim.x += step;
    if (keys.has('ArrowUp')) aim.y -= step;
    if (keys.has('ArrowDown')) aim.y += step;
    aim.x = Math.max(24, Math.min(W - 24, aim.x));
    aim.y = Math.max(84, Math.min(shrine.y - 90, aim.y));
    shootCooldown -= dt;
    if (keys.has('Space') && shootCooldown <= 0) fire();

    for (const s of shots) {
      s.px = s.x; s.py = s.y;
      s.x += s.vx * dt; s.y += s.vy * dt;
    }
    for (const e of enemies) {
      e.phase += dt;
      e.x += Math.sin(e.phase * 1.7) * 18 * dt;
      e.y += e.speed * dt;
      if (e.y + e.radius >= shrine.y - 27) {
        e.dead = true;
        damage();
        if (mode !== 'playing') break;
      }
    }
    if (mode !== 'playing') return;

    for (const s of shots) {
      if (s.dead) continue;
      for (const p of powerups) {
        if (!p.collected && intersects(s, p, p.r + s.radius + 14)) {
          s.dead = true;
          p.collected = true;
          collectPowerup(p.type);
          break;
        }
      }
      if (mode !== 'playing') break;
      if (s.dead) continue;
      for (const e of enemies) {
        if (!e.dead && intersects(s, e, e.radius + s.radius)) {
          s.dead = true; e.hp -= 1; score += 10;
          if (e.hp <= 0) {
            e.dead = true; score += 40;
            playShatter();
            spawnPowerup(e.x, e.y);
          } else {
            playHit();
          }
          break;
        }
      }
      if (!s.dead && boss && intersects(s, boss, 67 + s.radius)) {
        s.dead = true; boss.hp--; score += 10;
        playHit();
        const nextTier = getBossPhase(boss.hp);
        if (boss.hp > 0 && nextTier > boss.tier) {
          boss.tier = nextTier;
          boss.pulseRing = 12;
          playPhaseShift();
          message(
            nextTier === 2
              ? 'PHASE 2! TWIN FANG BARRAGE'
              : 'PHASE 3! BLIZZARD FRENZY',
            1.8
          );
        }
        if (boss.hp % 15 === 0 && boss.hp > 0) spawnPowerup(boss.x, boss.y + 40);
        if (boss.hp <= 0) {
          boss = null; score += 1000;
          playVictory();
          enterEndMode('win');
          break;
        }
      }
      if (!s.dead) {
        for (const h of hazards) {
          if (!h.dead && intersects(s, h, 20)) {
            h.dead = true; s.dead = true; score += 20;
            playShatter();
            break;
          }
        }
      }
    }
    powerups = powerups.filter(p => !p.collected);
    if (mode !== 'playing') return;
    enemies = enemies.filter(e => !e.dead);
    shots = shots.filter(s => !s.dead && s.x > -15 && s.x < W + 15 && s.y > -15 && s.y < H + 15);

    for (const p of powerups) {
      if (p.collected) continue;
      p.phase += dt * 4;
      p.y += p.vy * dt;
      const inShrineX = Math.abs(p.x - shrine.x) <= 92 + p.r;
      const inShrineY = p.y + p.r >= shrine.y - 95 && p.y - p.r <= shrine.y + 56;
      if (inShrineX && inShrineY) {
        p.collected = true;
        collectPowerup(p.type);
      } else if (p.y - p.r > H) {
        p.collected = true;
      }
    }
    powerups = powerups.filter(p => !p.collected);

    if (boss) {
      const tier = getBossPhase(boss.hp);
      boss.tier = tier;
      if (boss.pulseRing > 0) boss.pulseRing += 260 * dt;
      if (boss.pulseRing > 130) boss.pulseRing = 0;

      const swaySpeed = tier === 3 ? 1.65 : tier === 2 ? 1.15 : 0.85;
      const swayRange = tier === 3 ? 175 : 150;
      boss.phase += dt;
      boss.x = W / 2 + Math.sin(boss.phase * swaySpeed) * swayRange;

      bossAttack -= dt;
      if (bossAttack <= 0) {
        spawnBossPattern(tier);
        bossBreath = 0.42;
        bossAttack = tier === 3 ? 1.45 : tier === 2 ? 2.0 : 2.6;
      }
    }
    for (const h of hazards) {
      if (h.dead) continue;
      h.x += (h.vx || 0) * dt;
      h.y += h.vy * dt;
      if (h.x < 16 || h.x > W - 16) {
        h.vx = -(h.vx || 0);
        h.x = Math.max(16, Math.min(W - 16, h.x));
      }
      if (h.y >= shrine.y - 8) {
        h.dead = true;
        if (Math.abs(h.x - shrine.x) < 43) damage();
        if (mode !== 'playing') break;
      }
    }
    if (mode !== 'playing') return;
    hazards = hazards.filter(h => !h.dead && h.y <= H + 20);
    if (level < LEVELS.length && enemies.length === 0) {
      if (nextWave === null) nextWave = clock + 1.1;
      if (clock >= nextWave) {
        const cfg = difficulty(level, wave);
        if (wave < cfg.waves) startWave();
        else if (level < LEVELS.length - 1) {
          level++; wave = 0; lives = Math.min(5, lives + 1); startWave();
        } else startBoss();
      }
    }
  }
  function text(value, x, y, size = 20, color = '#fff', align = 'center') {
    g.fillStyle = color; g.font = `bold ${size}px Arial, sans-serif`;
    g.textAlign = align; g.fillText(value, x, y);
  }
  function background() {
    if (bgReady && bg.width && bg.height) {
      const scale = Math.max(W / bg.width, H / bg.height);
      const w = bg.width * scale, h = bg.height * scale;
      g.drawImage(bg, (W - w) / 2, (H - h) / 2, w, h);
    } else {
      const gradient = g.createLinearGradient(0, H, W, 0);
      gradient.addColorStop(0, '#6b200c'); gradient.addColorStop(0.48, '#182b42');
      gradient.addColorStop(1, '#0a79af');
      g.fillStyle = gradient; g.fillRect(0, 0, W, H);
    }
    g.fillStyle = 'rgba(2,10,22,.56)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(180,229,255,.09)'; g.lineWidth = 1;
    for (let x = 40; x < W; x += 60) {
      g.beginPath(); g.moveTo(x, 78); g.lineTo(x, 835); g.stroke();
    }
  }
  function crystal(x, y, r, color) {
    const topY = y - r * 1.06;
    const botY = y + r * 1.06;
    const upperW = r * 0.82;
    const lowerW = r * 0.64;
    const midY = y - r * 0.08;
    const lowerMidY = y + r * 0.62;

    g.save();

    if (r >= 16) {
      const glow = g.createRadialGradient(x, y, r * 0.2, x, y, r * 1.35);
      glow.addColorStop(0, 'rgba(164, 240, 255, 0.24)');
      glow.addColorStop(1, 'rgba(164, 240, 255, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(x, y, r * 1.35, 0, Math.PI * 2);
      g.fill();
    }

    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x, topY);
    g.lineTo(x - upperW, midY);
    g.lineTo(x - lowerW, lowerMidY);
    g.lineTo(x, botY);
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(7, 26, 52, 0.28)';
    g.beginPath();
    g.moveTo(x, topY);
    g.lineTo(x + upperW, midY);
    g.lineTo(x + lowerW, lowerMidY);
    g.lineTo(x, botY);
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(224, 252, 255, 0.22)';
    g.beginPath();
    g.moveTo(x, topY + r * 0.14);
    g.lineTo(x - upperW * 0.68, midY);
    g.lineTo(x, y + r * 0.22);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(225, 252, 255, 0.45)';
    g.lineWidth = Math.max(1, r * 0.05);
    g.beginPath();
    g.moveTo(x, topY);
    g.lineTo(x, botY);
    g.moveTo(x - upperW, midY);
    g.lineTo(x, y + r * 0.22);
    g.lineTo(x + upperW, midY);
    g.stroke();

    g.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    g.lineWidth = Math.max(1.2, r * 0.07);
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x - upperW * 0.46, midY - r * 0.25);
    g.lineTo(x - upperW * 0.24, midY + r * 0.35);
    g.stroke();

    g.strokeStyle = '#e8fcff';
    g.lineWidth = r >= 40 ? 2.5 : 1.8;
    g.beginPath();
    g.moveTo(x, topY);
    g.lineTo(x + upperW, midY);
    g.lineTo(x + lowerW, lowerMidY);
    g.lineTo(x, botY);
    g.lineTo(x - lowerW, lowerMidY);
    g.lineTo(x - upperW, midY);
    g.closePath();
    g.stroke();

    g.restore();
  }
  function drawPowerups() {
    for (const p of powerups) {
      if (p.collected) continue;
      const palette = p.type === 'rapid'
        ? { fill: '#ff7b1c', halo: 'rgba(255, 123, 28, 0.35)', label: 'R' }
        : p.type === 'twin'
        ? { fill: '#ffbe3b', halo: 'rgba(255, 190, 59, 0.35)', label: 'T' }
        : p.type === 'ward'
        ? { fill: '#4ce09b', halo: 'rgba(76, 224, 155, 0.35)', label: 'W' }
        : { fill: '#e86bff', halo: 'rgba(232, 107, 255, 0.38)', label: 'N' };

      const pulse = 1 + Math.sin(p.phase) * 0.14;
      g.save();

      g.fillStyle = palette.halo;
      g.beginPath();
      g.arc(p.x, p.y, p.r * 1.55 * pulse, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = palette.fill;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      text(palette.label, p.x, p.y + 5, 15, '#141923');
      g.restore();
    }
  }
  function drawNovaWave() {
    if (!novaWave) return;
    const progress = Math.min(1, novaWave.radius / novaWave.maxRadius);
    const alpha = Math.max(0, 1 - progress);
    const { x, y, radius, spin, sparks } = novaWave;

    g.save();

    const glow = g.createRadialGradient(x, y, Math.max(6, radius * 0.12), x, y, Math.max(40, radius * 1.05));
    glow.addColorStop(0, `rgba(255, 240, 175, ${alpha * 0.55})`);
    glow.addColorStop(0.45, `rgba(255, 132, 54, ${alpha * 0.36})`);
    glow.addColorStop(0.8, `rgba(232, 107, 255, ${alpha * 0.24})`);
    glow.addColorStop(1, 'rgba(232, 107, 255, 0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, Math.max(40, radius * 1.05), 0, Math.PI * 2);
    g.fill();

    const spikes = 12;
    g.fillStyle = `rgba(255, 178, 72, ${alpha * 0.55})`;
    g.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = spin + (i * Math.PI) / spikes;
      const r = i % 2 === 0 ? radius * 0.94 : Math.max(12, radius * 0.62);
      const px = x + Math.cos(ang) * r;
      const py = y + Math.sin(ang) * r;
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();

    g.strokeStyle = `rgba(255, 204, 102, ${alpha * 0.95})`;
    g.lineWidth = 8;
    g.beginPath();
    g.arc(x, y, radius, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = `rgba(255, 110, 215, ${alpha * 0.85})`;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, Math.max(0, radius - 22), 0, Math.PI * 2);
    g.stroke();

    for (const sp of sparks) {
      const dist = radius * sp.distFactor;
      const sx = x + Math.cos(sp.ang + spin * 0.35) * dist;
      const sy = y + Math.sin(sp.ang + spin * 0.35) * dist;
      g.fillStyle = `rgba(255, 232, 150, ${alpha})`;
      g.beginPath();
      g.arc(sx, sy, sp.size, 0, Math.PI * 2);
      g.fill();
    }

    g.restore();
  }
  function drawPowerupVisuals(x, y) {
    const hasRapid = clock < rapidUntil;
    const hasTwin = clock < twinUntil;
    const t = clock * 7;

    if (hasRapid) {
      g.save();
      g.strokeStyle = 'rgba(255, 125, 36, 0.85)';
      g.lineWidth = 3;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.arc(x, y - 16, 86 + Math.sin(t) * 2, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);

      for (let i = 0; i < 4; i++) {
        const ang = t + (i * Math.PI) / 2;
        const sx = x + Math.cos(ang) * 86;
        const sy = y - 16 + Math.sin(ang) * 86;
        g.fillStyle = '#ff9e3d';
        g.beginPath();
        g.arc(sx, sy, 4.5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    if (hasTwin) {
      g.save();
      for (const side of [-1, 1]) {
        const fx = x + side * 96;
        const fy = y - 18 + Math.sin(t + side) * 4;
        g.fillStyle = '#ffbe3b';
        g.strokeStyle = '#fff2be';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(fx, fy - 12);
        g.lineTo(fx + 8, fy);
        g.lineTo(fx, fy + 10);
        g.lineTo(fx - 8, fy);
        g.closePath();
        g.fill();
        g.stroke();
      }
      g.restore();
    }

    if (shieldActive) {
      g.save();
      g.strokeStyle = '#6ef2be';
      g.fillStyle = 'rgba(110, 242, 190, 0.10)';
      g.lineWidth = 3.5;
      g.beginPath();
      g.arc(x, y - 12, 102, Math.PI * 1.04, Math.PI * 1.96);
      g.stroke();
      g.beginPath();
      g.arc(x, y - 12, 102, Math.PI * 1.04, Math.PI * 1.96);
      g.lineTo(x + 102, y + 48);
      g.lineTo(x - 102, y + 48);
      g.closePath();
      g.fill();
      g.restore();
    }
  }
  function drawActiveBuffBar() {
    if (mode === 'menu') return;
    const pills = [];
    if (clock < rapidUntil) pills.push({ label: `RAPID ${(rapidUntil - clock).toFixed(1)}s`, color: '#ff9436' });
    if (clock < twinUntil) pills.push({ label: `TWIN ${(twinUntil - clock).toFixed(1)}s`, color: '#ffd15c' });
    if (shieldActive) pills.push({ label: 'SHIELD ON', color: '#6ef2be' });
    if (!pills.length) return;

    const barW = Math.min(W - 36, pills.length * 145 + 16);
    const barX = (W - barW) / 2;
    const barY = 74;

    g.save();
    g.fillStyle = 'rgba(6, 18, 36, 0.85)';
    g.strokeStyle = 'rgba(255, 214, 120, 0.55)';
    g.lineWidth = 1.5;
    g.fillRect(barX, barY, barW, 28);
    g.strokeRect(barX, barY, barW, 28);

    const step = barW / pills.length;
    pills.forEach((p, idx) => {
      text(p.label, barX + step * (idx + 0.5), barY + 19, 13, p.color);
    });
    g.restore();
  }
  function drawFox() {
    const x = shrine.x;
    const y = shrine.y;

    if (foxReady && foxImg.width && foxImg.height) {
      g.save();
      g.fillStyle = 'rgba(0, 0, 0, 0.35)';
      g.beginPath();
      g.ellipse(x, y + 53, 96, 10, 0, 0, Math.PI * 2);
      g.fill();
      g.drawImage(foxImg, x - 96, y - 102, 192, 156);
      g.restore();
      drawPowerupVisuals(x, y);
      return;
    }

    const time = performance.now() * 0.008;
    const pulse = 0.85 + Math.sin(time * 0.8) * 0.15;

    g.save();
    g.fillStyle = 'rgba(0, 0, 0, 0.35)';
    g.beginPath();
    g.ellipse(x, y + 53, 96, 10, 0, 0, Math.PI * 2);
    g.fill();

    const aura = g.createRadialGradient(x, y - 16, 8, x, y - 16, 76);
    aura.addColorStop(0, `rgba(255, 156, 56, ${0.24 * pulse})`);
    aura.addColorStop(1, 'rgba(255, 156, 56, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(x, y - 16, 76, 0, Math.PI * 2);
    g.fill();
    g.restore();

    g.fillStyle = '#24303b';
    g.fillRect(x - 78, y + 18, 156, 24);

    g.fillStyle = '#394958';
    g.fillRect(x - 88, y + 40, 176, 12);

    g.fillStyle = '#d99832';
    g.fillRect(x - 78, y + 18, 156, 4);

    g.fillStyle = '#a92d18';
    g.fillRect(x - 66, y - 62, 16, 82);
    g.fillRect(x + 50, y - 62, 16, 82);

    g.fillStyle = '#7e1e10';
    g.fillRect(x - 55, y - 62, 5, 82);
    g.fillRect(x + 61, y - 62, 5, 82);

    g.fillStyle = '#e8a843';
    g.fillRect(x - 69, y - 57, 22, 6);
    g.fillRect(x + 47, y - 57, 22, 6);

    g.fillStyle = '#731b12';
    g.fillRect(x - 81, y - 78, 162, 17);

    g.fillStyle = '#9c281a';
    g.fillRect(x - 81, y - 78, 162, 3);

    g.fillStyle = '#b8371c';
    g.beginPath();
    g.moveTo(x - 90, y - 78);
    g.lineTo(x, y - 102);
    g.lineTo(x + 90, y - 78);
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(20, 8, 6, 0.22)';
    g.beginPath();
    g.moveTo(x, y - 102);
    g.lineTo(x + 90, y - 78);
    g.lineTo(x, y - 78);
    g.closePath();
    g.fill();

    g.strokeStyle = '#ffbc53';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(x - 90, y - 78);
    g.lineTo(x, y - 102);
    g.lineTo(x + 90, y - 78);
    g.stroke();

    g.fillStyle = '#4c2520';
    g.fillRect(x - 39, y - 10, 78, 29);

    g.fillStyle = '#331714';
    g.fillRect(x + 24, y - 10, 15, 29);

    g.fillStyle = 'rgba(255, 178, 72, 0.25)';
    g.beginPath();
    g.arc(x, y + 3, 18, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#f07820';

    g.beginPath();
    g.moveTo(x - 27, y - 7);
    g.lineTo(x - 23, y - 44);
    g.lineTo(x - 5, y - 19);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(x + 27, y - 7);
    g.lineTo(x + 23, y - 44);
    g.lineTo(x + 5, y - 19);
    g.closePath();
    g.fill();

    g.fillStyle = '#ffd185';
    g.beginPath();
    g.moveTo(x - 22, y - 11);
    g.lineTo(x - 20, y - 35);
    g.lineTo(x - 9, y - 18);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(x + 22, y - 11);
    g.lineTo(x + 20, y - 35);
    g.lineTo(x + 9, y - 18);
    g.closePath();
    g.fill();

    g.fillStyle = '#ff922b';
    g.beginPath();
    g.moveTo(x - 31, y - 16);
    g.lineTo(x, y - 31);
    g.lineTo(x + 31, y - 16);
    g.lineTo(x + 19, y + 8);
    g.lineTo(x, y + 18);
    g.lineTo(x - 19, y + 8);
    g.closePath();
    g.fill();

    g.fillStyle = 'rgba(56, 20, 8, 0.16)';
    g.beginPath();
    g.moveTo(x + 4, y - 29);
    g.lineTo(x + 31, y - 16);
    g.lineTo(x + 19, y + 8);
    g.lineTo(x, y + 18);
    g.lineTo(x + 6, y);
    g.closePath();
    g.fill();

    g.fillStyle = '#fff0d4';
    g.beginPath();
    g.moveTo(x - 25, y - 1);
    g.lineTo(x, y + 18);
    g.lineTo(x + 25, y - 1);
    g.lineTo(x + 7, y - 8);
    g.lineTo(x, y + 4);
    g.lineTo(x - 7, y - 8);
    g.closePath();
    g.fill();

    g.fillStyle = '#17120d';
    g.fillRect(x - 18, y - 13, 9, 5);
    g.fillRect(x + 9, y - 13, 9, 5);

    g.fillStyle = '#ffb347';
    g.fillRect(x - 16, y - 12, 5, 2);
    g.fillRect(x + 11, y - 12, 5, 2);

    g.fillStyle = '#fff7df';
    g.fillRect(x - 16, y - 13, 2, 2);
    g.fillRect(x + 11, y - 13, 2, 2);

    g.fillStyle = '#38201b';
    g.beginPath();
    g.arc(x, y + 8, 4.5, 0, Math.PI * 2);
    g.fill();

    for (let i = 0; i < 2; i++) {
      const offset = i === 0 ? -74 : 74;
      const bx = x + offset;
      const sway = Math.sin(time + i * 1.7) * 2.2;
      const tipLift = Math.cos(time * 1.4 + i) * 2.5;

      g.fillStyle = '#414955';
      g.fillRect(bx - 12, y + 1, 24, 22);

      g.fillStyle = '#2d333c';
      g.fillRect(bx + 5, y + 1, 7, 22);

      g.fillStyle = '#a74b20';
      g.fillRect(bx - 17, y - 5, 34, 9);

      g.fillStyle = '#ff7518';
      g.beginPath();
      g.moveTo(bx - 11, y - 5);
      g.lineTo(bx - 2 + sway * 0.6, y - 30 - tipLift);
      g.lineTo(bx + 2, y - 20);
      g.lineTo(bx + 10 + sway, y - 34 + tipLift * 0.7);
      g.lineTo(bx + 12, y - 5);
      g.closePath();
      g.fill();

      g.fillStyle = '#ffd65c';
      g.beginPath();
      g.moveTo(bx - 5, y - 5);
      g.lineTo(bx + sway * 0.5, y - 23 - tipLift * 0.6);
      g.lineTo(bx + 6, y - 5);
      g.closePath();
      g.fill();
    }

    drawPowerupVisuals(x, y);

    g.fillStyle = '#241a19';
    g.fillRect(x - 37, y + 27, 74, 20);

    g.strokeStyle = '#d99832';
    g.lineWidth = 2;
    g.strokeRect(x - 37, y + 27, 74, 20);

    text('FIRE FOX', x, y + 42, 12, '#ffd68a');
  }
  function drawBossBar() {
    const tier = getBossPhase(boss.hp);
    const phaseLabel = tier === 3 ? 'PHASE 3 · BLIZZARD' : tier === 2 ? 'PHASE 2 · TWIN FANGS' : 'PHASE 1 · FROST';
    g.fillStyle = '#102b4d'; g.fillRect(90, 93, 360, 18);
    g.fillStyle = tier === 3 ? '#7cf2ff' : tier === 2 ? '#4ad8ff' : '#2db8f5';
    g.fillRect(90, 93, 360 * boss.hp / boss.maxHp, 18);
    g.strokeStyle = '#f3fdff'; g.strokeRect(90, 93, 360, 18);
    text(`BOSS ${boss.hp}/100 · ${phaseLabel}`, W / 2, 85, 14, '#d8faff');
  }
  function drawBoss() {
    if (!boss) return;
    const tier = getBossPhase(boss.hp);
    const windup = bossAttack > 0 && bossAttack < 0.42 ? (0.42 - bossAttack) / 0.42 : 0;
    const lunge = bossBreath > 0 ? Math.sin((bossBreath / 0.42) * Math.PI) * 14 : windup * 8;
    const x = boss.x;
    const y = boss.y + lunge;

    if (boss.pulseRing > 0) {
      g.save();
      g.strokeStyle = `rgba(140, 240, 255, ${Math.max(0, 1 - boss.pulseRing / 130)})`;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(boss.x, boss.y, boss.pulseRing, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    if (wolfReady && wolfImg.width && wolfImg.height) {
      g.save();
      if (tier === 3) {
        g.strokeStyle = 'rgba(130, 245, 255, 0.65)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(x, y - 8, 92 + Math.sin(boss.phase * 10) * 4, 0, Math.PI * 2);
        g.stroke();
      }
      if (bossBreath > 0) {
        const progress = 1 - bossBreath / 0.42;
        g.strokeStyle = `rgba(168, 244, 255, ${(1 - progress) * 0.85})`;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(x, y + 48, 18 + progress * 44, Math.PI * 0.15, Math.PI * 0.85);
        g.stroke();
      }
      g.drawImage(wolfImg, x - 95, y - 105, 190, 190);
      g.restore();
      text('ICE WOLF', boss.x, boss.y + 95, 17);
      drawBossBar();
      return;
    }

    const breathPulse = Math.sin(boss.phase * (tier === 3 ? 9 : 5.2)) * 3;
    const pulse = 0.85 + Math.sin(boss.phase * 4.2) * 0.15 + windup * 0.25;

    g.save();

    if (bossBreath > 0) {
      const progress = 1 - bossBreath / 0.42;
      g.strokeStyle = `rgba(168, 244, 255, ${(1 - progress) * 0.85})`;
      g.lineWidth = 4;
      g.beginPath();
      g.arc(x, y + 48, 18 + progress * 44, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
    }

    const frostAura = g.createRadialGradient(x, y - 10, 18, x, y - 10, 125 + breathPulse);
    frostAura.addColorStop(0, `rgba(${tier === 3 ? '155, 245, 255' : '92, 224, 255'}, ${0.32 * pulse})`);
    frostAura.addColorStop(1, 'rgba(92, 224, 255, 0)');
    g.fillStyle = frostAura;
    g.beginPath();
    g.arc(x, y - 10, 125 + breathPulse, 0, Math.PI * 2);
    g.fill();

    g.fillStyle = '#3898e8';
    g.beginPath();
    g.moveTo(x - 56, y - 34);
    g.lineTo(x - 86, y - 112);
    g.lineTo(x - 28, y - 78);
    g.lineTo(x - 10, y - 56);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(x + 56, y - 34);
    g.lineTo(x + 86, y - 112);
    g.lineTo(x + 28, y - 78);
    g.lineTo(x + 10, y - 56);
    g.closePath();
    g.fill();

    g.fillStyle = '#c8f5ff';
    g.beginPath();
    g.moveTo(x - 52, y - 42);
    g.lineTo(x - 76, y - 98);
    g.lineTo(x - 24, y - 62);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(x + 52, y - 42);
    g.lineTo(x + 76, y - 98);
    g.lineTo(x + 24, y - 62);
    g.closePath();
    g.fill();

    crystal(x, y, 66, tier === 3 ? '#1e6ab5' : '#287ecc');

    g.fillStyle = '#8be8ff';
    g.beginPath();
    g.moveTo(x - 62, y - 12);
    g.lineTo(x - 88, y + 6);
    g.lineTo(x - 54, y + 24);
    g.lineTo(x - 70, y + 42);
    g.lineTo(x - 36, y + 54);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(x + 62, y - 12);
    g.lineTo(x + 88, y + 6);
    g.lineTo(x + 54, y + 24);
    g.lineTo(x + 70, y + 42);
    g.lineTo(x + 36, y + 54);
    g.closePath();
    g.fill();

    g.fillStyle = '#d9f8ff';
    g.beginPath();
    g.moveTo(x - 24, y + 6);
    g.lineTo(x, y - 6);
    g.lineTo(x + 24, y + 6);
    g.lineTo(x + 14, y + 42);
    g.lineTo(x, y + 56);
    g.lineTo(x - 14, y + 42);
    g.closePath();
    g.fill();

    g.fillStyle = '#07223d';
    g.beginPath();
    g.moveTo(x - 38, y - 16);
    g.lineTo(x - 10, y - 11);
    g.lineTo(x - 14, y - 2);
    g.lineTo(x - 36, y - 5);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(x + 38, y - 16);
    g.lineTo(x + 10, y - 11);
    g.lineTo(x + 14, y - 2);
    g.lineTo(x + 36, y - 5);
    g.closePath();
    g.fill();

    g.fillStyle = '#7cf2ff';
    g.fillRect(x - 33, y - 13, 18, 6);
    g.fillRect(x + 15, y - 13, 18, 6);

    g.fillStyle = '#ffffff';
    g.fillRect(x - 26, y - 13, 5, 6);
    g.fillRect(x + 21, y - 13, 5, 6);

    g.fillStyle = '#123254';
    g.beginPath();
    g.moveTo(x - 11, y + 24);
    g.lineTo(x + 11, y + 24);
    g.lineTo(x, y + 36);
    g.closePath();
    g.fill();

    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(x - 12, y + 36);
    g.lineTo(x - 7, y + 48);
    g.lineTo(x - 3, y + 37);
    g.closePath();
    g.fill();

    g.beginPath();
    g.moveTo(x + 12, y + 36);
    g.lineTo(x + 7, y + 48);
    g.lineTo(x + 3, y + 37);
    g.closePath();
    g.fill();

    g.restore();

    text('ICE WOLF', boss.x, boss.y + 95, 17);
    drawBossBar();
  }
  function panel() {
    g.fillStyle = 'rgba(0,12,30,.94)'; g.fillRect(30,275,W-60,410);
    g.strokeStyle = '#66d9ff'; g.lineWidth = 2; g.strokeRect(30,275,W-60,410);
  }
  function drawScoreboardView() {
    panel();
    text('TOP SCORES', W / 2, 315, 25, '#ffd166');
    if (!scoreboard.length) {
      text('NO SCORES RECORDED YET', W / 2, 420, 17, '#c9eaff');
      text('Finish a run to claim #1!', W / 2, 452, 15, '#8bdfff');
    } else {
      scoreboard.forEach((entry, idx) => {
        const rowY = 358 + idx * 46;
        const isHighlight = entry.id === lastSavedId;
        const rowColor = isHighlight ? '#90ffb2' : idx === 0 ? '#ffd58b' : '#e0f4ff';
        text(`#${idx + 1}`, 62, rowY, 15, '#8bdfff', 'left');
        text(entry.name, 102, rowY, 15, rowColor, 'left');
        text(`${entry.score}`, W - 115, rowY, 15, rowColor, 'right');
        text(entry.levelLabel, W - 52, rowY, 13, '#8bdfff', 'right');
      });
    }
    text('PRESS B TO RETURN · ENTER TO PLAY', W / 2, 656, 15, '#ffc078');
  }
  function drawPowerupGuide() {
    panel();
    text('POWER-UPS', W / 2, 315, 26, '#8bdfff');
    const items = [
      { badge: 'R', fill: '#ff7b1c', title: 'RAPID EMBER', desc: '2x fire speed for 10s' },
      { badge: 'T', fill: '#ffbe3b', title: 'TWIN FOXFIRE', desc: 'Angled double shots for 10s' },
      { badge: 'W', fill: '#4ce09b', title: 'SHRINE WARD', desc: '+1 life (up to 5) or hit shield' },
      { badge: 'N', fill: '#e86bff', title: 'FOXFIRE NOVA', desc: 'Clears hazards & hurts enemies' }
    ];
    items.forEach((item, idx) => {
      const rowY = 365 + idx * 64;
      g.fillStyle = item.fill;
      g.strokeStyle = '#fff3cf';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(82, rowY, 16, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      text(item.badge, 82, rowY + 5, 15, '#141923');
      text(item.title, 112, rowY - 5, 15, '#ffd166', 'left');
      text(item.desc, 112, rowY + 16, 14, '#e0f4ff', 'left');
    });
    text('PRESS ENTER TO CONTINUE', W / 2, 652, 20, '#ffc078');
  }
  function wrappedText(value, y, size = 17) {
    const words = value.split(' '), lines = [];
    let line = '';
    g.font = `bold ${size}px Arial, sans-serif`;
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && g.measureText(candidate).width > W - 110) {
        lines.push(line); line = word;
      } else line = candidate;
    }
    if (line) lines.push(line);
    lines.forEach((s,i) => text(s,W/2,y+i*28,size,'#e0f4ff'));
  }
  function drawLevelIntro() {
    const info = LEVELS[level];
    panel();
    text(`LEVEL ${level+1} OF ${LEVELS.length+1}`,W/2,335,20,'#8bdfff');
    let size = 20;
    do { g.font = `bold ${size}px Arial, sans-serif`; if (g.measureText(info.name).width <= W-95) break; size--; } while (size > 13);
    text(info.name,W/2,395,size,'#ffb347');
    wrappedText(info.theme,465);
    text('PRESS ENTER TO BEGIN',W/2,635,22,'#ffd166');
  }
  function drawBossIntro() {
    panel(); text('FINAL LEVEL',W/2,345,24,'#8bdfff');
    text('THE ICE WOLF',W/2,415,36);
    text('Face the ancient ruler of winter',W/2,480,19,'#c9eaff');
    text('Defeat the Ice Wolf to save the shrine!',W/2,525,17,'#ffb347');
    text('PRESS ENTER TO BEGIN',W/2,630,22,'#ffd166');
  }
  function overlay() {
    panel();
    if (mode === 'menu') {
      if (showMenuBoard) {
        drawScoreboardView();
        return;
      }
      text('FIRE FOX',W/2,338,36,'#ffa64b'); text('VS ICE WOLF',W/2,380,32,'#a5eaff');
      text('FROZEN SIEGE',W/2,416,19);
      text(`${LEVELS.length+1} LEVELS · FINAL BOSS`,W/2,456,16,'#d7eeff');
      if (scoreboard.length) {
        text(`BEST: ${scoreboard[0].name} — ${scoreboard[0].score}`,W/2,486,15,'#ffd58b');
      }
      text('ARROWS: AIM · SPACE: SHOOT · M: MUTE',W/2,524,15);
      text('B: VIEW SCOREBOARD',W/2,554,15,'#8bdfff');
      text('PRESS ENTER FOR POWER-UPS & START',W/2,625,18,'#ffc078');
    } else if (mode === 'paused') {
      text('PAUSED',W/2,433,45,'#bdeafc'); text('PRESS P TO RESUME',W/2,510,22);
    } else {
      const isWin = mode === 'win';
      text(isWin ? 'VICTORY!' : 'GAME OVER', W / 2, 322, 38, isWin ? '#90ffb2' : '#ff9c87');
      text(isWin ? 'THE ICE WOLF IS DEFEATED' : 'THE SHRINE HAS FALLEN', W / 2, 356, 16, '#c9eaff');
      text(`FINAL SCORE: ${score}`, W / 2, 392, 22, '#ffd58b');

      const boxX = 72, boxY = 414, boxW = W - 144, boxH = 36;
      const cursor = !scoreSaved && Math.floor(performance.now() / 500) % 2 === 0 ? '_' : '';
      const displayName = (playerName || (scoreSaved ? 'FOX' : '')) + cursor;
      g.fillStyle = 'rgba(10, 26, 48, 0.95)';
      g.fillRect(boxX, boxY, boxW, boxH);
      g.strokeStyle = scoreSaved ? '#90ffb2' : '#66d9ff';
      g.lineWidth = 2;
      g.strokeRect(boxX, boxY, boxW, boxH);
      text(scoreSaved ? `SAVED: ${displayName}` : `NAME: ${displayName}`, W / 2, boxY + 23, 15, scoreSaved ? '#90ffb2' : '#ffffff');

      scoreboard.slice(0, 3).forEach((entry, idx) => {
        const ry = 474 + idx * 24;
        const col = entry.id === lastSavedId ? '#90ffb2' : '#d7eeff';
        text(`#${idx + 1} ${entry.name} — ${entry.score}`, W / 2, ry, 14, col);
      });

      text(scoreSaved ? 'PRESS ENTER TO PLAY AGAIN' : 'TYPE NAME · ENTER TO SAVE & RETRY', W / 2, 654, 16, '#ffc078');
    }
  }
  function draw() {
    background();
    g.fillStyle = 'rgba(5,12,26,.77)'; g.fillRect(0,0,W,66);
    text(`LEVEL ${level === LEVELS.length ? 'BOSS' : `${level+1}/${LEVELS.length+1}`}`,18,28,19,'#c8efff','left');
    text(`SCORE ${score}`,W-18,28,19,'#ffc078','right');
    text(`LIVES ${'♥'.repeat(lives)}${muted ? ' · MUTE' : ''}`,18,54,17,'#ff9695','left');
    if (level < LEVELS.length && mode !== 'menu') {
      text(`WAVE ${wave}/${difficulty(level,Math.max(1,wave)).waves}`,W-18,54,16,'#d8faff','right');
    }
    drawActiveBuffBar();
    for (const e of enemies) {
      crystal(e.x,e.y,e.radius,e.hp===e.maxHp?'#0089d9':'#7acef3');
      text(String(e.hp),e.x,e.y+6,18);
    }
    drawBoss();
    for (const h of hazards) crystal(h.x,h.y,13,'#9ee5ff');
    drawPowerups();
    drawNovaWave();
    for (const s of shots) {
      g.beginPath(); g.arc(s.x,s.y,s.radius,0,Math.PI*2);
      g.fillStyle = s.twin ? '#ffd15c' : '#ffa12a';
      g.fill();
      g.strokeStyle = '#fff3c4';
      g.lineWidth = s.twin ? 2.5 : 2;
      g.stroke();
    }
    drawFox();
    if (mode === 'playing' || mode === 'paused') {
      g.strokeStyle='rgba(255,220,147,.75)';g.lineWidth=2;g.setLineDash([7,10]);
      g.beginPath();g.moveTo(shrine.x,shrine.y-18);g.lineTo(aim.x,aim.y);g.stroke();g.setLineDash([]);
      g.strokeStyle='#ffd77d';g.lineWidth=2;g.beginPath();g.arc(aim.x,aim.y,16,0,Math.PI*2);g.stroke();
      g.beginPath();g.moveTo(aim.x-25,aim.y);g.lineTo(aim.x-9,aim.y);
      g.moveTo(aim.x+9,aim.y);g.lineTo(aim.x+25,aim.y);
      g.moveTo(aim.x,aim.y-25);g.lineTo(aim.x,aim.y-9);
      g.moveTo(aim.x,aim.y+9);g.lineTo(aim.x,aim.y+25);g.stroke();
    }
    if (mode === 'playing' && notice && clock < noticeUntil) {
      g.fillStyle='rgba(0,14,30,.78)';g.fillRect(40,420,W-80,56);
      g.strokeStyle='#ffd166';g.lineWidth=1.5;g.strokeRect(40,420,W-80,56);
      text(notice,W/2,455,19,'#fef1cb');
    }
    if (mode === 'powerups') drawPowerupGuide();
    else if (mode === 'intro') drawLevelIntro();
    else if (mode === 'bossIntro') drawBossIntro();
    else if (mode !== 'playing') overlay();
  }
  function frame(now) {
    const dt = last ? Math.min((now-last)/1000,0.04) : 0;
    last = now;
    update(dt);draw();requestAnimationFrame(frame);
  }
  window.addEventListener('keydown', e => {
    unlockAudio();
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) e.preventDefault();

    if (mode === 'win' || mode === 'gameover') {
      if (e.code === 'Backspace') {
        e.preventDefault();
        if (!scoreSaved) playerName = playerName.slice(0, -1);
        return;
      }
      if (e.code === 'Enter') {
        e.preventDefault();
        if (!scoreSaved) {
          submitScore();
        } else {
          reset();
        }
        return;
      }
      if (!scoreSaved && e.key && e.key.length === 1 && /^[a-zA-Z0-9 _-]$/.test(e.key)) {
        e.preventDefault();
        if (playerName.length < 14) playerName += e.key.toUpperCase();
        return;
      }
      return;
    }

    if (e.repeat && (e.code === 'Enter' || e.code === 'KeyP' || e.code === 'KeyM' || e.code === 'KeyB')) return;
    if (e.code === 'KeyM') {
      muted = !muted;
      message(muted ? 'SOUND MUTED' : 'SOUND ON', 1.0);
      return;
    }
    if (mode === 'menu' && e.code === 'KeyB') {
      showMenuBoard = !showMenuBoard;
      return;
    }
    if (e.code === 'Enter') {
      if (mode === 'menu') { showMenuBoard = false; mode = 'powerups'; }
      else if (mode === 'powerups') reset();
      else if (mode === 'intro' || mode === 'bossIntro') {
        mode = 'playing';shootCooldown = 0; keys.delete('Space');
      }
    } else if (e.code === 'KeyP') {
      if (mode === 'playing') { mode = 'paused'; keys.clear(); }
      else if (mode === 'paused') { mode = 'playing'; keys.clear(); }
    }
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code) && mode === 'playing') keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); if (mode === 'playing') mode = 'paused'; });
  requestAnimationFrame(frame);
})();
