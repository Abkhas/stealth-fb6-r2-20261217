// Boot and the one loop: input is read every frame, a round advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The
// game moves between screens: title, round intro, play, paused, debrief, the bazaar between
// rounds, and the finale.
//
// ?shot=cover|play|hud|bank|alarm|finale stages a scene of the real rules for a screenshot,
// paints it twice and sets window.__shotReady. ?round=N starts at that round.

import { STEP, TOOLS, VIEW } from './config.js';
import { createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_INTRO, SCREEN_DEBRIEF, SCREEN_SHOP, SCREEN_FINALE } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { loadSave, writeSave } from './save.js';
import { createRound, stepRound, summarise, EV } from './world.js';
import { ROUNDS } from '../data/rounds.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const roundParam = Number.parseInt(params.get('round') ?? '', 10);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const input = createInput(window);
const audio = createAudio();
const save = loadSave();

const app = {
  screen: SCREEN_TITLE,
  roundIndex: Number.isInteger(roundParam) ? Math.max(0, Math.min(ROUNDS.length - 1, roundParam - 1)) : 0,
  state: null,
  summary: null,
  purse: 0,
  picks: new Set(),
  best: save.best,
  roundsTotal: ROUNDS.length,
  finaleRows: [],
  lastStepSound: 0,
};

function announce(message) {
  status.textContent = message;
}

function startRun(firstRound = 0) {
  app.roundIndex = firstRound;
  app.purse = 0;
  app.picks = save.tools.filter((id) => TOOLS.some((t) => t.id === id));
  openIntro();
}

function openIntro() {
  const record = ROUNDS[app.roundIndex];
  app.state = createRound(record, { tools: new Set(app.picks) });
  app.screen = SCREEN_INTRO;
  audio.stopAmbience();
  announce(`Round ${record.round}: ${record.title}. Press Enter to begin.`);
}

function beginRound() {
  app.screen = SCREEN_PLAY;
  app.state.status = 'playing';
  announce('In the courtyard.');
}

function finishRound() {
  const summary = summarise(app.state);
  app.summary = summary;
  app.purse += summary.banked + (summary.escaped ? 1 : 0);
  app.best = Math.max(app.best, summary.score);
  save.best = app.best;
  save.round = Math.max(save.round, app.roundIndex + 1);
  writeSave(save);
  app.screen = SCREEN_DEBRIEF;
  app.picks = new Set();
  if (summary.escaped) audio.play('escape');
  else audio.play('caught');
  announce(`Round ${app.roundIndex + 1} over: ${summary.escaped ? 'escaped' : 'caught'}, score ${summary.score}, grade ${summary.grade}.`);
}

function afterDebrief() {
  if (app.roundIndex + 1 >= ROUNDS.length) {
    app.finaleRows = [
      ['Rounds run', `${ROUNDS.length}`],
      ['Stars in the purse', `${app.purse}`],
      ['Best round score', `${app.best}`],
      ['Your climb', save.round >= ROUNDS.length ? 'Every round walked' : `Reached round ${save.round || 1}`],
    ];
    app.screen = SCREEN_FINALE;
    announce('The auction closes. Press Enter to ride out again.');
    return;
  }
  app.roundIndex += 1;
  app.picks = new Set(save.tools.filter((id) => TOOLS.some((t) => t.id === id)));
  app.screen = SCREEN_SHOP;
  announce('The caravan bazaar. Pick tools with the number keys, then Enter.');
}

function shopPick(index) {
  const tool = TOOLS[index];
  if (!tool) return;
  if (app.picks.has(tool.id)) {
    app.picks.delete(tool.id);
  } else if (app.purse >= tool.price) {
    app.purse -= tool.price;
    app.picks.add(tool.id);
  }
  audio.play('select');
}

