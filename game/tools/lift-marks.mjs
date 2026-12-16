// Moves the bank and exit marks up two rows in every round map, so they no longer hug the
// bottom wall. Consecutive map lines form one map; a mark swaps with the floor cell two rows up.
import { readFileSync, writeFileSync } from 'node:fs';

const FLOOR = new Set(['.', 'w']);
const file = new URL('../data/rounds.js', import.meta.url);
const lines = readFileSync(file, 'utf8').split('\n');

// Collect each map as a list of line indexes (consecutive lines that look like map rows).
const blocks = [];
let block = [];
lines.forEach((line, i) => {
  if (/^      '#/.test(line)) {
    block.push(i);
  } else if (block.length) {
    blocks.push(block);
    block = [];
  }
});
if (block.length) blocks.push(block);

const rowOf = (i) => lines[i].slice(7, -2);
let moved = 0;
for (const block of blocks) {
  // Rows are 32 characters; skip blocks that are not maps.
  if (rowOf(block[0]).length !== 32) continue;
  const rows = block.map(rowOf).map((r) => r.split(''));
  for (let y = 2; y < rows.length; y += 1) {
    for (let x = 0; x < 32; x += 1) {
      const ch = rows[y][x];
      if (ch !== 'b' && ch !== 'e') continue;
      // The mark goes up as far as floor allows (at most two rows).
      let ty = y;
      while (ty - 1 >= 1 && FLOOR.has(rows[ty - 1][x]) && y - ty < 2) ty -= 1;
      if (ty === y) continue;
      rows[ty][x] = ch;
      rows[y][x] = '.';
      moved += 1;
    }
  }
  block.forEach((i, k) => {
    lines[i] = `      '${rows[k].join('')}',`;
  });
}
writeFileSync(file, lines.join('\n'));
console.log(moved ? `moved ${moved} marks up` : 'no marks moved');
