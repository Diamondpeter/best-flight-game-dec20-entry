// Neon Canyon Glide — one-control flight game, hand-authored for make.fun.
// Hold to climb, release to dive, mouse left/right to bank. 60-second runs:
// scoop lantern orbs, thread the golden target ring, graze spires for combos.
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = Number(params.get('seed') || 7);
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };

const S = {
  mode: shot === 'end' ? 'end' : shot === 'play' ? 'play' : 'start',
  t: 0, timeLeft: 60, score: 0, combo: 1, bestCombo: 1, hull: 3,
  px: 0, py: 0.55, vy: 0, bank: 0, hold: false, mouseX: 0.5,
  speed: 142, shake: 0, flash: '', flashT: 0, orbsGot: 0, grazes: 0,
  items: [], parts: [], spawnT: 0, ringT: 6, dist: 0,
};
if (shot === 'play') { S.score = 1240; S.combo = 6; S.bestCombo = 6; S.timeLeft = 37; S.orbsGot = 14; S.grazes = 5; }
if (shot === 'end') { S.score = 2860; S.bestCombo = 9; S.orbsGot = 23; S.grazes = 8; S.timeLeft = 0; }

function spawn(kind, z) {
  S.items.push({ kind, x: (rnd() * 2 - 1) * 0.72, y: 0.18 + rnd() * 0.62, z: z ?? 1, hit: false, grazed: false, spin: rnd() * 6.28 });
}
for (let i = 0; i < 14; i++) spawn(i % 4 === 3 ? 'spire' : 'orb', 0.12 + i * 0.065);
if (shot) { S.items.push({ kind: 'ring', x: 0.08, y: 0.42, z: 0.42, hit: false, grazed: false, spin: 0 }); }

let audio = null;
function blip(freq, dur = 0.09, type = 'sine', gain = 0.05) {
  if (shot) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch (e) { /* sound is optional */ }
}
function burst(x, y, color, n = 22) {
  for (let i = 0; i < n; i++) S.parts.push({ x, y, vx: (rnd() - 0.5) * 7, vy: (rnd() - 0.5) * 7, life: 0.7, color });
}
function say(text) { S.flash = text; S.flashT = 1.1; }

function reset() {
  Object.assign(S, { mode: 'play', t: 0, timeLeft: 60, score: 0, combo: 1, bestCombo: 1, hull: 3, px: 0, py: 0.55, vy: 0, shake: 0, orbsGot: 0, grazes: 0, items: [], parts: [], spawnT: 0, ringT: 6, dist: 0 });
  for (let i = 0; i < 12; i++) spawn(i % 4 === 3 ? 'spire' : 'orb', 0.2 + i * 0.07);
  say('HOLD TO CLIMB!');
}
addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); if (S.mode !== 'play') reset(); S.hold = true; }
});
addEventListener('keyup', e => { if (e.code === 'Space') S.hold = false; });
cv.addEventListener('pointerdown', e => { if (S.mode !== 'play') reset(); S.hold = true; S.mouseX = e.clientX / innerWidth; });
addEventListener('pointerup', () => S.hold = false);
addEventListener('pointermove', e => S.mouseX = e.clientX / innerWidth);

