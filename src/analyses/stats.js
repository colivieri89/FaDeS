// Statistics with the conventions of the paper's analysis scripts (Python statistics.median: the mean of the two
// middle values for an even count).
'use strict';
function median(a) {
  const v = a.filter(Number.isFinite).slice().sort((x, y) => x - y);
  if (!v.length) return NaN;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
const min = (a) => Math.min(...a), max = (a) => Math.max(...a);
function range(a) { const v = a.filter(Number.isFinite); return v.length ? [min(v), max(v)] : [NaN, NaN]; }
// a number with two decimals, or with as many as it needs: 0.3 -> "0.30", 0.125 -> "0.125" (names of walls and strengths)
const fixed2 = (x) => Number(x).toFixed(9).replace(/0{1,7}$/, '');
// a seed is an integer from 1 (the generator gives 0 the draws of 1) to 2^32 - 1
const isSeed = (s) => Number.isInteger(s) && s >= 1 && s <= 4294967295;
// the seed range string "1-20" or "1,3,5-7" -> [1, 2, ...]
function parseSeeds(s) {
  const out = new Set();
  for (const part of String(s).split(',').map(x => x.trim()).filter(Boolean)) {
    const m = part.match(/^(\d+)\s*-\s*(\d+)$/);
    const a = m ? +m[1] : /^\d+$/.test(part) ? +part : NaN, b = m ? +m[2] : a;
    if (!(isSeed(a) && isSeed(b) && a <= b)) throw new Error(`bad seed list: ${s} (integers from 1, or ranges such as 1-20)`);
    if (b - a >= 100000) throw new Error('at most 100000 seeds in a range');
    for (let i = a; i <= b; i++) out.add(i);
  }
  return [...out].sort((a, b) => a - b);
}
module.exports = { median, range, parseSeeds, isSeed, fixed2 };
