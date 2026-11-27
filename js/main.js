// 回音鬼域 Echo Hollow - a game played in the dark: you see only what your sounds touch.
// Walk (every step sends out rays of sound that bounce off the walls), hold your breath to walk softly, clap to light
// a whole corridor, throw stones to call the things away from you. The things are blind; they hunt by sound.
// A run is ten floors of random maze. Each floor hides keys; keys open the cages your friends are locked in, and the
// exit. Every friend gets you past one kind of obstacle. Fifteen kinds of thing hunt you, each in its own way.
// The world is simulated on a flat grid (world.js, echo.js) and shown in 3D (scene3d.js).
import { ENDING } from './levels.js?v=6';
import { generate, friendOrder, OBST } from './gen.js?v=6';
import { World, T, SOLID, HEIGHT } from './world.js?v=6';
import { Echoes } from './echo.js?v=6';
import { Audio } from './audio.js?v=6';
import { Scene3D } from './scene3d.js?v=6';
import { FRIENDS, MONSTERS } from './cast.js?v=6';
import { L, LANG, setLang, applyStatic } from './i18n.js?v=6';
const tr = (zh, en) => (LANG === 'en' ? en : zh);

const $ = (id) => document.getElementById(id);
const TOTAL = 10;
const view = new Scene3D($('view')), audio = new Audio(), echoes = new Echoes();
const fx = $('fx'), g = fx.getContext('2d');   // grain, vignette and flashes over the 3D view
let VW = 0, VH = 0;
function resize() { VW = innerWidth; VH = innerHeight; fx.width = VW; fx.height = VH; view.resize(); }
addEventListener('resize', resize); resize();
// the run: its seed, the floor you are on, and the friends you had when you reached it
const store = { get() { try { return JSON.parse(localStorage.getItem('echo_run')); } catch (e) { return null; } }, set(v) { try { localStorage.setItem('echo_run', JSON.stringify(v)); } catch (e) {} } };
let run = null, order = [];
const floors = {};
const floorAt = (n) => (floors[run.seed + ':' + n] = floors[run.seed + ':' + n] || generate(n, TOTAL, run.seed, order));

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
const keys = new Set(); let touchMove = { x: 0, y: 0 }, sneakToggle = false, yaw = 0, pitch = 0;
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
addEventListener('keydown', (e) => { keys.add(e.code); if (e.code === 'Space') { act('jump'); e.preventDefault(); } if (e.code === 'KeyQ' || e.code === 'KeyC') act('clap'); if (e.code === 'KeyE') act('throw'); anyKey(); });
addEventListener('contextmenu', (e) => { if (mode === 'play') { e.preventDefault(); act('clap'); } });
addEventListener('keyup', (e) => keys.delete(e.code));
const look = (dx, dy) => { yaw += dx; pitch = Math.max(-0.7, Math.min(0.5, pitch - dy)); };
// the mouse looks around once the view has it (a click); a click after that throws a stone
$('view').addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || mode !== 'play') return;
  if (document.pointerLockElement !== $('view')) { try { const r = $('view').requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) {} } else if (e.button === 0) act('throw');
});
addEventListener('mousemove', (e) => { if (document.pointerLockElement === $('view')) look(e.movementX * 0.0024, e.movementY * 0.0024); });
{ // on a phone, dragging the view turns you
  let id = null, lx = 0, ly = 0;
  $('view').addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') return; id = e.pointerId; lx = e.clientX; ly = e.clientY; });
  $('view').addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; look((e.clientX - lx) * 0.006, (e.clientY - ly) * 0.006); lx = e.clientX; ly = e.clientY; });
  const up = (e) => { if (e.pointerId === id) id = null; }; $('view').addEventListener('pointerup', up); $('view').addEventListener('pointercancel', up);
}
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
let world = null, lv = null, lvIndex = 0, P = null, things = [], stones = [], mode = 'title', T0 = 0, flash = 0, noteT = 0;
let reveal = null, rv = null, lastFace = { x: 0, y: 1 }, pingT = 0, dripT = 2, loading = false;
let party = [], trail = [], crumbs = [], lastNoise = 0, hintT = 0, found = 0, seen = null, scareT = 0;
const RS = 4;   // the reveal map is a quarter of the world's resolution

