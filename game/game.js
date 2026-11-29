'use strict';

/* ============================================================
   صيّاد الموجات  —  كل كود اللعبة هنا في الملف ده
   ------------------------------------------------------------
   الترتيب:
   ١) الإعدادات (السرعة / الصعوبة / الألوان)  ← غيّر من هنا
   ٢) تجهيز الشاشة
   ٣) حالة اللعبة
   ٤) الأعداء والرصاص والصناديق
   ٥) التحكم (السحب بالإيد)
   ٦) الحسابات (الحركة والتصادم)
   ٧) الرسم
   ٨) الصوت
   ٩) اللوب
   ============================================================ */


/* ============================================================
   ١) الإعدادات — الأرقام اللي هتلعب فيها
   ============================================================ */

const SETTINGS = {

  // ---------- السرعة ----------
  playerSpeed: 260,        // سرعة اللاعب (كل ما تزودها بيبقى أسرع)
  enemySpeed: 95,          // سرعة الأعداء الأساسية
  bulletSpeed: 620,        // سرعة رصاصك

  // ---------- الصعوبة ----------
  difficulty: 1,           // 1 = عادي | 1.4 = صعب | 0.7 = سهل
  bossTime: 60,            // البوس بيوصل بعد كام ثانية
  fireRate: 0.30,          // ثانية بين كل طلقة (أقل = نار أسرع)

  // ---------- الألوان ----------
  colors: {
    background: '#080d1a',
    grid: 'rgba(80, 140, 255, 0.09)',
    player: '#42e8ff',
    bullet: '#ffe066',
    enemy: '#ff4d6d',
    runner: '#ffa94d',
    shooter: '#b197fc',
    tank: '#63e6be',
    boss: '#ff2e63',
    heal: '#37d67a',
    power: '#ffe066',
    stick: 'rgba(120, 200, 255, 0.20)',
  },
};


/* ============================================================
   ٢) تجهيز الشاشة
   ============================================================ */

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const el = {
  hud: document.getElementById('hud'),
  score: document.getElementById('score'),
  time: document.getElementById('time'),
  best: document.getElementById('best'),
  hpbar: document.getElementById('hpbar'),
  bosswrap: document.getElementById('bosswrap'),
  bossbar: document.getElementById('bossbar'),
  menu: document.getElementById('menu'),
  end: document.getElementById('end'),
  endTitle: document.getElementById('endTitle'),
  endLine: document.getElementById('endLine'),
  endScore: document.getElementById('endScore'),
  endTime: document.getElementById('endTime'),
  endKills: document.getElementById('endKills'),
  bestMenu: document.getElementById('bestMenu'),
  bestEnd: document.getElementById('bestEnd'),
  playBtn: document.getElementById('playBtn'),
  againBtn: document.getElementById('againBtn'),
};

let W = 0;          // عرض الشاشة
let H = 0;          // طول الشاشة
let scale = 1;      // مقياس بيكبر/يصغر حسب حجم الشاشة
let vignette = null;

function resize() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
  W = rect.width;
  H = rect.height;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // على الموبايل الصغير نصغّر شوية، وعلى التابلت نكبّر شوية
  scale = Math.max(0.8, Math.min(1.5, Math.min(W, H) / 400));

  // ظل حوالين الشاشة (بيخلي الصورة شكلها أعمق)
  vignette = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.78);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.72)');
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 250));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resize);


/* ============================================================
   ٣) حالة اللعبة
   ============================================================ */

const C = SETTINGS.colors;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// تخزين أحسن رقم — ملفوف عشان مايكسرش اللعبة لو التخزين مقفول
function loadBest() {
  // جوه التطبيق بنسأل أندرويد، ولو على لينك بنستخدم تخزين المتصفح
  try { if (window.AndroidStore) return Number(window.AndroidStore.getBest()) || 0; } catch (e) {}
  try { return Number(localStorage.getItem('sayyad_best') || 0); } catch (e) { return 0; }
}
function saveBest(v) {
  try { if (window.AndroidStore) { window.AndroidStore.setBest(Math.floor(v)); return; } } catch (e) {}
  try { localStorage.setItem('sayyad_best', String(v)); } catch (e) {}
}

