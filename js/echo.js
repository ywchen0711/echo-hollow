// Sound made visible: every noise sends out rays that fly, bounce off walls and fade. A ray draws a short bright
// streak behind its head; where heads pass they leave a little light on the reveal map, through which the painted
// floor shows for a moment.
import { T } from './world.js?v=5';

const COL = { white: [232, 226, 214], blue: [90, 160, 230], red: [210, 40, 36], gold: [230, 186, 92] };
const MAX = 4000;

export class Echoes {
  constructor() {
    this.r = [];   // { x, y, vx, vy, e, col, hist: [x, y, ...] }
    this.marks = [];   // where sound struck a wall: a short bright stroke along the wall, fading
  }
  // a noise at (x, y): n rays, energy e (how far it carries), col the colour name
  burst(x, y, n, e, col = 'white', speed = 230) {
    const off = Math.random() * Math.PI * 2;
    for (let i = 0; i < n && this.r.length < MAX; i++) {
      const a = off + (i / n) * Math.PI * 2;
      this.r.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, e, e0: e, col, px: x, py: y, hist: [x, y, x, y, x, y] });
    }
  }
  update(dt, world, reveal) {
    const out = [];
    for (const r of this.r) {
      r.e -= dt * 0.55;
      if (r.e <= 0) continue;
      // move in small steps; a step into a wall flips the crossed axis (walls are grid-aligned)
      const steps = Math.ceil((Math.abs(r.vx) + Math.abs(r.vy)) * dt / 5);
      const sx = r.vx * dt / steps, sy = r.vy * dt / steps;
      for (let k = 0; k < steps; k++) {
        const nx = r.x + sx, ny = r.y + sy;
        if (world.solid(nx, ny)) {
          const hx = world.solid(nx, r.y), hy = world.solid(r.x, ny);
          if (hx || !hy) r.vx = -r.vx;
          if (hy || !hx) r.vy = -r.vy;
          r.e *= 0.8;
          // the wall shows where the sound strikes it: a stroke along the wall face
          if (this.marks.length < 3000 && Math.random() < 0.35) this.marks.push({ x: hx ? Math.round(nx / T) * T : r.x, y: hy ? Math.round(ny / T) * T : r.y, v: hx, a: Math.min(1, r.e * 1.3), col: r.col });
          r.hist.push(r.x, r.y);
          break;
        }
        r.x = nx; r.y = ny;
        const c = world.cell(r.x, r.y);
        if (c === 3 && r.col !== 'red') r.col = 'gold';
      }
      r.hist.push(r.x, r.y); if (r.hist.length > 6) r.hist.splice(0, 2);
      if (reveal) reveal(r.x, r.y, Math.min(1, r.e));
      out.push(r);
    }
    this.r = out;
    for (const m of this.marks) m.a -= dt * 0.6;
    this.marks = this.marks.filter((m) => m.a > 0);
  }
  draw(g, cam) {
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    // the walls the sound has touched
    g.lineWidth = 1.6 * cam.z;
    for (const m of this.marks) {
      const [cr, cg, cb] = COL[m.col], x = (m.x - cam.x) * cam.z, y = (m.y - cam.y) * cam.z, l = 7 * cam.z;
      g.strokeStyle = `rgba(${cr},${cg},${cb},${m.a * 0.9})`; g.beginPath();
      if (m.v) { g.moveTo(x, y - l); g.lineTo(x, y + l); } else { g.moveTo(x - l, y); g.lineTo(x + l, y); }
      g.stroke();
    }
    // the sound itself: thin dashes flying
    for (const r of this.r) {
      const [cr, cg, cb] = COL[r.col], a = Math.min(1, r.e) * 0.55, h = r.hist;
      g.strokeStyle = `rgba(${cr},${cg},${cb},${a})`; g.lineWidth = 0.7 * cam.z;
      g.beginPath(); g.moveTo((h[0] - cam.x) * cam.z, (h[1] - cam.y) * cam.z);
      for (let i = 2; i < h.length; i += 2) g.lineTo((h[i] - cam.x) * cam.z, (h[i + 1] - cam.y) * cam.z);
      g.stroke();
    }
    g.restore();
  }
}
export { COL };
