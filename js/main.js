// 回音鬼域 Echo Hollow - a game played in the dark: you see only what your sounds touch.
// Walk (every step sends out rays of sound that bounce off the walls), hold your breath to walk softly, clap to light
// a whole room, throw stones to call the things away from you. The things are blind; they hunt by sound.
// The world is simulated on a flat grid (world.js, echo.js) and shown in 3D (scene3d.js).
import { LEVELS, ENDING } from './levels.js?v=2';
import { generate } from './gen.js?v=2';
import { World, T } from './world.js?v=2';
import { Echoes } from './echo.js?v=2';
import { Audio } from './audio.js?v=2';
import { Scene3D } from './scene3d.js?v=2';

const $ = (id) => document.getElementById(id);
const TOTAL = 20;   // eight made by hand, the rest generated, each harder than the last
const levelAt = (i) => (i < LEVELS.length ? LEVELS[i] : (levelAt.cache[i] = levelAt.cache[i] || generate(i, TOTAL)));
levelAt.cache = {};
const view = new Scene3D($('view')), audio = new Audio(), echoes = new Echoes();
const fx = $('fx'), g = fx.getContext('2d');   // grain, vignette and flashes over the 3D view
let VW = 0, VH = 0;
function resize() { VW = innerWidth; VH = innerHeight; fx.width = VW; fx.height = VH; view.resize(); }
addEventListener('resize', resize); resize();
const save = { get() { try { return +localStorage.getItem('echo_lv') || 0; } catch (e) { return 0; } }, set(v) { try { localStorage.setItem('echo_lv', v); } catch (e) {} } };

// ---------------------------------------------------------------- art
const loadImg = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function noiseFloor() {
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = 60 + Math.random() * 40 + (Math.sin(i * 0.013) + Math.sin((i % n) * 0.21)) * 8; d.data[i * 4] = v * 1.05; d.data[i * 4 + 1] = v * 0.95; d.data[i * 4 + 2] = v * 0.9; d.data[i * 4 + 3] = 255; }
  x.putImageData(d, 0, 0); return c;
}
const grain = (() => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n);
  for (let i = 0; i < n * n; i++) { const v = Math.random() * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } x.putImageData(d, 0, 0); return c; })();
const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'), r = x.createRadialGradient(8, 8, 0, 8, 8, 8);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 16, 16); return c; })();
let floorImg = null;
async function loadArt() {
  const [floor, title] = await Promise.all(['floor', 'title'].map((k) => loadImg(`assets/${k}.webp?v=2`)));
  floorImg = floor || noiseFloor();
  if (title) $('titleart').style.backgroundImage = `url(${title.src})`;
}

// ---------------------------------------------------------------- input
const keys = new Set(); let aim = null, touchMove = { x: 0, y: 0 }, sneakToggle = false;
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space') { act('clap'); e.preventDefault(); } if (e.code === 'KeyE') act('throw'); anyKey(); });
addEventListener('keyup', (e) => keys.delete(e.code));
$('view').addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && world) { aim = view.pick(e.clientX, e.clientY); act('throw'); } });
$('view').addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && world) aim = view.pick(e.clientX, e.clientY); });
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
let world = null, lvIndex = 0, P = null, things = [], stones = [], mode = 'title', T0 = 0, flash = 0, noteT = 0;
let reveal = null, rv = null, lastFace = { x: 0, y: 1 }, pingT = 0, dripT = 2, loading = false;
const RS = 4;   // the reveal map is a quarter of the world's resolution

// how each kind of thing behaves: speeds (wandering, hunting), how well it hears, and its manner
const KIND = {
  M: { wander: 0, hunt: 54, ear: 0.75, sleeps: true },          // a sleeper: still until it hears, hunts, then sleeps again
  W: { wander: 24, hunt: 56, ear: 1 },                          // a wanderer
  T: { wander: 30, hunt: 34, ear: 1.7, stalker: true },         // a stalker: slow, never stops, hears even soft steps, drifts after you
  L: { wander: 0, hunt: 0, ear: 1.25, screamer: true },         // a screamer: never moves; what it hears, it screams to everything near
  C: { wander: 0, hunt: 150, ear: 1.1, charger: true },          // a charger: winds up, then rushes straight at the sound
  P: { wander: 42, hunt: 74, ear: 0.6 },                        // wisps, in packs: quick, but deaf to anything but loud noise
};

