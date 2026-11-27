import { LEVELS } from '../js/levels.js';
const li = +process.argv[2], m = LEVELS[li].map;
let s; m.forEach((r, y) => { const x = r.indexOf('S'); if (x >= 0) s = [x, y]; });
const seen = new Set([s + '']), q = [s];
while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, c = (m[ny] || '')[nx] || '#', k = nx + ',' + ny; if (seen.has(k) || c === '#') continue; seen.add(k); q.push([nx, ny]); } }
m.forEach((r, y) => console.log(String(y).padStart(2) + ' ' + [...r].map((c, x) => (c !== '#' && !seen.has(x + ',' + y) ? (c === '.' ? '?' : c.toLowerCase() === c ? c : c) : c)).join('')));
