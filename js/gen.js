// Every floor is a random maze, the same for everyone who shares a run's seed. A floor is a winding maze (a
// backtracker, opened up with a few rooms and loops), cut into stretches by obstacles that stand on the only way
// through: rubble, thorns, iron bars, seals, chasms, deep water. Each kind needs one friend's power. On the first six
// floors a new friend sits caged behind a lock of keys; the obstacles before the cage need friends you already have,
// the one after it needs the new friend. Keys lie at dead ends (some behind obstacles of their own); some open the
// cage, the rest the exit. Every floor is checked to be possible by playing it out (solve()).
import { FRIENDS, INTRO, MONSTER_KEYS } from './cast.js?v=6';

const pair = (zh, en) => ({ zh, en });
const NAMES = [pair('入口', 'The Way In'), pair('骨堂', 'The Ossuary'), pair('井底', 'The Well'), pair('無聲之間', 'The Quiet Rooms'), pair('鐘塔下', 'Under the Bell'),
  pair('肉牆', 'Soft Walls'), pair('沉眠者之巢', 'The Sleepers\' Nest'), pair('淹沒的禮拜堂', 'The Drowned Chapel'), pair('回聲之心', 'The Heart of Echoes'), pair('最後的門', 'The Last Door')];
const CARDS = [pair('黑暗不是什麼都沒有。\n黑暗是你還沒聽見的東西。', 'The dark is not nothing.\nThe dark is what you have not heard yet.'),
  pair('牆在呼吸。\n你數著自己的腳步，牠們也在數。', 'The walls are breathing.\nYou count your steps. So do they.'),
  pair('這裡的水很深。\n深到能聽見底下有東西在走。', 'The water here is deep.\nDeep enough to hear something walking under it.'),
  pair('一聲尖叫，\n就會叫醒所有東西。', 'One scream\nwakes everything.'),
  pair('不要跑。\n跑步的聲音最好認。', 'Do not run.\nRunning is the easiest sound to know.'),
  pair('你開始分不清，\n哪些腳步是你的。', 'You can no longer tell\nwhich footsteps are yours.'),
  pair('牠們睡得很淺。\n比你的呼吸還淺。', 'They sleep lightly.\nLighter than your breathing.'),
  pair('越往下，\n回音越久才回來。', 'The deeper you go,\nthe longer the echoes take to come back.'),
  pair('這裡是回音出生的地方。', 'This is where echoes are born.'),
  pair('門的另一邊很安靜。\n太安靜了。', 'It is quiet on the other side of the door.\nToo quiet.')];
const NOTES = [pair('別回頭。', 'Don\'t look back.'), pair('牠們聽得見心跳嗎？', 'Can they hear a heartbeat?'), pair('數到十再走。', 'Count to ten, then go.'),
  pair('尖叫的那個不會動，但牠會叫醒其他的。', 'The one that screams never moves. But it wakes the others.'),
  pair('衝過來的那種，撞到牆就會停一下。', 'The kind that charges stops for a moment when it hits a wall.'),
  pair('有個東西一直跟著我。慢慢的。不會累。', 'Something keeps following me. Slowly. It never tires.'),
  pair('石子丟遠一點。再遠一點。', 'Throw the stones far. Farther.'), pair('水聲會出賣你。', 'Water gives you away.'),
  pair('如果你看到這張字條——快走。', 'If you are reading this - run.'), pair('牠們沒有眼睛。牠們不需要眼睛。', 'They have no eyes. They do not need eyes.'),
  pair('我聽見自己的回音在別的房間裡走路。', 'I heard my own echo walking in another room.'),
  pair('安靜的時候，影子會動。', 'When you are quiet, the shade moves.'), pair('頭頂上有東西。別在它底下出聲。', 'Something is overhead. Make no sound beneath it.')];
export const OBST = 'rvbqxw';   // obstacle tiles, in FRIENDS order

