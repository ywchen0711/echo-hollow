// Generated levels: rooms joined by corridors, from a fixed seed per level (everyone gets the same places), harder
// the deeper you go - bigger, darker mazes, more things and nastier kinds. The exit room has one way in, through a
// locked door; its key lies in another room. Every level is checked to be possible (start -> key -> door -> exit).
const NAMES = [['骨堂', 'The Ossuary'], ['井底', 'The Well'], ['無聲之間', 'The Quiet Rooms'], ['鐘塔下', 'Under the Bell'], ['肉牆', 'Soft Walls'],
  ['沉眠者之巢', 'The Sleepers\' Nest'], ['深淵前庭', 'The Abyss Court'], ['倒吊的走廊', 'The Hanging Hall'], ['淹沒的禮拜堂', 'The Drowned Chapel'],
  ['無面者', 'The Faceless'], ['回聲之心', 'The Heart of Echoes'], ['最後的門', 'The Last Door']];
const CARDS = ['牆在呼吸。\n你數著自己的腳步，\n它們也在數。', '這裡的水很深。\n深到能聽見底下有東西在走。', '有東西學會了你的腳步聲。\n它走得和你一模一樣。',
  '一聲尖叫，\n就會叫醒所有東西。', '不要跑。\n跑步的聲音最好認。', '牠們睡得很淺。\n比你的呼吸還淺。', '越往下，\n回音越久才回來。',
  '你開始分不清，\n哪些腳步是你的。', '石子快用完了吧。\n——不，石子永遠不會用完。\n用完的是時間。', '牠們沒有臉。\n所以只能用耳朵記住你。',
  '這裡是回音出生的地方。', '門的另一邊很安靜。\n太安靜了。'];
const NOTES = ['別回頭。', '牠們聽得見心跳嗎？', '我把鑰匙藏在有水的房間——不，不是這間。', '數到十再走。', '尖叫的那個不會動，但牠會叫醒其他的。',
  '衝過來的那種，撞到牆就會停一下。', '有個東西一直跟著我。慢慢的。不會累。', '石子丟遠一點。再遠一點。', '水聲會出賣你。', '如果你看到這張字條——快走。',
  '牠們沒有眼睛。牠們不需要眼睛。', '我聽見自己的回音在別的房間裡走路。'];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function generate(n, total) {
  const d = n / Math.max(1, total - 1);   // 0 .. 1: how deep
  for (let attempt = 0; attempt < 40; attempt++) {
    const lv = tryLevel(n, d, 9173 + n * 101 + attempt * 7919);
    if (lv) return lv;
  }
  throw new Error('could not build level ' + n);
}

