// The input of the analyses is checked before anything runs: walls, seeds, variability, tensile strengths and the options
// of the command line; and a job that fails is reported to its caller. Run: npm test
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const { spawnSync } = require('child_process');
require('../src/sim/detmath').install();
const D = require('../src/analyses/defaults');
const EX = require('../src/analyses/examples');
const S = require('../src/analyses/study');
const IS = require('../src/analyses/integrity/study');
const FALL = require('../src/analyses/integrity/fall_checks');
const { checkInput } = require('../src/analyses/walls');
const { parseSeeds } = require('../src/analyses/stats');
const { parseCSV } = require('../src/analyses/csv');
const { runJobs, runOne } = require('../src/runner/pool');

const input = (over = {}, variability = {}) => Object.assign(S.wallParams(S.wall({ id: 'w', H: 3, t: 0.3 }), 1), over,
  { variability: Object.assign({ seed: 1 }, D.VARIABILITY, variability) });

test('the input of a run is refused outside the limits of the simulator', () => {
  assert.doesNotThrow(() => checkInput(input()));
  for (const x of EX.all()) for (const seed of D.SEEDS) assert.doesNotThrow(() => checkInput(EX.params(x, seed)));
  for (const [over, v, re] of [[{ e: 1.5 }, {}, /restitution/], [{ t: 4 }, {}, /t must be in/], [{ H: 80 }, {}, /height H/], [{ rho: 0 }, {}, /density/],
    [{}, { seed: 0 }, /seed/], [{}, { seed: NaN }, /seed/], [{}, { seed: 1.5 }, /seed/], [{}, { sdMuRel: NaN }, /standard deviations/],
    [{}, { sdThetaDeg: -1 }, /standard deviations/], [{}, { sdMuRel: 0.8 }, /at most 50 %/], [{ mu: 0 }, {}, /friction between blocks is too low/],
    [{ mu: 0.1 }, { sdThetaDeg: 5 }, /friction between blocks is too low/]]) assert.throws(() => checkInput(input(over, v)), re);
  // diatone courses closer than their own height would overlap
  assert.throws(() => S.wall({ id: 'w', H: 5, t: 0.6, diatoneStep: 0.1 }), /diatone/);
  assert.doesNotThrow(() => S.wall({ id: 'w', H: 5, t: 0.6, diatoneStep: 0.2 }));
  assert.throws(() => S.plan({ walls: [{ id: 'a', H: 5, t: 0.3, mu: 0.001 }] }), /wall a: the friction/);
  assert.throws(() => S.plan({ walls: [{ id: 'a', H: 5, t: 0.3 }], seeds: [0, 1] }), /seeds must be integers from 1/);
  assert.throws(() => IS.plan({ grid: { heights: [10], thicknesses: [4] } }), /wall H10_t4.00: the thickness/);
});

test('the friction refused is the one with which the toe slides from the start', () => {
  const { solveRigidPhase } = require('../src/sim/core/rigid_phase'), { wallGeometry } = require('../src/sim/core/geometry');
  const nominal = (mu) => Object.assign(input({ H: 5, t: 0.6, mu }), { variability: Object.assign({ seed: 1 }, D.NOMINAL) });
  const limit = +(() => { try { checkInput(nominal(0)); } catch (e) { return e.message.match(/above ([\d.]+)/)[1]; } })();
  const P = checkInput(nominal(limit + 0.002)), r = solveRigidPhase(P, wallGeometry(P));
  assert.strictEqual(r.log[1].reason, 'slip');
  assert.ok(r.toe.maxTNratio <= P.mu * (1 + 1e-6), `|T|/N ${r.toe.maxTNratio} with mu ${P.mu}`);
});

test('seed lists', () => {
  assert.deepStrictEqual(parseSeeds('1-3, 7,5'), [1, 2, 3, 5, 7]);
  for (const s of ['0', '0-5', '5-1', 'a', '1.5', '-3']) assert.throws(() => parseSeeds(s), /bad seed list/, s);
});

