/* Hub music: six slow lofi tracks, written for this game and played by the page itself, so there is no sound file to download.
   Load after menu.js. It adds the menu's Sound tab, and plays while the player is in the hub, more quietly in the range and 1v1.

   A track is made of sections of 8 bars. Each section is worked out in the background (OfflineAudioContext, off the main thread) shortly
   before it is due, then played like a recording, so slow frames never make the music stumble. Outside the hub it is paused and costs nothing.

   To add a track, add a row to SONGS:
     key    the note of the key, 0 is C and 11 is B. The tune is written in steps of its major pentatonic scale: 0 is the key note, 5 the same note an octave up
     A, B   four chords each, one a bar, as [root, kind]; the kinds are in CHORDS
     tune   two tunes of 4 bars, as [start, step, length] in sixteenths from 0 to 63
     beat   kick and snare in sixteenths of two bars, hat is how many sixteenths apart        lead   a sound from LEADS
   node test/music.js checks all of them. WAV=folder saves them to listen to.

   Volumes (localStorage.ccAudio) are 0 to 1: Audio3.get('all' | 'music' | 'fx'), Audio3.set(k, v). Sound effects go through Snd.level */
'use strict';
const Audio3 = (() => {
  const START = { all: 1, music: .6, fx: 1, play: true }, now = { ...START }, unit = v => clamp(Math.round(v * 100) / 100, 0, 1);
  const read = () => { let q = null; try { q = JSON.parse(localStorage.ccAudio || 'null'); } catch { } for (const k in START) now[k] = q && typeof q === 'object' && (k === 'play' ? typeof q[k] === 'boolean' : Number.isFinite(q[k])) ? k === 'play' ? q[k] : unit(q[k]) : START[k]; };
  /* half on the slider should sound about half as loud, which is a quarter of the power */
  const apply = () => { Snd.level = (now.all * now.fx) ** 2; };
  read(); apply(); addEventListener('storage', e => { if (e.key === 'ccAudio') { read(); apply(); Menu.draw(); } });
  return { get: k => now[k], set(k, v) { if (!(k in START)) return; now[k] = k === 'play' ? !!v : unit(+v || 0); apply(); try { localStorage.ccAudio = JSON.stringify(now); } catch { } }, get music() { return now.play ? (now.all * now.music) ** 2 : 0; } };
})();

