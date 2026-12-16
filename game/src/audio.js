// Every sound in the auction is made here, on the Web Audio API, from oscillators and noise:
// a low desert drone and a soft wind under the title, the pluck of a plate, the brass ring of
// a chime, the alarm's two-tone horn, the gate's creak, and footsteps that tell you where a
// guard is. Nothing is loaded; the audio context starts on the first key or click.

const MASTER = 0.5;

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let ambience = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : MASTER;
    master.connect(ctx.destination);
    return ctx;
  }

  function resume() {
    const c = ensure();
    if (c && c.state === 'suspended') c.resume();
  }

  function tone({ freq, endFreq, type = 'sine', at = 0, dur = 0.2, gain = 0.2, attack = 0.005, release = null }) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + at;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + (release ?? dur));
    osc.connect(g);
    g.connect(master);
    osc.start(t0);
    osc.stop(t0 + (release ?? dur) + 0.02);
  }

  function noise({ at = 0, dur = 0.2, gain = 0.15, band = 1200, q = 1, type = 'bandpass' }) {
    const c = ensure();
    if (!c || muted) return;
    const t0 = c.currentTime + at;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = band;
    filter.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(t0);
  }

  /** A soft desert drone and wind for the menus: the observatory before the heist. */
  function startAmbience() {
    const c = ensure();
    if (!c || ambience) return;
    const droneGain = c.createGain();
    droneGain.gain.value = muted ? 0 : 0.035;
    droneGain.connect(master);
    const oscs = [];
    for (const [f, type] of [[98, 'sine'], [147, 'sine'], [196, 'triangle']]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const lfo = c.createOscillator();
      lfo.frequency.value = 0.05 + Math.random() * 0.08;
      const lfoGain = c.createGain();
      lfoGain.gain.value = 1.5;
      lfo.connect(lfoGain);
      lfoGain.connect(o.frequency);
      o.connect(droneGain);
      o.start();
      lfo.start();
      oscs.push(o, lfo);
    }
    ambience = { droneGain, oscs };
  }

  function stopAmbience() {
    if (!ambience) return;
    for (const o of ambience.oscs) {
      try { o.stop(); } catch { /* already stopped */ }
    }
    ambience.droneGain.disconnect();
    ambience = null;
  }

  const sfx = {
    plate() {
      tone({ freq: 880, endFreq: 1320, type: 'triangle', dur: 0.18, gain: 0.18 });
      tone({ freq: 1320, type: 'sine', at: 0.06, dur: 0.3, gain: 0.12 });
    },
    clink() {
      tone({ freq: 660, type: 'square', dur: 0.07, gain: 0.06 });
      tone({ freq: 990, type: 'square', at: 0.08, dur: 0.07, gain: 0.05 });
      tone({ freq: 1320, type: 'triangle', at: 0.16, dur: 0.22, gain: 0.1 });
    },
    chime() {
      for (const [i, f] of [1046, 1318, 1568, 2093].entries()) {
        tone({ freq: f, type: 'sine', at: i * 0.05, dur: 0.9, gain: 0.07, release: 1.2 });
      }
      noise({ dur: 0.5, gain: 0.02, band: 4200, q: 4 });
    },
    alarm() {
      for (let i = 0; i < 3; i += 1) {
        tone({ freq: 740, endFreq: 520, type: 'sawtooth', at: i * 0.36, dur: 0.18, gain: 0.10 });
        tone({ freq: 520, endFreq: 740, type: 'sawtooth', at: i * 0.36 + 0.18, dur: 0.18, gain: 0.10 });
      }
      noise({ dur: 0.4, gain: 0.05, band: 700, q: 0.8, type: 'lowpass' });
    },
    step(soft = false) {
      noise({ dur: soft ? 0.05 : 0.08, gain: soft ? 0.012 : 0.025, band: soft ? 500 : 800, q: 1.4 });
    },
    guardStep() {
      noise({ dur: 0.06, gain: 0.010, band: 340, q: 2 });
    },
    escape() {
      [523, 659, 784, 1046].forEach((f, i) => tone({ freq: f, type: 'triangle', at: i * 0.12, dur: 0.4, gain: 0.12 }));
      noise({ dur: 0.7, gain: 0.03, band: 2600, q: 2 });
    },
    caught() {
      tone({ freq: 196, endFreq: 98, type: 'sawtooth', dur: 0.9, gain: 0.12 });
      noise({ dur: 0.6, gain: 0.06, band: 300, q: 0.7, type: 'lowpass' });
    },
    nearMiss() {
      tone({ freq: 1240, endFreq: 880, type: 'sine', dur: 0.22, gain: 0.05 });
    },
    bonk() {
      noise({ dur: 0.12, gain: 0.12, band: 220, q: 1.2, type: 'lowpass' });
      tone({ freq: 140, endFreq: 70, type: 'triangle', dur: 0.18, gain: 0.12 });
    },
    shroud() {
      noise({ dur: 0.6, gain: 0.05, band: 1800, q: 0.6 });
    },
    select() {
      tone({ freq: 620, type: 'triangle', dur: 0.06, gain: 0.05 });
    },
    gate() {
      tone({ freq: 220, endFreq: 330, type: 'triangle', dur: 0.35, gain: 0.08 });
      noise({ dur: 0.25, gain: 0.03, band: 1400, q: 1 });
    },
  };

  function play(name, ...args) {
    resume();
    const fn = sfx[name];
    if (fn) fn(...args);
  }

  function toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : MASTER;
    if (ambience) ambience.droneGain.gain.value = muted ? 0 : 0.035;
    return muted;
  }

  return { play, resume, startAmbience, stopAmbience, toggleMute, get muted() { return muted; } };
}
