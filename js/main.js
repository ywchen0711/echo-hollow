// 回音鬼域 Echo Hollow - a game played in the dark: you see only what your sounds touch.
// Walk (every step sends out rays of sound that bounce off the walls), hold your breath to walk softly, clap to light
// a whole room, throw stones to call the things away from you. The things are blind; they hunt by sound.
import { LEVELS, ENDING } from './levels.js?v=1';
import { World, T } from './world.js?v=1';
import { Echoes } from './echo.js?v=1';
import { Audio } from './audio.js?v=1';

const $ = (id) => document.getElementById(id);
const cv = $('view'), g = cv.getContext('2d');
const audio = new Audio(), echoes = new Echoes();
let DPR = 1, VW = 0, VH = 0;
function resize() { DPR = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight; cv.width = VW * DPR; cv.height = VH * DPR; }
addEventListener('resize', resize); resize();
const save = { get() { try { return +localStorage.getItem('echo_lv') || 0; } catch (e) { return 0; } }, set(v) { try { localStorage.setItem('echo_lv', v); } catch (e) {} } };

// ---------------------------------------------------------------- art (painted where available, made by code otherwise)
const art = {};
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function noiseFloor() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = 40 + Math.random() * 30 + (Math.sin(i * 0.013) + Math.sin((i % n) * 0.21)) * 6; d.data[i * 4] = v * 1.05; d.data[i * 4 + 1] = v * 0.95; d.data[i * 4 + 2] = v * 0.9; d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0); return c;
}
const grain = (() => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = Math.random() * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return c; })();
const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'), r = x.createRadialGradient(8, 8, 0, 8, 8, 8);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 16, 16); return c; })();
async function loadArt() {
  const [floor, wall, thing, title] = await Promise.all(['floor', 'wall', 'thing', 'title'].map((k) => loadImg(`assets/${k}.webp?v=1`)));
  art.floor = floor || noiseFloor(); art.wall = wall; art.thing = thing;
  if (title) $('titleart').style.backgroundImage = `url(${title.src})`;
  art.pattern = g.createPattern(art.floor, 'repeat');
}

// ---------------------------------------------------------------- input
const keys = new Set(); let aim = null, touchMove = { x: 0, y: 0 }, sneakToggle = false;
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space') { act('clap'); e.preventDefault(); } if (e.code === 'KeyE') act('throw'); anyKey(); });
addEventListener('keyup', (e) => keys.delete(e.code));
cv.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { aim = screenToWorld(e.clientX, e.clientY); act('throw'); } });
cv.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') aim = screenToWorld(e.clientX, e.clientY); });
{ // the touch stick and buttons
  const stick = $('stick'), knob = $('knob'); let id = null, c0 = null;
  stick.addEventListener('pointerdown', (e) => { id = e.pointerId; stick.setPointerCapture(id); const r = stick.getBoundingClientRect(); c0 = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; move(e); });
  const move = (e) => { if (e.pointerId !== id) return; let dx = e.clientX - c0.x, dy = e.clientY - c0.y; const l = Math.hypot(dx, dy), m = 50; if (l > m) { dx *= m / l; dy *= m / l; }
    knob.style.transform = `translate(${dx}px,${dy}px)`; touchMove = { x: dx / m, y: dy / m }; };
  stick.addEventListener('pointermove', move);
  const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; touchMove = { x: 0, y: 0 }; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  for (const b of document.querySelectorAll('#btns button')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); const k = b.dataset.b;
    if (k === 'sneak') { sneakToggle = !sneakToggle; b.classList.toggle('on', sneakToggle); } else act(k); });
}

// ---------------------------------------------------------------- state
let world = null, lvIndex = 0, P = null, things = [], stones = [], mode = 'title', T0 = 0, shake = 0, flash = 0, noteT = 0, haveKey = 0;
let reveal = null, rv = null, floorMask = null, lastFace = { x: 1, y: 0 }, pingT = 0, dripT = 2;
const cam = { x: 0, y: 0, z: 1 };
const screenToWorld = (sx, sy) => ({ x: sx / cam.z + cam.x, y: sy / cam.z + cam.y });
const RS = 4;   // the reveal map is a quarter of the world's resolution

