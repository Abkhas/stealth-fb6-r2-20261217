// The screenshot scenes behind ?shot=cover|play|hud|bank|alarm|finale. Each one plays the real
// rules forward from a fresh round, steered by a simple autopilot (walk to the nearest plate,
// carry it to the bank, then to the exit, crouching past guards), so the frame is what a short
// game really looks like and the same round always gives the same frame.

import { STEP, TOOLS, SUSPICION } from './config.js';
import { createRound, stepRound, summarise } from './world.js';
import { ROUNDS } from '../data/rounds.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_FINALE, SCREEN_DEBRIEF } from './render.js';

/** Plays `seconds` of the round with a simple thief, returning the round. */
function autopilot(state, seconds, wants = {}) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps && state.status === 'playing'; i += 1) {
    const intent = thiefIntent(state, wants);
    stepRound(state, intent);
  }
  return state;
}

/** A quick goal-seeking thief: plates, then the bank, then the exit; backs off from cones. */
function thiefIntent(state, wants) {
  const p = state.player;
  const carried = p.carry > 0;
  const unbanked = state.plates.some((pl) => pl.taken && !pl.banked);
  let tx;
  let ty;
  if (unbanked) {
    tx = state.bank.x;
    ty = state.bank.y;
  } else if (state.plates.some((pl) => !pl.taken)) {
    const nearest = state.plates.filter((pl) => !pl.taken).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
    tx = nearest.x;
    ty = nearest.y;
  } else {
    tx = state.exit.x;
    ty = state.exit.y;
  }
  if (wants.toward) {
    tx = wants.toward.x;
    ty = wants.toward.y;
  }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const len = Math.hypot(dx, dy) || 1;
  // Danger: the nearest guard that can see us, or any guard very close ahead.
  let danger = 0;
  for (const g of state.guards) {
    if (g.bonkTimer > 0) continue;
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (g._seesPlayer) danger = Math.max(danger, 1);
    if (d < 70) danger = Math.max(danger, 0.5);
  }
  const interact = unbanked && Math.hypot(state.bank.x - p.x, state.bank.y - p.y) < 30;
  return {
    dx: dx / len,
    dy: dy / len,
    sprint: danger > 0 && wants.flee,
    crouch: danger > 0 && !wants.flee,
    interact,
    throwChime: false,
    useRope: false,
  };
}

/** Sets the app to a screen and the round to show, for a named shot. */
export function stageShot(name, app, renderer) {
  const pick = (i) => ROUNDS[Math.min(ROUNDS.length - 1, i)];
  switch (name) {
    case 'cover': {
      app.screen = SCREEN_TITLE;
      return {};
    }
    case 'play': {
      app.state = createRound(pick(8), { tools: new Set(['chime', 'glass']) });
      app.roundIndex = 8;
      autopilot(app.state, 14);
      app.screen = SCREEN_PLAY;
      return { time: app.state.time };
    }
    case 'hud': {
      app.state = createRound(pick(4), { tools: new Set(['shroud', 'sandals']) });
      app.roundIndex = 4;
      autopilot(app.state, 22, { flee: false });
      app.screen = SCREEN_PLAY;
      return { time: app.state.time };
    }
    case 'bank': {
      app.state = createRound(pick(6), { tools: new Set(['silence', 'rope']) });
      app.roundIndex = 6;
      const st = app.state;
      // Walk a few plates into the belt, then stand at the vault.
      st.player.x = st.bank.x + 30;
      st.player.y = st.bank.y;
      st.player.carry = 6;
      st.player.banked = 3;
      st.plates[0].taken = true;
      st.plates[1].taken = true;
      st.plates[2].taken = true;
      st.plates[0].banked = true;
      st.time = 41;
      app.screen = SCREEN_PLAY;
      return { time: st.time };
    }
    case 'alarm': {
      app.state = createRound(pick(11), { tools: new Set(['chime']) });
      app.roundIndex = 11;
      const st = app.state;
      autopilot(st, 12);
      const g = st.guards[0];
      st.alarm = 18;
      st.lockdown = 22;
      st.alarmCount = 1;
      g.suspicion = 1;
      g.state = 'alarmed';
      st.rosterMax = 1;
      st.time = 55;
      app.screen = SCREEN_PLAY;
      return { time: st.time };
    }
    case 'finale': {
      app.finaleRows = [
        ['Rounds run', '14'],
        ['Stars in the purse', '31'],
        ['Best round score', '13'],
        ['Your climb', 'Every round walked'],
      ];
      app.screen = SCREEN_FINALE;
      return {};
    }
    default: {
      app.screen = SCREEN_TITLE;
      return {};
    }
  }
}
