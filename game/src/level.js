// Reads one round's ASCII map into solid things (walls, crates, tents, caravans, palms) and
// marks (spawn, bank, exit, plate spots, sentry posts, shadow patches, chime stands). Every
// tile is TILE world units; a room is a run of letters of the same kind.

import { TILE } from './config.js';

const SOLIDS = {
  '#': 'wall',
  C: 'crate',
  T: 'tent',
  V: 'caravan',
  P: 'palm',
};

const MARKS = {
  s: 'spawn',
  b: 'bank',
  e: 'exit',
  '*': 'plate',
  g: 'guard',
  w: 'shadow',
  n: 'chime',
};

/**
 * Parses `rows` (an array of equal-length strings). Returns the solids as rects, the marks with
 * their tile positions, and the map's size in world units.
 */
export function parseMap(rows) {
  const height = rows.length;
  const width = rows[0].length;
  const solids = [];
  const marks = { spawn: [], bank: [], exit: [], plate: [], guard: [], shadow: [], chime: [] };
  // Runs of the same solid kind, so a wall of 8 tiles is one rect, not eight.
  const runs = new Map();
  for (let ty = 0; ty < height; ty += 1) {
    const row = rows[ty];
    if (row.length !== width) throw new Error(`map row ${ty} is ${row.length} tiles, expected ${width}`);
    for (let tx = 0; tx < width; tx += 1) {
      const ch = row[tx];
      if (SOLIDS[ch]) {
        const key = `${SOLIDS[ch]}:${ty}`;
        const run = runs.get(key);
        if (run && run.end === tx) run.end += 1;
        else runs.set(key, { kind: SOLIDS[ch], tx, end: tx + 1, ty });
      } else if (MARKS[ch]) {
        marks[MARKS[ch]].push({ tx, ty, x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE });
      } else if (ch !== ' ' && ch !== '.') {
        throw new Error(`map row ${ty} has an unknown tile ${JSON.stringify(ch)}`);
      }
    }
  }
  for (const run of runs.values()) {
    solids.push({ kind: run.kind, x: run.tx * TILE, y: run.ty * TILE, w: (run.end - run.tx) * TILE, h: TILE });
  }
  return {
    width: width * TILE,
    height: height * TILE,
    cols: width,
    rows: height,
    solids,
    marks,
  };
}