function startLevel(i) {
  lvIndex = i; world = new World(LEVELS[i]); haveKey = 0;
  P = { x: world.start.x, y: world.start.y, walked: 0, cd: 0, scd: 0, dead: false };
  things = world.monsters.map((m) => ({ ...m, state: m.kind === 'M' ? 'sleep' : 'wander', tx: m.x, ty: m.y, path: null, pathT: 0, stepT: Math.random(), breathT: Math.random() * 3, idle: 0, seen: 0 }));
  stones = []; echoes.r = [];
  reveal = document.createElement('canvas'); reveal.width = Math.ceil(world.W / RS); reveal.height = Math.ceil(world.H / RS); rv = reveal.getContext('2d');
  // where there is floor (the painted floor never shows inside a wall)
  floorMask = document.createElement('canvas'); floorMask.width = world.w; floorMask.height = world.h;
  { const fm = floorMask.getContext('2d'); fm.fillStyle = '#fff'; for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) if (world.cells[y * world.w + x] !== 1) fm.fillRect(x, y, 1, 1); }
  $('lvl').textContent = `${i + 1} ／ ${LEVELS.length}　${LEVELS[i].name}`; $('keys').textContent = '';
  setTimeout(() => { echoes.burst(P.x, P.y, 90, 1.2); audio.play('clap', P.x, P.y); }, 300);
}

// ---------------------------------------------------------------- noise: what the things hear
function noise(x, y, loud) {
  for (const m of things) {
    const d = Math.hypot(m.x - x, m.y - y), need = m.state === 'sleep' ? 0.75 : 1;
    if (d < loud * T * need) {
      if (m.state !== 'hunt') { audio.play('growl', m.x, m.y); echoes.burst(m.x, m.y, 40, 0.9, 'red'); }
      m.state = 'hunt'; m.tx = x; m.ty = y; m.path = null; m.idle = 0;
    }
  }
}
function act(k) {
  if (mode !== 'play' || P.dead) return;
  if (k === 'clap' && P.cd <= 0) { P.cd = 1.2; echoes.burst(P.x, P.y, 150, 1.9); audio.play('clap', P.x, P.y); noise(P.x, P.y, 14); }
  if (k === 'throw' && P.scd <= 0) {
    P.scd = 0.8;
    let tx, ty; if (aim && !isTouch) { tx = aim.x; ty = aim.y; } else { tx = P.x + lastFace.x * 170; ty = P.y + lastFace.y * 170; }
    const d = Math.hypot(tx - P.x, ty - P.y), m = Math.min(d, 230) / (d || 1);
    stones.push({ x: P.x, y: P.y, vx: (tx - P.x) * m / 0.55, vy: (ty - P.y) * m / 0.55, t: 0.55 });
    audio.play('step', P.x, P.y, 0.4);
  }
  if (k === 'sneak') {}
}

