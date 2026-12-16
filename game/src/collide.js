// What blocks a sight line and a body: the round's solids. Walls, crates, tents, caravans and
// palms all stop a guard's eyes and your feet; the exit gate and the bank vault are open until
// the round needs them shut.

import { circleRect, segmentHitsRect } from './math.js';

export function createColliders(map) {
  return map.solids.map((s) => ({ ...s }));
}

/** Slides a circle of radius r from (x,y) by (dx,dy) around every solid; returns the new spot. */
export function moveCircle(colliders, x, y, dx, dy, r) {
  let nx = x + dx;
  for (const c of colliders) {
    if (!circleRect(nx, y, r, c.x, c.y, c.w, c.h)) continue;
    // Push out along the axis that was entered.
    if (dx > 0) nx = c.x - r;
    else if (dx < 0) nx = c.x + c.w + r;
  }
  let ny = y + dy;
  for (const c of colliders) {
    if (!circleRect(nx, ny, r, c.x, c.y, c.w, c.h)) continue;
    if (dy > 0) ny = c.y - r;
    else if (dy < 0) ny = c.y + c.h + r;
  }
  return { x: nx, y: ny };
}

/** Whether the segment from a to b crosses a solid (used by sight lines and thrown chimes). */
export function blocked(colliders, ax, ay, bx, by) {
  for (const c of colliders) {
    if (segmentHitsRect(ax, ay, bx, by, c.x, c.y, c.w, c.h)) return true;
  }
  return false;
}

/** Whether a circle at (x,y) sits inside any solid. */
export function insideSolid(colliders, x, y, r) {
  return colliders.some((c) => circleRect(x, y, r, c.x, c.y, c.w, c.h));
}
