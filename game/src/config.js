// Every tuning number and colour in one place. The game draws in a fixed 1024x640 logical
// field (16:10) and the renderer scales it to the window; no rule depends on the screen size.

export const VIEW = { width: 1024, height: 640 };
export const STEP = 1 / 60;
export const TILE = 32;

export const PLAYER = {
  radius: 9,
  speed: 132,
  sprint: 1.55,
  noiseWalk: 110,
  noiseRun: 190,
};

/** What a guard's eyesight is worth before its kind's own factors. */
export const VISION = {
  coneHalfDeg: 32,
  range: 260,
  suspicionRise: 0.62,
  suspicionFall: 0.4,
  /** Stand in a guard's full view this long and it is sure: the alarm. */
  certainty: 1,
};

export const SUSPICION = { calm: 0, curious: 0.25, wary: 0.55, spotted: 1 };

/** How loud each event is, in world units. A guard hears what reaches it. */
export const NOISE = {
  walk: PLAYER.noiseWalk,
  run: PLAYER.noiseRun,
  plate: 150,
  plateThroughMask: 55,
  chimeThrow: 70,
  chimeRing: 330,
  clink: 100,
  bonk: 170,
  door: 210,
};

export const TIME = {
  /** Seconds of alarm after the alarm ring sounds. */
  alarmSeconds: 24,
  /** Seconds the exit gate stays shut after an alarm. */
  lockdownExtra: 8,
  /** Seconds a knocked guard stays down. */
  bonkSeconds: 22,
  /** Seconds the chime's masking lasts. */
  maskingSeconds: 9,
  maskingRadius: 260,
  /** Seconds the sand shroud lasts after stepping on a shadow patch. */
  shroudSeconds: 2.6,
  /** A near miss cools down for this long before it raises suspicion again. */
  nearMissCooldown: 2.2,
};

export const LOOT = {
  /** Carry speed multiplier per star carried. */
  slowPerStar: 0.045,
  slowMax: 0.4,
  /** Stars a plate weighs. */
  plateStars: 3,
};

export const TOOLS = [
  {
    id: 'chime',
    name: 'Wind Chime',
    price: 1,
    blurb: 'Throw it: the ring masks your steps and pulls nearby sentries to it.',
  },
  {
    id: 'shroud',
    name: 'Sand Shroud',
    price: 2,
    blurb: 'Crouch still on a shadow patch and the dunes hide you for a moment.',
  },
  {
    id: 'silence',
    name: "Sentry's Cloth",
    price: 2,
    blurb: 'Wrapped footsteps: half the noise for the whole round.',
  },
  {
    id: 'glass',
    name: 'Starglass Loupe',
    price: 3,
    blurb: 'Suspicion rises slower; you read a guard’s next step before it turns.',
  },
  {
    id: 'sandals',
    name: 'Quiet Sandals',
    price: 3,
    blurb: 'Move faster: less time spent in any cone.',
  },
  {
    id: 'rope',
    name: 'Copper Rope',
    price: 4,
    blurb: 'One silent takedown: a sentry you reach from behind sleeps.',
  },
];

export const PALETTE = {
  skyTop: '#8fd7ef',
  skyLow: '#ffe2a8',
  sun: '#fff6d6',
  sand: '#f0c483',
  sandLight: '#f7d9a5',
  sandDark: '#d8a466',
  sandLine: '#c58f52',
  courtyard: '#e6b878',
  stone: '#b98953',
  stoneTop: '#d3a46b',
  plaza: '#f3d29b',
  tent: '#b8523d',
  tentShade: '#8e3c2e',
  caravan: '#7a4a2c',
  caravanTop: '#a4693d',
  brass: '#e0b356',
  crate: '#8a5a32',
  crateTop: '#a97a4a',
  palm: '#5f7d3a',
  palmDark: '#3f5a28',
  dish: '#f4efe2',
  dishRim: '#8a7f6b',
  wall: '#9d6b3f',
  wallTop: '#c48d57',
  ink: '#3a2414',
  inkSoft: '#6b4a2e',
  cream: '#fff3dc',
  cone: 'rgba(255,214,120,0.20)',
  coneEdge: 'rgba(255,196,80,0.55)',
  coneCurious: 'rgba(255,176,64,0.30)',
  coneWary: 'rgba(255,120,48,0.40)',
  coneSpotted: 'rgba(232,64,40,0.48)',
  shadow: 'rgba(58,36,20,0.30)',
  player: '#2f6b8f',
  playerTrim: '#f7e2b2',
  star: '#ffe07a',
  bank: '#2f7d5b',
  carry: '#b8482e',
  good: '#2f7d5b',
  bad: '#b8482e',
  warn: '#c07a1e',
  hudBg: 'rgba(255,243,220,0.92)',
  hudLine: 'rgba(120,86,50,0.35)',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';
export const FONT_DISPLAY = 'Georgia, "Times New Roman", serif';

/** Where the best rounds are kept between visits (this browser only). */
export const SAVE_KEY = 'blindeye-auction.best';