export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// the order the friends are met in, for a run
export function friendOrder(seed) { const R = rng(seed ^ 0x5bd1e995), a = FRIENDS.map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export function generate(n, total, seed, order) {
  const owned = order.slice(0, Math.min(n, FRIENDS.length)), fresh = n < FRIENDS.length ? order[n] : null;
  for (let attempt = 0; attempt < 60; attempt++) {
    const lv = tryLevel(n, n / Math.max(1, total - 1), (seed * 31 + n * 7919 + attempt * 104729) >>> 0, owned, fresh);
    if (lv) return lv;
  }
  throw new Error('could not build floor ' + n);
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function tryLevel(n, d, seed, owned, fresh) {
  const R = rng(seed), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = (a) => a[Math.floor(R() * a.length)];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cw = 8 + Math.round(d * 9) + ri(0, 1), ch = 6 + Math.round(d * 5), W = 2 * cw + 1, H = 2 * ch + 1;
  const g = Array.from({ length: H }, () => Array(W).fill('#'));
  // the maze
  const seen = new Uint8Array(cw * ch), stack = [[0, 0]]; seen[0] = 1; g[1][1] = '.';
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const nb = shuffle(DIRS.slice()).filter(([dx, dy]) => { const x = cx + dx, y = cy + dy; return x >= 0 && y >= 0 && x < cw && y < ch && !seen[y * cw + x]; });
    if (!nb.length) { stack.pop(); continue; }
    const [dx, dy] = nb[0], x = cx + dx, y = cy + dy; seen[y * cw + x] = 1; g[2 * cy + 1 + dy][2 * cx + 1 + dx] = '.'; g[2 * y + 1][2 * x + 1] = '.'; stack.push([x, y]);
  }
  // rooms and loops
  const rooms = [];
  for (let k = 2 + Math.round(d * 3); k > 0; k--) {
    const rw = ri(1, 2), rh = ri(1, 2), rx = ri(1, cw - rw - 1), ry = ri(0, ch - rh - 1);
    const r = { x0: 2 * rx + 1, y0: 2 * ry + 1, x1: 2 * (rx + rw) + 1, y1: 2 * (ry + rh) + 1 }; rooms.push(r);
    for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) g[y][x] = '.';
  }
  for (let k = 3 + Math.round(d * 6), t = 0; k > 0 && t < 400; t++) {
    const x = ri(1, W - 2), y = ri(1, H - 2); if (g[y][x] !== '#') continue;
    if ((g[y][x - 1] === '.' && g[y][x + 1] === '.' && g[y - 1][x] === '#' && g[y + 1][x] === '#') || (g[y - 1][x] === '.' && g[y + 1][x] === '.' && g[y][x - 1] === '#' && g[y][x + 1] === '#')) { g[y][x] = '.'; k--; }
  }
  const open = (x, y) => g[y] && g[y][x] && g[y][x] !== '#';
  const nbs = (x, y) => DIRS.filter(([dx, dy]) => open(x + dx, y + dy)).length;
  const inRoom = (x, y) => rooms.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
  // start in the top-left corner, the exit as far away as can be
  const sx = 1, sy = 1, dist = bfs(g, sx, sy, () => true);
  let ex = sx, ey = sy; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (dist[y * W + x] > dist[ey * W + ex]) { ex = x; ey = y; }
  if (dist[ey * W + ex] < 30) return null;
  // the path to the exit, and the tiles on it that are the only way through
  const path = []; { let x = ex, y = ey; while (x !== sx || y !== sy) { path.push([x, y]); const [dx, dy] = DIRS.find(([dx, dy]) => dist[(y + dy) * W + x + dx] === dist[y * W + x] - 1); x += dx; y += dy; } path.reverse(); }
  const cut = cutTiles(g, sx, sy);
  const straight = (x, y) => (open(x - 1, y) && open(x + 1, y) && !open(x, y - 1) && !open(x, y + 1)) || (open(x, y - 1) && open(x, y + 1) && !open(x - 1, y) && !open(x + 1, y));
  const cands = path.map((p, i) => [p, i]).filter(([[x, y], i]) => cut.has(y * W + x) && straight(x, y) && i > 4 && i < path.length - 3 && !inRoom(x, y));
  const ng = n === 0 ? 1 : Math.min(4, 2 + Math.floor(n / 3));
  const gates = [];
  for (let k = 0; k < ng; k++) {
    const want = Math.floor(path.length * (k + 1) / (ng + 1));
    let best = null; for (const c of cands) if ((!gates.length || c[1] > gates[gates.length - 1][1] + 3) && (!best || Math.abs(c[1] - want) < Math.abs(best[1] - want))) best = c;
    if (!best) return null; gates.push(best);
  }
  // which stretch (region) each tile belongs to: how many gates stand between it and the start
  const reg = new Int8Array(W * H).fill(-1);
  for (let r = 0; r <= ng; r++) {
    const blocked = new Set(gates.slice(r).map(([[x, y]]) => y * W + x));
    const dd = bfs(g, sx, sy, (x, y) => !blocked.has(y * W + x));
    for (let i = 0; i < W * H; i++) if (dd[i] >= 0 && reg[i] < 0) reg[i] = r;
  }
  // gate kinds: the new friend's obstacle right after its cage; friends you already have before it
  const cageR = fresh == null ? -1 : n === 0 ? 0 : 1;
  const tileOf = (f) => FRIENDS[f].tile;
  const later = fresh == null ? owned : [...owned, fresh];
  let bag = []; const draw = (from) => { if (!bag.length) bag = shuffle(from.slice()); return bag.pop(); };
  gates.forEach(([[x, y]], i) => {
    g[y][x] = fresh != null && i === cageR ? tileOf(fresh) : i < cageR ? tileOf(draw(owned)) : tileOf(draw(later));
  });
  // dead ends, by region, farthest first
  const ends = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '.' && nbs(x, y) === 1 && !(x === sx && y === sy) && !(x === ex && y === ey)) ends.push([x, y]);
  shuffle(ends);
  const used = new Set();
  const takeEnd = (ok) => { const i = ends.findIndex(([x, y]) => ok(reg[y * W + x]) && !used.has(y * W + x)); if (i < 0) return null; const e = ends.splice(i, 1)[0]; used.add(e[1] * W + e[0]); return e; };
  // the cage
  let cage = null;
  if (fresh != null) {
    const e = takeEnd((r) => r === cageR); if (!e) return null;
    g[e[1]][e[0]] = 'c'; cage = { x: e[0], y: e[1], friend: fresh, cost: 1 + Math.floor(n / 2) };
  }
  const cageCost = cage ? cage.cost : 0, exitCost = 2 + Math.floor(n / 3);
  // keys: the cage's keys before the cage; the exit's anywhere. Some dead ends get an obstacle at their mouth
  const guard = (x, y, from) => {
    if (!from.length || R() > 0.35 + d * 0.35) return;
    let px = x, py = y, prev = -1;
    for (let s = 0; s < 12; s++) {
      const nx = DIRS.map(([dx, dy]) => [px + dx, py + dy]).filter(([qx, qy]) => open(qx, qy) && qy * W + qx !== prev);
      if (nx.length !== 1) return;
      const [qx, qy] = nx[0]; if (nbs(qx, qy) !== 2 || inRoom(qx, qy) || g[qy][qx] !== '.') break;
      prev = py * W + px; px = qx; py = qy;
    }
    if ((px !== x || py !== y) && g[py][px] === '.' && nbs(px, py) === 2) g[py][px] = tileOf(pick(from));
  };
  for (let k = 0; k < cageCost; k++) { const e = takeEnd((r) => r <= cageR); if (!e) return null; g[e[1]][e[0]] = 'k'; guard(e[0], e[1], owned); }
  // crates to climb in the rooms: a low one (h) to jump on, a high one (H) beside it, a key on top of some (j)
  let high = 0;
  for (const r of rooms) {
    if (R() > 0.75) continue;
    const cand = []; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x < r.x1; x++) if (g[y][x] === '.' && g[y][x + 1] === '.' && !(y === ey && (x === ex || x + 1 === ex))) cand.push([x, y]);
    if (!cand.length) continue;
    const [x, y] = pick(cand), top = high < 2 && R() < 0.6 ? 'j' : 'H';
    g[y][x] = 'h'; g[y][x + 1] = top; if (top === 'j') high++;
    if (y + 1 <= r.y1 && g[y + 1][x] === '.' && R() < 0.5) g[y + 1][x] = 'h';
  }
  for (let k = 0; k < exitCost - high; k++) { const e = takeEnd((r) => r >= 0) || null; if (!e) return null; g[e[1]][e[0]] = 'k'; guard(e[0], e[1], later); }
  // water, rotten boards, graves in the rooms
  for (const r of rooms) {
    if (R() < 0.4) for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (g[y][x] === '.' && R() < 0.8) g[y][x] = '~';
    for (let y = r.y0 + 1; y < r.y1; y++) for (let x = r.x0 + 1; x < r.x1; x++) if (g[y][x] === '.' && R() < 0.3) g[y][x] = 'o';
  }
  const corr = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '.' && !inRoom(x, y) && !(x === sx && y === sy)) corr.push([x, y]);
  for (let k = Math.round(3 + d * 8); k > 0 && corr.length; k--) { const [x, y] = corr.splice(Math.floor(R() * corr.length), 1)[0]; g[y][x] = 'g'; }
  g[sy][sx] = 'S'; g[ey][ex] = 'E';
  // notes
  const notes = [];
  for (let k = 0; k < 2; k++) { const e = takeEnd(() => true); if (e) { g[e[1]][e[0]] = 'n'; notes.push(pick(NOTES)); } }
  // the things: the kinds met so far, each new one at least once; never near the start or the exit
  const pool = INTRO.slice(0, Math.min(n + 1, INTRO.length)).flat(), fresh2 = INTRO[n] || [];
  const want = [...fresh2]; for (let k = 2 + Math.round(n * 1.05) - want.length; k > 0; k--) want.push(pick(pool));
  const free = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if ((g[y][x] === '.' || g[y][x] === 'g') && dist[y * W + x] > 9 && Math.abs(x - ex) + Math.abs(y - ey) > 3) free.push([x, y]);
  shuffle(free);
  const run = (x, y) => { let a = 0, b = 0; for (let s = 1; open(x + s, y); s++) a++; for (let s = 1; open(x - s, y); s++) a++; for (let s = 1; open(x, y + s); s++) b++; for (let s = 1; open(x, y - s); s++) b++; return Math.max(a, b); };
  for (const k of want) {
    if (k === 'A') {   // the drowned need water: flood a room if there is none
      let w = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === '~' && dist[y * W + x] > 9) w.push([x, y]);
      if (!w.length) { const r = rooms.find((r) => dist[r.y0 * W + r.x0] > 9); if (!r) continue; for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (g[y][x] === '.') { g[y][x] = '~'; w.push([x, y]); } }
      if (!w.length) continue; const [x, y] = pick(w); g[y][x] = 'A'; continue;
    }
    const i = free.findIndex(([x, y]) => g[y][x] !== 'A' && MONSTER_KEYS.indexOf(g[y][x]) < 0 && (k !== 'R' || run(x, y) >= 4) && (k !== 'G' || nbs(x, y) === 2));
    if (i < 0) continue; const [x, y] = free.splice(i, 1)[0]; g[y][x] = k;
  }
  const map = g.map((r) => r.join(''));
  if (!solve(map, owned, cage, cageCost + exitCost)) return null;
  return { name: NAMES[n % NAMES.length], card: CARDS[n % CARDS.length], notes, map, cage, exitCost, keysN: cageCost + exitCost, fresh, intro: fresh2 };
}

