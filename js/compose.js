/* CHIPTUNE.LAB — composer: scales, part generators, 24 style recipes, smart tools */
(function () {
  'use strict';
  const CL = (window.CL = window.CL || {});
  const mod = (a, n) => ((a % n) + n) % n;
  CL.rng = function (seed) {
    let s = seed | 0;
    return function () { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  };
  const SC = (CL.SCALES = {
    major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10],
    lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], phrygDom: [0, 1, 4, 5, 7, 8, 10],
  });
  CL.SCALE_NAMES = { major: 'Major', minor: 'Minor', dorian: 'Dorian', phrygian: 'Phrygian', lydian: 'Lydian', mixolydian: 'Mixolydian', harmonic: 'Harmonic minor', phrygDom: 'Phrygian dominant' };
  CL.NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const pick = (R, a) => a[Math.floor(R() * a.length) % a.length];
  const d2m = (scale, deg, base) => base + SC[scale][mod(deg, 7)] + 12 * Math.floor(deg / 7);
  /* a chord is a scale degree, or [degree, scaleName] when it is borrowed from another mode */
  const cD = (c) => (Array.isArray(c) ? c[0] : c), cS = (c, scale) => (Array.isArray(c) && SC[c[1]] ? c[1] : scale);
  const cRoot = (scale, c) => SC[cS(c, scale)][mod(cD(c), 7)];
  const chordIv = (scale, c) => { const s = SC[cS(c, scale)], d = cD(c), r = s[mod(d, 7)]; return [0, mod(s[mod(d + 2, 7)] - r, 12), mod(s[mod(d + 4, 7)] - r, 12)]; };
  const isCT = (deg, c) => { const m = mod(deg - cD(c), 7); return m === 0 || m === 2 || m === 4; };
  const nearDeg = (target, pc) => { for (const o of [0, 1, -1, 2, -2, 3, -3]) if (mod(target + o, 7) === pc) return target + o; return target; };
  CL.chordParts = (scale, c) => ({ root: cRoot(scale, c), iv: chordIv(scale, c) });
  function nearestCT(target, c, R) {
    const sg = R() < 0.5 ? 1 : -1;
    for (const o of [0, sg, -sg, 2 * sg, -2 * sg, 3 * sg, -3 * sg]) if (isCT(target + o, c)) return target + o;
    return target;
  }
  /* register anchors: tonic midi for each role */
  CL.bases = (key) => ({ lead: key >= 5 ? 60 + key : 72 + key, arp: 60 + key - (key > 6 ? 12 : 0), pad: 60 + key - (key > 6 ? 12 : 0), bass: 36 + key - (key > 7 ? 12 : 0) });

  /* ---------- rhythm ---------- */
  const CELLS = { q: [[0, 4]], ee: [[0, 2], [2, 2]], es: [[0, 2], [2, 1], [3, 1]], se: [[0, 1], [1, 1], [2, 2]], dt: [[0, 3], [3, 1]], ss: [[0, 1], [1, 1], [2, 1], [3, 1]], of: [[2, 2]], r: [], pu: [[0, 2], [3, 3]] };
  function rhythmBar(R, den, syn, first, cw) {
    const out = []; let force = null;
    for (let b = 0; b < 4; b++) {
      const w = { q: 1.25 - den, h: Math.max(0, 0.8 - den) * (b === 0 ? 0.2 : 1), ee: 0.6 + 0.6 * den, es: den * 0.9, se: den * 0.55, dt: 0.3 + 0.25 * den, ss: Math.max(0, den - 0.5) * 1.5, of: b === 0 ? 0.05 : 0.22, r: b === 0 && first ? 0 : 0.22 * (1 - den) + 0.05, pu: b < 3 ? syn * 0.8 : 0 };
      if (cw) for (const k in cw) if (w[k] != null) w[k] *= cw[k];
      let key = force; force = null;
      if (!key) { let tot = 0; for (const k in w) tot += w[k]; let x = R() * tot; for (const k in w) { x -= w[k]; if (x <= 0) { key = k; break; } } }
      if (key === 'h') { const l = out[out.length - 1]; if (l && l.s + l.l === b * 4) { l.l += 4; continue; } key = 'q'; }
      if (key === 'pu') force = 'of';
      for (const [o, l] of CELLS[key]) out.push({ s: b * 4 + o, l });
    }
    if (!out.length) out.push({ s: 0, l: 4 });
    return out;
  }
  function pitchBar(R, rh, c, st, P) {
    const out = [];
    for (const n of rh) {
      const strong = n.s % 8 === 0 || n.l >= 4; let d;
      if (strong) d = nearestCT(st.deg + (R() < 0.55 ? st.dir : 0), c, R);
      else { if (R() < 0.28) st.dir = -st.dir; d = st.deg + st.dir * (R() < P.leap ? (R() < 0.3 ? 3 : 2) : 1); }
      if (d > P.hi) { st.dir = -1; d = strong ? nearestCT(P.hi - 2, c, R) : st.deg - 1; }
      if (d < P.lo) { st.dir = 1; d = strong ? nearestCT(P.lo + 2, c, R) : st.deg + 1; }
      if (d === st.deg && !strong) d += st.dir;
      out.push({ s: n.s, l: n.l, deg: d }); st.deg = d;
    }
    return out;
  }
  const seqShift = (c0, c1) => { const d = mod(cD(c1) - cD(c0), 7); return d > 3 ? d - 7 : d; };
  function snap(bar, c, P, R) {
    for (const n of bar) {
      if ((n.s % 8 === 0 || n.l >= 4) && !isCT(n.deg, c)) n.deg = nearestCT(n.deg, c, R);
      while (n.deg > P.hi) n.deg -= 7; while (n.deg < P.lo) n.deg += 7;
    }
    return bar;
  }
  /* 4-bar phrase: motif, sequence, contrast, half-motif + cadence.
     close=false ends "open" (off the tonic, asking a question); close=true lands on the tonic and answers it. */
  function leadPhrase(R, prog, P, motif, close) {
    const st = { deg: P.start, dir: 1 };
    const r1 = motif ? motif.r1 : rhythmBar(R, P.den, P.syn, true, P.cw);
    const b0 = motif ? motif.b0.map((n) => Object.assign({}, n)) : pitchBar(R, r1, prog[0], st, P);
    const b1 = snap(b0.map((n) => ({ s: n.s, l: n.l, deg: n.deg + seqShift(prog[0], prog[1]) })), prog[1], P, R);
    st.deg = b1.length ? b1[b1.length - 1].deg : st.deg; st.dir = R() < 0.6 ? 1 : -1;
    const b2 = pitchBar(R, rhythmBar(R, Math.min(1, P.den + 0.15), P.syn, false, P.cw), prog[2], st, P);
    const b3 = snap(b0.filter((n) => n.s < 8).map((n) => ({ s: n.s, l: Math.min(n.l, 8 - n.s), deg: n.deg + seqShift(prog[0], prog[3]) })), prog[3], P, R);
    const lastDeg = b3.length ? b3[b3.length - 1].deg : st.deg, lc = prog[3];
    let cad;
    if (close) cad = nearDeg(lastDeg, isCT(0, lc) ? 0 : mod(cD(lc), 7));
    else { cad = nearestCT(lastDeg + (R() < 0.5 ? 1 : -1), lc, R); if (mod(cad, 7) === 0) cad = isCT(4, lc) ? nearDeg(cad, 4) : isCT(2, lc) ? nearDeg(cad, 2) : cad; }
    if (cad > P.hi) cad -= 7; if (cad < P.lo) cad += 7;
    const long = close || R() < 0.4;
    b3.push({ s: 8, l: long ? 8 : 6, deg: cad });
    if (!long) { const dir = cad > P.start ? -1 : 1; b3.push({ s: 14, l: 1, deg: cad + dir }, { s: 15, l: 1, deg: cad + 2 * dir }); }
    const notes = [];
    [b0, b1, b2, b3].forEach((bar, bi) => bar.forEach((n) => notes.push({ s: bi * 16 + n.s, l: n.l, deg: n.deg, c: prog[bi] })));
    return { notes, motif: { r1, b0 } };
  }
  /* run-ups: two quick scale steps leading into a long note, when there is room for them */
  function ornament(ph, orn, R) {
    if (!orn) return ph; const ns = ph.notes.slice().sort((a, b) => a.s - b.s), out = [];
    ns.forEach((n, i) => { const pv = ns[i - 1], free = pv ? n.s - (pv.s + pv.l) : 0; if (i && n.l >= 4 && n.s % 8 === 0 && free >= 2 && R() < orn) { const d = R() < 0.7 ? -1 : 1; out.push({ s: n.s - 2, l: 1, deg: n.deg + 2 * d, c: n.c }, { s: n.s - 1, l: 1, deg: n.deg + d, c: n.c }); } out.push(n); });
    return { notes: out, motif: ph.motif };
  }
  /* degrees → notes, with articulation (gate) and slides into long notes */
  function toNotes(ph, scale, base, vel, X) {
    X = X || {};
    return ph.notes.map((n) => {
      const o = { s: n.s, l: n.l, p: d2m(cS(n.c, scale), n.deg, base), v: n.s % 4 === 0 ? vel : vel * 0.88 };
      if (X.gate && X.gate < 1 && o.l >= 2 && o.l <= 4) o.l = Math.max(1, Math.round(o.l * X.gate));
      if (X.slides && n.l >= 3 && n.s % 4 === 0 && X.R() < X.slides) o.g = X.R() < 0.7 ? -2 : -1;
      return o;
    });
  }

  /* ---------- parts ---------- */
  function bassRoot(scale, c, base) { let r = base + cRoot(scale, c); if (r > base + 7) r -= 12; return r; }
  function bassPart(R, prog, scale, base, style) {
    const out = [], add = (s, l, p, v) => out.push({ s, l, p, v: v || 0.85 });
    prog.forEach((c, b) => {
      const o = b * 16, r = bassRoot(scale, c, base), iv = chordIv(scale, c), f = r + iv[2] - (iv[2] > 7 ? 12 : 0), t3 = r + iv[1];
      const nr = bassRoot(scale, prog[(b + 1) % prog.length], base);
      switch (style) {
        case 'octave': for (let s = 0; s < 16; s += 2) add(o + s, 2, s % 4 === 2 ? r + 12 : r, s % 4 ? 0.72 : 0.88); break;
        case 'rootfifth': add(o, 4, r); add(o + 4, 4, f, 0.75); add(o + 8, 4, r); add(o + 12, 4, R() < 0.5 ? f : t3, 0.75); break;
        case 'alt8': for (let s = 0; s < 16; s += 2) add(o + s, 2, s % 4 === 0 ? r : s % 8 === 2 ? f : r + 12, s % 4 ? 0.7 : 0.88); break;
        case 'walk': add(o, 4, r); add(o + 4, 4, t3, 0.78); add(o + 8, 4, r + iv[2], 0.8); add(o + 12, 4, nr + (R() < 0.5 ? -1 : 1), 0.78); break;
        case 'long': add(o, 16, r, 0.8); break;
        case 'offbeat': for (let s = 2; s < 16; s += 4) add(o + s, 2, s === 14 ? r + 12 : r, 0.85); break;
        case 'gallop': for (let q = 0; q < 4; q++) { const p = q === 3 ? f : r; add(o + q * 4, 2, p, 0.9); add(o + q * 4 + 2, 1, p, 0.7); add(o + q * 4 + 3, 1, p, 0.75); } break;
        case 'synco': [[0, 3], [3, 3], [6, 2], [8, 3], [11, 3], [14, 2]].forEach(([s, l], i) => add(o + s, l, i === 5 ? (R() < 0.5 ? f : r + 12) : r, i % 2 ? 0.75 : 0.88)); break;
        case 'sixteenth': for (let s = 0; s < 16; s++) add(o + s, 1, s % 4 === 2 ? r + 12 : r, s % 4 === 0 ? 0.9 : 0.68); break;
        case 'pedal': for (let s = 0; s < 16; s++) add(o + s, 1, s % 8 === 6 ? r : base + (s % 4 === 2 ? 12 : 0), s % 4 === 0 ? 0.9 : 0.66); break;
        default: for (let s = 0; s < 16; s += 2) add(o + s, 2, s === 14 && R() < 0.6 ? (R() < 0.5 ? f : nr - 2) : r, s % 4 ? 0.72 : 0.88);
      }
    });
    return out;
  }
  function arpPart(R, prog, scale, base, style) {
    const out = [];
    prog.forEach((c, b) => {
      const o = b * 16, iv = chordIv(scale, c); let r = base + cRoot(scale, c); if (r > base + 6) r -= 12;
      const T = [r, r + iv[1], r + iv[2], r + 12], mac = [0, iv[1], iv[2]];
      const seq = (pat, stp) => { for (let s = 0, i = 0; s < 16; s += stp, i++) out.push({ s: o + s, l: stp, p: T[pat[i % pat.length]], v: s % 4 === 0 ? 0.7 : 0.52 }); };
      switch (style) {
        case 'up16': seq([0, 1, 2, 3], 1); break;
        case 'updown': seq([0, 1, 2, 3, 2, 1], 1); break;
        case 'broken': seq([0, 2, 1, 2, 3, 2, 1, 2], 1); break;
        case 'eighth': seq([0, 2, 1, 2], 2); break;
        case 'macro': out.push({ s: o, l: 8, p: r, v: 0.6, a: mac }, { s: o + 8, l: 8, p: r, v: 0.55, a: mac }); break;
        case 'stab': for (const s of [0, 3, 6, 10, 12]) out.push({ s: o + s, l: 2, p: r + 12, v: s === 0 ? 0.7 : 0.58, a: [0, iv[1] - 12, iv[2] - 12] }); break;
        case 'cascade': for (let s = 0; s < 16; s++) { const k = (b * 16 + s) % 24, i = k < 12 ? k : 23 - k; out.push({ s: o + s, l: 1, p: r - 12 + [0, iv[1], iv[2]][i % 3] + 12 * Math.floor(i / 3), v: s % 4 === 0 ? 0.72 : 0.56 }); } break;
        case 'gate': for (const s of [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15]) out.push({ s: o + s, l: 1, p: s % 4 === 0 ? T[0] : s % 4 === 2 ? T[2] : T[1], v: s % 4 === 0 ? 0.68 : 0.5 }); break;
        default:
      }
    });
    return out;
  }
  function padPart(prog, scale, base) {
    const out = [];
    prog.forEach((c, b) => { const iv = chordIv(scale, c); let r = base + cRoot(scale, c); if (r > base + 6) r -= 12; for (const i of iv) out.push({ s: b * 16, l: 16, p: r + i, v: 0.55 }); });
    return out;
  }
  function harmPart(R, lead, ph, prog, scale, base, mode) {
    if (mode === 'thirds') return ph.notes.filter((n) => n.l >= 2).map((n) => ({ s: n.s, l: n.l, p: d2m(cS(n.c, scale), n.deg - 2, base), v: 0.55 }));
    if (mode === 'double') return lead.map((n) => ({ s: n.s, l: n.l, p: n.p, v: 0.5 }));
    if (mode === 'echo') { const len = prog.length * 16; return lead.filter((n) => n.s + 2 < len).map((n) => ({ s: n.s + 2, l: Math.min(n.l, len - n.s - 2), p: n.p, v: 0.38 })); }
    if (mode === 'octave') return lead.map((n) => ({ s: n.s, l: n.l, p: n.p - 12, v: 0.45 }));
    if (mode === 'counter') {
      const out = []; let deg = 2;
      prog.forEach((c, b) => { for (let h = 0; h < 2; h++) { deg = nearestCT(deg + (R() < 0.5 ? 1 : -1), c, R); if (deg > 5) deg -= 7; if (deg < -4) deg += 7; out.push({ s: b * 16 + h * 8, l: 8, p: d2m(cS(c, scale), deg, base), v: 0.5 }); } });
      return out;
    }
    return [];
  }
  const DR = {
    rock: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
    four: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x...x...x...x...', o: '..x...x...x...x.' },
    disco: { k: 'x...x...x...x...', c: '....x.......x...', h: 'xx.xxx.xxx.xxx.x', o: '..x...x...x...x.' },
    break: { k: 'x.....x...x.....', s: '....x..x.x..x...', h: 'x.x.x.x.x.x.x.x.' },
    half: { k: 'x.........x.....', s: '........x.......', h: 'x.x.x.x.x.x.x.xx' },
    march: { k: 'x...x...x...x...', s: 'x.xxx.xxx.xxx.xx', h: '' },
    dnb: { k: 'x.........x.....', s: '....x.......x...', h: 'x.xxx.xxx.xxx.xx' },
    latin: { k: 'x..x..x...x.x...', r: '..x..x..x..x..x.', h: 'x.x.x.x.x.x.x.x.', c: '............x...' },
    trap: { k: 'x......x..x.....', s: '........x.......', h: 'x.x.x.xxx.x.xxxx' },
    chill: { k: 'x.......x.x.....', s: '....x.......x...', h: '..x...x...x...x.' },
    shuffle: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
    metal: { k: 'x.xxx.xxx.xxx.xx', s: '....x.......x...', h: 'x...x...x...x...' },
    lite: { k: 'x...............', h: 'x.x.x.x.x.x.x.x.' },
    none: {},
  };
  CL.DRUM_STYLES = Object.keys(DR);
  const DMAP = { k: 36, s: 38, h: 42, o: 46, c: 39, r: 37 };
  function drumPart(R, bars, style, o) {
    o = o || {}; const out = [], d = DR[style] || DR.rock;
    for (let b = 0; b < bars; b++) {
      const fill = o.fill && b === bars - 1, fs = fill ? (R() < 0.4 ? 8 : 12) : 16;
      for (const k in d) for (let s = 0; s < 16; s++) {
        if (d[k][s] !== 'x' || s >= fs) continue;
        let v = k === 'h' ? (s % 4 === 0 ? 0.7 : s % 2 === 0 ? 0.55 : 0.4) : k === 'k' ? 0.95 : k === 's' ? (style === 'march' ? (s % 4 === 0 ? 0.8 : 0.42) : 0.88) : 0.7;
        if (style === 'metal' && k === 'k' && s % 4) v = 0.7;
        out.push({ s: b * 16 + s, l: 1, p: DMAP[k], v });
      }
      if (o.ghost && d.s) for (let s = 1; s < fs; s += 2) if (d.s[s] !== 'x' && (!d.k || d.k[s] !== 'x') && R() < o.ghost * 0.3) out.push({ s: b * 16 + s, l: 1, p: 38, v: 0.26 });
      if (o.big && d.s) for (let s = 0; s < fs; s++) if (d.s[s] === 'x' && style !== 'march') out.push({ s: b * 16 + s, l: 1, p: 39, v: 0.5 });
      if (fill) {
        const kind = Math.floor(R() * 3);
        for (let s = fs; s < 16; s++) {
          const i = s - fs, n = 16 - fs;
          if (kind === 0) out.push({ s: b * 16 + s, l: 1, p: 38, v: 0.45 + (0.5 * i) / n });
          else if (kind === 1) out.push({ s: b * 16 + s, l: 1, p: i < n / 2 ? 45 : 41, v: 0.8 });
          else if (i % 4 !== 1) out.push({ s: b * 16 + s, l: 1, p: i % 2 ? 38 : 36, v: 0.85 });
        }
      }
    }
    if (o.crash) out.push({ s: 0, l: 1, p: 49, v: 0.8 });
    return out;
  }

  /* ---------- 24 style recipes ---------- */
  const X = (id, name, desc, o, t) => Object.assign({ id, name, desc, sys: '8', den: 0.5, syn: 0.2, leap: 0.2, sw: 0, form: 'std', hm: 'none', ar: 'up16', bs: 'eighth', dr: 'rock', inst: {} }, t || {}, o);
  CL.STYLES = [
    X('overworld', 'Overworld Sunrise', 'Bright adventure theme', { bpm: 132, scale: 'major', pA: [[0, 4, 5, 3], [0, 3, 4, 0]], pB: [[3, 4, 2, 5], [5, 3, 0, 4]], bsB: 'octave', ar: 'eighth', hm: 'echo', den: 0.55, th: 'forest', seed: 1101 }),
    X('march', "Hero's March", 'Proud castle parade', { bpm: 118, scale: 'major', pA: [[0, 0, 3, 4], [0, 3, 0, 4]], pB: [[5, 3, 4, 4], [3, 0, 4, 4]], dr: 'march', bs: 'rootfifth', ar: 'stab', hm: 'thirds', th: 'castle', seed: 2207, inst: { lead: 'Morph Lead' } }),
    X('boss', 'Final Boss', 'Fast, tense, relentless', { bpm: 174, scale: 'harmonic', pA: [[0, 0, 5, 4], [0, 5, 3, 4]], pB: [[3, 3, 4, 4], [5, 3, 4, 4]], dr: 'metal', bs: 'gallop', bsB: 'sixteenth', hm: 'thirds', den: 0.7, leap: 0.3, th: 'volcano', night: true, seed: 3313, inst: { lead: 'Thin Lead' } }),
    X('dungeon', 'Dungeon Crawl', 'Slow, dark and echoing', { bpm: 96, scale: 'phrygian', pA: [[0, 1, 0, 1], [0, 0, 1, 0]], pB: [[3, 1, 0, 0], [5, 6, 0, 0]], dr: 'half', bs: 'synco', ar: 'broken', hm: 'counter', den: 0.35, th: 'castle', night: true, seed: 4409, form: 'slow', inst: { lead: 'Nasal Pulse' } }),
    X('village', 'Pumpkin Village', 'Cozy swing for a harvest town', { bpm: 100, scale: 'major', sw: 0.35, pA: [[0, 5, 3, 4], [0, 2, 3, 4]], pB: [[3, 4, 0, 5], [1, 4, 0, 0]], dr: 'chill', bs: 'rootfifth', ar: 'eighth', hm: 'thirds', den: 0.45, th: 'haunted', seed: 5521, inst: { lead: 'Soft Square', arp: 'Music Box' } }),
    X('shmup', 'Star Cruiser', 'Shoot-em-up drive', { bpm: 160, scale: 'minor', pA: [[0, 5, 6, 0], [0, 6, 5, 6]], pB: [[5, 6, 0, 0], [3, 4, 5, 6]], bs: 'octave', hm: 'echo', den: 0.65, th: 'space', seed: 6607 }),
    X('racing', 'Neon Grand Prix', '16-bit arcade racer', { sys: '16', bpm: 168, scale: 'minor', pA: [[0, 5, 2, 6], [0, 2, 5, 6]], pB: [[5, 6, 0, 0], [3, 5, 6, 0]], dr: 'four', bs: 'octave', ar: 'gate', hm: 'thirds', den: 0.6, th: 'synthwave', night: true, seed: 7717, inst: { lead: 'Saw Lead' } }),
    X('bossa', 'Seaside Bossa', 'Breezy beach lounge', { sys: '16', bpm: 112, scale: 'major', pA: [[0, 5, 1, 4], [0, 1, 4, 0]], pB: [[3, 4, 2, 5], [1, 4, 0, 5]], dr: 'latin', bs: 'synco', ar: 'stab', hm: 'counter', den: 0.45, syn: 0.5, th: 'ocean', seed: 8803, inst: { lead: 'Flute', arp: 'FM E-Piano' } }),
    X('manor', 'Haunted Manor', 'Creepy, creaking waltz of shadows', { bpm: 92, scale: 'harmonic', pA: [[0, 3, 4, 0], [0, 5, 4, 4]], pB: [[3, 0, 4, 0], [5, 3, 4, 4]], dr: 'half', bs: 'rootfifth', ar: 'broken', hm: 'counter', den: 0.35, th: 'haunted', night: true, seed: 9911, form: 'slow', inst: { lead: 'Chip Vox' } }),
    X('lullaby', 'Snowfall Lullaby', 'Soft bells over quiet snow', { sys: '16', bpm: 84, scale: 'major', pA: [[0, 4, 5, 3], [0, 3, 0, 4]], pB: [[5, 3, 0, 4], [3, 4, 5, 5]], dr: 'lite', bs: 'long', ar: 'eighth', den: 0.3, th: 'snow', night: true, seed: 10103, form: 'slow', inst: { lead: 'FM Bell', arp: 'Music Box', pad: 'Glass Pad' } }),
    X('caravan', 'Desert Caravan', 'Snake-charmer melodies', { bpm: 106, scale: 'phrygDom', pA: [[0, 1, 0, 1], [0, 1, 6, 0]], pB: [[3, 1, 0, 0], [3, 6, 0, 0]], dr: 'latin', bs: 'synco', ar: 'broken', hm: 'thirds', den: 0.55, th: 'desert', seed: 11213, inst: { lead: 'Reed' } }),
    X('keygen', 'Cyber Heist', 'Tracker / keygen arpeggios', { bpm: 140, scale: 'minor', pA: [[0, 5, 2, 6], [0, 0, 5, 6]], pB: [[5, 6, 0, 0], [3, 5, 6, 4]], dr: 'four', bs: 'sixteenth', ar: 'macro', arB: 'up16', hm: 'echo', den: 0.7, th: 'city', night: true, seed: 12301, inst: { lead: 'Morph Lead', arp: 'Chord Arp' } }),
    X('clouds', 'Cloud Kingdom', 'Bouncy sky platforms', { bpm: 126, scale: 'lydian', sw: 0.2, pA: [[0, 1, 0, 1], [0, 1, 4, 0]], pB: [[5, 1, 0, 0], [4, 1, 0, 0]], dr: 'shuffle', bs: 'octave', ar: 'updown', hm: 'thirds', den: 0.55, th: 'clouds', seed: 13417 }),
    X('kawaii', 'Candy Rush', 'Sugar-high pop', { bpm: 152, scale: 'major', pA: [[3, 4, 2, 5], [0, 4, 5, 3]], pB: [[0, 4, 5, 3], [3, 4, 5, 0]], dr: 'disco', bs: 'octave', ar: 'macro', hm: 'thirds', den: 0.65, th: 'candy', seed: 14503, inst: { lead: 'Thin Lead', arp: 'Chord Arp' } }),
    X('lava', 'Lava Run', 'Escape before it erupts', { bpm: 166, scale: 'minor', pA: [[0, 6, 5, 6], [0, 0, 6, 5]], pB: [[5, 6, 0, 0], [3, 3, 5, 6]], dr: 'break', bs: 'gallop', hm: 'echo', den: 0.7, th: 'volcano', seed: 15607 }),
    X('midnight', 'Midnight Drive', 'Slow synthwave cruise', { sys: '16', bpm: 104, scale: 'minor', pA: [[5, 6, 0, 0], [0, 5, 2, 6]], pB: [[3, 5, 0, 6], [5, 6, 4, 0]], dr: 'four', bs: 'eighth', ar: 'up16', den: 0.4, syn: 0.4, th: 'synthwave', seed: 16709, inst: { lead: 'Glide Lead', arp: 'FM Mallet', bass: 'FM Bass' } }),
    X('deepsea', 'Deep Sea Dream', 'Weightless underwater ambience', { sys: '16', bpm: 90, scale: 'dorian', pA: [[0, 3, 0, 3], [0, 6, 3, 0]], pB: [[2, 6, 3, 0], [3, 0, 6, 0]], dr: 'chill', bs: 'long', ar: 'broken', den: 0.3, th: 'ocean', night: true, seed: 17807, form: 'slow', inst: { lead: 'Flute', arp: 'FM Bell', pad: 'Glass Pad' } }),
    X('factory', 'Robot Factory', 'Mechanical, syncopated groove', { bpm: 124, scale: 'minor', pA: [[0, 0, 3, 0], [0, 5, 0, 6]], pB: [[3, 3, 5, 6], [5, 5, 6, 6]], dr: 'break', bs: 'synco', ar: 'gate', hm: 'counter', den: 0.5, syn: 0.5, th: 'city', seed: 18911, inst: { lead: 'Nasal Pulse', bass: 'Pulse Bass' } }),
    X('victory', 'Victory Lap', 'Fireworks and fanfare', { bpm: 146, scale: 'major', pA: [[0, 3, 4, 0], [0, 4, 3, 4]], pB: [[5, 3, 4, 0], [3, 4, 5, 4]], bs: 'eighth', ar: 'stab', hm: 'thirds', den: 0.6, th: 'candy', night: true, seed: 19001, form: 'short' }),
    X('puzzle', 'Puzzle Blocks', 'Falling-block folk dance', { bpm: 138, scale: 'harmonic', pA: [[0, 3, 4, 0], [0, 4, 0, 3]], pB: [[3, 0, 4, 0], [5, 3, 4, 4]], dr: 'four', bs: 'alt8', ar: 'eighth', hm: 'thirds', den: 0.6, th: 'snow', seed: 20113 }),
    X('ninja', 'Ninja Shadows', 'Swift steps under the moon', { bpm: 150, scale: 'phrygian', pA: [[0, 1, 0, 6], [0, 0, 1, 0]], pB: [[5, 6, 0, 0], [3, 1, 0, 0]], dr: 'break', bs: 'synco', ar: 'broken', hm: 'echo', den: 0.6, th: 'forest', night: true, seed: 21211, inst: { lead: 'Reed' } }),
    X('lounge', 'Space Lounge', 'Jazzy menu-screen shuffle', { sys: '16', bpm: 98, scale: 'dorian', sw: 0.4, pA: [[0, 3, 0, 3], [0, 3, 6, 0]], pB: [[2, 6, 3, 0], [3, 6, 0, 0]], dr: 'shuffle', bs: 'walk', ar: 'stab', den: 0.45, syn: 0.4, th: 'space', night: true, seed: 22303, inst: { lead: 'Chip Vox', arp: 'FM E-Piano' } }),
    X('dunes', 'Dune Chase', 'Drum-and-bass across the sand', { sys: '16', bpm: 172, scale: 'phrygDom', pA: [[0, 1, 0, 1], [0, 0, 1, 6]], pB: [[3, 1, 0, 0], [3, 6, 0, 0]], dr: 'dnb', bs: 'synco', ar: 'gate', den: 0.55, syn: 0.4, th: 'desert', night: true, seed: 23417, inst: { lead: 'Saw Lead', bass: 'FM Bass' } }),
    X('credits', 'Credits Roll', 'Warm, wistful ending', { sys: '16', bpm: 108, scale: 'major', pA: [[0, 4, 5, 3], [0, 2, 3, 4]], pB: [[3, 4, 2, 5], [5, 3, 0, 4]], bs: 'eighth', ar: 'eighth', hm: 'thirds', den: 0.45, th: 'clouds', night: true, seed: 24509, inst: { lead: 'FM Brass', arp: 'FM Bell' } }),
  ];
  /* mood + game tags for the 24 cartridges */
  const TAG24 = { overworld: ['uplifting', 'adventure'], march: ['uplifting', 'strategy'], boss: ['tense', 'rpg'], dungeon: ['dark', 'rpg'], village: ['chill', 'rpg'], shmup: ['epic', 'shmup'], racing: ['epic', 'racing'], bossa: ['chill', 'adventure'], manor: ['dark', 'horror'], lullaby: ['dreamy', 'rpg'], caravan: ['funky', 'adventure'], keygen: ['tense', 'arcade'], clouds: ['playful', 'platformer'], kawaii: ['playful', 'arcade'], lava: ['tense', 'platformer'], midnight: ['chill', 'racing'], deepsea: ['dreamy', 'adventure'], factory: ['funky', 'puzzle'], victory: ['uplifting', 'arcade'], puzzle: ['playful', 'puzzle'], ninja: ['tense', 'fighting'], lounge: ['funky', 'strategy'], dunes: ['tense', 'racing'], credits: ['uplifting', 'rpg'] };
  /* craft defaults per mood: articulation, slides into notes, run-ups, ghost notes, bass ducking under the kick, rhythm-cell bias */
  const TECH = {
    epic: { gate: 1, slides: 0.25, orn: 0.35, duck: true, ghost: 0.2, cw: { es: 1.5, dt: 1.3 } },
    chill: { gate: 0.9, slides: 0.3, orn: 0.15, ghost: 0.1, cw: { q: 1.4, h: 1.5 } },
    uplifting: { gate: 0.85, slides: 0.2, orn: 0.3, duck: true, cw: { ee: 1.3, pu: 1.5 } },
    dark: { gate: 1, slides: 0.35, orn: 0.1, cw: { h: 1.6, dt: 1.3 } },
    playful: { gate: 0.6, slides: 0.15, orn: 0.4, duck: true, ghost: 0.15, cw: { pu: 2, of: 1.5, ee: 1.3 } },
    tense: { gate: 0.9, slides: 0.2, orn: 0.35, duck: true, ghost: 0.3, cw: { ss: 1.6, es: 1.5 } },
    dreamy: { gate: 1, slides: 0.3, orn: 0.1, cw: { h: 2, q: 1.5 } },
    funky: { gate: 0.7, slides: 0.3, orn: 0.25, ghost: 0.4, cw: { pu: 2.5, of: 2, es: 1.3 } },
  };
  for (const st of CL.STYLES) { st.mood = TAG24[st.id][0]; st.game = TAG24[st.id][1]; const t = TECH[st.mood]; for (const k in t) if (st[k] == null) st[k] = t[k]; }

  /* chord loops that work in each scale (degrees, no diminished chords) */
  const mn = (d) => [d, 'minor'], hV = [4, 'harmonic'], mx = (d) => [d, 'mixolydian'], dr4 = [3, 'dorian'];
  const PROG = (CL.PROG = {
    major: [[0, 4, 5, 3], [0, 5, 3, 4], [3, 4, 2, 5], [0, 3, 4, 0], [0, 2, 3, 4], [5, 3, 0, 4], [0, 3, 0, 4], [1, 4, 0, 5], [0, 3, mn(5), mn(6)], [0, mx(6), 3, 0], [3, 4, mn(5), mn(6)], [0, 4, 5, mn(5)]],
    minor: [[0, 5, 2, 6], [0, 5, 6, 4], [0, 6, 5, 6], [0, 3, 5, 4], [5, 6, 0, 0], [0, 0, 5, 6], [0, 2, 6, 5], [3, 5, 6, 0], [0, 6, 5, hV], [0, 3, hV, 0], [5, 6, hV, 0], [0, dr4, 5, 6], [3, 6, 2, 5]],
    harmonic: [[0, 5, 3, 4], [0, 0, 5, 4], [0, 3, 4, 0], [0, 3, 4, 4], [5, 3, 4, 4], [3, 0, 4, 0], [0, mn(6), mn(5), 4]],
    dorian: [[0, 3, 0, 3], [0, 6, 3, 0], [0, 3, 6, 0], [2, 6, 3, 0], [0, 2, 3, 3], [3, 0, 6, 0]],
    phrygian: [[0, 1, 0, 1], [0, 1, 2, 1], [0, 0, 1, 0], [5, 6, 0, 0], [0, 1, 0, 6], [3, 1, 0, 0]],
    lydian: [[0, 1, 0, 1], [0, 1, 4, 0], [5, 1, 0, 0], [0, 4, 1, 0], [4, 1, 0, 0]],
    mixolydian: [[0, 6, 3, 0], [0, 0, 6, 3], [0, 3, 6, 0], [4, 3, 0, 0], [0, 6, 0, 3]],
    phrygDom: [[0, 1, 0, 1], [0, 1, 6, 0], [3, 1, 0, 0], [0, 0, 1, 6], [3, 6, 0, 0]],
  });
  /* roman-numeral label of a progression, with the names the classics are known by */
  const ROM = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
  const FAMOUS = { 'I–V–vi–IV': 'Axis', 'IV–V–iii–vi': 'Royal road', 'I–IV–♭VI–♭VII': 'Hero cadence', 'IV–V–♭VI–♭VII': 'Hero climb', 'i–♭VII–♭VI–V': 'Andalusian', 'i–♭VI–♭VII–i': 'Rock run', 'i–♭VI–♭III–♭VII': 'Epic loop', 'i–iv–V–i': 'Baroque', '♭VI–♭VII–i–i': 'Rising hope', 'iv–♭VII–♭III–♭VI': 'Circle of fifths', 'I–♭VII–IV–I': 'Field march', 'i–IV–i–IV': 'Dorian vamp', 'i–♭II–i–♭II': 'Phrygian menace', 'I–II–I–II': 'Lydian float' };
  CL.progLabel = function (scale, prog) {
    const l = prog.map((c) => { const iv = chordIv(scale, c), r = ROM[cRoot(scale, c)], minor = iv[1] === 3; return (minor ? r.toLowerCase() : r) + (iv[2] === 6 ? '°' : iv[2] === 8 ? '+' : ''); }).join('–');
    return FAMOUS[l] ? FAMOUS[l] + ' · ' + l : l;
  };
  /* what a mood sounds like */
  CL.MOODS = {
    epic: { label: 'Epic', sc: ['minor', 'harmonic', 'dorian'], bpm: [140, 172], den: 0.62, syn: 0.2, leap: 0.28, dr: ['rock', 'metal', 'break', 'march'], bs: ['gallop', 'octave', 'eighth', 'sixteenth'], ar: ['up16', 'updown', 'stab'], hm: ['thirds', 'thirds', 'echo'], l8: ['Square Lead', 'Morph Lead', 'Thin Lead'], l16: ['Saw Lead', 'FM Brass', 'Glide Lead'], night: 0.6 },
    chill: { label: 'Chill', sc: ['major', 'dorian', 'lydian'], bpm: [82, 108], den: 0.36, syn: 0.3, leap: 0.15, sw: 0.3, dr: ['chill', 'lite', 'shuffle', 'half'], bs: ['long', 'rootfifth', 'walk'], ar: ['eighth', 'broken', 'macro'], hm: ['counter', 'none', 'thirds'], l8: ['Soft Square', 'Flute', 'Music Box'], l16: ['Flute', 'FM E-Piano', 'Chip Vox'], arpI: ['Music Box', 'Pluck', 'FM E-Piano'], night: 0.4 },
    uplifting: { label: 'Uplifting', sc: ['major', 'lydian', 'mixolydian'], bpm: [122, 154], den: 0.56, syn: 0.2, leap: 0.22, dr: ['rock', 'four', 'disco'], bs: ['octave', 'eighth', 'alt8'], ar: ['up16', 'eighth', 'stab'], hm: ['thirds', 'echo'], l8: ['Square Lead', 'Thin Lead', 'Morph Lead'], l16: ['Saw Lead', 'FM Brass', 'Square Lead'], night: 0.15 },
    dark: { label: 'Dark', sc: ['phrygian', 'harmonic', 'minor'], bpm: [84, 126], den: 0.4, syn: 0.3, leap: 0.2, dr: ['half', 'break', 'trap', 'lite'], bs: ['synco', 'long', 'offbeat'], ar: ['broken', 'gate', 'macro'], hm: ['counter', 'none'], l8: ['Nasal Pulse', 'Chip Vox', 'Reed'], l16: ['Chip Vox', 'Reed', 'Glide Lead'], night: 0.9 },
    playful: { label: 'Playful', sc: ['major', 'mixolydian', 'lydian'], bpm: [116, 152], den: 0.64, syn: 0.3, leap: 0.3, sw: 0.25, dr: ['shuffle', 'disco', 'latin', 'march', 'rock'], bs: ['alt8', 'rootfifth', 'octave'], ar: ['macro', 'stab', 'updown'], hm: ['thirds', 'echo'], l8: ['Thin Lead', 'Organ', 'Square Lead'], l16: ['Organ', 'FM Mallet', 'Reed'], arpI: ['Chord Arp', 'Pluck'], night: 0.15 },
    tense: { label: 'Tense', sc: ['harmonic', 'phrygian', 'minor', 'phrygDom'], bpm: [140, 178], den: 0.66, syn: 0.35, leap: 0.3, dr: ['break', 'dnb', 'metal', 'trap'], bs: ['sixteenth', 'gallop', 'synco'], ar: ['gate', 'up16'], hm: ['echo', 'thirds'], l8: ['Thin Lead', 'Morph Lead', 'Nasal Pulse'], l16: ['Saw Lead', 'Glide Lead', 'FM Brass'], night: 0.8 },
    dreamy: { label: 'Dreamy', sc: ['lydian', 'major', 'dorian'], bpm: [76, 102], den: 0.3, syn: 0.15, leap: 0.2, dr: ['lite', 'chill', 'none'], bs: ['long', 'rootfifth'], ar: ['broken', 'eighth', 'updown'], hm: ['none', 'counter'], l8: ['Flute', 'Music Box', 'Soft Square'], l16: ['FM Bell', 'Flute', 'FM E-Piano'], arpI: ['FM Bell', 'Music Box'], padI: 'Glass Pad', night: 0.7 },
    funky: { label: 'Funky', sc: ['dorian', 'mixolydian', 'minor'], bpm: [100, 128], den: 0.55, syn: 0.55, leap: 0.25, sw: 0.2, dr: ['break', 'latin', 'shuffle', 'disco', 'four'], bs: ['synco', 'walk', 'offbeat', 'octave'], ar: ['stab', 'gate'], hm: ['counter', 'echo'], l8: ['Reed', 'Organ', 'Chip Vox'], l16: ['FM E-Piano', 'Organ', 'Reed'], bassI: 'Pulse Bass', arpI: ['FM E-Piano', 'Pluck'], night: 0.4 },
  };
  /* what a game genre asks of its soundtrack */
  CL.GAMES = {
    rpg: { label: 'RPG', th: ['forest', 'castle', 'snow', 'desert', 'clouds'], dr: ['march', 'rock', 'lite'], bs: ['rootfifth', 'eighth'], ar: ['eighth', 'broken'], form: 'std' },
    arcade: { label: 'Arcade', sys: '8', th: ['synthwave', 'city', 'candy', 'space'], dr: ['four', 'rock', 'disco'], bs: ['octave', 'sixteenth'], ar: ['macro', 'up16'], form: 'short' },
    platformer: { label: 'Platformer', sys: '8', th: ['forest', 'clouds', 'candy', 'desert', 'snow'], dr: ['rock', 'shuffle'], bs: ['octave', 'alt8'], ar: ['eighth', 'updown'], form: 'std' },
    racing: { label: 'Racing', sys: '16', th: ['synthwave', 'city', 'desert'], dr: ['four', 'dnb'], bs: ['octave', 'sixteenth'], ar: ['gate', 'up16'], form: 'std' },
    shmup: { label: 'Shmup', th: ['space', 'volcano', 'city'], dr: ['rock', 'metal'], bs: ['octave', 'gallop'], ar: ['up16', 'updown'], form: 'std' },
    puzzle: { label: 'Puzzle', sys: '8', th: ['candy', 'snow', 'clouds', 'ocean'], dr: ['four', 'chill', 'disco'], bs: ['alt8', 'rootfifth'], ar: ['eighth', 'macro'], form: 'short' },
    fighting: { label: 'Fighting', sys: '16', th: ['volcano', 'city', 'castle', 'desert'], dr: ['break', 'metal'], bs: ['synco', 'gallop'], ar: ['gate', 'stab'], form: 'short' },
    horror: { label: 'Horror', sys: '8', th: ['haunted', 'castle', 'forest'], dr: ['half', 'lite'], bs: ['long', 'synco'], ar: ['broken', 'macro'], form: 'slow' },
    adventure: { label: 'Adventure', th: ['ocean', 'forest', 'desert', 'clouds', 'snow'], dr: ['rock', 'latin'], bs: ['eighth', 'rootfifth'], ar: ['eighth', 'up16'], form: 'std' },
    strategy: { label: 'Strategy', sys: '16', th: ['castle', 'snow', 'desert', 'space'], dr: ['march', 'half'], bs: ['rootfifth', 'long'], ar: ['stab', 'eighth'], form: 'slow' },
  };
  /* build a full style recipe from a mood and a game genre; d may pin name, bpm, scale, theme, sys */
  CL.mixStyle = function (d, seed) {
    const R = CL.rng(seed * 31 + 7), M = CL.MOODS[d.mood] || CL.MOODS.uplifting, G = CL.GAMES[d.game] || CL.GAMES.arcade;
    const scale = d.scale || pick(R, M.sc), pool = PROG[scale].slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const sys = d.sys || G.sys || (R() < 0.5 ? '8' : '16'), hot = M.den >= 0.5;
    /* the mood leads; the genre colours it, but never drains an energetic mood */
    const mix = (k) => { const g = (G[k] || []).filter((v) => !hot || !['lite', 'none', 'long', 'half'].includes(v)); return R() < 0.6 || !g.length ? pick(R, M[k]) : pick(R, g); };
    const inst = { lead: pick(R, sys === '16' ? M.l16 : M.l8) };
    if (M.arpI && R() < 0.7) inst.arp = pick(R, M.arpI); if (M.bassI && sys === '8') inst.bass = M.bassI; if (M.padI && sys === '16') inst.pad = M.padI;
    const ar = mix('ar'); if (ar === 'macro' && !inst.arp) inst.arp = 'Chord Arp';
    return X(d.id, d.name, M.label + ' · ' + G.label, {
      sys, bpm: d.bpm || Math.round(M.bpm[0] + R() * (M.bpm[1] - M.bpm[0])), scale, pA: [pool[0], pool[1]], pB: [pool[2 % pool.length], pool[3 % pool.length]],
      dr: mix('dr'), bs: mix('bs'), bsB: pick(R, M.bs), ar, arB: R() < 0.5 ? pick(R, M.ar) : undefined, hm: pick(R, M.hm),
      den: M.den + (R() - 0.5) * 0.1, syn: M.syn, leap: M.leap, sw: M.sw && R() < 0.5 ? M.sw : 0,
      th: d.th || pick(R, G.th), night: d.night != null ? !!d.night : R() < M.night, form: G.form, seed, inst, mood: d.mood, game: d.game,
    }, TECH[d.mood] || {});
  };
  /* the songbook: 100 songs, ten per game genre. name | mood | world | variant | bpm | scale | system */
  const BOOK = {
    rpg: 'Emberfall Keep|epic|castle|1|150|harmonic|16;Tavern at Dusk|chill|haunted|0|96|dorian|8;The Road Ahead|uplifting|forest|0|128|major|8;Crypt of Whispers|dark|castle|1|88|phrygian|8;Market Day Jig|playful|haunted|0|132|mixolydian|8;Dragon\'s Approach|tense|volcano|1|164|harmonic|16;Crystal Lake|dreamy|snow|1|84|lydian|16;Bard\'s Side Hustle|funky|forest|0|112|dorian|8;World Map|uplifting|clouds|0|120|major|16;Last Save Point|chill|snow|1|80|major|16',
    arcade: 'Insert Coin|uplifting|synthwave|1|148|major|8;High Score Fever|epic|city|1|160|minor|8;Pixel Paradise|chill|ocean|0|104|major|8;Game Over Blues|dark|city|1|96|minor|8;Bonus Stage|playful|candy|0|156|major|8;Last Life|tense|synthwave|1|172|phrygian|8;Attract Mode|dreamy|space|0|100|lydian|8;Cabinet Funk|funky|city|0|118|dorian|8;Multiball|uplifting|candy|1|152|mixolydian|8;Token Rain|playful|synthwave|0|140|major|8',
    platformer: 'Mossy Steps|uplifting|forest|0|136|major|8;Sky Bridge Sprint|epic|clouds|0|158|minor|8;Underwater Level|chill|ocean|1|92|dorian|8;Castle Basement|dark|castle|1|108|phrygian|8;Bouncy Mushrooms|playful|forest|0|144|major|8;Rising Lava|tense|volcano|0|170|harmonic|8;Cloud Nine|dreamy|clouds|1|96|lydian|8;Slide and Glide|funky|snow|0|120|mixolydian|8;Checkpoint!|uplifting|candy|0|142|major|8;Secret Warp|playful|space|0|128|lydian|8',
    racing: 'Green Light|uplifting|synthwave|0|160|major|16;Final Lap Fury|epic|synthwave|1|176|minor|16;Coastal Cruise|chill|ocean|0|108|major|16;Night Tunnel|dark|city|1|132|minor|16;Kart Chaos|playful|candy|0|150|mixolydian|8;Photo Finish|tense|city|1|178|harmonic|16;Sunset Highway|dreamy|synthwave|0|100|lydian|16;Drift Kings|funky|desert|0|124|dorian|16;Turbo Boost|epic|desert|1|168|phrygDom|16;Victory Podium|uplifting|clouds|0|138|major|16',
    shmup: 'Launch Sequence|uplifting|space|0|150|major|8;Armada|epic|space|1|168|harmonic|16;Drifting in Orbit|chill|space|0|90|dorian|16;Derelict Station|dark|space|1|100|phrygian|8;Asteroid Hopscotch|playful|space|0|146|mixolydian|8;Bullet Curtain|tense|volcano|1|180|minor|8;Nebula Lullaby|dreamy|space|1|82|lydian|16;Laser Disco|funky|city|1|126|dorian|16;Mothership|epic|volcano|0|156|phrygDom|16;Hyperjump|tense|synthwave|1|174|harmonic|8',
    puzzle: 'Falling Into Place|chill|candy|0|100|major|8;Chain Reaction|uplifting|candy|1|140|major|8;Brain Freeze|playful|snow|0|126|mixolydian|8;One Move Left|tense|city|1|150|harmonic|8;Zen Garden|dreamy|clouds|0|78|lydian|16;Clockwork Minds|dark|castle|1|104|minor|8;Match Three Mambo|funky|ocean|0|116|dorian|8;Perfect Clear|epic|snow|1|152|minor|8;Tea and Tiles|chill|haunted|0|88|major|8;Hint Button|playful|clouds|0|118|major|8',
    fighting: 'Round One|epic|city|0|162|minor|16;Dojo Sunrise|uplifting|clouds|1|134|major|16;Rooftop Rumble|funky|city|1|122|dorian|16;Shadow Stance|dark|forest|1|110|phrygian|16;Final Round|tense|volcano|1|176|harmonic|16;Training Mode|chill|snow|0|104|dorian|16;Crowd Favourite|playful|desert|0|148|mixolydian|16;Perfect K.O.|epic|volcano|0|170|phrygDom|16;Temple Duel|tense|desert|1|156|phrygDom|8;Champion\'s Rest|dreamy|ocean|1|86|lydian|16',
    horror: 'Don\'t Look Back|tense|haunted|1|160|harmonic|8;Empty Hallway|dark|haunted|1|76|phrygian|8;Safe Room|chill|castle|1|84|dorian|16;Music Box Attic|dreamy|haunted|1|72|harmonic|16;Something Follows|dark|forest|1|96|minor|8;Trick or Treat|playful|haunted|0|138|harmonic|8;The Thing Below|epic|volcano|1|148|phrygian|16;Ghost Dance|funky|haunted|1|114|dorian|8;Dawn Survivor|uplifting|forest|0|118|major|8;Static|tense|city|1|142|phrygian|8',
    adventure: 'Set Sail|uplifting|ocean|0|132|major|8;Lost Temple|dark|desert|1|98|phrygDom|8;Canopy Walk|chill|forest|0|100|lydian|8;Storm Crossing|epic|ocean|1|158|minor|16;Monkey Business|playful|forest|0|140|mixolydian|8;Rope Bridge|tense|desert|0|152|harmonic|8;Northern Lights|dreamy|snow|1|80|lydian|16;Oasis Groove|funky|desert|0|110|dorian|8;Summit|epic|snow|0|144|dorian|16;Treasure Found|uplifting|candy|1|150|major|8',
    strategy: 'War Council|epic|castle|0|126|harmonic|16;Peacetime|chill|castle|0|92|major|16;Build Order|uplifting|clouds|0|124|major|16;Fog of War|dark|snow|1|90|phrygian|16;Tiny Kingdoms|playful|castle|0|120|mixolydian|8;Siege|tense|castle|1|148|minor|16;Star Charts|dreamy|space|0|84|lydian|16;Trade Routes|funky|desert|0|108|dorian|16;Long March|epic|snow|0|112|minor|16;Golden Age|uplifting|desert|0|116|major|16',
  };
  CL.SONGBOOK = [];
  Object.keys(BOOK).forEach((game) => BOOK[game].split(';').forEach((row) => {
    const [name, mood, th, night, bpm, scale, sys] = row.split('|'), i = CL.SONGBOOK.length;
    CL.SONGBOOK.push(CL.mixStyle({ id: 'sb' + (i + 1), name, game, mood, th, night: night === '1', bpm: +bpm, scale, sys }, 5003 + i * 197));
  }));
  /* Blueprints: the craft of twelve landmark 8-bit pieces, written down as recipes.
     Each one composes a new, original track with the same anatomy — never the original's notes. */
  const BP = (id, name, studies, anatomy, o) => Object.assign(X(id, name, studies, o, TECH[o.mood]), { bp: true, studies, anatomy });
  CL.BLUEPRINTS = [
    BP('bp-calypso', 'Calypso Overworld', 'Super Mario Bros. “Ground Theme” — Koji Kondo, 1985',
      ['Swing and constant syncopation in a bright major key', 'Short, bouncing staccato notes — the tune jumps like the player', 'Walking bass on the triangle, chord stabs on the second pulse', 'A borrowed ♭VI–♭VII lift before coming home'],
      { mood: 'playful', game: 'platformer', bpm: 104, sw: 0.3, scale: 'major', pA: [[0, 5, 3, 4], [0, 3, 4, 0]], pB: [[0, 3, mn(5), mn(6)], [3, 4, mn(5), mn(6)]], dr: 'latin', bs: 'walk', ar: 'stab', hm: 'thirds', den: 0.6, syn: 0.7, leap: 0.3, gate: 0.5, orn: 0.3, cw: { pu: 3, of: 2, es: 1.3 }, th: 'forest', seed: 31001, inst: { lead: 'Square Lead' } }),
    BP('bp-robot', 'Robot Rock', 'Mega Man 2 stage themes — Takashi Tateishi, 1988',
      ['A rock band squeezed into four channels', 'Driving eighth-note bass that never lets go', 'Lead doubled by a quieter echo on the second pulse', 'Minor key runs up ♭VI–♭VII–i, with drum fills into every section'],
      { mood: 'epic', game: 'platformer', bpm: 168, scale: 'minor', pA: [[0, 5, 6, 0], [0, 6, 5, 6]], pB: [[5, 6, 0, 0], [3, 5, 6, hV]], dr: 'rock', bs: 'eighth', bsB: 'sixteenth', ar: 'up16', hm: 'echo', den: 0.65, syn: 0.35, slides: 0.3, ghost: 0.2, th: 'city', night: true, seed: 31002, inst: { lead: 'Morph Lead' } }),
    BP('bp-gothic', 'Gothic Baroque', 'Castlevania “Vampire Killer” — Kinuyo Yamashita & Satoe Terashima, 1986',
      ['Baroque writing at rock tempo', 'Minor key with a major V chord pulling back to the tonic', 'A sixteenth-note bass motor under everything', 'The melody climbs in sequences while a counter-line answers'],
      { mood: 'tense', game: 'horror', bpm: 132, scale: 'minor', pA: [[0, 3, hV, 0], [0, 6, 5, hV]], pB: [[3, 6, 2, 5], [5, 6, hV, 0]], dr: 'rock', bs: 'sixteenth', bsB: 'pedal', ar: 'broken', hm: 'counter', den: 0.7, syn: 0.15, leap: 0.14, orn: 0.4, cw: { ss: 2.5, ee: 1.5 }, th: 'castle', night: true, seed: 31003, inst: { lead: 'Thin Lead' } }),
    BP('bp-cascade', 'Crystal Cascade', 'Final Fantasy “Prelude” — Nobuo Uematsu, 1987',
      ['No melody at all: the arpeggio is the piece', 'One line rising and falling through four octaves like a harp', 'Slow chord changes, no drums, long bass notes', 'Borrowed ♭VI–♭VII at the end of the loop opens the sky'],
      { sys: '16', mood: 'dreamy', game: 'rpg', bpm: 84, scale: 'major', pA: [[0, 5, 3, 4], [0, 2, 3, 4]], pB: [[0, 5, mn(5), mn(6)], [3, 4, mn(5), mn(6)]], dr: 'none', bs: 'long', ar: 'cascade', hm: 'none', noLead: true, den: 0.2, form: 'ambient', th: 'snow', night: true, seed: 31004, inst: { arp: 'Music Box', pad: 'Glass Pad', harm: 'Flute' }, fx: { echo: 0.42, echoFb: 0.45 } }),
    BP('bp-march', 'Field March', 'The Legend of Zelda overworld — Koji Kondo, 1986',
      ['A heroic march: dotted rhythms and fanfare leaps', 'Major key brightened by a borrowed ♭VII chord', 'Snare rolls keep the legs moving', 'Second pulse harmonises the tune in thirds like a brass section'],
      { mood: 'epic', game: 'adventure', bpm: 138, scale: 'major', pA: [[0, mx(6), 3, 0], [0, 0, mx(6), 4]], pB: [[3, 4, mn(5), mn(6)], [5, 3, 4, 4]], dr: 'march', bs: 'rootfifth', ar: 'stab', hm: 'thirds', den: 0.55, syn: 0.2, leap: 0.4, cw: { dt: 3, es: 2, q: 1.3 }, th: 'castle', seed: 31005, inst: { lead: 'Square Lead' } }),
    BP('bp-blocks', 'Block Dance', 'Tetris “Type A” — Hirokazu Tanaka’s 1989 arrangement of the folk song Korobeiniki',
      ['A minor-key folk dance that wants to speed up', 'Oom-pah bass hopping between root, fifth and octave', 'Even eighth-note melody that anyone can whistle', 'Two short halves that answer each other and loop forever'],
      { mood: 'playful', game: 'puzzle', bpm: 144, scale: 'harmonic', pA: [[0, 4, 0, 4], [0, 3, 4, 0]], pB: [[3, 0, 4, 0], [3, 3, 4, 4]], dr: 'four', bs: 'alt8', ar: 'eighth', hm: 'thirds', den: 0.6, syn: 0.1, leap: 0.2, gate: 0.8, cw: { ee: 2.2, q: 1.5, dt: 1.3 }, form: 'short', th: 'snow', seed: 31006 }),
    BP('bp-planet', 'Lonely Planet', 'Metroid — Hirokazu “Hip” Tanaka, 1986',
      ['Atmosphere first: almost nothing to hum', 'Sparse notes with long silences and deep echo', 'A dark mode that never resolves', 'Music and sound effects blur into one'],
      { mood: 'dark', game: 'adventure', bpm: 92, scale: 'phrygian', pA: [[0, 1, 0, 1], [0, 0, 1, 0]], pB: [[0, 6, 0, 1], [5, 6, 0, 0]], dr: 'none', bs: 'long', ar: 'broken', hm: 'none', trio: true, den: 0.16, syn: 0.3, leap: 0.4, slides: 0.5, orn: 0, form: 'slow', th: 'space', seed: 31007, inst: { lead: 'Nasal Pulse', arp: 'Pluck' }, fx: { echo: 0.5, echoFb: 0.55, echoTime: 6 } }),
    BP('bp-lunar', 'Lunar Anthem', 'DuckTales “The Moon” — Hiroshige Tonomura, 1989',
      ['A long, singing melody you could put words to', 'Racing arpeggios underneath keep it weightless', 'Major key, wide leaps up, slow vibrato on held notes', 'The echo voice makes one pulse sound like two'],
      { mood: 'uplifting', game: 'platformer', bpm: 150, scale: 'major', pA: [[0, 4, 5, 3], [3, 4, 2, 5]], pB: [[3, 4, 5, 5], [3, 4, 0, 0]], dr: 'rock', bs: 'eighth', ar: 'up16', hm: 'echo', den: 0.34, syn: 0.2, leap: 0.4, slides: 0.35, cw: { q: 2, h: 2, dt: 1.5 }, th: 'space', night: true, seed: 31008, inst: { lead: 'Square Lead' }, leadFx: { vib: 22, vibDelay: 0.2 } }),
    BP('bp-sid', 'SID Virtuoso', 'Commodore 64 — Rob Hubbard, Martin Galway and the SID school, 1985–88',
      ['Three voices only, so chords become lightning-fast arpeggios', 'A pulse lead whose colour shifts while the note is held', 'Long forms: short passages hand the tune from sound to sound', 'Syncopated bass and breakbeat drums'],
      { mood: 'funky', game: 'arcade', bpm: 126, scale: 'minor', pA: [[0, 5, 2, 6], [0, dr4, 5, 6]], pB: [[5, 6, 0, 0], [3, 6, 2, 5]], dr: 'break', bs: 'synco', bsB: 'octave', ar: 'macro', hm: 'none', trio: true, den: 0.6, syn: 0.5, leap: 0.3, form: 'long', th: 'synthwave', night: true, seed: 31009, inst: { lead: 'Morph Lead', arp: 'Chord Arp', bass: 'Pulse Bass' }, arpFx: { arpHz: 50 } }),
    BP('bp-dub', 'Dub Cut', 'Wrecking Crew and Balloon Fight — Hirokazu “Hip” Tanaka, 1984–85',
      ['Borrowed from dub and reggae: the tune drops out on purpose', 'Whole sections of drums and bass alone', 'Off-beat bass that leaves space', 'Heavy echo so the missing melody still hangs in the air'],
      { mood: 'funky', game: 'puzzle', bpm: 112, scale: 'dorian', pA: [[0, 3, 0, 3], [0, 6, 3, 0]], pB: [[2, 6, 3, 0], [3, 0, 6, 0]], dr: 'half', bs: 'offbeat', bsB: 'synco', ar: 'stab', hm: 'echo', den: 0.45, syn: 0.6, form: 'dub', th: 'desert', night: true, seed: 31010, inst: { lead: 'Reed', bass: 'Pulse Bass' }, fx: { echo: 0.45, echoFb: 0.5 } }),
    BP('bp-euro', 'Euro Arp Storm', 'The European school — Tim Follin and Neil Baldwin on the NES, 1989–91',
      ['Fast-arpeggio chords standing in for a whole band', 'Notes alternated across two channels for an echo that is not there', 'A wide vibrato that arrives late on held notes', 'Prog-rock energy at breakneck tempo'],
      { mood: 'tense', game: 'shmup', bpm: 156, scale: 'minor', pA: [[0, 5, 6, hV], [0, 6, 5, 6]], pB: [[3, 5, 6, 0], [5, 6, hV, 0]], dr: 'break', bs: 'sixteenth', ar: 'macro', hm: 'echo', den: 0.68, syn: 0.4, leap: 0.3, form: 'long', th: 'volcano', night: true, seed: 31011, inst: { lead: 'Thin Lead', arp: 'Chord Arp' }, leadFx: { vib: 38, vibDelay: 0.22, vibRate: 6.5 }, arpFx: { arpHz: 50 } }),
    BP('bp-anthem', 'New Retro Anthem', 'Shovel Knight — Jake Kaufman, 2014 (NES plus three expansion channels)',
      ['The classic four channels with extra voices layered on top', 'An anthem built to be sung, harmonised in thirds', 'Dense arrangement: lead, harmony, arpeggio, pad, bass and drums at once', 'Old-school limits, modern harmony with borrowed chords'],
      { sys: '16', mood: 'epic', game: 'platformer', bpm: 156, scale: 'major', pA: [[0, 4, 5, 3], [0, 3, mn(5), mn(6)]], pB: [[3, 4, 2, 5], [3, 4, mn(5), mn(6)]], dr: 'rock', bs: 'octave', ar: 'up16', hm: 'thirds', den: 0.6, syn: 0.3, leap: 0.3, th: 'castle', seed: 31012, inst: { lead: 'Square Lead', harm: 'Thin Lead', arp: 'Pluck', bass: 'Tri Bass', kit: 'Kit · NES', pad: 'Soft Pad' }, fx: { lp: 16000, echo: 0.2 } }),
  ];
  CL.findStyle = (id) => CL.STYLES.find((s) => s.id === id) || CL.SONGBOOK.find((s) => s.id === id) || CL.BLUEPRINTS.find((s) => s.id === id);

  const FORMS = (CL.FORMS = { std: ['I', 'A', 'A2', 'B', 'A2', 'C', 'B', 'B2'], short: ['A', 'A2', 'B', 'A2', 'B2'], slow: ['I', 'A', 'A2', 'C', 'B', 'B2'], ambient: ['A', 'A2', 'B', 'A2'], dub: ['I', 'A', 'D', 'A2', 'B', 'D', 'B2'], long: ['I', 'A', 'A2', 'B', 'D', 'A2', 'C', 'B', 'B2'] });
  CL.FORM_NAMES = { std: 'Intro · A · A2 · B · A2 · Break · B · B2', short: 'A · A2 · B · A2 · B2', slow: 'Intro · A · A2 · Break · B · B2', ambient: 'A · A2 · B · A2', dub: 'Intro · A · Drop · A2 · B · Drop · B2', long: 'Intro · A · A2 · B · Drop · A2 · Break · B · B2' };
  const SEC_NAME = { I: 'Intro', A: 'A', A2: 'A2', B: 'B', B2: 'B2', C: 'Break', D: 'Drop' };
  const COLORS = { lead: '#ff4d7e', harm: '#ffb54d', arp: '#59e0ff', bass: '#c59bff', drums: '#6fe0a8', pad: '#ff9f5a' };
  CL.TRACK_COLORS = ['#ff4d7e', '#ffb54d', '#59e0ff', '#c59bff', '#6fe0a8', '#ff9f5a', '#efe6d2', '#98a2cc'];
  let uid = 1;
  CL.tid = () => 't' + Date.now().toString(36) + (uid++).toString(36);
  CL.mkTrack = function (role, name, preset, o) {
    return Object.assign({ id: CL.tid(), role, name, color: COLORS[role] || CL.TRACK_COLORS[6], vol: 0.8, pan: 0, send: 0.1, mute: false, solo: false, drums: role === 'drums', inst: CL.makeInst(preset) }, o || {});
  };
  function instSet(sys, ov) {
    const s = sys === '16'
      ? { lead: 'Saw Lead', harm: 'Soft Square', arp: 'FM Mallet', bass: 'FM Bass', kit: 'Kit · 16-bit', pad: 'Soft Pad' }
      : { lead: 'Square Lead', harm: 'Thin Lead', arp: 'Pluck', bass: 'Tri Bass', kit: 'Kit · NES', pad: null };
    return Object.assign(s, ov || {});
  }

  CL.compose = function (styleId, seed, opts) {
    opts = opts || {};
    const st = (styleId && typeof styleId === 'object' ? styleId : CL.findStyle(styleId)) || CL.STYLES[0];
    seed = seed == null ? st.seed : seed;
    const R = CL.rng(seed), sys = opts.sys && opts.sys !== 'auto' ? opts.sys : st.sys, e = opts.energy || 0;
    const key = opts.key != null ? opts.key : pick(R, [0, 2, 4, 5, 7, 9, 10, 3]);
    const scale = st.scale, B = CL.bases(key);
    const convert = sys !== st.sys;
    const IS = instSet(sys, convert ? {} : st.inst);
    const tracks = [
      CL.mkTrack('lead', 'Lead', IS.lead, { vol: 0.9, send: 0.25 }),
      CL.mkTrack('harm', 'Harmony', IS.harm, { vol: 0.62, pan: 0.25, send: 0.2 }),
      CL.mkTrack('arp', 'Arp', IS.arp, { vol: 0.62, pan: -0.3, send: 0.3 }),
      CL.mkTrack('bass', 'Bass', IS.bass, { vol: 0.82, send: 0 }),
      CL.mkTrack('drums', 'Drums', IS.kit, { vol: 0.72, send: 0.04 }),
    ];
    if (IS.pad) tracks.push(CL.mkTrack('pad', 'Pad', IS.pad, { vol: 0.5, send: 0.3 }));
    const T = {}; tracks.forEach((t) => (T[t.role] = t));
    const pA = pick(R, st.pA), pB = pick(R, st.pB);
    const den = Math.max(0.12, Math.min(0.9, st.den + 0.15 * e));
    const PA = { den, syn: st.syn, leap: st.leap, lo: -3, hi: 7, start: pick(R, [0, 2, 4]), cw: st.cw };
    const PB = { den: Math.min(0.95, den + 0.1), syn: st.syn, leap: st.leap + 0.05, lo: 0, hi: 8, start: pick(R, [4, 5, 7]), cw: st.cw };
    const PC = { den: 0.12, syn: 0, leap: 0.1, lo: -2, hi: 6, start: 2 };
    /* A asks, A2 answers; B asks higher, B2 answers */
    const O = (ph) => ornament(ph, st.orn, R);
    const phA = O(leadPhrase(R, pA, PA, null, false)), phA2 = O(leadPhrase(R, pA, PA, phA.motif, true)), phB = O(leadPhrase(R, pB, PB, null, false)), phB2 = O(leadPhrase(R, pB, PB, phB.motif, true)), phC = leadPhrase(R, pA, PC, null, true);
    const EX = { gate: st.gate, slides: st.slides, R };
    const hm2 = st.hm === 'none' ? 'octave' : st.hm === 'echo' ? 'thirds' : st.hm;
    const form = FORMS[opts.form || st.form] || FORMS.std, kinds = [...new Set(form)], patterns = [];
    if (st.leadFx && T.lead) Object.assign(T.lead.inst, st.leadFx);
    if (st.arpFx && T.arp) Object.assign(T.arp.inst, st.arpFx);
    if (st.hm === 'double' && T.harm) { T.harm.inst = Object.assign({}, T.lead.inst, { det: 10 }); T.harm.vol = 0.5; T.harm.pan = 0.3; T.lead.pan = -0.15; }
    for (const k of kinds) {
      const n = {}, prog = k === 'B' || k === 'B2' ? pB : pA;
      const put = (role, notes) => { if (T[role] && notes && notes.length) n[T[role].id] = notes; };
      if (k === 'I') {
        put('arp', arpPart(R, prog, scale, B.arp, st.ar === 'none' ? 'eighth' : st.ar)); put('bass', bassPart(R, prog, scale, B.bass, 'long'));
        put('drums', drumPart(R, 4, st.dr === 'none' ? 'none' : 'lite', { fill: true })); put('pad', padPart(prog, scale, B.pad));
      } else if (k === 'D') {
        /* the dub cut: melody out, drums and bass alone */
        put('bass', bassPart(R, prog, scale, B.bass, st.bs)); put('drums', drumPart(R, 4, st.dr, { fill: true, ghost: st.ghost }));
      } else if (k === 'C') {
        const lead = toNotes(phC, scale, B.lead, 0.75, EX); if (!st.noLead) put('lead', lead);
        put('arp', arpPart(R, prog, scale, B.arp, st.ar === 'cascade' ? 'cascade' : 'macro')); put('bass', bassPart(R, prog, scale, B.bass, 'long'));
        put('drums', drumPart(R, 4, st.dr === 'none' ? 'none' : 'lite', { fill: true })); put('pad', padPart(prog, scale, B.pad));
        if (!st.trio) put('harm', harmPart(R, lead, phC, prog, scale, B.lead, 'counter'));
      } else {
        const isB = k[0] === 'B', two = k.length > 1, ph = k === 'A' ? phA : k === 'A2' ? phA2 : k === 'B' ? phB : phB2;
        const lead = toNotes(ph, scale, B.lead, 0.85, EX); if (!st.noLead) put('lead', lead);
        if (st.noLead) { if (two) put('harm', harmPart(R, [], ph, prog, scale, B.lead, 'counter')); }
        else if (!st.trio) put('harm', harmPart(R, lead, ph, prog, scale, B.lead, two ? hm2 : st.hm));
        put('arp', arpPart(R, prog, scale, B.arp, isB ? st.arB || st.ar : st.ar));
        put('bass', bassPart(R, prog, scale, B.bass, isB ? st.bsB || st.bs : st.bs));
        put('drums', drumPart(R, 4, st.dr, { fill: two || isB, big: isB, crash: isB || two, ghost: st.ghost }));
        put('pad', padPart(prog, scale, B.pad));
      }
      /* shared-channel feel: the bass steps aside on every kick */
      if (st.duck && T.bass && T.drums && n[T.bass.id] && n[T.drums.id]) {
        const kicks = new Set(n[T.drums.id].filter((d) => d.p === 36).map((d) => d.s)), out = [];
        for (const q of n[T.bass.id]) { if (kicks.has(q.s) && q.l <= 2) { if (q.l > 1) out.push(Object.assign({}, q, { s: q.s + 1, l: q.l - 1 })); } else out.push(q); }
        if (out.length) n[T.bass.id] = out;
      }
      patterns.push({ name: SEC_NAME[k], ch: prog.slice(), n });
    }
    const dna = JSON.parse(JSON.stringify(Object.assign({}, st, { pA: [pA], pB: [pB], key, sys })));
    const fx = Object.assign(sys === '16' ? { bits: 16, lp: 12000, echo: 0.3, echoTime: 3, echoFb: 0.38, vol: 0.9 } : { bits: 16, lp: 18000, echo: 0.14, echoTime: 3, echoFb: 0.3, vol: 0.9 }, st.fx || {});
    return {
      v: 1, name: opts.name || st.name, bpm: Math.round(st.bpm * (1 + 0.1 * e)), swing: st.sw, steps: 64, key, scale,
      fx, world: { theme: st.th, night: !!st.night, seed: seed & 0xffff },
      tracks, patterns, order: form.map((k) => kinds.indexOf(k)), meta: { style: st.id, seed, sys, mood: st.mood, game: st.game, dna },
    };
  };

  CL.blankSong = function () {
    const tracks = [
      CL.mkTrack('lead', 'Pulse 1', 'Square Lead', { send: 0.2 }), CL.mkTrack('harm', 'Pulse 2', 'Thin Lead', { vol: 0.55, pan: 0.25 }),
      CL.mkTrack('arp', 'Arp', 'Pluck', { vol: 0.5, pan: -0.3, send: 0.25 }), CL.mkTrack('bass', 'Triangle', 'Tri Bass', { vol: 0.85, send: 0 }), CL.mkTrack('drums', 'Noise', 'Kit · NES', { send: 0.04 }),
    ];
    return { v: 1, name: 'New Track', bpm: 130, swing: 0, steps: 64, key: 0, scale: 'minor', fx: { bits: 16, lp: 18000, echo: 0.14, echoTime: 3, echoFb: 0.3, vol: 0.9 },
      world: { theme: 'synthwave', night: true, seed: (Math.random() * 65535) | 0 }, tracks, patterns: [{ name: 'A', ch: [0, 5, 6, 4], n: {} }], order: [0], meta: { style: 'blank', sys: '8' } };
  };

  /* ---------- smart tools ---------- */
  CL.detectChords = function (song, pat) {
    const bars = Math.ceil(song.steps / 16);
    if (pat.ch && pat.ch.length >= bars) return pat.ch.slice(0, bars);
    const sc = SC[song.scale] || SC.minor, out = [];
    for (let b = 0; b < bars; b++) {
      const h = new Float32Array(12); let any = false;
      for (const tr of song.tracks) {
        if (tr.drums) continue;
        for (const n of pat.n[tr.id] || []) {
          const a = Math.max(n.s, b * 16), z = Math.min(n.s + n.l, b * 16 + 16); if (z <= a) continue;
          h[mod(n.p - song.key, 12)] += (z - a) * (tr.role === 'bass' ? 2.5 : 1); any = true;
        }
      }
      let best = out.length ? out[out.length - 1] : 0, bs = -1;
      if (any) for (let c = 0; c < 7; c++) { const iv = chordIv(song.scale, c), r = sc[c]; const s = h[r] * 1.6 + h[mod(r + iv[1], 12)] + h[mod(r + iv[2], 12)]; if (s > bs) { bs = s; best = c; } }
      out.push(best);
    }
    return out;
  };
  CL.PART_STYLES = {
    bass: ['eighth', 'octave', 'rootfifth', 'alt8', 'walk', 'long', 'offbeat', 'gallop', 'synco', 'sixteenth', 'pedal'],
    arp: ['up16', 'updown', 'broken', 'eighth', 'macro', 'stab', 'gate', 'cascade'],
    drums: CL.DRUM_STYLES.filter((s) => s !== 'none'),
    harm: ['thirds', 'echo', 'octave', 'counter'], lead: ['calm', 'normal', 'busy'], pad: ['triads'],
  };
  /* write a generated part for one track of one pattern; returns the note count */
  CL.genPart = function (song, pi, tr, role, style, seed) {
    const pat = song.patterns[pi], R = CL.rng(seed == null ? (Math.random() * 1e9) | 0 : seed), B = CL.bases(song.key), sc = SC[song.scale] ? song.scale : 'minor';
    const bars = Math.ceil(song.steps / 16); let prog = CL.detectChords(song, pat); while (prog.length < 4) prog = prog.concat(prog);
    const S = CL.PART_STYLES[role] || [], stl = S.includes(style) ? style : S.length ? pick(R, S) : '';
    let notes = [];
    const leadTr = song.tracks.find((t) => t.role === 'lead' && t !== tr), leadNotes = leadTr ? pat.n[leadTr.id] || [] : [];
    if (role === 'bass') notes = bassPart(R, prog.slice(0, bars), sc, B.bass, stl);
    else if (role === 'arp') notes = arpPart(R, prog.slice(0, bars), sc, B.arp, stl);
    else if (role === 'pad') notes = padPart(prog.slice(0, bars), sc, B.pad);
    else if (role === 'drums') notes = drumPart(R, bars, stl, { fill: true });
    else if (role === 'harm') {
      if (stl === 'counter' || !leadNotes.length) notes = harmPart(R, [], null, prog.slice(0, bars), sc, B.lead, 'counter');
      else if (stl === 'thirds') { const s = SC[sc]; notes = leadNotes.filter((n) => n.l >= 2).map((n) => { const pc = mod(n.p - song.key, 12); let i = s.indexOf(pc); if (i < 0) return { s: n.s, l: n.l, p: n.p - 3, v: 0.55 }; const lo = s[mod(i - 2, 7)]; return { s: n.s, l: n.l, p: n.p - mod(pc - lo, 12), v: 0.55 }; }); }
      else notes = harmPart(R, leadNotes, null, prog.slice(0, bars), sc, B.lead, stl);
    } else {
      const den = stl === 'calm' ? 0.3 : stl === 'busy' ? 0.75 : 0.55; notes = [];
      for (let o = 0; o < bars; o += 4) {
        const pr = prog.slice(o, o + 4); while (pr.length < 4) pr.push(pr[pr.length - 1] || 0);
        toNotes(leadPhrase(R, pr, { den, syn: 0.25, leap: 0.22, lo: -3, hi: 8, start: pick(R, [0, 2, 4]) }), sc, B.lead, 0.85).forEach((n) => { n.s += o * 16; if (n.s < song.steps) notes.push(n); });
      }
    }
    notes = notes.filter((n) => n.s < song.steps).map((n) => { n.l = Math.min(n.l, song.steps - n.s); return n; });
    pat.n[tr.id] = notes; return notes.length;
  };
  CL.humanize = function (notes, amt) { for (const n of notes) n.v = Math.max(0.2, Math.min(1, (n.v == null ? 0.8 : n.v) + (Math.random() - 0.5) * (amt || 0.2))); };
  CL.transpose = function (song, semi) {
    for (const p of song.patterns) for (const tr of song.tracks) if (!tr.drums) for (const n of p.n[tr.id] || []) n.p = Math.max(12, Math.min(108, n.p + semi));
    song.key = mod(song.key + semi, 12);
  };
  /* build a full structure (intro / A / A2 / B / break) out of one pattern */
  CL.autoArrange = function (song, pi, seed) {
    const R = CL.rng(seed == null ? (Math.random() * 1e9) | 0 : seed), src = song.patterns[pi], prog = CL.detectChords(song, src);
    const clone = (name) => ({ name, ch: prog.slice(), n: JSON.parse(JSON.stringify(src.n)) });
    const by = (role) => song.tracks.filter((t) => t.role === role);
    const A = clone('A'), A2 = clone('A2'), I = clone('Intro'), C = clone('Break'), B = clone('B');
    for (const t of song.tracks) { if (t.role === 'lead' || t.role === 'harm') delete I.n[t.id]; if (t.drums) { I.n[t.id] = drumPart(R, 4, 'lite', { fill: true }); C.n[t.id] = drumPart(R, 4, 'lite', { fill: true }); A2.n[t.id] = (A2.n[t.id] || []).filter((n) => n.s < song.steps - 4).concat([0, 1, 2, 3].map((i) => ({ s: song.steps - 4 + i, l: 1, p: 38, v: 0.5 + i * 0.13 }))); } }
    song.patterns = [I, A, A2, B, C];
    by('bass').forEach((t) => { CL.genPart(song, 0, t, 'bass', 'long', (R() * 1e9) | 0); CL.genPart(song, 4, t, 'bass', 'long', (R() * 1e9) | 0); });
    by('harm').forEach((t) => CL.genPart(song, 2, t, 'harm', 'thirds', (R() * 1e9) | 0));
    B.ch = [prog[2 % prog.length], prog[3 % prog.length], prog[0], prog[3 % prog.length]];
    by('lead').forEach((t) => CL.genPart(song, 3, t, 'lead', 'busy', (R() * 1e9) | 0));
    by('bass').forEach((t) => CL.genPart(song, 3, t, 'bass', 'octave', (R() * 1e9) | 0));
    by('arp').forEach((t) => CL.genPart(song, 3, t, 'arp', 'up16', (R() * 1e9) | 0));
    by('pad').forEach((t) => CL.genPart(song, 3, t, 'pad', 'triads', 1));
    by('harm').forEach((t) => CL.genPart(song, 3, t, 'harm', 'thirds', (R() * 1e9) | 0));
    song.order = [0, 1, 2, 3, 2, 4, 3];
  };
})();