const game = {
  state: 'menu',       // menu | playing | won | dead
  time: 0,             // ثواني اللعب
  score: 0,
  kills: 0,
  shake: 0,
  bossSpawned: false,
  spawnTimer: 0,
  flash: 0,            // وميض أحمر لما تتضرب
  best: loadBest(),
};

const player = {
  x: 0, y: 0, r: 15,
  hp: 100, maxHp: 100,
  dmg: 12,
  fireRate: SETTINGS.fireRate,
  cool: 0,
  inv: 0,              // ثواني الحماية بعد ما يتضرب
  aim: 0,              // اتجاه السلاح
};

let enemies = [];
let bullets = [];
let enemyBullets = [];
let pickups = [];
let particles = [];
let floats = [];       // نصوص طايرة زي +30
let rings = [];        // دواير بتكبر لما عدو يموت
let boss = null;

/* السحب بالإيد */
const stick = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0, dx: 0, dy: 0 };
const keys = {};

const MAX_R = 62;      // أقصى مسافة للسحب
let muzzle = 0;        // وميض السلاح لحظة الرمي


/* ============================================================
   ٤) الأعداء والرصاص والصناديق
   ============================================================ */

const ENEMY_TYPES = {
  walker:  { r: 14, hp: 26,  speed: 1.00, dmg: 12, score: 10, color: C.enemy },
  runner:  { r: 11, hp: 16,  speed: 1.85, dmg: 8,  score: 15, color: C.runner },
  shooter: { r: 15, hp: 38,  speed: 0.65, dmg: 10, score: 25, color: C.shooter },
  tank:    { r: 23, hp: 105, speed: 0.50, dmg: 20, score: 40, color: C.tank },
};

function pickEnemyType(t) {
  const r = Math.random();
  if (t < 14) return 'walker';
  if (t < 30) return r < 0.72 ? 'walker' : 'runner';
  if (t < 48) return r < 0.50 ? 'walker' : r < 0.78 ? 'runner' : 'shooter';
  return r < 0.36 ? 'walker' : r < 0.60 ? 'runner' : r < 0.85 ? 'shooter' : 'tank';
}

function spawnEnemy(type) {
  const t = ENEMY_TYPES[type];
  const side = Math.floor(Math.random() * 4);
  const pad = 40 * scale;
  let x, y;
  if (side === 0) { x = rnd(0, W); y = -pad; }
  else if (side === 1) { x = W + pad; y = rnd(0, H); }
  else if (side === 2) { x = rnd(0, W); y = H + pad; }
  else { x = -pad; y = rnd(0, H); }

  const hpBoost = 1 + game.time / 120;   // الأعداء بيقووا شوية مع الوقت
  enemies.push({
    type, x, y,
    r: t.r * scale,
    hp: t.hp * hpBoost,
    maxHp: t.hp * hpBoost,
    speed: t.speed * SETTINGS.enemySpeed * scale * SETTINGS.difficulty,
    dmg: t.dmg,
    score: t.score,
    color: t.color,
    shootCool: rnd(0.8, 2.2),
    hit: 0,
    wobble: rnd(0, 6.28),
  });
  burst(x, y, t.color, 3);
}

function spawnBoss() {
  const fromLeft = Math.random() < 0.5;
  boss = {
    x: fromLeft ? -60 : W + 60,
    y: H / 2,
    r: 44 * scale,
    hp: 900 * SETTINGS.difficulty,
    maxHp: 900 * SETTINGS.difficulty,
    speed: 46 * scale,
    dmg: 24,
    shootCool: 1.6,
    hit: 0,
    phase: 0,
  };
  game.bossSpawned = true;
  el.bosswrap.classList.remove('hide');
  game.shake = 14;
  Sound.boss();
}

function shoot() {
  const target = nearestEnemy();
  if (!target) return;
  const ang = Math.atan2(target.y - player.y, target.x - player.x);
  player.aim = ang;
  bullets.push({
    x: player.x + Math.cos(ang) * (player.r + 6),
    y: player.y + Math.sin(ang) * (player.r + 6),
    vx: Math.cos(ang) * SETTINGS.bulletSpeed * scale,
    vy: Math.sin(ang) * SETTINGS.bulletSpeed * scale,
    r: 4 * scale,
    dmg: player.dmg,
    life: 1.4,
  });
  game.shake = Math.max(game.shake, 2.5);
  muzzle = 0.07;
  Sound.shoot();
}