// how each kind of thing behaves: speeds (wandering, hunting), how well it hears (ear), and its manner
const KIND = {
  M: { hunt: 34, ear: 0.7, sleeps: 1 },                       // a sleeper: wakes at noise, plods after it, sleeps again
  W: { wander: 18, hunt: 38, ear: 0.9 },                      // a ghoul: shuffles about
  K: { wander: 24, hunt: 44, lantern: 1, deaf: 1 },           // a lantern bearer: deaf, but sees what its light falls on
  H: { wander: 18, hunt: 92, ear: 0.85, hound: 1 },           // a hound: very fast; no water, no climbing, loves stones
  T: { wander: 20, hunt: 24, ear: 1.4, stalker: 1, fly: 1 },  // a stalker: very slow, never stops, floats
  R: { patrol: 28, deaf: 1 },                                 // a warden: walks its corridor back and forth
  L: { ear: 1.1, screamer: 1 },                               // a screamer: never moves; screams to all near
  A: { wander: 22, hunt: 70, ear: 1.3, water: 1 },            // the drowned: only in water
  C: { hunt: 150, ear: 1, charger: 1 },                       // a charger: terribly fast, dazed when it hits a wall
  X: { hunt: 80, ear: 0.9, dropper: 1 },                      // a dropper: fast once down, but lands on its back
  P: { wander: 34, hunt: 78, ear: 0.55, fly: 1, wisp: 1 },    // wisps: fast, but a clap close by bursts them
  G: { ear: 1, lurker: 1, fly: 1 },                           // a lurker: lunges at any noise right beside it
  I: { wander: 22, hunt: 42, ear: 0.9, mimic: 1, silent: 1 }, // a mimic: silent itself, makes your footsteps elsewhere
  B: { ear: 1.1, brood: 1 },                                  // a brood: lets loose crawlers
  Z: { hunt: 22, deaf: 1, shade: 1, silent: 1 },              // a shade: creeps while you are quiet
  U: { hunt: 15, ear: 1.2, burrow: 1 },                       // a burrower: digs through walls towards sound
  b: { hunt: 84, ear: 1, crawler: 1 },                        // a crawler: fast, but stamped flat or drowned easily
};
const ground = (c) => !SOLID[c] && c !== 11 && c !== 12 && c !== 14 && c !== 15;   // no chasms, deep water or crates
const dry = (c) => ground(c) && c !== 2;
const flying = (c) => !SOLID[c];
const wet = (c) => c === 2 || c === 12;
const has = (tile) => party.some((f) => FRIENDS[f].tile === tile);
const playerPass = (c) => !SOLID[c] && (c !== 11 || has('x')) && (c !== 12 || has('w')) && HEIGHT[c] <= P.z + 0.12;   // a crate only from above

function spawn(kind, x, y, extra = {}) {
  const K = KIND[kind], m = { kind, x, y, hx: x, hy: y, tx: x, ty: y, path: null, pathT: 0, stepT: Math.random(), breathT: Math.random() * 3, idle: 0, cool: 0, dash: 0,
    state: K.sleeps ? 'sleep' : K.patrol ? 'patrol' : K.dropper ? 'hang' : K.wander ? 'wander' : 'still', pass: K.water ? wet : K.fly || K.burrow ? flying : K.hound || K.crawler ? dry : ground, ...extra };
  if (K.dropper) m.fy = 1.7;
  if (K.mimic) m.fakeT = 3 + Math.random() * 3;
  if (K.patrol) {   // its beat: the longer straight run through where it stands
    const run = (dx, dy) => { let a = 0; while (ground(world.cell(x + (a + 1) * dx * T, y + (a + 1) * dy * T))) a++; return a; };
    const h = [run(-1, 0), run(1, 0)], v = [run(0, -1), run(0, 1)];
    if (h[0] + h[1] >= v[0] + v[1]) { m.a = { x: x - h[0] * T, y }; m.b = { x: x + h[1] * T, y }; } else { m.a = { x, y: y - v[0] * T }; m.b = { x, y: y + v[1] * T }; }
    m.tx = m.b.x; m.ty = m.b.y;
  }
  return m;
}

async function startLevel(i, again = false) {
  loading = true; lvIndex = i; lv = floorAt(i);
  const keysHeld = again && P ? P.keys : 0;
  if (!again) { world = new World(lv); party = run.party.slice(); found = 0; seen = new Uint8Array(world.w * world.h); }
  P = { x: world.start.x, y: world.start.y, z: 0, vz: 0, walked: 0, cd: 0, scd: 0, dead: false, moving: false, sneak: false, keys: keysHeld, busy: 0 };
  // face the way out of the corner you start in
  { const open = [[1, 0], [0, 1], [-1, 0], [0, -1]].find(([dx, dy]) => !SOLID[world.cell(P.x + dx * T, P.y + dy * T)]) || [1, 0]; yaw = Math.atan2(open[1], open[0]); pitch = -0.08; }
  scareT = 6;
  trail = []; crumbs = []; lastNoise = 0;
  things = [];
  for (const m of world.monsters) for (let k = 0; k < (m.kind === 'P' ? 2 : 1); k++) things.push(spawn(m.kind, m.x + (k ? (k - 1.5) * 10 : 0), m.y));
  stones = []; echoes.r = []; echoes.marks = [];
  reveal = document.createElement('canvas'); reveal.width = Math.ceil(world.W / RS); reveal.height = Math.ceil(world.H / RS); rv = reveal.getContext('2d');
  hud();
  await view.build(world, reveal, floorImg, things, world.keys, { party: party.map((f) => FRIENDS[f]), cageFriend: lv.cage ? FRIENDS[lv.cage.friend] : null });
  loading = false;
  echoes.burst(P.x, P.y, 90, 1.2); audio.play('clap', P.x, P.y);
}
function hud() {
  $('lvl').textContent = tr(`第 ${lvIndex + 1} 層 ／ ${TOTAL}　${L(lv.name)}`, `Floor ${lvIndex + 1} / ${TOTAL} · ${L(lv.name)}`);
  $('keys').textContent = tr(`🗝 ${P.keys}　（本層 ${found}／${lv.keysN}）`, `🗝 ${P.keys}  (found ${found}/${lv.keysN})`);
  $('party').textContent = party.map((f) => L(FRIENDS[f].name)).join(tr('・', ' · '));
}