async function startLevel(i) {
  loading = true; lvIndex = i; const lv = levelAt(i); world = new World(lv);
  P = { x: world.start.x, y: world.start.y, walked: 0, cd: 0, scd: 0, dead: false, moving: false, sneak: false };
  things = [];
  for (const m of world.monsters) for (let k = 0; k < (m.kind === 'P' ? 3 : 1); k++)
    things.push({ ...m, x: m.x + (k ? (k - 1.5) * 10 : 0), y: m.y, state: KIND[m.kind].sleeps ? 'sleep' : KIND[m.kind].wander ? 'wander' : 'still',
      tx: m.x, ty: m.y, path: null, pathT: 0, stepT: Math.random(), breathT: Math.random() * 3, idle: 0, cool: 0, dash: 0 });
  stones = []; echoes.r = []; echoes.marks = [];
  reveal = document.createElement('canvas'); reveal.width = Math.ceil(world.W / RS); reveal.height = Math.ceil(world.H / RS); rv = reveal.getContext('2d');
  $('lvl').textContent = `${i + 1} ／ ${TOTAL}　${lv.name}`; $('keys').textContent = '';
  await view.build(world, reveal, floorImg, things, world.keys);
  loading = false;
  echoes.burst(P.x, P.y, 90, 1.2); audio.play('clap', P.x, P.y);
}

// ---------------------------------------------------------------- noise: what the things hear
function noise(x, y, loud) {
  for (const m of things) {
    const K = KIND[m.kind], d = Math.hypot(m.x - x, m.y - y);
    if (d >= loud * T * K.ear) continue;
    if (K.screamer) { if (m.cool <= 0) scream(m, x, y); continue; }
    if (K.charger) { if (m.state !== 'dash' && m.state !== 'wind') { m.state = 'wind'; m.dash = 0.6; m.tx = x; m.ty = y; audio.play('growl', m.x, m.y); echoes.burst(m.x, m.y, 30, 0.8, 'red'); } continue; }
    if (m.state !== 'hunt') { audio.play('growl', m.x, m.y); echoes.burst(m.x, m.y, 40, 0.9, 'red'); }
    m.state = 'hunt'; m.tx = x; m.ty = y; m.path = null; m.idle = 0;
  }
}
// a screamer tells everything near where it heard the sound
function scream(m, x, y) {
  m.cool = 6; audio.play('scream', m.x, m.y); echoes.burst(m.x, m.y, 140, 1.6, 'red', 260); view.camShake = 0.4;
  for (const o of things) if (o !== m && Math.hypot(o.x - m.x, o.y - m.y) < T * 14) {
    const K = KIND[o.kind]; if (K.screamer) continue;
    if (K.charger) { o.state = 'wind'; o.dash = 0.8; o.tx = x; o.ty = y; } else { o.state = 'hunt'; o.tx = x; o.ty = y; o.path = null; o.idle = 0; }
  }
}
function act(k) {
  if (mode !== 'play' || !P || P.dead || loading) return;
  if (k === 'clap' && P.cd <= 0) { P.cd = 1.2; echoes.burst(P.x, P.y, 150, 1.9); audio.play('clap', P.x, P.y); noise(P.x, P.y, 14); }
  if (k === 'throw' && P.scd <= 0) {
    P.scd = 0.8;
    let tx, ty; if (aim && !isTouch) { tx = aim.x; ty = aim.y; } else { tx = P.x + lastFace.x * 170; ty = P.y + lastFace.y * 170; }
    const d = Math.hypot(tx - P.x, ty - P.y), m = Math.min(d, 230) / (d || 1);
    stones.push({ x: P.x, y: P.y, vx: (tx - P.x) * m / 0.55, vy: (ty - P.y) * m / 0.55, t: 0.55 });
    audio.play('step', P.x, P.y, 0.4);
  }
}