function nearestEnemy() {
  let best = null, bestD = Infinity;
  for (const e of enemies) {
    const d = dist(e, player);
    if (d < bestD) { bestD = d; best = e; }
  }
  if (boss) {
    const d = dist(boss, player);
    if (d < bestD) { bestD = d; best = boss; }
  }
  return bestD < 620 * scale ? best : null;
}

function enemyShoot(e) {
  const ang = Math.atan2(player.y - e.y, player.x - e.x);
  enemyBullets.push({
    x: e.x, y: e.y,
    vx: Math.cos(ang) * 210 * scale * SETTINGS.difficulty,
    vy: Math.sin(ang) * 210 * scale * SETTINGS.difficulty,
    r: 5 * scale,
    dmg: e.dmg || 10,
    life: 3.2,
  });
  Sound.enemyShot();
}

function bossBurst(b) {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const ang = (Math.PI * 2 * i) / n + b.phase;
    enemyBullets.push({
      x: b.x, y: b.y,
      vx: Math.cos(ang) * 190 * scale,
      vy: Math.sin(ang) * 190 * scale,
      r: 6 * scale,
      dmg: 12,
      life: 3.5,
    });
  }
  game.shake = 8;
  Sound.enemyShot();
}

function dropPickup(x, y) {
  if (Math.random() > 0.16) return;
  const kind = Math.random() < 0.62 ? 'heal' : 'power';
  pickups.push({ x, y, r: 11 * scale, kind, bob: 0, life: 12 });
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, Math.PI * 2);
    const sp = rnd(40, 190) * scale;
    particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: rnd(1.5, 4) * scale,
      color,
      life: rnd(0.25, 0.6),
      maxLife: 0.6,
    });
  }
}

// دايرة بتكبر وتختفي (لحظة موت أو ضربة)
function ring(x, y, color, maxR) {
  rings.push({ x, y, r: maxR * 0.15, maxR, color, life: 0.42, maxLife: 0.42 });
}

function addFloat(x, y, text, color) {
  floats.push({ x, y, text, color, life: 1.1 });
}


/* ============================================================
   ٥) التحكم — السحب في أي مكان في الشاشة
   ============================================================ */

function startStick(x, y, id) {
  stick.active = true;
  stick.id = id;
  stick.ox = x; stick.oy = y;
  stick.x = x; stick.y = y;
  stick.dx = 0; stick.dy = 0;
}

function moveStick(x, y) {
  const dx = x - stick.ox;
  const dy = y - stick.oy;
  const len = Math.hypot(dx, dy);
  const maxR = MAX_R * scale;
  const k = len > maxR ? maxR / len : 1;
  stick.x = stick.ox + dx * k;
  stick.y = stick.oy + dy * k;
  stick.dx = (dx * k) / maxR;
  stick.dy = (dy * k) / maxR;
}

function endStick() {
  stick.active = false;
  stick.id = null;
  stick.dx = 0; stick.dy = 0;
}

canvas.addEventListener('pointerdown', (e) => {
  if (game.state !== 'playing') return;
  if (canvas.setPointerCapture) canvas.setPointerCapture(e.pointerId);
  startStick(e.clientX, e.clientY, e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!stick.active || e.pointerId !== stick.id) return;
  moveStick(e.clientX, e.clientY);
});

['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => {
  canvas.addEventListener(ev, (e) => {
    if (e.pointerId === stick.id) endStick();
  });
});

// لو التليفون قديم ومش بيفهم pointer events، بنستخدم اللمس العادي
if (!window.PointerEvent) {
  canvas.addEventListener('touchstart', (e) => {
    if (game.state !== 'playing') return;
    const t = e.changedTouches[0];
    startStick(t.clientX, t.clientY, t.identifier);
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    if (!stick.active) return;
    for (const t of e.changedTouches) {
      if (t.identifier === stick.id) moveStick(t.clientX, t.clientY);
    }
    e.preventDefault();
  }, { passive: false });

  ['touchend', 'touchcancel'].forEach((ev) => {
    canvas.addEventListener(ev, (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === stick.id) endStick();
      }
    });
  });
}

