// One round of the HEIST OF THE BLINDEYE AUCTION, played in fixed steps: builds the courtyard
// from its level record, moves the thief, feeds the guards what they can see and hear, keeps
// the suspicion roster, the alarm, the loot on the belt and the vault at the bank, and says
// when the round is won or lost.

import { STEP, TILE, PLAYER, TIME, LOOT, NOISE, SUSPICION } from './config.js';
import { parseMap } from './level.js';
import { createColliders, moveCircle, blocked, insideSolid } from './collide.js';
import { createGuard, stepGuard, lureGuard, bonkGuard, GUARD_KINDS } from './guards.js';
import { clamp, dist } from './math.js';

export const EV = {
  plate: 1,
  clink: 2,
  alarm: 4,
  escape: 8,
  caught: 16,
  chime: 32,
  bonk: 64,
  nearMiss: 128,
  shroud: 256,
};

/**
 * Builds a round. `record` is one entry of the level catalogue:
 * { id, title, timeOfDay, intro, map, patrols, guards, tools, parSeconds }.
 * `run` carries what the thief brings: { tools: Set of tool ids }.
 */
export function createRound(record, run = { tools: new Set() }) {
  const map = parseMap(record.map);
  const colliders = createColliders(map);
  const tools = new Set(run.tools);
  const spawn = map.marks.spawn[0];
  const bank = map.marks.bank[0];
  const exit = map.marks.exit[0];
  if (!spawn || !bank || !exit) throw new Error(`${record.id}: the map needs one s, one b and one e`);

  const plates = map.marks.plate.map((m, i) => ({ id: i, x: m.x, y: m.y, taken: false, banked: false }));
  const shadows = map.marks.shadow.map((m) => ({ x: m.x - TILE / 2, y: m.y - TILE / 2, w: TILE, h: TILE }));
  const chimeStands = map.marks.chime.map((m) => ({ x: m.x, y: m.y, used: false }));
  const guards = record.guards.map((g, i) => createGuard(g, record.patrols, i));

  const state = {
    record,
    map,
    colliders,
    bank: { x: bank.x, y: bank.y, r: 26 },
    exit: { x: exit.x, y: exit.y, r: 26 },
    shadows,
    chimeStands,
    plates,
    guards,
    tools,
    ropeUsed: false,
    player: {
      x: spawn.x,
      y: spawn.y,
      radius: PLAYER.radius,
      facing: -Math.PI / 2,
      carry: 0,
      banked: 0,
      hidden: false,
      shroud: 0,
      shroudTimer: 0,
      masking: 0,
      moving: false,
      sprinting: false,
      crouching: false,
      stepTimer: 0,
    },
    thieves: [],
    chimes: [],
    alarm: 0,
    lockdown: 0,
    alarmCount: 0,
    time: 0,
    status: 'playing',
    nearMisses: 0,
    nearCooldown: 0,
    rosterMax: 0,
    heardChime: 0,
    shroudSaves: 0,
    message: '',
    messageTimer: 0,
    events: 0,
  };

  state.sightBlocked = (ax, ay, bx, by) => blocked(colliders, ax, ay, bx, by);
  return state;
}

const SOLID_LABELS = { wall: 'the observatory wall', crate: 'a crate', tent: 'a tent', caravan: 'a caravan', palm: 'a palm' };

/** Where a thrown chime would land from here: the first solid it meets, or the throw's end. */
export function chimeLanding(state, x, y, angle, reach = 220) {
  let last = { x, y };
  for (let d = 8; d <= reach; d += 8) {
    const nx = x + Math.cos(angle) * d;
    const ny = y + Math.sin(angle) * d;
    if (insideSolid(state.colliders, nx, ny, 2)) return { ...last, solid: true };
    last = { x: nx, y: ny };
  }
  return { ...last, solid: false };
}

/**
 * Advances the round one fixed step. `input` is { dx, dy, sprint, crouch, interact, throwChime,
 * useRope } (dx,dy in -1..1). Returns the event bits of this step.
 */
export function stepRound(state, input) {
  let events = stepPlayer(state, input);
  const noises = state.noises ?? [];
  const ctx = {
    player: state.player,
    colliders: state.colliders,
    noises,
    sightBlocked: state.sightBlocked,
  };
  let spotted = false;
  for (const guard of state.guards) {
    const guardEvents = stepGuard(guard, STEP, ctx);
    for (const e of guardEvents) {
      if (e.kind === 'alarm') {
        if (state.status === 'playing' && state.alarm <= 0) events |= EV.alarm;
        ringAlarm(state, guard);
        spotted = true;
      }
    }
  }
  state.noises = [];
  updateChimes(state, STEP);
  updateAlarm(state, STEP);
  updateExit(state);
  updateRoster(state, spotted);
  if (state.messageTimer > 0) state.messageTimer -= STEP;
  if (state.status === 'playing') state.time += STEP;
  state.events = events;
  return events;
}

