// The sentries of the observatory. Each kind has its own eyes, ears, stride and temper; each
// guard walks a named patrol (a loop of waypoints, or one back and forth), sees along a cone
// that walls cut short, grows suspicious of what it sees, hears what is loud enough, and
// remembers the last place it noticed something.

import { rad, angleDelta, turnToward, clamp, dist } from './math.js';
import { TIME, SUSPICION, VISION } from './config.js';

/**
 * Seven kinds. `range` and `arc` shape the cone (arc is the half-angle in degrees), `speed`
 * is its walk, `hear` how far it listens, `temper` how fast suspicion rises, `alert` how far
 * its sight reaches once it is sure, `memory` how long it keeps looking at a remembered spot.
 */
export const GUARD_KINDS = {
  watcher: { label: 'Dish Watcher', range: 268, arc: 30, speed: 34, hear: 150, temper: 0.9, alert: 1.15, memory: 4.5, color: '#3d6f8c', marks: 'dish' },
  rover: { label: 'Courtyard Rover', range: 210, arc: 34, speed: 72, hear: 170, temper: 1.0, alert: 1.1, memory: 3.5, color: '#7a4a2c', marks: 'badge' },
  drafter: { label: 'Star Drafter', range: 180, arc: 45, speed: 58, hear: 130, temper: 1.15, alert: 1.05, memory: 3.0, color: '#5b5f2e', marks: 'scroll' },
  lantern: { label: 'Lantern Bearer', range: 318, arc: 26, speed: 48, hear: 120, temper: 1.3, alert: 1.25, memory: 5.0, color: '#b06a1e', marks: 'lantern' },
  dowser: { label: 'Sand Dowser', range: 150, arc: 38, speed: 46, hear: 240, temper: 0.95, alert: 1.0, memory: 4.0, color: '#5f7d3a', marks: 'staff' },
  captain: { label: 'Caravan Captain', range: 232, arc: 33, speed: 62, hear: 190, temper: 1.25, alert: 1.2, memory: 5.5, color: '#8e3c2e', marks: 'plume' },
  archivist: { label: 'Plate Archivist', range: 200, arc: 30, speed: 40, hear: 140, temper: 1.05, alert: 1.1, memory: 6.0, color: '#6b4a2e', marks: 'key' },
};

export const GUARD_KIND_LIST = Object.keys(GUARD_KINDS);

/**
 * Makes one guard from its level record { name, kind, patrol } and the round's patrol table.
 * Patrol routes are lists of {x,y} world points; a route with `loop: true` circles, else the
 * guard walks to the end and back.
 */
export function createGuard(record, patrols, index) {
  const kind = GUARD_KINDS[record.kind];
  if (!kind) throw new Error(`guard ${record.name}: unknown kind ${record.kind}`);
  const route = patrols[record.patrol];
  if (!route || route.length < 2) throw new Error(`guard ${record.name}: patrol ${record.patrol} is missing`);
  const start = route[0];
  const facing = Math.atan2(route[1].y - start.y, route[1].x - start.x);
  return {
    id: index,
    name: record.name,
    kindId: record.kind,
    kind,
    route,
    loop: Boolean(record.loop),
    waypoint: 1,
    direction: 1,
    stopTimer: 0,
    x: start.x,
    y: start.y,
    facing,
    baseFacing: facing,
    suspicion: 0,
    state: 'patrol',
    memory: null,
    memoryTimer: 0,
    bonkTimer: 0,
    scanTimer: 0,
    scanSide: 1,
    lookTimer: 0,
    seen: false,
    heard: null,
    lastKnown: null,
    // How many times this guard has caught you on this very round: it learns your habits.
    caughtYou: 0,
  };
}

/** The guard's current cone reach and half-arc, in world units and radians. */
export function guardSight(guard) {
  const sure = guard.state === 'alarmed' || guard.state === 'searching';
  return {
    range: guard.kind.range * (sure ? guard.kind.alert : 1),
    half: rad(guard.kind.arc),
  };
}

/**
 * Advances one guard. `ctx` is the round's shared space:
 *  - player: { x, y, radius, hidden, masking, shroud }
 *  - colliders: what stops sight
 *  - noises: [{x,y,loud,kind}] made this step
 *  - shadowRects: dark patches the player can vanish into
 * Returns the events it caused: { kind: 'alarm' | 'spot' | 'hear' | 'calm', ... }.
 */
export function stepGuard(guard, dt, ctx) {
  const events = [];
  if (guard.bonkTimer > 0) {
    guard.bonkTimer -= dt;
    guard.suspicion = 0;
    guard.seen = false;
    return events;
  }

  hear(guard, ctx.noises, events);
  see(guard, dt, ctx, events);
  behave(guard, dt, ctx);
  return events;
}

/** Whether a point is in the guard's cone, not behind a wall, and within reach. */
export function canSee(guard, ctx, x, y, range, half) {
  const d = dist(guard.x, guard.y, x, y);
  if (d > range) return false;
  const bearing = Math.atan2(y - guard.y, x - guard.x);
  if (Math.abs(angleDelta(guard.facing, bearing)) > half) return false;
  return !ctx.sightBlocked(guard.x, guard.y, x, y);
}