// كيبورد للتجربة على الكمبيوتر
window.addEventListener('keydown', (e) => { keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

function inputVector() {
  let ix = 0, iy = 0;
  if (stick.active) { ix = stick.dx; iy = stick.dy; }
  if (keys['arrowleft'] || keys['a']) ix -= 1;
  if (keys['arrowright'] || keys['d']) ix += 1;
  if (keys['arrowup'] || keys['w']) iy -= 1;
  if (keys['arrowdown'] || keys['s']) iy += 1;
  const len = Math.hypot(ix, iy);
  if (len > 1) { ix /= len; iy /= len; }
  return { ix, iy };
}


/* ============================================================
   ٦) الحسابات — الحركة والتصادم
   ============================================================ */

function resetGame() {
  game.state = 'playing';
  game.time = 0;
  game.score = 0;
  game.kills = 0;
  game.shake = 0;
  game.flash = 0;
  game.bossSpawned = false;
  game.spawnTimer = 0.4;

  player.x = W / 2;
  player.y = H / 2;
  player.r = 15 * scale;
  player.hp = 100;
  player.maxHp = 100;
  player.dmg = 12;
  player.fireRate = SETTINGS.fireRate;
  player.cool = 0;
  player.inv = 0;
  player.aim = -Math.PI / 2;

  enemies = [];
  bullets = [];
  enemyBullets = [];
  pickups = [];
  particles = [];
  floats = [];
  rings = [];
  boss = null;
  endStick();

  for (let i = 0; i < 3; i++) spawnEnemy(pickEnemyType(0));

  el.bosswrap.classList.add('hide');
  el.menu.classList.add('hide');
  el.end.classList.add('hide');
  el.hud.classList.remove('hide');
  updateHud();
}

function hurtPlayer(amount) {
  if (player.inv > 0 || game.state !== 'playing') return;
  player.hp -= amount;
  player.inv = 0.85;
  game.shake = Math.max(game.shake, 10);
  game.flash = 0.55;
  burst(player.x, player.y, '#ff6b81', 12);
  ring(player.x, player.y, '#ff6b81', player.r * 3);
  Sound.hurt();
  if (navigator.vibrate) navigator.vibrate(35);
  if (player.hp <= 0) {
    player.hp = 0;
    endGame(false);
  }
  updateHud();
}

function endGame(won) {
  game.state = won ? 'won' : 'dead';
  endStick();
  if (game.score > game.best) {
    game.best = Math.floor(game.score);
    saveBest(game.best);
  }
  el.endTitle.textContent = won ? 'كسبت!' : 'متت';
  el.endLine.textContent = won
    ? 'قتلت البوس وخلصت اللعبة. ده رقمك:'
    : 'الموجة غلبتك المرة دي. جرّب تاني:';
  el.endScore.textContent = Math.floor(game.score);
  el.endTime.textContent = Math.floor(game.time) + 'ث';
  el.endKills.textContent = game.kills;
  el.bestEnd.textContent = game.best;
  el.bestMenu.textContent = game.best;
  el.hud.classList.add('hide');
  el.end.classList.remove('hide');
  if (won) Sound.win(); else Sound.lose();
}

function update(dt) {
  game.time += dt;
  if (game.flash > 0) game.flash -= dt * 2;

  /* ---- حركة اللاعب ---- */
  const { ix, iy } = inputVector();
  const sp = SETTINGS.playerSpeed * scale;
  const topLimit = player.r + 66 * scale;      // مايطلعش تحت الشريط اللي فوق
  player.x = clamp(player.x + ix * sp * dt, player.r, W - player.r);
  player.y = clamp(player.y + iy * sp * dt, topLimit, H - player.r);
  if (player.inv > 0) player.inv -= dt;

  /* ---- الرمي التلقائي ---- */
  player.cool -= dt;
  if (player.cool <= 0) {
    shoot();
    player.cool = player.fireRate;
  }

  /* ---- توليد الأعداء ---- */
  if (!game.bossSpawned) {
    game.spawnTimer -= dt;
    if (game.spawnTimer <= 0) {
      const gap = Math.max(0.30, 0.95 - game.time * 0.011) / SETTINGS.difficulty;
      game.spawnTimer = gap;
      if (enemies.length < 30) spawnEnemy(pickEnemyType(game.time));
    }
    if (game.time >= SETTINGS.bossTime) spawnBoss();
  }

  /* ---- الأعداء ---- */
  for (const e of enemies) {
    e.hit = Math.max(0, e.hit - dt * 6);
    e.wobble += dt * 4;
    const ang = Math.atan2(player.y - e.y, player.x - e.x);
    const d = dist(e, player);

    if (e.type === 'shooter') {
      // الشوتر بيفضل بعيد وبيرمي
      const want = 240 * scale;
      const move = d > want + 30 ? 1 : d < want - 30 ? -1 : 0;
      e.x += Math.cos(ang) * e.speed * move * dt;
      e.y += Math.sin(ang) * e.speed * move * dt;
      e.x += Math.cos(e.wobble) * 18 * scale * dt;
      e.shootCool -= dt;
      if (e.shootCool <= 0 && d < 520 * scale) {
        enemyShoot(e);
        e.shootCool = rnd(1.6, 2.6);
      }
    } else {
      e.x += Math.cos(ang) * e.speed * dt;
      e.y += Math.sin(ang) * e.speed * dt;
    }

    if (d < e.r + player.r) hurtPlayer(e.dmg);
  }

  /* ---- البوس ---- */
  if (boss) {
    boss.hit = Math.max(0, boss.hit - dt * 6);
    boss.phase += dt * 1.4;
    const ang = Math.atan2(player.y - boss.y, player.x - boss.x);
    boss.x += Math.cos(ang) * boss.speed * dt;
    boss.y += Math.sin(ang) * boss.speed * dt;
    boss.shootCool -= dt;
    if (boss.shootCool <= 0) {
      bossBurst(boss);
      boss.shootCool = Math.max(1.2, 2.6 - (1 - boss.hp / boss.maxHp) * 1.2);
    }
    if (dist(boss, player) < boss.r + player.r) hurtPlayer(boss.dmg);
  }

  /* ---- رصاصك ---- */
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let gone = b.life <= 0 || b.x < -30 || b.x > W + 30 || b.y < -30 || b.y > H + 30;

    if (!gone) {
      for (const e of enemies) {
        if (Math.hypot(e.x - b.x, e.y - b.y) < e.r + b.r) {
          e.hp -= b.dmg;
          e.hit = 1;
          burst(b.x, b.y, e.color, 4);
          Sound.hit();
          gone = true;
          break;
        }
      }
    }
    if (!gone && boss && Math.hypot(boss.x - b.x, boss.y - b.y) < boss.r + b.r) {
      boss.hp -= b.dmg;
      boss.hit = 1;
      burst(b.x, b.y, C.boss, 5);
      Sound.hit();
      gone = true;
    }
    if (gone) bullets.splice(i, 1);
  }

  /* ---- موت الأعداء ---- */
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    if (e.hp <= 0) {
      game.kills++;
      game.score += e.score;
      burst(e.x, e.y, e.color, 14);
      ring(e.x, e.y, e.color, e.r * 3.2);
      dropPickup(e.x, e.y);
      Sound.boom();
      enemies.splice(i, 1);
    }
  }

  /* ---- البوس مات = كسبت ---- */
  if (boss && boss.hp <= 0) {
    burst(boss.x, boss.y, C.boss, 60);
    game.score += 500;
    game.kills++;
    boss = null;
    el.bosswrap.classList.add('hide');
    game.shake = 18;
    endGame(true);
    return;
  }
  if (boss) el.bossbar.style.width = Math.max(0, (boss.hp / boss.maxHp) * 100) + '%';

  /* ---- رصاص الأعداء ---- */
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    let gone = b.life <= 0 || b.x < -40 || b.x > W + 40 || b.y < -40 || b.y > H + 40;
    if (!gone && Math.hypot(b.x - player.x, b.y - player.y) < b.r + player.r) {
      hurtPlayer(b.dmg);
      gone = true;
    }
    if (gone) enemyBullets.splice(i, 1);
  }

  /* ---- الصناديق ---- */
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i];
    p.bob += dt * 4;
    p.life -= dt;
    if (Math.hypot(p.x - player.x, p.y - player.y) < p.r + player.r + 6 * scale) {
      if (p.kind === 'heal') {
        player.hp = Math.min(player.maxHp, player.hp + 30);
        addFloat(p.x, p.y, '+30', C.heal);
      } else {
        player.dmg += 2;
        player.fireRate = Math.max(0.12, player.fireRate * 0.93);
        addFloat(p.x, p.y, 'قوة!', C.power);
      }
      burst(p.x, p.y, p.kind === 'heal' ? C.heal : C.power, 10);
      Sound.pickup();
      if (navigator.vibrate) navigator.vibrate(18);
      pickups.splice(i, 1);
      updateHud();
      continue;
    }
    if (p.life <= 0) pickups.splice(i, 1);
  }

  /* ---- الجزيئات والنصوص ---- */
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const f = floats[i];
    f.y -= 34 * dt;
    f.life -= dt;
    if (f.life <= 0) floats.splice(i, 1);
  }
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    r.life -= dt;
    r.r += (r.maxR - r.r) * 8 * dt;
    if (r.life <= 0) rings.splice(i, 1);
  }
  if (muzzle > 0) muzzle -= dt;

  game.shake *= 0.88;
  updateHud();
}