// ---------------------------------------------------------------- noise: what the things hear
function noise(x, y, loud, mine = true) {
  if (mine) lastNoise = T0;
  for (const m of things) {
    const K = KIND[m.kind]; if (K.deaf || m.gone || m.state === 'stuck' || m.state === 'rest') continue;   // dazed, upturned or gone: deaf
    const d = Math.hypot(m.x - x, m.y - y); let r = loud * T * K.ear;
    if (K.hound && mine && m.distract > 0) continue;   // still busy with the stone
    if (K.hound && !mine && d < r) m.distract = 7;
    if (K.lurker) r = Math.min(r, T * 2.6); if (K.dropper) r = Math.min(r, T * 3);
    if (d >= r) continue;
    if (K.screamer) { if (m.cool <= 0) scream(m, x, y); continue; }
    if (K.charger) { if (m.state !== 'dash' && m.state !== 'wind') { m.state = 'wind'; m.dash = 0.6; m.tx = x; m.ty = y; growl(m); } continue; }
    if (K.lurker) { if (m.state === 'still') { m.state = 'lunge'; m.dash = 0.45; const l = d || 1; m.vx = (x - m.x) / l; m.vy = (y - m.y) / l; growl(m); } continue; }
    if (K.brood) { if (m.cool <= 0) { m.cool = 6; growl(m); for (let k = 0; k < 3; k++) { const c = spawn('b', m.x + (k - 1) * 8, m.y, { state: 'hunt', tx: x, ty: y, life: 11 }); things.push(c); view.addThing(c); } } continue; }
    if (K.dropper && m.state === 'hang') { m.state = 'drop'; m.dash = 0.4; audio.play('skitter', m.x, m.y); }
    if (m.state !== 'hunt' && m.state !== 'drop') growl(m);
    if (m.state !== 'drop') m.state = 'hunt';
    m.tx = x; m.ty = y; m.path = null; m.idle = 0; if (K.dropper) m.hold = 5;
  }
}
function growl(m) { if (KIND[m.kind].silent) return; audio.play(m.kind === 'U' ? 'rumble' : 'growl', m.x, m.y); echoes.burst(m.x, m.y, 40, 0.9, 'red'); }
// a screamer tells everything near where it heard the sound
function scream(m, x, y) {
  m.cool = 6; audio.play('scream', m.x, m.y); echoes.burst(m.x, m.y, 140, 1.6, 'red', 260); view.camShake = 0.4;
  for (const o of things) if (o !== m && Math.hypot(o.x - m.x, o.y - m.y) < T * 14) {
    const K = KIND[o.kind]; if (K.screamer || (K.deaf && !K.lantern) || K.lurker || K.brood) continue;
    if (K.charger) { o.state = 'wind'; o.dash = 0.8; o.tx = x; o.ty = y; } else { if (K.dropper && o.state === 'hang') { o.state = 'drop'; o.dash = 0.4; o.hold = 5; } else o.state = 'hunt'; o.tx = x; o.ty = y; o.path = null; o.idle = 0; }
  }
}
function act(k) {
  if (mode !== 'play' || !P || P.dead || loading) return;
  if (k === 'jump' && P.z <= ground0() + 0.01) { P.vz = 3.3; audio.play('jump', P.x, P.y); }
  if (k === 'clap' && P.cd <= 0) {
    P.cd = 1.2; echoes.burst(P.x, P.y, 150, 1.9); audio.play('clap', P.x, P.y); noise(P.x, P.y, 14);
    for (const m of things) if (KIND[m.kind].wisp && Math.hypot(m.x - P.x, m.y - P.y) < T * 4) {   // wisps burst at a clap
      view.removeThing(m); echoes.burst(m.x, m.y, 50, 0.9, 'gold', 220); audio.play('pop', m.x, m.y);
    }
  }
  if (k === 'throw' && P.scd <= 0) {
    P.scd = 0.8;
    const d = 190 * Math.max(0.4, Math.cos(pitch) + pitch * 0.6);   // look up to throw farther
    stones.push({ x: P.x, y: P.y, vx: Math.cos(yaw) * d / 0.55, vy: Math.sin(yaw) * d / 0.55, t: 0.55 });
    audio.play('step', P.x, P.y, 0.4);
  }
}
function ground0() {
  let h = 0; for (const [dx, dy] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) h = Math.max(h, world.height(P.x + dx, P.y + dy)); return h;
}
function hint(text) { if (T0 < hintT) return; hintT = T0 + 4; showNote(text); }

// what stands in the tile ahead of you: a friend clears it, or you learn who could
function bump(i) {
  const c = world.cells[i], x = (i % world.w + 0.5) * T, y = (Math.floor(i / world.w) + 0.5) * T;
  if (c === 13) {   // the cage
    const cost = lv.cage.cost, f = FRIENDS[lv.cage.friend];
    if (P.keys < cost) return hint(tr(`${L(f.name)}被關在籠子裡。籠子上有 ${cost} 道鎖，你只有 ${P.keys} 把鑰匙。`, `${L(f.name)} is locked in the cage. It has ${cost} locks; you have ${P.keys} key${P.keys === 1 ? '' : 's'}.`));
    P.keys -= cost; world.open(i); view.freeFriend(i); party.push(lv.cage.friend);
    audio.play('door', x, y); audio.play('free', x, y); echoes.burst(x, y, 60, 1, 'gold'); hud();
    showNote(tr(`${L(f.name)}自由了！${L(f.name)}能${L(f.power)}。`, `${L(f.name)} is free! ${L(f.name)} can ${L(f.power)}.`)); return;
  }
  const tile = OBST[[7, 8, 9, 10, 11, 12].indexOf(c)]; if (!tile) return;
  const fi = FRIENDS.findIndex((f) => f.tile === tile), f = FRIENDS[fi];
  if (!has(tile)) return hint(tr(`${L(f.obstacle)}擋住了去路。也許有人能幫你。`, `${L(f.obstacle)} blocks the way. Perhaps someone could help.`));
  if (c >= 11 || P.busy > 0) return;   // chasms and deep water you simply cross, with them
  P.busy = 0.7; view.partyAct(party.indexOf(fi));
  setTimeout(() => {
    if (!world || world.cells[i] !== c) return;
    world.open(i); view.clearTile(i);
    if (c === 7) { audio.play('smash', x, y); echoes.burst(x, y, 120, 1.5); noise(x, y, 11); view.camShake = 0.3; }
    if (c === 8) { audio.play('burn', x, y); echoes.burst(x, y, 50, 1, 'gold'); noise(x, y, 5); }
    if (c === 9) { audio.play('clank', x, y); echoes.burst(x, y, 80, 1.2); noise(x, y, 8); }
    if (c === 10) { audio.play('chime', x, y); echoes.burst(x, y, 40, 0.9, 'gold'); }
    showNote(tr(`${L(f.name)}${L(f.verb)}。`, `${L(f.name)} ${L(f.verb)}.`));
  }, 450);
}