function tryLevel(n, d, seed) {
  const R = rng(seed), ri = (a, b) => a + Math.floor(R() * (b - a + 1)), pick = (a) => a[Math.floor(R() * a.length)];
  const W = ri(30, 34) + Math.round(d * 14), H = ri(20, 22) + Math.round(d * 8);
  const g = Array.from({ length: H }, () => Array(W).fill('#'));
  const rooms = [];
  for (let t = 0; t < 400 && rooms.length < 7 + Math.round(d * 6); t++) {
    const w = ri(4, 9), h = ri(3, 7), x = ri(1, W - w - 2), y = ri(1, H - h - 2);
    if (rooms.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
  }
  if (rooms.length < 6) return null;
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y][x] = '.';
  const carve = (a, b, wide) => {   // an L-shaped corridor between two room centres
    let x = a.cx, y = a.cy; const hFirst = R() < 0.5;
    const put = () => { g[y][x] = g[y][x] === '#' ? ',' : g[y][x]; if (wide && x + 1 < W - 1 && g[y][x + 1] === '#') g[y][x + 1] = ','; };
    const goX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); put(); } }, goY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); put(); } };
    if (hFirst) { goX(); goY(); } else { goY(); goX(); }
  };
  // the start is the leftmost room; the exit room the one farthest from it, joined by one corridor only
  rooms.sort((a, b) => a.cx - b.cx);
  const start = rooms[0];
  const far = rooms.slice(1).reduce((m, r) => (Math.hypot(r.cx - start.cx, r.cy - start.cy) > Math.hypot(m.cx - start.cx, m.cy - start.cy) ? r : m));
  const others = rooms.filter((r) => r !== far);
  for (let i = 1; i < others.length; i++) {   // a chain through the rooms, then a few loops
    const prev = others.slice(0, i).reduce((m, r) => (Math.hypot(r.cx - others[i].cx, r.cy - others[i].cy) < Math.hypot(m.cx - others[i].cx, m.cy - others[i].cy) ? r : m));
    carve(prev, others[i], R() < 0.25);
  }
  for (let i = 0; i < 2 + Math.round(d * 3); i++) carve(pick(others), pick(others), false);
  const near = others.reduce((m, r) => (Math.hypot(r.cx - far.cx, r.cy - far.cy) < Math.hypot(m.cx - far.cx, m.cy - far.cy) ? r : m));
  // the exit room: walled off, then one corridor in; the door stands where that corridor meets the room
  const inFar = (x, y) => x >= far.x && x < far.x + far.w && y >= far.y && y < far.y + far.h;
  for (let y = far.y - 1; y <= far.y + far.h; y++) for (let x = far.x - 1; x <= far.x + far.w; x++) if (!inFar(x, y) && g[y] && g[y][x] !== undefined && g[y][x] !== '#') g[y][x] = '#';
  carve(near, far, false);
  let door = null;
  for (let y = far.y - 1; y <= far.y + far.h && !door; y++) for (let x = far.x - 1; x <= far.x + far.w; x++) if (!inFar(x, y) && g[y][x] === ',') {
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inFar(x + dx, y + dy)); if (nb) { door = [x, y]; break; }
  }
  if (!door) return null;
  g[door[1]][door[0]] = 'D';
  // water in some rooms, rotten boards in some corridors, obstacles (graves, pillars) in rooms
  for (const r of others.slice(1)) {
    if (R() < 0.35 + d * 0.2) { const w = ri(2, r.w), h = ri(2, r.h), x = r.x + ri(0, r.w - w), y = r.y + ri(0, r.h - h); for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g[yy][xx] = '~'; }
    for (let k = ri(0, 3); k > 0; k--) { const x = r.x + ri(1, Math.max(1, r.w - 2)), y = r.y + ri(1, Math.max(1, r.h - 2)); if (g[y][x] === '.') g[y][x] = 'o'; }
  }
  const corr = []; for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if (g[y][x] === ',') corr.push([x, y]);
  for (let k = Math.round(2 + d * 6); k > 0 && corr.length; k--) { const [x, y] = pick(corr); for (let s = 0; s < ri(2, 4); s++) { const xx = x + (R() < 0.5 ? s : 0), yy = y + (R() < 0.5 ? 0 : s); if (g[yy] && g[yy][xx] === ',') g[yy][xx] = 'g'; } }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === ',') g[y][x] = '.';
  // start, exit, key, notes
  g[start.cy][start.cx] = 'S';
  g[far.cy][far.cx] = 'E';
  const dist = bfs(g, start.cx, start.cy, false);
  const keyRoom = others.slice(1).filter((r) => dist[r.cy * W + r.cx] >= 0).sort((a, b) => dist[b.cy * W + b.cx] - dist[a.cy * W + a.cx])[0];
  if (!keyRoom) return null;
  const spot = (r, c) => { for (let t = 0; t < 30; t++) { const x = r.x + ri(0, r.w - 1), y = r.y + ri(0, r.h - 1); if (g[y][x] === '.' || g[y][x] === '~') { g[y][x] = c; return [x, y]; } } return null; };
  if (!spot(keyRoom, 'k')) return null;
  const notes = [];
  for (const r of [pick(others), pick(others)]) if (spot(r, 'n')) notes.push(pick(NOTES));
  // the things: more and worse the deeper you go, never near the start
  const kinds = [['M', 2 + d * 3], ['W', 1 + d * 3], ['T', d > 0.15 ? 1 + d * 2 : 0], ['L', d > 0.3 ? 1 + d * 2 : 0], ['C', d > 0.45 ? 1 + d * 2 : 0], ['P', d > 0.6 ? 1 + d : 0]];
  const dist2 = bfs(g, start.cx, start.cy, true);
  const free = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && dist2[y * W + x] > 9 && !inFar(x, y)) free.push([x, y]);
  for (const [c, nf] of kinds) for (let k = Math.floor(nf + R() * 0.99); k > 0 && free.length; k--) { const i = Math.floor(R() * free.length), [x, y] = free.splice(i, 1)[0]; g[y][x] = c; }
  // possible? start reaches the key without the door, and the exit with it
  const map = g.map((r) => r.join(''));
  const a = bfs(g, start.cx, start.cy, false), b = bfs(g, start.cx, start.cy, true);
  const kp = map.join('').indexOf('k'), ep = map.join('').indexOf('E');
  if (a[kp] < 0 || b[ep] < 0) return null;
  const [zh, en] = NAMES[(n - 8) % NAMES.length] || ['深處', 'Deeper'];
  return { name: zh, en, card: CARDS[(n - 8) % CARDS.length], notes, map, generated: true };
}

// steps from (sx, sy) to every cell (-1: out of reach); doors pass only when open
function bfs(g, sx, sy, doorsOpen) {
  const H = g.length, W = g[0].length, d = new Int32Array(W * H).fill(-1), q = [sy * W + sx]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) {
    const c = q[i], x = c % W, y = (c / W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, t = g[ny] && g[ny][nx]; if (!t || t === '#' || t === 'o' || (t === 'D' && !doorsOpen)) continue;
      const j = ny * W + nx; if (d[j] < 0) { d[j] = d[c] + 1; q.push(j); }
    }
  }
  return d;
}