// ---------------------------------------------------------------- the loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T0 += dt;
  if (mode === 'play' && world && !loading) update(dt);
  if (world && !loading) view.draw(dt, { P, things, echoes, stones, face: lastFace });
  overlay(dt);
  requestAnimationFrame(frame);
}
function update(dt) {
  // the player (screen up is the world's -z)
  let mx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + touchMove.x;
  let my = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + touchMove.y;
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const sneak = keys.has('ShiftLeft') || keys.has('ShiftRight') || sneakToggle, sp = (sneak ? 26 : 58) * Math.min(1, l);
  P.cd -= dt; P.scd -= dt; P.sneak = sneak; P.moving = !P.dead && l > 0.1;
  if (P.moving) {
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
  const ci = Math.floor(P.y / T) * world.w + Math.floor(P.x / T);
  for (const k of world.keys) if (!k.got && Math.hypot(k.x - P.x, k.y - P.y) < 14) {
    k.got = true; audio.play('key', P.x, P.y); echoes.burst(k.x, k.y, 40, 0.8, 'gold'); $('keys').textContent = '🗝';
    world.cells.forEach((c, i) => { if (c === 4) { world.open(i); view.openDoor(i); audio.play('door', (i % world.w + 0.5) * T, (Math.floor(i / world.w) + 0.5) * T); } });
  }
  for (const n of world.notes) if (!n.seen && Math.hypot(n.x - P.x, n.y - P.y) < 16) { n.seen = true; showNote(n.text); audio.play('whisper', n.x, n.y); }
  if (world.cells[ci] === 3 && !P.dead) return levelDone();
  for (const s of stones) {
    const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt; s.t -= dt;
    if (world.solid(nx, ny) || s.t <= 0) { s.t = 0; echoes.burst(s.x, s.y, 90, 1.4); audio.play('stone', s.x, s.y); noise(s.x, s.y, 10); }
    else { s.x = nx; s.y = ny; }
  }
  stones = stones.filter((s) => s.t > 0);
  // the things
  let fear = 0;
  for (const m of things) {
    const K = KIND[m.kind], dp = Math.hypot(m.x - P.x, m.y - P.y);
    fear = Math.max(fear, Math.max(0, 1 - dp / (T * 7)) * (m.state === 'hunt' || m.state === 'dash' ? 1 : 0.5));
    m.cool -= dt;
    if (m.state === 'sleep' || (K.screamer && m.state === 'still')) {
      m.breathT -= dt;
      if (m.breathT <= 0) { m.breathT = 3.5 + Math.random() * 2; audio.play(K.screamer ? 'whisper' : 'breath', m.x, m.y); echoes.burst(m.x, m.y, 12, 0.35, 'red', 120); }
    } else if (K.charger) {
      if (m.state === 'wind') { m.dash -= dt; if (m.dash <= 0) { m.state = 'dash'; m.dash = 1.4; const d = Math.hypot(m.tx - m.x, m.ty - m.y) || 1; m.vx = (m.tx - m.x) / d; m.vy = (m.ty - m.y) / d; } }
      else if (m.state === 'dash') {
        m.dash -= dt; const ox = m.x, oy = m.y; world.move(m, m.vx * K.hunt * dt, m.vy * K.hunt * dt, 8);
        m.stepT -= dt * 3; if (m.stepT <= 0) { m.stepT = 0.5; echoes.burst(m.x, m.y, 24, 0.7, 'red', 200); audio.play('monsterstep', m.x, m.y); }
        if (m.dash <= 0 || Math.hypot(m.x - ox, m.y - oy) < 0.5) { m.state = 'rest'; m.dash = 2; audio.play('thud', m.x, m.y); }
      } else if (m.state === 'rest') { m.dash -= dt; if (m.dash <= 0) m.state = 'still'; }
    } else if (!K.screamer) {
      if (K.stalker && m.state !== 'hunt') {   // it drifts after you, never quite losing the thread
        m.idle -= dt; if (m.idle <= 0) { m.idle = 6; m.tx = P.x + (Math.random() - 0.5) * T * 6; m.ty = P.y + (Math.random() - 0.5) * T * 6; m.path = null; }
      } else if (m.state === 'wander' && Math.hypot(m.tx - m.x, m.ty - m.y) < 6) {
        for (let tries = 0; tries < 12; tries++) { const x = m.x + (Math.random() - 0.5) * T * 10, y = m.y + (Math.random() - 0.5) * T * 10; if (!world.solid(x, y)) { m.tx = x; m.ty = y; m.path = null; break; } }
      }
      m.pathT -= dt;
      if (!m.path || m.pathT <= 0) { m.path = world.step(m.x, m.y, m.tx, m.ty); m.pathT = 0.4; }
      if (m.path) {
        const sp2 = m.state === 'hunt' ? K.hunt : K.wander, dx = m.path.x - m.x, dy = m.path.y - m.y, d = Math.hypot(dx, dy);
        if (d > 1) world.move(m, dx / d * sp2 * dt, dy / d * sp2 * dt, 8); else m.path = null;
        m.stepT -= dt * (m.state === 'hunt' ? 1.6 : 0.8);
        if (m.stepT <= 0) { m.stepT = 0.7; echoes.burst(m.x, m.y, K.stalker ? 8 : 18, K.stalker ? 0.35 : 0.55, 'red', 170); audio.play('monsterstep', m.x, m.y); }
      }
      if (m.state === 'hunt' && Math.hypot(m.tx - m.x, m.ty - m.y) < 10) { m.idle += dt; if (m.idle > 3) { m.state = K.sleeps ? 'sleep' : 'wander'; m.idle = 0; } }
    }
    if (dp < (K.charger ? 18 : 15) && !P.dead) die();
  }
  audio.tick(fear);
  pingT -= dt;
  if (pingT <= 0) { pingT = 3.2; for (const e of world.exits) echoes.burst(e.x, e.y, 14, 0.5, 'gold', 150); for (const k of world.keys) if (!k.got) echoes.burst(k.x, k.y, 10, 0.45, 'gold', 130); }
  dripT -= dt;
  if (dripT <= 0) { dripT = 2 + Math.random() * 4; for (let i = 0; i < 10; i++) { const x = P.x + (Math.random() - 0.5) * T * 14, y = P.y + (Math.random() - 0.5) * T * 10; if (!world.solid(x, y)) { audio.play('drip', x, y); echoes.burst(x, y, 10, 0.35, world.cell(x, y) === 2 ? 'blue' : 'white', 140); break; } } }
  echoes.update(dt, world, (x, y, e) => { rv.globalAlpha = e * 0.14; rv.drawImage(dot, x / RS - 3.5, y / RS - 3.5, 7, 7); });
  // the player's own faint glow, and the reveal map fading back into the dark
  rv.globalAlpha = 0.05; rv.drawImage(dot, P.x / RS - 4, P.y / RS - 4, 8, 8);
  rv.save(); rv.globalCompositeOperation = 'destination-out'; rv.globalAlpha = Math.min(1, dt * 0.7); rv.fillRect(0, 0, reveal.width, reveal.height); rv.restore(); rv.globalAlpha = 1;
  if (noteT > 0) { noteT -= dt; if (noteT <= 0) $('note').style.opacity = 0; }
}
function die() {
  P.dead = true; view.camShake = 0.8; flash = 1; audio.play('death', P.x, P.y); echoes.burst(P.x, P.y, 260, 2, 'red');
  setTimeout(() => card('被聽見了', '它一直都知道你在哪裡。\n\n再試一次。', () => startLevel(lvIndex), null), 1600);
}
function levelDone() {
  mode = 'card'; audio.play('exit', P.x, P.y);
  const next = lvIndex + 1; save.set(Math.min(next, TOTAL - 1));
  if (next >= TOTAL) return card('', ENDING, () => { save.set(0); showTitle(); }, null);
  const lv = levelAt(next);
  setTimeout(() => card(lv.name, lv.card, () => startLevel(next), next), 700);
}

// ---------------------------------------------------------------- the film over everything
function overlay(dt) {
  g.clearRect(0, 0, VW, VH);
  g.save(); g.globalAlpha = 0.07; g.globalCompositeOperation = 'screen';
  const ox = Math.random() * 256, oy = Math.random() * 256; g.translate(-ox, -oy); g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, VW + 256, VH + 256); g.restore();
  const v = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.25, VW / 2, VH / 2, Math.max(VW, VH) * 0.72), f = audio.heart || 0;
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(${Math.round(50 * f)},0,0,0.92)`); g.fillStyle = v; g.fillRect(0, 0, VW, VH);
  if (flash > 0) { g.fillStyle = `rgba(150,10,10,${flash * 0.6})`; g.fillRect(0, 0, VW, VH); flash -= dt * 0.8; }
}

// ---------------------------------------------------------------- screens
let cardNext = null;
function card(title, text, next, artIndex) {
  mode = 'card'; $('hud').hidden = true; $('touch').hidden = true; $('cardtitle').textContent = title; $('cardtext').textContent = text;
  $('cardart').style.backgroundImage = artIndex != null ? `url(assets/card${(artIndex % 8) + 1}.webp?v=2)` : 'none';
  $('card').hidden = false; cardNext = async () => { $('card').hidden = true; await next(); mode = 'play'; $('hud').hidden = false; $('touch').hidden = !isTouch; };
}
function anyKey() { if (mode === 'card' && cardNext && !$('card').hidden) { const n = cardNext; cardNext = null; n(); } }
$('card').addEventListener('pointerdown', anyKey);
function showNote(t) { const n = $('note'); n.textContent = t; n.hidden = false; n.style.opacity = 1; noteT = 6; }
function showTitle() { mode = 'title'; world = null; $('title').hidden = false; $('hud').hidden = true; $('touch').hidden = true; const s = save.get(); $('cont').hidden = !s; }
function begin(i) { audio.start(); $('title').hidden = true; const lv = levelAt(i); card(lv.name, lv.card, () => startLevel(i), i); }
$('start').addEventListener('click', () => begin(0));
$('cont').addEventListener('click', () => begin(save.get()));

loadArt().then(() => { showTitle(); requestAnimationFrame(frame); });
window.__echo = { get world() { return world; }, get P() { return P; }, get things() { return things; }, get mode() { return mode; },
  startLevel: async (i) => { audio.start(); $('title').hidden = true; await startLevel(i); mode = 'play'; $('hud').hidden = false; } };