function update(dt) {
  S.t += dt;
  if (S.flashT > 0) S.flashT -= dt;
  S.shake = Math.max(0, S.shake - dt * 26);
  for (const p of S.parts) { p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.life -= dt; }
  S.parts = S.parts.filter(p => p.life > 0);
  if (S.mode !== 'play') return;
  S.timeLeft -= dt;
  if (S.timeLeft <= 0) { S.timeLeft = 0; S.mode = 'end'; blip(220, 0.4, 'triangle', 0.08); return; }
  // One control: hold climbs, release dives. Mouse x banks sideways.
  S.vy += ((S.hold ? -1.55 : 1.25) - S.vy) * Math.min(1, dt * 5);
  S.py = Math.max(0.1, Math.min(0.88, S.py + S.vy * dt * 0.42));
  const targetX = (S.mouseX - 0.5) * 1.5;
  S.bank += ((targetX - S.px) - S.bank) * Math.min(1, dt * 6);
  S.px += (targetX - S.px) * Math.min(1, dt * 3.2);
  S.speed = 128 + (0.88 - S.py) * 55 + S.combo * 2;
  S.dist += dt * S.speed;
  S.spawnT -= dt; S.ringT -= dt;
  if (S.spawnT <= 0) { spawn(rnd() < 0.3 ? 'spire' : 'orb'); S.spawnT = 0.55; }
  if (S.ringT <= 0) { spawn('ring'); S.ringT = 9; }
  const dz = dt * (0.34 + S.combo * 0.012);
  for (const it of S.items) {
    it.z -= dz; it.spin += dt * 3;
    if (it.z < 0.06 && !it.hit) {
      it.hit = true;
      const dx = Math.abs(it.x - S.px), dy = Math.abs(it.y - S.py);
      if (it.kind === 'orb' && dx < 0.24 && dy < 0.2) {
        S.score += 10 * S.combo; S.orbsGot++; burst(640 + S.px * 420, 130 + S.py * 430, '#ffd23f');
        blip(520 + S.combo * 60); say('+' + 10 * S.combo);
      } else if (it.kind === 'ring' && dx < 0.3 && dy < 0.26) {
        S.score += 100; S.combo = Math.min(12, S.combo + 2); burst(640, 360, '#ffe66d', 44);
        blip(880, 0.25, 'triangle', 0.08); say('RING! +100');
      } else if (it.kind === 'spire') {
        if (dx < 0.13 && dy < 0.3) {
          S.hull--; S.combo = 1; S.shake = 14; burst(640 + S.px * 420, 430, '#ff3860', 30);
          blip(110, 0.3, 'sawtooth', 0.09); say('HULL HIT!');
          if (S.hull <= 0) S.mode = 'end';
        } else if (dx < 0.34 && dy < 0.42) {
          S.combo = Math.min(12, S.combo + 1); S.bestCombo = Math.max(S.bestCombo, S.combo);
          S.score += 25 * S.combo; S.grazes++; S.shake = Math.max(S.shake, 4);
          burst(640 + S.px * 420, 400, '#00f5d4', 16); blip(700 + S.combo * 70); say('NEAR MISS x' + S.combo);
        }
      } else if (it.kind === 'orb') { S.combo = Math.max(1, S.combo - 1); }
    }
  }
  S.items = S.items.filter(it => it.z > -0.05);
}

function poly(points, fill) {
  ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}
