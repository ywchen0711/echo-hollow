// A level as a grid of 32-unit tiles: what is solid, what is water, where things start.
export const T = 32;

export class World {
  constructor(lv) {
    this.rows = lv.map.map((r) => r.padEnd(lv.map[0].length, '#'));
    this.h = this.rows.length; this.w = this.rows[0].length;
    this.W = this.w * T; this.H = this.h * T;
    this.cells = new Uint8Array(this.w * this.h);   // 0 floor, 1 wall, 2 water, 3 exit, 4 door, 5 rotten boards, 6 a grave or pillar
    this.start = { x: T * 1.5, y: T * 1.5 }; this.monsters = []; this.keys = []; this.notes = []; this.exits = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const c = this.rows[y][x], i = y * this.w + x, at = { x: (x + 0.5) * T, y: (y + 0.5) * T };
      this.cells[i] = c === '#' || c === ' ' ? 1 : c === '~' ? 2 : c === 'E' ? 3 : c === 'D' ? 4 : c === 'g' ? 5 : c === 'o' ? 6 : 0;
      if (c === 'S') this.start = at;
      if ('MWTLCP'.includes(c)) this.monsters.push({ kind: c, ...at });
      if (c === 'k') this.keys.push({ ...at, got: false });
      if (c === 'n') this.notes.push({ ...at, seen: false });
      if (c === 'E') this.exits.push(at);
    }
    this.notes.forEach((n, i) => { n.text = lv.notes[i] || ''; });
  }
  cell(x, y) { const cx = Math.floor(x / T), cy = Math.floor(y / T); return cx < 0 || cy < 0 || cx >= this.w || cy >= this.h ? 1 : this.cells[cy * this.w + cx]; }
  solid(x, y) { const c = this.cell(x, y); return c === 1 || c === 4 || c === 6; }
  open(i) { this.cells[i] = 0; }
  // move a round body by (dx, dy), sliding along walls
  move(o, dx, dy, r = 7) {
    const free = (x, y) => !this.solid(x - r, y - r) && !this.solid(x + r, y - r) && !this.solid(x - r, y + r) && !this.solid(x + r, y + r);
    if (free(o.x + dx, o.y)) o.x += dx;
    if (free(o.x, o.y + dy)) o.y += dy;
  }
  // breadth-first path on the grid: the next tile centre towards (tx, ty)
  step(fx, fy, tx, ty) {
    const W = this.w, s = Math.floor(fy / T) * W + Math.floor(fx / T), g = Math.floor(ty / T) * W + Math.floor(tx / T);
    if (s === g) return { x: tx, y: ty };
    const prev = new Int32Array(this.cells.length).fill(-1); prev[s] = s;
    const q = [s];
    for (let qi = 0; qi < q.length; qi++) {
      const i = q[qi]; if (i === g) break;
      for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < this.cells.length && prev[j] < 0 && this.cells[j] !== 1 && this.cells[j] !== 4 && this.cells[j] !== 6) { prev[j] = i; q.push(j); }
    }
    if (prev[g] < 0) return null;
    let i = g; while (prev[i] !== s) i = prev[i];
    return { x: (i % W + 0.5) * T, y: (Math.floor(i / W) + 0.5) * T };
  }
}
