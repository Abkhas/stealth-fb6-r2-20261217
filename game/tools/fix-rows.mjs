// One-off: pads the short map rows of game/data/rounds.js back to 32 tiles by adding sand
// just before the closing wall, so the markers keep their place. Idempotent.
import { readFileSync, writeFileSync } from 'node:fs';

const path = new URL('../data/rounds.js', import.meta.url);
const lines = readFileSync(path, 'utf8').split('\n');
const COLS = 32;
let padded = 0;
const out = lines.map((line) => {
  const m = line.match(/^(      )'(#.*)',$/);
  if (!m) return line;
  let row = m[2];
  if (row.length === COLS) return line;
  if (row.length > COLS) {
    console.error(`row too long (${row.length}): ${row}`);
    return line;
  }
  row = row.slice(0, -1) + '.'.repeat(COLS - row.length) + row.slice(-1);
  padded += 1;
  return `${m[1]}'${row}',`;
});
writeFileSync(path, out.join('\n'));
console.log(padded === 0 ? 'every row already 32 wide' : `${padded} rows padded to ${COLS}`);
