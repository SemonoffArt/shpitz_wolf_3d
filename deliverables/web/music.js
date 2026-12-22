/* ==========================================================================
   Shpitz WOLF / PETSUN — спокойная фоновая музыка
   A small generative ambient piece built entirely with the Web Audio API:
   warm detuned pads (Dmaj9 → Bm9 → Gmaj9 → Aadd9, 8 s each), a soft sine
   bell melody in D major pentatonic through a procedural reverb, and a
   quiet sub bass.  No audio files, no network, no external libraries.

   The music AUTO-STARTS with the page: createAmbientMusic() calls wake()
   immediately, so no click on the page is needed whenever the browser allows
   sound at load (e.g. after the visitor has interacted with the site before or
   when autoplay is permitted).  If a browser blocks audio before any user
   activation, the already-created graph resumes on the first pointer / key
   gesture — still without a click on «Музыка».  The top-bar «Музыка» button or
   the M / Ь key toggles the music at any time; the preference lives for the
   session.
   ========================================================================== */

const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Four calm voicings (MIDI).  Bass notes are kept low and soft.
const CHORDS = [
  { // I — Dmaj9: D F# A C# E
    bass: 38, pad: [50, 57, 64, 66, 73],
    bells: [69, null, 74, 71, null, 78, 76, null],
  },
  { // vi — Bm9: B D F# A C#
    bass: 47, pad: [47, 54, 59, 62, 69, 73],
    bells: [71, null, 74, 69, null, 78, 71, null],
  },
  { // IV — Gmaj9: G B D F# A
    bass: 43, pad: [43, 55, 62, 66, 69, 71],
    bells: [74, null, 71, 69, null, 76, 74, null],
  },
  { // V — Aadd9: A C# E B
    bass: 45, pad: [45, 52, 57, 59, 64, 73],
    bells: [69, null, 76, 74, 71, null, 78, null],
  },
];
const CHORD_SECONDS = 8;
const BELL_STEP = 1.0;
const BELL_VELOCITY = [0.17, 0, 0.12, 0.105, 0, 0.13, 0.10, 0];
const BELL_PAN = [-0.25, 0, 0.22, -0.12, 0, 0.28, -0.18, 0];
const SUSTAIN_RMS = 0.42;

// Deterministic stereo reverb impulse: exponentially decaying, gently
// low-passed noise (~3.3 s tail).  Cheap to generate, no asset needed.
function makeImpulse(ctx) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * 3.3);
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let seed = 0x9e3779b9 ^ (ch * 0x45d9f3b);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = (seed / 4294967296) * 2 - 1;
      lp += (white - lp) * 0.28; // dark, soft tail
      const k = i / len;
      const early = i < sr * 0.02 ? 0.55 : 1;
      data[i] = lp * early * Math.pow(1 - k, 2.6) * 0.5;
    }
  }
  return buf;
}

