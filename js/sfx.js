/* CHIPTUNE.LAB — sound design: a small chip sound-effect synth and a library of 64 game sounds.
   Stand-alone: this file needs nothing else to play a sound in your own page.
     CL.SFX.play(audioContext, 'coin')                         by id
     CL.SFX.play(audioContext, definition, { pitch: 3 })       or a definition from sounds.json
   A sound is plain data: { id, name, cat, v: [voice, …] }. A voice:
     w   wave: sq (50 % pulse), p25, p12, saw, tri, sin, noise
     f   start frequency in Hz (for noise: playback rate, 1 = white, lower = rougher and darker)
     to  end frequency (glides over the voice, or over `gl` seconds)      steps  [[time, ratio], …] pitch jumps instead of a glide
     vib [rate Hz, depth in semitones]
     at  start offset · a attack · h hold · d decay (seconds) · v volume
     lp  [from, to] low-pass sweep in Hz · hp high-pass in Hz */
(function () {
  'use strict';
  const CL = window.CL = window.CL || {};
  const SR = 44100, TYPES = { sq: 'square', saw: 'sawtooth', tri: 'triangle', sin: 'sine' };
  const waves = new WeakMap(), noises = new WeakMap();
  function pulse(ctx, duty) {
    let m = waves.get(ctx); if (!m) waves.set(ctx, (m = {})); if (m[duty]) return m[duty];
    const n = 48, re = new Float32Array(n), im = new Float32Array(n); for (let k = 1; k < n; k++) im[k] = 2 / (k * Math.PI) * Math.sin(k * Math.PI * duty);
    return (m[duty] = ctx.createPeriodicWave(re, im, { disableNormalization: false }));
  }
  function noise(ctx) {
    let b = noises.get(ctx); if (b) return b; b = ctx.createBuffer(1, SR, SR); const d = b.getChannelData(0); let s = 0x2f6e2b1;
    for (let i = 0; i < d.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; d[i] = ((s >>> 0) / 4294967296) * 2 - 1; }
    noises.set(ctx, b); return b;
  }
  const P0 = { pitch: 1, len: 1, vol: 1 };
  function voice(ctx, o, t0, dest, P) {
    const nz = o.w === 'noise', t = t0 + (o.at || 0) * P.len, a = Math.max(.001, o.a || .002), h = (o.h || 0) * P.len, d = Math.max(.012, (o.d || .1) * P.len), end = t + a + h + d;
    const vol = (o.v == null ? .4 : o.v) * P.vol, g = ctx.createGain(); let src, fp;
    if (nz) { src = ctx.createBufferSource(); src.buffer = noise(ctx); src.loop = true; fp = src.playbackRate; }
    else { src = ctx.createOscillator(); if (o.w === 'p25' || o.w === 'p12') src.setPeriodicWave(pulse(ctx, o.w === 'p25' ? .25 : .125)); else src.type = TYPES[o.w] || 'square'; fp = src.frequency; }
    const k = nz ? Math.pow(P.pitch, .5) : P.pitch, f0 = Math.max(nz ? .02 : 20, (o.f || (nz ? 1 : 440)) * k);
    fp.setValueAtTime(f0, t);
    if (o.steps) for (const st of o.steps) fp.setValueAtTime(f0 * st[1], t + st[0] * P.len);
    else if (o.to) fp.exponentialRampToValueAtTime(Math.max(nz ? .02 : 20, o.to * k), t + (o.gl ? o.gl * P.len : a + h + d));
    if (o.vib && src.detune) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = o.vib[0]; lg.gain.value = o.vib[1] * 100; l.connect(lg); lg.connect(src.detune); l.start(t); l.stop(end + .03); }
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); if (h > 0) g.gain.setValueAtTime(vol, t + a + h); g.gain.exponentialRampToValueAtTime(.0001, end);
    let node = src;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = o.q || .8; f.frequency.setValueAtTime(o.lp[0], t); if (o.lp[1] && o.lp[1] !== o.lp[0]) f.frequency.exponentialRampToValueAtTime(o.lp[1], end); node.connect(f); node = f; }
    if (o.hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = o.hp; node.connect(f); node = f; }
    node.connect(g); g.connect(dest); src.start(t); src.stop(end + .03);
    return end - t0;
  }

  /* ───────── library ───────── */
  const hz = m => +(440 * Math.pow(2, (m - 69) / 12)).toFixed(2);
  /* a run of notes: [midi, start, length] or just midi numbers spaced by `step` */
  const seq = (w, notes, step, o) => { o = o || {}; let t = o.at || 0; return notes.map((n, i) => { const m = Array.isArray(n) ? n[0] : n, at = Array.isArray(n) && n[1] != null ? n[1] + (o.at || 0) : t, len = Array.isArray(n) && n[2] != null ? n[2] : (i === notes.length - 1 && o.last ? o.last : step); t = at + step; return Object.assign({ w, f: hz(m), at: +at.toFixed(3), h: +(len * .55).toFixed(3), d: +(len * .6).toFixed(3), v: o.v == null ? .3 : o.v }, o.x || {}); }); };
  const S = (id, name, cat, v) => ({ id, name, cat, v });
  const LIB = [
    /* UI */
    S('click', 'Click', 'ui', [{ w: 'sq', f: 1200, d: .03, v: .3 }]),
    S('tick', 'Tick', 'ui', [{ w: 'noise', f: 1.6, hp: 4000, d: .02, v: .3 }]),
    S('hover', 'Hover', 'ui', [{ w: 'sin', f: 880, to: 1175, d: .06, v: .3 }]),
    S('select', 'Select', 'ui', [{ w: 'p25', f: 660, steps: [[.045, 1.5]], h: .04, d: .08, v: .3 }]),
    S('confirm', 'Confirm', 'ui', seq('p25', [76, 83], .07, { last: .2 })),
    S('cancel', 'Cancel', 'ui', seq('p25', [71, 64], .07, { last: .18 })),
    S('error', 'Error', 'ui', [{ w: 'sq', f: 150, h: .05, d: .06, v: .4, lp: [1200, 1200] }, { w: 'sq', f: 150, at: .13, h: .07, d: .08, v: .4, lp: [1200, 1200] }]),
    S('type', 'Type', 'ui', [{ w: 'p12', f: 1800, d: .016, v: .24 }, { w: 'noise', f: 1.4, hp: 5000, d: .012, v: .12 }]),
    /* pickups */
    S('coin', 'Coin', 'pickup', [{ w: 'sq', f: hz(83), steps: [[.07, 1.3348]], h: .1, d: .36, v: .34 }]),
    S('gem', 'Gem', 'pickup', seq('tri', [84, 88, 91, 96], .04, { last: .3, v: .34 }).concat(seq('p12', [96, 100, 103, 108], .04, { last: .2, v: .1 }))),
    S('key', 'Key', 'pickup', seq('p25', [79, 84], .08, { last: .22 }).concat([{ w: 'sin', f: 3136, at: .08, d: .25, v: .12 }])),
    S('heart', 'Heart', 'pickup', [{ w: 'sin', f: 523, to: 1046, gl: .16, h: .12, d: .26, v: .4, vib: [9, .25] }, { w: 'tri', f: 1046, to: 2093, gl: .16, at: .02, h: .1, d: .2, v: .12 }]),
    S('ring', 'Ring', 'pickup', [{ w: 'sin', f: 1568, d: .5, v: .26 }, { w: 'sin', f: 2349, d: .38, v: .16 }, { w: 'p12', f: 3136, d: .05, v: .08 }]),
    S('star', 'Star', 'pickup', seq('p25', [72, 74, 76, 79, 81, 84], .035, { last: .28 })),
    S('oneup', 'Extra life', 'pickup', seq('sq', [74, 78, 81, 86, 90], .075, { last: .32, v: .28 })),
    S('chest', 'Chest', 'pickup', [{ w: 'noise', f: .5, lp: [600, 300], d: .08, v: .5 }].concat(seq('p25', [72, 77, 81, 84], .06, { at: .1, last: .3 }))),
    /* movement */
    S('jump', 'Jump', 'move', [{ w: 'p25', f: 230, to: 690, h: .03, d: .15, v: .36 }]),
    S('djump', 'Double jump', 'move', [{ w: 'p25', f: 340, to: 1020, h: .02, d: .12, v: .34 }, { w: 'p12', f: 680, to: 2040, at: .03, d: .1, v: .12 }]),
    S('land', 'Land', 'move', [{ w: 'noise', f: .5, lp: [900, 200], d: .09, v: .5 }, { w: 'sin', f: 110, to: 60, d: .1, v: .5 }]),
    S('dash', 'Dash', 'move', [{ w: 'noise', f: 1, hp: 700, lp: [6500, 800], a: .012, d: .19, v: .4 }]),
    S('step', 'Step', 'move', [{ w: 'noise', f: .7, lp: [1500, 900], d: .035, v: .32 }]),
    S('swim', 'Swim', 'move', [{ w: 'sin', f: 300, to: 540, d: .2, v: .4, vib: [18, 1.4] }]),
    S('climb', 'Climb', 'move', [{ w: 'p12', f: 400, steps: [[.05, 1.26]], h: .04, d: .07, v: .3 }]),
    S('slide', 'Slide', 'move', [{ w: 'noise', f: .9, lp: [3200, 500], h: .14, d: .2, v: .34 }, { w: 'saw', f: 180, to: 90, h: .1, d: .2, v: .14, lp: [900, 400] }]),
    /* weapons */
    S('laser', 'Laser', 'weapon', [{ w: 'p25', f: 1400, to: 180, h: .02, d: .22, v: .34 }]),
    S('blaster', 'Blaster', 'weapon', [{ w: 'sq', f: 900, to: 120, d: .13, v: .36 }, { w: 'noise', f: 1.2, hp: 1500, d: .05, v: .24 }]),
    S('charge', 'Charge shot', 'weapon', [{ w: 'saw', f: 110, to: 880, a: .3, h: .12, d: .06, v: .22, lp: [700, 5000] }, { w: 'sq', f: 1300, to: 200, at: .46, d: .26, v: .4 }, { w: 'noise', f: 1, at: .46, lp: [6000, 700], d: .2, v: .3 }]),
    S('sword', 'Sword', 'weapon', [{ w: 'noise', f: 1.4, hp: 2000, lp: [9000, 1500], a: .006, d: .15, v: .44 }]),
    S('bow', 'Bow', 'weapon', [{ w: 'tri', f: 700, to: 350, d: .07, v: .4 }, { w: 'noise', f: 1.3, hp: 3000, a: .004, d: .11, v: .22 }]),
    S('throw', 'Throw', 'weapon', [{ w: 'sin', f: 560, to: 210, h: .1, d: .26, v: .36, vib: [14, .5] }]),
    S('reload', 'Reload', 'weapon', [{ w: 'noise', f: 1.3, hp: 2500, d: .022, v: .4 }, { w: 'sq', f: 300, at: .09, d: .035, v: .3 }, { w: 'noise', f: .9, at: .17, lp: [3000, 1200], d: .04, v: .44 }]),
    S('missile', 'Missile', 'weapon', [{ w: 'noise', f: .6, lp: [400, 3200], a: .22, h: .1, d: .32, v: .44 }, { w: 'saw', f: 80, to: 170, a: .1, h: .2, d: .3, v: .2, lp: [600, 1500] }]),
    /* impacts */
    S('hit', 'Hit', 'impact', [{ w: 'noise', f: 1, lp: [4200, 600], d: .1, v: .5 }, { w: 'sq', f: 190, to: 70, d: .1, v: .36 }]),
    S('hurt', 'Hurt', 'impact', [{ w: 'p25', f: 440, to: 140, h: .05, d: .24, v: .38, vib: [30, 1.6] }]),
    S('explosion', 'Explosion', 'impact', [{ w: 'noise', f: .45, lp: [3200, 150], h: .05, d: .7, v: .62 }, { w: 'sin', f: 92, to: 30, d: .5, v: .5 }]),
    S('bigboom', 'Big explosion', 'impact', [{ w: 'noise', f: .28, lp: [2400, 80], h: .15, d: 1.3, v: .6 }, { w: 'noise', f: .5, at: .12, lp: [1500, 120], d: .6, v: .34 }, { w: 'sin', f: 72, to: 22, h: .1, d: 1, v: .5 }]),
    S('crash', 'Crash', 'impact', [{ w: 'noise', f: 1.25, hp: 1500, d: .36, v: .4 }, { w: 'noise', f: .5, lp: [1300, 400], d: .25, v: .44 }]),
    S('break', 'Break', 'impact', [0, .05, .11].map((at, i) => ({ w: 'noise', f: 1.1 - i * .2, hp: 900, at, d: .045, v: .4 })).concat([0, .05, .11].map((at, i) => ({ w: 'sq', f: 900 - i * 200, at, d: .03, v: .2 })))),
    S('stomp', 'Stomp', 'impact', [{ w: 'sin', f: 165, to: 45, d: .17, v: .7 }, { w: 'noise', f: .5, lp: [750, 300], d: .06, v: .4 }]),
    S('block', 'Block', 'impact', [{ w: 'sq', f: 1800, d: .12, v: .2 }, { w: 'sq', f: 2710, d: .1, v: .15 }, { w: 'noise', f: 1.5, hp: 5000, d: .03, v: .3 }]),
    /* power */
    S('powerup', 'Power-up', 'power', seq('p25', [72, 76, 79, 74, 78, 81, 76, 80, 83, 88], .05, { last: .3, v: .28 })),
    S('levelup', 'Level up', 'power', seq('sq', [72, 76, 79], .1, { v: .26 }).concat([84, 88, 91].map((m, i) => ({ w: i ? 'p25' : 'sq', f: hz(m), at: .3, h: .2, d: .45, v: .2 })))),
    S('shield', 'Shield on', 'power', [{ w: 'sin', f: 300, to: 900, gl: .35, h: .25, d: .3, v: .34, vib: [12, .4] }, { w: 'noise', f: 1.5, hp: 6000, a: .1, d: .35, v: .09 }]),
    S('speed', 'Speed boost', 'power', [{ w: 'saw', f: 200, to: 1600, h: .12, d: .2, v: .26, lp: [800, 6000] }, { w: 'p12', f: 400, to: 3200, at: .04, h: .1, d: .18, v: .1 }]),
    S('magic', 'Magic', 'power', seq('tri', [88, 95, 91, 98, 95, 100], .045, { last: .35, v: .3, x: { vib: [10, .2] } }).concat([{ w: 'noise', f: 1.6, hp: 7000, a: .05, d: .4, v: .06 }])),
    S('heal', 'Heal', 'power', [{ w: 'sin', f: 523, to: 1046, gl: .45, a: .04, h: .3, d: .45, v: .32 }, { w: 'sin', f: 784, to: 1568, gl: .45, at: .08, a: .04, h: .25, d: .45, v: .2 }]),
    S('warp', 'Warp', 'power', [{ w: 'saw', f: 150, to: 2400, h: .22, d: .16, v: .26, lp: [500, 7000], vib: [22, .6] }, { w: 'sq', f: 2400, to: 300, at: .36, d: .2, v: .2 }]),
    S('transform', 'Transform', 'power', seq('p12', [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72], .03, { v: .26 }).concat([{ w: 'sin', f: 125, to: 50, at: .39, d: .4, v: .5 }, { w: 'noise', f: .6, at: .39, lp: [2500, 300], d: .3, v: .3 }])),
    /* alerts */
    S('alarm', 'Alarm', 'alert', seq('sq', [81, 76, 81, 76, 81, 76], .12, { v: .28 })),
    S('lowhp', 'Low health', 'alert', [0, .19].map(at => ({ w: 'sq', f: 220, at, h: .05, d: .07, v: .4, lp: [900, 900] }))),
    S('countdown', 'Countdown', 'alert', [0, .33, .66].map(at => ({ w: 'sin', f: 880, at, h: .05, d: .09, v: .36 })).concat([{ w: 'sin', f: 1320, at: 1, h: .2, d: .3, v: .4 }])),
    S('timeup', 'Time up', 'alert', seq('sq', [79, 76, 72, 67], .16, { last: .5, v: .28 })),
    S('siren', 'Siren', 'alert', [0, .5].flatMap(at => [{ w: 'saw', f: 400, to: 640, at, h: .15, d: .1, v: .24, lp: [2500, 2500] }, { w: 'saw', f: 640, to: 400, at: at + .25, h: .15, d: .1, v: .24, lp: [2500, 2500] }])),
    S('radar', 'Radar', 'alert', [[0, .4], [.25, .15], [.5, .06]].map(([at, v]) => ({ w: 'sin', f: 1500, at, d: .3, v }))),
    S('message', 'Message', 'alert', seq('p25', [81, 88], .07, { v: .28 }).concat(seq('p25', [81, 88], .07, { at: .22, last: .2, v: .28 }))),
    S('ghost', 'Ghost', 'alert', [{ w: 'sin', f: 500, to: 250, a: .1, h: .3, d: .6, v: .3, vib: [6, 1.4] }, { w: 'tri', f: 250, to: 125, a: .1, h: .3, d: .6, v: .16, vib: [6, 1.4] }]),
    /* stingers: short original jingles */
    S('win', 'Win', 'stinger', seq('sq', [[72, 0, .1], [76, .1, .1], [79, .2, .1], [84, .3, .12], [79, .47, .1], [84, .58, .5]], .1, { v: .26 }).concat(seq('tri', [[48, 0, .28], [55, .3, .25], [60, .58, .5]], .1, { v: .3 }))),
    S('gameover', 'Game over', 'stinger', seq('p25', [[76, 0, .18], [74, .18, .18], [72, .36, .18], [69, .54, .18], [64, .72, .7]], .18, { v: .28, x: { vib: [5, .15] } }).concat(seq('tri', [[45, 0, .5], [40, .72, .7]], .1, { v: .3 }))),
    S('clear', 'Stage clear', 'stinger', seq('sq', [67, 72, 76, 79, 84, 88], .08, { v: .24 }).concat([79, 84, 88].map((m, i) => ({ w: i ? 'p25' : 'sq', f: hz(m), at: .5, h: .25, d: .5, v: .18 }))).concat([{ w: 'tri', f: hz(48), at: .5, h: .25, d: .5, v: .3 }])),
    S('secret', 'Secret', 'stinger', seq('tri', [81, 83, 86, 90, 93], .1, { last: .5, v: .32 }).concat(seq('sin', [93, 95, 98, 102, 105], .1, { last: .4, v: .1 }))),
    S('start', 'Start', 'stinger', seq('sq', [[76, 0, .07], [76, .09, .07], [83, .18, .4]], .1, { v: .28 }).concat([{ w: 'noise', f: 1, at: .18, lp: [5000, 800], d: .12, v: .3 }])),
    S('pause', 'Pause', 'stinger', seq('sq', [88, 84, 88, 84], .06, { last: .14, v: .22 })),
    S('bonus', 'Bonus', 'stinger', seq('p25', [84, 79, 84, 88, 91, 96], .06, { last: .3, v: .28 })),
    S('record', 'New record', 'stinger', [0, .15, .3].flatMap(at => [72, 76, 79].map((m, i) => ({ w: i ? 'p25' : 'sq', f: hz(m), at, h: .05, d: .08, v: .16 }))).concat(seq('p25', [84, 86, 88, 91, 93, 96], .05, { at: .45, last: .45, v: .26 })))
  ];
  /* level trim, measured on the rendered sounds so they all peak around the same level */
  const TRIM = { click: 1.61, tick: 1.12, hover: 1.50, select: 1.73, confirm: 1.73, cancel: 1.50, error: 0.94, type: 3.00, coin: 1.76, gem: 1.58, key: 1.71, heart: 1.15, ring: 1.50, star: 2.14, oneup: 2.14, chest: 2.14, jump: 1.67, djump: 1.76, land: 1.05, dash: 1.28, step: 5.00, swim: 1.54, climb: 2.07, slide: 1.62, laser: 2.31, blaster: 1.20, charge: 1.00, sword: 1.22, bow: 1.30, throw: 1.67, reload: 1.62, missile: 1.46, hit: 0.98, hurt: 1.58, explosion: 0.58, bigboom: 0.53, crash: 1.15, break: 1.09, stomp: 0.86, block: 0.87, powerup: 2.31, levelup: 1.28, shield: 1.36, speed: 1.71, magic: 1.82, heal: 1.15, warp: 2.31, transform: 0.94, alarm: 2.14, lowhp: 1.25, countdown: 1.50, timeup: 2.14, siren: 2.31, radar: 1.50, message: 2.61, ghost: 1.58, win: 1.09, gameover: 1.03, clear: 0.85, secret: 1.46, start: 1.20, pause: 2.73, bonus: 2.61, record: 1.50 };
  for (const s of LIB) { const k = TRIM[s.id] || 1; for (const v of s.v) v.v = +((v.v == null ? .4 : v.v) * k).toFixed(3); }
  const CATS = { ui: 'Interface', pickup: 'Pickups', move: 'Movement', weapon: 'Weapons', impact: 'Impacts', power: 'Power-ups', alert: 'Alerts', stinger: 'Stingers' };
  const COLORS = { ui: '#59e0ff', pickup: '#ffb54d', move: '#6fe0a8', weapon: '#ff4d7e', impact: '#ff7a59', power: '#c59bff', alert: '#ffe066', stinger: '#8fb4ff' };

  const X = CL.SFX = { LIB, CATS, COLORS, SR };
  X.find = id => LIB.find(s => s.id === id);
  const defOf = d => (typeof d === 'string' ? X.find(d) : d);
  const par = o => ({ pitch: Math.pow(2, ((o && o.pitch) || 0) / 12), len: (o && o.len) || 1, vol: o && o.vol != null ? o.vol : 1 });
  X.dur = function (d, o) { d = defOf(d); const P = par(o); let m = 0; for (const v of d.v) m = Math.max(m, (v.at || 0) * P.len + Math.max(.001, v.a || .002) + (v.h || 0) * P.len + Math.max(.012, (v.d || .1) * P.len)); return m; };
  /* play now (or at o.when) on any AudioContext; o: { when, dest, pitch (semitones), len (×), vol } → duration in seconds */
  X.play = function (ctx, d, o) { d = defOf(d); if (!d) return 0; o = o || {}; const P = par(o), t0 = o.when == null ? ctx.currentTime + .005 : o.when, out = ctx.createGain(); out.gain.value = 1; out.connect(o.dest || ctx.destination); let m = 0; for (const v of d.v) m = Math.max(m, voice(ctx, v, t0, out, P)); return m; };
  /* render to a mono AudioBuffer */
  X.render = function (d, o) { d = defOf(d); const n = Math.ceil(SR * (X.dur(d, o) + .06)), ctx = new OfflineAudioContext(1, n, SR); X.play(ctx, d, Object.assign({}, o, { when: 0, dest: ctx.destination })); return ctx.startRendering(); };
  /* bake a pitch and length change into a new definition */
  X.tweak = function (d, o) { d = defOf(d); const P = par(o), r = x => +x.toFixed(4); return { id: d.id, name: d.name, cat: d.cat, v: d.v.map(v => { const n = Object.assign({}, v), nz = v.w === 'noise', k = nz ? Math.pow(P.pitch, .5) : P.pitch; if (n.f) n.f = r(n.f * k); if (n.to) n.to = r(n.to * k); ['at', 'h', 'd', 'gl'].forEach(key => { if (n[key]) n[key] = r(n[key] * P.len); }); if (n.steps) n.steps = n.steps.map(s => [r(s[0] * P.len), s[1]]); if (n.v != null) n.v = r(n.v * P.vol); return n; }) }; };
  /* a close cousin of a sound: same gesture, other pitch, pace and colour. Same seed, same result. */
  X.mutate = function (d, seed, amount) {
    d = defOf(d); let s = (seed | 0) || 1; const R = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }, am = amount == null ? 1 : amount, sp = (x, k) => x * Math.pow(2, (R() * 2 - 1) * k * am);
    const pitch = Math.pow(2, Math.round((R() * 2 - 1) * 5 * am) / 12), len = sp(1, .45), WS = ['sq', 'p25', 'p12', 'tri'], r = x => +x.toFixed(4);
    return { id: d.id + '-' + ((seed >>> 0) % 1000), name: d.name + ' ' + ((seed >>> 0) % 1000), cat: d.cat, from: d.id, v: d.v.map(v => { const n = Object.assign({}, v), nz = v.w === 'noise';
      if (n.f) n.f = r(n.f * (nz ? Math.pow(pitch, .5) : pitch)); if (n.to) n.to = r(sp(n.to * (nz ? Math.pow(pitch, .5) : pitch), .25));
      ['at', 'h', 'gl'].forEach(key => { if (n[key]) n[key] = r(n[key] * len); }); if (n.d) n.d = r(sp(n.d * len, .2)); if (n.steps) n.steps = n.steps.map(st => [r(st[0] * len), st[1]]);
      if (!nz && WS.includes(n.w) && R() < .5 * am) n.w = WS[Math.floor(R() * WS.length)]; if (n.lp) n.lp = [Math.round(sp(n.lp[0], .4)), Math.round(sp(n.lp[1], .4))]; if (n.vib) n.vib = [r(sp(n.vib[0], .4)), r(sp(n.vib[1], .4))]; return n; }) };
  };
})();
