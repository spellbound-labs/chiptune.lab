/* CHIPTUNE.LAB — audio → chip: tempo / pitch / drum transcription into an editable song, plus a plain bit-crusher */
(function () {
  'use strict';
  const CL = (window.CL = window.CL || {});
  const mod = (a, n) => ((a % n) + n) % n;
  const tick = () => new Promise((r) => setTimeout(r, 0));

  const ffts = {};
  function fftPlan(n) {
    if (ffts[n]) return ffts[n];
    const rev = new Uint32Array(n), bits = Math.log2(n), cos = new Float32Array(n / 2), sin = new Float32Array(n / 2), win = new Float32Array(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b); rev[i] = r; win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)); }
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
    return (ffts[n] = { rev, cos, sin, win, re: new Float32Array(n), im: new Float32Array(n) });
  }
  /* windowed magnitude spectrum of x[start .. start+n) into out[0 .. n/2] */
  function spectrum(x, start, n, out) {
    const P = fftPlan(n), re = P.re, im = P.im;
    for (let i = 0; i < n; i++) { const j = start + i; re[P.rev[i]] = j >= 0 && j < x.length ? x[j] * P.win[i] : 0; im[i] = 0; }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) for (let j = 0, k = 0; j < half; j++, k += step) {
        const tr = re[i + j + half] * P.cos[k] + im[i + j + half] * P.sin[k], ti = im[i + j + half] * P.cos[k] - re[i + j + half] * P.sin[k];
        re[i + j + half] = re[i + j] - tr; im[i + j + half] = im[i + j] - ti; re[i + j] += tr; im[i + j] += ti;
      }
    }
    for (let i = 0; i <= n / 2; i++) out[i] = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
    return out;
  }

  const KR_MAJ = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const KR_MIN = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
  function detectKey(hist, bh, bt) {
    let best = { key: 0, scale: 'minor', s: -1e9 };
    for (let k = 0; k < 12; k++) for (const [nm, pr] of [['major', KR_MAJ], ['minor', KR_MIN]]) {
      let s = 0, ma = 0, mb = 0; for (let i = 0; i < 12; i++) { ma += hist[i]; mb += pr[i]; } ma /= 12; mb /= 12;
      let da = 0, db = 0; for (let i = 0; i < 12; i++) { const a = hist[mod(i + k, 12)] - ma, b = pr[i] - mb; s += a * b; da += a * a; db += b * b; }
      s /= Math.sqrt(da * db) || 1; if (bt) s += (0.45 * bh[k]) / bt;
      /* how much of the music the scale actually covers weighs most */
      const sc = CL.SCALES[nm]; let cov = 0, tot = 0; for (let i = 0; i < 12; i++) { tot += hist[i]; if (sc.includes(mod(i - k, 12))) cov += hist[i]; } s += 4 * (tot ? cov / tot : 0);
      if (s > best.s) best = { key: k, scale: nm, s };
    }
    return best;
  }

  CL.Convert = {
    async decode(file, ctx) {
      const ab = await file.arrayBuffer();
      return await new Promise((res, rej) => { const p = ctx.decodeAudioData(ab, res, rej); if (p && p.catch) p.catch(rej); });
    },
    async mono(buf, sr, maxSec) {
      const dur = Math.min(buf.duration, maxSec || 180), OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const ctx = new OAC(1, Math.ceil(dur * sr), sr), s = ctx.createBufferSource(); s.buffer = buf; s.connect(ctx.destination); s.start();
      return (await ctx.startRendering()).getChannelData(0);
    },
    crush(buf, ctx, rate, bits) {
      const out = ctx.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate), hold = buf.sampleRate / rate, L = Math.pow(2, bits - 1);
      for (let c = 0; c < buf.numberOfChannels; c++) {
        const a = buf.getChannelData(c), b = out.getChannelData(c); let acc = hold, cur = 0;
        for (let i = 0; i < a.length; i++) { acc += 1; if (acc >= hold) { acc -= hold; cur = Math.max(-1, Math.min(1, Math.round(a[i] * L) / L)); } b[i] = cur; }
      }
      return out;
    },

    /* x: mono Float32Array at sr. opts: {bpm?, bars, sys, snap, harmony, name}. Returns a song. */
    async toSong(x, sr, opts, progress) {
      opts = opts || {}; progress = progress || (() => {});
      /* 1 — onset envelopes */
      const H = 512, W = 1024, fps = sr / H, nF = Math.max(8, Math.floor((x.length - W) / H)), binHz = sr / W;
      const fA = new Float32Array(nF), fL = new Float32Array(nF), fM = new Float32Array(nF), fH = new Float32Array(nF), en = new Float32Array(nF);
      const mag = new Float32Array(W / 2 + 1), prev = new Float32Array(W / 2 + 1);
      const bL = Math.round(180 / binHz), bM0 = Math.round(1500 / binHz), bM1 = Math.round(6000 / binHz), bH = Math.round(6500 / binHz);
      for (let f = 0; f < nF; f++) {
        spectrum(x, f * H, W, mag); let e = 0;
        for (let i = 1; i <= W / 2; i++) {
          const v = Math.log(1 + 20 * mag[i]), d = v - prev[i]; prev[i] = v; e += mag[i];
          if (d > 0) { fA[f] += d; if (i <= bL) fL[f] += d; else if (i >= bH) fH[f] += d; else if (i >= bM0 && i <= bM1) fM[f] += d; }
        }
        en[f] = e; if (f % 400 === 0) { progress(0.05 + (0.3 * f) / nF, 'Listening'); await tick(); }
      }
      const norm = new Float32Array(nF), wn = Math.round(fps * 0.4);
      for (let f = 0, s = 0; f < nF; f++) { s += fA[f]; if (f >= wn) s -= fA[f - wn]; norm[f] = Math.max(0, fA[f] - s / Math.min(f + 1, wn)); }
      /* 2 — tempo */
      let bpm = opts.bpm > 30 ? opts.bpm : 0;
      if (!bpm) {
        const maxLag = Math.ceil(fps * 4.2), ac = new Float32Array(maxLag + 2);
        for (let l = 1; l <= maxLag; l++) { let s = 0; for (let i = 0; i + l < nF; i++) s += norm[i] * norm[i + l]; ac[l] = s / (nF - l); }
        const at = (l) => { const i = Math.floor(l); return i + 1 > maxLag ? 0 : ac[i] + (ac[i + 1] - ac[i]) * (l - i); };
        let bs = -1;
        for (let b = 62; b <= 196; b += 0.5) {
          const lag = (60 / b) * fps, pr = Math.exp(-0.5 * Math.pow(Math.log2(b / 122) / 0.65, 2));
          const s = (at(lag) + 0.6 * at(2 * lag) + 0.4 * at(4 * lag) + 0.25 * at(lag / 2)) * pr;
          if (s > bs) { bs = s; bpm = b; }
        }
        /* refine: comb the onset envelope at beat positions, 0.1 BPM steps */
        let fb = bpm, fs = -1;
        for (let b = bpm - 2; b <= bpm + 2.001; b += 0.1) {
          const per = (60 / b) * fps; let best = 0;
          for (let p = 0; p < per; p += 1) { let s = 0, n = 0; for (let t = p; t < nF - 1; t += per, n++) { const i = Math.floor(t); s += norm[i] + (norm[i + 1] - norm[i]) * (t - i); } s /= n || 1; if (s > best) best = s; }
          if (best > fs) { fs = best; fb = b; }
        }
        bpm = Math.abs(fb - Math.round(fb)) < 0.26 ? Math.round(fb) : Math.round(fb * 10) / 10;
      }
      progress(0.38, 'Tempo ' + bpm + ' BPM'); await tick();
      /* 3 — beat phase + downbeat */
      const Pf = (60 / bpm) * fps; let phi = 0, ps = -1;
      for (let p = 0; p < Pf; p += 0.5) { let s = 0; for (let t = p; t < nF; t += Pf) s += norm[Math.round(t)] || 0; if (s > ps) { ps = s; phi = p; } }
      let emax = 0; for (let f = 0; f < nF; f++) if (en[f] > emax) emax = en[f];
      let f0 = 0; while (f0 < nF && en[f0] < emax * 0.06) f0++;
      let k0 = Math.max(0, Math.ceil((f0 - phi) / Pf - 0.25)), bj = 0, bjs = -1;
      for (let j = 0; j < 4; j++) { let s = 0; for (let k = k0 + j; phi + k * Pf < nF; k += 4) s += fL[Math.round(phi + k * Pf)] || 0; if (s > bjs) { bjs = s; bj = j; } }
      const sd = 60 / bpm / 4, t0 = (phi + (k0 + bj) * Pf) / fps;
      const maxSteps = Math.min((opts.bars || 16) * 16, 1024), N = Math.max(16, Math.min(maxSteps, Math.floor((x.length / sr - t0) / sd / 16) * 16));
      /* 4 — per-step pitch salience */
      const FW = 8192, hz = sr / FW, sp = new Float32Array(FW / 2 + 1);
      const BL = 28, BN = 25, LL = 55, LN = 38, REST = 0;
      const salB = [], salL = [], gateL = new Float32Array(N), gateB = new Float32Array(N);
      const pk = (f) => { const i = f / hz, a = Math.max(1, Math.round(i * 0.985)), b = Math.min(FW / 2, Math.round(i * 1.015)); let m = 0; for (let j = a; j <= b; j++) if (sp[j] > m) m = sp[j]; return m; };
      const FW2 = 2048, hz2 = sr / FW2, sp2 = new Float32Array(FW2 / 2 + 1);
      const pk2 = (f) => { const i = f / hz2, a = Math.max(1, Math.floor(i * 0.978)), b = Math.min(FW2 / 2, Math.ceil(i * 1.022)); let m = 0; for (let j = a; j <= b; j++) if (sp2[j] > m) m = sp2[j]; return m; };
      for (let i = 0; i < N; i++) {
        const mid = Math.round((t0 + (i + 0.5) * sd) * sr);
        spectrum(x, mid - FW / 2, FW, sp); spectrum(x, mid - FW2 / 2, FW2, sp2);
        for (let j = 0; j <= FW / 2; j++) sp[j] = Math.sqrt(sp[j]);
        for (let j = 0; j <= FW2 / 2; j++) sp2[j] = Math.sqrt(sp2[j]);
        const sb = new Float32Array(BN), sl = new Float32Array(LN); let eb = 0, el = 0;
        for (let j = Math.round(35 / hz); j < Math.round(260 / hz); j++) eb += sp[j];
        for (let j = Math.round(220 / hz2); j < Math.round(4000 / hz2); j++) el += sp2[j];
        for (let c = 0; c < BN; c++) { const f = CL.mtof(BL + c); sb[c] = pk(f) + 0.8 * pk(2 * f) + 0.5 * pk(3 * f) + 0.3 * pk(4 * f); }
        for (let c = 0; c < LN; c++) { const f = CL.mtof(LL + c); sl[c] = pk2(f) + 0.75 * pk2(2 * f) + 0.45 * pk2(3 * f) + 0.25 * pk2(4 * f) - 0.35 * pk2(f / 2); }
        salB.push(sb); salL.push(sl); gateB[i] = eb; gateL[i] = el;
        if (i % 48 === 0) { progress(0.4 + (0.4 * i) / N, 'Transcribing'); await tick(); }
      }
      /* Viterbi: one monophonic line per register, with a rest state */
      function track(sal, gate, n, jump) {
        let gm = 0; for (let i = 0; i < N; i++) if (gate[i] > gm) gm = gate[i];
        const S = n + 1, cost = new Float32Array(S), nc = new Float32Array(S), back = [];
        for (let i = 0; i < N; i++) {
          let mx = 1e-9, sum = 0; for (let c = 0; c < n; c++) { if (sal[i][c] > mx) mx = sal[i][c]; sum += sal[i][c]; }
          const quiet = gate[i] < gm * 0.1, flat = mx < (sum / n) * 1.35, bk = new Int16Array(S);
          for (let s = 0; s < S; s++) {
            const em = s === REST ? (quiet ? 0.1 : flat ? 0.45 : 0.72) : quiet ? 1.2 : 1 - Math.max(0, sal[i][s - 1]) / mx;
            let best = 1e9, bi = 0;
            if (i === 0) best = 0;
            else for (let p = 0; p < S; p++) {
              const tr = p === s ? 0 : p === REST || s === REST ? 0.12 : 0.1 + jump * Math.min(12, Math.abs(p - s));
              if (cost[p] + tr < best) { best = cost[p] + tr; bi = p; }
            }
            nc[s] = best + em; bk[s] = bi;
          }
          cost.set(nc); back.push(bk);
        }
        let s = 0; for (let k = 1; k < S; k++) if (cost[k] < cost[s]) s = k;
        const path = new Int16Array(N); for (let i = N - 1; i >= 0; i--) { path[i] = s; s = back[i][s]; }
        return path;
      }
      const pL = track(salL, gateL, LN, 0.035), pB = track(salB, gateB, BN, 0.03);
      progress(0.84, 'Building tracks'); await tick();
      /* onset strength per step (for re-triggering held notes and drums) */
      const stepPk = (arr, i) => { const a = Math.max(0, Math.round((t0 + i * sd - sd * 0.45) * fps)), b = Math.min(nF - 1, Math.round((t0 + i * sd + sd * 0.45) * fps)); let m = 0; for (let f = a; f <= b; f++) if (arr[f] > m) m = arr[f]; return m; };
      const oA = new Float32Array(N), oL = new Float32Array(N), oM = new Float32Array(N), oH = new Float32Array(N);
      for (let i = 0; i < N; i++) { oA[i] = stepPk(norm, i); oL[i] = stepPk(fL, i); oM[i] = stepPk(fM, i); oH[i] = stepPk(fH, i); }
      const stat = (a) => { let m = 0, v = 0; for (const q of a) m += q; m /= a.length; for (const q of a) v += (q - m) * (q - m); return [m, Math.sqrt(v / a.length)]; };
      const [mA, sA] = stat(oA), [mL0, sL0] = stat(oL);
      const hitA = (i) => oA[i] > mA + 0.9 * sA, hitL = (i) => oL[i] > mL0 + 0.35 * sL0 || oA[i] > mA + 1.3 * sA;
      function toNotes(path, base, vel, maxLen, hit) {
        const out = []; let cur = null;
        for (let i = 0; i < N; i++) {
          const p = path[i];
          if (p === REST) { cur = null; continue; }
          if (cur && cur.p === base + p - 1 && cur.l < maxLen && !hit(i)) cur.l++;
          else out.push((cur = { s: i, l: 1, p: base + p - 1, v: vel }));
        }
        /* drop one-step blips squeezed between two longer notes of another pitch */
        return out.filter((n, k) => !(n.l === 1 && out[k - 1] && out[k + 1] && out[k - 1].s + out[k - 1].l === n.s && out[k + 1].s === n.s + 1 && out[k - 1].p === out[k + 1].p));
      }
      let lead = toNotes(pL, LL, 0.85, 16, hitA), bass = toNotes(pB, BL, 0.88, 16, hitL);
      /* second voice: strongest other pitch class under the lead */
      let harm = [];
      if (opts.harmony !== false) {
        let cur = null;
        for (let i = 0; i < N; i++) {
          const lp = pL[i]; if (lp === REST) { cur = null; continue; }
          let best = -1, bs = 0; const ref = salL[i][lp - 1];
          for (let c = 0; c < Math.min(LN, lp - 2); c++) { const d = mod(lp - 1 - c, 12); if (d === 0 || d === 7 || d === 5) continue; if (salL[i][c] > bs) { bs = salL[i][c]; best = c; } }
          if (best < 0 || bs < ref * 0.62) { cur = null; continue; }
          if (cur && cur.p === LL + best && cur.l < 16) cur.l++; else harm.push((cur = { s: i, l: 1, p: LL + best, v: 0.55 }));
        }
        harm = harm.filter((n) => n.l >= 2);
      }
      /* drums */
      const drums = [], [mL, sL] = stat(oL), [mM, sM] = stat(oM), [mH, sH] = stat(oH);
      for (let i = 0; i < N; i++) {
        const k = oL[i] > mL + 0.9 * sL, s = oM[i] > mM + 1.0 * sM, h = oH[i] > mH + 0.5 * sH;
        if (k) drums.push({ s: i, l: 1, p: 36, v: Math.min(1, 0.7 + (0.15 * (oL[i] - mL)) / (sL || 1)) });
        if (s && !(k && oL[i] - mL > 2 * (oM[i] - mM))) drums.push({ s: i, l: 1, p: 38, v: Math.min(1, 0.65 + (0.12 * (oM[i] - mM)) / (sM || 1)) });
        else if (h) drums.push({ s: i, l: 1, p: 42, v: i % 4 === 0 ? 0.65 : 0.5 });
      }
      /* key + optional snap */
      const hist = new Float32Array(12); for (const n of lead) hist[mod(n.p, 12)] += n.l; for (const n of bass) hist[mod(n.p, 12)] += n.l;
      const bh = new Float32Array(12); let bt = 0; for (const n of bass) { bh[mod(n.p, 12)] += n.l; bt += n.l; }
      const kd = detectKey(hist, bh, bt), sc = CL.SCALES[kd.scale];
      /* snap only short stray notes: long out-of-scale notes are usually meant */
      if (opts.snap !== false) for (const arr of [lead, bass, harm]) for (const n of arr) { const pc = mod(n.p - kd.key, 12); if (n.l <= 2 && !sc.includes(pc)) n.p += sc.includes(mod(pc - 1, 12)) ? -1 : 1; }
      const mergeSame = (a, hit) => { const o = []; for (const n of a) { const l = o[o.length - 1]; if (l && l.p === n.p && l.s + l.l === n.s && l.l + n.l <= 16 && !hit(n.s)) l.l += n.l; else o.push(n); } return o; };
      lead = mergeSame(lead, hitA); bass = mergeSame(bass, hitL); harm = mergeSame(harm, hitA);
      /* song */
      const sys = opts.sys === '16' ? '16' : '8';
      const tracks = sys === '16'
        ? [CL.mkTrack('lead', 'Lead', 'Saw Lead', { send: 0.25 }), CL.mkTrack('harm', 'Harmony', 'FM E-Piano', { vol: 0.55, pan: 0.25, send: 0.25 }), CL.mkTrack('bass', 'Bass', 'FM Bass', { vol: 0.85, send: 0 }), CL.mkTrack('drums', 'Drums', 'Kit · 16-bit', { send: 0.05 })]
        : [CL.mkTrack('lead', 'Pulse 1', 'Square Lead', { send: 0.15 }), CL.mkTrack('harm', 'Pulse 2', 'Thin Lead', { vol: 0.5, pan: 0.25, send: 0.15 }), CL.mkTrack('bass', 'Triangle', 'Tri Bass', { vol: 0.85, send: 0 }), CL.mkTrack('drums', 'Noise', 'Kit · NES', { send: 0.03 })];
      const parts = [lead, harm, bass, drums], nP = Math.ceil(N / 64), patterns = [];
      for (let p = 0; p < nP; p++) {
        const n = {};
        tracks.forEach((tr, ti) => {
          const ns = parts[ti].filter((q) => q.s >= p * 64 && q.s < p * 64 + 64).map((q) => ({ s: q.s - p * 64, l: Math.min(q.l, 64 - (q.s - p * 64)), p: q.p, v: Math.round(q.v * 100) / 100 }));
          if (ns.length) n[tr.id] = ns;
        });
        patterns.push({ name: 'P' + (p + 1), n });
      }
      let hsh = 7; for (const c of opts.name || 'x') hsh = (hsh * 31 + c.charCodeAt(0)) & 0xffff;
      const themes = Object.keys(CL.THEMES || { synthwave: 1 });
      progress(1, 'Done');
      return {
        v: 1, name: (opts.name || 'Upload') + (sys === '16' ? ' · 16-bit' : ' · 8-bit'), bpm, swing: 0, steps: 64, key: kd.key, scale: kd.scale,
        fx: sys === '16' ? { bits: 16, lp: 12000, echo: 0.28, echoTime: 3, echoFb: 0.35, vol: 0.9 } : { bits: 16, lp: 18000, echo: 0.12, echoTime: 3, echoFb: 0.3, vol: 0.9 },
        world: { theme: themes[hsh % themes.length], night: !!(hsh & 1), seed: hsh }, tracks, patterns, order: patterns.map((_, i) => i),
        meta: { style: 'upload', sys, counts: { lead: lead.length, harm: harm.length, bass: bass.length, drums: drums.length } },
      };
    },
  };
})();