export function createAmbientMusic({ onState = () => {} } = {}) {
  let ctx = null;
  let master = null, musicBus = null, wet = null, analyser = null;
  let enabled = true;
  let started = false;
  let clockStarted = false;
  let nextChordT = 0;
  let chordIdx = 0;
  let timer = 0;
  let rmsBuf = null;
  const ACTIVE_GAIN = 0.72;

  const setState = (s) => {
    try { onState(s); } catch (e) { /* cosmetic hook only */ }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.music = enabled ? 'on' : 'off';
      document.documentElement.dataset.musicState = s;
    }
  };

  function ensureGraph() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { setState('unsupported'); return false; }
    try {
      ctx = new AC({ latencyHint: 'playback' });
    } catch (e) {
      try { ctx = new AC(); } catch (e2) { setState('unsupported'); return false; }
    }
    master = ctx.createGain();
    master.gain.value = 0;

    // gentle glue so layered pads + bells never clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -20;
    comp.knee.value = 22;
    comp.ratio.value = 3;
    comp.attack.value = 0.02;
    comp.release.value = 0.35;

    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.82;
    master.connect(comp);
    comp.connect(analyser);
    analyser.connect(ctx.destination);

    musicBus = ctx.createGain();
    musicBus.gain.value = 1;
    musicBus.connect(master);

    // shared reverb send
    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx);
    wet = ctx.createGain();
    wet.gain.value = 0.36;
    const wetTone = ctx.createBiquadFilter();
    wetTone.type = 'lowpass';
    wetTone.frequency.value = 2600;
    musicBus.connect(convolver);
    convolver.connect(wetTone);
    wetTone.connect(wet);
    wet.connect(master);

    rmsBuf = new Float32Array(analyser.fftSize);
    // A resume() before the first user gesture may stay pending in browsers
    // with a strict autoplay policy.  When the context is finally allowed to
    // run (pending resume resolving or the first pointer/key fallback), start
    // the clock once and report the audible state.
    ctx.addEventListener('statechange', () => {
      if (ctx.state === 'running' && enabled) {
        const firstStart = !started;
        started = true;
        if (!timer) timer = setInterval(tick, 240);
        fadeTo(ACTIVE_GAIN, firstStart ? 2.4 : 1.6);
        tick();
        setState('running');
      } else if (ctx.state === 'suspended' && enabled) {
        setState('armed');
      }
    });
    return true;
  }

  // ── instruments ─────────────────────────────────────────────────────────
  function padVoice(midi, when, dur, gain, pan, detune, type) {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = midiHz(midi);
    o.detune.value = detune;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 720 + Math.random() * 260;
    f.Q.value = 0.35;
    const g = ctx.createGain();
    const attack = 2.3 + Math.random() * 0.5;
    const release = 2.6 + Math.random() * 0.6;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + attack);
    g.gain.setValueAtTime(gain, when + Math.max(attack + 0.1, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(f);
    f.connect(g);
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      g.connect(p);
      p.connect(musicBus);
    } else {
      g.connect(musicBus);
    }
    o.start(when);
    o.stop(when + dur + 0.08);
  }

  function bassVoice(midi, when, dur, gain) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = midiHz(midi);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(gain, when + 1.6);
    g.gain.setValueAtTime(gain, when + dur - 3.2);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g);
    g.connect(musicBus);
    o.start(when);
    o.stop(when + dur + 0.1);
  }

  function bellVoice(midi, when, gain, pan, dur = 3.2) {
    if (!midi) return;
    const f0 = midiHz(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.exponentialRampToValueAtTime(gain, when + 0.022);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    // soft "felt" sine + a quiet octave shimmer + a faint third partial
    const parts = [[1, 1], [2, 0.24], [3.01, 0.07]];
    const stopAt = when + dur + 0.08;
    for (const [ratio, amp] of parts) {
      const o = ctx.createOscillator();
      o.type = ratio === 3.01 ? 'triangle' : 'sine';
      o.frequency.value = f0 * ratio;
      const pg = ctx.createGain();
      pg.gain.value = amp;
      o.connect(pg);
      pg.connect(env);
      o.start(when);
      o.stop(stopAt);
    }
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clamp(pan, -1, 1);
      env.connect(p);
      p.connect(musicBus);
    } else {
      env.connect(musicBus);
    }
  }

  function scheduleChord(chord, when) {
    const dur = CHORD_SECONDS + 2.4;
    bassVoice(chord.bass, when, dur, 0.105);
    chord.pad.forEach((midi, i) => {
      const w = i < 2 ? 0.9 : (i < 4 ? 1.0 : 0.82);
      const pan = ((i * 0.37) % 1) * 1.1 - 0.55;
      padVoice(midi, when + i * 0.035, dur, 0.046 * w, pan, -5 - i * 0.6, 'triangle');
      padVoice(midi, when + i * 0.035 + 0.06, dur - 0.2, 0.030 * w, -pan * 0.8, 6 + i * 0.5, 'sine');
    });
    for (let s = 0; s < chord.bells.length; s++) {
      const midi = chord.bells[s];
      if (midi) {
        const vel = BELL_VELOCITY[s] || 0.10;
        bellVoice(midi, when + s * BELL_STEP + 0.04, vel, BELL_PAN[s] || 0, 2.8 + (s % 3) * 0.28);
      }
    }
  }

  function tick() {
    if (!ctx || !enabled || ctx.state !== 'running') return;
    const now = ctx.currentTime;
    if (!clockStarted) {
      clockStarted = true;
      nextChordT = now + 0.10;
      chordIdx = 0;
    }
    let guard = 0;
    while (nextChordT < now + 1.4 && guard++ < 6) {
      scheduleChord(CHORDS[chordIdx % CHORDS.length], nextChordT);
      nextChordT += CHORD_SECONDS;
      chordIdx += 1;
    }
  }

  function fadeTo(value, seconds) {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    master.gain.cancelScheduledValues(t);
    master.gain.setValueAtTime(master.gain.value, t);
    master.gain.linearRampToValueAtTime(value, t + seconds);
  }

  function wake() {
    if (!enabled) return;
    if (!ensureGraph()) return;
    const resume = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
    Promise.resolve(resume).then(() => {
      if (!enabled || ctx.state !== 'running') return;
      started = true;
      if (!timer) timer = setInterval(tick, 240);
      fadeTo(ACTIVE_GAIN, 2.4);
      tick();
      setState('running');
    }).catch(() => {
      setState(ctx && ctx.state === 'running' ? 'running' : 'armed');
    });
  }

  function setEnabled(on, passive = false) {
    enabled = !!on;
    if (enabled) {
      if (!ctx) {
        if (passive) { setState('armed'); return; }
        wake(); // enabling happens from a click / M key, so this is a user gesture
        return;
      }
      const resume = ctx.state === 'running' ? Promise.resolve() : ctx.resume();
      Promise.resolve(resume).then(() => {
        if (!enabled || ctx.state !== 'running') return;
        started = true;
        if (!timer) timer = setInterval(tick, 240);
        fadeTo(ACTIVE_GAIN, 1.6);
        tick();
        setState('running');
      }).catch(() => setState('armed'));
    } else if (ctx) {
      fadeTo(0, 0.35);
      setTimeout(() => {
        if (!enabled && ctx && ctx.state === 'running') {
          ctx.suspend().then(() => { if (!enabled) setState('off'); }).catch(() => {});
        } else if (!enabled) setState('off');
      }, 430);
    } else {
      setState('off');
    }
  }

  // Fallback for browsers that block sound before user activation: the first
  // pointer / key gesture resumes the music graph (unless it is the music
  // button itself or the M key — those are handled as a toggle by the app).
  // When autoplay was permitted at load the graph is already running and this
  // listener is a no-op.
  function firstGesture(e) {
    if (!enabled) return;
    if (e && e.target && e.target.closest && e.target.closest('#musicToggle')) return;
    if (e && e.type === 'keydown') {
      const k = (e.key || '').toLowerCase();
      if (k === 'm' || k === 'ь') return;
    }
    if (!ctx) wake();
    else if (ctx.state !== 'running') wake();
  }
  window.addEventListener('pointerdown', firstGesture, { capture: true, passive: true });
  window.addEventListener('touchstart', firstGesture, { capture: true, passive: true });
  window.addEventListener('keydown', firstGesture, { capture: true, passive: true });

  function getRms() {
    if (!analyser || !ctx || ctx.state !== 'running') return 0;
    analyser.getFloatTimeDomainData(rmsBuf);
    let sum = 0;
    for (let i = 0; i < rmsBuf.length; i++) sum += rmsBuf[i] * rmsBuf[i];
    return Math.sqrt(sum / rmsBuf.length);
  }

  // Auto-start from page load, without waiting for a click on the page.
  setState('starting');
  wake();
  if (ctx && ctx.state !== 'running') setState('armed');
  return {
    setEnabled,
    isEnabled: () => enabled,
    wake,
    debug: () => ({
      enabled, started, state: ctx ? ctx.state : 'no-context',
      chord: chordIdx % CHORDS.length, chordsPlayed: chordIdx,
      rms: +getRms().toFixed(4), targetRms: SUSTAIN_RMS,
      sampleRate: ctx ? ctx.sampleRate : 0, master: master ? +master.gain.value.toFixed(3) : 0,
    }),
  };
}