function handleMenus() {
  if (app.screen === SCREEN_TITLE) {
    if (input.tapped('confirm')) {
      audio.resume();
      audio.startAmbience();
      startRun(0);
    }
    return;
  }
  if (app.screen === SCREEN_INTRO) {
    if (input.tapped('confirm')) {
      audio.play('gate');
      beginRound();
    }
    return;
  }
  if (app.screen === SCREEN_PAUSED) {
    if (input.tapped('pause') || input.tapped('confirm')) app.screen = SCREEN_PLAY;
    return;
  }
  if (app.screen === SCREEN_DEBRIEF) {
    if (input.tapped('confirm')) afterDebrief();
    return;
  }
  if (app.screen === SCREEN_SHOP) {
    for (let i = 0; i < TOOLS.length; i += 1) {
      if (input.tapped(`Digit${i + 1}`)) shopPick(i);
    }
    for (const code of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6']) {
      if (input.tapped(code)) shopPick(Number(code.slice(5)) - 1);
    }
    if (input.tapped('confirm')) {
      save.tools = [...app.picks];
      writeSave(save);
      openIntro();
    }
    return;
  }
  if (app.screen === SCREEN_FINALE) {
    if (input.tapped('confirm')) {
      audio.startAmbience();
      startRun(0);
    }
  }
}

function updatePlay(dt) {
  const state = app.state;
  const intent = input.read();
  // The round advances in fixed steps; leftover time waits for the next frame.
  app.accumulator = (app.accumulator ?? 0) + dt;
  let steps = 0;
  let events = 0;
  while (app.accumulator >= STEP && state.status === 'playing' && steps < 5) {
    events |= stepRound(state, intent);
    app.accumulator -= STEP;
    steps += 1;
  }
  if (events & EV.plate) audio.play('plate');
  if (events & EV.clink) audio.play('clink');
  if (events & EV.chime) audio.play('chime');
  if (events & EV.alarm) audio.play('alarm');
  if (events & EV.bonk) audio.play('bonk');
  if (events & EV.shroud) audio.play('shroud');
  if (events & EV.nearMiss) audio.play('nearMiss');
  // Footsteps you can hear: yours, and each nearby guard's.
  if (state.player.moving) {
    app.lastStepSound += dt;
    const stride = state.player.sprinting ? 0.24 : 0.4;
    if (app.lastStepSound >= stride) {
      app.lastStepSound = 0;
      audio.play('step', state.player.crouching);
    }
  } else {
    app.lastStepSound = 0;
  }
  for (const guard of state.guards) {
    if (guard.bonkTimer > 0) continue;
    guard.stepSound = (guard.stepSound ?? 0) + dt * (guard.kind.speed / 70);
    if (guard.stepSound >= 0.55) {
      guard.stepSound = 0;
      const d = Math.hypot(guard.x - state.player.x, guard.y - state.player.y);
      if (d < 260) audio.play('guardStep');
    }
  }
  if (state.status !== 'playing') finishRound();
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - (app.last ?? now)) / 1000, MAX_FRAME);
  app.last = now;
  if (input.tapped('mute')) audio.toggleMute();
  if (app.screen === SCREEN_PLAY) {
    if (input.tapped('pause')) app.screen = SCREEN_PAUSED;
    else updatePlay(dt);
  } else {
    handleMenus();
  }
  draw();
  input.endStep();
}

function draw() {
  const common = { roundsTotal: app.roundsTotal, prompt: null, hint: null, best: app.best };
  switch (app.screen) {
    case SCREEN_TITLE:
      renderer.draw(null, SCREEN_TITLE, { ...common, prompt: 'Press Enter to open the auction' });
      break;
    case SCREEN_INTRO:
      renderer.draw(app.state, SCREEN_INTRO, common);
      break;
    case SCREEN_PLAY:
    case SCREEN_PAUSED:
      renderer.draw(app.state, app.screen, { ...common, time: app.state.time });
      break;
    case SCREEN_DEBRIEF:
      renderer.draw(app.state, SCREEN_DEBRIEF, { ...common, summary: app.summary, prompt: app.roundIndex + 1 >= ROUNDS.length ? 'Press Enter to close the auction' : 'Press Enter for the bazaar' });
      break;
    case SCREEN_SHOP:
      renderer.draw(null, SCREEN_SHOP, { tools: TOOLS, purse: app.purse, picks: app.picks });
      break;
    case SCREEN_FINALE:
      renderer.draw(null, SCREEN_FINALE, { finaleRows: app.finaleRows });
      break;
    default:
      break;
  }
}

if (shot) {
  const ui = stageShot(shot, app, renderer);
  // Kept painting every frame: a headless capture takes whichever composited frame it finds,
  // so a still scene is redrawn until the browser is closed.
  function paint() {
    draw();
    if (ui && ui.after) ui.after();
    window.__shotReady = true;
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
} else {
  announce('Heist of the Blindeeye Auction. Press Enter to open the auction.');
  requestAnimationFrame(frame);
}