function stepPlayer(state, input) {
  const p = state.player;
  let events = 0;
  if (state.status !== 'playing') return 0;
  const dx = input.dx;
  const dy = input.dy;
  const len = Math.hypot(dx, dy);
  p.moving = len > 0.01;
  p.crouching = Boolean(input.crouch);
  p.sprinting = Boolean(input.sprint) && p.moving && !p.crouching;
  const weight = clamp(1 - p.carry * LOOT.slowPerStar, 1 - LOOT.slowMax, 1);
  const toolSpeed = state.tools.has('sandals') ? 1.12 : 1;
  const speed = PLAYER.speed * (p.sprinting ? PLAYER.sprint : p.crouching ? 0.55 : 1) * weight * toolSpeed;
  if (len > 0.01) {
    const dirX = dx / len;
    const dirY = dy / len;
    const spot = moveCircle(state.colliders, p.x, p.y, dirX * speed * STEP, dirY * speed * STEP, p.radius);
    p.x = spot.x;
    p.y = spot.y;
    p.facing = Math.atan2(dirY, dirX);
  }

  // Footsteps: noise that guards hear, unless a chime is masking it.
  if (p.moving) {
    p.stepTimer += STEP;
    const stride = p.sprinting ? 0.24 : p.crouching ? 0.62 : 0.4;
    if (p.stepTimer >= stride) {
      p.stepTimer = 0;
      const loud = p.sprinting ? NOISE.run : p.crouching ? NOISE.walk * 0.35 : NOISE.walk;
      makeNoise(state, p.x, p.y, loud * (state.tools.has('silence') ? 0.5 : 1) * (p.masking > 0 ? 0.35 : 1), 'step');
    }
  } else {
    p.stepTimer = 0;
  }

  // Shadow patches and the shroud.
  const onShadow = state.shadows.some((s) => p.x > s.x - 6 && p.x < s.x + s.w + 6 && p.y > s.y - 6 && p.y < s.y + s.h + 6);
  p.hidden = onShadow && p.crouching && !p.moving;
  if (onShadow && p.crouching && !p.moving && state.tools.has('shroud') && p.shroudTimer <= 0) {
    p.shroudTimer = TIME.shroudSeconds;
    p.shroud = TIME.shroudSeconds;
    events |= EV.shroud;
  }
  if (p.shroud > 0) {
    p.shroud -= STEP;
    if (p.moving) p.shroud = Math.min(p.shroud, 0.3);
    if (p.shroud <= 0) p.shroudTimer = 3;
  }
  if (p.masking > 0) p.masking -= STEP;

  // Plates on the floor are picked up by touching them.
  for (const plate of state.plates) {
    if (!plate.taken && dist(p.x, p.y, plate.x, plate.y) < p.radius + 12) {
      plate.taken = true;
      p.carry += LOOT.plateStars;
      makeNoise(state, plate.x, plate.y, p.masking > 0 ? NOISE.plateThroughMask : NOISE.plate, 'plate');
      events |= EV.plate;
      say(state, `Star plate lifted: carry ${p.carry}`);
    }
  }

  // The bank turns carried stars into banked ones, one plate at a time.
  if (input.interact && dist(p.x, p.y, state.bank.x, state.bank.y) < state.bank.r + p.radius) {
    const carried = state.plates.filter((pl) => pl.taken && !pl.banked);
    if (carried.length > 0 && p.carry > 0) {
      const plate = carried[0];
      plate.banked = true;
      p.banked += LOOT.plateStars;
      p.carry -= LOOT.plateStars;
      makeNoise(state, state.bank.x, state.bank.y, NOISE.clink, 'bank');
      events |= EV.clink;
      say(state, `Deposited: bank ${p.banked}`);
    }
  }

  // A chime stand is a free throw: ring it once.
  if (input.interact) {
    for (const stand of state.chimeStands) {
      if (!stand.used && dist(p.x, p.y, stand.x, stand.y) < 26) {
        stand.used = true;
        ringChime(state, stand.x, stand.y);
        events |= EV.chime;
      }
    }
  }

  // Throwing the wind chime (tool) or the copper rope (silent takedown).
  if (input.throwChime && state.tools.has('chime') && state.chimes.length < 2) {
    const landing = chimeLanding(state, p.x, p.y, p.facing);
    state.chimes.push({ x: landing.x, y: landing.y, t: 0, ringIn: 0.45 + Math.hypot(landing.x - p.x, landing.y - p.y) / 600 });
    state.tools.delete('chime');
  }
  if (input.useRope && state.tools.has('rope') && !state.ropeUsed) {
    const target = state.guards.find((g) => g.bonkTimer <= 0 && dist(p.x, p.y, g.x, g.y) < 26
      && Math.abs(angleDeltaSmall(g.facing, Math.atan2(p.y - g.y, p.x - g.x))) > 2.1);
    if (target) {
      bonkGuard(target);
      state.tools.delete('rope');
      state.ropeUsed = true;
      makeNoise(state, target.x, target.y, NOISE.bonk, 'bonk');
      events |= EV.bonk;
      say(state, `${target.name} sleeps`);
    }
  }

  // The exit: reach it unseen, with the alarm quiet, and escape.
  if (dist(p.x, p.y, state.exit.x, state.exit.y) < state.exit.r + p.radius && state.status === 'playing') {
    if (state.lockdown > 0) {
      say(state, `Gate locked down: ${Math.ceil(state.lockdown)}s`);
    } else if (state.rosterMax >= SUSPICION.spotted) {
      say(state, 'A sentry has your face: shake them first');
    } else {
      state.status = 'escaped';
      events |= EV.escape;
    }
  }
  return events;
}

