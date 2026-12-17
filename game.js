'use strict';
// Self-contained PC-only shooter. No packages and no network requests.
(() => {
  const c = document.getElementById('game');
  const g = c.getContext('2d');
  const W = c.width, H = c.height, origin = { x: W / 2, y: H - 95 };
const LEVELS = [
  "FROZEN AWAKENING",
  "CRYSTAL STORM",
  "FROZEN FORTRESS",
  "GLACIER VALLEY",
  "FROSTBITE PASS",
  "THE FROZEN KINGDOM",
    // 10 NEW LEVELS
  "SHIVERING WOODS",
  "FROSTFANG CANYON",
  "THE CRYSTAL LABYRINTH",
  "BLIZZARD RIDGE",
  "SHATTERED GLACIER",
  "THE FROZEN ABYSS",
  "WINTER'S CURSE",
  "THE ICEBOUND CITADEL",
  "ETERNAL FROST",
  "THE WOLF KING'S DOMAIN"
];

// Automatically calculate difficulty
function getDifficulty(levelIndex, waveNumber = 1) {
  return {
    name: LEVELS[levelIndex],

    waves: Math.min(6, 3 + Math.floor(levelIndex / 2)),

    count: Math.min(
      10,
      3 + levelIndex + Math.floor((waveNumber - 1) / 2)
    ),

    hp: Math.min(
      10,
      1 + Math.floor(levelIndex / 2) +
      Math.floor((waveNumber - 1) / 3)
    ),

    speed: Math.min(
      65,
      19 + levelIndex * 5 + (waveNumber - 1) * 2
    )
  };
}
  const keys = new Set();
  let mode = 'menu', level = 0, wave = 0, lives = 3, score = 0;
  let aim = { x: 270, y: 320 }, enemies = [], shots = [], hazards = [], boss = null;
  let nextWave = -1, shootCooldown = 0, bossAttack = 2, last = 0, clock = 0, notice = '', noticeUntil = 0;
  const bg = new Image();
  let bgReady = false;
  bg.onload = () => { bgReady = true; };
  bg.onerror = () => { bgReady = false; };
  bg.src = './assets/background.png';

  function reset() {
    mode = 'playing'; level = 0; wave = 0; lives = 3; score = 0;
    aim = { x: 270, y: 320 }; enemies = []; shots = []; hazards = [];
    boss = null; shootCooldown = 0; clock = 0; nextWave = -1;
    startWave();
  }
  function message(text, seconds = 1.7) { notice = text; noticeUntil = clock + seconds; }
  function startWave() {
    enemies = []; shots = []; hazards = [];
    const cfg = getDifficulty(level, wave + 1);
    wave++;
    const n = cfg.count;
    for (let i = 0; i < n; i++) {
      const col = i % 5;
      const row = Math.floor(i / 5);
      enemies.push({
        x: 80 + col * 95, y: 140 + row * 76,
        hp: cfg.hp + (wave > 2 ? 1 : 0),
        maxHp: cfg.hp + (wave > 2 ? 1 : 0),
        speed: cfg.speed, phase: i * 1.7, radius: 22
      });
    }
    nextWave = -1;
    message(`LEVEL ${level + 1} · WAVE ${wave}/${cfg.waves}`, 2);
  }
  function startBoss() {
    level = LEVELS.length; wave = 1; enemies = []; shots = []; hazards = [];
    boss = { x: W / 2, y: 175, hp: 100, maxHp: 100, phase: 0 };
    bossAttack = 2.5; nextWave = -1;
    message('FINAL LEVEL · ICE WOLF', 3);
  }
  function fire() {
    const dx = aim.x - origin.x, dy = aim.y - origin.y;
    const d = Math.hypot(dx, dy) || 1;
    shots.push({ x: origin.x, y: origin.y - 22, vx: dx / d * 700, vy: dy / d * 700, r: 7 });
    shootCooldown = .12;
  }
  function damage() {
    lives--;
    if (lives <= 0) { mode = 'gameover'; message(''); }
    else message('SHRINE HIT!  -1 LIFE', 1.3);
  }
  function hit(a, b, r) { return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 < r ** 2; }
  function update(dt) {
    if (mode !== 'playing') return;
    clock += dt;
    const aimSpeed = 360 * dt;
    if (keys.has('ArrowLeft')) aim.x -= aimSpeed;
    if (keys.has('ArrowRight')) aim.x += aimSpeed;
    if (keys.has('ArrowUp')) aim.y -= aimSpeed;
    if (keys.has('ArrowDown')) aim.y += aimSpeed;
    aim.x = Math.min(W - 24, Math.max(24, aim.x));
    aim.y = Math.min(H - 170, Math.max(84, aim.y));
    shootCooldown -= dt;
    if (keys.has('Space') && shootCooldown <= 0) fire();
    for (const s of shots) { s.x += s.vx * dt; s.y += s.vy * dt; }
    shots = shots.filter(s => s.x > -15 && s.x < W + 15 && s.y > -15 && s.y < H + 15 && !s.dead);
    for (const e of enemies) {
      e.phase += dt;
      e.x += Math.sin(e.phase * 1.7) * 18 * dt;
      e.y += e.speed * dt;
      if (e.y > H - 117) { e.dead = true; damage(); }
      if (mode !== 'playing') break;
    }
    if (mode !== 'playing') return;
    for (const s of shots) {
      if (s.dead) continue;
      for (const e of enemies) {
        if (!e.dead && hit(s, e, e.radius + s.r)) {
          s.dead = true; e.hp--; score += 10;
          if (e.hp <= 0) { e.dead = true; score += 40; }
          break;
        }
      }
      if (!s.dead && boss && hit(s, boss, 67)) {
        s.dead = true; boss.hp--; score += 10;
        if (boss.hp <= 0) { boss = null; score += 1000; mode = 'win'; break; }
      }
      if (!s.dead) {
        for (const h of hazards) {
          if (!h.dead && hit(s, h, 17)) { s.dead = true; h.dead = true; score += 20; break; }
        }
      }
    }
    enemies = enemies.filter(e => !e.dead);
    shots = shots.filter(s => !s.dead);
    if (boss) {
      boss.phase += dt;
      boss.x = W / 2 + Math.sin(boss.phase * (boss.hp < 35 ? 1.4 : .85)) * 155;
      bossAttack -= dt;
      if (bossAttack <= 0) {
        const count = boss.hp <= 35 ? 3 : boss.hp <= 70 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          hazards.push({ x: boss.x + (i - (count - 1) / 2) * 48, y: boss.y + 74, vy: boss.hp < 35 ? 210 : 160, dead: false });
        }
        bossAttack = boss.hp < 35 ? 2.0 : boss.hp < 70 ? 2.7 : 3.5;
      }
    }
    for (const h of hazards) {
      h.y += h.vy * dt;
      if (h.y >= origin.y - 8) {
        h.dead = true;
        // Only icicles that hit the central shrine damage it.
        if (Math.abs(h.x - origin.x) < 43) damage();
      }
      if (mode !== 'playing') break;
    }
    if (mode !== 'playing') return;
    hazards = hazards.filter(h => !h.dead);
if (level < LEVELS.length && enemies.length === 0) {
  if (nextWave < 0) {
    nextWave = clock + 1.1;
  }

  if (clock >= nextWave) {
    const cfg = getDifficulty(level, wave);

    if (wave < cfg.waves) {
      startWave();
    } else if (level < LEVELS.length - 1) {
      level++;
      wave = 0;

      lives = Math.min(5, lives + 1);

      startWave();
    } else {
      startBoss();
    }
  }
}
  function text(t, x, y, size = 20, color = '#fff', align = 'center') {
    g.fillStyle = color; g.font = `bold ${size}px Arial, sans-serif`; g.textAlign = align; g.fillText(t, x, y);
  }
  function background() {
    if (bgReady) {
      // Cover without stretching the user's original 9:16 artwork.
      const ratio = Math.max(W / bg.width, H / bg.height);
      const w = bg.width * ratio, h = bg.height * ratio;
      g.drawImage(bg, (W - w) / 2, (H - h) / 2, w, h);
    } else {
      const grad = g.createLinearGradient(0, H, W, 0);
      grad.addColorStop(0, '#6b200c'); grad.addColorStop(.48, '#182b42'); grad.addColorStop(1, '#0a79af');
      g.fillStyle = grad; g.fillRect(0, 0, W, H);
    }
    g.fillStyle = 'rgba(2,10,22,.56)'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(180,229,255,.09)'; g.lineWidth = 1;
    for (let x = 40; x < W; x += 60) { g.beginPath(); g.moveTo(x, 78); g.lineTo(x, 835); g.stroke(); }
  }
  function crystal(x, y, r, color) {
    g.fillStyle = color; g.strokeStyle = '#dcfaff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * .78, y - r * .25);
    g.lineTo(x + r * .65, y + r * .68); g.lineTo(x, y + r);
    g.lineTo(x - r * .65, y + r * .68); g.lineTo(x - r * .78, y - r * .25);
    g.closePath(); g.fill(); g.stroke();
  }
  function drawFox() {
    g.fillStyle = '#ed7c1a';
    g.beginPath(); g.moveTo(origin.x - 22, origin.y + 16);
    g.lineTo(origin.x - 20, origin.y - 25); g.lineTo(origin.x - 9, origin.y - 11);
    g.lineTo(origin.x, origin.y - 27); g.lineTo(origin.x + 10, origin.y - 11);
    g.lineTo(origin.x + 20, origin.y - 25); g.lineTo(origin.x + 22, origin.y + 16);
    g.closePath(); g.fill();
    g.fillStyle = '#fff0c8'; g.fillRect(origin.x - 11, origin.y - 2, 7, 5); g.fillRect(origin.x + 5, origin.y - 2, 7, 5);
    g.fillStyle = '#c64b07'; g.fillRect(origin.x - 44, origin.y + 22, 88, 18);
    text('SHRINE', origin.x, origin.y + 56, 14, '#ffbb71');
  }
  function drawBoss() {
    if (!boss) return;
    const x = boss.x, y = boss.y;
    crystal(x, y, 66, '#287ecc');
    g.fillStyle = '#b2ebff';
    g.beginPath(); g.moveTo(x - 58, y - 41); g.lineTo(x - 81, y - 102); g.lineTo(x - 11, y - 66); g.fill();
    g.beginPath(); g.moveTo(x + 58, y - 41); g.lineTo(x + 81, y - 102); g.lineTo(x + 11, y - 66); g.fill();
    g.fillStyle = '#e4ffff'; g.fillRect(x - 31, y - 11, 18, 9); g.fillRect(x + 14, y - 11, 18, 9);
    text('ICE WOLF', x, y + 95, 17);
    g.fillStyle = '#102b4d'; g.fillRect(90, 93, 360, 18);
    g.fillStyle = '#3ed4ff'; g.fillRect(90, 93, 360 * boss.hp / boss.maxHp, 18);
    g.strokeStyle = '#f3fdff'; g.strokeRect(90, 93, 360, 18);
    text(`BOSS ${boss.hp}/100`, W / 2, 85, 16);
  }
  function draw() {
    background();
    g.fillStyle = 'rgba(5,12,26,.77)'; g.fillRect(0, 0, W, 66);
    const lv = level === LEVELS.length
  ? 'BOSS'
  : `${level + 1}/${LEVELS.length + 1}`;
    text(`LEVEL ${lv}`, 18, 28, 19, '#c8efff', 'left');
    text(`SCORE ${score}`, W - 18, 28, 19, '#ffc078', 'right');
    text(`LIVES ${'♥'.repeat(Math.max(0, lives))}`, 18, 54, 17, '#ff9695', 'left');
if (level < LEVELS.length && mode !== 'menu') {
  const cfg = getDifficulty(level, wave);

  text(
    `WAVE ${wave}/${cfg.waves}`,
    W - 18,
    54,
    16,
    '#d8faff',
    'right'
  );
}

for (const e of enemies) {
  crystal(
    e.x,
    e.y,
    e.radius,
    e.hp === e.maxHp ? '#0089d9' : '#7acef3'
  );

  text(String(e.hp), e.x, e.y + 6, 18);
}
    drawBoss();
    for (const h of hazards) crystal(h.x, h.y, 13, '#9ee5ff');
    for (const s of shots) {
      g.beginPath(); g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      g.fillStyle = '#ffa12a'; g.fill(); g.strokeStyle = '#ffe8a3'; g.lineWidth = 2; g.stroke();
    }
    drawFox();
    if (mode === 'playing' || mode === 'paused') {
      g.strokeStyle = 'rgba(255,220,147,.75)'; g.lineWidth = 2; g.setLineDash([7, 10]);
      g.beginPath(); g.moveTo(origin.x, origin.y - 18); g.lineTo(aim.x, aim.y); g.stroke(); g.setLineDash([]);
      g.strokeStyle = '#ffd77d'; g.lineWidth = 2;
      g.beginPath(); g.arc(aim.x, aim.y, 16, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(aim.x - 25, aim.y); g.lineTo(aim.x - 9, aim.y);
      g.moveTo(aim.x + 9, aim.y); g.lineTo(aim.x + 25, aim.y);
      g.moveTo(aim.x, aim.y - 25); g.lineTo(aim.x, aim.y - 9);
      g.moveTo(aim.x, aim.y + 9); g.lineTo(aim.x, aim.y + 25); g.stroke();
    }
    if (mode === 'playing' && clock < noticeUntil) {
      g.fillStyle = 'rgba(0,14,30,.73)'; g.fillRect(40, 420, W - 80, 56);
      text(notice, W / 2, 455, 19, '#fef1cb');
    }
    if (mode !== 'playing') overlay();
  }
  function overlay() {
    g.fillStyle = 'rgba(0,9,23,.86)'; g.fillRect(36, 315, W - 72, 320);
    g.strokeStyle = '#63c7e7'; g.lineWidth = 2; g.strokeRect(36, 315, W - 72, 320);
    if (mode === 'menu') {
      text('FIRE FOX', W / 2, 372, 36, '#ffa64b');
      text('VS ICE WOLF', W / 2, 412, 32, '#a5eaff');
      text('FROZEN SIEGE', W / 2, 447, 20);
      text('4 LEVELS · FINAL BOSS', W / 2, 494, 17, '#d7eeff');
      text('ARROW KEYS: MOVE AIM', W / 2, 532, 18);
      text('SPACE: HOLD TO SHOOT', W / 2, 561, 18);
      text('PRESS ENTER TO START', W / 2, 602, 21, '#ffc078');
    } else if (mode === 'paused') {
      text('PAUSED', W / 2, 433, 45, '#bdeafc');
      text('PRESS P TO RESUME', W / 2, 510, 22);
    } else {
      text(mode === 'win' ? 'VICTORY!' : 'GAME OVER', W / 2, 425, 43, mode === 'win' ? '#90ffb2' : '#ff9c87');
      text(mode === 'win' ? 'THE ICE WOLF IS DEFEATED' : 'THE SHRINE HAS FALLEN', W / 2, 480, 19);
      text(`FINAL SCORE: ${score}`, W / 2, 526, 24, '#ffd58b');
      text('PRESS ENTER TO PLAY AGAIN', W / 2, 582, 20);
    }
  }
  function frame(now) {
    const dt = last ? Math.min((now - last) / 1000, .04) : 0;
    last = now;
    update(dt); draw(); requestAnimationFrame(frame);
  }
  window.addEventListener('keydown', e => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat && (e.code === 'Enter' || e.code === 'KeyP')) return;
    if (e.code === 'Enter' && (mode === 'menu' || mode === 'win' || mode === 'gameover')) reset();
    else if (e.code === 'KeyP') {
      if (mode === 'playing') mode = 'paused';
      else if (mode === 'paused') mode = 'playing';
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); if (mode === 'playing') mode = 'paused'; });
  requestAnimationFrame(frame);
})();