// ---------------------------------------------------------------- the loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; T0 += dt;
  if (mode === 'play' && world && !loading) update(dt);
  if (world && !loading) view.draw(dt, { P, things, echoes, stones, face: lastFace, followers: followers(), yaw, pitch });
  overlay(dt);
  requestAnimationFrame(frame);
}
// friends walk in a line behind you, along the way you came
function followers() {
  return party.map((_, k) => crumbs[Math.max(0, crumbs.length - 1 - (k + 1) * 6)] || { x: P.x, y: P.y });
}
function update(dt) {
  // the player (screen up is the world's -z)
  // arrows turn, WASD walks and steps aside, the stick does both on a phone
  yaw += ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * 2.4 * dt;
  const fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - touchMove.y;
  const side = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0) + touchMove.x;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  let mx = cy * fwd - sy * side, my = sy * fwd + cy * side;
  const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
  const sneak = keys.has('ShiftLeft') || keys.has('ShiftRight') || sneakToggle, sp = (sneak ? 26 : 58) * Math.min(1, l);
  P.cd -= dt; P.scd -= dt; P.busy -= dt; P.sneak = sneak; P.moving = !P.dead && l > 0.1;
  // jumping and falling: you land with a thud the things can hear, and on anything small enough to crush
  { const g0 = ground0();
    if (P.z > g0 || P.vz > 0) { P.vz -= 9.5 * dt; P.z += P.vz * dt;
      if (P.z <= g0) { const hard = P.vz < -2.2; P.z = g0; P.vz = 0;
        if (hard) {
          for (const m of things) if ((m.kind === 'b' || (m.kind === 'X' && m.state === 'stuck')) && Math.hypot(m.x - P.x, m.y - P.y) < 20) {
            view.removeThing(m); echoes.burst(m.x, m.y, 60, 1.1, 'gold'); audio.play('squish', m.x, m.y); showNote(tr('踩扁了！', 'Crushed!')); }
          echoes.burst(P.x, P.y, 40, 1); audio.play('thud', P.x, P.y); noise(P.x, P.y, 3.5); } } }
    else P.z = g0; }
  if (P.moving) {
    lastFace = { x: mx / (l || 1), y: my / (l || 1) };
    const ox = P.x, oy = P.y, before = world.cell(P.x, P.y); world.move(P, mx * sp * dt * (P.z > ground0() ? 1.1 : 1), my * sp * dt * (P.z > ground0() ? 1.1 : 1), 7, playerPass);
    const ahead = world.idx(P.x + lastFace.x * 14, P.y + lastFace.y * 14); if (ahead >= 0 && world.cells[ahead] >= 7) bump(ahead);
    const now = world.cell(P.x, P.y);
    if (now === 11 && before !== 11) { audio.play('jump', P.x, P.y); echoes.burst(P.x, P.y, 20, 0.6); }
    P.walked += Math.hypot(P.x - ox, P.y - oy);
    if (!crumbs.length || Math.hypot(P.x - crumbs[crumbs.length - 1].x, P.y - crumbs[crumbs.length - 1].y) > 5) { crumbs.push({ x: P.x, y: P.y }); if (crumbs.length > 60) crumbs.shift(); }
    if (P.walked > (sneak ? 26 : 22) && P.z <= ground0() + 0.01) {
      P.walked = 0; trail.push({ x: P.x, y: P.y, t: T0 }); if (trail.length > 160) trail.shift();
      const c = now;
      if (c === 5) { echoes.burst(P.x, P.y, 90, 1.35); audio.play('creak', P.x, P.y); noise(P.x, P.y, 9); }
      else if (c === 12) { echoes.burst(P.x, P.y, 70, 1.3, 'blue'); audio.play('splash', P.x, P.y); noise(P.x, P.y, 7.5); }
      else if (c === 2) { echoes.burst(P.x, P.y, sneak ? 40 : 64, sneak ? 0.8 : 1.2, 'blue'); audio.play('splash', P.x, P.y); noise(P.x, P.y, sneak ? 3.5 : 6.5); }
      else if (c === 11) { /* in the air */ }
      else if (sneak) { echoes.burst(P.x, P.y, 16, 0.5); audio.play('step', P.x, P.y, 0.35); noise(P.x, P.y, 0.8); }
      else if (HEIGHT[c]) { echoes.burst(P.x, P.y, 24, 0.8); audio.play('creak', P.x, P.y, 0.5); noise(P.x, P.y, 2.5); }
      else { echoes.burst(P.x, P.y, 32, 0.95); audio.play('step', P.x, P.y); noise(P.x, P.y, 3); }
    }
  }
  audio.listener = { x: P.x, y: P.y };
  for (const k of world.keys) if (!k.got && Math.hypot(k.x - P.x, k.y - P.y) < 14 && P.z >= (k.z || 0) - 0.2) {
    k.got = true; P.keys++; found++; audio.play('key', P.x, P.y); echoes.burst(k.x, k.y, 40, 0.8, 'gold'); hud();
    showNote(found === lv.keysN ? tr('這一層的鑰匙全找到了。', 'Every key on this floor found.') : tr(`找到鑰匙（${found}／${lv.keysN}）`, `A key (${found}/${lv.keysN})`));
  }
  for (const n of world.notes) if (!n.seen && Math.hypot(n.x - P.x, n.y - P.y) < 16) { n.seen = true; showNote(L(n.text)); audio.play('whisper', n.x, n.y); }
  if (world.cell(P.x, P.y) === 3 && !P.dead) {
    if (P.keys >= lv.exitCost) return levelDone();
    hint(tr(`出口的門有 ${lv.exitCost} 道鎖。你有 ${P.keys} 把鑰匙。`, `The exit has ${lv.exitCost} locks. You have ${P.keys} key${P.keys === 1 ? '' : 's'}.`));
  }
  for (const s of stones) {
    const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt; s.t -= dt;
    if (world.solid(nx, ny) || s.t <= 0) { s.t = 0; const w = wet(world.cell(s.x, s.y)); echoes.burst(s.x, s.y, 90, 1.4, w ? 'blue' : 'white'); audio.play(w ? 'splash' : 'stone', s.x, s.y); noise(s.x, s.y, 10, false); }
    else { s.x = nx; s.y = ny; }
  }
  stones = stones.filter((s) => s.t > 0);
  // the things
  let fear = 0;
  for (const m of things) {
    const K = KIND[m.kind], dp = Math.hypot(m.x - P.x, m.y - P.y);
    const active = m.state === 'hunt' || m.state === 'dash' || m.state === 'lunge' || (K.shade && T0 - lastNoise > 1.2);
    fear = Math.max(fear, Math.max(0, 1 - dp / (T * 7)) * (active ? 1 : 0.5));
    m.cool -= dt;
    thing(m, K, dt, dp);
    if (m.gone) continue;
    const reach = K.charger ? 15 : 12;
    if (scareT <= 0 && !P.dead && (active || m.state === 'wander' || m.state === 'patrol') && dp < T * 3.2 && dp > T * 0.8 && !(m.fy > 0.6)) {
      const fx2 = (m.x - P.x) / dp, fy2 = (m.y - P.y) / dp;
      if (fx2 * Math.cos(yaw) + fy2 * Math.sin(yaw) > 0.6) { scareT = 22; m.glow = 1.1; audio.play('sting', m.x, m.y); view.camShake = 0.35; flash = 0.15; }
    }
    const high = P.z > 0.35 && !K.fly && !K.burrow;
    if (dp < reach && !P.dead && !high && m.state !== 'hang' && m.state !== 'drop' && m.state !== 'rest' && m.state !== 'stuck' && !(m.fy > 0.6)) die(m);
  }
  things = things.filter((m) => !m.gone);
  audio.tick(fear); scareT -= dt;
  pingT -= dt;
  if (pingT <= 0) { pingT = 3.2; for (const e of world.exits) echoes.burst(e.x, e.y, 14, 0.5, 'gold', 150); for (const k of world.keys) if (!k.got) echoes.burst(k.x, k.y, 10, 0.45, 'gold', 130);
    for (const c of world.cages) if (world.cells[c.i] === 13) echoes.burst(c.x, c.y, 12, 0.5, 'gold', 140); }
  dripT -= dt;
  if (dripT <= 0) { dripT = 2 + Math.random() * 4; for (let i = 0; i < 10; i++) { const x = P.x + (Math.random() - 0.5) * T * 14, y = P.y + (Math.random() - 0.5) * T * 10; if (!world.solid(x, y)) { audio.play('drip', x, y); echoes.burst(x, y, 10, 0.35, wet(world.cell(x, y)) ? 'blue' : 'white', 140); break; } } }
  echoes.update(dt, world, (x, y, e) => { rv.globalAlpha = e * 0.14; rv.drawImage(dot, x / RS - 3.5, y / RS - 3.5, 7, 7); const i = world.idx(x, y); if (i >= 0 && e > 0.25) seen[i] = 1; });
  // the player's own faint glow, and the reveal map fading back into the dark
  rv.globalAlpha = 0.05; rv.drawImage(dot, P.x / RS - 4, P.y / RS - 4, 8, 8);
  rv.save(); rv.globalCompositeOperation = 'destination-out'; rv.globalAlpha = Math.min(1, dt * 0.7); rv.fillRect(0, 0, reveal.width, reveal.height); rv.restore(); rv.globalAlpha = 1;
  if (noteT > 0) { noteT -= dt; if (noteT <= 0) $('note').style.opacity = 0; }
}