let lastHudScore = -1, lastHudTime = -1;

function updateHud() {
  const s = Math.floor(game.score);
  if (s !== lastHudScore) { el.score.textContent = s; lastHudScore = s; }
  const t = Math.floor(game.time);
  if (t !== lastHudTime) { el.time.textContent = t; lastHudTime = t; }
  const pct = Math.max(0, (player.hp / player.maxHp) * 100);
  el.hpbar.style.width = pct + '%';
  el.hpbar.classList.toggle('low', pct < 35);
}


/* ============================================================
   ٧) الرسم
   ============================================================ */

function drawBackground() {
  ctx.fillStyle = C.background;
  ctx.fillRect(0, 0, W, H);

  // شبكة خفيفة
  ctx.strokeStyle = C.grid;
  ctx.lineWidth = 1;
  const gap = 46 * scale;
  ctx.beginPath();
  for (let x = 0; x < W; x += gap) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
  for (let y = 0; y < H; y += gap) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
  ctx.stroke();

  // دايرة خفيفة حوالين اللاعب
  ctx.beginPath();
  ctx.arc(player.x, player.y, 90 * scale, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(66, 232, 255, 0.07)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawPlayer() {
  const blink = player.inv > 0 && Math.floor(player.inv * 20) % 2 === 0;
  ctx.globalAlpha = blink ? 0.45 : 1;

  // هالة
  const g = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, player.r * 3);
  g.addColorStop(0, 'rgba(66, 232, 255, 0.30)');
  g.addColorStop(1, 'rgba(66, 232, 255, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.r * 3, 0, Math.PI * 2);
  ctx.fill();

  // السلاح
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.aim);
  ctx.fillStyle = '#dfefff';
  ctx.fillRect(player.r * 0.4, -3 * scale, player.r * 1.3, 6 * scale);
  if (muzzle > 0) {
    ctx.beginPath();
    ctx.moveTo(player.r * 1.7, 0);
    ctx.lineTo(player.r * 1.0, -6 * scale);
    ctx.lineTo(player.r * 1.0, 6 * scale);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 240, 160, 0.95)';
    ctx.fill();
  }
  ctx.restore();

  // الجسم
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
  ctx.fillStyle = C.player;
  ctx.fill();
  ctx.lineWidth = 2.5 * scale;
  ctx.strokeStyle = '#eaffff';
  ctx.stroke();

  ctx.globalAlpha = 1;
}

