// node tools/harden.mjs - adds the newer kinds of things to the hand-made levels (seeded, far from the start) and
// rewrites js/levels.js. Run once; the result is checked by tools/check.mjs.
import fs from 'fs';
import { LEVELS } from '../js/levels.js';
const ADD = [[], ['W'], ['W'], ['T'], ['M', 'T'], ['L', 'W'], ['C', 'T', 'W'], ['T', 'L', 'C', 'W']];
let src = fs.readFileSync(new URL('../js/levels.js', import.meta.url), 'utf8');
let seed = 77; const R = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
LEVELS.forEach((lv, li) => {
  if (!ADD[li].length) return;
  const m = lv.map.map((r) => [...r]), H = m.length, W = m[0].length;
  let s; m.forEach((r, y) => { const x = r.indexOf('S'); if (x >= 0) s = [x, y]; });
  const d = Array.from({ length: H }, () => Array(W).fill(-1)), q = [s]; d[s[1]][s[0]] = 0;
  while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (m[ny] && m[ny][nx] && m[ny][nx] !== '#' && d[ny][nx] < 0) { d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); } } }
  const free = []; m.forEach((r, y) => r.forEach((c, x) => { if (c === '.' && d[y][x] > 10) free.push([x, y]); }));
  for (const k of ADD[li]) { const [x, y] = free.splice(Math.floor(R() * free.length), 1)[0]; m[y][x] = k; }
  for (let y = 0; y < H; y++) src = src.replace(`'${lv.map[y]}'`, `'${m[y].join('')}'`);
});
fs.writeFileSync(new URL('../js/levels.js', import.meta.url), src);
console.log('done');