// play the floor out: walk where you can, pick up keys, free the friend when you can afford it, until the exit is
// in reach with every key found
export function solve(map, owned, cage, need) {
  const H = map.length, W = map[0].length, powers = new Set(owned.map((f) => FRIENDS[f].tile));
  let sx = 0, sy = 0, keysTotal = 0; map.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'S') { sx = x; sy = y; } if (c === 'k' || c === 'j') keysTotal++; }));
  let held = 0, got = new Set(), freed = !cage;
  for (let round = 0; round < 20; round++) {
    const d = bfs(map, sx, sy, (x, y) => { const c = map[y][x]; return c !== 'c' && c !== 'o' && (OBST.indexOf(c) < 0 || powers.has(c)); });
    let changed = false;
    map.forEach((r, y) => [...r].forEach((c, x) => { if ((c === 'k' || c === 'j') && d[y * W + x] >= 0 && !got.has(y * W + x)) { got.add(y * W + x); held++; changed = true; } }));
    if (!freed && DIRS.some(([dx, dy]) => d[(cage.y + dy) * W + cage.x + dx] >= 0) && held >= cage.cost) { freed = true; held -= cage.cost; powers.add(FRIENDS[cage.friend].tile); changed = true; }
    if (!changed) {
      let ex = -1; map.forEach((r, y) => { const x = r.indexOf('E'); if (x >= 0) ex = y * W + x; });
      return freed && got.size === keysTotal && keysTotal === need && d[ex] >= 0;
    }
  }
  return false;
}