function draw() {
  ctx.save();
  if (S.shake > 0 && !shot) ctx.translate((rnd() - 0.5) * S.shake, (rnd() - 0.5) * S.shake);
  // Dusk sky, sun, stars
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1b0b45'); sky.addColorStop(0.45, '#7b1e6e'); sky.addColorStop(0.72, '#ff5e3a'); sky.addColorStop(1, '#ffb347');
  ctx.fillStyle = sky; ctx.fillRect(-20, -20, W + 40, H + 40);
  ctx.fillStyle = '#ffffffcc';
  for (let i = 0; i < 70; i++) { const x = (i * 173) % W, y = (i * 97) % 300; ctx.fillRect(x, y, 2.4, 2.4); }
  const sun = ctx.createRadialGradient(640, 330, 10, 640, 330, 190);
  sun.addColorStop(0, '#fff3b0'); sun.addColorStop(0.35, '#ffd23f'); sun.addColorStop(1, '#ff5e3a00');
  ctx.fillStyle = sun; ctx.beginPath(); ctx.arc(640, 330, 190, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(640, 330, 74, 0, 6.29); ctx.fill();
  // Canyon walls (recognisable terrain) + river floor, scrolling bands
  const horizon = 345, scroll = (S.dist * 0.02 + S.t * 0.7) % 1;
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 9; i >= 0; i--) {
      const z0 = (i + scroll) / 10, z1 = (i + 1 + scroll) / 10;
      const x0 = 640 + side * (120 + z0 * z0 * 760), x1 = 640 + side * (120 + z1 * z1 * 760);
      const top0 = horizon - 40 - z0 * z0 * 330 + Math.sin(i * 2.1 + side) * 26 * z0;
      const top1 = horizon - 40 - z1 * z1 * 330 + Math.sin((i + 1) * 2.1 + side) * 26 * z1;
      poly([[x0, top0], [x1, top1], [x1, H], [x0, H]], i % 2 ? '#3d1458' : '#521b63');
      ctx.strokeStyle = '#ff2e88'; ctx.lineWidth = 2 + z0 * 3;
      ctx.beginPath(); ctx.moveTo(x0, top0); ctx.lineTo(x1, top1); ctx.stroke();
    }
  }
  poly([[520, horizon], [760, horizon], [1180, H], [100, H]], '#241047');
  poly([[612, horizon], [668, horizon], [760, H], [520, H]], '#00b4d8');
  ctx.fillStyle = '#90f1ef';
  for (let i = 0; i < 8; i++) { const z = ((i + scroll) / 8); ctx.fillRect(640 - 8 - z * 60, horizon + z * z * 360, 16 + z * 120, 3 + z * 5); }
  // Items far-to-near: orbs, spires, golden target ring
  const sorted = [...S.items].sort((a, b) => b.z - a.z);
  for (const it of sorted) {
    const s = 1 - it.z, x = 640 + it.x * (90 + s * s * 560), y = 120 + it.y * (90 + s * s * 470);
    if (it.kind === 'orb') {
      const r = 5 + s * s * 30;
      const g = ctx.createRadialGradient(x, y, 1, x, y, r * 2.2);
      g.addColorStop(0, '#fffbe6'); g.addColorStop(0.4, '#ffd23f'); g.addColorStop(1, '#ff9e0000');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2.2, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffea00'; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, 6.29); ctx.fill();
    } else if (it.kind === 'ring') {
      const r = 16 + s * s * 150;
      ctx.strokeStyle = '#ffe66d'; ctx.lineWidth = 4 + s * 12;
      ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 26;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 6.29); ctx.stroke(); ctx.shadowBlur = 0;
      ctx.strokeStyle = '#ff2e88'; ctx.lineWidth = 2 + s * 4;
      ctx.beginPath(); ctx.arc(x, y, r * 0.84, 0, 6.29); ctx.stroke();
    } else {
      const wdt = 12 + s * s * 130, hgt = 40 + s * s * 430;
      poly([[x - wdt, y + hgt * 0.55], [x, y - hgt * 0.45], [x + wdt, y + hgt * 0.55]], '#2a0a4a');
      ctx.strokeStyle = '#00f5d4'; ctx.lineWidth = 2 + s * 4;
      ctx.beginPath(); ctx.moveTo(x - wdt, y + hgt * 0.55); ctx.lineTo(x, y - hgt * 0.45); ctx.lineTo(x + wdt, y + hgt * 0.55); ctx.stroke();
    }
  }
  // Speed lines
  ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * 6.28 + S.t * 0.4, r0 = 330 + ((i * 61 + S.t * 420) % 180);
    ctx.beginPath(); ctx.moveTo(640 + Math.cos(a) * r0, 360 + Math.sin(a) * r0 * 0.62);
    ctx.lineTo(640 + Math.cos(a) * (r0 + 56), 360 + Math.sin(a) * (r0 + 56) * 0.62); ctx.stroke();
  }
  drawGlider();
  for (const p of S.parts) { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, 6.29); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawHud();
  if (S.mode === 'start') overlay('NEON CANYON GLIDE', 'HOLD to climb · RELEASE to dive · mouse banks', 'Click or press SPACE to fly — 60 seconds!');
  if (S.mode === 'end') overlay('RUN COMPLETE', `Score ${S.score} · Best combo x${S.bestCombo} · Orbs ${S.orbsGot} · Near misses ${S.grazes}`, 'Click or press SPACE to fly again');
}

function drawGlider() {
  const x = 640 + S.px * 420, y = 150 + S.py * 400 + Math.sin(S.t * 3) * 5;
  ctx.save(); ctx.translate(x, y); ctx.rotate(S.bank * 0.55);
  // Engine glow + trail
  const glow = ctx.createRadialGradient(0, 34, 2, 0, 34, 90);
  glow.addColorStop(0, '#00f5d4cc'); glow.addColorStop(1, '#00f5d400');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, 34, 90, 0, 6.29); ctx.fill();
  // Swept wings, fuselage, tail — large in frame, chase view
  poly([[-235, 58], [-52, -6], [-30, 30], [-120, 66]], '#ff2e88');
  poly([[235, 58], [52, -6], [30, 30], [120, 66]], '#ff2e88');
  poly([[-235, 58], [-120, 66], [-150, 40]], '#ffd23f');
  poly([[235, 58], [120, 66], [150, 40]], '#ffd23f');
  poly([[0, -118], [34, 18], [22, 72], [-22, 72], [-34, 18]], '#f8f7ff');
  poly([[0, -118], [20, -30], [-20, -30]], '#00b4d8');
  ctx.fillStyle = '#12082b'; ctx.beginPath(); ctx.ellipse(0, -38, 17, 34, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#90f1ef'; ctx.beginPath(); ctx.ellipse(-5, -50, 7, 18, -0.3, 0, 6.29); ctx.fill();
  poly([[-58, 74], [0, 44], [58, 74], [30, 84], [-30, 84]], '#7b1e6e');
  ctx.fillStyle = '#ffe66d'; ctx.beginPath(); ctx.arc(-228, 56, 8, 0, 6.29); ctx.arc(228, 56, 8, 0, 6.29); ctx.fill();
  ctx.restore();
}