function angleDeltaSmall(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function makeNoise(state, x, y, loud, kind) {
  if (!state.noises) state.noises = [];
  state.noises.push({ x, y, loud, kind });
}

function ringChime(state, x, y) {
  makeNoise(state, x, y, NOISE.chimeRing, 'chime');
  const p = state.player;
  p.masking = TIME.maskingSeconds;
  state.heardChime += 1;
  for (const guard of state.guards) {
    if (dist(guard.x, guard.y, x, y) < TIME.maskingRadius) lureGuard(guard, x, y);
  }
  say(state, 'The chimes sing: your steps are lost in them');
}

function updateChimes(state, dt) {
  for (const chime of state.chimes) {
    chime.t += dt;
    if (!chime.rung && chime.t >= chime.ringIn) {
      chime.rung = true;
      ringChime(state, chime.x, chime.y);
    }
    if (chime.t > chime.ringIn + 4) chime.done = true;
  }
  state.chimes = state.chimes.filter((c) => !c.done);
}

function ringAlarm(state, guard) {
  guard.caughtYou += 1;
  if (state.status !== 'playing') return;
  if (state.alarm <= 0) {
    state.alarmCount += 1;
    state.alarm = TIME.alarmSeconds;
    state.lockdown = TIME.alarmSeconds + TIME.lockdownExtra;
    say(state, `ALARM: ${guard.name} saw you!`);
  } else {
    state.alarm = Math.max(state.alarm, TIME.alarmSeconds * 0.7);
  }
}

function updateAlarm(state, dt) {
  if (state.alarm > 0) {
    state.alarm -= dt;
    if (state.alarm <= 0) {
      state.alarm = 0;
      for (const g of state.guards) {
        g.suspicion = Math.min(g.suspicion, SUSPICION.curious);
        if (g.state === 'alarmed') g.state = 'searching';
        g.memoryTimer = Math.max(g.memoryTimer, 3);
      }
      say(state, 'The alarm winds down: shake their eyes again');
    }
  }
  if (state.lockdown > 0) state.lockdown -= dt;
}

function updateExit(state) {
  // Nothing else: the gate's state is read where it is drawn and where the player reaches it.
}

function updateRoster(state, spotted) {
  let max = 0;
  for (const g of state.guards) max = Math.max(max, g.suspicion);
  state.rosterMax = max;
  if (state.nearCooldown > 0) state.nearCooldown -= STEP;
  // A near miss: a guard got wary but not sure, and the player is out of its eye now.
  if (!spotted && max >= SUSPICION.wary && max < SUSPICION.spotted && state.nearCooldown <= 0) {
    state.nearMisses += 1;
    state.nearCooldown = TIME.nearMissCooldown;
  }
}

function say(state, text) {
  state.message = text;
  state.messageTimer = 2.4;
}

/** A guard's cone colours by how sure it is: calm, curious, wary, spotted. */
export function coneTint(suspicion) {
  if (suspicion >= SUSPICION.spotted) return 'spotted';
  if (suspicion >= SUSPICION.wary) return 'wary';
  if (suspicion >= SUSPICION.curious) return 'curious';
  return 'calm';
}

/** The round's summary for the debrief: stars, time, alarm, near misses, grade. */
export function summarise(state) {
  const p = state.player;
  const total = p.carry + p.banked;
  const escaped = state.status === 'escaped';
  const par = state.record.parSeconds ?? 90;
  const timeBonus = escaped && state.time <= par ? 2 : 0;
  const clean = state.alarmCount === 0 ? 1 : 0;
  const score = total + timeBonus + clean;
  return {
    escaped,
    stars: total,
    carried: p.carry,
    banked: p.banked,
    timeBonus,
    clean,
    score,
    seconds: state.time,
    par,
    alarms: state.alarmCount,
    nearMisses: state.nearMisses,
    shroudSaves: state.shroudSaves,
    grade: gradeFor(score, escaped),
  };
}

function gradeFor(score, escaped) {
  if (!escaped) return score >= 6 ? 'C' : 'D';
  if (score >= 11) return 'S';
  if (score >= 9) return 'A';
  if (score >= 7) return 'B';
  return 'C';
}

export { GUARD_KINDS };
