// A floor as a grid of 32-unit tiles: what is solid, what is water, where things start.
export const T = 32;
// 0 floor, 1 wall, 2 water, 3 exit, 4 door, 5 rotten boards, 6 a grave or pillar, 7 rubble, 8 thorns, 9 iron bars,
// 10 a seal, 11 a chasm, 12 deep water, 13 a cage, 14 a low crate, 15 a high crate (both stood on, after a jump)
const CODE = { '#': 1, ' ': 1, '~': 2, E: 3, D: 4, g: 5, o: 6, r: 7, v: 8, b: 9, q: 10, x: 11, w: 12, c: 13, h: 14, H: 15, j: 15 };
export const TILE_CODE = { r: 7, v: 8, b: 9, q: 10, x: 11, w: 12 };
export const HEIGHT = new Float32Array(16); HEIGHT[14] = 0.5; HEIGHT[15] = 1.0;   // how high you stand on it, in tiles
// what stops sound (and stones): everything standing up
export const SOLID = new Uint8Array(16); for (const c of [1, 4, 6, 7, 8, 9, 10, 13]) SOLID[c] = 1;
const MONSTER = 'MWKHTRLACXPGIBZU';

export class World {
  constructor(lv) {
    this.rows = lv.map.map((r) => r.padEnd(lv.map[0].length, '#'));
    this.h = this.rows.length; this.w = this.rows[0].length;
    this.W = this.w * T; this.H = this.h * T;
    this.cells = new Uint8Array(this.w * this.h);
    this.start = { x: T * 1.5, y: T * 1.5 }; this.monsters = []; this.keys = []; this.notes = []; this.exits = []; this.cages = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.rows[y][x], i = y * this.w + x, at = { x: (x + 0.5) * T, y: (y + 0.5) * T };
      this.cells[i] = CODE[c] || 0;
      if (c === 'S') this.start = at;
      if (MONSTER.includes(c)) { this.monsters.push({ kind: c, ...at }); if (c === 'A') this.cells[i] = 2; }
      if (c === 'k' || c === 'j') this.keys.push({ ...at, got: false, z: c === 'j' ? 1 : 0 });
      if (c === 'n') this.notes.push({ ...at, seen: false });
      if (c === 'E') this.exits.push(at);
      if (c === 'c') this.cages.push({ ...at, i });
    }
    this.notes.forEach((n, i) => { n.text = (lv.notes || [])[i] || ''; });
  }
  idx(x, y) { const cx = Math.floor(x / T), cy = Math.floor(y / T); return cx < 0 || cy < 0 || cx >= this.w || cy >= this.h ? -1 : cy * this.w + cx; }
  cell(x, y) { const i = this.idx(x, y); return i < 0 ? 1 : this.cells[i]; }
  height(x, y) { return HEIGHT[this.cell(x, y)]; }
  solid(x, y) { return SOLID[this.cell(x, y)] === 1; }
  open(i) { this.cells[i] = 0; }
  // move a round body by (dx, dy), sliding along walls; pass(cell) says where it may stand
  move(o, dx, dy, r = 7, pass = (c) => !SOLID[c]) {
    const ok = (x, y) => pass(this.cell(x, y));
    const free = (x, y) => ok(x - r, y - r) && ok(x + r, y - r) && ok(x - r, y + r) && ok(x + r, y + r);
    if (free(o.x + dx, o.y)) o.x += dx;
    if (free(o.x, o.y + dy)) o.y += dy;
  }
  // breadth-first path on the grid: the next tile centre towards (tx, ty)
  step(fx, fy, tx, ty, pass = (c) => !SOLID[c]) {
    const W = this.w, s = this.idx(fx, fy), g = this.idx(tx, ty);
    if (s < 0 || g < 0) return null;
    if (s === g) return { x: tx, y: ty };
    if (!pass(this.cells[g])) return null;
    const prev = new Int32Array(this.cells.length).fill(-1); prev[s] = s;
    const q = [s];
    for (let qi = 0; qi < q.length; qi++) {
      const i = q[qi]; if (i === g) break;
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < this.cells.length && prev[j] < 0 && pass(this.cells[j])) { prev[j] = i; q.push(j); }
    }
    if (prev[g] < 0) return null;
    let i = g; while (prev[i] !== s) i = prev[i];
    return { x: (i % W + 0.5) * T, y: (Math.floor(i / W) + 0.5) * T };
  }
}