// ---------------------------------------------------------------- the loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T0 += dt;
  if (mode === 'play') update(dt);
  draw(dt);
  requestAnimationFrame(frame);
}
function update(dt) {
  // the player
  let mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + touchMove.x;
  let my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + touchMove.y;
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const sneak = keys.has('ShiftLeft') || keys.has('ShiftRight') || sneakToggle, sp = (sneak ? 26 : 58) * Math.min(1, l);
  P.cd -= dt; P.scd -= dt;
  if (!P.dead && l > 0.1) {
    lastFace = { x: mx / (l || 1), y: my / (l || 1) };
    const ox = P.x, oy = P.y; world.move(P, mx * sp * dt, my * sp * dt);
    P.walked += Math.hypot(P.x - ox, P.y - oy);
    if (P.walked > (sneak ? 26 : 22)) {
      P.walked = 0;
      const c = world.cell(P.x, P.y);
      if (c === 5) { echoes.burst(P.x, P.y, 90, 1.35); audio.play('creak', P.x, P.y); noise(P.x, P.y, 9); }
      else if (c === 2) { echoes.burst(P.x, P.y, sneak ? 40 : 64, sneak ? 0.8 : 1.2, 'blue'); audio.play('splash', P.x, P.y); noise(P.x, P.y, sneak ? 3.5 : 6.5); }
      else if (sneak) { echoes.burst(P.x, P.y, 16, 0.5); audio.play('step', P.x, P.y, 0.35); noise(P.x, P.y, 1.2); }
      else { echoes.burst(P.x, P.y, 32, 0.95); audio.play('step', P.x, P.y); noise(P.x, P.y, 3.6); }
    }
  }
  audio.listener = { x: P.x, y: P.y };
  // the cell under the player: keys, notes, the exit
  const ci = Math.floor(P.y / T) * world.w + Math.floor(P.x / T);
  for (const k of world.keys) if (!k.got && Math.hypot(k.x - P.x, k.y - P.y) < 14) {
    k.got = true; haveKey++; audio.play('key', P.x, P.y); echoes.burst(k.x, k.y, 40, 0.8, 'gold'); $('keys').textContent = '🗝';
    world.cells.forEach((c, i) => { if (c === 4) { world.open(i); audio.play('door', (i % world.w + 0.5) * T, (Math.floor(i / world.w) + 0.5) * T); } });
  }
  for (const n of world.notes) if (!n.seen && Math.hypot(n.x - P.x, n.y - P.y) < 16) { n.seen = true; showNote(n.text); audio.play('whisper', n.x, n.y); }
  if (world.cells[ci] === 3 && !P.dead) return levelDone();
  // stones in flight
  for (const s of stones) {
    const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt; s.t -= dt;
    if (world.solid(nx, ny) || s.t <= 0) { s.t = 0; echoes.burst(s.x, s.y, 90, 1.4); audio.play('stone', s.x, s.y); noise(s.x, s.y, 10); }
    else { s.x = nx; s.y = ny; }
  }
  stones = stones.filter((s) => s.t > 0);
  // the things
  let fear = 0;
  for (const m of things) {
    const dp = Math.hypot(m.x - P.x, m.y - P.y); fear = Math.max(fear, Math.max(0, 1 - dp / (T * 7)) * (m.state === 'hunt' ? 1 : 0.5));
    if (m.state === 'sleep') { m.breathT -= dt; if (m.breathT <= 0) { m.breathT = 3.5 + Math.random() * 2; audio.play('breath', m.x, m.y); echoes.burst(m.x, m.y, 12, 0.35, 'red', 120); } }
    else {
      if (m.state === 'wander' && Math.hypot(m.tx - m.x, m.ty - m.y) < 6) {
        for (let tries = 0; tries < 12; tries++) { const x = m.x + (Math.random() - 0.5) * T * 10, y = m.y + (Math.random() - 0.5) * T * 10; if (!world.solid(x, y)) { m.tx = x; m.ty = y; m.path = null; break; } }
      }
      m.pathT -= dt;
      if (!m.path || m.pathT <= 0) { m.path = world.step(m.x, m.y, m.tx, m.ty); m.pathT = 0.4; }
      if (m.path) {
        const sp2 = m.state === 'hunt' ? 54 : 24, dx = m.path.x - m.x, dy = m.path.y - m.y, d = Math.hypot(dx, dy);
        if (d > 1) world.move(m, dx / d * sp2 * dt, dy / d * sp2 * dt, 8); else m.path = null;
        m.stepT -= dt * (m.state === 'hunt' ? 1.6 : 0.8);
        if (m.stepT <= 0) { m.stepT = 0.7; echoes.burst(m.x, m.y, 18, 0.55, 'red', 170); audio.play('monsterstep', m.x, m.y); }
      }
      if (m.state === 'hunt' && Math.hypot(m.tx - m.x, m.ty - m.y) < 10) { m.idle += dt; if (m.idle > 3) { m.state = m.kind === 'M' ? 'sleep' : 'wander'; m.idle = 0; } }
    }
    if (dp < 15 && !P.dead) die(m);
  }
  audio.tick(fear);
  // the exit and the key call softly, so the player can find them
  pingT -= dt;
  if (pingT <= 0) { pingT = 3.2; for (const e of world.exits) echoes.burst(e.x, e.y, 14, 0.5, 'gold', 150); for (const k of world.keys) if (!k.got) echoes.burst(k.x, k.y, 10, 0.45, 'gold', 130); }
  dripT -= dt;
  if (dripT <= 0) { dripT = 2 + Math.random() * 4; for (let i = 0; i < 10; i++) { const x = P.x + (Math.random() - 0.5) * T * 14, y = P.y + (Math.random() - 0.5) * T * 10; if (!world.solid(x, y)) { audio.play('drip', x, y); echoes.burst(x, y, 10, 0.35, world.cell(x, y) === 2 ? 'blue' : 'white', 140); break; } } }
  echoes.update(dt, world, (x, y, e) => { rv.globalAlpha = e * 0.12; rv.drawImage(dot, x / RS - 3, y / RS - 3, 6, 6); });
  // the reveal map fades back into dark
  rv.save(); rv.globalCompositeOperation = 'destination-out'; rv.globalAlpha = Math.min(1, dt * 0.7); rv.fillRect(0, 0, reveal.width, reveal.height); rv.restore(); rv.globalAlpha = 1;
  if (noteT > 0) { noteT -= dt; if (noteT <= 0) $('note').style.opacity = 0; }
}
function die(m) {
  P.dead = true; shake = 0.6; flash = 1; audio.play('death', P.x, P.y); echoes.burst(P.x, P.y, 260, 2, 'red');
  setTimeout(() => card('被聽見了', '它一直都知道你在哪裡。\n\n再試一次。', () => startLevel(lvIndex), null), 1600);
}
function levelDone() {
  mode = 'card'; audio.play('exit', P.x, P.y);
  const next = lvIndex + 1; save.set(Math.min(next, LEVELS.length - 1));
  if (next >= LEVELS.length) return card('', ENDING, () => { save.set(0); showTitle(); }, null);
  setTimeout(() => card(LEVELS[next].name, LEVELS[next].card, () => startLevel(next), next), 700);
}