test('names keep the decimals that tell two walls or two strengths apart', () => {
  assert.deepStrictEqual(S.plan({ grid: { heights: [3], thicknesses: [0.3, 0.301, 0.304] }, seeds: [1] }).configs.map(c => c.id), ['H3_t0.30', 'H3_t0.301', 'H3_t0.304']);
  assert.deepStrictEqual([0.004, 0.04, 0.041, 0.1, 0.125, 1].map(FALL.ftKey), ['0.004MPa', '0.04MPa', '0.041MPa', '0.10MPa', '0.125MPa', '1.00MPa']);
  for (const x of [0.004, 0.04, 0.1, 0.125]) assert.strictEqual(FALL.ftPa(parseFloat(FALL.ftKey(x))), FALL.ftPa(x));
  for (const fts of [[0.04, NaN], [-0.1]]) assert.throws(() => IS.plan({ fts }), /tensile strengths/);
});

test('a name with a comma or a quote is one cell of the exported CSV files', () => {
  const id = 'Via "Roma", 3', w = S.wallsFromRows(parseCSV(`id,mechanism,H_m,t_m\n"Via ""Roma"", 3",T,3,0.3\n`));
  assert.strictEqual(w[0].id, id);
  const p = S.plan({ walls: w, seeds: [1] }), row = parseCSV(S.toCSV(S.summarize(p, p.jobs.map(() => null))))[0];
  assert.deepStrictEqual([row.id, row.mechanism, row.H, row.nSeeds, row.p95], [id, 'total', '3', '0', '']);
  const s = IS.exampleSummary(); s.rows[0] = Object.assign({}, s.rows[0], { id });
  assert.deepStrictEqual([parseCSV(IS.toCSV(s))[0].id, parseCSV(IS.toCSV(s))[0].H_m], [id, '10']);
});

test('a study with seeds beyond the paper\'s is compared with it on the common seeds', () => {
  const x = EX.get('total-small-blocks'), p = S.plan({ examples: [x.id], seeds: [19, 20, 21, 22] });
  const results = p.jobs.map(j => {
    if (j.kind === 'breakup') return { tag: j.tag, p95mBreak: 1 };
    const q = EX.run(x.id, j.tag.seed), v = q ? q.p95m : 100;
    return { tag: j.tag, stop: 'rest', runtime_s: 1, nBlocks: q ? q.nBlocks : 1, Lmax: q ? q.Lmax : 100, p: { p50: { mass: v }, p80: { mass: v }, p90: { mass: v }, p95: { mass: v }, p99: { mass: v } } };
  });
  const r = S.summarize(p, results).rows[0];
  assert.strictEqual(r.paper.nSeeds, 2);
  assert.strictEqual(r.paper.own.p95, r.paper.p95);
  assert.notStrictEqual(r.p95, r.paper.p95);
});

test('a job that fails rejects the promise of its caller', async () => {
  await assert.rejects(runOne({ kind: 'nope', tag: { a: 1 }, params: {} }), /^Error: unknown job kind nope/);
  const ev = runJobs([{ kind: 'nope', tag: {}, params: {} }], { workers: 0 }), seen = [];       // at least one worker
  ev.on('error', (e) => seen.push(e.message));
  assert.deepStrictEqual(await ev.done, [null]);
  assert.match(seen[0], /unknown job kind/);
});

test('the command line refuses what it does not understand', () => {
  const cli = (...a) => spawnSync(process.execPath, [path.join(__dirname, '..', 'src', 'cli', 'cli.js'), ...a], { encoding: 'utf8' });
  for (const [a, re] of [[['run', '--H', '3', '--Mu', '0.2'], /no option --Mu/], [['run', '--seed', 'abc'], /not a number/], [['run', '--seed', '0'], /integer from 1/],
    [['run', '--out'], /--out needs a value/], [['study', '--H', '3', '--t', '0.3', '--workers', '0'], /--workers/], [['study', '--examples', '--mu', '0.6'], /only for a grid/],
    [['rigid', '--H', '10'], /both --H and --t/], [['rigid', '--H', '10', '--t', '4'], /^invalid parameters: t must be/]]) {
    const r = cli(...a);
    assert.strictEqual(r.status, 1, a.join(' ')); assert.match(r.stderr, re); assert.strictEqual(r.stdout, '');
  }
  // the options given with an example change its wall; --name=value is accepted
  const r = cli('run', '--example', 'total-large-blocks', '--H=1.5', '--t=0.4');
  assert.strictEqual(r.status, 0); assert.ok(!/paper's run/.test(r.stdout)); assert.ok(parseFloat(r.stdout.match(/P95 by mass ([\d.]+)/)[1]) < 2);
});