// one thing, one frame
function chase(m, sp, dt) {
  m.pathT -= dt;
  if (!m.path || m.pathT <= 0) { m.path = world.step(m.x, m.y, m.tx, m.ty, m.pass); m.pathT = 0.4; }
  if (!m.path) return false;
  const dx = m.path.x - m.x, dy = m.path.y - m.y, d = Math.hypot(dx, dy);
  if (d > 1) world.move(m, dx / d * sp * dt, dy / d * sp * dt, 8, m.pass); else m.path = null;
  return true;
}
function steps(m, K, dt, rate, n = 18, e = 0.55) {
  if (K.silent) return; m.stepT -= dt * rate;
  if (m.stepT <= 0) { m.stepT = 0.7; echoes.burst(m.x, m.y, n, e, 'red', 170); audio.play(m.kind === 'b' ? 'skitter' : 'monsterstep', m.x, m.y); }
}
function wanderTo(m, range) {
  for (let tries = 0; tries < 12; tries++) { const x = m.x + (Math.random() - 0.5) * T * range, y = m.y + (Math.random() - 0.5) * T * range; if (m.pass(world.cell(x, y))) { m.tx = x; m.ty = y; m.path = null; return; } }
}
function thing(m, K, dt, dp) {
  if (m.state === 'sleep' || (K.screamer && m.state === 'still') || (K.brood && m.state === 'still')) {
    m.breathT -= dt;
    if (m.breathT <= 0) { m.breathT = 3.5 + Math.random() * 2; audio.play(K.screamer ? 'whisper' : 'breath', m.x, m.y); echoes.burst(m.x, m.y, 12, 0.35, 'red', 120); }
    return;
  }
  if (K.crawler) { m.life -= dt; if (m.life <= 0) { view.removeThing(m); return; } }
  if (K.hound) m.distract = (m.distract || 0) - dt;
  if (K.lantern) {   // its light shows the place around it, and you, if you stand in it
    rv.globalAlpha = 0.09; rv.drawImage(dot, m.x / RS - 18, m.y / RS - 18, 36, 36); rv.globalAlpha = 1;
    if (dp < T * 2.3 && !P.dead && m.cool <= 0) {
      m.cool = 9; audio.play('scream', m.x, m.y); echoes.burst(m.x, m.y, 120, 1.5, 'red', 240); view.camShake = 0.4; m.glow = 1;
      showNote(tr('提燈人看見你了！', 'The Lantern Bearer sees you!'));
      for (const o of things) if (o !== m && Math.hypot(o.x - m.x, o.y - m.y) < T * 11) { const K2 = KIND[o.kind]; if (K2.deaf || K2.screamer || K2.lurker || K2.brood) continue;
        if (K2.charger) { o.state = 'wind'; o.dash = 0.8; } else o.state = o.state === 'hang' ? 'drop' : 'hunt'; if (o.state === 'drop') { o.dash = 0.4; o.hold = 5; } o.tx = P.x; o.ty = P.y; o.path = null; o.idle = 0; }
      m.state = 'hunt'; m.tx = P.x; m.ty = P.y; m.path = null;
    }
  }
  if (K.charger) {
    if (m.state === 'wind') { m.dash -= dt; if (m.dash <= 0) { m.state = 'dash'; m.dash = 1.4; const d = Math.hypot(m.tx - m.x, m.ty - m.y) || 1; m.vx = (m.tx - m.x) / d; m.vy = (m.ty - m.y) / d; } }
    else if (m.state === 'dash') {
      m.dash -= dt; const ox = m.x, oy = m.y; world.move(m, m.vx * K.hunt * dt, m.vy * K.hunt * dt, 8, m.pass);
      m.stepT -= dt * 3; if (m.stepT <= 0) { m.stepT = 0.5; echoes.burst(m.x, m.y, 24, 0.7, 'red', 200); audio.play('monsterstep', m.x, m.y); }
      if (Math.hypot(m.x - ox, m.y - oy) < 0.5) { m.state = 'rest'; m.dash = 3; m.lit = 0.7; audio.play('thud', m.x, m.y); echoes.burst(m.x, m.y, 50, 1, 'gold'); view.camShake = 0.2; }   // into a wall: dazed
      else if (m.dash <= 0) { m.state = 'rest'; m.dash = 1; }
    } else if (m.state === 'rest') { m.dash -= dt; if (m.dash <= 0) { m.state = 'still'; m.lit = 0; } }
    return;
  }
  if (K.lurker) {
    if (m.state === 'lunge') { m.dash -= dt; world.move(m, m.vx * 210 * dt, m.vy * 210 * dt, 8, m.pass); if (m.dash <= 0) { m.state = 'back'; m.tx = m.hx; m.ty = m.hy; m.path = null; } }
    else if (m.state === 'back') { if (!chase(m, 30, dt) || Math.hypot(m.hx - m.x, m.hy - m.y) < 3) m.state = 'still'; }
    return;
  }
  if (K.patrol) {
    if (Math.hypot(m.tx - m.x, m.ty - m.y) < 4) { const t = m.tx === m.b.x && m.ty === m.b.y ? m.a : m.b; m.tx = t.x; m.ty = t.y; m.path = null; }
    chase(m, K.patrol, dt); steps(m, K, dt, 1.2, 22, 0.6); return;
  }
  if (K.shade) {   // it comes while you are quiet
    if (T0 - lastNoise > 1.2 && !P.dead) { m.tx = P.x; m.ty = P.y; chase(m, K.hunt, dt); m.breathT -= dt; if (dp < T * 3 && m.breathT <= 0) { m.breathT = 2.5; audio.play('whisper', m.x, m.y); } }
    return;
  }
  if (K.burrow) {   // straight through the walls
    if (m.state !== 'hunt') return;
    const dx = m.tx - m.x, dy = m.ty - m.y, d = Math.hypot(dx, dy);
    if (d < 6) { m.idle += dt; if (m.idle > 3) { m.state = 'still'; m.idle = 0; } return; }
    m.x += dx / d * K.hunt * dt; m.y += dy / d * K.hunt * dt; m.x = Math.max(T, Math.min(world.W - T, m.x)); m.y = Math.max(T, Math.min(world.H - T, m.y));
    m.stepT -= dt; if (m.stepT <= 0) { m.stepT = 1.1; audio.play('rumble', m.x, m.y); echoes.burst(m.x, m.y, 20, 0.6, 'red', 120); }
    return;
  }
  if (K.dropper) {
    if (m.state === 'hang') { m.fy = Math.min(1.7, (m.fy || 0) + dt * 1.2); return; }
    if (m.state === 'drop') { m.dash -= dt; m.fy = Math.max(0, 1.7 * m.dash / 0.4); if (m.dash <= 0) { m.fy = 0; m.state = 'stuck'; m.dash = 2; m.flip = true; m.lit = 0.6; audio.play('thud', m.x, m.y); echoes.burst(m.x, m.y, 30, 0.8, 'red'); } return; }
    if (m.state === 'stuck') { m.dash -= dt; if (m.dash <= 0) { m.state = 'hunt'; m.flip = false; m.lit = 0; m.hold = 4; } return; }   // on its back: jump on it
    m.hold -= dt; if (m.hold <= 0) { m.state = 'hang'; return; }
  }
  if (K.crawler && wet(world.cell(m.x, m.y))) { view.removeThing(m); echoes.burst(m.x, m.y, 20, 0.6, 'blue'); audio.play('splash', m.x, m.y); return; }
  if (K.mimic) { m.fakeT -= dt; if (m.fakeT <= 0) { m.fakeT = 2.5 + Math.random() * 4; echoes.burst(m.x, m.y, 32, 0.95); audio.play('step', m.x, m.y); } }
  // the rest wander, hunt what they heard, and give up after a while
  if (K.stalker && m.state !== 'hunt') {   // it drifts after you, never quite losing the thread
    m.idle -= dt; if (m.idle <= 0) { m.idle = 6; m.tx = P.x + (Math.random() - 0.5) * T * 6; m.ty = P.y + (Math.random() - 0.5) * T * 6; m.path = null; }
  } else if (m.state === 'wander' && Math.hypot(m.tx - m.x, m.ty - m.y) < 6) wanderTo(m, K.water ? 6 : 10);
  const sp = m.state === 'hunt' ? K.hunt : K.wander || 0;
  const moving = sp > 0 && chase(m, sp, dt);
  if (moving) steps(m, K, dt, m.state === 'hunt' ? 1.6 : 0.8, K.stalker ? 8 : 18, K.stalker ? 0.35 : 0.55);
  if (m.state === 'wander' && !moving) wanderTo(m, K.water ? 6 : 10);
  if (m.state === 'hunt' && K.lantern) { m.hold = (m.hold ?? 2.5) - dt; if (m.hold <= 0) { m.state = 'wander'; m.hold = 2.5; } }
  if (m.state === 'hunt' && (Math.hypot(m.tx - m.x, m.ty - m.y) < 10 || !moving)) {
    if (K.hound && !(m.distract > 0)) {   // the scent: the freshest of your footsteps near it
      const s = trail.filter((p) => T0 - p.t < 25 && Math.hypot(p.x - m.x, p.y - m.y) < T * 5).sort((a, b) => b.t - a.t)[0];
      if (s && (s.x !== m.tx || s.y !== m.ty) && Math.hypot(s.x - m.x, s.y - m.y) > 10) { m.tx = s.x; m.ty = s.y; m.path = null; m.idle = 0; return; }
    }
    m.idle += dt; if (m.idle > 2.2) { m.state = K.sleeps ? 'sleep' : K.crawler ? 'hunt' : K.wander ? 'wander' : 'still'; m.idle = 0; if (K.crawler) wanderTo(m, 8); }
  }
}

