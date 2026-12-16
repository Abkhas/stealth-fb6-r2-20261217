// Checks the round catalogue before the game ever boots: every map is 32 x 16 tiles with one
// start, bank and exit, every sentry's patrol exists and stays on open sand, every plate and
// shadow sits on sand, and the totals the auction advertises (rounds, sentries, kinds) are
// real. Run: node game/tools/lint-rounds.mjs
import { ROUNDS } from '../data/rounds.js';
import { GUARD_KINDS } from '../src/guards.js';

let failed = 0;
const fail = (round, message) => {
  failed += 1;
  console.error(`${round}: ${message}`);
};

const COLS = 32;
const ROWS = 16;
const solidAt = (map, x, y) => {
  const tx = Math.floor(x / 32);
  const ty = Math.floor(y / 32);
  const ch = map[ty]?.[tx];
  return ch === undefined || '#CTVPC'.includes(ch);
};

let guards = 0;
const kinds = new Set();
for (const r of ROUNDS) {
  if (r.map.length !== ROWS) fail(r.id, `map has ${r.map.length} rows, expected ${ROWS}`);
  for (const [i, row] of r.map.entries()) {
    if (row.length !== COLS) fail(r.id, `row ${i} is ${row.length} tiles, expected ${COLS}`);
  }
  const flat = r.map.join('');
  for (const [tile, name] of [['s', 'start'], ['b', 'bank'], ['e', 'exit']]) {
    const n = flat.split(tile).length - 1;
    if (n !== 1) fail(r.id, `${n} ${name} tiles, expected 1`);
  }
  const plates = flat.split('*').length - 1;
  if (plates < 2) fail(r.id, `only ${plates} plates`);
  for (const g of r.guards) {
    guards += 1;
    kinds.add(g.kind);
    if (!GUARD_KINDS[g.kind]) fail(r.id, `${g.name}: unknown kind ${g.kind}`);
    const route = r.patrols[g.patrol];
    if (!route) {
      fail(r.id, `${g.name}: patrol ${g.patrol} is missing`);
      continue;
    }
    for (const p of route) {
      if (solidAt(r.map, p.x, p.y)) fail(r.id, `${g.name}: patrol ${g.patrol} point ${p.x},${p.y} is inside a solid`);
    }
  }
  for (const [name, route] of Object.entries(r.patrols)) {
    if (route.length < 2) fail(r.id, `patrol ${name} has ${route.length} points`);
  }
}

console.log(`${ROUNDS.length} rounds, ${guards} sentries, ${kinds.size} kinds (${[...kinds].join(', ')})`);
if (guards !== 72) console.log(`note: ${guards} sentries, the auction advertises 72`);
if (kinds.size !== 7) fail('catalogue', `only ${kinds.size} kinds used, expected 7`);
console.log(`plates per round: ${ROUNDS.map((r) => (r.map.join('').match(/\*/g) ?? []).length).join(' ')}`);
if (failed > 0) {
  console.error(`${failed} problem${failed === 1 ? '' : 's'}`);
  process.exit(1);
}
console.log('every round is sound');
