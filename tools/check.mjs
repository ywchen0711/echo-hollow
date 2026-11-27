// node tools/check.mjs - every level: rows the same length, the exit reachable from the start (doors open once a key
// is reachable), every note, key and thing on a reachable tile.
import { LEVELS } from '../js/levels.js';
let bad = 0;
LEVELS.forEach((lv, li) => {
  const m = lv.map, w = m[0].length;
  m.forEach((r, y) => { if (r.length !== w) { console.log(`L${li + 1} row ${y} is ${r.length} wide, not ${w}`); bad++; } });
  const at = (x, y) => (m[y] && m[y][x]) || '#';
  let s; m.forEach((r, y) => { const x = r.indexOf('S'); if (x >= 0) s = [x, y]; });
  const reach = (doors) => { const seen = new Set([s + '']), q = [s];
    while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, c = at(nx, ny), k = nx + ',' + ny;
      if (seen.has(k) || c === '#' || c === ' ' || (c === 'D' && !doors)) continue; seen.add(k); q.push([nx, ny]); } } return seen; };
  let r = reach(false); const keys = []; m.forEach((row, y) => [...row].forEach((c, x) => { if (c === 'k') keys.push(x + ',' + y); }));
  if (keys.some((k) => r.has(k))) r = reach(true);
  const need = []; m.forEach((row, y) => [...row].forEach((c, x) => { if ('EnkMW'.includes(c)) need.push([c, x, y]); }));
  for (const [c, x, y] of need) if (!r.has(x + ',' + y)) { console.log(`L${li + 1}: ${c} at ${x},${y} not reachable`); bad++; }
  const notes = need.filter((n) => n[0] === 'n').length; if (notes !== lv.notes.length) console.log(`L${li + 1}: ${notes} note tiles, ${lv.notes.length} notes`);
});
console.log(bad ? `${bad} problems` : 'all levels fine');
