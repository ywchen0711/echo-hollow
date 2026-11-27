// node tools/check.mjs [runs] - builds every floor of many runs and reports failures, sizes and timings
import { generate, friendOrder } from '../js/gen.js';
const runs = +(process.argv[2] || 30), TOTAL = 10; let bad = 0, slow = 0;
for (let r = 0; r < runs; r++) {
  const seed = 1000 + r * 7777, order = friendOrder(seed);
  for (let n = 0; n < TOTAL; n++) {
    const t = Date.now();
    try { const lv = generate(n, TOTAL, seed, order); const ms = Date.now() - t; if (ms > 300) slow++;
      if (r === 0) { const c = {}; lv.map.join('').split('').forEach((ch) => { if (/[A-Zrvbqxwkc]/.test(ch)) c[ch] = (c[ch] || 0) + 1; });
        console.log(`floor ${n + 1}: ${lv.map[0].length}x${lv.map.length} keys ${lv.keysN} cage ${lv.cage ? lv.cage.cost : '-'} exit ${lv.exitCost} ${ms}ms`, JSON.stringify(c)); }
    } catch (e) { bad++; console.log('run', r, 'floor', n + 1, e.message); }
  }
}
console.log(bad ? `${bad} floors failed` : `all ${runs * TOTAL} floors fine`, slow ? `(${slow} slow)` : '');