const Music = (() => {
  /* notes above the root; the root itself is left to the bass */
  const CHORDS = { maj9: [4, 7, 11, 14], m9: [3, 7, 10, 14], m7: [3, 7, 10, 12], dom13: [4, 10, 14, 21], dom9: [4, 7, 10, 14], sus9: [5, 7, 10, 14], alt: [4, 10, 15, 20], six9: [4, 7, 9, 14] };
  const SONGS = [
    { name: 'Crate Dust', bpm: 74, key: 3, lead: 'bell', A: [[5, 'm9'], [10, 'dom13'], [3, 'maj9'], [0, 'm9']], B: [[8, 'maj9'], [7, 'm7'], [5, 'm9'], [10, 'sus9']], kick: [0, 7, 10, 16, 26], snare: [4, 12, 20, 28], hat: 2,
      tune: [[[4, 4, 2], [6, 5, 4], [12, 4, 6], [22, 2, 2], [24, 3, 6], [36, 4, 2], [38, 3, 2], [40, 2, 6], [52, 1, 2], [54, 2, 8]], [[0, 6, 3], [3, 5, 5], [14, 4, 2], [16, 5, 8], [32, 4, 3], [35, 3, 5], [44, 2, 2], [46, 3, 2], [48, 4, 10]]] },
    { name: 'Rooftop Pigeons', bpm: 70, key: 9, lead: 'pluck', A: [[2, 'maj9'], [1, 'm7'], [11, 'm9'], [4, 'sus9']], B: [[6, 'm9'], [2, 'maj9'], [11, 'm9'], [4, 'dom13']], kick: [0, 10, 16, 23, 26], snare: [4, 12, 20, 28], hat: 2,
      tune: [[[2, 2, 2], [4, 3, 2], [6, 4, 6], [18, 4, 2], [20, 3, 2], [22, 2, 6], [34, 1, 2], [36, 2, 2], [38, 3, 6], [50, 2, 2], [52, 1, 8]], [[0, 5, 6], [8, 4, 2], [10, 3, 5], [18, 2, 2], [20, 3, 8], [34, 4, 2], [36, 5, 2], [38, 6, 6], [50, 5, 3], [53, 4, 8]]] },
    { name: 'Last Round', bpm: 80, key: 0, lead: 'flute', A: [[5, 'maj9'], [4, 'm7'], [2, 'm9'], [0, 'maj9']], B: [[9, 'm9'], [2, 'dom9'], [2, 'm9'], [7, 'dom13']], kick: [0, 3, 10, 16, 19, 27], snare: [4, 12, 20, 28], hat: 2,
      tune: [[[0, 4, 6], [8, 3, 2], [10, 2, 6], [20, 3, 4], [24, 4, 4], [32, 3, 6], [40, 2, 2], [42, 1, 6], [54, 0, 8]], [[4, 5, 4], [8, 6, 6], [16, 5, 3], [19, 4, 8], [36, 3, 4], [40, 4, 6], [48, 5, 3], [51, 3, 9]]] },
    { name: 'Streetlights', bpm: 66, key: 0, lead: 'bell', A: [[9, 'm9'], [5, 'maj9'], [2, 'm9'], [4, 'alt']], B: [[5, 'maj9'], [7, 'six9'], [4, 'm7'], [9, 'm9']], kick: [0, 11, 16, 26], snare: [4, 12, 20, 28], hat: 4,
      tune: [[[6, 4, 2], [8, 5, 6], [22, 4, 2], [24, 3, 6], [38, 2, 2], [40, 4, 6], [52, 3, 10]], [[0, 7, 4], [4, 6, 2], [6, 5, 6], [20, 4, 4], [24, 5, 6], [36, 4, 2], [38, 3, 2], [40, 2, 6], [52, 4, 10]]] },
    { name: 'Slow Spin', bpm: 77, key: 1, lead: 'pluck', A: [[6, 'maj9'], [5, 'm7'], [10, 'm9'], [3, 'm9']], B: [[6, 'maj9'], [8, 'dom13'], [10, 'm7'], [3, 'm9']], kick: [0, 6, 10, 16, 22, 25], snare: [4, 12, 20, 28], hat: 2,
      tune: [[[0, 2, 3], [3, 3, 3], [6, 4, 6], [20, 5, 2], [22, 4, 6], [32, 3, 3], [35, 4, 3], [38, 2, 6], [52, 1, 2], [54, 2, 8]], [[4, 6, 2], [6, 5, 2], [8, 4, 6], [20, 3, 2], [22, 4, 8], [36, 5, 2], [38, 4, 2], [40, 3, 6], [50, 2, 3], [53, 3, 8]]] },
    { name: 'Night Shift Garage', bpm: 72, key: 7, lead: 'flute', A: [[4, 'm9'], [9, 'dom9'], [2, 'dom13'], [7, 'maj9']], B: [[0, 'maj9'], [11, 'm7'], [9, 'm9'], [2, 'sus9']], kick: [0, 8, 10, 16, 26, 31], snare: [4, 12, 20, 28], hat: 2,
      tune: [[[2, 4, 4], [6, 3, 6], [16, 2, 4], [20, 3, 8], [34, 4, 4], [38, 5, 6], [48, 4, 3], [51, 2, 9]], [[0, 5, 8], [12, 4, 4], [16, 3, 8], [32, 2, 4], [36, 3, 4], [40, 4, 6], [52, 3, 2], [54, 1, 8]]] }
  ];
  /* a track from start to end: which chords, which tune, and who plays */
  const FORM = [{ c: 'A', hats: 1 }, { c: 'A', drums: 1, bass: 1 }, { c: 'B', drums: 1, bass: 1, tune: 0 }, { c: 'A', drums: 1, bass: 1, tune: 1 }, { c: 'B', drums: 1, bass: 1, tune: 0, rest: 1 }, { c: 'A', bass: 1 }];
  const BARS = 8, TAIL = 2.5, hz = m => 440 * 2 ** ((m - 69) / 12), length = s => BARS * 240 / s.bpm;
  const dice = n => () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hiss = (c, secs, r, f) => { const b = c.createBuffer(1, Math.ceil(c.sampleRate * secs), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = f(r() * 2 - 1, i / c.sampleRate); return b; };

  /* ---------- the sounds. Each one: when, how long, how loud ---------- */
  function band(c, seed, bpm) {
    const r = dice(seed), N = (type, o = {}) => { const n = c['create' + type](); for (const k in o) n[k] && n[k].setValueAtTime ? n[k].value = o[k] : n[k] = o[k]; return n; }, chain = (...l) => { l.reduce((a, b) => (a.connect(b), b)); return l[0]; };
    const master = N('Gain', { gain: .62 }); master.connect(c.destination);
    /* a small, dark room */
    const room = c.createConvolver(), wet = N('Gain', { gain: .5 }), ir = c.createBuffer(2, Math.ceil(c.sampleRate * 1.7), c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let y = 0; for (let i = 0; i < d.length; i++) { y += ((r() * 2 - 1) - y) * .35; d[i] = y * Math.exp(-i / c.sampleRate * 3.6); } } room.buffer = ir; chain(room, wet, master);
    /* keys and tune run over an old tape: the pitch wavers a little and the top is gone */
    const tape = N('Delay', { delayTime: .012 }), top = N('BiquadFilter', { type: 'lowpass', frequency: 3900, Q: .4 }), pump = N('Gain'); chain(tape, top, pump, master); { const s = N('Gain', { gain: .22 }); top.connect(s); s.connect(room); }
    for (const [f, d] of [[.55, .0011], [4.3, .00007]]) { const l = N('Oscillator', { frequency: f }), g = N('Gain', { gain: d }); l.connect(g).connect(tape.delayTime); l.start(); }
    const kit = N('BiquadFilter', { type: 'lowpass', frequency: 8500, Q: .3 }), glue = c.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 1.6) / Math.tanh(1.6); glue.curve = curve; chain(kit, glue, master); { const s = N('Gain', { gain: .1 }); kit.connect(s); s.connect(room); }
    const noise = hiss(c, 1, r, v => v);
    const env = (t, a, v, d) => { const g = N('Gain', { gain: 0 }); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, t + a, d); return g; }, osc = (type, f, t, end) => { const o = N('Oscillator', { type, frequency: f }); o.start(t); o.stop(end); return o; };
    const place = (g, to, x) => { if (c.createStereoPanner && x) { const p = N('StereoPanner', { pan: x }); g.connect(p).connect(to); } else g.connect(to); };
    const grain = (t, len, v, type, f, q, to = kit) => { const s = c.createBufferSource(), b = N('BiquadFilter', { type, frequency: f, Q: q }), g = env(t, .001, v, len / 4); s.buffer = noise; s.connect(b).connect(g).connect(to); s.start(t, r() * .5, len + .05); };
    const LEADS = {
      bell(t, m, d, v) { const f = hz(m), g = env(t, .004, v * .5, .16 + d * .4), end = t + d + 1.4; osc('sine', f, t, end).connect(g); const o = osc('sine', f * 4, t, t + .4), h = env(t, .002, v * .1, .05); o.connect(h).connect(tape); g.connect(tape); },
      pluck(t, m, d, v) { const f = hz(m), b = N('BiquadFilter', { type: 'lowpass', Q: 1 }), g = env(t, .003, v * .62, .13 + d * .22), end = t + d + 1.2; b.frequency.setValueAtTime(f * 6, t); b.frequency.setTargetAtTime(f * 1.4, t, .09); osc('triangle', f, t, end).connect(b); osc('sawtooth', f * 1.003, t, end).connect(N('Gain', { gain: .18 })).connect(b); b.connect(g).connect(tape); },
      flute(t, m, d, v) { const f = hz(m), g = N('Gain', { gain: 0 }), end = t + d + .5, o = osc('sine', f, t, end), w = osc('sine', 4.8, t, end), k = N('Gain', { gain: 0 }), h = N('Gain', { gain: .16 }); k.gain.setValueAtTime(0, t + .15); k.gain.linearRampToValueAtTime(f * .006, t + .5); w.connect(k).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .42, t + .06); g.gain.setTargetAtTime(v * .32, t + .06, .2); g.gain.setTargetAtTime(0, t + d, .09); o.connect(g); osc('triangle', f * 2, t, end).connect(h).connect(g); g.connect(tape); }
    };
    return {
      r, pump, lead: (kind, ...a) => LEADS[kind](...a),
      /* electric piano: a sine bent by another one, brighter when hit harder */
      key(t, m, d, v, pan) { const f = hz(m), end = t + d + 1.2, o = osc('sine', f, t, end), a = osc('sine', f, t, end), k = N('Gain', { gain: 0 }), g = N('Gain', { gain: 0 }); k.gain.setValueAtTime(f * (.7 + v * 2), t); k.gain.setTargetAtTime(f * .12, t, .35); a.connect(k).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.setTargetAtTime(v * .3, t + .01, .9); g.gain.setTargetAtTime(0, t + d, .13); o.connect(g); place(g, tape, pan); },
      bass(t, m, d, v) { const f = hz(m), g = N('Gain', { gain: 0 }), end = t + d + .3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.setTargetAtTime(v * .7, t + .02, .3); g.gain.setTargetAtTime(0, t + d, .04); osc('sine', f, t, end).connect(g); osc('triangle', f, t, end).connect(N('Gain', { gain: .5 })).connect(g); osc('sine', f * 2, t, end).connect(N('Gain', { gain: .3 })).connect(g); g.connect(master); },
      kick(t, v) { const o = osc('sine', 120, t, t + .5), g = env(t, .002, v, .085); o.frequency.setValueAtTime(125, t); o.frequency.exponentialRampToValueAtTime(48, t + .09); o.connect(g).connect(kit); grain(t, .02, v * .12, 'lowpass', 1800, .5); pump.gain.setTargetAtTime(.72, t, .012); pump.gain.setTargetAtTime(1, t + .07, .11); },
      snare(t, v) { grain(t, .2, v * .55, 'bandpass', 1700, .6); grain(t, .1, v * .22, 'highpass', 3500, .4); const o = osc('triangle', 190, t, t + .2), g = env(t, .001, v * .3, .035); o.frequency.exponentialRampToValueAtTime(150, t + .08); o.connect(g).connect(kit); },
      hat(t, v, open) { grain(t, open ? .22 : .05, v, 'highpass', 5200, .7); }
    };
  }

  /* one section as a finished recording, with a tail that rings on over the next one */
  function render(song, part, rate = 32000) {
    const s = SONGS[song], f = FORM[part], secs = length(s), Off = window.OfflineAudioContext || window.webkitOfflineAudioContext; let c; const make = q => new Off(2, Math.ceil((secs + TAIL) * q), q); try { c = make(rate); } catch { c = make(44100); /* older Safari */ }
    const b = band(c, song * 100 + part + 7, s.bpm), r = b.r, six = 15 / s.bpm, last = part === FORM.length - 1;
    /* every second sixteenth comes late, and nobody plays quite on the beat */
    const at = (i, loose = .006) => Math.max(0, .01 + (i + (i % 2 ? .17 : 0)) * six + (r() - .5) * 2 * loose), beat = f.drums ? i => !(f.rest && i >= 64 && i < 112) : () => false;
    for (let bar = 0; bar < BARS; bar++) {
      const z = bar * 16, [root, kind] = s[f.c][bar % 4], notes = CHORDS[kind].map(n => { let m = root + n; while (m < 53) m += 12; while (m > 64) m -= 12; return m; }).sort((x, y) => x - y);
      /* the last bar of a track holds its chord and lets go */
      const hits = last && bar === BARS - 1 ? [[0, 15, .16]] : [[[0, 7, .15], [10, 5, .1]], [[0, 5, .14], [6, 8, .11]], [[0, 9, .15], [11, 4, .09]], [[0, 6, .14], [7, 3, .08], [12, 4, .1]]][(bar + song + part) % 4];
      for (const [i, len, v] of hits) { const t = at(z + i, .004); notes.forEach((m, k) => b.key(t + k * (.007 + r() * .009), m, len * six, 1.45 * v * (.85 + r() * .25), (k / (notes.length - 1) - .5) * .7)); }
      if (f.bass) { let m = root + 24; while (m < 29) m += 12; while (m > 40) m -= 12; const next = s[f.c][(bar + 1) % 4][0]; let n = next + 24; while (n < 29) n += 12; while (n > 40) n -= 12; const step = m === n ? 7 : n > m ? -1 : 1; if (last && bar === BARS - 1) b.bass(at(z), m, 14 * six, .18); else { b.bass(at(z), m, 6 * six, .2); b.bass(at(z + 10), m + (bar % 2 ? 7 : 0), 3 * six, .155); if (bar % 2) b.bass(at(z + 14), step === 7 ? m + 7 : n + step, 1.6 * six, .13); } }
    }
    for (let i = 0; i < BARS * 16; i++) {
      const k = i % 32; if (beat(i)) { if (s.kick.includes(k)) b.kick(at(i, .003), k % 16 ? .42 : .52); if (s.snare.includes(k)) b.snare(at(i, .004) + .012, .62); else if (k === 31 && r() < .6) b.snare(at(i), .14); }
      if ((beat(i) || f.hats && i >= 64 || f.rest) && i % s.hat === 0) b.hat(at(i), (i % 4 ? .15 : .1) * (.75 + r() * .5), k === 30 && i > 64); else if (beat(i) && s.hat === 2 && r() < .12) b.hat(at(i), .035);
    }
    if (f.tune !== undefined) for (let turn = 0; turn < 2; turn++) for (const [i, wrote, len] of s.tune[turn ? (f.tune ^ (part === 3 ? 1 : 0)) : f.tune]) {
      /* a note right above one of the chord's own notes sounds wrong, so it moves down a step */
      const [root, kind] = s[f.c][i >> 4], tones = [0, ...CHORDS[kind]].map(n => (root + n) % 12), sour = q => { const n = (s.key + [0, 2, 4, 7, 9][(q + 5) % 5]) % 12; return !tones.includes(n) && tones.includes((n + 11) % 12); }; let step = wrote; while (sour(step)) step--;
      const oct = Math.floor(step / 5), m = 60 + (s.key > 5 ? s.key - 12 : s.key) + oct * 12 + [0, 2, 4, 7, 9][step - oct * 5]; b.lead(s.lead, at(turn * 64 + i, .009), m + 12, len * six, .34 * (.85 + r() * .3));
    }
    /* some versions of Safari only answer through oncomplete */
    return new Promise((done, no) => { c.oncomplete = e => done(e.renderedBuffer); const p = c.startRendering(); if (p && p.then) p.then(done, no); });
  }

  /* ---------- playing. A sound output of its own, so that it can stop without stopping the sound effects ---------- */
  let ac = null, out, song = Math.random() * SONGS.length | 0, part = 0, due = 0, busy = false, turn = 0, level = -1, quiet = 0, fails = 0; let queue = [], shown = '';
  const place = () => document.hidden ? 0 : { show: 1, arena: .35 }[document.body.dataset.ph] || 0, want = () => Snd.on && fails < 3 ? Audio3.music * place() : 0;
  function begin() {
    ac = new (window.AudioContext || webkitAudioContext)(); out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
    /* the dust on the record, turning all the time */
    const r = dice(5); let y = 0, pop = 0; const dust = ac.createBufferSource(), g = ac.createGain(); dust.buffer = hiss(ac, 7, r, v => { y += (v - y) * .12; if (r() < 7 / ac.sampleRate) pop = (r() - .5) * (r() < .15 ? .5 : .2); pop *= .82; return y * .02 + pop; }); dust.loop = true; g.gain.value = .22; dust.connect(g).connect(out); dust.start(); due = ac.currentTime + .1;
  }
  const label = () => SONGS[queue.reduce((n, q) => ac && q.at <= ac.currentTime ? q.song : n, song)].name;
  function fill() {
    if (busy || due - ac.currentTime > 9) return; busy = true; const mine = turn, [s, p] = [song, part];
    render(s, p).then(b => {
      if (mine !== turn) return; const src = ac.createBufferSource(), g = ac.createGain(), t = Math.max(due, ac.currentTime + .05), q = { src, g, song: s, part: p, at: t }; src.buffer = b; src.connect(g).connect(out); src.start(t); queue.push(q); src.onended = () => { queue = queue.filter(o => o !== q); src.disconnect(); g.disconnect(); };
      due = t + length(SONGS[s]); if (++part >= FORM.length) { part = 0; song = (song + 1) % SONGS.length; due += 1.5; } fails = 0;
    }).catch(e => { fails++; console.warn('Music: ' + e.message); }).finally(() => { if (mine === turn) busy = false; });
  }
  function tick() {
    const v = want(); if (!v && !ac) return; if (!ac) { if (!(navigator.userActivation ? navigator.userActivation.hasBeenActive : touched)) return; try { begin(); } catch { fails = 3; return; } }
    if (v !== level) { level = v; const t = ac.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(v, t, v ? .25 : .15); quiet = 0; }
    if (v) { if (ac.state !== 'running') ac.resume().catch(() => { }); else fill(); } else if (ac.state === 'running' && ++quiet > 4) ac.suspend().catch(() => { });
    const n = Menu.open && document.getElementById('nowplaying'); if (n && shown !== line()) { shown = line(); n.textContent = shown; }
  }
  /* browsers only let a page make sound after the player has clicked, tapped or pressed a key; Safari wants it asked for right then */
  let touched = false; for (const n of ['pointerup', 'keydown', 'click']) addEventListener(n, () => { touched = true; if (!ac || ac.state !== 'running') tick(); }, true);
  setInterval(tick, 250); document.addEventListener('visibilitychange', () => { tick(); if (document.hidden && ac) ac.suspend().catch(() => { }); });
  function skip(to = (queue.length ? queue[queue.length - 1].song : song) + 1) {
    /* from what is heard now, not from what is already waiting */
    if (ac) { const t = ac.currentTime, on = queue.filter(q => q.at <= t).pop(); if (on && arguments.length === 0) to = on.song + 1; for (const q of queue) { q.g.gain.setTargetAtTime(0, t, .12); try { q.src.stop(q.at > t ? t : t + .8); } catch { } } queue = []; due = t + .4; }
    turn++; busy = false; song = to % SONGS.length; part = 0; tick();
  }
  const line = () => !Snd.on ? 'All sound is off.' : !Audio3.get('play') ? 'Music is off.' : place() ? `Playing: ${label()}` : 'Music plays when you are in the hub.';

  /* ---------- the menu's Sound tab ---------- */
  const SLIDE = [['all', 'Overall volume', 'Music and effects together'], ['music', 'Music', 'The lofi tracks in the hub'], ['fx', 'Sound effects', 'Cases, minigames, coins, shots']], pct = v => Math.round(v * 100) + '%';
  Menu.tab({
    id: 'sound', name: 'Sound', at: 8,
    html() {
      shown = line(); return `<label class="tick"><input type="checkbox" data-menu="on"${Snd.on ? ' checked' : ''}>Sound on</label>${SLIDE.map(([k, n, d]) => { const v = pct(Audio3.get(k)); return `<div class="slide"><label for="vol-${k}">${n}<small>${d}</small></label><output for="vol-${k}">${v}</output><input type="range" id="vol-${k}" data-menu="${k}" min="0" max="100" step="5" value="${parseInt(v)}" aria-valuetext="${v}"></div>`; }).join('')}
      <h3>Hub music</h3><label class="tick"><input type="checkbox" data-menu="play"${Audio3.get('play') ? ' checked' : ''}>Play music in the hub</label><p class="fine" id="nowplaying" role="status">${shown}</p><div class="menuacts"><button data-menu="next">Next track</button></div><p class="fine">Saved in this browser.</p>`;
    },
    click(id) { if (id === 'next') skip(); },
    input(id, el) {
      if (id === 'on') { if (el.checked !== Snd.on) muteUI(Snd.toggle()); } else if (id === 'play') Audio3.set('play', el.checked);
      else { Audio3.set(id, el.value / 100); const v = pct(Audio3.get(id)); el.setAttribute('aria-valuetext', v); el.closest('.slide').querySelector('output').textContent = v; }
      tick();
    }
  });
  /* let go of the effects slider to hear how loud they are now */
  document.getElementById('menu').addEventListener('change', e => { if (/^vol-(fx|all)$/.test(e.target.id)) Snd.coin(1); });
  return { SONGS, FORM, render, length, skip, get state() { return { song, part, playing: ac && ac.state === 'running' && level > 0, name: label(), gain: out ? out.gain.value : 0, queued: queue.length, ctx: ac && ac.state, ahead: ac ? due - ac.currentTime : 0 }; } };
})();