// ---------------------------------------------------------------- drawing
function draw(dt) {
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH);
  if (!world) { grainPass(); return; }
  cam.z = Math.max(1.4, Math.min(VW / (T * 15), VH / (T * 10)));
  cam.x = P.x - VW / 2 / cam.z; cam.y = P.y - VH / 2 / cam.z;
  if (shake > 0) { shake -= dt; cam.x += (Math.random() - 0.5) * 8 * shake; cam.y += (Math.random() - 0.5) * 8 * shake; }
  // the painted floor, seen only where sound has just been
  if (art.pattern) {
    g.save(); g.globalAlpha = 0.55;
    const lit = draw.lit || (draw.lit = document.createElement('canvas')); if (lit.width !== VW || lit.height !== VH) { lit.width = VW; lit.height = VH; }
    const l = lit.getContext('2d'); l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, VW, VH);
    l.setTransform(cam.z, 0, 0, cam.z, -cam.x * cam.z, -cam.y * cam.z); l.fillStyle = art.pattern; l.fillRect(cam.x, cam.y, VW / cam.z, VH / cam.z);
    l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'destination-in'; l.imageSmoothingEnabled = true;
    l.drawImage(reveal, -cam.x * cam.z, -cam.y * cam.z, reveal.width * RS * cam.z, reveal.height * RS * cam.z);
    l.imageSmoothingEnabled = false; l.drawImage(floorMask, -cam.x * cam.z, -cam.y * cam.z, world.w * T * cam.z, world.h * T * cam.z);
    g.drawImage(lit, 0, 0); g.restore();
  }
  // a thing passed by sound shows for an instant
  if (art.thing) for (const m of things) {
    const a = rv.getImageData(Math.floor(m.x / RS), Math.floor(m.y / RS), 1, 1).data[3] / 255;
    m.seen = Math.max(m.seen - dt * 2, a > 0.25 ? a : 0);
    if (m.seen > 0.05) { const s = T * 1.6 * cam.z; g.globalAlpha = Math.min(0.85, m.seen); g.drawImage(art.thing, (m.x - cam.x) * cam.z - s / 2, (m.y - cam.y) * cam.z - s * 0.8, s, s); g.globalAlpha = 1; }
  }
  echoes.draw(g, cam);
  // the player: a faint ember of breath; stones in flight
  g.save(); g.globalCompositeOperation = 'lighter';
  const pr = (2.2 + Math.sin(T0 * 2.4) * 0.6) * cam.z; g.globalAlpha = P.dead ? 0 : 0.6; g.drawImage(dot, (P.x - cam.x) * cam.z - pr * 2, (P.y - cam.y) * cam.z - pr * 2, pr * 4, pr * 4);
  g.globalAlpha = 0.9; for (const s of stones) g.drawImage(dot, (s.x - cam.x) * cam.z - 4, (s.y - cam.y) * cam.z - 4, 8, 8);
  g.restore();
  if (flash > 0) { g.fillStyle = `rgba(150,10,10,${flash * 0.6})`; g.fillRect(0, 0, VW, VH); flash -= dt * 0.8; }
  grainPass();
}
function grainPass() {
  // film grain and a heavy vignette, reddening with fear
  g.save(); g.globalAlpha = 0.07; g.globalCompositeOperation = 'screen';
  const ox = Math.random() * 256, oy = Math.random() * 256, p = g.createPattern(grain, 'repeat'); g.translate(-ox, -oy); g.fillStyle = p; g.fillRect(0, 0, VW + 256, VH + 256); g.restore();
  const v = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.2, VW / 2, VH / 2, Math.max(VW, VH) * 0.7);
  const f = audio.heart || 0; v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(${Math.round(40 * f)},0,0,0.9)`); g.fillStyle = v; g.fillRect(0, 0, VW, VH);
}

// ---------------------------------------------------------------- screens
let cardNext = null;
function card(title, text, next, artIndex) {
  mode = 'card'; $('hud').hidden = true; $('touch').hidden = true; $('cardtitle').textContent = title; $('cardtext').textContent = text;
  $('cardart').style.backgroundImage = artIndex != null ? `url(assets/card${artIndex + 1}.webp?v=1)` : 'none';
  $('card').hidden = false; cardNext = () => { $('card').hidden = true; mode = 'play'; $('hud').hidden = false; $('touch').hidden = !isTouch; next(); };
}
function anyKey() { if (mode === 'card' && cardNext && !$('card').hidden) { const n = cardNext; cardNext = null; n(); } }
$('card').addEventListener('pointerdown', anyKey);
function showNote(t) { const n = $('note'); n.textContent = t; n.hidden = false; n.style.opacity = 1; noteT = 6; }
function showTitle() { mode = 'title'; world = null; $('title').hidden = false; $('hud').hidden = true; $('touch').hidden = true; const s = save.get(); $('cont').hidden = !s; }
function begin(i) { audio.start(); $('title').hidden = true; card(LEVELS[i].name, LEVELS[i].card, () => startLevel(i), i); }
$('start').addEventListener('click', () => begin(0));
$('cont').addEventListener('click', () => begin(save.get()));

loadArt().then(() => { showTitle(); requestAnimationFrame(frame); });
window.__echo = { get world() { return world; }, get P() { return P; }, get things() { return things; }, startLevel: (i) => { audio.start(); $('title').hidden = true; mode = 'play'; $('hud').hidden = false; startLevel(i); } };