function gauge(x, y, label, value, frac, color) {
  ctx.fillStyle = '#0d0524dd'; ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 40, 0, 6.29); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(x, y, 31, 2.4, 2.4 + Math.max(0, Math.min(1, frac)) * 4.4); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 17px Verdana';
  ctx.fillText(value, x, y + 3);
  ctx.fillStyle = color; ctx.font = 'bold 11px Verdana'; ctx.fillText(label, x, y + 21);
}
function drawHud() {
  const alt = Math.round(420 + (0.88 - S.py) * 2600);
  const hdg = String(Math.round((285 + S.px * 38 + 360) % 360)).padStart(3, '0');
  ctx.fillStyle = '#0d0524bb'; ctx.fillRect(0, 0, W, 64);
  ctx.textAlign = 'left'; ctx.fillStyle = '#00f5d4'; ctx.font = 'bold 25px Verdana';
  ctx.fillText(`ALT ${alt} FT`, 26, 42);
  ctx.fillStyle = '#ffd23f'; ctx.fillText(`SPD ${Math.round(S.speed)} KT`, 268, 42);
  ctx.fillStyle = '#ff8fab'; ctx.fillText(`HDG ${hdg}°`, 452, 42);
  ctx.textAlign = 'right'; ctx.fillStyle = '#fff';
  ctx.fillText(`SCORE ${S.score}`, 1254, 42);
  ctx.textAlign = 'center'; ctx.fillStyle = S.timeLeft < 10 ? '#ff3860' : '#ffe66d';
  ctx.font = 'bold 30px Verdana'; ctx.fillText(`${Math.ceil(S.timeLeft)}s`, 640, 44);
  if (S.combo > 1) { ctx.fillStyle = '#00f5d4'; ctx.font = 'bold 34px Verdana'; ctx.fillText('COMBO x' + S.combo, 640, 112); }
  if (S.flashT > 0) { ctx.fillStyle = '#fff'; ctx.font = 'bold 40px Verdana'; ctx.fillText(S.flash, 640, 168); }
  // Lit instrument panel
  ctx.fillStyle = '#0d0524cc'; ctx.fillRect(0, H - 104, W, 104);
  ctx.strokeStyle = '#ff2e88'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, H - 104); ctx.lineTo(W, H - 104); ctx.stroke();
  gauge(110, H - 52, 'ALT', String(alt), alt / 2600, '#00f5d4');
  gauge(225, H - 52, 'SPD', String(Math.round(S.speed)), S.speed / 220, '#ffd23f');
  gauge(340, H - 52, 'HDG', hdg, Number(hdg) / 360, '#ff8fab');
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = 'bold 21px Verdana';
  ctx.fillText('HULL ' + '♥'.repeat(Math.max(0, S.hull)) + '♡'.repeat(Math.max(0, 3 - S.hull)), 430, H - 42);
  ctx.fillStyle = '#90f1ef'; ctx.font = 'bold 19px Verdana';
  ctx.fillText('HOLD = CLIMB · RELEASE = DIVE · MOUSE = BANK', 430, H - 70);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffe66d'; ctx.font = 'bold 23px Verdana';
  ctx.fillText(`ORBS ${S.orbsGot} · GRAZES ${S.grazes}`, 1254, H - 44);
}
function overlay(title, line, cta) {
  ctx.fillStyle = '#12082b99'; ctx.fillRect(0, 120, W, 300);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffe66d';
  ctx.font = 'bold 76px Verdana'; ctx.fillText(title, 640, 238);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 30px Verdana'; ctx.fillText(line, 640, 306);
  ctx.fillStyle = '#00f5d4'; ctx.font = 'bold 27px Verdana'; ctx.fillText(cta, 640, 362);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!shot) update(dt); else { S.t = 4.2; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