function drawEnemy(e) {
  const wob = Math.sin(e.wobble) * 1.5 * scale;
  if (e.type === 'runner') {
    const a = Math.atan2(player.y - e.y, player.x - e.x);
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(e.r, 0);
    ctx.lineTo(-e.r * 0.8, e.r * 0.8);
    ctx.lineTo(-e.r * 0.8, -e.r * 0.8);
    ctx.closePath();
    ctx.fillStyle = e.hit > 0 ? '#fff' : e.color;
    ctx.fill();
    ctx.restore();
    return;
  }
  if (e.type === 'tank') {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.rotate(e.wobble * 0.3);
    ctx.fillStyle = e.hit > 0 ? '#fff' : e.color;
    ctx.fillRect(-e.r, -e.r, e.r * 2, e.r * 2);
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.arc(e.x, e.y, e.r + wob, 0, Math.PI * 2);
  ctx.fillStyle = e.hit > 0 ? '#fff' : e.color;
  ctx.fill();
  if (e.hit <= 0) {
    ctx.lineWidth = 2 * scale;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();
    // لمعة صغيرة من فوق
    ctx.beginPath();
    ctx.arc(e.x - e.r * 0.3, e.y - e.r * 0.3, e.r * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.fill();
  }
  if (e.type === 'shooter') {
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#2a0f4a';
    ctx.fill();
  }
}

function drawBoss() {
  const pulse = 1 + Math.sin(boss.phase * 2) * 0.04;

  // هالة البوس
  const g = ctx.createRadialGradient(boss.x, boss.y, boss.r * 0.6, boss.x, boss.y, boss.r * 2.4);
  g.addColorStop(0, 'rgba(255, 46, 99, 0.28)');
  g.addColorStop(1, 'rgba(255, 46, 99, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, boss.r * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(boss.x, boss.y, boss.r * pulse, 0, Math.PI * 2);
  ctx.fillStyle = boss.hit > 0 ? '#fff' : C.boss;
  ctx.fill();
  ctx.lineWidth = 4 * scale;
  ctx.strokeStyle = 'rgba(255, 200, 220, 0.85)';
  ctx.stroke();

  // عين
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, boss.r * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#1a0210';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(boss.x, boss.y, boss.r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe066';
  ctx.fill();
}

function drawStick() {
  if (!stick.active) return;
  const maxR = MAX_R * scale;
  ctx.beginPath();
  ctx.arc(stick.ox, stick.oy, maxR, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10, 25, 45, 0.32)';
  ctx.fill();
  ctx.strokeStyle = C.stick;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(stick.x, stick.y, maxR * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(120, 220, 255, 0.55)';
  ctx.fill();
}

function draw() {
  ctx.save();
  if (game.shake > 0.4) {
    ctx.translate(rnd(-game.shake, game.shake) * 0.5, rnd(-game.shake, game.shake) * 0.5);
  }

  drawBackground();

  // الصناديق
  for (const p of pickups) {
    const s = p.r * 0.9;
    const y = p.y + Math.sin(p.bob) * 3 * scale;
    ctx.save();
    ctx.translate(p.x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = p.kind === 'heal' ? C.heal : C.power;
    ctx.globalAlpha = p.life < 3 && Math.floor(p.life * 6) % 2 === 0 ? 0.35 : 1;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#06202e';
    ctx.font = 'bold ' + (13 * scale) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.kind === 'heal' ? '+' : '\u2191', p.x, y);
  }

  for (const e of enemies) drawEnemy(e);
  if (boss) drawBoss();

  // رصاصك — بإضاءة
  ctx.globalCompositeOperation = 'lighter';
  for (const b of bullets) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 3);
    g.addColorStop(0, 'rgba(255, 240, 160, 0.95)');
    g.addColorStop(1, 'rgba(255, 200, 60, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 235, 140, 0.75)';
    ctx.lineWidth = b.r * 1.1;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.022, b.y - b.vy * 0.022);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  // الدواير
  for (const r of rings) {
    ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.8;
    ctx.strokeStyle = r.color;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // الجزيئات
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';

  // رصاص الأعداء
  for (const b of enemyBullets) {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = '#ff8fa3';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r * 1.9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 80, 120, 0.20)';
    ctx.fill();
  }

  drawPlayer();

  // النصوص الطايرة
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const f of floats) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.font = 'bold ' + (15 * scale) + 'px sans-serif';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  drawStick();
  ctx.restore();

  // ظل حوالين الشاشة
  if (vignette) {
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);
  }

  // وميض أحمر لما تتضرب
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(255, 40, 70, ' + (game.flash * 0.35) + ')';
    ctx.fillRect(0, 0, W, H);
  }

  // نبض أحمر لما الصحة تقل
  if (game.state === 'playing' && player.hp > 0 && player.hp < 35) {
    const a = 0.10 + Math.sin(game.time * 8) * 0.05;
    ctx.fillStyle = 'rgba(255, 30, 60, ' + a + ')';
    ctx.fillRect(0, 0, W, H);
  }
}


