'use strict';

// Fire Fox vs Ice Wolf: Frozen Siege
// PC Keyboard Edition
// No external dependencies.

(() => {

  // ============================================
  // CANVAS SETUP
  // ============================================

  const c = document.getElementById('game');
  const g = c.getContext('2d');

  const W = c.width;
  const H = c.height;

  const origin = {
    x: W / 2,
    y: H - 95
  };

  // ============================================
  // LEVELS AND THEMES
  // ============================================

  const LEVELS = [
    {
      name: "FROZEN AWAKENING",
      theme: "The first frost spreads across the ancient battlefield."
    },
    {
      name: "CRYSTAL STORM",
      theme: "Ice crystals descend through violent snowstorms."
    },
    {
      name: "FROZEN FORTRESS",
      theme: "Ancient frozen defenses guard the path forward."
    },
    {
      name: "GLACIER VALLEY",
      theme: "Towering glaciers surround a treacherous valley."
    },
    {
      name: "FROSTBITE PASS",
      theme: "Bitter winds sweep through a narrow mountain passage."
    },
    {
      name: "THE FROZEN KINGDOM",
      theme: "A kingdom lies buried beneath eternal snow."
    },
    {
      name: "SHIVERING WOODS",
      theme: "Haunted trees conceal dangerous icy creatures."
    },
    {
      name: "FROSTFANG CANYON",
      theme: "Jagged ice formations rise from a deadly canyon."
    },
    {
      name: "THE CRYSTAL LABYRINTH",
      theme: "An ancient maze of glowing ice crystals."
    },
    {
      name: "BLIZZARD RIDGE",
      theme: "Relentless blizzards cover the mountain peaks."
    },
    {
      name: "SHATTERED GLACIER",
      theme: "A fractured glacier reveals ancient powers."
    },
    {
      name: "THE FROZEN ABYSS",
      theme: "A dark abyss filled with supernatural frost."
    },
    {
      name: "WINTER'S CURSE",
      theme: "An ancient curse strengthens the enemy."
    },
    {
      name: "THE ICEBOUND CITADEL",
      theme: "The fortified heart of the frozen empire."
    },
    {
      name: "ETERNAL FROST",
      theme: "The coldest territory of the frozen wasteland."
    },
    {
      name: "THE WOLF KING'S DOMAIN",
      theme: "The forbidden territory of the Ice Wolf."
    }
  ];

  // ============================================
  // AUTOMATIC DIFFICULTY
  // ============================================

  function getDifficulty(levelIndex, waveNumber = 1) {

    return {

      name: LEVELS[levelIndex].name,
      theme: LEVELS[levelIndex].theme,

      waves: Math.min(
        6,
        3 + Math.floor(levelIndex / 2)
      ),

      count: Math.min(
        10,
        3 + levelIndex +
        Math.floor((waveNumber - 1) / 2)
      ),

      hp: Math.min(
        10,
        1 + Math.floor(levelIndex / 2) +
        Math.floor((waveNumber - 1) / 3)
      ),

      speed: Math.min(
        65,
        19 + levelIndex * 5 +
        (waveNumber - 1) * 2
      )

    };
  }

  // ============================================
  // GAME VARIABLES
  // ============================================

  const keys = new Set();

  let mode = 'menu';

  let level = 0;
  let wave = 0;
  let lives = 3;
  let score = 0;

  let aim = {
    x: 270,
    y: 320
  };

  let enemies = [];
  let shots = [];
  let hazards = [];

  let boss = null;

  let nextWave = -1;
  let shootCooldown = 0;
  let bossAttack = 2;

  let last = 0;
  let clock = 0;

  let notice = '';
  let noticeUntil = 0;

  // ============================================
  // BACKGROUND
  // ============================================

  const bg = new Image();

  let bgReady = false;

  bg.onload = () => {
    bgReady = true;
  };

  bg.onerror = () => {
    bgReady = false;
  };

  bg.src = './assets/background.png';

  // ============================================
  // RESET GAME
  // ============================================

  function reset() {

    mode = 'playing';

    level = 0;
    wave = 0;

    lives = 3;
    score = 0;

    aim = {
      x: 270,
      y: 320
    };

    enemies = [];
    shots = [];
    hazards = [];

    boss = null;

    shootCooldown = 0;
    clock = 0;

    nextWave = -1;

    keys.clear();

    startWave();
  }

  // ============================================
  // MESSAGES
  // ============================================

  function message(value, seconds = 1.7) {

    notice = value;
    noticeUntil = clock + seconds;

  }

  // ============================================
  // START ENEMY WAVE
  // ============================================

  function startWave() {

    enemies = [];
    shots = [];
    hazards = [];

    const cfg = getDifficulty(
      level,
      wave + 1
    );

    wave++;

    const count = cfg.count;

    for (let i = 0; i < count; i++) {

      const col = i % 5;
      const row = Math.floor(i / 5);

      enemies.push({

        x: 80 + col * 95,

        y: 140 + row * 76,

        hp: cfg.hp,

        maxHp: cfg.hp,

        speed: cfg.speed,

        phase: i * 1.7,

        radius: 22

      });

    }

    nextWave = -1;

    // Show introduction only at the
    // beginning of a new level.

    if (wave === 1) {

      mode = 'intro';

    } else {

      message(
        `LEVEL ${level + 1} · WAVE ${wave}/${cfg.waves}`,
        2
      );

    }

  }

  // ============================================
  // FINAL BOSS
  // ============================================

  function startBoss() {

    level = LEVELS.length;

    wave = 1;

    enemies = [];
    shots = [];
    hazards = [];

    boss = {

      x: W / 2,

      y: 175,

      hp: 100,

      maxHp: 100,

      phase: 0

    };

    bossAttack = 2.5;

    nextWave = -1;

    mode = 'bossIntro';

  }

  // ============================================
  // SHOOTING
  // ============================================

  function fire() {

    const dx = aim.x - origin.x;
    const dy = aim.y - origin.y;

    const distance = Math.hypot(dx, dy) || 1;

    shots.push({

      x: origin.x,

      y: origin.y - 22,

      vx: dx / distance * 700,

      vy: dy / distance * 700,

      r: 7

    });

    shootCooldown = 0.12;

  }

  // ============================================
  // PLAYER DAMAGE
  // ============================================

  function damage() {

    lives--;

    if (lives <= 0) {

      lives = 0;

      mode = 'gameover';

      message('');

    } else {

      message(
        'SHRINE HIT! -1 LIFE',
        1.3
      );

    }

  }

  // ============================================
  // COLLISION DETECTION
  // ============================================

  function hit(a, b, radius) {

    const dx = a.x - b.x;
    const dy = a.y - b.y;

    return dx * dx + dy * dy < radius * radius;

  }

  // ============================================
  // GAME UPDATE
  // ============================================

  function update(dt) {

    if (mode !== 'playing') return;

    clock += dt;

    // ------------------------------------------
    // AIMING CONTROLS
    // ------------------------------------------

    const aimSpeed = 360 * dt;

    if (keys.has('ArrowLeft')) {
      aim.x -= aimSpeed;
    }

    if (keys.has('ArrowRight')) {
      aim.x += aimSpeed;
    }

    if (keys.has('ArrowUp')) {
      aim.y -= aimSpeed;
    }

    if (keys.has('ArrowDown')) {
      aim.y += aimSpeed;
    }

    aim.x = Math.min(
      W - 24,
      Math.max(24, aim.x)
    );

    aim.y = Math.min(
      H - 170,
      Math.max(84, aim.y)
    );

    // ------------------------------------------
    // SHOOTING
    // ------------------------------------------

    shootCooldown -= dt;

    if (
      keys.has('Space') &&
      shootCooldown <= 0
    ) {
      fire();
    }

    // ------------------------------------------
    // UPDATE PROJECTILES
    // ------------------------------------------

    for (const s of shots) {

      s.x += s.vx * dt;
      s.y += s.vy * dt;

    }

    shots = shots.filter(s =>

      s.x > -15 &&
      s.x < W + 15 &&
      s.y > -15 &&
      s.y < H + 15 &&
      !s.dead

    );

    // ------------------------------------------
    // MOVE ENEMIES
    // ------------------------------------------

    for (const e of enemies) {

      e.phase += dt;

      e.x += Math.sin(
        e.phase * 1.7
      ) * 18 * dt;

      e.y += e.speed * dt;

      if (e.y > H - 117) {

        e.dead = true;

        damage();

      }

      if (mode !== 'playing') break;

    }

    if (mode !== 'playing') return;

    // ------------------------------------------
    // PROJECTILE COLLISIONS
    // ------------------------------------------

    for (const s of shots) {

      if (s.dead) continue;

      // Regular enemies

      for (const e of enemies) {

        if (
          !e.dead &&
          hit(s, e, e.radius + s.r)
        ) {

          s.dead = true;

          e.hp--;

          score += 10;

          if (e.hp <= 0) {

            e.dead = true;

            score += 40;

          }

          break;

        }

      }

      // Boss collision

      if (
        !s.dead &&
        boss &&
        hit(s, boss, 67)
      ) {

        s.dead = true;

        boss.hp--;

        score += 10;

        if (boss.hp <= 0) {

          boss = null;

          score += 1000;

          mode = 'win';

          break;

        }

      }

      // Enemy projectile collision

      if (!s.dead) {

        for (const h of hazards) {

          if (
            !h.dead &&
            hit(s, h, 17)
          ) {

            s.dead = true;

            h.dead = true;

            score += 20;

            break;

          }

        }

      }

    }

    if (mode !== 'playing') return;

    enemies = enemies.filter(e => !e.dead);

    shots = shots.filter(s => !s.dead);

    // ------------------------------------------
    // BOSS MOVEMENT
    // ------------------------------------------

    if (boss) {

      boss.phase += dt;

      const bossSpeed =
        boss.hp < 35 ? 1.4 : 0.85;

      boss.x =
        W / 2 +
        Math.sin(boss.phase * bossSpeed) * 155;

      bossAttack -= dt;

      // Three boss difficulty phases

      if (bossAttack <= 0) {

        const count =
          boss.hp <= 35 ? 3 :
          boss.hp <= 70 ? 2 : 1;

        for (let i = 0; i < count; i++) {

          hazards.push({

            x:
              boss.x +
              (i - (count - 1) / 2) * 48,

            y: boss.y + 74,

            vy:
              boss.hp < 35 ? 210 : 160,

            dead: false

          });

        }

        bossAttack =
          boss.hp < 35 ? 2.0 :
          boss.hp < 70 ? 2.7 : 3.5;

      }

    }

    // ------------------------------------------
    // ENEMY PROJECTILES
    // ------------------------------------------

    for (const h of hazards) {

      h.y += h.vy * dt;

      if (h.y >= origin.y - 8) {

        h.dead = true;

        if (
          Math.abs(h.x - origin.x) < 43
        ) {

          damage();

        }

      }

      if (mode !== 'playing') break;

    }

    if (mode !== 'playing') return;

    hazards = hazards.filter(h => !h.dead);

    // ------------------------------------------
    // AUTOMATIC LEVEL PROGRESSION
    // ------------------------------------------

    if (
      level < LEVELS.length &&
      enemies.length === 0
    ) {

      if (nextWave < 0) {

        nextWave = clock + 1.1;

      }

      if (clock >= nextWave) {

        const cfg = getDifficulty(
          level,
          wave
        );

        if (wave < cfg.waves) {

          startWave();

        } else if (
          level < LEVELS.length - 1
        ) {

          level++;

          wave = 0;

          lives = Math.min(
            5,
            lives + 1
          );

          startWave();

        } else {

          startBoss();

        }

      }

    }

  }

  // ============================================
  // TEXT DRAWING
  // ============================================

  function text(
    value,
    x,
    y,
    size = 20,
    color = '#fff',
    align = 'center'
  ) {

    g.fillStyle = color;

    g.font = `bold ${size}px Arial, sans-serif`;

    g.textAlign = align;

    g.fillText(value, x, y);

  }

  // ============================================
  // BACKGROUND DRAWING
  // ============================================

  function background() {

    if (bgReady) {

      const ratio = Math.max(
        W / bg.width,
        H / bg.height
      );

      const w = bg.width * ratio;
      const h = bg.height * ratio;

      g.drawImage(
        bg,
        (W - w) / 2,
        (H - h) / 2,
        w,
        h
      );

    } else {

      const grad = g.createLinearGradient(
        0,
        H,
        W,
        0
      );

      grad.addColorStop(0, '#6b200c');
      grad.addColorStop(0.48, '#182b42');
      grad.addColorStop(1, '#0a79af');

      g.fillStyle = grad;

      g.fillRect(0, 0, W, H);

    }

    g.fillStyle = 'rgba(2,10,22,.56)';

    g.fillRect(0, 0, W, H);

    g.strokeStyle = 'rgba(180,229,255,.09)';

    g.lineWidth = 1;

    for (let x = 40; x < W; x += 60) {

      g.beginPath();

      g.moveTo(x, 78);
      g.lineTo(x, 835);

      g.stroke();

    }

  }

  // ============================================
  // CRYSTAL DRAWING
  // ============================================

  function crystal(x, y, r, color) {

    g.fillStyle = color;

    g.strokeStyle = '#dcfaff';

    g.lineWidth = 2;

    g.beginPath();

    g.moveTo(x, y - r);

    g.lineTo(x + r * .78, y - r * .25);

    g.lineTo(x + r * .65, y + r * .68);

    g.lineTo(x, y + r);

    g.lineTo(x - r * .65, y + r * .68);

    g.lineTo(x - r * .78, y - r * .25);

    g.closePath();

    g.fill();
    g.stroke();

  }

  // ============================================
  // FIRE FOX DRAWING
  // ============================================

  function drawFox() {
  const x = shrine.x;
  const y = shrine.y;

  // Shrine foundation
  g.fillStyle = '#24303b';
  g.fillRect(x - 78, y + 18, 156, 24);

  g.fillStyle = '#394958';
  g.fillRect(x - 88, y + 40, 176, 12);

  // Golden foundation trim
  g.fillStyle = '#d99832';
  g.fillRect(x - 78, y + 18, 156, 4);

  // Shrine gate pillars
  g.fillStyle = '#a92d18';
  g.fillRect(x - 66, y - 62, 16, 82);
  g.fillRect(x + 50, y - 62, 16, 82);

  // Gold pillar decorations
  g.fillStyle = '#e8a843';
  g.fillRect(x - 69, y - 57, 22, 6);
  g.fillRect(x + 47, y - 57, 22, 6);

  // Shrine upper crossbeam
  g.fillStyle = '#731b12';
  g.fillRect(x - 81, y - 78, 162, 17);

  // Roof
  g.fillStyle = '#b8371c';
  g.beginPath();
  g.moveTo(x - 90, y - 78);
  g.lineTo(x, y - 102);
  g.lineTo(x + 90, y - 78);
  g.closePath();
  g.fill();

  // Golden roof trim
  g.strokeStyle = '#ffbc53';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(x - 90, y - 78);
  g.lineTo(x, y - 102);
  g.lineTo(x + 90, y - 78);
  g.stroke();

  // Central shrine platform
  g.fillStyle = '#4c2520';
  g.fillRect(x - 39, y - 10, 78, 29);

  // Fox ears
  g.fillStyle = '#f07820';

  g.beginPath();
  g.moveTo(x - 26, y - 7);
  g.lineTo(x - 22, y - 41);
  g.lineTo(x - 5, y - 19);
  g.closePath();
  g.fill();

  g.beginPath();
  g.moveTo(x + 26, y - 7);
  g.lineTo(x + 22, y - 41);
  g.lineTo(x + 5, y - 19);
  g.closePath();
  g.fill();

  // Fox head
  g.fillStyle = '#ff922b';
  g.beginPath();
  g.moveTo(x - 29, y - 16);
  g.lineTo(x, y - 30);
  g.lineTo(x + 29, y - 16);
  g.lineTo(x + 18, y + 8);
  g.lineTo(x, y + 17);
  g.lineTo(x - 18, y + 8);
  g.closePath();
  g.fill();

  // White fox cheeks
  g.fillStyle = '#ffe5ba';

  g.beginPath();
  g.moveTo(x - 23, y);
  g.lineTo(x, y + 17);
  g.lineTo(x + 23, y);
  g.lineTo(x, y + 5);
  g.closePath();
  g.fill();

  // Fox eyes
  g.fillStyle = '#17120d';
  g.fillRect(x - 17, y - 12, 8, 4);
  g.fillRect(x + 9, y - 12, 8, 4);

  // Fox nose
  g.fillStyle = '#38201b';
  g.beginPath();
  g.arc(x, y + 8, 4, 0, Math.PI * 2);
  g.fill();

  // Fire braziers
  for (const offset of [-74, 74]) {
    const bx = x + offset;

    // Stone pedestal
    g.fillStyle = '#414955';
    g.fillRect(bx - 12, y + 1, 24, 22);

    // Fire bowl
    g.fillStyle = '#a74b20';
    g.fillRect(bx - 17, y - 5, 34, 9);

    // Outer flame
    g.fillStyle = '#ff7518';
    g.beginPath();
    g.moveTo(bx - 11, y - 5);
    g.lineTo(bx - 2, y - 30);
    g.lineTo(bx + 2, y - 20);
    g.lineTo(bx + 10, y - 34);
    g.lineTo(bx + 12, y - 5);
    g.closePath();
    g.fill();

    // Inner flame
    g.fillStyle = '#ffd65c';
    g.beginPath();
    g.moveTo(bx - 5, y - 5);
    g.lineTo(bx, y - 23);
    g.lineTo(bx + 6, y - 5);
    g.closePath();
    g.fill();
  }

  // Shrine nameplate
  g.fillStyle = '#241a19';
  g.fillRect(x - 37, y + 27, 74, 20);

  g.strokeStyle = '#d99832';
  g.lineWidth = 2;
  g.strokeRect(x - 37, y + 27, 74, 20);

  text(
    'FIRE FOX',
    x,
    y + 42,
    12,
    '#ffd68a'
  );
}

  // ============================================
  // ICE WOLF DRAWING
  // ============================================

  function drawBoss() {

    if (!boss) return;

    const x = boss.x;
    const y = boss.y;

    crystal(
      x,
      y,
      66,
      '#287ecc'
    );

    g.fillStyle = '#b2ebff';

    g.beginPath();

    g.moveTo(x - 58, y - 41);

    g.lineTo(x - 81, y - 102);

    g.lineTo(x - 11, y - 66);

    g.fill();

    g.beginPath();

    g.moveTo(x + 58, y - 41);

    g.lineTo(x + 81, y - 102);

    g.lineTo(x + 11, y - 66);

    g.fill();

    g.fillStyle = '#e4ffff';

    g.fillRect(x - 31, y - 11, 18, 9);

    g.fillRect(x + 14, y - 11, 18, 9);

    text(
      'ICE WOLF',
      x,
      y + 95,
      17
    );

    // Boss health bar

    g.fillStyle = '#102b4d';

    g.fillRect(90, 93, 360, 18);

    g.fillStyle = '#3ed4ff';

    g.fillRect(
      90,
      93,
      360 * boss.hp / boss.maxHp,
      18
    );

    g.strokeStyle = '#f3fdff';

    g.strokeRect(90, 93, 360, 18);

    text(
      `BOSS ${boss.hp}/100`,
      W / 2,
      85,
      16
    );

  }

  // ============================================
  // LEVEL INTRODUCTION SCREEN
  // ============================================

  function drawLevelIntro() {

    const currentLevel = LEVELS[level];

    g.fillStyle = 'rgba(0,12,30,.94)';

    g.fillRect(30, 300, W - 60, 360);

    g.strokeStyle = '#66d9ff';

    g.lineWidth = 2;

    g.strokeRect(30, 300, W - 60, 360);

    // Level number

    text(
      `LEVEL ${level + 1} OF ${LEVELS.length + 1}`,
      W / 2,
      350,
      20,
      '#8bdfff'
    );

    // Level name

    text(
      currentLevel.name,
      W / 2,
      405,
      20,
      '#ffb347'
    );

    // Automatically wrap theme text

    const words = currentLevel.theme.split(' ');

    const lines = [];

    let line = '';

    g.font = 'bold 17px Arial, sans-serif';

    for (const word of words) {

      const testLine = line
        ? `${line} ${word}`
        : word;

      if (
        g.measureText(testLine).width > W - 110 &&
        line
      ) {

        lines.push(line);

        line = word;

      } else {

        line = testLine;

      }

    }

    if (line) {
      lines.push(line);
    }

    lines.forEach((themeLine, index) => {

      text(
        themeLine,
        W / 2,
        470 + index * 28,
        17,
        '#e0f4ff'
      );

    });

    text(
      'PRESS ENTER TO BEGIN',
      W / 2,
      610,
      22,
      '#ffd166'
    );

  }

  // ============================================
  // BOSS INTRODUCTION SCREEN
  // ============================================

  function drawBossIntro() {

    g.fillStyle = 'rgba(0,12,30,.94)';

    g.fillRect(30, 300, W - 60, 360);

    g.strokeStyle = '#66d9ff';

    g.lineWidth = 2;

    g.strokeRect(30, 300, W - 60, 360);

    text(
      'FINAL LEVEL',
      W / 2,
      365,
      24,
      '#8bdfff'
    );

    text(
      'THE ICE WOLF',
      W / 2,
      430,
      36,
      '#ffffff'
    );

    text(
      'Face the ancient ruler of winter',
      W / 2,
      490,
      19,
      '#c9eaff'
    );

    text(
      'Defeat the Ice Wolf to save the shrine!',
      W / 2,
      530,
      17,
      '#ffb347'
    );

    text(
      'PRESS ENTER TO BEGIN',
      W / 2,
      605,
      22,
      '#ffd166'
    );

  }

  // ============================================
  // DRAW GAME
  // ============================================

  function draw() {

    background();

    // HUD background

    g.fillStyle = 'rgba(5,12,26,.77)';

    g.fillRect(0, 0, W, 66);

    const lv =
      level === LEVELS.length
        ? 'BOSS'
        : `${level + 1}/${LEVELS.length + 1}`;

    text(
      `LEVEL ${lv}`,
      18,
      28,
      19,
      '#c8efff',
      'left'
    );

    text(
      `SCORE ${score}`,
      W - 18,
      28,
      19,
      '#ffc078',
      'right'
    );

    text(
      `LIVES ${'♥'.repeat(Math.max(0, lives))}`,
      18,
      54,
      17,
      '#ff9695',
      'left'
    );

    // Wave counter

    if (
      level < LEVELS.length &&
      mode !== 'menu'
    ) {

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

    // Enemies

    for (const e of enemies) {

      crystal(
        e.x,
        e.y,
        e.radius,
        e.hp === e.maxHp
          ? '#0089d9'
          : '#7acef3'
      );

      text(
        String(e.hp),
        e.x,
        e.y + 6,
        18
      );

    }

    // Boss

    drawBoss();

    // Enemy projectiles

    for (const h of hazards) {

      crystal(
        h.x,
        h.y,
        13,
        '#9ee5ff'
      );

    }

    // Fire projectiles

    for (const s of shots) {

      g.beginPath();

      g.arc(
        s.x,
        s.y,
        s.r,
        0,
        Math.PI * 2
      );

      g.fillStyle = '#ffa12a';

      g.fill();

      g.strokeStyle = '#ffe8a3';

      g.lineWidth = 2;

      g.stroke();

    }

    // Fire Fox

    drawFox();

    // Aiming reticle

    if (
      mode === 'playing' ||
      mode === 'paused'
    ) {

      g.strokeStyle = 'rgba(255,220,147,.75)';

      g.lineWidth = 2;

      g.setLineDash([7, 10]);

      g.beginPath();

      g.moveTo(
        origin.x,
        origin.y - 18
      );

      g.lineTo(
        aim.x,
        aim.y
      );

      g.stroke();

      g.setLineDash([]);

      g.strokeStyle = '#ffd77d';

      g.lineWidth = 2;

      g.beginPath();

      g.arc(
        aim.x,
        aim.y,
        16,
        0,
        Math.PI * 2
      );

      g.stroke();

      g.beginPath();

      g.moveTo(aim.x - 25, aim.y);
      g.lineTo(aim.x - 9, aim.y);

      g.moveTo(aim.x + 9, aim.y);
      g.lineTo(aim.x + 25, aim.y);

      g.moveTo(aim.x, aim.y - 25);
      g.lineTo(aim.x, aim.y - 9);

      g.moveTo(aim.x, aim.y + 9);
      g.lineTo(aim.x, aim.y + 25);

      g.stroke();

    }

    // Gameplay messages

    if (
      mode === 'playing' &&
      clock < noticeUntil
    ) {

      g.fillStyle = 'rgba(0,14,30,.73)';

      g.fillRect(
        40,
        420,
        W - 80,
        56
      );

      text(
        notice,
        W / 2,
        455,
        19,
        '#fef1cb'
      );

    }

    // Screens

    if (mode === 'intro') {

      drawLevelIntro();

    } else if (mode === 'bossIntro') {

      drawBossIntro();

    } else if (mode !== 'playing') {

      overlay();

    }

  }

  // ============================================
  // MENU / PAUSE / GAME OVER
  // ============================================

  function overlay() {

    g.fillStyle = 'rgba(0,9,23,.86)';

    g.fillRect(
      36,
      315,
      W - 72,
      320
    );

    g.strokeStyle = '#63c7e7';

    g.lineWidth = 2;

    g.strokeRect(
      36,
      315,
      W - 72,
      320
    );

    if (mode === 'menu') {

      text(
        'FIRE FOX',
        W / 2,
        372,
        36,
        '#ffa64b'
      );

      text(
        'VS ICE WOLF',
        W / 2,
        412,
        32,
        '#a5eaff'
      );

      text(
        'FROZEN SIEGE',
        W / 2,
        447,
        20
      );

      text(
        `${LEVELS.length + 1} LEVELS · FINAL BOSS`,
        W / 2,
        494,
        17,
        '#d7eeff'
      );

      text(
        'ARROW KEYS: MOVE AIM',
        W / 2,
        532,
        18
      );

      text(
        'SPACE: HOLD TO SHOOT',
        W / 2,
        561,
        18
      );

      text(
        'PRESS ENTER TO START',
        W / 2,
        602,
        21,
        '#ffc078'
      );

    } else if (mode === 'paused') {

      text(
        'PAUSED',
        W / 2,
        433,
        45,
        '#bdeafc'
      );

      text(
        'PRESS P TO RESUME',
        W / 2,
        510,
        22
      );

    } else {

      text(
        mode === 'win'
          ? 'VICTORY!'
          : 'GAME OVER',
        W / 2,
        425,
        43,
        mode === 'win'
          ? '#90ffb2'
          : '#ff9c87'
      );

      text(
        mode === 'win'
          ? 'THE ICE WOLF IS DEFEATED'
          : 'THE SHRINE HAS FALLEN',
        W / 2,
        480,
        19
      );

      text(
        `FINAL SCORE: ${score}`,
        W / 2,
        526,
        24,
        '#ffd58b'
      );

      text(
        'PRESS ENTER TO PLAY AGAIN',
        W / 2,
        582,
        20
      );

    }

  }

  // ============================================
  // MAIN GAME LOOP
  // ============================================

  function frame(now) {

    const dt = last
      ? Math.min((now - last) / 1000, 0.04)
      : 0;

    last = now;

    update(dt);

    draw();

    requestAnimationFrame(frame);

  }

  // ============================================
  // KEYBOARD CONTROLS
  // ============================================

  window.addEventListener('keydown', e => {

    if ([
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Space'
    ].includes(e.code)) {

      e.preventDefault();

    }

    if (
      e.repeat &&
      (
        e.code === 'Enter' ||
        e.code === 'KeyP'
      )
    ) {
      return;
    }

    // Enter key

    if (e.code === 'Enter') {

      if (
        mode === 'menu' ||
        mode === 'win' ||
        mode === 'gameover'
      ) {

        reset();

      } else if (
        mode === 'intro' ||
        mode === 'bossIntro'
      ) {

        mode = 'playing';

        shootCooldown = 0;

      }

    }

    // Pause key

    else if (e.code === 'KeyP') {

      if (mode === 'playing') {

        mode = 'paused';

      } else if (mode === 'paused') {

        mode = 'playing';

      }

    }

    keys.add(e.code);

  });

  window.addEventListener('keyup', e => {

    keys.delete(e.code);

  });

  window.addEventListener('blur', () => {

    keys.clear();

    if (mode === 'playing') {

      mode = 'paused';

    }

  });

  // ============================================
  // START GAME ENGINE
  // ============================================

  requestAnimationFrame(frame);

})();