function see(guard, dt, ctx, events) {
  const p = ctx.player;
  const sight = guardSight(guard);
  // A hidden player is invisible; a shroud makes them nearly so; a mask only dulls hearing.
  const visible = !p.hidden && !p.shroud && canSee(guard, ctx, p.x, p.y, sight.range, sight.half);
  guard.seen = visible;
  const temper = guard.kind.temper;
  if (visible) {
    const d = dist(guard.x, guard.y, p.x, p.y);
    const near = clamp(1.25 - d / sight.range, 0.25, 1.25);
    guard.suspicion = clamp(guard.suspicion + VISION.suspicionRise * temper * near * dt, 0, 1);
    guard.lastKnown = { x: p.x, y: p.y };
    guard.memoryTimer = guard.kind.memory;
    if (guard.suspicion >= SUSPICION.spotted && guard.state !== 'alarmed') {
      guard.state = 'alarmed';
      events.push({ kind: 'alarm', guard });
    }
  } else {
    guard.suspicion = clamp(guard.suspicion - VISION.suspicionFall * dt, 0, 1);
  }
  if (guard.suspicion >= SUSPICION.wary && guard.state === 'patrol') {
    guard.state = 'suspicious';
    events.push({ kind: 'spot', guard });
  }
}

function hear(guard, noises, events) {
  if (!noises || noises.length === 0) return;
  let loudest = null;
  for (const n of noises) {
    const d = dist(guard.x, guard.y, n.x, n.y);
    const reach = Math.min(n.loud, guard.kind.hear);
    if (d < reach && (!loudest || d < loudest.d)) loudest = { ...n, d };
  }
  if (loudest) {
    guard.heard = { x: loudest.x, y: loudest.y, timer: 2.5 };
    guard.memory = { x: loudest.x, y: loudest.y };
    guard.memoryTimer = Math.max(guard.memoryTimer, 2.2);
    if (guard.state === 'patrol') guard.state = 'suspicious';
    events.push({ kind: 'hear', guard, noise: loudest });
  }
}

function behave(guard, dt, ctx) {
  if (guard.state === 'alarmed') {
    // The alarm guard points at you and pushes toward the last place it saw you.
    if (guard.lastKnown) {
      const target = Math.atan2(guard.lastKnown.y - guard.y, guard.lastKnown.x - guard.x);
      guard.facing = turnToward(guard.facing, target, 3.2 * dt);
    }
    guard.memoryTimer -= dt;
    if (guard.memoryTimer <= 0) {
      guard.state = 'searching';
      guard.memoryTimer = guard.kind.memory;
    }
    return;
  }
  if (guard.state === 'searching' || guard.state === 'suspicious') {
    guard.memoryTimer -= dt;
    if (guard.memory) {
      const target = Math.atan2(guard.memory.y - guard.y, guard.memory.x - guard.x);
      guard.facing = turnToward(guard.facing, target, 2.2 * dt);
    } else {
      // Sweep the cone side to side, as a sentry scanning the dunes does.
      guard.scanTimer += dt;
      guard.facing = guard.baseFacing + Math.sin(guard.scanTimer * 1.7) * rad(38);
    }
    if (guard.memoryTimer <= 0 && guard.suspicion < SUSPICION.curious) {
      guard.state = 'patrol';
      guard.memory = null;
    }
    return;
  }
  // Patrol: walk the route, pause a beat at each waypoint, otherwise keep the route's facing.
  if (guard.stopTimer > 0) {
    guard.stopTimer -= dt;
    guard.facing = turnToward(guard.facing, guard.baseFacing, 2 * dt);
    return;
  }
  const target = guard.route[guard.waypoint];
  const d = dist(guard.x, guard.y, target.x, target.y);
  const wanted = Math.atan2(target.y - guard.y, target.x - guard.x);
  guard.facing = turnToward(guard.facing, wanted, 4 * dt);
  if (d < 4) {
    guard.stopTimer = 0.9;
    if (guard.loop) guard.waypoint = (guard.waypoint + 1) % guard.route.length;
    else {
      guard.waypoint += guard.direction;
      if (guard.waypoint >= guard.route.length || guard.waypoint < 0) {
        guard.direction *= -1;
        guard.waypoint = clamp(guard.waypoint + guard.direction * 2, 0, guard.route.length - 1);
      }
    }
    guard.baseFacing = Math.atan2(
      guard.route[guard.waypoint].y - guard.y,
      guard.route[guard.waypoint].x - guard.x,
    );
    return;
  }
  const speed = guard.kind.speed * (guard.state === 'patrol' ? 1 : 1);
  const step = Math.min(d, speed * dt);
  guard.x += Math.cos(wanted) * step;
  guard.y += Math.sin(wanted) * step;
}

/** A chime's ring pulls sentries: their memory turns to it and they stop to look. */
export function lureGuard(guard, x, y) {
  if (guard.bonkTimer > 0 || guard.state === 'alarmed') return;
  guard.memory = { x, y };
  guard.memoryTimer = Math.max(guard.memoryTimer, 2.6);
  if (guard.state === 'patrol') guard.state = 'suspicious';
  guard.suspicion = Math.max(guard.suspicion, SUSPICION.curious);
}

/** Knocks a guard out for TIME.bonkSeconds (the copper rope). */
export function bonkGuard(guard) {
  guard.bonkTimer = TIME.bonkSeconds;
  guard.suspicion = 0;
  guard.state = 'patrol';
  guard.memory = null;
}