/* ============================================================
   ٨) الصوت — كله متولّد من الكود، مفيش ملفات صوت
   ============================================================ */

const Sound = {
  ac: null,
  master: null,
  noiseBuf: null,
  last: {},          // عشان نمنع تكرار الصوت أكتر من اللازم

  init() {
    if (this.ac) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ac = new AC();
    this.master = this.ac.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ac.destination);

    // ضوضاء جاهزة للانفجارات
    const len = this.ac.sampleRate * 0.4;
    const buf = this.ac.createBuffer(1, len, this.ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;
  },

  resume() {
    if (this.ac && this.ac.state === 'suspended') this.ac.resume();
  },

  // نغمة بسيطة
  tone(freq, dur, type, vol, slideTo) {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    const o = this.ac.createOscillator();
    const g = this.ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },

  // ضوضاء (انفجار)
  noise(dur, vol, freq) {
    if (!this.ac || !this.noiseBuf) return;
    const t = this.ac.currentTime;
    const src = this.ac.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ac.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq || 1200, t);
    f.frequency.exponentialRampToValueAtTime(180, t + dur);
    const g = this.ac.createGain();
    g.gain.setValueAtTime(vol || 0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur);
  },

  // كل صوت بيتنادى من اللعبة
  shoot()     { this.tone(880, 0.05, 'square', 0.035, 320); },
  hit()       { this.tone(300, 0.04, 'square', 0.03, 160); },
  boom()      { this.noise(0.28, 0.14, 900); },
  pickup()    { this.tone(660, 0.08, 'triangle', 0.09, 990); this.tone(990, 0.1, 'triangle', 0.06, 1320); },
  hurt()      { this.tone(160, 0.22, 'sawtooth', 0.11, 70); this.noise(0.18, 0.1, 500); },
  enemyShot() { this.tone(420, 0.05, 'sawtooth', 0.022, 260); },
  boss()      { this.tone(70, 0.9, 'sawtooth', 0.16, 40); this.noise(0.8, 0.12, 400); },
  win()       { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.1), i * 130)); },
  lose()      { [392, 330, 262].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'sawtooth', 0.1), i * 180)); },
};


