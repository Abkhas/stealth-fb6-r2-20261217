// Draws a round onto the 1024x640 canvas: the sunrise desert observatory, the sentries and
// their cut-short vision cones, the thief, the star plates, the bank and the exit gate, then
// the HUD band with its giant counters and the suspicion roster.

import { VIEW, PALETTE as C, FONT, FONT_DISPLAY, TILE, LOOT, SUSPICION } from './config.js';
import { canSee, guardSight } from './guards.js';
import { coneTint } from './world.js';
import { clamp, deg, dist, formatTime } from './math.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_DEBRIEF = 'debrief';
export const SCREEN_SHOP = 'shop';
export const SCREEN_FINALE = 'finale';
export const SCREEN_INTRO = 'intro';

/** The world view sits above the HUD band. */
export const HUD_H = 112;
const WORLD_VIEW_H = VIEW.height - HUD_H;

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  function resize() {
    const w = canvas.clientWidth || VIEW.width;
    const h = canvas.clientHeight || VIEW.height;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    // Letterbox the fixed 1024x640 field inside the window.
    scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    offsetX = (canvas.width - VIEW.width * scale) / 2;
    offsetY = (canvas.height - VIEW.height * scale) / 2;
  }
  resize();
  window.addEventListener('resize', resize);

  /**
   * Draws one frame. `view` is the game state (a round, or null on menus), `screen` one of the
   * SCREEN_* names, and `ui` carries the extras a screen needs (best, shop picks, summary...).
   */
  function draw(view, screen, ui = {}) {
    ctx.save();
    ctx.fillStyle = '#20140a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, VIEW.width, VIEW.height);
    ctx.clip();

    if (view && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED || screen === SCREEN_INTRO || screen === SCREEN_DEBRIEF)) {
      drawWorld(ctx, view, ui);
      drawHud(ctx, view, ui);
      if (screen === SCREEN_PAUSED) drawPause(ctx);
      if (screen === SCREEN_INTRO) drawIntro(ctx, view, ui);
      if (screen === SCREEN_DEBRIEF) drawDebrief(ctx, view, ui);
    } else if (screen === SCREEN_TITLE) {
      drawTitle(ctx, ui);
    } else if (screen === SCREEN_SHOP) {
      drawShop(ctx, ui);
    } else if (screen === SCREEN_FINALE) {
      drawFinale(ctx, ui);
    } else if (view) {
      drawWorld(ctx, view, ui);
      drawHud(ctx, view, ui);
    }
    ctx.restore();
  }

  return { draw, resize };
}

// ── World ─────────────────────────────────────────────────────────────────────────

function drawWorld(ctx, state, ui) {
  const map = state.map;
  drawSky(ctx, state);
  drawGround(ctx, state);
  drawShadows(ctx, state);
  drawPlates(ctx, state, ui);
  drawBank(ctx, state);
  drawExit(ctx, state);
  drawChimes(ctx, state);
  drawCones(ctx, state);
  drawSolids(ctx, state);
  drawGuards(ctx, state);
  drawThief(ctx, state);
  drawEffects(ctx, state);
  drawMessage(ctx, state);
}

function drawSky(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, WORLD_VIEW_H);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(0.7, C.skyLow);
  g.addColorStop(1, '#ffd897');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, WORLD_VIEW_H);
  // The sun, low at the horizon: a bright disc and a soft halo.
  const sunX = 830;
  const sunY = WORLD_VIEW_H - 208;
  const halo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255,250,224,0.95)');
  halo.addColorStop(0.25, 'rgba(255,238,180,0.55)');
  halo.addColorStop(1, 'rgba(255,238,180,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = C.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();
  // Long dune ridges behind the courtyard, pale in the haze.
  duneRidge(ctx, WORLD_VIEW_H - 160, 30, 'rgba(238,190,120,0.5)', 0);
  duneRidge(ctx, WORLD_VIEW_H - 120, 22, 'rgba(232,178,104,0.65)', 140);
  // The big observatory dome on the horizon, its slit open to the sky.
  dome(ctx, 168, WORLD_VIEW_H - 118, 86, 'rgba(240,214,170,0.8)', 'rgba(214,170,116,0.8)');
  dome(ctx, 560, WORLD_VIEW_H - 108, 52, 'rgba(240,214,170,0.55)', 'rgba(214,170,116,0.55)');
}

function duneRidge(ctx, baseY, amp, color, shift) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let x = 0; x <= VIEW.width; x += 16) {
    const y = baseY - Math.sin((x + shift) / 150) * amp * 0.5 - Math.sin((x + shift) / 47) * amp * 0.18;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
}

function dome(ctx, x, y, r, color, rim) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(x - r, y - 4, r * 2, 20);
  ctx.strokeStyle = rim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.5, y - r * 0.86);
  ctx.stroke();
  ctx.fillStyle = rim;
  ctx.fillRect(x - 6, y - r - 8, 12, 12);
}