function die(m) {
  P.dead = true; view.camShake = 1.2; flash = 0.6; audio.play('jumpscare', P.x, P.y); echoes.burst(P.x, P.y, 260, 2, 'red');
  view.scare(MONSTERS[m.kind].file);
  if (document.pointerLockElement) document.exitPointerLock();
  setTimeout(() => card(tr('被聽見了', 'Heard'), tr(`${L(MONSTERS[m.kind].name)}找到了你。\n\n找到的鑰匙和朋友都還在。\n回到這一層的起點。`,
    `It was the ${L(MONSTERS[m.kind].name)}.\n\nThe keys and friends you found are still yours.\nBack to the start of this floor.`), () => startLevel(lvIndex, true), null), 1700);
}
function levelDone() {
  mode = 'card'; audio.play('exit', P.x, P.y);
  const next = lvIndex + 1; run.floor = next; run.party = party.slice();
  if (next >= TOTAL) { store.set(null); return card('', L(ENDING), () => showTitle(), null); }
  store.set(run);
  setTimeout(() => floorCard(next), 700);
}
// the card before a floor: its mood, who is caged here, and the new things
function floorCard(i) {
  const f = floorAt(i), lines = [L(f.card)];
  if (i === 0) lines.push(tr('\n空白鍵跳躍。站上木箱，地上的東西就碰不到你。', '\nSpace jumps. Up on a crate, things on the ground cannot reach you.'));
  if (f.cage) lines.push(tr(`\n${L(FRIENDS[f.cage.friend].name)}被關在這一層的某處。`, `\n${L(FRIENDS[f.cage.friend].name)} is locked up somewhere on this floor.`));
  if (f.intro.length) lines.push(tr('\n新的東西：\n', '\nNew things:\n') + f.intro.map((k) => `${L(MONSTERS[k].name)}${tr('——', ' - ')}${L(MONSTERS[k].desc)}`).join('\n'));
  lines.push(tr(`\n這一層有 ${f.keysN} 把鑰匙。` + (f.cage ? `籠子要 ${f.cage.cost} 把，` : '') + `出口要 ${f.exitCost} 把。`,
    `\n${f.keysN} keys on this floor. ` + (f.cage ? `The cage takes ${f.cage.cost}, ` : '') + `the exit ${f.exitCost}.`));
  card(tr(`第 ${i + 1} 層　${L(f.name)}`, `Floor ${i + 1} · ${L(f.name)}`), lines.join('\n'), () => startLevel(i), i);
}