/* ============================================================
   ٩) اللوب
   ============================================================ */

let lastTime = 0;

function loop(now) {
  if (!lastTime) lastTime = now;
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.05) dt = 0.05;      // حماية لو التليفون اتقل

  if (game.state === 'playing') {
    update(dt);
  }
  draw();
  requestAnimationFrame(loop);
}


/* ============================================================
   تشغيل
   ============================================================ */

function start() {
  resize();
  el.bestMenu.textContent = game.best;
  el.best.textContent = game.best;
  requestAnimationFrame(loop);
}

function beginRun() {
  Sound.init();
  Sound.resume();
  resize();
  resetGame();
}

el.playBtn.addEventListener('click', beginRun);
el.againBtn.addEventListener('click', beginRun);

// أول لمسة في الشاشة بتفتح الصوت (شرط أندرويد)
window.addEventListener('pointerdown', () => { Sound.init(); Sound.resume(); }, { once: true });

// لما التطبيق يروح للخلف نوقف الحسابات
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { lastTime = 0; endStick(); }
});

// خدمة التطبيق (بتشتغل بس لما اللعبة تكون على لينك، مش جوه التطبيق)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// سطرين مفيدين لو حبيت تجرب من كونسول المتصفح
window.SETTINGS = SETTINGS;
window.game = game;
window.player = player;
window.dbg = () => ({ enemies: enemies.length, bullets: bullets.length, enemyBullets: enemyBullets.length, pickups: pickups.length });

start();