function drawGround(ctx, state) {
  const map = state.map;
  const top = WORLD_VIEW_H - map.height;
  const g = ctx.createLinearGradient(0, top, 0, WORLD_VIEW_H);
  g.addColorStop(0, C.sandLight);
  g.addColorStop(1, C.sand);
  ctx.fillStyle = g;
  ctx.fillRect(0, top, map.width, map.height);
  // Wind-blown sand ripples: faint arcs, and a warm edge where the courtyard starts.
  ctx.strokeStyle = 'rgba(197,143,82,0.28)';
  ctx.lineWidth = 1.5;
  for (let y = top + 18; y < WORLD_VIEW_H; y += 34) {
    ctx.beginPath();
    for (let x = 0; x <= map.width; x += 24) {
      const yy = y + Math.sin(x / 90 + y) * 3;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(176,120,64,0.35)';
  ctx.strokeRect(0.5, top + 0.5, map.width - 1, map.height - 1);
}

function drawShadows(ctx, state) {
  for (const s of state.shadows) {
    ctx.fillStyle = C.shadow;
    rounded(ctx, s.x + 3, s.y + 3, s.w - 6, s.h - 6, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(58,36,20,0.22)';
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    // A palm's shadow hints at the shade: a fan of dark fronds.
    ctx.strokeStyle = 'rgba(58,36,20,0.30)';
    ctx.lineWidth = 2;
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2;
    for (let i = 0; i < 5; i += 1) {
      const a = -Math.PI / 2 + (i - 2) * 0.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.quadraticCurveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10, cx + Math.cos(a) * 15, cy + Math.sin(a) * 15);
      ctx.stroke();
    }
  }
}

function drawPlates(ctx, state, ui) {
  for (const plate of state.plates) {
    if (plate.taken) continue;
    drawPlate(ctx, plate.x, plate.y, 1, ui.time ?? 0);
  }
}

function drawPlate(ctx, x, y, scale, t) {
  const bob = Math.sin(t * 2.4 + x * 0.1) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);
  // The plate: a round brass star disc on a little stand.
  ctx.fillStyle = 'rgba(58,36,20,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 10, 11, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.brass;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6420';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  star(ctx, 0, 0, 6.5, 2.8, C.cream);
  ctx.restore();
}

function star(ctx, x, y, outer, inner, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawBank(ctx, state) {
  const b = state.bank;
  const pulse = state.player.carry > 0 ? 1 + Math.sin((state.time ?? 0) * 4) * 0.06 : 1;
  ctx.save();
  ctx.translate(b.x, b.y);
  // The caravan wagon the bank lives in: a warm wooden box with a striped awning.
  rounded(ctx, -30, -22, 60, 44, 8);
  ctx.fillStyle = '#7a4a2c';
  ctx.fill();
  rounded(ctx, -30, -26, 60, 14, 6);
  ctx.fillStyle = '#b8523d';
  ctx.fill();
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? C.cream : '#b8523d';
    ctx.fillRect(-30 + i * 12, -26, 12, 8);
  }
  ctx.fillStyle = C.bank;
  ctx.beginPath();
  ctx.arc(0, 2, 13 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.cream;
  ctx.lineWidth = 2;
  ctx.stroke();
  star(ctx, 0, 2, 7, 3, C.cream);
  ctx.fillStyle = C.ink;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('BANK', 0, 40);
  ctx.restore();
}

function drawExit(ctx, state) {
  const e = state.exit;
  const shut = state.lockdown > 0;
  ctx.save();
  ctx.translate(e.x, e.y);
  // Two gate posts and a lintel: the auction's back gate.
  ctx.fillStyle = C.stone;
  ctx.fillRect(-30, -26, 10, 52);
  ctx.fillRect(20, -26, 10, 52);
  ctx.fillStyle = C.stoneTop;
  ctx.fillRect(-34, -30, 68, 10);
  // The way out glows when it is open.
  const open = !shut;
  ctx.fillStyle = open ? 'rgba(255,224,122,0.55)' : 'rgba(184,72,46,0.35)';
  ctx.fillRect(-20, -20, 40, 46);
  for (let i = 0; i < 3; i += 1) {
    const a = 0.35 + Math.sin((state.time ?? 0) * 3 + i) * 0.2;
    ctx.strokeStyle = open ? `rgba(255,240,180,${a})` : `rgba(140,40,24,${a})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16 + i * 12, 20);
    ctx.lineTo(-20 + i * 12, 6);
    ctx.stroke();
  }
  ctx.fillStyle = shut ? C.bad : C.ink;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(shut ? 'LOCKED DOWN' : 'EXIT', 0, 44);
  ctx.restore();
}

function drawChimes(ctx, state) {
  for (const stand of state.chimeStands) {
    ctx.save();
    ctx.translate(stand.x, stand.y);
    ctx.strokeStyle = '#6b4a2e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(0, -10);
    ctx.lineTo(-10, -16);
    ctx.moveTo(0, -10);
    ctx.lineTo(10, -16);
    ctx.stroke();
    for (const [dx, dy] of [[-10, -16], [10, -16], [-3, -18], [4, -19]]) {
      ctx.fillStyle = stand.used ? '#a89a86' : C.brass;
      ctx.fillRect(dx - 2, dy, 4, 10);
    }
    if (!stand.used) {
      ctx.fillStyle = 'rgba(224,179,86,0.25)';
      ctx.beginPath();
      ctx.arc(0, -12, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  for (const chime of state.chimes) {
    ctx.fillStyle = C.brass;
    ctx.beginPath();
    ctx.arc(chime.x, chime.y, 4, 0, Math.PI * 2);
    ctx.fill();
    if (chime.rung) {
      const t = chime.t - chime.ringIn;
      ctx.strokeStyle = `rgba(224,179,86,${clamp(0.7 - t * 0.16, 0, 0.7)})`;
      ctx.lineWidth = 2;
      for (let i = 1; i <= 3; i += 1) {
        ctx.beginPath();
        ctx.arc(chime.x, chime.y, 8 + ((t * 40 * i) % 60), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}

function drawCones(ctx, state) {
  const ctxForGuard = {
    player: state.player,
    sightBlocked: state.sightBlocked,
  };
  for (const guard of state.guards) {
    if (guard.bonkTimer > 0) continue;
    const sight = guardSight(guard);
    const tint = coneTint(guard.suspicion);
    const fill = tint === 'spotted' ? C.coneSpotted : tint === 'wary' ? C.coneWary : tint === 'curious' ? C.coneCurious : C.cone;
    const edge = tint === 'spotted' ? 'rgba(232,64,40,0.9)' : tint === 'wary' ? 'rgba(255,120,48,0.8)' : C.coneEdge;
    const rays = 26;
    const reach = [];
    for (let i = 0; i <= rays; i += 1) {
      const a = guard.facing - sight.half + (2 * sight.half * i) / rays;
      let d = sight.range;
      for (let s = 10; s <= sight.range; s += 10) {
        const x = guard.x + Math.cos(a) * s;
        const y = guard.y + Math.sin(a) * s;
        if (state.sightBlocked(guard.x, guard.y, x, y)) {
          d = s;
          break;
        }
      }
      reach.push({ a, d });
    }
    ctx.beginPath();
    ctx.moveTo(guard.x, guard.y);
    for (let i = 0; i < reach.length; i += 1) {
      const r = reach[i];
      ctx.lineTo(guard.x + Math.cos(r.a) * r.d, guard.y + Math.sin(r.a) * r.d);
    }
    ctx.closePath();
    const grad = ctx.createRadialGradient(guard.x, guard.y, 6, guard.x, guard.y, sight.range);
    grad.addColorStop(0, fill);
    grad.addColorStop(1, fill.replace(/[\d.]+\)$/, '0.06)'));
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // A thin bright arc at the cone's edge, the way a lantern's light falls off.
    ctx.beginPath();
    ctx.moveTo(guard.x, guard.y);
    for (const r of reach) ctx.lineTo(guard.x + Math.cos(r.a) * r.d, guard.y + Math.sin(r.a) * r.d);
    ctx.stroke();
    guard._seesPlayer = canSee(guard, ctxForGuard, state.player.x, state.player.y, sight.range, sight.half);
  }
}

function drawSolids(ctx, state) {
  for (const s of state.solids ?? state.map.solids) {
    switch (s.kind) {
      case 'wall':
        rounded(ctx, s.x, s.y, s.w, s.h, 4);
        ctx.fillStyle = C.wall;
        ctx.fill();
        rounded(ctx, s.x, s.y, s.w, Math.min(12, s.h), 4);
        ctx.fillStyle = C.wallTop;
        ctx.fill();
        ctx.strokeStyle = 'rgba(90,56,26,0.45)';
        ctx.lineWidth = 1;
        for (let x = s.x + 16; x < s.x + s.w; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, s.y + 2);
          ctx.lineTo(x, s.y + s.h - 2);
          ctx.stroke();
        }
        break;
      case 'crate':
        rounded(ctx, s.x + 2, s.y + 2, s.w - 4, s.h - 4, 4);
        ctx.fillStyle = C.crate;
        ctx.fill();
        ctx.fillStyle = C.crateTop;
        ctx.fillRect(s.x + 4, s.y + 4, s.w - 8, 8);
        ctx.strokeStyle = 'rgba(60,36,16,0.5)';
        ctx.strokeRect(s.x + 3.5, s.y + 3.5, s.w - 7, s.h - 7);
        ctx.beginPath();
        ctx.moveTo(s.x + 4, s.y + 4);
        ctx.lineTo(s.x + s.w - 4, s.y + s.h - 4);
        ctx.moveTo(s.x + s.w - 4, s.y + 4);
        ctx.lineTo(s.x + 4, s.y + s.h - 4);
        ctx.stroke();
        break;
      case 'tent':
        tent(ctx, s);
        break;
      case 'caravan':
        caravan(ctx, s);
        break;
      case 'palm':
        palm(ctx, s);
        break;
      default:
        ctx.fillStyle = C.stone;
        ctx.fillRect(s.x, s.y, s.w, s.h);
    }
  }
}

function tent(ctx, s) {
  const x = s.x;
  const y = s.y;
  const w = s.w;
  const h = s.h;
  ctx.fillStyle = C.tentShade;
  rounded(ctx, x + 2, y + 8, w - 4, h - 8, 6);
  ctx.fill();
  ctx.fillStyle = C.tent;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 2);
  ctx.lineTo(x + w - 4, y + h - 4);
  ctx.lineTo(x + 4, y + h - 4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,220,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y + 4);
  ctx.lineTo(x + w / 2, y + h - 6);
  ctx.stroke();
  ctx.fillStyle = '#f2e2c4';
  ctx.fillRect(x + w / 2 - 12, y + h - 14, 24, 8);
  ctx.fillStyle = '#6b3a2a';
  ctx.fillRect(x + w / 2 - 4, y + 6, 8, 4);
}

function caravan(ctx, s) {
  rounded(ctx, s.x + 3, s.y + 3, s.w - 6, s.h - 6, 6);
  ctx.fillStyle = C.caravan;
  ctx.fill();
  rounded(ctx, s.x + 6, s.y + 5, s.w - 12, 12, 4);
  ctx.fillStyle = C.caravanTop;
  ctx.fill();
  ctx.fillStyle = '#e9d3a8';
  ctx.beginPath();
  ctx.arc(s.x + s.w / 2, s.y + s.h / 2 + 2, Math.min(s.w, s.h) * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3418';
  ctx.lineWidth = 2;
  ctx.strokeRect(s.x + 4, s.y + 4, s.w - 8, s.h - 8);
}

function palm(ctx, s) {
  const cx = s.x + s.w / 2;
  const cy = s.y + s.h / 2;
  ctx.fillStyle = 'rgba(58,36,20,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx + 6, cy + 8, 14, 7, 0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7a5a34';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 8);
  ctx.lineTo(cx + 2, cy - 2);
  ctx.stroke();
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    ctx.strokeStyle = i % 2 ? C.palm : C.palmDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + 2, cy - 2);
    ctx.quadraticCurveTo(cx + Math.cos(a) * 10, cy - 2 + Math.sin(a) * 10, cx + Math.cos(a) * 16, cy - 2 + Math.sin(a) * 16);
    ctx.stroke();
  }
}

function drawGuards(ctx, state) {
  for (const guard of state.guards) {
    const asleep = guard.bonkTimer > 0;
    const x = guard.x;
    const y = guard.y;
    // Ground shadow.
    ctx.fillStyle = 'rgba(58,36,20,0.28)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 8, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (asleep) {
      ctx.fillStyle = 'rgba(58,36,20,0.5)';
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.font = `bold 11px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('z z', x + 4, y - 10);
      continue;
    }
    // Body: a round robed figure in its kind's colour, with a cream sash.
    ctx.fillStyle = guard.kind.color;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(58,36,20,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = C.cream;
    ctx.beginPath();
    ctx.arc(x, y, 5.5, Math.PI * 0.2, Math.PI * 0.85);
    ctx.fill();
    // Facing: a head and the kind's mark pointing where it looks.
    const hx = x + Math.cos(guard.facing) * 7;
    const hy = y + Math.sin(guard.facing) * 7;
    ctx.fillStyle = '#e9c9a4';
    ctx.beginPath();
    ctx.arc(hx, hy, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(58,36,20,0.6)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    guardMark(ctx, guard, hx, hy);
    // Suspicion pip above the head: a small bar that fills.
    if (guard.suspicion > 0.02) {
      const w = 22;
      ctx.fillStyle = 'rgba(58,36,20,0.35)';
      ctx.fillRect(x - w / 2, y - 20, w, 4);
      ctx.fillStyle = guard.suspicion >= SUSPICION.spotted ? C.bad : guard.suspicion >= SUSPICION.wary ? C.warn : '#e0b356';
      ctx.fillRect(x - w / 2, y - 20, w * guard.suspicion, 4);
    }
    // The name, in a readable cream label, only when close enough to matter.
    if (guard.suspicion > 0.01 || dist(x, y, state.player.x, state.player.y) < 140) {
      const label = guard.name;
      ctx.font = `bold 10px ${FONT}`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(255,243,220,0.85)';
      rounded(ctx, x - tw / 2 - 4, y - 36, tw + 8, 13, 4);
      ctx.fill();
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'center';
      ctx.fillText(label, x, y - 26);
    }
    if (guard.state === 'alarmed') {
      ctx.fillStyle = C.bad;
      ctx.font = `bold 16px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText('!', x, y - 22);
    }
  }
}

function guardMark(ctx, guard, hx, hy) {
  const a = guard.facing;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(a);
  switch (guard.kind.marks) {
    case 'dish':
      ctx.strokeStyle = C.cream;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(4, 0, 6, -0.9, 0.9);
      ctx.stroke();
      break;
    case 'badge':
      ctx.fillStyle = C.brass;
      ctx.fillRect(2, -3, 6, 6);
      break;
    case 'scroll':
      ctx.fillStyle = C.cream;
      ctx.fillRect(2, -2.5, 7, 5);
      break;
    case 'lantern':
      ctx.fillStyle = '#ffd66a';
      ctx.beginPath();
      ctx.arc(6, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'staff':
      ctx.strokeStyle = '#5f7d3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(1, 0);
      ctx.lineTo(9, 0);
      ctx.stroke();
      break;
    case 'plume':
      ctx.fillStyle = '#b8523d';
      ctx.beginPath();
      ctx.moveTo(2, -1);
      ctx.lineTo(9, -4);
      ctx.lineTo(4, 3);
      ctx.closePath();
      ctx.fill();
      break;
    case 'key':
      ctx.strokeStyle = C.brass;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(6, 0, 3, 0, Math.PI * 2);
      ctx.moveTo(8, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

function drawThief(ctx, state) {
  const p = state.player;
  const x = p.x;
  const y = p.y;
  ctx.fillStyle = 'rgba(58,36,20,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 8, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (p.hidden) {
    ctx.strokeStyle = 'rgba(58,36,20,0.6)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(58,36,20,0.35)';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (p.shroud > 0) {
    ctx.fillStyle = `rgba(240,196,131,${clamp(p.shroud / 2.6, 0, 1) * 0.55})`;
    ctx.beginPath();
    ctx.arc(x, y, 18 + Math.sin(state.time * 8) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  // The thief: a dark teal hood, a cream scarf, a sack on the back that swells with loot.
  // A dark ring and a facing needle keep her easy to find among the brown sentries.
  ctx.strokeStyle = '#173a4d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(p.facing) * 13, y + Math.sin(p.facing) * 13);
  ctx.lineTo(x + Math.cos(p.facing) * 19, y + Math.sin(p.facing) * 19);
  ctx.stroke();
  ctx.fillStyle = C.player;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#173a4d';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = C.playerTrim;
  ctx.beginPath();
  ctx.arc(x, y, 5, Math.PI * 0.15, Math.PI * 0.85);
  ctx.fill();
  const sackR = 4 + Math.min(6, p.carry * 0.6);
  ctx.fillStyle = '#a4693d';
  ctx.beginPath();
  ctx.arc(x - Math.cos(p.facing) * 8, y - Math.sin(p.facing) * 8, sackR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3418';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  const hx = x + Math.cos(p.facing) * 6;
  const hy = y + Math.sin(p.facing) * 6;
  ctx.fillStyle = '#e9c9a4';
  ctx.beginPath();
  ctx.arc(hx, hy, 4, 0, Math.PI * 2);
  ctx.fill();
  if (p.masking > 0) {
    ctx.strokeStyle = `rgba(224,179,86,${clamp(p.masking / 9, 0, 1) * 0.8})`;
    ctx.setLineDash([3, 5]);
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawEffects(ctx, state) {
  // A near-miss flash: a ring of warm light around the thief.
  if (state.nearCooldown > 1.6) {
    const t = (state.nearCooldown - 1.6) / 0.6;
    ctx.strokeStyle = `rgba(255,176,64,${t * 0.8})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(state.player.x, state.player.y, 20 + (1 - t) * 26, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (state.alarm > 0) {
    // The alarm washes the courtyard edge in red, pulsing.
    const a = 0.18 + Math.sin(state.time * 6) * 0.1;
    ctx.fillStyle = `rgba(232,64,40,${a})`;
    ctx.fillRect(0, WORLD_VIEW_H - state.map.height, VIEW.width, state.map.height);
  }
}

function drawMessage(ctx, state) {
  if (state.messageTimer <= 0 || !state.message) return;
  const a = clamp(state.messageTimer / 0.6, 0, 1);
  ctx.font = `bold 17px ${FONT}`;
  const tw = ctx.measureText(state.message).width;
  const x = VIEW.width / 2 - tw / 2;
  const y = WORLD_VIEW_H - state.map.height - 8;
  ctx.fillStyle = `rgba(255,243,220,${0.92 * a})`;
  rounded(ctx, x - 14, y - 24, tw + 28, 32, 10);
  ctx.fill();
  ctx.strokeStyle = `rgba(120,86,50,${0.5 * a})`;
  ctx.stroke();
  ctx.fillStyle = `rgba(58,36,20,${a})`;
  ctx.textAlign = 'left';
  ctx.fillText(state.message, x, y);
}

// ── HUD ──────────────────────────────────────────────────────────────────────────

function drawHud(ctx, state, ui) {
  const top = VIEW.height - HUD_H;
  ctx.fillStyle = C.hudBg;
  ctx.fillRect(0, top, VIEW.width, HUD_H);
  ctx.fillStyle = C.hudLine;
  ctx.fillRect(0, top, VIEW.width, 2);

  const p = state.player;
  const record = state.record;
  // Top row, left: the giant counters, BANK and CARRY.
  counter(ctx, 24, top + 10, 'BANK', p.banked, C.bank);
  counter(ctx, 172, top + 10, 'CARRY', p.carry, C.carry);

  // Top row, middle: the round and its hour. A lane of its own between the counters and
  // the roster (which starts at x = 660), so nothing overlaps.
  const midX = 392;
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = `bold 17px ${FONT_DISPLAY}`;
  ctx.fillText(`Round ${record.round} of ${ui.roundsTotal ?? 14}`, midX, top + 24);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(record.title, midX, top + 42);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(record.timeOfDay ?? '', midX, top + 58);

  // Top row, right: the roster of sentries, each by name with a suspicion bar, readable.
  drawRoster(ctx, state, 660, top + 8);

  // Bottom row: the clock and par, the exact loss if caught, the tools, the alarm.
  const by = top + HUD_H - 12;
  const timeColor = state.time > (record.parSeconds ?? 90) ? C.warn : C.ink;
  ctx.textAlign = 'left';
  ctx.fillStyle = timeColor;
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(`${formatTime(state.time)}`, 24, by);
  const tw = ctx.measureText(`${formatTime(state.time)}`).width;
  ctx.fillStyle = C.inkSoft;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText(`/ par ${formatTime(record.parSeconds ?? 90)}`, 24 + tw + 8, by);

  ctx.fillStyle = C.inkSoft;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`if caught: lose ${p.carry} carried`, 220, by - 4);

  let tx = 400;
  for (const tool of state.tools) {
    ctx.fillStyle = C.brass;
    rounded(ctx, tx, by - 15, 66, 17, 6);
    ctx.fill();
    ctx.fillStyle = '#4a3210';
    ctx.font = `bold 9px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(tool.toUpperCase(), tx + 6, by - 3);
    tx += 72;
  }
  if (state.alarm > 0) {
    const a = 0.6 + Math.sin(state.time * 6) * 0.3;
    ctx.fillStyle = `rgba(232,64,40,${a})`;
    rounded(ctx, tx + 8, by - 16, 120, 18, 8);
    ctx.fill();
    ctx.fillStyle = C.cream;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`ALARM ${Math.ceil(state.alarm)}s`, tx + 68, by - 3);
  }
}

function counter(ctx, x, y, label, value, color) {
  ctx.fillStyle = color;
  rounded(ctx, x, y, 132, 46, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,243,220,0.85)';
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 10, y + 15);
  ctx.fillStyle = C.cream;
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(String(value), x + 122, y + 40);
  star(ctx, x + 16, y + 31, 7, 3, 'rgba(255,243,220,0.8)');
}

function drawRoster(ctx, state, x, y) {
  const perColumn = 5;
  const w = 178;
  const h = 13;
  const sorted = [...state.guards].sort((a, b) => b.suspicion - a.suspicion);
  ctx.font = `bold 9px ${FONT}`;
  for (let i = 0; i < sorted.length; i += 1) {
    const g = sorted[i];
    const col = Math.floor(i / perColumn);
    const row = i % perColumn;
    const gx = x + col * (w + 6);
    const gy = y + row * (h + 2);
    if (gy + h > VIEW.height - 2) continue;
    ctx.fillStyle = 'rgba(120,86,50,0.18)';
    rounded(ctx, gx, gy, w, h, 4);
    ctx.fill();
    const s = g.bonkTimer > 0 ? 0 : g.suspicion;
    ctx.fillStyle = s >= SUSPICION.spotted ? C.bad : s >= SUSPICION.wary ? C.warn : s >= SUSPICION.curious ? '#d9a441' : 'rgba(47,125,91,0.55)';
    rounded(ctx, gx, gy, Math.max(4, w * s), h, 4);
    ctx.fill();
    ctx.fillStyle = s >= SUSPICION.wary ? C.cream : C.ink;
    ctx.textAlign = 'left';
    const name = g.bonkTimer > 0 ? `${g.name} (asleep)` : g.name;
    ctx.fillText(name.length > 26 ? `${name.slice(0, 25)}…` : name, gx + 5, gy + 10);
  }
}

// ── Screens ─────────────────────────────────────────────────────────────────────

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(255,243,220,0.95)';
  rounded(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,86,50,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawTitle(ctx, ui) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(0.6, C.skyLow);
  g.addColorStop(1, C.sand);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  duneRidge(ctx, VIEW.height - 140, 36, 'rgba(232,178,104,0.6)', 60);
  duneRidge(ctx, VIEW.height - 90, 26, 'rgba(216,164,102,0.8)', 200);
  dome(ctx, 150, VIEW.height - 110, 90, 'rgba(240,214,170,0.85)', 'rgba(214,170,116,0.85)');
  dome(ctx, 880, VIEW.height - 100, 60, 'rgba(240,214,170,0.7)', 'rgba(214,170,116,0.7)');
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = `bold 54px ${FONT_DISPLAY}`;
  ctx.fillText('HEIST OF THE', VIEW.width / 2, 150);
  ctx.font = `bold 64px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#8e3c2e';
  ctx.fillText('BLINDEYE AUCTION', VIEW.width / 2, 214);
  ctx.fillStyle = C.inkSoft;
  ctx.font = `italic 18px ${FONT_DISPLAY}`;
  ctx.fillText('Fourteen rounds through the desert observatory at sunrise.', VIEW.width / 2, 250);
  ctx.fillText('Lift the star plates, bank them, and slip out unseen.', VIEW.width / 2, 274);
  // A little diorama: a guard with its cone and a thief in the shade.
  ctx.save();
  ctx.translate(VIEW.width / 2, 340);
  const guard = { x: -90, y: 0, facing: 0.15, kind: { color: '#3d6f8c', marks: 'dish' }, name: 'Dish Watcher', suspicion: 0.4, state: 'suspicious', bonkTimer: 0 };
  const coneGrad = ctx.createRadialGradient(guard.x, guard.y, 8, guard.x, guard.y, 250);
  coneGrad.addColorStop(0, 'rgba(255,214,120,0.5)');
  coneGrad.addColorStop(1, 'rgba(255,214,120,0.05)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(guard.x, guard.y);
  ctx.arc(guard.x, guard.y, 250, -0.42, 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = guard.kind.color;
  ctx.beginPath();
  ctx.arc(guard.x, guard.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e9c9a4';
  ctx.beginPath();
  ctx.arc(guard.x + 8, guard.y + 1, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.player;
  ctx.beginPath();
  ctx.arc(70, 8, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.brass;
  ctx.beginPath();
  ctx.arc(10, 34, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = C.ink;
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText(ui.prompt ?? 'Press Enter to open the auction', VIEW.width / 2, VIEW.height - 120);
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(ui.hint ?? 'WASD / arrows move · Shift sprint · C crouch · E interact · Q throw chime · R rope', VIEW.width / 2, VIEW.height - 90);
  if (ui.best) {
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = C.inkSoft;
    ctx.fillText(`Best score so far: ${ui.best}`, VIEW.width / 2, VIEW.height - 60);
  }
}

function drawIntro(ctx, state, ui) {
  ctx.fillStyle = 'rgba(32,20,10,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height - HUD_H);
  panel(ctx, VIEW.width / 2 - 340, 80, 680, 380);
  const r = state.record;
  ctx.fillStyle = C.ink;
  ctx.textAlign = 'center';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(`ROUND ${r.round} OF ${ui.roundsTotal ?? 14}`, VIEW.width / 2, 116);
  ctx.font = `bold 30px ${FONT_DISPLAY}`;
  ctx.fillText(r.title, VIEW.width / 2, 152);
  ctx.font = `italic 15px ${FONT_DISPLAY}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(r.timeOfDay ?? '', VIEW.width / 2, 178);
  wrapText(ctx, r.intro ?? '', VIEW.width / 2, 212, 600, 22, `15px ${FONT}`, C.ink);
  ctx.fillStyle = C.inkSoft;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(`${state.plates.length} star plates · par ${formatTime(r.parSeconds ?? 90)} · ${state.guards.length} sentries`, VIEW.width / 2, 336);
  ctx.fillStyle = C.ink;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('Press Enter to begin', VIEW.width / 2, 420);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(32,20,10,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height - HUD_H);
  panel(ctx, VIEW.width / 2 - 220, 200, 440, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = `bold 30px ${FONT_DISPLAY}`;
  ctx.fillText('Paused', VIEW.width / 2, 250);
  ctx.font = `15px ${FONT}`;
  ctx.fillText('P or Enter to keep going', VIEW.width / 2, 290);
  ctx.fillText('R to restart the round · M to mute', VIEW.width / 2, 318);
}

function drawDebrief(ctx, state, ui) {
  const s = ui.summary;
  if (!s) return;
  ctx.fillStyle = 'rgba(32,20,10,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height - HUD_H);
  panel(ctx, VIEW.width / 2 - 330, 54, 660, 400);
  ctx.textAlign = 'center';
  ctx.fillStyle = s.escaped ? C.good : C.bad;
  ctx.font = `bold 30px ${FONT_DISPLAY}`;
  ctx.fillText(s.escaped ? 'Out the gate, unseen' : 'Caught in the courtyard', VIEW.width / 2, 96);
  ctx.fillStyle = C.ink;
  ctx.font = `bold 72px ${FONT_DISPLAY}`;
  ctx.fillText(s.grade, VIEW.width / 2 - 220, 190);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText('GRADE', VIEW.width / 2 - 220, 216);
  const rows = [
    ['Stars taken (bank + carry)', `${s.stars}`],
    ['Banked / carried', `${s.banked} / ${s.carried}`],
    ['Time', `${formatTime(s.seconds)} (par ${formatTime(s.par)}${s.timeBonus ? ' · +2 under par' : ''})`],
    ['Alarms raised', `${s.alarms}${s.clean ? ' · +1 clean' : ''}`],
    ['Near misses survived', `${s.nearMisses}`],
    ['Score', `${s.score}`],
  ];
  ctx.textAlign = 'left';
  rows.forEach(([label, value], i) => {
    ctx.fillStyle = C.inkSoft;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(label, VIEW.width / 2 - 120, 150 + i * 34);
    ctx.fillStyle = C.ink;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(value, VIEW.width / 2 + 300, 150 + i * 34);
    ctx.textAlign = 'left';
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(ui.prompt ?? 'Press Enter to carry on', VIEW.width / 2, 430);
}

function drawShop(ctx, ui) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#f4d9a4');
  g.addColorStop(1, C.sand);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = `bold 34px ${FONT_DISPLAY}`;
  ctx.fillText('The Caravan Bazaar', VIEW.width / 2, 58);
  ctx.font = `italic 16px ${FONT_DISPLAY}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText(`Between rounds: spend the stars you banked. Purse: ${ui.purse}`, VIEW.width / 2, 84);
  const tools = ui.tools ?? [];
  const cols = 3;
  tools.forEach((tool, i) => {
    const x = 90 + (i % cols) * 290;
    const y = 120 + Math.floor(i / cols) * 170;
    const picked = ui.picks?.has(tool.id);
    const afford = ui.purse >= tool.price;
    panel(ctx, x, y, 264, 146);
    if (picked) {
      ctx.strokeStyle = C.good;
      ctx.lineWidth = 4;
      rounded(ctx, x, y, 264, 146, 16);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = C.ink;
    ctx.font = `bold 19px ${FONT}`;
    ctx.fillText(tool.name, x + 16, y + 32);
    ctx.fillStyle = afford || picked ? C.warn : '#a89a86';
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${tool.price} ★`, x + 248, y + 32);
    ctx.textAlign = 'left';
    ctx.fillStyle = C.inkSoft;
    ctx.font = `13px ${FONT}`;
    wrapText(ctx, tool.blurb, x + 16, y + 58, 232, 18, `13px ${FONT}`, C.inkSoft, 'left');
    ctx.fillStyle = picked ? C.good : afford ? C.ink : '#a89a86';
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText(picked ? 'IN THE SACK' : afford ? `press ${i + 1} to take it` : 'not enough stars', x + 16, y + 132);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(ui.prompt ?? 'Press Enter to start the next round', VIEW.width / 2, VIEW.height - 36);
}

function drawFinale(ctx, ui) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, C.skyTop);
  g.addColorStop(0.55, C.skyLow);
  g.addColorStop(1, C.sand);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  duneRidge(ctx, VIEW.height - 120, 30, 'rgba(232,178,104,0.7)', 90);
  dome(ctx, 512, VIEW.height - 106, 120, 'rgba(240,214,170,0.9)', 'rgba(214,170,116,0.9)');
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = `bold 44px ${FONT_DISPLAY}`;
  ctx.fillText('The auction closes', VIEW.width / 2, 120);
  ctx.font = `italic 18px ${FONT_DISPLAY}`;
  ctx.fillStyle = C.inkSoft;
  ctx.fillText('Every plate is counted, and the dunes keep your name.', VIEW.width / 2, 152);
  panel(ctx, VIEW.width / 2 - 300, 190, 600, 280);
  ctx.fillStyle = C.ink;
  ctx.font = `bold 16px ${FONT}`;
  const rows = ui.finaleRows ?? [];
  rows.forEach(([label, value], i) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = C.inkSoft;
    ctx.fillText(label, VIEW.width / 2 - 250, 230 + i * 36);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.ink;
    ctx.fillText(value, VIEW.width / 2 + 250, 230 + i * 36);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = C.ink;
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(ui.prompt ?? 'Press Enter to ride out again', VIEW.width / 2, VIEW.height - 60);
}

// ── Text & shapes ──────────────────────────────────────────────────────────────

function wrapText(ctx, text, x, y, maxWidth, lineHeight, font, color, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  const words = text.split(/\s+/);
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

function rounded(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
