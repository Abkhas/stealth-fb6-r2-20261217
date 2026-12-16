// The best score and the tools the bazaar has bought, kept in this browser's local storage.
// Storage can be off (private windows), so every read and write is guarded and the game runs
// the same without it.

import { SAVE_KEY } from './config.js';

const EMPTY = { best: 0, round: 0, tools: [] };

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw);
    return {
      best: Number.isFinite(parsed.best) ? parsed.best : 0,
      round: Number.isFinite(parsed.round) ? parsed.round : 0,
      tools: Array.isArray(parsed.tools) ? parsed.tools.filter((t) => typeof t === 'string') : [],
    };
  } catch {
    return { ...EMPTY };
  }
}

export function writeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage off: the run then lasts this visit only.
  }
}
