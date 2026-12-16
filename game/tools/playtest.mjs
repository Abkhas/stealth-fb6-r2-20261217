// Headless playtest of every round: builds the round with the real rules, then plays it with a
// simple thief (nearest plate, bank, exit; crouch when seen, back away when very close) for up
// to three minutes of game time. Reports what happened, so a broken map or a stuck guard shows
// up before a screenshot does. main.js/shots.js are browser code and are not imported here.
// Run: node game/tools/playtest.mjs [rounds]
import { createRound, stepRound, summarise } from '../src/world.js';
import { ROUNDS } from '../data/rounds.js';
import { STEP } from '../src/config.js';

// A tiny wall-follower: when a straight line is blocked, slide along it for a moment.
const avoid = { dir: 0, timer: 0, stuck: 0, lastX: 0, lastY: 0 };

function intent(state) {
  const p = state.player;
  const unbanked = state.plates.some((pl) => pl.taken && !pl.banked);
  let tx;
  let ty;
  if (unbanked) {
    tx = state.bank.x;
    ty = state.bank.y;
  } else if (state.plates.some((pl) => !pl.taken)) {
    const nearest = state.plates.filter((pl) => !pl.taken)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    tx = nearest.x;
    ty = nearest.y;
  } else {
    tx = state.exit.x;
    ty = state.exit.y;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy) || 1;
  let seen = false;
  let close = false;
  for (const g of state.guards) {
    if (g.bonkTimer > 0) continue;
    if (g.seen) seen = true;
    if (Math.hypot(g.x - p.x, g.y - p.y) < 60) close = true;
  }
  const interact = Math.hypot(state.bank.x - p.x, state.bank.y - p.y) < 30;
  let mx = seen || close ? -(dy / len) : dx / len;
  let my = seen || close ? dx / len : dy / len;
  // If we barely moved this step, pick a side and slide along it for a while.
  const moved = Math.hypot(p.x - avoid.lastX, p.y - avoid.lastY);
  avoid.lastX = p.x;
  avoid.lastY = p.y;
  if (moved < 0.4) avoid.stuck += 1;
  else avoid.stuck = 0;
  if (avoid.stuck > 8 && avoid.timer <= 0) {
    avoid.timer = 50;
    avoid.dir = (avoid.dir + 1) % 4;
    avoid.stuck = 0;
  }
  if (avoid.timer > 0) {
    avoid.timer -= 1;
    const slide = [[-my, mx], [my, -mx], [-mx, -my], [my, mx]][avoid.dir];
    mx = slide[0];
    my = slide[1];
  }
  return {
    dx: mx,
    dy: my,
    sprint: seen,
    crouch: seen && !close,
    interact,
    throwChime: false,
    useRope: false,
  };
}

let stuck = 0;
for (const r of ROUNDS) {
  const state = createRound(r, { tools: new Set(r.tools) });
  let steps = 0;
  const maxSteps = 180 / STEP;
  while (state.status === 'playing' && steps < maxSteps) {
    stepRound(state, intent(state));
    steps += 1;
  }
  const s = summarise(state);
  const line = `${r.id} ${r.title}: ${state.status} after ${(steps * STEP).toFixed(0)}s, ` +
    `banked ${s.banked}, escaped ${s.escaped}, alarms ${s.alarms}, near misses ${s.nearMisses}, score ${s.score} (${s.grade})`;
  if (state.status === 'playing') {
    stuck += 1;
    console.log(`${line}  <-- did not finish`);
  } else {
    console.log(line);
  }
}
if (stuck) {
  // The bot is a dumb thief: it can be cornered where a player would not be.
  console.log(`${stuck} round(s) the bot did not finish in three minutes (a player may still clear them)`);
} else {
  console.log('all rounds finish');
}