// steps from (sx, sy) to every tile (-1: out of reach), over tiles that are not wall and that ok() allows
function bfs(g, sx, sy, ok) {
  const H = g.length, W = g[0].length, d = new Int32Array(W * H).fill(-1), q = [sy * W + sx]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], x = c % W, y = (c / W) | 0;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, t = g[ny] && g[ny][nx]; if (!t || t === '#' || !ok(nx, ny)) continue;
      const j = ny * W + nx; if (d[j] < 0) { d[j] = d[c] + 1; q.push(j); }
    }
  }
  return d;
}

// the tiles whose loss would cut the maze in two (articulation points), by Tarjan's walk
function cutTiles(g, sx, sy) {
  const H = g.length, W = g[0].length, disc = new Int32Array(W * H).fill(-1), low = new Int32Array(W * H), out = new Set();
  let time = 0;
  const visit = (u, parent) => {
    disc[u] = low[u] = time++; let kids = 0; const x = u % W, y = (u / W) | 0;
    for (const [dx, dy] of DIRS) {
      const vx = x + dx, vy = y + dy; if (!g[vy] || !g[vy][vx] || g[vy][vx] === '#') continue; const v = vy * W + vx;
      if (disc[v] < 0) { kids++; visit(v, u); low[u] = Math.min(low[u], low[v]); if (parent >= 0 && low[v] >= disc[u]) out.add(u); }
      else if (v !== parent) low[u] = Math.min(low[u], disc[v]);
    }
    if (parent < 0 && kids > 1) out.add(u);
  };
  visit(sy * W + sx, -1);
  return out;
}
