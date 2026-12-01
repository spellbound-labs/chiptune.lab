/* CHIPTUNE.LAB — audio engine: chip voices, drum kits, mix graph, scheduler, offline render, WAV / MIDI / ZIP writers */
(function () {
  'use strict';
  const CL = (window.CL = window.CL || {});
  const mtof = (CL.mtof = (m) => 440 * Math.pow(2, (m - 69) / 12));
  const clamp = (CL.clamp = (v, a, b) => (v < a ? a : v > b ? b : v));

  CL.DRUMS = [
    { p: 49, n: 'Crash' }, { p: 46, n: 'Open hat' }, { p: 42, n: 'Hat' }, { p: 39, n: 'Clap' },
    { p: 38, n: 'Snare' }, { p: 37, n: 'Blip' }, { p: 45, n: 'Tom hi' }, { p: 41, n: 'Tom lo' }, { p: 36, n: 'Kick' },
  ];

  CL.INST_DEF = {
    wave: 'pulse', duty: 0.5, duty2: 0, dutyT: 0.05, oct: 0, det: 0, gain: 1,
    a: 0.002, d: 0.09, s: 0.65, r: 0.06,
    vib: 0, vibRate: 6, vibDelay: 0.14, glide: 0, pe: 0, pt: 0.05,
    arp: [], arpHz: 30,
    fmRatio: 2, fmIndex: 2, fmDecay: 0.2, fmSus: 0.3,
    kit: 'nes',
  };

  /* 32-step, 4-bit wavetables (Game Boy / N163 style) */
  const tri32 = []; for (let i = 0; i < 32; i++) tri32.push(i < 16 ? 15 - i : i - 16);
  CL.WT = {
    tri: tri32,
    organ: [8, 12, 15, 13, 10, 12, 14, 11, 7, 9, 12, 10, 6, 4, 7, 9, 8, 6, 3, 5, 8, 6, 2, 4, 5, 2, 0, 1, 4, 2, 0, 3],
    bell: [8, 15, 12, 4, 0, 6, 13, 15, 9, 2, 1, 7, 12, 11, 6, 3, 5, 9, 11, 8, 4, 3, 6, 10, 10, 7, 4, 5, 8, 9, 7, 6],
    vox: [7, 10, 13, 15, 15, 14, 11, 8, 6, 5, 6, 8, 9, 9, 7, 5, 3, 2, 3, 5, 7, 8, 7, 5, 3, 1, 0, 0, 1, 3, 5, 6],
    reed: [15, 15, 15, 14, 12, 8, 4, 2, 1, 1, 2, 4, 7, 9, 10, 10, 9, 7, 5, 4, 4, 5, 7, 9, 10, 9, 7, 4, 2, 4, 9, 13],
  };
  CL.WAVES = [
    ['pulse', 'Pulse'], ['tri', 'Triangle (NES)'], ['saw', 'Saw'], ['sine', 'Sine'], ['fm', 'FM 2-op'],
    ['organ', 'Wavetable · organ'], ['bell', 'Wavetable · bell'], ['vox', 'Wavetable · vox'], ['reed', 'Wavetable · reed'], ['noise', 'Noise'],
  ];

  CL.INSTRUMENTS = {
    'Square Lead': { wave: 'pulse', duty: 0.5, a: 0.002, d: 0.1, s: 0.7, r: 0.06, vib: 16, vibRate: 6, vibDelay: 0.16 },
    'Thin Lead': { wave: 'pulse', duty: 0.25, a: 0.002, d: 0.1, s: 0.7, r: 0.06, vib: 14, vibRate: 6.5, vibDelay: 0.14 },
    'Morph Lead': { wave: 'pulse', duty: 0.125, duty2: 0.5, dutyT: 0.05, a: 0.002, d: 0.12, s: 0.7, r: 0.07, vib: 18, vibRate: 6, vibDelay: 0.18 },
    'Nasal Pulse': { wave: 'pulse', duty: 0.125, a: 0.002, d: 0.08, s: 0.6, r: 0.05 },
    'Pluck': { wave: 'pulse', duty: 0.25, a: 0.001, d: 0.11, s: 0, r: 0.05 },
    'Soft Square': { wave: 'pulse', duty: 0.5, a: 0.02, d: 0.2, s: 0.5, r: 0.12, gain: 0.8 },
    'Chord Arp': { wave: 'pulse', duty: 0.5, a: 0.001, d: 0.16, s: 0.35, r: 0.06, arp: [0, 4, 7], arpHz: 30 },
    'Tri Bass': { wave: 'tri', a: 0.001, d: 0.05, s: 1, r: 0.03, gain: 1.15 },
    'Pulse Bass': { wave: 'pulse', duty: 0.25, a: 0.001, d: 0.09, s: 0.45, r: 0.04, gain: 1.1 },
    'Sub Bass': { wave: 'sine', a: 0.004, d: 0.1, s: 0.9, r: 0.05, gain: 1.3 },
    'Kick Bass': { wave: 'tri', a: 0.001, d: 0.1, s: 0.8, r: 0.04, pe: 12, pt: 0.03, gain: 1.2 },
    'Saw Lead': { wave: 'saw', a: 0.004, d: 0.12, s: 0.7, r: 0.09, vib: 16, vibRate: 5.8, vibDelay: 0.18, gain: 1 },
    'Glide Lead': { wave: 'saw', a: 0.004, d: 0.12, s: 0.75, r: 0.09, glide: 0.06, vib: 14, vibRate: 5.5, vibDelay: 0.2, gain: 1 },
    'FM Bell': { wave: 'fm', fmRatio: 3.5, fmIndex: 3, fmDecay: 0.35, fmSus: 0.05, a: 0.001, d: 0.5, s: 0, r: 0.25 },
    'FM E-Piano': { wave: 'fm', fmRatio: 1, fmIndex: 1.6, fmDecay: 0.3, fmSus: 0.15, a: 0.002, d: 0.45, s: 0.25, r: 0.14 },
    'FM Brass': { wave: 'fm', fmRatio: 1, fmIndex: 2.6, fmDecay: 0.25, fmSus: 0.6, a: 0.025, d: 0.15, s: 0.8, r: 0.08, vib: 10, vibDelay: 0.2 },
    'FM Bass': { wave: 'fm', fmRatio: 1, fmIndex: 3.2, fmDecay: 0.1, fmSus: 0.2, a: 0.001, d: 0.14, s: 0.6, r: 0.05, gain: 1.1 },
    'FM Mallet': { wave: 'fm', fmRatio: 4, fmIndex: 1.8, fmDecay: 0.08, fmSus: 0, a: 0.001, d: 0.22, s: 0, r: 0.1 },
    'Soft Pad': { wave: 'saw', a: 0.12, d: 0.3, s: 0.7, r: 0.3, gain: 0.42, det: 6 },
    'Glass Pad': { wave: 'fm', fmRatio: 2, fmIndex: 0.8, fmDecay: 0.6, fmSus: 0.5, a: 0.1, d: 0.4, s: 0.7, r: 0.35, gain: 0.6 },
    'Flute': { wave: 'sine', a: 0.03, d: 0.1, s: 0.85, r: 0.1, vib: 20, vibRate: 5.5, vibDelay: 0.12, gain: 1.1 },
    'Organ': { wave: 'organ', a: 0.004, d: 0.05, s: 0.9, r: 0.05, gain: 0.9 },
    'Chip Vox': { wave: 'vox', a: 0.01, d: 0.1, s: 0.8, r: 0.08, vib: 14, vibDelay: 0.15 },
    'Reed': { wave: 'reed', a: 0.006, d: 0.1, s: 0.75, r: 0.07, vib: 10 },
    'Music Box': { wave: 'bell', a: 0.001, d: 0.3, s: 0, r: 0.18 },
    'Laser': { wave: 'pulse', duty: 0.5, a: 0.001, d: 0.12, s: 0, r: 0.04, pe: 24, pt: 0.1 },
    'Noise Sweep': { wave: 'noise', a: 0.001, d: 0.2, s: 0, r: 0.1 },
    'Kit · NES': { kit: 'nes' }, 'Kit · Handheld': { kit: 'gb' }, 'Kit · 16-bit': { kit: '16bit' }, 'Kit · Lo-fi': { kit: 'lofi' },
  };
  CL.makeInst = (name) => Object.assign({}, CL.INST_DEF, JSON.parse(JSON.stringify(CL.INSTRUMENTS[name] || {})), { preset: name });

  const KITS = {
    nes: { kw: 'tri', kf: [165, 42], ks: 0.07, kd: 0.17, sn: 11000, sd: 0.12, st: 200, hc: 44000, hd: 0.03, hs: false, cd: 0.6, v: 1 },
    gb: { kw: 'pulse', kf: [220, 46], ks: 0.05, kd: 0.12, sn: 7000, sd: 0.09, st: 0, hc: 60000, hd: 0.022, hs: true, cd: 0.4, v: 0.9 },
    '16bit': { kw: 'sine', kf: [190, 44], ks: 0.09, kd: 0.3, sn: 15000, sd: 0.2, st: 230, hc: 48000, hd: 0.04, hs: false, cd: 1.2, v: 0.85 },
    lofi: { kw: 'tri', kf: [130, 38], ks: 0.1, kd: 0.22, sn: 5000, sd: 0.15, st: 170, hc: 16000, hd: 0.035, hs: false, cd: 0.5, v: 1 },
  };

  /* ---------- wave + noise caches (per AudioContext) ---------- */
  const waveCache = new WeakMap();
  function getWave(ctx, wave, duty) {
    let m = waveCache.get(ctx); if (!m) waveCache.set(ctx, (m = new Map()));
    const key = wave === 'pulse' ? 'p' + Math.round(duty * 1000) : wave;
    let w = m.get(key); if (w) return w;
    const N = 96, re = new Float32Array(N), im = new Float32Array(N);
    if (wave === 'pulse') {
      for (let n = 1; n < N; n++) {
        re[n] = (2 * Math.sin(2 * Math.PI * n * duty)) / (Math.PI * n);
        im[n] = (2 * (1 - Math.cos(2 * Math.PI * n * duty))) / (Math.PI * n);
      }
    } else {
      const tb = CL.WT[wave] || CL.WT.tri, L = tb.length;
      for (let n = 1; n < N; n++) {
        let a = 0, b = 0;
        for (let k = 0; k < L; k++) {
          const v = tb[k] / 7.5 - 1, ph = (2 * Math.PI * n * (k + 0.5)) / L;
          a += v * Math.cos(ph); b += v * Math.sin(ph);
        }
        const sinc = Math.sin((Math.PI * n) / L) / ((Math.PI * n) / L); // sample-and-hold steps
        re[n] = ((2 * a) / L) * sinc; im[n] = ((2 * b) / L) * sinc;
      }
    }
    w = ctx.createPeriodicWave(re, im); m.set(key, w); return w;
  }
  const noiseCache = new WeakMap();
  function getNoise(ctx, short) {
    let m = noiseCache.get(ctx); if (!m) noiseCache.set(ctx, (m = {}));
    const key = short ? 's' : 'l'; if (m[key]) return m[key];
    const len = short ? 93 * 16 : 32767, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    let r = 1;
    for (let i = 0; i < len; i++) {
      const bit = (r ^ (r >> (short ? 6 : 1))) & 1; r = (r >> 1) | (bit << 14);
      d[i] = r & 1 ? 1 : -1;
    }
    return (m[key] = buf);
  }
  function mkOsc(ctx, wave, duty) {
    const o = ctx.createOscillator();
    if (wave === 'saw') o.type = 'sawtooth';
    else if (wave === 'sine' || wave === 'fm') o.type = 'sine';
    else o.setPeriodicWave(getWave(ctx, wave, duty || 0.5));
    return o;
  }

  /* ---------- mix graph ---------- */
  CL.buildGraph = function (ctx, song, dest) {
    const g = { ctx, bus: {}, dest };
    g.sum = ctx.createGain(); g.shaper = ctx.createWaveShaper(); g.lp = ctx.createBiquadFilter(); g.lp.type = 'lowpass';
    g.comp = ctx.createDynamicsCompressor(); g.comp.threshold.value = -9; g.comp.knee.value = 6; g.comp.ratio.value = 10;
    g.comp.attack.value = 0.003; g.comp.release.value = 0.12;
    g.master = ctx.createGain(); g.clip = ctx.createWaveShaper();
    { const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x); c[i] = Math.sign(x) * (a <= 0.8 ? a : 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2)); } g.clip.curve = c; }
    g.echoIn = ctx.createGain(); g.delay = ctx.createDelay(2); g.dlp = ctx.createBiquadFilter(); g.dlp.type = 'lowpass'; g.dlp.frequency.value = 3800;
    g.fb = ctx.createGain(); g.wet = ctx.createGain();
    g.sum.connect(g.shaper); g.shaper.connect(g.lp); g.lp.connect(g.comp); g.comp.connect(g.master); g.master.connect(g.clip); g.clip.connect(dest);
    g.echoIn.connect(g.delay); g.delay.connect(g.dlp); g.dlp.connect(g.wet); g.wet.connect(g.sum); g.dlp.connect(g.fb); g.fb.connect(g.delay);
    CL.syncGraph(g, song, true);
    return g;
  };
  CL.syncGraph = function (g, song, now) {
    const ctx = g.ctx, t = ctx.currentTime, fx = song.fx || {};
    const set = (p, v) => { if (now) p.value = v; else p.setTargetAtTime(v, t, 0.02); };
    const bits = fx.bits || 16;
    if (bits >= 16) g.shaper.curve = null;
    else if (g._bits !== bits) {
      const n = 4096, c = new Float32Array(n), L = Math.pow(2, bits - 1);
      for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.round(x * L) / L; }
      g.shaper.curve = c;
    }
    g._bits = bits;
    set(g.lp.frequency, fx.lp || 18000);
    set(g.master.gain, fx.vol == null ? 0.9 : fx.vol);
    set(g.wet.gain, fx.echo || 0);
    set(g.fb.gain, clamp(fx.echoFb == null ? 0.35 : fx.echoFb, 0, 0.85));
    set(g.delay.delayTime, clamp((fx.echoTime || 3) * (60 / song.bpm / 4), 0.01, 1.9));
    const solo = song.tracks.some((tr) => tr.solo);
    const seen = {};
    for (const tr of song.tracks) {
      seen[tr.id] = 1;
      let b = g.bus[tr.id];
      if (!b) {
        b = g.bus[tr.id] = { inp: ctx.createGain(), vol: ctx.createGain(), send: ctx.createGain() };
        b.pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        b.inp.connect(b.vol);
        if (b.pan) { b.vol.connect(b.pan); b.pan.connect(g.sum); } else b.vol.connect(g.sum);
        b.vol.connect(b.send); b.send.connect(g.echoIn);
      }
      const on = !tr.mute && (!solo || tr.solo);
      set(b.vol.gain, on ? (tr.vol == null ? 0.8 : tr.vol) : 0);
      if (b.pan) set(b.pan.pan, tr.pan || 0);
      set(b.send.gain, tr.send || 0);
    }
    for (const id in g.bus) if (!seen[id]) { try { g.bus[id].vol.disconnect(); } catch (e) {} delete g.bus[id]; }
  };

  /* ---------- voices ---------- */
  function schedPitch(param, f, t, dur, inst, offs, prevF) {
    if (offs && offs.length > 1) {
      const tick = 1 / clamp(inst.arpHz || 30, 4, 60), end = t + dur + (inst.r || 0.05);
      for (let k = 0, tt = t; tt < end && k < 400; k++, tt += tick) param.setValueAtTime(f * Math.pow(2, offs[k % offs.length] / 12), tt);
    } else if (inst.pe) {
      param.setValueAtTime(f * Math.pow(2, inst.pe / 12), t);
      param.exponentialRampToValueAtTime(f, t + Math.max(0.005, inst.pt || 0.05));
    } else if (inst.glide > 0 && prevF && prevF !== f) {
      param.setValueAtTime(prevF, t); param.exponentialRampToValueAtTime(f, t + inst.glide);
    } else param.setValueAtTime(f, t);
  }

  CL.voice = function (g, tr, note, t, sd, prevP) {
    const bus = g.bus[tr.id]; if (!bus) return;
    const ctx = g.ctx, vel = note.v == null ? 0.8 : note.v;
    /* note.g: slide into the note from g semitones away */
    const inst = note.g ? Object.assign({}, tr.inst, { pe: note.g, pt: 0.055 }) : tr.inst;
    if (tr.drums) return drum(ctx, bus.inp, inst, note.p, t, vel);
    const dur = Math.max(0.03, note.l * sd * 0.96 - 0.004);
    const midi = note.p + (inst.oct || 0) * 12;
    const f = mtof(midi) * Math.pow(2, (inst.det || 0) / 1200);
    if (!(f > 8 && f < 16000)) return;
    const prevF = prevP != null ? mtof(prevP + (inst.oct || 0) * 12) : 0;
    const offs = note.a && note.a.length ? note.a : inst.arp;
    const A = Math.max(0.001, inst.a), R = Math.max(0.01, inst.r), peak = Math.pow(vel, 1.5) * 0.24 * (inst.gain || 1);
    const sus = clamp(inst.s, 0, 1) * peak, end = t + dur, stop = end + R * 1.6 + 0.03;
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(peak, t + A);
    env.gain.setTargetAtTime(sus, t + A, Math.max(0.004, inst.d / 3));
    env.gain.setTargetAtTime(0, Math.max(end, t + A + 0.002), R / 4);
    env.connect(bus.inp);
    const oscs = [];
    if (inst.wave === 'noise') {
      const src = ctx.createBufferSource(); src.buffer = getNoise(ctx, inst.duty < 0.2); src.loop = true;
      const rate = clamp((f * 16) / ctx.sampleRate, 0.01, 8);
      src.playbackRate.setValueAtTime(rate * (inst.pe ? Math.pow(2, inst.pe / 12) : 1), t);
      if (inst.pe) src.playbackRate.exponentialRampToValueAtTime(rate, t + Math.max(0.005, inst.pt));
      src.connect(env); src.start(t); src.stop(stop); return;
    }
    const car = mkOsc(ctx, inst.wave, inst.duty); schedPitch(car.frequency, f, t, dur, inst, offs, prevF); oscs.push(car);
    if (inst.wave === 'fm') {
      const mod = ctx.createOscillator(), mg = ctx.createGain(), ratio = inst.fmRatio || 1;
      schedPitch(mod.frequency, f * ratio, t, dur, inst, offs, prevF * ratio);
      const dev = (inst.fmIndex || 0) * f * ratio;
      mg.gain.setValueAtTime(dev, t); mg.gain.setTargetAtTime(dev * clamp(inst.fmSus, 0, 1), t, Math.max(0.005, inst.fmDecay / 3));
      mod.connect(mg); mg.connect(car.frequency); mod.start(t); mod.stop(stop); oscs.push(mod);
      car.connect(env);
    } else if (inst.wave === 'pulse' && inst.duty2 > 0 && inst.duty2 !== inst.duty) {
      /* duty morph: second pulse cross-fades in after dutyT (classic attack colour) */
      const o2 = mkOsc(ctx, 'pulse', inst.duty2), g1 = ctx.createGain(), g2 = ctx.createGain(), x = t + Math.max(0.01, inst.dutyT || 0.05);
      schedPitch(o2.frequency, f, t, dur, inst, offs, prevF);
      g1.gain.setValueAtTime(1, t); g1.gain.setValueAtTime(0, x); g2.gain.setValueAtTime(0, t); g2.gain.setValueAtTime(1, x);
      car.connect(g1); g1.connect(env); o2.connect(g2); g2.connect(env); o2.start(t); o2.stop(stop); oscs.push(o2);
    } else car.connect(env);
    if (inst.vib > 0 && dur > (inst.vibDelay || 0) + 0.04) {
      const lfo = ctx.createOscillator(), lg = ctx.createGain(), vd = t + (inst.vibDelay || 0);
      lfo.frequency.value = inst.vibRate || 6;
      lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, vd); lg.gain.linearRampToValueAtTime(inst.vib, vd + 0.09);
      lfo.connect(lg); for (const o of oscs) lg.connect(o.detune);
      lfo.start(t); lfo.stop(stop);
    }
    car.start(t); car.stop(stop);
  };

  function tone(ctx, out, t, wave, f0, f1, sweep, dec, vol) {
    const o = mkOsc(ctx, wave, 0.5), g = ctx.createGain();
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + sweep);
    g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + 0.004, dec / 3.2);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dec * 1.8 + 0.03);
  }
  function nz(ctx, out, t, clock, dec, vol, short, hp) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = getNoise(ctx, short); s.loop = true; s.playbackRate.value = clamp(clock / ctx.sampleRate, 0.01, 8);
    g.gain.setValueAtTime(vol, t); g.gain.setTargetAtTime(0, t + 0.003, dec / 3.2);
    if (hp) { const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; s.connect(f); f.connect(g); } else s.connect(g);
    g.connect(out); s.start(t, (t * 997) % 0.5); s.stop(t + dec * 1.8 + 0.03);
  }
  function drum(ctx, out, inst, p, t, v) {
    const k = KITS[inst.kit] || KITS.nes, a = v * v * 0.5 * k.v * (inst.gain || 1);
    switch (p) {
      case 36: tone(ctx, out, t, k.kw, k.kf[0], k.kf[1], k.ks, k.kd, a * 1.5); nz(ctx, out, t, 2400, 0.018, a * 0.35); break;
      case 38: nz(ctx, out, t, k.sn, k.sd, a * 0.85, k.hs); if (k.st) tone(ctx, out, t, 'tri', k.st, k.st * 0.7, 0.05, 0.07, a * 0.6); break;
      case 42: nz(ctx, out, t, k.hc, k.hd, a * 0.42, k.hs, 6500); break;
      case 46: nz(ctx, out, t, k.hc, 0.2, a * 0.4, k.hs, 6500); break;
      case 49: nz(ctx, out, t, 30000, k.cd, a * 0.55, false, 2800); nz(ctx, out, t, 9000, k.cd * 0.4, a * 0.25, true); break;
      case 39: for (let i = 0; i < 3; i++) nz(ctx, out, t + i * 0.012, 9000, i === 2 ? 0.1 : 0.012, a * 0.7, false, 900); break;
      case 37: tone(ctx, out, t, 'pulse', 1200, 900, 0.02, 0.03, a * 0.6); break;
      case 45: tone(ctx, out, t, k.kw === 'sine' ? 'sine' : 'tri', 260, 120, 0.12, 0.2, a * 1.2); break;
      case 41: tone(ctx, out, t, k.kw === 'sine' ? 'sine' : 'tri', 170, 75, 0.14, 0.24, a * 1.3); break;
      default: nz(ctx, out, t, 8000, 0.05, a * 0.5);
    }
  }

  /* schedule every note of one step of one pattern */
  CL.schedStep = function (g, song, pat, step, t, sd, last, onNote) {
    const solo = song.tracks.some((tr) => tr.solo);
    for (let i = 0; i < song.tracks.length; i++) {
      const tr = song.tracks[i], ns = pat.n[tr.id]; if (!ns) continue;
      if (tr.mute || (solo && !tr.solo)) continue;
      for (const n of ns) {
        if (n.s !== step) continue;
        CL.voice(g, tr, n, t, sd, last[tr.id]);
        if (!tr.drums) last[tr.id] = n.p;
        if (onNote) onNote(t, i, n, tr);
      }
    }
  };
  const swingOff = (song, step, sd) => (step % 2 ? (song.swing || 0) * sd * 0.5 : 0);

  /* ---------- realtime engine ---------- */
  CL.Engine = class {
    constructor() {
      this.ctx = null; this.g = null; this.song = null; this.playing = false; this.loopPattern = false; this.patIdx = 0;
      this.ord = 0; this.step = 0; this.hist = []; this.events = []; this.last = {}; this.extra = null;
    }
    ensure() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.out = this.ctx.createGain(); this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 512; this.analyser.smoothingTimeConstant = 0.7;
        this.out.connect(this.analyser); this.analyser.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      if (!this.g && this.song) this.g = CL.buildGraph(this.ctx, this.song, this.out);
      return this.ctx;
    }
    setSong(song) { this.song = song; this.last = {}; if (this.ctx) this._regraph(); }
    _regraph() {
      const old = this.g;
      if (old) { old.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.012); setTimeout(() => { try { old.clip.disconnect(); } catch (e) {} }, 220); }
      this.g = this.song ? CL.buildGraph(this.ctx, this.song, this.out) : null;
    }
    sync() { if (this.g && this.song) CL.syncGraph(this.g, this.song); }
    play(ord, step) {
      this.ensure(); if (!this.g) return;
      if (this.playing) this.stop(true);
      this.ord = clamp(ord || 0, 0, Math.max(0, this.song.order.length - 1)); this.step = step || 0;
      this.gridT = this.ctx.currentTime + 0.06; this.hist = []; this.events = []; this.last = {};
      this.playing = true; this.playId = (this.playId || 0) + 1; this._tick(); this.timer = setInterval(() => this._tick(), 25);
    }
    stop(quiet) {
      clearInterval(this.timer); this.playing = false; this.events = [];
      if (this.ctx) this._regraph();
      if (!quiet && this.onStop) this.onStop();
    }
    _tick() {
      const ctx = this.ctx, song = this.song; if (!song || !song.patterns.length) return;
      while (this.gridT < ctx.currentTime + 0.14) {
        const sd = 60 / song.bpm / 4;
        if (this.step >= song.steps) { this.step = 0; if (!this.loopPattern) this.ord = (this.ord + 1) % Math.max(1, song.order.length); }
        if (this.ord >= song.order.length) this.ord = 0;
        const pi = this.loopPattern || !song.order.length ? this.patIdx : song.order[this.ord];
        const pat = song.patterns[pi] || song.patterns[0], t = this.gridT + swingOff(song, this.step, sd);
        CL.schedStep(this.g, song, pat, this.step, t, sd, this.last, (tt, ti, n, tr) => this.events.push({ t: tt, ti, p: n.p, v: n.v == null ? 0.8 : n.v, l: n.l, d: !!tr.drums }));
        this.hist.push({ t, ord: this.ord, step: this.step, pat: pi });
        if (this.hist.length > 64) this.hist.shift();
        this.step++; this.gridT += sd;
      }
    }
    /* where the listener is right now */
    pos() {
      if (!this.playing || !this.ctx) return null;
      const now = this.ctx.currentTime; let r = null;
      for (const h of this.hist) { if (h.t <= now) r = h; else break; }
      return r;
    }
    preview(tr, p, len) {
      this.ensure(); if (!this.g) return;
      const sd = 60 / this.song.bpm / 4;
      CL.voice(this.g, tr, { p, l: len || 2, v: 0.8 }, this.ctx.currentTime + 0.005, sd, null);
      this.events.push({ t: this.ctx.currentTime, ti: this.song.tracks.indexOf(tr), p, v: 0.8, l: 2, d: !!tr.drums });
    }
    playBuffer(buf) {
      this.ensure(); this.stopBuffer();
      const s = this.ctx.createBufferSource(); s.buffer = buf; s.connect(this.out); s.start(); this.extra = s;
      s.onended = () => { if (this.extra === s) { this.extra = null; if (this.onBufferEnd) this.onBufferEnd(); } };
    }
    stopBuffer() { if (this.extra) { try { this.extra.stop(); } catch (e) {} this.extra = null; } }
  };

  /* ---------- offline render ---------- */
  CL.renderSong = function (song, opts) {
    opts = opts || {};
    const sr = 44100, sd = 60 / song.bpm / 4, loops = opts.loops || 1;
    const order = song.order.length ? song.order : [0];
    const total = order.length * song.steps * loops, dur = total * sd + 2.2;
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const ctx = new OAC(2, Math.ceil(dur * sr), sr), g = CL.buildGraph(ctx, song, ctx.destination), last = {};
    /* schedule bar by bar while rendering: keeps the live node count small, so long songs render fast */
    const bars = []; let t = 0.05;
    for (let l = 0; l < loops; l++) for (const pi of order) {
      const pat = song.patterns[pi]; if (!pat) continue;
      for (let s = 0; s < song.steps; s += 16, t += 16 * sd) bars.push({ pat, s0: s, t0: t });
    }
    const sched = (b) => { for (let s = b.s0; s < Math.min(song.steps, b.s0 + 16); s++) CL.schedStep(g, song, b.pat, s, b.t0 + (s - b.s0) * sd + swingOff(song, s, sd), sd, last, null); };
    if (typeof ctx.suspend === 'function' && bars.length > 1) {
      sched(bars[0]); let prev = -1;
      for (let i = 1; i < bars.length; i++) {
        const q = Math.floor(((bars[i].t0 - 0.02) * sr) / 128); if (q <= prev || q < 1) { sched(bars[i]); continue; } prev = q;
        ctx.suspend((q * 128) / sr).then(() => { sched(bars[i]); ctx.resume(); });
      }
    } else bars.forEach(sched);
    return ctx.startRendering();
  };

  /* ---------- file writers ---------- */
  CL.wavBytes = function (buf) {
    const ch = Math.min(2, buf.numberOfChannels), n = buf.length, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); ws(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
    out.setUint16(22, ch, true); out.setUint32(24, buf.sampleRate, true); out.setUint32(28, buf.sampleRate * ch * 2, true);
    out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); ws(36, 'data'); out.setUint32(40, n * ch * 2, true);
    const d = []; for (let c = 0; c < ch; c++) d.push(buf.getChannelData(c));
    let o = 44;
    for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++, o += 2) { const v = clamp(d[c][i], -1, 1); out.setInt16(o, v < 0 ? v * 32768 : v * 32767, true); }
    return new Uint8Array(out.buffer);
  };

  CL.midiBytes = function (song) {
    const TPQ = 96, tick = TPQ / 4, bytes = [];
    const vlq = (v) => { const b = [v & 127]; while ((v >>= 7)) b.unshift((v & 127) | 128); return b; };
    const chunk = (id, data) => { const r = [...id].map((c) => c.charCodeAt(0)); const n = data.length; r.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255); return r.concat(data); };
    const order = song.order.length ? song.order : [0];
    const tempo = Math.round(60000000 / song.bpm);
    const tracks = [[0, 0xff, 0x51, 3, (tempo >> 16) & 255, (tempo >> 8) & 255, tempo & 255, 0, 0xff, 0x2f, 0]];
    song.tracks.forEach((tr, ti) => {
      const ev = [], ch = tr.drums ? 9 : ti >= 9 ? ti + 1 : ti;
      order.forEach((pi, oi) => {
        const ns = (song.patterns[pi] || { n: {} }).n[tr.id] || [], base = oi * song.steps * tick;
        for (const n of ns) {
          const p = clamp(n.p + (tr.drums ? 0 : (tr.inst.oct || 0) * 12), 0, 127), v = clamp(Math.round((n.v == null ? 0.8 : n.v) * 127), 1, 127);
          ev.push([base + n.s * tick, 0x90 | ch, p, v], [base + (n.s + n.l) * tick - 1, 0x80 | ch, p, 0]);
        }
      });
      ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const nm = [...tr.name].map((c) => c.charCodeAt(0) & 127), d = [0, 0xff, 0x03, nm.length, ...nm]; let lt = 0;
      for (const e of ev) { d.push(...vlq(Math.max(0, e[0] - lt)), e[1], e[2], e[3]); lt = e[0]; }
      d.push(0, 0xff, 0x2f, 0); tracks.push(d);
    });
    bytes.push(...chunk('MThd', [0, 1, 0, tracks.length, 0, TPQ]));
    for (const d of tracks) bytes.push(...chunk('MTrk', d));
    return new Uint8Array(bytes);
  };

  let crcT = null;
  function crc32(u8) {
    if (!crcT) { crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } }
    let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = crcT[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  /* store-only zip: files = [{name, data: Uint8Array}] */
  CL.zipBytes = function (files) {
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    for (const f of files) {
      const nm = enc.encode(f.name), crc = crc32(f.data), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true);
      h.setUint32(18, f.data.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, f.data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true);
      c.setUint32(20, f.data.length, true); c.setUint32(24, f.data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nm); off += 30 + nm.length + f.data.length;
    }
    let cs = 0; for (const c of cen) cs += c.length;
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...cen, new Uint8Array(e.buffer)], { type: 'application/zip' });
  };
})();