// ---------------------------------------------------------------- the film over everything
function overlay(dt) {
  g.clearRect(0, 0, VW, VH);
  g.save(); g.globalAlpha = 0.07; g.globalCompositeOperation = 'screen';
  const ox = Math.random() * 256, oy = Math.random() * 256; g.translate(-ox, -oy); g.fillStyle = g.createPattern(grain, 'repeat'); g.fillRect(0, 0, VW + 256, VH + 256); g.restore();
  const v = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.25, VW / 2, VH / 2, Math.max(VW, VH) * 0.72), f = audio.heart || 0;
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(${Math.round(50 * f)},0,0,0.92)`); g.fillStyle = v; g.fillRect(0, 0, VW, VH);
  if (flash > 0) { g.fillStyle = `rgba(150,10,10,${flash * 0.6})`; g.fillRect(0, 0, VW, VH); flash -= dt * 0.8; }
  if (mode === 'play' && world && seen && !P.dead) map();
  if (mode === 'play' && world && !P.dead) { g.fillStyle = 'rgba(220,210,190,.35)'; g.fillRect(VW / 2 - 1, VH / 2 - 1, 2, 2); }
}
// the map in the corner: only what your echoes have shown you, with the keys, cage and exit once seen
function map() {
  const s = Math.max(3, Math.min(6, Math.floor(Math.min(VW, VH) * 0.28 / world.w))), W = world.w, ox = VW - W * s - 14, oy = 40;
  g.save(); g.globalAlpha = 0.85;
  for (let i = 0; i < seen.length; i++) if (seen[i]) {
    const c = world.cells[i]; g.fillStyle = c === 2 || c === 12 ? '#1e3a52' : c === 11 ? '#000' : c >= 7 ? '#6a4a20' : '#3a3633';
    g.fillRect(ox + (i % W) * s, oy + Math.floor(i / W) * s, s, s);
  }
  const mark = (x, y, col) => { const i = world.idx(x, y); if (i >= 0 && seen[i]) { g.fillStyle = col; g.fillRect(ox + x / T * s - s / 2, oy + y / T * s - s / 2, s, s); } };
  for (const k of world.keys) if (!k.got) mark(k.x, k.y, '#e6ba5c');
  for (const c of world.cages) if (world.cells[c.i] === 13) mark(c.x, c.y, '#d08a3a');
  for (const e of world.exits) mark(e.x, e.y, '#f0d890');
  const px = ox + P.x / T * s, py = oy + P.y / T * s;
  g.fillStyle = '#e8e2d6'; g.beginPath(); g.moveTo(px + Math.cos(yaw) * s * 1.6, py + Math.sin(yaw) * s * 1.6);
  g.lineTo(px + Math.cos(yaw + 2.5) * s, py + Math.sin(yaw + 2.5) * s); g.lineTo(px + Math.cos(yaw - 2.5) * s, py + Math.sin(yaw - 2.5) * s); g.fill();
  g.restore();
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
function showTitle() { mode = 'title'; world = null; $('title').hidden = false; $('hud').hidden = true; $('touch').hidden = true; const s = store.get(); $('cont').hidden = !(s && s.floor > 0); }
function begin(r) { run = r; order = friendOrder(run.seed); store.set(run); audio.start(); $('title').hidden = true; floorCard(run.floor); }
$('start').addEventListener('click', () => begin({ seed: (Math.random() * 2 ** 31) >>> 0, floor: 0, party: [] }));
$('cont').addEventListener('click', () => begin(store.get()));
$('lang').addEventListener('click', () => { setLang(LANG === 'en' ? 'zh' : 'en'); $('lang').textContent = LANG === 'en' ? '中文' : 'English'; });
applyStatic(); $('lang').textContent = LANG === 'en' ? '中文' : 'English';

loadArt().then(() => { showTitle(); requestAnimationFrame(frame); });
window.__echo = { view, get world() { return world; }, get P() { return P; }, get things() { return things; }, get mode() { return mode; }, get party() { return party; }, get lv() { return lv; },
  startLevel: async (i, seed = 4242, partyN = 0) => { run = { seed, floor: i, party: [] }; order = friendOrder(seed); run.party = order.slice(0, partyN); audio.start(); $('title').hidden = true; await startLevel(i); mode = 'play'; $('hud').hidden = false; } };
