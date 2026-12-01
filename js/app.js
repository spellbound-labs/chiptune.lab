/* CHIPTUNE.LAB — studio UI: library, piano roll, inspector, converter, agent, export */
(function () {
  'use strict';
  const CL = window.CL, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const mod = (a, n) => ((a % n) + n) % n, clamp = CL.clamp;
  function h(tag, a, ...kids) {
    const e = document.createElement(tag); let val;
    if (a) for (const k in a) {
      const v = a[k]; if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'style') e.style.cssText = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'value') val = v; else if (k === 'checked') e.checked = !!v;
      else e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(3)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
    if (val !== undefined) e.value = val;
    return e;
  }
  const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const K_CUR = 'chiptunelab.current.v1', K_LIB = 'chiptunelab.tracks.v1', K_VIEW = 'chiptunelab.view.v2';

  const S = { song: null, pat: 0, ord: 0, tr: 0, sel: new Set(), tool: 'draw', len: 2, vel: 0.8, chord: '', ghost: true, tab: 'sound', loop: 'song', undo: [], redo: [], snap: '', cart: null, clip: null, oct: 0,
    view: Object.assign({ glow: true, shadow: true, orbit: true, notes: true, stage: true, dockH: 322, rh: 11 }, LS.get(K_VIEW, {})), gen: { mood: 'any', game: 'any', sys: 'auto', energy: 0 }, filt: { mood: 'all', game: 'all' }, up: null, conv: { sys: '8', bars: 16, bpm: '', snap: true, harmony: true, bits: 8, rate: 11025 }, agent: { msgs: [], busy: false, tier: 'default' } };
  const eng = new CL.Engine(); let world = null;
  window.CLAB = { S, eng, get world() { return world; } };
  const cap = (n) => (window.claude && window.claude.use ? window.claude.use(n).catch(() => null) : Promise.resolve(null));
  const capSample = cap('sample'), capDl = cap('downloads');

  /* ---------- song lifecycle ---------- */
  function normalize(song) {
    song.fx = Object.assign({ bits: 16, lp: 18000, echo: 0.14, echoTime: 3, echoFb: 0.3, vol: 0.9 }, song.fx);
    song.world = Object.assign({ theme: 'synthwave', night: true, seed: 1 }, song.world);
    if (!CL.THEMES[song.world.theme]) song.world.theme = 'synthwave';
    song.steps = [16, 32, 64].includes(song.steps) ? song.steps : 64; song.bpm = clamp(+song.bpm || 120, 40, 260); song.swing = clamp(+song.swing || 0, 0, 0.7);
    song.key = mod(song.key | 0, 12); if (!CL.SCALES[song.scale]) song.scale = 'minor';
    song.tracks = (song.tracks || []).slice(0, 8); if (!song.tracks.length) song.tracks = CL.blankSong().tracks;
    song.tracks.forEach((t, i) => { t.id = t.id || CL.tid(); t.name = String(t.name || 'Track ' + (i + 1)).slice(0, 24); t.color = /^#[0-9a-f]{6}$/i.test(t.color) ? t.color : CL.TRACK_COLORS[i % 8]; t.inst = Object.assign({}, CL.INST_DEF, t.inst); t.drums = !!t.drums; t.vol = t.vol == null ? 0.8 : +t.vol; t.pan = +t.pan || 0; t.send = +t.send || 0; });
    if (!song.patterns || !song.patterns.length) song.patterns = [{ name: 'A', n: {} }];
    song.patterns.forEach((p, i) => {
      p.name = String(p.name || 'P' + (i + 1)).slice(0, 10); p.n = p.n || {};
      for (const id in p.n) p.n[id] = (p.n[id] || []).filter((n) => n && n.s >= 0 && n.s < song.steps && n.l > 0).map((n) => { const o = { s: n.s | 0, p: clamp(n.p | 0, 0, 127), l: Math.max(1, Math.min(n.l | 0, song.steps - (n.s | 0))), v: clamp(n.v == null ? 0.8 : +n.v, 0.05, 1) }; if (Array.isArray(n.a) && n.a.length > 1) o.a = n.a.slice(0, 6).map(Number); if (n.g) o.g = clamp(+n.g || 0, -12, 12); return o; });
    });
    song.order = (song.order || []).filter((i) => song.patterns[i]); if (!song.order.length) song.order = [0];
    song.name = String(song.name || 'Untitled').slice(0, 60); song.meta = song.meta || {};
    return song;
  }
  function loadSong(song, o) {
    o = o || {};
    S.song = normalize(song); S.pat = S.song.order[0] || 0; S.ord = 0; S.tr = 0; S.sel.clear(); S.cart = o.cart || null;
    if (!o.keep) { if (S.snap) S.undo.push(S.snap); S.redo = []; }
    S.snap = JSON.stringify(S.song); if (S.undo.length > 60) S.undo.shift();
    eng.setSong(S.song); eng.patIdx = S.pat;
    if (eng.playing) eng.play(0, 0);
    LS.set(K_CUR, S.song); renderAll(); scrollRoll();
  }
  function commit() {
    const j = JSON.stringify(S.song); if (j === S.snap) return;
    S.undo.push(S.snap); if (S.undo.length > 60) S.undo.shift(); S.redo = []; S.snap = j; S.cart = null;
    clearTimeout(commit.t); commit.t = setTimeout(() => LS.set(K_CUR, S.song), 400); updUndo(); syncWorld(); drawOv();
  }
  function restore(j) {
    S.song = JSON.parse(j); S.snap = j; S.sel.clear(); S.pat = clamp(S.pat, 0, S.song.patterns.length - 1); S.tr = clamp(S.tr, 0, S.song.tracks.length - 1); S.ord = clamp(S.ord, 0, S.song.order.length - 1);
    eng.setSong(S.song); eng.patIdx = S.pat; LS.set(K_CUR, S.song); renderAll();
  }
  const undo = () => { if (!S.undo.length) return; S.redo.push(S.snap); restore(S.undo.pop()); };
  const redo = () => { if (!S.redo.length) return; S.undo.push(S.snap); restore(S.redo.pop()); };
  function updUndo() { $('#undo').disabled = !S.undo.length; $('#redo').disabled = !S.redo.length; }
  const pat = () => S.song.patterns[S.pat], trk = () => S.song.tracks[S.tr];
  const notes = (p, t) => { p = p || pat(); t = t || trk(); return p.n[t.id] || (p.n[t.id] = []); };
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); }
  const slug = (s) => (s || 'track').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'track';

  /* ---------- transport ---------- */
  const ICON_PLAY = '<svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor"><path d="M3 1.5v11l9-5.5z"/></svg>', ICON_STOP = '<svg width="13" height="13" viewBox="0 0 14 14" fill="currentColor"><rect x="2.5" y="2.5" width="9" height="9" rx="1"/></svg>';
  function play(fromOrd, step) {
    eng.setSong(S.song); eng.loopPattern = S.loop === 'pattern'; eng.patIdx = S.pat;
    eng.play(fromOrd == null ? S.ord : fromOrd, step || 0); updPlay();
  }
  function stop() { eng.stop(); updPlay(); }
  function toggle() { if (eng.playing) stop(); else play(); }
  function updPlay() { $('#play').innerHTML = eng.playing ? ICON_STOP : ICON_PLAY; $('#bigplay').classList.toggle('hide', !!(eng.playing || S.played)); if (eng.playing) S.played = true; $('#ph').style.display = eng.playing ? 'block' : 'none'; $('#ovPh').style.display = eng.playing ? 'block' : 'none'; }
  eng.onStop = updPlay;

  /* ---------- library ---------- */
  const thumbs = {};
  const thumb = (th, night, seed) => thumbs[th + night + seed] || (thumbs[th + night + seed] = CL.thumb(th, night, seed));
  const cap1 = (x) => x[0].toUpperCase() + x.slice(1);
  function playStyle(st) { loadSong(CL.compose(st), { cart: st.id }); if (!eng.playing) play(0, 0); }
  function fromBlueprint(st) { const seed = (Math.random() * 1e9) | 0; loadSong(CL.compose(st, seed, { name: st.name + ' #' + (seed % 1000) })); S.tab = 'dna'; renderInsp(); if (!eng.playing) play(0, 0); }
  /* compose again from the track's DNA; keeps the sounds, the mix and the world */
  function recompose(newSeed) {
    const old = S.song, d = old.meta.dna; if (!d) return; d.bpm = old.bpm; d.sw = old.swing;
    const seed = newSeed ? (Math.random() * 1e9) | 0 : old.meta.seed || 1, song = CL.compose(d, seed, { key: old.key, name: old.name });
    for (const t of song.tracks) { const o = old.tracks.find((x) => x.role === t.role && !!x.drums === !!t.drums); if (o && !(d.hm === 'double' && t.role === 'harm')) Object.assign(t, { inst: o.inst, vol: o.vol, pan: o.pan, send: o.send, color: o.color, name: o.name, mute: o.mute }); }
    song.world = old.world; song.fx = old.fx; const tab = S.tab; loadSong(song); S.tab = tab; renderInsp(); if (!eng.playing) play(0, 0);
    toast(newSeed ? 'New take from the same DNA' : 'Recomposed');
  }
  /* ---------- library (left): search, grouping, collapsible categories ---------- */
  const LIBV = () => { const v = S.view; if (!v.lib) v.lib = { group: 'game', open: { bp: true }, ctab: 'gen', copen: true }; return v.lib; };
  const saveView = () => LS.set(K_VIEW, S.view);
  const styleText = (st) => st._t || (st._t = [st.name, CL.MOODS[st.mood].label, CL.GAMES[st.game].label, CL.THEMES[st.th].name, st.sys + '-bit', st.bpm, CL.SCALE_NAMES[st.scale], st.bp ? 'blueprint ' + st.studies : ''].join(' ').toLowerCase());
  function renderLib() {
    if (LIBV().kind === 'sfx') return renderSfx();
    const lib = $('#lib'), sy = lib.scrollTop, L = LIBV(), F = S.filt, dim = L.group, other = dim === 'game' ? 'mood' : 'game', SRC = { game: CL.GAMES, mood: CL.MOODS };
    F[dim] = 'all'; lib.textContent = '';
    const setAll = (open) => { L.open = { bp: open }; for (const k in SRC[dim]) L.open[k] = open; saveView(); renderGroups(); };
    lib.append(h('div', { class: 'sec lhead' }, h('h3', null, 'Library', h('small', { id: 'libCount' })), kindSeg(),
      h('input', { id: 'libQ', class: 'tin', type: 'search', placeholder: 'Search name, mood, world, bpm…   /', value: S.q || '', 'aria-label': 'Search the library', spellcheck: 'false', oninput: (e) => { S.q = e.target.value; renderGroups(); } }),
      h('div', { class: 'ctl', style: 'margin-top:8px' }, h('span', { class: 'flab', style: 'margin:0', text: 'Group' }), seg([['game', 'By game'], ['mood', 'By mood']], dim, (v) => { L.group = v; S.filt = { mood: 'all', game: 'all' }; saveView(); renderLib(); }),
        h('button', { class: 'mini', text: '+', title: 'Open every category', onclick: () => setAll(true) }), h('button', { class: 'mini', text: '−', title: 'Close every category', onclick: () => setAll(false) })),
      h('div', { class: 'chips', style: 'margin-top:8px' }, [['all', 'All ' + (other === 'mood' ? 'moods' : 'games')]].concat(Object.keys(SRC[other]).map((k) => [k, SRC[other][k].label])).map(([v, t]) => h('button', { class: 'chip sm' + (F[other] === v ? ' on' : ''), text: t, onclick: () => { F[other] = v; renderLib(); } })))),
      h('div', { id: 'libGroups' }));
    renderGroups(); lib.scrollTop = sy;
  }
  function renderGroups() {
    const box = $('#libGroups'); if (!box) return; const L = LIBV(), F = S.filt, dim = L.group, other = dim === 'game' ? 'mood' : 'game', SRC = { game: CL.GAMES, mood: CL.MOODS };
    const q = (S.q || '').trim().toLowerCase().split(/\s+/).filter(Boolean), searching = q.length > 0, cur = S.song ? S.song.meta.style : null;
    const ok = (st) => (F[other] === 'all' || st[other] === F[other]) && q.every((w) => styleText(st).includes(w));
    const songs = CL.STYLES.concat(CL.SONGBOOK).filter(ok), bps = CL.BLUEPRINTS.filter(ok);
    box.textContent = ''; $('#libCount').textContent = songs.length + bps.length + ' of 136';
    const tile = (st) => h('button', { class: 'cart' + (st.bp ? ' bp' : '') + (cur === st.id ? ' on' : ''), title: st.bp ? 'Studies: ' + st.studies + '. Each click composes a new original track with the same anatomy.' : st.bpm + ' BPM · ' + st.sys + '-bit · ' + CL.SCALE_NAMES[st.scale] + ' · ' + CL.THEMES[st.th].name, onclick: () => (st.bp ? fromBlueprint(st) : playStyle(st)) },
      h('i', { style: 'background-image:url(' + thumb(st.th, !!st.night, st.seed & 0xffff) + ')' }), h('span', { text: st.name }), h('small', { text: SRC[other][st[other]].label + ' · ' + st.bpm }));
    const group = (key, label, items) => {
      if (!items.length) return; const d = h('details', { class: 'cat', open: searching || !!L.open[key] });
      d.append(h('summary', null, h('span', { text: label }), items.some((st) => st.id === cur) && h('i', { class: 'now', title: 'The open track is here' }), h('small', { text: items.length })));
      /* tiles are built only when a category is opened: 136 thumbnails stay off the page until wanted */
      const fill = () => { if (d.open && !d._f) { d._f = 1; d.append(h('div', { class: 'carts' }, items.map(tile))); } };
      d.addEventListener('toggle', () => { fill(); if (!searching && L.open[key] !== d.open) { L.open[key] = d.open; saveView(); } }); fill(); box.append(d);
    };
    group('bp', 'Blueprints', bps);
    for (const k in SRC[dim]) group(k, SRC[dim][k].label, songs.filter((st) => st[dim] === k));
    if (!songs.length && !bps.length) box.append(h('p', { class: 'note', style: 'padding:14px 12px', text: 'Nothing matches. Clear the search or the filter, or generate that mix on the right.' }));
  }

  /* ---------- sound design (left, second tab): 64 chip sounds to play, vary, tune, keep and export ---------- */
  const FX = CL.SFX, K_SFX = 'chiptunelab.sounds.v1', SX = { q: '', sel: null, def: null, pitch: 0, len: 1, mine: LS.get(K_SFX, []), tok: 0 };
  const kindSeg = () => h('div', { class: 'ctl', style: 'margin-bottom:8px' }, seg([['songs', 'Songs'], ['sfx', 'Sounds']], LIBV().kind === 'sfx' ? 'sfx' : 'songs', (v) => { LIBV().kind = v; saveView(); renderLib(); }));
  const sfxNow = () => { const d = FX.tweak(SX.def, { pitch: SX.pitch, len: SX.len }); if (SX.def.from) d.from = SX.def.from; return d; };
  function sfxPlay(def) { const ctx = eng.ensure(); FX.play(ctx, def, { dest: eng.out || ctx.destination }); }
  function sfxSelect(def) { SX.sel = def.id; SX.def = def; SX.pitch = 0; SX.len = 1; sfxPlay(def); renderSfxCard(); $$('#sfxGroups .sfx').forEach((b) => b.classList.toggle('on', b.dataset.id === def.id)); }
  async function sfxDraw(cv, col) {
    const tok = ++SX.tok, buf = await FX.render(sfxNow()); if (tok !== SX.tok || !cv.isConnected) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.width = Math.max(40, Math.round(cv.clientWidth * dpr)), hh = cv.height = Math.round(46 * dpr), g = cv.getContext('2d'), d = buf.getChannelData(0), n = d.length, bw = Math.max(1, Math.round(2 * dpr));
    g.clearRect(0, 0, w, hh); g.fillStyle = col;
    for (let x = 0; x < w; x += bw + 1) { const a = Math.floor(x / w * n), b = Math.max(a + 1, Math.floor((x + bw) / w * n)); let pk = 0; for (let i = a; i < b; i++) { const v = Math.abs(d[i]); if (v > pk) pk = v; } const y = Math.max(dpr, pk * hh * .78); g.fillRect(x, (hh - y) / 2, bw, y); }
  }
  function sfxVary() { const base = (SX.def.from && FX.find(SX.def.from)) || SX.def, v = FX.mutate(base, ((Math.random() * 1e9) | 0) || 1); SX.def = v; SX.sel = v.id; SX.pitch = 0; SX.len = 1; sfxPlay(v); renderSfxCard(); $$('#sfxGroups .sfx').forEach((b) => b.classList.remove('on')); }
  function sfxKeep() {
    const i = SX.mine.findIndex((m) => m.id === SX.def.id);
    if (i >= 0) { SX.mine.splice(i, 1); toast('Removed from My sounds'); }
    else { const d = sfxNow(); let id = d.id, k = 2; while (FX.find(id) || SX.mine.some((m) => m.id === id)) id = d.id + '-' + k++; d.id = id; if (id !== SX.def.id && !/\d$/.test(d.name)) d.name += ' ' + (k - 1); SX.mine.unshift(d); SX.def = d; SX.sel = id; SX.pitch = 0; SX.len = 1; const L = LIBV(); L.sopen = L.sopen || {}; L.sopen.mine = true; toast('Kept in My sounds'); }
    LS.set(K_SFX, SX.mine); renderSfxGroups(); renderSfxCard();
  }
  async function sfxSave() { const d = sfxNow(), name = slug(d.name); try { await saveAudio(name, [{ name: name + '.wav', data: CL.wavBytes(await FX.render(d)) }]); } catch (e) { console.error(e); toast('Render failed: ' + (e.message || e)); } }
  /* every sound as a .wav, sorted in folders, with the definitions next to them */
  async function sfxPack() {
    toast('Rendering ' + (FX.LIB.length + SX.mine.length) + ' sounds…'); await new Promise((r) => setTimeout(r, 30));
    try {
      const files = [], enc = new TextEncoder(), all = FX.LIB.concat(SX.mine.map((m) => Object.assign({}, m, { cat: 'mine' })));
      for (const d of all) files.push({ name: (d.cat === 'mine' ? 'my-sounds' : d.cat) + '/' + slug(d.id) + '.wav', data: CL.wavBytes(await FX.render(d)) });
      files.push({ name: 'sounds.json', data: enc.encode(JSON.stringify(FX.LIB.concat(SX.mine))) });
      await saveFile('chiptune-lab-sounds.zip', CL.zipBytes(files));
    } catch (e) { console.error(e); toast('Render failed: ' + (e.message || e)); }
  }
  function renderSfxCard() {
    const box = $('#sfxCard'); if (!box) return; box.textContent = ''; const d = SX.def;
    if (!d) { box.append(h('p', { class: 'note', style: 'padding-top:8px', text: 'Click a sound to hear it. Then make variations, tune it, and save it as a .wav for your game or app.' })); return; }
    const col = FX.COLORS[d.cat] && !SX.mine.some((m) => m.id === d.id) ? FX.COLORS[d.cat] : FX.COLORS[d.cat] || '#e8eaf6', cv = h('canvas', { class: 'sfxWave' }), mine = SX.mine.some((m) => m.id === d.id);
    const row = (label, min, max, step, val, fmt, set) => { const out = h('output', { text: fmt(val) }); return h('label', { class: 'sfxRow' }, h('span', { text: label }), h('input', { type: 'range', min, max, step, value: val, 'aria-label': label, oninput: (e) => { set(+e.target.value); out.textContent = fmt(+e.target.value); sfxDraw(cv, col); }, onchange: () => sfxPlay(sfxNow()) }), out); };
    box.append(h('div', { class: 'sfxCard' }, h('div', { class: 'sfxHead' }, h('b', { text: d.name }), h('small', { text: (mine ? 'My sounds · ' : '') + (FX.CATS[d.cat] || '') + ' · ' + FX.dur(sfxNow()).toFixed(2) + ' s' })), cv,
      row('Pitch', -12, 12, 1, SX.pitch, (v) => (v > 0 ? '+' : '') + v + ' st', (v) => { SX.pitch = v; }), row('Length', 0.5, 2, 0.05, SX.len, (v) => Math.round(v * 100) + '%', (v) => { SX.len = v; }),
      h('div', { class: 'sfxBtns' }, h('button', { class: 'btn sm', text: 'Play', onclick: () => sfxPlay(sfxNow()) }), h('button', { class: 'btn sm', text: 'Variation', title: 'A close cousin: same gesture, another pitch, pace and colour', onclick: sfxVary }),
        h('button', { class: 'btn sm', text: mine ? 'Remove' : 'Keep', title: mine ? 'Remove from My sounds' : 'Keep this version in My sounds', onclick: sfxKeep }), h('button', { class: 'btn sm pri', text: 'Save .wav', onclick: sfxSave }))));
    sfxDraw(cv, col);
  }
  function renderSfxGroups() {
    const box = $('#sfxGroups'); if (!box) return; const L = LIBV(), q = SX.q.trim().toLowerCase(); if (!L.sopen) L.sopen = { ui: true, pickup: true };
    const ok = (d) => !q || (d.name + ' ' + d.id + ' ' + (FX.CATS[d.cat] || '')).toLowerCase().includes(q); let n = 0; box.textContent = '';
    const group = (key, label, items, col) => {
      items = items.filter(ok); if (!items.length) return; n += items.length; const d = h('details', { class: 'cat', open: !!q || !!L.sopen[key] });
      d.append(h('summary', null, h('i', { class: 'dot', style: 'background:' + (col || '#e8eaf6') }), h('span', { text: label }), h('small', { text: items.length })),
        h('div', { class: 'sfxs' }, items.map((s) => h('button', { class: 'sfx' + (SX.sel === s.id ? ' on' : ''), 'data-id': s.id, style: '--c:' + (col || FX.COLORS[s.cat] || '#e8eaf6'), title: 'Play ' + s.name, onclick: () => sfxSelect(s) }, h('span', { text: s.name }), h('small', { text: FX.dur(s).toFixed(2) })))));
      d.addEventListener('toggle', () => { if (!q && L.sopen[key] !== d.open) { L.sopen[key] = d.open; saveView(); } }); box.append(d);
    };
    group('mine', 'My sounds', SX.mine, null);
    for (const k in FX.CATS) group(k, FX.CATS[k], FX.LIB.filter((s) => s.cat === k), FX.COLORS[k]);
    $('#libCount').textContent = n + ' of ' + (FX.LIB.length + SX.mine.length);
    if (!n) box.append(h('p', { class: 'note', style: 'padding:14px 12px', text: 'No sound matches. Clear the search.' }));
  }
  function renderSfx() {
    const lib = $('#lib'), L = LIBV(); lib.textContent = '';
    const setAll = (open) => { L.sopen = { mine: open }; for (const k in FX.CATS) L.sopen[k] = open; saveView(); renderSfxGroups(); };
    lib.append(h('div', { class: 'sec lhead' }, h('h3', null, 'Library', h('small', { id: 'libCount' })), kindSeg(),
      h('input', { id: 'libQ', class: 'tin', type: 'search', placeholder: 'Search sounds…   /', value: SX.q, 'aria-label': 'Search the sounds', spellcheck: 'false', oninput: (e) => { SX.q = e.target.value; renderSfxGroups(); } }),
      h('div', { class: 'ctl', style: 'margin-top:8px' }, h('button', { class: 'btn sm', style: 'flex:1', text: 'Export all · .zip', title: 'Every sound as a .wav, plus sounds.json', onclick: sfxPack }),
        h('button', { class: 'mini', text: '+', title: 'Open every category', onclick: () => setAll(true) }), h('button', { class: 'mini', text: '−', title: 'Close every category', onclick: () => setAll(false) })),
      /* the selected sound stays in the sticky header, whatever the scroll position of the list */
      h('div', { id: 'sfxCard' })), h('div', { id: 'sfxGroups' }));
    renderSfxCard(); renderSfxGroups();
  }

  /* ---------- create (right, always visible): generate, convert, my tracks ---------- */
  function showCreate(tab) { const L = LIBV(); L.ctab = tab; L.copen = true; saveView(); renderCreate(); }
  function renderCreate() {
    const el = $('#create'), L = LIBV(), mine = LS.get(K_LIB, []); el.textContent = '';
    el.append(h('div', { class: 'chead' }, h('span', { class: 'lab', text: 'CREATE' }),
      h('div', { class: 'seg flat', style: 'flex:1' }, [['gen', 'Generate'], ['conv', S.up ? 'Convert •' : 'Convert'], ['mine', 'My tracks' + (mine.length ? ' ' + mine.length : '')]].map(([k, t]) => h('button', { class: L.copen && L.ctab === k ? 'on' : '', text: t, title: L.copen && L.ctab === k ? 'Click again to fold' : '', style: 'flex:1;padding:0 3px;min-width:0;font-size:12.5px', onclick: () => { if (L.copen && L.ctab === k) { L.copen = false; saveView(); renderCreate(); } else showCreate(k); } })))));
    if (!L.copen) return;
    const body = h('div', { class: 'cbody' }); el.append(body);
    if (L.ctab === 'gen') {
      const g = S.gen;
      body.append(h('div', { class: 'ctl' },
          h('select', { value: g.mood, 'aria-label': 'Mood', onchange: (e) => (g.mood = e.target.value) }, h('option', { value: 'any', text: 'Any mood' }), Object.keys(CL.MOODS).map((k) => h('option', { value: k, text: CL.MOODS[k].label }))),
          h('select', { value: g.game, 'aria-label': 'Game', onchange: (e) => (g.game = e.target.value) }, h('option', { value: 'any', text: 'Any game' }), Object.keys(CL.GAMES).map((k) => h('option', { value: k, text: CL.GAMES[k].label })))),
        h('div', { class: 'ctl' }, seg([['auto', 'Auto'], ['8', '8-bit'], ['16', '16-bit']], g.sys, (v) => (g.sys = v)), h('span', { class: 'note', text: 'Energy' }), h('input', { type: 'range', min: -1, max: 1, step: 0.1, value: g.energy, 'aria-label': 'Energy', style: 'flex:0 0 78px', oninput: (e) => (g.energy = +e.target.value) })),
        h('button', { class: 'btn pri wide', text: 'Generate a new track', onclick: generate }));
    } else if (L.ctab === 'conv') {
      const c = S.conv, up = S.up;
      body.append(h('label', { class: 'drop', id: 'dropz', onclick: () => $('#audioFile').click() }, h('b', { text: up ? up.name : 'Upload a song' }), up ? Math.round(up.buf.duration) + ' s · click to replace' : 'mp3, wav, m4a, ogg — or drop it on the stage'));
      if (up) body.append(
        h('div', { class: 'ctl' }, seg([['8', '8-bit'], ['16', '16-bit']], c.sys, (v) => (c.sys = v)), h('select', { value: c.bars, 'aria-label': 'Length', style: 'flex:0 0 84px', onchange: (e) => (c.bars = +e.target.value) }, [8, 16, 32, 64].map((b) => h('option', { value: b, text: b + ' bars' }))),
          h('input', { type: 'number', min: 40, max: 240, placeholder: 'BPM', title: 'Tempo — leave empty to detect it', value: c.bpm, onchange: (e) => (c.bpm = e.target.value), style: 'width:52px' })),
        h('div', { class: 'ctl' }, h('label', { class: 'ctl note' }, h('input', { type: 'checkbox', checked: c.snap, onchange: (e) => (c.snap = e.target.checked) }), 'Snap to key'), h('label', { class: 'ctl note' }, h('input', { type: 'checkbox', checked: c.harmony, onchange: (e) => (c.harmony = e.target.checked) }), '2nd voice')),
        h('button', { class: 'btn pri wide', id: 'resynth', text: 'Re-synthesize as chip tracks', onclick: resynth }),
        h('div', { class: 'bar', id: 'convBar', style: 'display:none' }, h('i')), h('p', { class: 'note', id: 'convNote', text: 'Transcribes melody, bass and drums into editable tracks.' }),
        h('div', { class: 'ctl' }, h('span', { class: 'note', text: 'Crush' }),
          h('select', { value: c.bits, title: 'Bit depth', onchange: (e) => (c.bits = +e.target.value) }, [4, 6, 8, 12, 16].map((b) => h('option', { value: b, text: b + '-bit' }))),
          h('select', { value: c.rate, title: 'Sample rate', onchange: (e) => (c.rate = +e.target.value) }, [[4000, '4 kHz'], [8000, '8 kHz'], [11025, '11 kHz'], [16000, '16 kHz'], [22050, '22 kHz'], [32000, '32 kHz']].map(([v, t]) => h('option', { value: v, text: t }))),
          h('button', { class: 'btn sm', id: 'crushPlay', text: eng.extra ? 'Stop' : 'Play', onclick: crushPlay }), h('button', { class: 'btn sm', text: 'Save', onclick: crushSave })));
    } else {
      const save = () => { const l = LS.get(K_LIB, []), i = l.findIndex((m) => m.song.name === S.song.name), e = { song: JSON.parse(JSON.stringify(S.song)) }; if (i >= 0) l[i] = e; else l.unshift(e); LS.set(K_LIB, l.slice(0, 40)); renderCreate(); toast(i >= 0 ? 'Updated “' + S.song.name + '”' : 'Saved in this browser'); };
      const has = mine.some((m) => m.song.name === S.song.name);
      body.append(h('button', { class: 'btn wide', text: has ? 'Update “' + S.song.name + '”' : 'Save “' + S.song.name + '”', onclick: save }),
        mine.length ? h('div', { class: 'plist mine' }, mine.map((m, i) => h('div', { class: 'prow' + (m.song.name === S.song.name ? ' cur' : ''), onclick: () => loadSong(JSON.parse(JSON.stringify(m.song))) }, h('span', { class: 'nm', text: m.song.name }), h('small', { text: m.song.bpm + ' bpm' }),
          h('button', { class: 'mini', text: '✕', title: 'Remove', onclick: (e) => { e.stopPropagation(); mine.splice(i, 1); LS.set(K_LIB, mine); renderCreate(); } }))))
          : h('p', { class: 'note', text: 'Saved tracks stay in this browser. Use Export for a file you can keep or share.' }));
    }
  }
  function seg(opts, val, on, cls) {
    const el = h('div', { class: 'seg flat' + (cls ? ' ' + cls : ''), style: 'flex:1' });
    for (const [v, t] of opts) el.append(h('button', { class: v === val ? 'on' : '', text: t, style: 'flex:1;padding:0 3px;min-width:0;font-size:12.5px', onclick: (e) => { $$('button', el).forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); on(v); } }));
    return el;
  }
  function generate() {
    const g = S.gen, rnd = (o) => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };
    const mood = g.mood === 'any' ? rnd(CL.MOODS) : g.mood, game = g.game === 'any' ? rnd(CL.GAMES) : g.game, seed = (Math.random() * 1e9) | 0;
    const st = CL.mixStyle({ id: 'gen', name: CL.MOODS[mood].label + ' ' + CL.GAMES[game].label + ' #' + (seed % 1000), mood, game, sys: g.sys === 'auto' ? undefined : g.sys }, seed);
    loadSong(CL.compose(st, seed, { energy: g.energy })); if (!eng.playing) play(0, 0);
  }

  /* ---------- converter ---------- */
  async function onAudio(file) {
    if (!file) return;
    try {
      toast('Decoding ' + file.name + '…'); eng.ensure();
      const buf = await CL.Convert.decode(file, eng.ctx);
      S.up = { name: file.name.replace(/\.[a-z0-9]+$/i, ''), buf, crushed: null }; showCreate('conv'); document.body.dataset.tab = 'insp'; updTabs(); toast('Loaded — choose how to convert it, top right');
    } catch (e) { toast('This file could not be decoded as audio'); }
  }
  async function resynth() {
    const up = S.up; if (!up || S.busy) return; S.busy = true;
    const bar = $('#convBar'), note = $('#convNote'), btn = $('#resynth'); bar.style.display = 'block'; btn.disabled = true;
    try {
      const sr = 22050, x = await CL.Convert.mono(up.buf, sr, 200);
      const song = await CL.Convert.toSong(x, sr, { sys: S.conv.sys, bars: S.conv.bars, bpm: +S.conv.bpm || 0, snap: S.conv.snap, harmony: S.conv.harmony, name: up.name }, (p, m) => { $('i', bar).style.width = Math.round(p * 100) + '%'; note.textContent = m + '…'; });
      const c = song.meta.counts; loadSong(song); play(0, 0);
      toast(song.bpm + ' BPM · ' + CL.NOTE_NAMES[song.key] + ' ' + song.scale + ' · ' + (c.lead + c.harm + c.bass + c.drums) + ' notes');
    } catch (e) { console.error(e); note.textContent = 'Conversion failed: ' + (e.message || e); }
    S.busy = false; if ($('#resynth')) $('#resynth').disabled = false;
  }
  function crushed() { const up = S.up, c = S.conv; if (!up.crushed || up.ck !== c.bits + '/' + c.rate) { up.crushed = CL.Convert.crush(up.buf, eng.ensure(), c.rate, c.bits); up.ck = c.bits + '/' + c.rate; } return up.crushed; }
  function crushPlay() { if (eng.extra) { eng.stopBuffer(); renderCreate(); return; } if (eng.playing) stop(); eng.onBufferEnd = renderCreate; eng.playBuffer(crushed()); renderCreate(); }
  async function crushSave() { const c = S.conv, name = slug(S.up.name) + '-' + c.bits + 'bit'; await saveAudio(name, [{ name: name + '.wav', data: CL.wavBytes(crushed()) }]); }

  /* ---------- dock: tracks, chain, roll ---------- */
  function renderTrk() {
    const el = $('#trk'); el.textContent = ''; const song = S.song, p = pat();
    song.tracks.forEach((t, i) => el.append(h('div', { class: 'trow' + (i === S.tr ? ' on' : '') + (t.mute ? ' off' : ''), onclick: () => selTrack(i) },
      h('span', { class: 'dot', style: 'background:' + t.color }), h('span', { class: 'nm', text: t.name }), h('span', { class: 'ct', text: (p.n[t.id] || []).length || '' }),
      h('button', { class: 'mini' + (t.mute ? ' on' : ''), text: 'M', title: 'Mute', onclick: (e) => { e.stopPropagation(); t.mute = !t.mute; eng.sync(); commit(); renderTrk(); if (S.tab === 'mix') renderInsp(); } }),
      h('button', { class: 'mini s' + (t.solo ? ' on' : ''), text: 'S', title: 'Solo', onclick: (e) => { e.stopPropagation(); t.solo = !t.solo; eng.sync(); commit(); renderTrk(); if (S.tab === 'mix') renderInsp(); } }))));
    if (song.tracks.length < 8) el.append(h('button', { class: 'btn sm', style: 'margin-top:3px', text: '+ Track', onclick: addTrack }));
  }
  function selTrack(i) { S.tr = i; S.sel.clear(); renderTrk(); drawRoll(true); scrollRoll(); if (S.tab === 'sound') renderInsp(); }
  function addTrack() {
    const song = S.song, n = song.tracks.length; if (n >= 8) return;
    song.tracks.push(CL.mkTrack('lead', 'Track ' + (n + 1), 'Square Lead', { color: CL.TRACK_COLORS[n % 8] })); S.tr = n; eng.sync(); commit(); renderAll();
  }
  let chainRefs = [];
  function renderChain() {
    const el = $('#chain'); el.textContent = ''; const song = S.song; chainRefs = [];
    el.append(h('span', { class: 'lab', text: 'PATTERN' }));
    song.patterns.forEach((p, i) => el.append(h('button', { class: 'pc' + (i === S.pat ? ' on' : ''), text: p.name, title: 'Edit this pattern', onclick: () => selPat(i) })));
    el.append(h('button', { class: 'pc', text: '+', title: 'New empty pattern', onclick: () => { song.patterns.push({ name: nextName(), n: {} }); S.pat = song.patterns.length - 1; commit(); selPat(S.pat); } }),
      h('button', { class: 'pc', text: 'Dup', title: 'Duplicate this pattern', onclick: () => { const c = JSON.parse(JSON.stringify(pat())); c.name = nextName(); song.patterns.push(c); commit(); selPat(song.patterns.length - 1); } }),
      h('button', { class: 'pc', text: 'Del', title: 'Delete this pattern', onclick: () => { if (song.patterns.length < 2) return toast('A track needs at least one pattern'); const i = S.pat; song.patterns.splice(i, 1); song.order = song.order.filter((o) => o !== i).map((o) => (o > i ? o - 1 : o)); if (!song.order.length) song.order = [0]; commit(); selPat(Math.max(0, i - 1)); } }),
      h('input', { id: 'patName', type: 'text', value: pat().name, 'aria-label': 'Pattern name', spellcheck: 'false', onchange: (e) => { pat().name = e.target.value.slice(0, 10) || 'P'; commit(); renderChain(); } }),
      h('span', { class: 'vsep' }), h('span', { class: 'lab', text: 'SONG' }));
    song.order.forEach((pi, i) => { const b = h('button', { class: 'pc ord' + (i === S.ord ? ' on' : ''), text: song.patterns[pi].name, title: 'Position ' + (i + 1), onclick: () => { S.ord = i; selPat(pi); if (eng.playing && S.loop === 'song') play(i, 0); } }); chainRefs.push(b); el.append(b); });
    el.append(h('button', { class: 'pc', text: '+', title: 'Add the edited pattern to the song', onclick: () => { song.order.splice(S.ord + 1, 0, S.pat); S.ord++; commit(); renderChain(); } }),
      h('button', { class: 'pc', text: '◀', title: 'Move earlier', onclick: () => moveOrd(-1) }), h('button', { class: 'pc', text: '▶', title: 'Move later', onclick: () => moveOrd(1) }),
      h('button', { class: 'pc', text: '✕', title: 'Remove from the song', onclick: () => { if (song.order.length < 2) return; song.order.splice(S.ord, 1); S.ord = clamp(S.ord, 0, song.order.length - 1); commit(); renderChain(); } }));
  }
  function nextName() { const used = new Set(S.song.patterns.map((p) => p.name)); for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') if (!used.has(c)) return c; return 'P' + (S.song.patterns.length + 1); }
  function moveOrd(d) { const o = S.song.order, j = S.ord + d; if (j < 0 || j >= o.length) return; [o[S.ord], o[j]] = [o[j], o[S.ord]]; S.ord = j; commit(); renderChain(); }
  function selPat(i) { S.pat = clamp(i, 0, S.song.patterns.length - 1); eng.patIdx = S.pat; S.sel.clear(); renderChain(); renderTrk(); drawRoll(true); }

  const GUT = 46, TOP = 0, RUL = 18, PMAX = 96, PMIN = 24;
  const rollCv = $('#roll'), rulCv = $('#ruler'), rollWrap = $('#rollWrap'); let RG = null;
  function geom() {
    const t = trk(), steps = S.song.steps, rows = t.drums ? CL.DRUMS.map((d) => d.p) : Array.from({ length: PMAX - PMIN + 1 }, (_, i) => PMAX - i), rh = t.drums ? Math.round(S.view.rh * 2) : S.view.rh;
    const cw = Math.max(9, Math.floor((rollWrap.clientWidth - GUT - 10) / steps));
    return (RG = { rows, rh, cw, steps, w: GUT + steps * cw + 1, hgt: TOP + rows.length * rh + 1, drums: t.drums });
  }
  function chordName(c) { const q = CL.chordParts(S.song.scale, c); return CL.NOTE_NAMES[mod(S.song.key + q.root, 12)] + (q.iv[2] === 6 ? 'dim' : q.iv[2] === 8 ? '+' : q.iv[1] === 3 ? 'm' : ''); }
  function drawRoll(resize) {
    const g = resize || !RG ? geom() : RG, dpr = Math.min(2, window.devicePixelRatio || 1), song = S.song, t = trk(), p = pat();
    if (rollCv.width !== Math.round(g.w * dpr) || rollCv.height !== Math.round(g.hgt * dpr)) { rollCv.width = Math.round(g.w * dpr); rollCv.height = Math.round(g.hgt * dpr); rollCv.style.width = g.w + 'px'; rollCv.style.height = g.hgt + 'px'; $('#ph').style.height = g.hgt + RUL + 'px'; }
    const c = rollCv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, g.w, g.hgt);
    const sc = CL.SCALES[song.scale], W = g.steps * g.cw;
    /* rows */
    g.rows.forEach((pp, r) => {
      const y = TOP + r * g.rh, pc = mod(pp - song.key, 12), inS = g.drums || sc.includes(pc), root = !g.drums && pc === 0;
      c.fillStyle = root ? '#1c1f36' : inS ? (r % 2 && g.drums ? '#12131e' : '#141624') : '#0d0e16'; c.fillRect(GUT, y, W, g.rh);
      c.fillStyle = '#0a0b12'; c.fillRect(GUT, y + g.rh - 1, W, 1);
      if (g.drums) { c.fillStyle = '#181a28'; c.fillRect(0, y, GUT - 1, g.rh - 1); c.fillStyle = '#b4b9d6'; c.font = '600 10px "Sofia Sans Semi Condensed",sans-serif'; c.textBaseline = 'middle'; c.fillText(CL.DRUMS[r].n, 4, y + g.rh / 2); }
      else { const blk = [1, 3, 6, 8, 10].includes(mod(pp, 12)); c.fillStyle = blk ? '#1a1c2b' : '#d8dcec'; c.fillRect(0, y, GUT - 1, g.rh - 1); if (mod(pp, 12) === 0) { c.fillStyle = '#11121c'; c.font = '600 9px "JetBrains Mono",monospace'; c.textBaseline = 'middle'; c.fillText('C' + (Math.floor(pp / 12) - 1), 26, y + g.rh / 2); } if (root) { c.fillStyle = '#ff4d7e'; c.fillRect(0, y, 3, g.rh - 1); } }
    });
    /* grid */
    for (let s = 0; s <= g.steps; s++) { c.fillStyle = s % 16 === 0 ? '#3a3f5e' : s % 4 === 0 ? '#23263a' : '#161826'; c.fillRect(GUT + s * g.cw, 0, 1, g.hgt); }
    /* ruler: bar numbers + detected chords */
    if (rulCv.width !== Math.round(g.w * dpr)) { rulCv.width = Math.round(g.w * dpr); rulCv.height = Math.round(RUL * dpr); rulCv.style.width = g.w + 'px'; }
    const rc = rulCv.getContext('2d'), ch = CL.detectChords(song, p); rc.setTransform(dpr, 0, 0, dpr, 0, 0); rc.fillStyle = '#11121c'; rc.fillRect(0, 0, g.w, RUL); rc.fillStyle = '#272b40'; rc.fillRect(0, RUL - 1, g.w, 1);
    rc.font = '600 10px "JetBrains Mono",monospace'; rc.textBaseline = 'middle';
    for (let s = 0; s < g.steps; s += 4) { const x = GUT + s * g.cw; rc.fillStyle = s % 16 === 0 ? '#3a3f5e' : '#23263a'; rc.fillRect(x, s % 16 === 0 ? 0 : RUL - 5, 1, RUL); if (s % 16 === 0) { rc.fillStyle = '#8389ab'; rc.fillText(s / 16 + 1 + '', x + 4, RUL / 2); if (ch[s / 16] != null) { rc.fillStyle = '#ffb54d'; rc.fillText(chordName(ch[s / 16]), x + 20, RUL / 2); } } }
    /* ghosts */
    if (S.ghost && !g.drums) song.tracks.forEach((o) => { if (o === t || o.drums || o.mute) return; c.fillStyle = o.color + '38'; for (const n of p.n[o.id] || []) { const r = PMAX - n.p; if (r < 0 || r >= g.rows.length) continue; c.fillRect(GUT + n.s * g.cw + 1, TOP + r * g.rh + 2, n.l * g.cw - 2, g.rh - 5); } });
    /* notes */
    for (const n of p.n[t.id] || []) {
      const r = g.rows.indexOf(n.p); if (r < 0) continue;
      const x = GUT + n.s * g.cw + 1, y = TOP + r * g.rh + 1, w = n.l * g.cw - 2, hh = g.rh - 3;
      c.globalAlpha = 0.45 + 0.55 * n.v; c.fillStyle = t.color; c.fillRect(x, y, w, hh); c.globalAlpha = 1;
      c.fillStyle = '#ffffff55'; c.fillRect(x, y, Math.min(2, w), hh);
      if (n.a) { c.fillStyle = '#0b0c13'; for (let k = 0; k < Math.min(3, n.a.length); k++) c.fillRect(x + 4 + k * 4, y + hh / 2 - 1, 2, 2); }
      if (S.sel.has(n)) { c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.strokeRect(x + 0.5, y + 0.5, w - 1, hh - 1); }
    }
    if (drag && drag.box) { const b = drag.box; c.strokeStyle = '#59e0ff'; c.setLineDash([4, 3]); c.strokeRect(Math.min(b.x0, b.x1), Math.min(b.y0, b.y1), Math.abs(b.x1 - b.x0), Math.abs(b.y1 - b.y0)); c.setLineDash([]); }
  }
  function scrollRoll() {
    if (!RG || RG.drums) { rollWrap.scrollTop = 0; return; }
    const ns = notes(); let mid = trk().role === 'bass' ? 40 : 66;
    if (ns.length) { let lo = 127, hi = 0; for (const n of ns) { lo = Math.min(lo, n.p); hi = Math.max(hi, n.p); } mid = (lo + hi) / 2; }
    rollWrap.scrollTop = Math.max(0, (PMAX - mid) * RG.rh - (rollWrap.clientHeight - RUL) / 2);
  }
  let drag = null;
  function hit(e) {
    const r = rollCv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, g = RG;
    const step = Math.floor((x - GUT) / g.cw), row = Math.floor((y - TOP) / g.rh), pitch = g.rows[row];
    let note = null; if (pitch != null) for (const n of notes()) if (n.p === pitch && step >= n.s && step < n.s + n.l) note = n;
    return { x, y, step, row, pitch, note, edge: note && x > GUT + (note.s + note.l) * g.cw - Math.min(7, g.cw * 0.45) && note.l * g.cw >= 12 };
  }
  function delNote(n) { const a = notes(), i = a.indexOf(n); if (i >= 0) a.splice(i, 1); S.sel.delete(n); }
  rollCv.addEventListener('contextmenu', (e) => e.preventDefault());
  rulCv.addEventListener('pointerdown', (e) => { const x = e.clientX - rulCv.getBoundingClientRect().left; if (x < GUT || !RG) return; const s = clamp(Math.floor((x - GUT) / RG.cw), 0, RG.steps - 1); play(S.ord, s - (s % 4)); });
  rollCv.addEventListener('pointerdown', (e) => {
    const q = hit(e), g = RG, t = trk();
    if (q.x < GUT) { if (q.pitch != null) eng.preview(t, q.pitch, 2); return; }
    if (q.pitch == null || q.step < 0 || q.step >= g.steps) return;
    rollCv.setPointerCapture(e.pointerId);
    const erase = S.tool === 'erase' || e.button === 2 || e.altKey;
    if (erase) { if (q.note) delNote(q.note); drag = { mode: 'erase', ch: !!q.note }; drawRoll(); return; }
    if (q.note) {
      if (e.shiftKey) { if (S.sel.has(q.note)) S.sel.delete(q.note); else S.sel.add(q.note); } else if (!S.sel.has(q.note)) { S.sel.clear(); S.sel.add(q.note); }
      drag = { mode: q.edge ? 'size' : 'move', s0: q.step, r0: q.row, orig: [...S.sel].map((n) => ({ n, s: n.s, p: n.p, l: n.l })), ch: false };
      eng.preview(t, q.note.p, Math.min(q.note.l, 3)); syncNoteUI();
    } else if (e.shiftKey) { S.sel.clear(); drag = { mode: 'box', box: { x0: q.x, y0: q.y, x1: q.x, y1: q.y } }; }
    else {
      const n = { s: q.step, p: q.pitch, l: t.drums ? 1 : Math.min(S.len, g.steps - q.step), v: S.vel }; if (S.chord && !t.drums) n.a = S.chord.split(',').map(Number);
      notes().push(n); S.sel.clear(); S.sel.add(n); drag = { mode: t.drums ? 'paint' : 'new', n, ch: true, last: q.step + ',' + q.row }; eng.preview(t, n.p, Math.min(n.l, 3));
    }
    drawRoll();
  });
  rollCv.addEventListener('pointermove', (e) => {
    if (!drag) { const q = hit(e); rollCv.style.cursor = S.tool === 'erase' ? 'not-allowed' : q.note ? (q.edge ? 'ew-resize' : 'grab') : 'crosshair'; return; }
    const q = hit(e), g = RG, t = trk();
    if (drag.mode === 'erase') { if (q.note) { delNote(q.note); drag.ch = true; } }
    else if (drag.mode === 'new') drag.n.l = clamp(q.step - drag.n.s + 1, 1, g.steps - drag.n.s);
    else if (drag.mode === 'paint') { const k = q.step + ',' + q.row; if (k !== drag.last && q.pitch != null && q.step >= 0 && q.step < g.steps && !q.note) { drag.last = k; notes().push({ s: q.step, p: q.pitch, l: 1, v: S.vel }); } }
    else if (drag.mode === 'box') { drag.box.x1 = q.x; drag.box.y1 = q.y; const b = drag.box, xa = Math.min(b.x0, b.x1), xb = Math.max(b.x0, b.x1), ya = Math.min(b.y0, b.y1), yb = Math.max(b.y0, b.y1); S.sel.clear(); for (const n of notes()) { const r = g.rows.indexOf(n.p), x = GUT + n.s * g.cw, y = TOP + r * g.rh; if (r >= 0 && x + n.l * g.cw > xa && x < xb && y + g.rh > ya && y < yb) S.sel.add(n); } }
    else {
      const ds = q.step - drag.s0, dr = clamp(q.row, 0, g.rows.length - 1) - drag.r0; let ch = false;
      for (const o of drag.orig) {
        if (drag.mode === 'size') { const l = clamp(o.l + ds, 1, g.steps - o.s); if (l !== o.n.l) { o.n.l = l; ch = true; } }
        else { const s = clamp(o.s + ds, 0, g.steps - o.n.l), ri = clamp(g.rows.indexOf(o.p) + dr, 0, g.rows.length - 1), p = g.rows[ri]; if (s !== o.n.s || p !== o.n.p) { if (p !== o.n.p && drag.orig.length === 1) eng.preview(t, p, 2); o.n.s = s; o.n.p = p; ch = true; } }
      }
      if (ch) drag.ch = true;
    }
    drawRoll();
  });
  const endDrag = () => { if (!drag) return; const ch = drag.ch; drag = null; if (ch) { commit(); renderTrk(); } drawRoll(); syncNoteUI(); };
  rollCv.addEventListener('pointerup', endDrag); rollCv.addEventListener('pointercancel', endDrag);
  rollCv.addEventListener('dblclick', (e) => { const q = hit(e); if (q.note && S.tool === 'draw') { delNote(q.note); commit(); renderTrk(); drawRoll(); } });
  function syncNoteUI() { const n = [...S.sel][0]; if (!n) return; $('#nvel').value = n.v; $('#nchord').value = n.a ? n.a.join(',') : ''; }

  /* ---------- inspector ---------- */
  function field(label, ...ctl) { return h('div', { class: 'f' }, h('label', { text: label }), h('div', { class: 'ctl' }, ctl)); }
  function slider(obj, key, min, max, step, fmt, after) {
    const out = h('output', { text: fmt ? fmt(obj[key]) : obj[key] });
    return [h('input', { type: 'range', min, max, step, value: obj[key], oninput: (e) => { obj[key] = +e.target.value; out.textContent = fmt ? fmt(obj[key]) : obj[key]; if (after) after(); }, onchange: commit }), out];
  }
  const grp = (title, open, ...kids) => h('details', { class: 'grp', open }, h('summary', { text: title }), h('div', { class: 'fields' }, kids));
  const ms = (v) => Math.round(v * 1000) + 'ms', pct = (v) => Math.round(v * 100) + '%';
  const PRESET_GROUPS = [['Leads', ['Square Lead', 'Thin Lead', 'Morph Lead', 'Nasal Pulse', 'Soft Square', 'Saw Lead', 'Glide Lead', 'Flute', 'Chip Vox', 'Reed', 'FM Brass']], ['Plucks & keys', ['Pluck', 'Chord Arp', 'FM Bell', 'FM E-Piano', 'FM Mallet', 'Music Box', 'Organ']], ['Bass', ['Tri Bass', 'Pulse Bass', 'Sub Bass', 'Kick Bass', 'FM Bass']], ['Pads & FX', ['Soft Pad', 'Glass Pad', 'Laser', 'Noise Sweep']], ['Drum kits', ['Kit · NES', 'Kit · Handheld', 'Kit · 16-bit', 'Kit · Lo-fi']]];
  function renderInsp() {
    const tab = S.mode === 'agent' ? 'agent' : S.tab;
    $$('#inspSeg button').forEach((b) => b.classList.toggle('on', b.dataset.it === tab));
    const el = $('#inspBody'); const sy = el.scrollTop; el.textContent = '';
    ({ sound: inspSound, mix: inspMix, world: inspWorld, dna: inspDNA, agent: inspAgent })[tab](el);
    if (tab !== 'agent') el.scrollTop = sy;
  }
  function inspSound(el) {
    const song = S.song, t = trk(), I = t.inst, re = () => renderInsp();
    el.append(h('div', { class: 'ihead' }, h('div', { class: 'ty' }, h('span', { style: 'width:9px;height:9px;border-radius:3px;background:' + t.color }), 'Track ' + (S.tr + 1) + ' · ' + (t.drums ? 'drums' : I.wave)),
      h('input', { class: 'tin', type: 'text', value: t.name, 'aria-label': 'Track name', spellcheck: 'false', onchange: (e) => { t.name = e.target.value.slice(0, 24) || 'Track'; commit(); renderTrk(); } }),
      h('div', { class: 'acts' },
        h('button', { class: 'btn sm', text: 'Duplicate', onclick: () => { if (song.tracks.length >= 8) return toast('Eight tracks is the limit'); const c = JSON.parse(JSON.stringify(t)); c.id = CL.tid(); c.name = (t.name + ' 2').slice(0, 24); song.tracks.splice(S.tr + 1, 0, c); for (const p of song.patterns) if (p.n[t.id]) p.n[c.id] = JSON.parse(JSON.stringify(p.n[t.id])); S.tr++; eng.sync(); commit(); renderAll(); } }),
        h('button', { class: 'btn sm', text: 'Delete', onclick: () => { if (song.tracks.length < 2) return toast('A track needs at least one channel'); for (const p of song.patterns) delete p.n[t.id]; song.tracks.splice(S.tr, 1); S.tr = clamp(S.tr, 0, song.tracks.length - 1); eng.sync(); commit(); renderAll(); } }),
        h('button', { class: 'btn sm', text: 'Audition', title: 'Or play the keys A W S E D F T G Y H U J K', onclick: () => eng.preview(t, t.drums ? 36 : 60 + song.key, 4) }))));
    el.append(grp('Instrument', true,
      field('Preset', h('select', { value: I.preset || '', onchange: (e) => { const nm = e.target.value; t.inst = CL.makeInst(nm); t.drums = nm.startsWith('Kit'); commit(); renderAll(); eng.preview(t, t.drums ? 36 : 60 + song.key, 3); } }, h('option', { value: '', text: 'Custom' }), PRESET_GROUPS.map(([g, list]) => h('optgroup', { label: g }, list.map((n) => h('option', { value: n, text: n })))))),
      t.drums ? field('Kit', h('select', { value: I.kit, onchange: (e) => { I.kit = e.target.value; I.preset = ''; commit(); } }, [['nes', 'NES noise + triangle'], ['gb', 'Handheld'], ['16bit', '16-bit console'], ['lofi', 'Lo-fi']].map(([v, n]) => h('option', { value: v, text: n })))) : [
        field('Wave', h('select', { value: I.wave, onchange: (e) => { I.wave = e.target.value; I.preset = ''; commit(); re(); } }, CL.WAVES.map(([v, n]) => h('option', { value: v, text: n })))),
        I.wave === 'pulse' && field('Duty', seg([[0.125, '12.5'], [0.25, '25'], [0.5, '50'], [0.75, '75']], I.duty, (v) => { I.duty = v; commit(); })),
        I.wave === 'pulse' && field('Morph to', h('select', { value: I.duty2 || 0, onchange: (e) => { I.duty2 = +e.target.value; commit(); } }, [[0, 'Off'], [0.125, '12.5 %'], [0.25, '25 %'], [0.5, '50 %'], [0.75, '75 %']].map(([v, n]) => h('option', { value: v, text: n }))), slider(I, 'dutyT', 0.01, 0.3, 0.01, ms)),
        I.wave === 'noise' && field('Noise', seg([[0.5, 'White'], [0.125, 'Metallic']], I.duty < 0.2 ? 0.125 : 0.5, (v) => { I.duty = v; commit(); })),
        field('Octave', slider(I, 'oct', -3, 3, 1)), field('Detune', slider(I, 'det', -50, 50, 1, (v) => v + 'c'))],
      field('Gain', slider(I, 'gain', 0.2, 2, 0.05, pct))));
    if (!t.drums) {
      const env = h('canvas', { class: 'envc', width: 560, height: 116 });
      const drawEnv = () => { const c = env.getContext('2d'), W = 560, Hh = 116; c.clearRect(0, 0, W, Hh); const tot = I.a + I.d + 0.25 + I.r, sx = (W - 16) / tot, y = (v) => Hh - 10 - v * (Hh - 22); c.strokeStyle = t.color; c.lineWidth = 3; c.beginPath(); c.moveTo(8, y(0)); c.lineTo(8 + I.a * sx, y(1)); c.lineTo(8 + (I.a + I.d) * sx, y(I.s)); c.lineTo(8 + (I.a + I.d + 0.25) * sx, y(I.s)); c.lineTo(8 + tot * sx, y(0)); c.stroke(); c.lineTo(8, y(0)); c.fillStyle = t.color + '22'; c.fill(); };
      drawEnv();
      el.append(grp('Envelope', true, h('div', { class: 'f col' }, env), field('Attack', slider(I, 'a', 0.001, 0.4, 0.001, ms, drawEnv)), field('Decay', slider(I, 'd', 0.01, 1, 0.01, ms, drawEnv)), field('Sustain', slider(I, 's', 0, 1, 0.01, pct, drawEnv)), field('Release', slider(I, 'r', 0.01, 0.8, 0.01, ms, drawEnv))));
      el.append(grp('Pitch', false, field('Vibrato', slider(I, 'vib', 0, 60, 1, (v) => v + 'c')), field('Vib rate', slider(I, 'vibRate', 1, 14, 0.5, (v) => v + 'Hz')), field('Vib delay', slider(I, 'vibDelay', 0, 0.6, 0.01, ms)), field('Glide', slider(I, 'glide', 0, 0.3, 0.005, ms)), field('Sweep', slider(I, 'pe', -24, 24, 1, (v) => (v > 0 ? '+' : '') + v + 'st')), field('Sweep time', slider(I, 'pt', 0.01, 0.5, 0.01, ms))));
      const arps = [['', 'Off'], ['0,12', 'Oct'], ['0,7', '5th'], ['0,4,7', 'Maj'], ['0,3,7', 'Min'], ['0,5,7', 'Sus4'], ['0,4,7,11', 'Maj7'], ['0,3,7,10', 'Min7'], ['0,12,24', '2 oct']], cur = (I.arp || []).join(',');
      el.append(grp('Chord arpeggio', false, h('div', { class: 'f col' }, h('div', { class: 'chips' }, arps.map(([v, n]) => h('button', { class: 'chip' + (v === cur ? ' on' : ''), text: n, onclick: () => { I.arp = v ? v.split(',').map(Number) : []; I.preset = ''; commit(); re(); eng.preview(t, 60 + song.key, 4); } })))),
        field('Custom', h('input', { class: 'tx', type: 'text', value: cur, placeholder: '0,3,7 semitones', spellcheck: 'false', onchange: (e) => { I.arp = e.target.value.split(/[ ,]+/).map(Number).filter((n) => Number.isFinite(n) && Math.abs(n) <= 36).slice(0, 6); commit(); re(); } })), field('Speed', slider(I, 'arpHz', 8, 60, 1, (v) => v + 'Hz'))));
      if (I.wave === 'fm') el.append(grp('FM operator', true, field('Ratio', slider(I, 'fmRatio', 0.5, 8, 0.5, (v) => '×' + v)), field('Amount', slider(I, 'fmIndex', 0, 8, 0.1)), field('Decay', slider(I, 'fmDecay', 0.01, 1, 0.01, ms)), field('Sustain', slider(I, 'fmSus', 0, 1, 0.01, pct))));
    }
    el.append(grp('Channel', true, field('Volume', slider(t, 'vol', 0, 1, 0.01, pct, () => eng.sync())), field('Pan', slider(t, 'pan', -1, 1, 0.05, (v) => (v === 0 ? 'C' : v < 0 ? 'L' + Math.round(-v * 100) : 'R' + Math.round(v * 100)), () => eng.sync())), field('Echo send', slider(t, 'send', 0, 1, 0.01, pct, () => eng.sync())),
      field('Colour', h('input', { type: 'color', value: t.color, oninput: (e) => { t.color = e.target.value; syncWorld(); drawRoll(); }, onchange: () => { commit(); renderTrk(); } }), h('div', { class: 'chips' }, CL.TRACK_COLORS.slice(0, 6).map((c) => h('button', { class: 'chip', style: 'width:20px;height:20px;padding:0;background:' + c, 'aria-label': c, onclick: () => { t.color = c; commit(); syncWorld(); renderAll(); } }))))));
  }
  function inspMix(el) {
    const song = S.song, fx = song.fx, sync = () => eng.sync();
    el.append(grp('Song', true,
      field('Tempo', slider(song, 'bpm', 50, 240, 1, (v) => v + '', () => { $('#bpm').value = song.bpm; sync(); updLabel(); })),
      field('Swing', slider(song, 'swing', 0, 0.6, 0.02, pct)),
      field('Key', h('select', { value: song.key, onchange: (e) => { song.key = +e.target.value; commit(); drawRoll(); updLabel(); } }, CL.NOTE_NAMES.map((n, i) => h('option', { value: i, text: n }))), h('select', { value: song.scale, onchange: (e) => { song.scale = e.target.value; commit(); drawRoll(); updLabel(); } }, Object.keys(CL.SCALES).map((k) => h('option', { value: k, text: CL.SCALE_NAMES[k] })))),
      field('Transpose', [-12, -1, 1, 12].map((d) => h('button', { class: 'btn sm', style: 'flex:1', text: (d > 0 ? '+' : '') + d, onclick: () => { CL.transpose(song, d); commit(); renderInsp(); drawRoll(); updLabel(); } }))),
      field('Pattern', h('select', { value: song.steps, onchange: (e) => { song.steps = +e.target.value; normalize(song); commit(); renderAll(); } }, [[16, '1 bar · 16 steps'], [32, '2 bars · 32 steps'], [64, '4 bars · 64 steps']].map(([v, n]) => h('option', { value: v, text: n }))))));
    el.append(grp('Console', true,
      field('Volume', slider(fx, 'vol', 0, 1, 0.01, pct, sync)), field('Bit depth', slider(fx, 'bits', 3, 16, 1, (v) => (v >= 16 ? 'clean' : v + '-bit'), sync)), field('Low-pass', slider(fx, 'lp', 1500, 18000, 100, (v) => (v / 1000).toFixed(1) + 'k', sync)),
      field('Echo', slider(fx, 'echo', 0, 0.8, 0.01, pct, sync)), field('Echo time', slider(fx, 'echoTime', 1, 8, 1, (v) => v + '/16', sync)), field('Feedback', slider(fx, 'echoFb', 0, 0.8, 0.01, pct, sync))));
    el.append(grp('Mixer', true, song.tracks.map((t, i) => h('div', { class: 'mx' }, h('span', { class: 'dot', style: 'background:' + t.color }), h('span', { class: 'nm', text: t.name, onclick: () => { S.tab = 'sound'; selTrack(i); renderInsp(); } }),
      h('button', { class: 'mini' + (t.mute ? ' on' : ''), text: 'M', onclick: () => { t.mute = !t.mute; sync(); commit(); renderTrk(); renderInsp(); } }), h('button', { class: 'mini s' + (t.solo ? ' on' : ''), text: 'S', onclick: () => { t.solo = !t.solo; sync(); commit(); renderTrk(); renderInsp(); } }),
      h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: t.vol, 'aria-label': t.name + ' volume', oninput: (e) => { t.vol = +e.target.value; sync(); }, onchange: commit })))));
  }
  function inspWorld(el) {
    const w = S.song.world, v = S.view, sv = () => { LS.set(K_VIEW, v); if (world) world.setOpts(v); updView(); };
    el.append(grp('World', true, h('div', { class: 'f col' }, h('div', { class: 'themes' }, Object.keys(CL.THEMES).map((k) => h('button', { class: 'theme' + (k === w.theme ? ' on' : ''), onclick: () => { w.theme = k; commit(); syncWorld(); renderInsp(); updLabel(); } }, h('i', { style: 'background-image:url(' + thumb(k, !!w.night, 7) + ')' }), CL.THEMES[k].name)))),
      field('Variant', seg((CL.THEMES[w.theme].vn || ['day', 'night']).map((n, i) => [!!i, n[0].toUpperCase() + n.slice(1)]), !!w.night, (x) => { w.night = x; commit(); syncWorld(); renderInsp(); updLabel(); })),
      field('Island', h('button', { class: 'btn sm', style: 'flex:1', text: 'Reroll the terrain', onclick: () => { w.seed = (Math.random() * 65535) | 0; commit(); syncWorld(); updLabel(); } })),
      h('p', { class: 'note', text: 'Each line of the song is a character with its own note highway. Notes slide down the lanes one bar ahead of the sound and land on a stone exactly when they play; the character jumps to catch each one. Low notes on one side, high on the other, a lane per drum for the drummer, and held notes keep their tail.' })));
    el.append(grp('Display', true,
      ...[['glow', 'Glow'], ['shadow', 'Soft shadows'], ['orbit', 'Auto orbit'], ['notes', 'Note cubes']].map(([k, n]) => field(n, h('input', { type: 'checkbox', checked: v[k], onchange: (e) => { v[k] = e.target.checked; sv(); } }))),
      field('Stage', h('button', { class: 'btn sm', style: 'flex:1', text: v.stage ? 'Hide the stage, enlarge the editor' : 'Show the stage', onclick: () => { setStage(!v.stage); renderInsp(); } })),
      h('p', { class: 'note', text: 'Drag the stage to orbit, scroll to zoom. Drag the top edge of the editor to resize it.' })));
  }
  function inspDNA(el) {
    const song = S.song, d = song.meta.dna;
    if (!d) { el.append(h('div', { class: 'sec' }, h('h3', null, 'DNA'), h('p', { class: 'note', text: 'This track has no recipe: it was written by hand or converted from audio. Start from a blueprint or a cartridge in the library to get one.' }))); return; }
    const set = (k, v) => { d[k] = v; commit(); }, sel = (k, opts, after) => h('select', { value: d[k] == null ? '' : d[k], onchange: (e) => { set(k, e.target.value); if (after) after(); } }, opts.map((o) => (Array.isArray(o) ? h('option', { value: o[0], text: o[1] }) : h('option', { value: o, text: o }))));
    const sl = (k, min, max, step, fmt) => { if (d[k] == null) d[k] = k === 'gate' ? 1 : 0; return slider(d, k, min, max, step, fmt); };
    const head = h('div', { class: 'sec' }, h('h3', null, 'DNA', h('small', { text: d.bp ? 'blueprint' : (CL.MOODS[d.mood] ? CL.MOODS[d.mood].label + ' · ' + CL.GAMES[d.game].label : 'recipe') })));
    if (d.bp) head.append(h('div', { class: 'bpt', text: d.name }), h('p', { class: 'note', style: 'margin:3px 0 8px' }, h('b', { text: 'Studies ' }), d.studies), h('ul', { class: 'anat' }, (d.anatomy || []).map((a) => h('li', { text: a }))));
    head.append(h('p', { class: 'note', style: 'margin-bottom:9px', text: 'The recipe this track was composed from. Change it, then recompose: the notes are rewritten, your sounds, mix and world stay. Undo brings the old take back.' }),
      h('div', { class: 'ctl' }, h('button', { class: 'btn pri', style: 'flex:1', text: 'Recompose', title: 'Apply the recipe as it is now', onclick: () => recompose(false) }), h('button', { class: 'btn', style: 'flex:1', text: 'New take', title: 'Same recipe, a different piece', onclick: () => recompose(true) })));
    el.append(head);
    const pool = CL.PROG[d.scale] || CL.PROG.minor, progSel = (k) => { const cur = JSON.stringify(d[k][0]); let list = pool.slice(); if (!list.some((p) => JSON.stringify(p) === cur)) list = [d[k][0]].concat(list); return h('select', { value: list.findIndex((p) => JSON.stringify(p) === cur), onchange: (e) => set(k, [list[+e.target.value]]) }, list.map((p, i) => h('option', { value: i, text: CL.progLabel(d.scale, p) }))); };
    el.append(grp('Harmony', true,
      field('Scale', h('select', { value: d.scale, onchange: (e) => { d.scale = e.target.value; const pl = CL.PROG[d.scale]; d.pA = [pl[0]]; d.pB = [pl[1 % pl.length]]; commit(); renderInsp(); } }, Object.keys(CL.SCALES).map((k) => h('option', { value: k, text: CL.SCALE_NAMES[k] })))),
      field('Chords A', progSel('pA')), field('Chords B', progSel('pB')),
      h('p', { class: 'note', text: 'A sections ask a question and end off the tonic; A2 answers and lands on it. B does the same, higher.' })));
    el.append(grp('Melody', true,
      field('Density', sl('den', 0.1, 0.9, 0.02, pct)), field('Syncopation', sl('syn', 0, 0.8, 0.05, pct)), field('Leaps', sl('leap', 0.05, 0.5, 0.01, pct)),
      field('Articulation', sl('gate', 0.4, 1, 0.05, (v) => (v < 0.65 ? 'short' : v < 0.95 ? 'medium' : 'legato'))), field('Slides', sl('slides', 0, 0.6, 0.05, pct)), field('Run-ups', sl('orn', 0, 0.6, 0.05, pct)),
      field('No lead', h('input', { type: 'checkbox', checked: !!d.noLead, onchange: (e) => set('noLead', e.target.checked) }), h('span', { class: 'note', text: 'the arpeggio carries the piece' }))));
    const PS = CL.PART_STYLES;
    el.append(grp('Arrangement', true,
      field('2nd voice', sel('hm', [['none', 'None'], ['echo', 'Echo of the lead'], ['thirds', 'Harmony in thirds'], ['counter', 'Counter-melody'], ['octave', 'Octave below'], ['double', 'Detuned double']])),
      field('Bass A / B', sel('bs', PS.bass), h('select', { value: d.bsB || '', onchange: (e) => set('bsB', e.target.value || undefined) }, [h('option', { value: '', text: 'same' })].concat(PS.bass.map((o) => h('option', { value: o, text: o }))))),
      field('Arp A / B', sel('ar', PS.arp.concat(['none'])), h('select', { value: d.arB || '', onchange: (e) => set('arB', e.target.value || undefined) }, [h('option', { value: '', text: 'same' })].concat(PS.arp.map((o) => h('option', { value: o, text: o }))))),
      field('Drums', sel('dr', CL.DRUM_STYLES)), field('Ghost notes', sl('ghost', 0, 0.8, 0.05, pct)),
      field('Bass ducks', h('input', { type: 'checkbox', checked: !!d.duck, onchange: (e) => set('duck', e.target.checked) }), h('span', { class: 'note', text: 'steps aside on every kick' })),
      field('Form', sel('form', Object.keys(CL.FORMS).map((k) => [k, CL.FORM_NAMES[k]])))));
  }
  function updView() { const v = S.view; $$('#viewSeg button').forEach((b) => b.classList.toggle('on', !!v[b.dataset.view])); }
  /* stage off = no 3D at all, the editor takes its place */
  function setStage(on) {
    const v = S.view; v.stage = !!on; LS.set(K_VIEW, v); document.body.dataset.stage = on ? 'on' : 'off'; $('#stageBtn').classList.toggle('on', !!on); $('#stageBtn').textContent = on ? 'Stage on' : 'Stage off';
    requestAnimationFrame(() => { drawRoll(true); scrollRoll(); if (on && world) { world.vw = 0; world.resize(); } });
  }
  function setDock(hh) { const v = S.view; v.dockH = clamp(Math.round(hh), 190, Math.max(190, window.innerHeight - 190)); $('#app').style.setProperty('--dockH', v.dockH + 'px'); if (S.song) drawRoll(true); if (world) world.resize(); }
  function syncWorld() {
    if (!world) return; const s = S.song;
    world.setWorld(s.world, s.tracks.map((t) => { let lo = 127, hi = 0; for (const p of s.patterns) for (const n of p.n[t.id] || []) { if (n.p < lo) lo = n.p; if (n.p > hi) hi = n.p; } if (lo > hi) { lo = 60; hi = 72; } return { color: t.color, drums: t.drums, role: t.role, lo, hi }; }));
  }
  function updLabel() {
    const s = S.song, w = s.world; $('#lti').textContent = s.name; $('#lthumb').src = thumb(w.theme, !!w.night, w.seed);
    $('#lsu').textContent = (CL.THEMES[w.theme].name + ' ' + (CL.THEMES[w.theme].vn || ['day', 'night'])[w.night ? 1 : 0] + ' · ' + s.bpm + ' BPM · ' + CL.NOTE_NAMES[s.key] + ' ' + CL.SCALE_NAMES[s.scale] + ' · ' + (s.meta.sys === '16' ? '16-BIT' : '8-BIT')).toUpperCase();
    const l = $('#leds'); if (l.children.length !== s.steps / 4) { l.textContent = ''; for (let i = 0; i < s.steps / 4; i++) l.append(h('i', { class: i % 4 === 0 ? 'b' : '' })); }
  }

  /* ---------- agent ---------- */
  const AG = {
    track(x) { const ts = S.song.tracks; if (typeof x === 'number' && ts[x]) return ts[x]; const s = String(x == null ? '' : x).toLowerCase(); const t = ts.find((t) => t.name.toLowerCase() === s) || ts.find((t) => t.role === s) || ts.find((t) => t.name.toLowerCase().includes(s) && s) || ts[+x]; if (!t) throw new Error('Unknown track "' + x + '". Tracks: ' + ts.map((t) => t.name).join(', ')); return t; },
    pattern(x) { const ps = S.song.patterns; if (x == null || x === '') return S.pat; if (typeof x === 'number' && ps[x]) return x; const s = String(x).toLowerCase(); let i = ps.findIndex((p) => p.name.toLowerCase() === s); if (i < 0 && ps[+x]) i = +x; if (i < 0) throw new Error('Unknown pattern "' + x + '". Patterns: ' + ps.map((p) => p.name).join(', ')); return i; },
    summary() {
      const s = S.song;
      return { name: s.name, bpm: s.bpm, swing: s.swing, key: CL.NOTE_NAMES[s.key], scale: s.scale, stepsPerPattern: s.steps, tracks: s.tracks.map((t) => ({ name: t.name, role: t.role, instrument: t.inst.preset || t.inst.wave, drums: t.drums || undefined, muted: t.mute || undefined })),
        patterns: s.patterns.map((p) => ({ name: p.name, chords: CL.detectChords(s, p).map(chordName), noteCounts: Object.fromEntries(s.tracks.map((t) => [t.name, (p.n[t.id] || []).length])) })), order: s.order.map((i) => s.patterns[i].name), editing: { pattern: pat().name, track: trk().name }, world: s.world.theme + (s.world.night ? ' night' : ' day') };
    },
    ops: {
      get_song() { return AG.summary(); },
      get_notes(a) { const pi = AG.pattern(a.pattern), t = AG.track(a.track); return { pattern: S.song.patterns[pi].name, track: t.name, notes: (S.song.patterns[pi].n[t.id] || []).slice(0, 500).map((n) => [n.s, n.p, n.l, +n.v.toFixed(2)]) }; },
      set_notes(a) {
        const pi = AG.pattern(a.pattern), t = AG.track(a.track), p = S.song.patterns[pi], st = S.song.steps;
        const list = (Array.isArray(a.notes) ? a.notes : []).map((n) => (Array.isArray(n) ? { s: n[0], p: n[1], l: n[2], v: n[3] } : { s: n.step, p: n.pitch, l: n.length, v: n.velocity })).filter((n) => Number.isFinite(+n.s) && Number.isFinite(+n.p) && n.s >= 0 && n.s < st)
          .map((n) => ({ s: n.s | 0, p: clamp(n.p | 0, 12, 108), l: clamp((n.l | 0) || 1, 1, st - (n.s | 0)), v: clamp(n.v == null ? 0.8 : +n.v, 0.2, 1) }));
        p.n[t.id] = a.mode === 'add' ? (p.n[t.id] || []).concat(list) : list; if (a.mode !== 'add') delete p.ch;
        return { ok: true, written: list.length, pattern: p.name, track: t.name };
      },
      generate_part(a) { const pi = AG.pattern(a.pattern), t = AG.track(a.track), role = ['bass', 'arp', 'drums', 'harm', 'lead', 'pad'].includes(a.role) ? a.role : t.drums ? 'drums' : t.role; if ((role === 'drums') !== !!t.drums) throw new Error(role === 'drums' ? t.name + ' is not a drum track' : t.name + ' is a drum track'); const n = CL.genPart(S.song, pi, t, role, a.style); return { ok: true, notes: n, role, track: t.name, pattern: S.song.patterns[pi].name }; },
      set_song(a) {
        const s = S.song;
        if (a.bpm) s.bpm = clamp(Math.round(+a.bpm), 40, 260); if (a.swing != null) s.swing = clamp(+a.swing, 0, 0.6); if (a.name) s.name = String(a.name).slice(0, 60);
        if (a.scale && CL.SCALES[a.scale]) s.scale = a.scale; if (a.key != null) { const k = typeof a.key === 'number' ? a.key : CL.NOTE_NAMES.indexOf(String(a.key).toUpperCase().replace('B♭', 'A#').replace('BB', 'A#').replace('EB', 'D#').replace('AB', 'G#').replace('DB', 'C#').replace('GB', 'F#')); if (k >= 0) { if (a.transpose_notes) { let d = mod(k - s.key, 12); if (d > 6) d -= 12; CL.transpose(s, d); } else s.key = mod(k, 12); } }
        if (a.echo != null) s.fx.echo = clamp(+a.echo, 0, 0.8); if (a.bit_depth) s.fx.bits = clamp(+a.bit_depth | 0, 3, 16); if (a.lowpass_hz) s.fx.lp = clamp(+a.lowpass_hz, 1500, 18000);
        return { ok: true, bpm: s.bpm, key: CL.NOTE_NAMES[s.key], scale: s.scale };
      },
      set_instrument(a) {
        const t = AG.track(a.track);
        if (a.preset) { if (!CL.INSTRUMENTS[a.preset]) throw new Error('Unknown preset. Use one of: ' + Object.keys(CL.INSTRUMENTS).join(', ')); t.inst = CL.makeInst(a.preset); t.drums = a.preset.startsWith('Kit'); }
        const P = a.params || {}; for (const k in P) if (k in CL.INST_DEF && k !== 'arp' && typeof CL.INST_DEF[k] === typeof P[k]) t.inst[k] = P[k]; if (Array.isArray(P.arp)) t.inst.arp = P.arp.slice(0, 6).map(Number);
        for (const k of ['vol', 'pan', 'send']) if (a[k] != null) t[k] = clamp(+a[k], k === 'pan' ? -1 : 0, 1); if (a.mute != null) t.mute = !!a.mute; if (a.name) t.name = String(a.name).slice(0, 24);
        return { ok: true, track: t.name, instrument: t.inst.preset || t.inst.wave };
      },
      add_track(a) { const s = S.song; if (s.tracks.length >= 8) throw new Error('Eight tracks is the limit'); const pr = CL.INSTRUMENTS[a.preset] ? a.preset : 'Square Lead', role = pr.startsWith('Kit') ? 'drums' : ['lead', 'harm', 'arp', 'bass', 'pad'].includes(a.role) ? a.role : 'lead'; const t = CL.mkTrack(role, String(a.name || role).slice(0, 24), pr, { color: CL.TRACK_COLORS[s.tracks.length % 8] }); s.tracks.push(t); return { ok: true, track: t.name, role }; },
      edit_structure(a) {
        const s = S.song;
        if (a.copy_pattern) { const src = s.patterns[AG.pattern(a.copy_pattern.from)], c = JSON.parse(JSON.stringify(src)); c.name = String(a.copy_pattern.name || nextName()).slice(0, 10); s.patterns.push(c); }
        if (a.add_pattern) s.patterns.push({ name: String(a.add_pattern.name || nextName()).slice(0, 10), n: {}, ch: undefined });
        if (a.rename_pattern) s.patterns[AG.pattern(a.rename_pattern.from)].name = String(a.rename_pattern.name).slice(0, 10);
        if (Array.isArray(a.order) && a.order.length) s.order = a.order.slice(0, 64).map((x) => AG.pattern(x));
        if (a.edit_pattern != null) S.pat = AG.pattern(a.edit_pattern);
        return { ok: true, patterns: s.patterns.map((p) => p.name), order: s.order.map((i) => s.patterns[i].name) };
      },
      set_world(a) { const w = S.song.world; if (a.theme) { if (!CL.THEMES[a.theme]) throw new Error('Themes: ' + Object.keys(CL.THEMES).join(', ')); w.theme = a.theme; } if (a.night != null) w.night = !!a.night; if (a.reroll) w.seed = (Math.random() * 65535) | 0; return { ok: true, world: w.theme + (w.night ? ' night' : ' day') }; },
      new_song(a) {
        const seed = (Math.random() * 1e9) | 0, sys = a.system === '8' || a.system === '16' ? a.system : undefined; let st = CL.findStyle(a.style);
        if (!st) { if (!CL.MOODS[a.mood] && !CL.GAMES[a.game]) throw new Error('Give a style (' + CL.STYLES.map((s) => s.id).join(', ') + ') or a mood (' + Object.keys(CL.MOODS).join(', ') + ') and/or a game (' + Object.keys(CL.GAMES).join(', ') + ')'); const mood = CL.MOODS[a.mood] ? a.mood : 'uplifting', game = CL.GAMES[a.game] ? a.game : 'arcade'; st = CL.mixStyle({ id: 'gen', name: CL.MOODS[mood].label + ' ' + CL.GAMES[game].label, mood, game, sys }, seed); }
        const song = normalize(CL.compose(st, seed, { sys: sys || 'auto', energy: clamp(+a.energy || 0, -1, 1) })); if (a.name) song.name = String(a.name).slice(0, 60);
        S.song = song; S.pat = song.order[0]; S.tr = 0; S.ord = 0; eng.setSong(song); return AG.summary();
      },
    },
    defs() {
      const O = (p, r) => ({ type: 'object', properties: p, required: r || [] }), str = (d) => ({ type: 'string', description: d }), num = (d) => ({ type: 'number', description: d });
      const D = [
        ['get_notes', 'Read the notes of one track in one pattern. Returns {notes:[[step,midiPitch,lengthSteps,velocity],...]}.', O({ pattern: str('pattern name'), track: str('track name') }, ['pattern', 'track'])],
        ['set_notes', 'Write notes for one track in one pattern. notes is an array of [step,midiPitch,lengthSteps,velocity]. mode "replace" (default) overwrites the part, "add" layers on top. Returns the count written.', O({ pattern: str('pattern name'), track: str('track name'), notes: { type: 'array', items: { type: 'array', items: { type: 'number' } } }, mode: str('replace | add') }, ['pattern', 'track', 'notes'])],
        ['generate_part', 'Let the studio composer write a stock part that follows the pattern\'s chords. role: bass | arp | drums | harm | lead | pad. style by role — bass: ' + CL.PART_STYLES.bass.join(' ') + '; arp: ' + CL.PART_STYLES.arp.join(' ') + '; drums: ' + CL.PART_STYLES.drums.join(' ') + '; harm: thirds echo octave counter; lead: calm normal busy. Returns the note count.', O({ pattern: str('pattern name'), track: str('track name'), role: str('part role'), style: str('style name') }, ['pattern', 'track', 'role'])],
        ['set_song', 'Change song-level settings; pass only what changes. Set transpose_notes true with key to move every note to the new key.', O({ bpm: num('40-260'), swing: num('0-0.6'), key: str('C, C#, D … B'), scale: str(Object.keys(CL.SCALES).join(' | ')), transpose_notes: { type: 'boolean' }, name: str('track title'), echo: num('0-0.8'), bit_depth: num('3-16, 16 = clean'), lowpass_hz: num('1500-18000') })],
        ['set_instrument', 'Change a track\'s sound or mix. preset is one of: ' + Object.keys(CL.INSTRUMENTS).join(', ') + '. params may override: wave(pulse tri saw sine fm organ bell vox reed noise) duty a d s r vib vibRate glide pe pt arp(array of semitones) arpHz fmRatio fmIndex oct gain.', O({ track: str('track name'), preset: str('instrument preset'), params: { type: 'object' }, vol: num('0-1'), pan: num('-1..1'), send: num('echo send 0-1'), mute: { type: 'boolean' }, name: str('rename') }, ['track'])],
        ['edit_structure', 'Patterns and song order. copy_pattern {from,name}, add_pattern {name}, rename_pattern {from,name}, order [pattern names in play order], edit_pattern name to show in the editor. Returns patterns and order.', O({ copy_pattern: { type: 'object' }, add_pattern: { type: 'object' }, rename_pattern: { type: 'object' }, order: { type: 'array', items: { type: 'string' } }, edit_pattern: str('pattern name') })],
        ['add_track', 'Add a channel (max 8). role: lead | harm | arp | bass | pad; a "Kit · …" preset makes a drum track.', O({ name: str('track name'), preset: str('instrument preset'), role: str('role') }, ['name'])],
        ['set_world', 'Change the 3D world of the track. theme: ' + Object.keys(CL.THEMES).join(' | ') + '.', O({ theme: str('theme'), night: { type: 'boolean' }, reroll: { type: 'boolean' } })],
        ['new_song', 'Replace everything with a freshly composed song. Either a style: ' + CL.STYLES.concat(CL.BLUEPRINTS).map((s) => s.id).join(' | ') + ' (bp-* are blueprints modelled on classic 8-bit pieces); or a mood (' + Object.keys(CL.MOODS).join(' | ') + ') and a game genre (' + Object.keys(CL.GAMES).join(' | ') + '). Returns the new song summary.', O({ style: str('style id'), mood: str('mood'), game: str('game genre'), system: str('8 | 16'), energy: num('-1..1'), name: str('title') })],
        ['get_song', 'Read the current song summary again (tracks, patterns, chords, order).', O({})],
      ];
      return D.map(([name, description, inputSchema]) => ({ name, description, inputSchema, execute: (input) => { try { const r = AG.ops[name](input || {}); logTool(name, input || {}, r); return r; } catch (e) { pushMsg('t', '× ' + name + '  ' + (e.message || e).slice(0, 80), S.agent.live); throw e; } } }));
    },
  };
  const RULES = () => 'You are the composing agent inside CHIPTUNE.LAB, a chiptune (8/16-bit) music studio. You change the open track by calling the studio tools, then you say what you did.\n\n' +
    'Model: time runs in 16th-note steps; a pattern has ' + S.song.steps + ' steps (16 per bar). A note is [step, midiPitch, lengthInSteps, velocity 0.2-1]. Registers: lead 60-88, harmony 55-80, arp 55-76, bass 28-52, pad 48-72. Drum tracks use fixed pitches: 36 kick, 38 snare, 42 closed hat, 46 open hat, 39 clap, 37 blip, 45 high tom, 41 low tom, 49 crash.\n' +
    'If the user asks for a new or different track rather than a change to this one, call new_song first with the closest mood and game genre (or a style / blueprint id), then refine it with the other tools.\nCraft: stay in the key and scale unless asked; land chord tones on strong beats; repeat and vary a motif instead of wandering; write every bar of a part, not a fragment. Use generate_part for stock bass, drums, arps, pads and harmonies; use set_notes when a specific melody, riff or rhythm is wanted. Keep tool calls few. Finish with one or two short sentences in the language the user wrote in. No markdown.\n\n' +
    'Current song:\n' + JSON.stringify(AG.summary());
  function logTool(name, a, r) { const d = name === 'set_notes' ? a.track + ' / ' + a.pattern + ' · ' + r.written + ' notes' : name === 'generate_part' ? r.track + ' / ' + r.pattern + ' · ' + (a.style || 'auto') + ' ' + r.role : name === 'get_notes' ? a.track + ' / ' + a.pattern : name === 'set_song' ? Object.keys(a).join(', ') : name === 'set_instrument' ? r.track + ' → ' + r.instrument : name === 'new_song' ? a.style || [a.mood, a.game].filter(Boolean).join(' ') : name === 'set_world' ? r.world : ''; pushMsg('t', '→ ' + name + (d ? '  ' + d : ''), S.agent.live); }
  function pushMsg(k, text, before) {
    const m = { k, text }, A = S.agent, i = before ? A.msgs.indexOf(before) : -1; if (i >= 0) A.msgs.splice(i, 0, m); else A.msgs.push(m);
    const box = $('#msgs'); if (box) { m.el = h('div', { class: 'msg ' + k, text }); if (i >= 0 && before.el && before.el.parentNode === box) box.insertBefore(m.el, before.el); else box.append(m.el); $('#inspBody').scrollTop = 1e6; }
    return m;
  }
  let agentCtl = null;
  async function runAgent(text) {
    const A = S.agent; text = (text || '').trim(); if (!text || A.busy) return;
    const sample = await capSample;
    pushMsg('u', text);
    if (!sample) { const r = localAgent(text); pushMsg('a', r).done = true; if (!A.warned) { A.warned = true; pushMsg('e', 'Claude is not reachable in this view, so the built-in composer answered. Opened inside Claude, the agent writes and edits notes itself.'); } return; }
    A.busy = true; updAgentBtn(); const before = JSON.stringify(S.song), bubble = pushMsg('a', 'Thinking…'); A.live = bubble; agentCtl = new AbortController();
    const hist = A.msgs.filter((m) => m.k === 'u' || (m.k === 'a' && m.done)).slice(-7, -1).map((m) => ({ role: m.k === 'u' ? 'user' : 'assistant', content: m.text }));
    const set = (t) => { bubble.text = t; if (bubble.el) bubble.el.textContent = t; $('#inspBody').scrollTop = 1e6; };
    try {
      const lim = await sample.limits().catch(() => null);
      if (lim && lim.tools) {
        const tools = AG.defs().slice(0, lim.tools.maxCount || 8);
        const r = await sample([{ role: 'user', content: RULES() }, ...hist, { role: 'user', content: text }], { tools, modelTier: A.tier, signal: agentCtl.signal, onText: ({ text }) => set(text) });
        set(r.text);
      } else {
        /* no tool support in this view: ask for a plan and run it here */
        const p = pat(), cur = Object.fromEntries(S.song.tracks.map((t) => [t.name, (p.n[t.id] || []).map((n) => [n.s, n.p, n.l, +n.v.toFixed(2)])]));
        const spec = AG.defs().map((d) => d.name + ': ' + d.description).join('\n');
        const plan = await sample.json([{ role: 'user', content: RULES() + '\n\nNotes of pattern ' + p.name + ':\n' + JSON.stringify(cur) + '\n\nTools you can use (they run in order after you answer):\n' + spec + '\n\nReply with only JSON: {"ops":[{"tool":"name","args":{}}],"reply":"what you did, one or two sentences"}' }, ...hist, { role: 'user', content: text }], { modelTier: A.tier, signal: agentCtl.signal, cache: false });
        for (const o of (plan && plan.ops) || []) { try { const r = AG.ops[o.tool](o.args || {}); logTool(o.tool, o.args || {}, r); } catch (e) { pushMsg('t', '× ' + o.tool + '  ' + e.message, bubble); } }
        set(String((plan && plan.reply) || 'Done.'));
      }
      bubble.done = true;
    } catch (e) {
      const c = e && e.code;
      set(e && e.text ? e.text : ''); if (!bubble.text && bubble.el) { bubble.el.remove(); A.msgs.splice(A.msgs.indexOf(bubble), 1); }
      if (c !== 'cancelled') pushMsg('e', c === 'not_granted' ? 'Claude was not allowed for this page, so the agent is off. The instant tools below still work.' : c === 'rate_limited' ? 'Claude is rate-limited right now. Try again in a moment.' : c === 'refused' ? 'Claude declined that request. Try wording it differently.' : 'The agent stopped before finishing (' + (c || 'error') + '). What it already changed is kept; Undo reverts it.');
    }
    A.busy = false; A.live = null; agentCtl = null;
    normalize(S.song); S.pat = clamp(S.pat, 0, S.song.patterns.length - 1); S.tr = clamp(S.tr, 0, S.song.tracks.length - 1);
    if (JSON.stringify(S.song) !== before) { S.snap = before; eng.setSong(S.song); eng.patIdx = S.pat; commit(); const keep = S.tab; renderAll(); S.tab = keep; if (!eng.playing) play(S.loop === 'pattern' ? S.ord : 0, 0); }
    updAgentBtn();
  }
  function updAgentBtn() { const b = $('#agentSend'); if (b) { b.textContent = S.agent.busy ? 'Stop' : 'Send'; b.classList.toggle('pri', !S.agent.busy); } }
  /* instant tools: the studio composer, no model involved */
  function quick(kind) {
    const song = S.song, pi = S.pat, R = () => (Math.random() * 1e9) | 0, t = trk();
    const forRole = (role) => (role === 'drums' ? (t.drums ? t : song.tracks.find((x) => x.drums)) : t.role === role && !t.drums ? t : song.tracks.find((x) => x.role === role && !x.drums) || (!t.drums ? t : null));
    const part = (role) => { const tr = forRole(role); if (!tr) return toast('Add a ' + (role === 'drums' ? 'drum' : 'melodic') + ' track first'); const S_ = CL.PART_STYLES[role], st = S_[Math.floor(Math.random() * S_.length)]; CL.genPart(song, pi, tr, role, st, R()); S.tr = song.tracks.indexOf(tr); toast(tr.name + ' · ' + st); };
    switch (kind) {
      case 'lead': case 'bass': case 'arp': case 'harm': case 'drums': case 'pad': part(kind); break;
      case 'fill': { const d = forRole('drums'); if (!d) return toast('Add a drum track first'); const ns = notes(pat(), d), st = song.steps, k = Math.floor(Math.random() * 3); pat().n[d.id] = ns.filter((n) => n.s < st - 4).concat([0, 1, 2, 3].map((i) => ({ s: st - 4 + i, l: 1, p: k === 0 ? 38 : k === 1 ? (i < 2 ? 45 : 41) : i % 2 ? 38 : 36, v: 0.55 + i * 0.12 }))); toast('Fill added'); break; }
      case 'human': for (const tr of song.tracks) CL.humanize(notes(pat(), tr), 0.22); toast('Velocities humanized'); break;
      case 'up': case 'down': { const d = kind === 'up' ? 12 : -12; for (const n of S.sel.size ? S.sel : notes()) n.p = clamp(n.p + d, PMIN, PMAX); toast('Octave ' + kind); break; }
      case 'double': song.bpm = clamp(Math.round(song.bpm * 1.25), 40, 260); toast(song.bpm + ' BPM'); break;
      case 'half': song.bpm = clamp(Math.round(song.bpm * 0.8), 40, 260); toast(song.bpm + ' BPM'); break;
      case 'arrange': CL.autoArrange(song, pi, R()); S.pat = 1; S.ord = 0; toast('Built Intro · A · A2 · B · Break'); break;
      case 'vary': { const tr = t.drums ? null : t; if (!tr) { part('drums'); break; } const ns = notes(); if (!ns.length) { part(tr.role === 'bass' || tr.role === 'arp' || tr.role === 'pad' ? tr.role : 'lead'); break; } const sc = CL.SCALES[song.scale]; for (const n of ns) if (n.s % 8 !== 0 && Math.random() < 0.3) { const pc = mod(n.p - song.key, 12), i = sc.indexOf(pc); if (i >= 0) { const j = i + (Math.random() < 0.5 ? 1 : -1); n.p += sc[mod(j, 7)] - pc + (j > 6 ? 12 : j < 0 ? -12 : 0); } } toast('Melody varied'); break; }
      default:
    }
    normalize(song); eng.sync(); commit(); renderAll(); if (!eng.playing && kind !== 'human') { S.loop = kind === 'arrange' ? 'song' : 'pattern'; updLoop(); play(S.ord, 0); }
  }
  function inspAgent(el) {
    const A = S.agent, solo = S.mode === 'agent';
    el.append(h('div', { class: 'sec' }, h('h3', null, 'Agent', h('small', { text: solo ? 'compose by chat' : 'Claude edits the track' })),
      h('p', { class: 'note', text: solo ? 'Describe the track you want: a mood, a kind of game, a reference, a tempo. Then steer it — “darker”, “faster”, “add a counter-melody”. Or pick a song on the left and ask for changes.' : 'Say what you want in plain words. The agent reads the song, writes notes, picks instruments and reshapes the structure with the studio\'s own tools. One Undo reverts a whole run.' })));
    const box = h('div', { id: 'msgs' }); el.append(box);
    for (const m of A.msgs) { m.el = h('div', { class: 'msg ' + m.k, text: m.text }); box.append(m.el); }
    const ideas = solo ? ['An epic RPG battle theme', 'A chill 16-bit puzzle loop', 'Spooky horror level, slow and sparse', 'Un thème de course arcade, rapide et joyeux', 'Something like a classic castle stage: baroque and tense'] : ['Make the B section more epic', 'Write a catchy 4-bar hook on the lead', 'Turn this into a dark boss theme', 'Add a counter-melody and simplify the drums', 'Rends le morceau plus mélancolique'];
    if (!A.msgs.length) box.append(h('div', { class: 'chips' }, ideas.map((q) => h('button', { class: 'chip', style: 'height:auto;padding:5px 9px;white-space:normal;text-align:left', text: q, onclick: () => runAgent(q) }))));
    const ta = h('textarea', { placeholder: solo ? 'Describe your track…' : 'Ask the agent…', 'aria-label': 'Message to the agent', onkeydown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } e.stopPropagation(); } });
    const send = () => { if (A.busy) { if (agentCtl) agentCtl.abort(); return; } const v = ta.value; ta.value = ''; runAgent(v); };
    el.append(h('div', { class: 'ask' }, ta, h('div', { class: 'row' }, seg([['quick', 'Fast'], ['default', 'Smart'], ['complex', 'Deep']], A.tier, (v) => (A.tier = v)), h('button', { class: 'btn pri', id: 'agentSend', text: 'Send', onclick: send }))));
    updAgentBtn();
    if (solo) {
      el.append(h('div', { class: 'sec' }, h('button', { class: 'btn wide', text: 'Customize this track in the studio', onclick: () => setMode('custom') }),
        h('p', { class: 'note', style: 'margin-top:9px', text: 'Custom opens the same track with the piano roll, instruments, mix and DNA. You can come back to the agent at any time.' })));
    } else {
      const T = [['lead', 'Lead idea'], ['bass', 'Bassline'], ['drums', 'Drums'], ['arp', 'Arpeggio'], ['harm', 'Harmony'], ['pad', 'Pad chords'], ['vary', 'Vary'], ['fill', 'Drum fill'], ['human', 'Humanize'], ['up', 'Octave +'], ['down', 'Octave −'], ['arrange', 'Auto-arrange'], ['double', 'Faster'], ['half', 'Slower']];
      el.append(h('div', { class: 'sec' }, h('h3', null, 'Instant tools', h('small', { text: 'pattern ' + pat().name })), h('div', { class: 'tgrid' }, T.map(([k, n]) => h('button', { class: 'btn', text: n, onclick: () => quick(k) }))),
        h('p', { class: 'note', style: 'margin-top:9px', text: 'They follow the chords of the pattern you are editing. Click again for another take.' })));
    }
    el.scrollTop = solo ? 0 : 1e6; if (A.msgs.length) el.scrollTop = 1e6;
  }
  /* when Claude is not reachable (standalone page, permission declined), the built-in composer answers simple requests */
  function localAgent(text) {
    const t = ' ' + text.toLowerCase() + ' ', find = (m) => Object.keys(m).find((k) => m[k].some((w) => t.includes(w)));
    const MW = { epic: ['epic', 'épique', 'epique', 'boss', 'battle', 'heroic', 'héro'], chill: ['chill', 'calm', 'relax', 'cozy', 'détente', 'lofi', 'lo-fi', 'tranquil'], uplifting: ['uplift', 'happy', 'joy', 'positive', 'bright', 'victor', 'heureu'], dark: ['dark', 'sombre', 'evil', 'sinister', 'obscur', 'spooky'], playful: ['playful', 'fun', 'cute', 'kawaii', 'ludique', 'mignon', 'rigolo', 'bouncy'], tense: ['tense', 'tension', 'stress', 'urgent', 'danger', 'chase', 'poursuite', 'intense'], dreamy: ['dream', 'rêv', 'ambient', 'ethereal', 'planant', 'floating'], funky: ['funk', 'groov', 'jazz', 'swing', 'disco'] };
    const GW = { rpg: ['rpg', 'quest', 'quête', 'fantasy'], arcade: ['arcade'], platformer: ['platform', 'plateforme'], racing: ['racing', ' race', 'course', 'driving', 'kart'], shmup: ['shmup', 'shoot', 'vaisseau'], puzzle: ['puzzle', 'casse-tête'], fighting: ['fight', 'versus', 'baston', 'combat'], horror: ['horror', 'horreur', 'scary', 'haunt', 'peur'], adventure: ['adventure', 'aventure', 'explor'], strategy: ['strategy', 'stratégie', ' war', 'guerre', 'tactic'] };
    const bp = CL.BLUEPRINTS.find((b) => t.includes(b.name.toLowerCase())), mood = find(MW), game = find(GW), song = S.song;
    if (bp) { fromBlueprint(bp); if (S.mode === 'agent') renderInsp(); return 'Composed a new piece from the “' + bp.name + '” blueprint.'; }
    if (mood || game) { const m = mood || 'uplifting', g = game || 'arcade', seed = (Math.random() * 1e9) | 0, sys = / 16|16-bit|16 bit/.test(t) ? '16' : / 8-bit| 8 bit/.test(t) ? '8' : undefined; loadSong(CL.compose(CL.mixStyle({ id: 'gen', name: CL.MOODS[m].label + ' ' + CL.GAMES[g].label + ' #' + (seed % 1000), mood: m, game: g, sys }, seed), seed)); if (!eng.playing) play(0, 0); return 'Composed “' + S.song.name + '”: ' + CL.MOODS[m].label.toLowerCase() + ', ' + CL.GAMES[g].label + ', ' + S.song.bpm + ' BPM in ' + CL.NOTE_NAMES[S.song.key] + ' ' + CL.SCALE_NAMES[S.song.scale].toLowerCase() + '.'; }
    const done = (msg) => { eng.sync(); commit(); renderAll(); if (!eng.playing) play(0, 0); return msg; };
    if (/faster|plus vite|plus rapide|speed up|accél/.test(t)) { song.bpm = clamp(Math.round(song.bpm * 1.12), 40, 260); return done('Tempo up to ' + song.bpm + ' BPM.'); }
    if (/slower|plus lent|slow down|ralenti/.test(t)) { song.bpm = clamp(Math.round(song.bpm * 0.89), 40, 260); return done('Tempo down to ' + song.bpm + ' BPM.'); }
    if (/higher|plus aigu|transpose up/.test(t)) { CL.transpose(song, 2); return done('Moved everything up a tone.'); }
    if (/lower|plus grave|transpose down/.test(t)) { CL.transpose(song, -2); return done('Moved everything down a tone.'); }
    if (/another|again|new take|autre|encore|different/.test(t) && song.meta.dna) { recompose(true); return 'Here is another take with the same recipe.'; }
    return 'I can only handle simple requests on my own here: name a mood (' + Object.keys(CL.MOODS).join(', ') + ') and a kind of game (' + Object.keys(CL.GAMES).join(', ') + '), a blueprint, or say faster, slower, higher, lower, another take.';
  }

  /* ---------- export / import ---------- */
  async function fallbackSave(name, blob) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
  async function saveFile(name, data) {
    const dl = await capDl;
    if (dl) { try { await dl.save({ filename: name, data }); toast('Saved ' + name); } catch (e) { toast(e && e.code === 'declined' ? 'Save cancelled' : 'This view cannot save files (' + ((e && e.code) || 'error') + ')'); } return; }
    if (window.claude) return toast('Saving files is not available in this view');
    fallbackSave(name, data instanceof Blob ? data : new Blob([data])); toast('Saved ' + name);
  }
  /* inside Claude, audio travels in a zip (the allowed formats have no .wav); standalone it saves the files directly */
  async function saveAudio(base, files) {
    const dl = await capDl;
    if (dl || window.claude) return saveFile(base + '.zip', CL.zipBytes(files));
    for (const f of files) await fallbackSave(f.name, new Blob([f.data]));
    toast('Saved ' + files.map((f) => f.name).join(', '));
  }
  async function exportPack(loops) {
    toast('Rendering audio…'); await new Promise((r) => setTimeout(r, 30));
    try {
      const buf = await CL.renderSong(S.song, { loops }), base = slug(S.song.name), enc = new TextEncoder();
      await saveAudio(base, [{ name: base + '.wav', data: CL.wavBytes(buf) }, { name: base + '.mid', data: CL.midiBytes(S.song) }, { name: base + '.chiptune.json', data: enc.encode(JSON.stringify(S.song)) }]);
    } catch (e) { console.error(e); toast('Render failed: ' + (e.message || e)); }
  }
  function openMenu(btn) {
    const m = $('#menu'), r = btn.getBoundingClientRect(); m.textContent = '';
    const it = (t, sub, fn) => m.append(h('button', { onclick: () => { m.classList.remove('open'); fn(); } }, t, h('small', { text: sub })));
    it('Audio pack', 'WAV + MIDI + project file, song played once', () => exportPack(1));
    it('Audio pack · 2 loops', 'Same, song played twice', () => exportPack(2));
    m.append(h('hr'));
    it('Project file', '.json you can import again or version', () => saveFile(slug(S.song.name) + '.chiptune.json', JSON.stringify(S.song)));
    it('Copy project JSON', 'To the clipboard', () => navigator.clipboard.writeText(JSON.stringify(S.song)).then(() => toast('Project copied'), () => toast('Clipboard is blocked here')));
    it('Import project…', 'Paste JSON or pick a file', importDlg);
    m.classList.add('open'); m.style.top = r.bottom + 6 + 'px'; m.style.left = Math.max(8, Math.min(window.innerWidth - 262, r.right - 250)) + 'px';
  }
  function importDlg() {
    const d = $('#dlg'), ta = h('textarea', { placeholder: 'Paste a CHIPTUNE.LAB project (JSON)…', spellcheck: 'false' }), close = () => $('#modal').classList.remove('open');
    const go = (txt) => { try { const s = JSON.parse(txt); if (!s || !Array.isArray(s.tracks) || !Array.isArray(s.patterns)) throw 0; loadSong(s); close(); toast('Project loaded'); } catch (e) { toast('That is not a CHIPTUNE.LAB project'); } };
    d.textContent = ''; d.append(h('h2', { text: 'Import project' }), ta, h('div', { class: 'rowb' }, h('button', { class: 'btn', text: 'Choose a file', onclick: () => { const f = $('#jsonFile'); f.onchange = async () => { if (f.files[0]) go(await f.files[0].text()); f.value = ''; }; f.click(); } }), h('button', { class: 'btn', text: 'Cancel', onclick: close }), h('button', { class: 'btn pri', text: 'Load', onclick: () => go(ta.value) })));
    $('#modal').classList.add('open'); ta.focus();
  }

  /* ---------- wiring ---------- */
  /* ---------- simple timeline (Agent mode): the whole song at a glance ---------- */
  const ovCv = $('#ov'), ovWrap = $('#ovWrap'); let OG = null;
  function drawOv() {
    if (S.mode !== 'agent' || !S.song) return; const w = ovWrap.clientWidth, hh = ovWrap.clientHeight; if (!w || !hh) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), song = S.song, n = song.order.length, G = Math.min(104, Math.max(70, w * 0.16)), top = 20, bw = (w - G - 8) / n, rh = Math.min(26, (hh - top - 6) / song.tracks.length);
    if (ovCv.width !== Math.round(w * dpr) || ovCv.height !== Math.round(hh * dpr)) { ovCv.width = Math.round(w * dpr); ovCv.height = Math.round(hh * dpr); }
    const c = ovCv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, hh); OG = { G, top, bw, n, rh };
    c.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      const x = G + i * bw, p = song.patterns[song.order[i]];
      c.fillStyle = i % 2 ? '#10111b' : '#141624'; c.fillRect(x, top, bw - 1, song.tracks.length * rh);
      c.fillStyle = i === S.ord ? '#ffb54d' : '#8389ab'; c.font = '600 10.5px "JetBrains Mono",monospace'; c.fillText(p.name, x + 4, top / 2 + 1);
      c.fillStyle = '#1c1f31'; for (let b = 1; b < song.steps / 16; b++) c.fillRect(x + (b * 16 * bw) / song.steps, top, 1, song.tracks.length * rh);
    }
    song.tracks.forEach((t, r) => {
      const y = top + r * rh; let lo = 127, hi = 0;
      for (const p of song.patterns) for (const q of p.n[t.id] || []) { if (q.p < lo) lo = q.p; if (q.p > hi) hi = q.p; }
      c.fillStyle = t.mute ? '#3a3f5e' : t.color; c.fillRect(8, y + rh / 2 - 4, 8, 8);
      c.fillStyle = t.mute ? '#565c7c' : '#e8eaf6'; c.font = '600 12px "Sofia Sans Semi Condensed",sans-serif'; c.fillText(t.name.length > 11 ? t.name.slice(0, 10) + '…' : t.name, 22, y + rh / 2 + 1);
      c.fillStyle = '#0a0b12'; c.fillRect(G, y + rh - 1, w, 1);
      c.fillStyle = t.color; c.globalAlpha = t.mute ? 0.25 : 0.9;
      for (let i = 0; i < n; i++) { const x = G + i * bw; for (const q of song.patterns[song.order[i]].n[t.id] || []) { const k = t.drums ? CL.DRUMS.findIndex((d) => d.p === q.p) / 8 : 1 - (q.p - lo) / Math.max(1, hi - lo); c.fillRect(x + (q.s / song.steps) * bw, y + 3 + k * (rh - 8), Math.max(1.5, (q.l / song.steps) * bw - 0.6), 2.4); } }
      c.globalAlpha = 1;
    });
  }
  ovWrap.addEventListener('pointerdown', (e) => {
    if (!OG) return; const r = ovWrap.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, song = S.song;
    if (x < OG.G) { const t = song.tracks[Math.floor((y - OG.top) / OG.rh)]; if (t) { t.mute = !t.mute; eng.sync(); commit(); renderTrk(); } return; }
    const f = (x - OG.G) / OG.bw, i = clamp(Math.floor(f), 0, OG.n - 1), bar = Math.floor((f - i) * (song.steps / 16));
    S.ord = i; S.loop = 'song'; updLoop(); play(i, clamp(bar, 0, song.steps / 16 - 1) * 16); drawOv();
  });
  function setMode(m) {
    S.mode = m === 'agent' ? 'agent' : 'custom'; S.view.mode = S.mode; saveView(); document.body.dataset.mode = S.mode;
    $$('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.mode));
    if (S.mode === 'agent') { S.loop = 'song'; updLoop(); if (document.body.dataset.tab === 'tl') { document.body.dataset.tab = 'insp'; updTabs(); } }
    renderInsp(); requestAnimationFrame(() => { drawRoll(true); scrollRoll(); drawOv(); if (world) { world.vw = 0; world.resize(); } });
  }

  function renderAll() {
    const s = S.song; $('#songName').value = s.name; $('#bpm').value = s.bpm; updUndo(); updLabel(); syncWorld();
    renderLib(); renderCreate(); renderChain(); renderTrk(); drawRoll(true); renderInsp(); updPlay(); updLoop(); drawOv();
  }
  function updLoop() { $$('#loopSeg button').forEach((b) => b.classList.toggle('on', b.dataset.loop === S.loop)); eng.loopPattern = S.loop === 'pattern'; }
  function updTabs() { $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === document.body.dataset.tab)); requestAnimationFrame(() => { drawRoll(true); drawOv(); if (world) world.resize(); }); }
  $('#songName').addEventListener('change', (e) => { S.song.name = e.target.value.slice(0, 60) || 'Untitled'; commit(); updLabel(); });
  $('#bpm').addEventListener('change', (e) => { S.song.bpm = clamp(Math.round(+e.target.value) || 120, 40, 260); e.target.value = S.song.bpm; eng.sync(); commit(); updLabel(); if (S.tab === 'mix') renderInsp(); });
  $('#undo').onclick = undo; $('#redo').onclick = redo; $('#play').onclick = toggle; $('#bigplay').onclick = () => play(0, 0);
  $('#rew').onclick = () => { S.ord = 0; if (eng.playing) play(0, 0); else { selPat(S.song.order[0]); } };
  $('#newBtn').onclick = () => { stop(); loadSong(CL.blankSong()); };
  $('#exportBtn').onclick = (e) => { e.stopPropagation(); openMenu(e.currentTarget); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#menu')) $('#menu').classList.remove('open'); });
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal') e.target.classList.remove('open'); });
  $$('#loopSeg button').forEach((b) => (b.onclick = () => { S.loop = b.dataset.loop; updLoop(); if (eng.playing) play(S.ord, 0); }));
  $$('#toolSeg button').forEach((b) => (b.onclick = () => setTool(b.dataset.tool)));
  function setTool(t) { S.tool = t; $$('#toolSeg button').forEach((b) => b.classList.toggle('on', b.dataset.tool === t)); }
  $('#nlen').onchange = (e) => { S.len = +e.target.value; if (S.sel.size && !trk().drums) { for (const n of S.sel) n.l = Math.min(S.len, S.song.steps - n.s); commit(); drawRoll(); } };
  $('#nvel').oninput = (e) => { S.vel = +e.target.value; if (S.sel.size) { for (const n of S.sel) n.v = S.vel; drawRoll(); } }; $('#nvel').onchange = commit;
  $('#nchord').onchange = (e) => { S.chord = e.target.value; if (S.sel.size && !trk().drums) { for (const n of S.sel) { if (S.chord) n.a = S.chord.split(',').map(Number); else delete n.a; } commit(); drawRoll(); const n = [...S.sel][0]; eng.preview(trk(), n.p, 4); } };
  $('#ghost').onclick = (e) => { S.ghost = !S.ghost; e.currentTarget.classList.toggle('on', S.ghost); drawRoll(); };
  $('#clearTrk').onclick = () => { pat().n[trk().id] = []; S.sel.clear(); commit(); renderTrk(); drawRoll(); };
  $$('#inspSeg button').forEach((b) => (b.onclick = () => { S.tab = b.dataset.it; S.view.tab = S.tab; saveView(); renderInsp(); }));
  $$('#tabs button').forEach((b) => (b.onclick = () => { document.body.dataset.tab = b.dataset.tab; updTabs(); }));
  $$('#viewSeg button').forEach((b) => (b.onclick = () => { const v = S.view, k = b.dataset.view; v[k] = !v[k]; LS.set(K_VIEW, v); if (world) world.setOpts(v); updView(); if (S.tab === 'world') renderInsp(); }));
  $('#stageBtn').onclick = () => setStage(!S.view.stage);
  $$('#modeSeg button').forEach((b) => (b.onclick = () => setMode(b.dataset.mode)));
  $('#toCustom').onclick = () => setMode('custom');
  $$('#launch .lcard').forEach((b) => (b.onclick = () => { $('#launch').classList.add('hide'); setMode(b.dataset.mode); }));
  $$('#zoomSeg button').forEach((b) => (b.onclick = () => { const Z = [8, 11, 14, 18, 23], i = clamp(Z.indexOf(S.view.rh) + (b.dataset.z === '+' ? 1 : -1), 0, Z.length - 1); S.view.rh = Z[i < 0 ? 1 : i]; LS.set(K_VIEW, S.view); drawRoll(true); scrollRoll(); }));
  { const grip = $('#grip'); let g0 = null;
    grip.addEventListener('pointerdown', (e) => { g0 = { y: e.clientY, h: $('#tl').getBoundingClientRect().height }; grip.setPointerCapture(e.pointerId); });
    grip.addEventListener('pointermove', (e) => { if (g0) setDock(g0.h + (g0.y - e.clientY)); });
    const end = () => { if (g0) { g0 = null; LS.set(K_VIEW, S.view); } }; grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    grip.addEventListener('dblclick', () => { setDock(322); LS.set(K_VIEW, S.view); }); }
  $('#audioFile').onchange = (e) => { onAudio(e.target.files[0]); e.target.value = ''; };
  const stage = $('#stage');
  stage.addEventListener('dragover', (e) => { e.preventDefault(); stage.classList.add('drop'); }); stage.addEventListener('dragleave', () => stage.classList.remove('drop'));
  stage.addEventListener('drop', (e) => { e.preventDefault(); stage.classList.remove('drop'); const f = e.dataTransfer.files[0]; if (f) onAudio(f); });
  window.addEventListener('resize', () => { setDock(S.view.dockH); drawOv(); });
  if (window.ResizeObserver) new ResizeObserver(() => { if (world) world.resize(); }).observe(stage);

  const KEYS = 'awsedftgyhujkolp';
  window.addEventListener('keydown', (e) => {
    const tg = e.target, typing = tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || (tg.tagName === 'INPUT' && tg.type !== 'range' && tg.type !== 'checkbox');
    if (typing) return;
    const k = e.key.toLowerCase(), cm = e.ctrlKey || e.metaKey;
    if (k === ' ') { e.preventDefault(); toggle(); }
    else if (k === '/') { e.preventDefault(); document.body.dataset.tab = 'lib'; updTabs(); const q = $('#libQ'); if (q) { q.focus(); q.select(); } }
    else if (cm && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
    else if (cm && k === 'y') { e.preventDefault(); redo(); }
    else if (cm && k === 'a') { e.preventDefault(); S.sel = new Set(notes()); drawRoll(); }
    else if (cm && k === 'c') { if (S.sel.size) { S.clip = [...S.sel].map((n) => JSON.parse(JSON.stringify(n))); toast(S.clip.length + ' notes copied'); } }
    else if (cm && k === 'v') { if (S.clip) { const a = notes(); S.sel.clear(); for (const n of S.clip) { const c = JSON.parse(JSON.stringify(n)); if (c.s < S.song.steps) { c.l = Math.min(c.l, S.song.steps - c.s); a.push(c); S.sel.add(c); } } commit(); renderTrk(); drawRoll(); } }
    else if (k === 'delete' || k === 'backspace') { if (S.sel.size) { e.preventDefault(); for (const n of [...S.sel]) delNote(n); commit(); renderTrk(); drawRoll(); } }
    else if (k.startsWith('arrow') && S.sel.size) {
      e.preventDefault(); const st = S.song.steps, dr = trk().drums, rows = RG.rows;
      for (const n of S.sel) { if (k === 'arrowleft') n.s = Math.max(0, n.s - 1); else if (k === 'arrowright') n.s = Math.min(st - n.l, n.s + 1); else { const d = (k === 'arrowup' ? 1 : -1) * (e.shiftKey ? 12 : 1); if (dr) n.p = rows[clamp(rows.indexOf(n.p) - Math.sign(d), 0, rows.length - 1)]; else n.p = clamp(n.p + d, PMIN, PMAX); } }
      commit(); drawRoll();
    }
    else if (cm) return;
    else if (k === 'z') S.oct = Math.max(-2, S.oct - 1); else if (k === 'x') S.oct = Math.min(2, S.oct + 1);
    else if (k >= '1' && k <= '8' && S.song.tracks[+k - 1]) selTrack(+k - 1);
    else if (KEYS.includes(k) && !e.repeat) { const t = trk(), i = KEYS.indexOf(k); eng.preview(t, t.drums ? CL.DRUMS[CL.DRUMS.length - 1 - (i % CL.DRUMS.length)].p : 60 + S.oct * 12 + i, 3); }
  });

  /* ---------- note highway feed: tell the world which notes are coming, one bar ahead of the sound ---------- */
  const LA_BEATS = 4; let vis = null;
  function feedGems(sd) {
    if (!world) return;
    if (!eng.playing || !S.view.stage || !S.view.notes) { if (vis) { vis = null; world.clearGems(); } return; }
    const song = S.song, horizon = eng.ctx.currentTime + LA_BEATS * 4 * sd;
    if (!vis || vis.id !== eng.playId || vis.bpm !== song.bpm || vis.loop !== eng.loopPattern || vis.t < eng.gridT - 0.001) { if (vis) world.clearGems(); vis = { id: eng.playId, bpm: song.bpm, loop: eng.loopPattern, ord: eng.ord, step: eng.step, t: eng.gridT }; }
    const solo = song.tracks.some((t) => t.solo);
    while (vis.t < horizon) {
      if (vis.step >= song.steps) { vis.step = 0; if (!eng.loopPattern) vis.ord = (vis.ord + 1) % Math.max(1, song.order.length); }
      const pat = song.patterns[eng.loopPattern ? eng.patIdx : song.order[vis.ord]] || song.patterns[0], t = vis.t + (vis.step % 2 ? (song.swing || 0) * sd * 0.5 : 0);
      for (let ti = 0; ti < song.tracks.length; ti++) { const tr = song.tracks[ti]; if (tr.mute || (solo && !tr.solo)) continue; for (const n of pat.n[tr.id] || []) if (n.s === vis.step) world.gem(ti, n.p, !!tr.drums, t, n.l * sd, n.v); }
      vis.step++; vis.t += sd;
    }
  }

  /* ---------- frame loop ---------- */
  const bands = new Uint8Array(256); let lastT = performance.now(), lastPat = -1, lastLed = -1, lastOrd = -1;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const au = { level: 0, bands: null, beat: null };
    if (eng.ctx && eng.analyser) { eng.analyser.getByteFrequencyData(bands); let s = 0; for (let i = 0; i < 96; i++) s += bands[i]; au.level = s / 96 / 255; au.bands = bands; }
    const pos = eng.pos();
    if (pos) {
      const sd = 60 / S.song.bpm / 4, f = clamp((eng.ctx.currentTime - pos.t) / sd, 0, 1);
      au.beat = (pos.step + f) / 4;
      if (pos.pat !== lastPat || pos.ord !== lastOrd) { lastPat = pos.pat; lastOrd = pos.ord; chainRefs.forEach((b, i) => b.classList.toggle('play', !eng.loopPattern && i === pos.ord)); if (!eng.loopPattern && !drag && pos.ord !== S.ord && S.mode === 'agent') { S.ord = pos.ord; drawOv(); }
        if (!eng.loopPattern && !drag && pos.pat !== S.pat) { S.ord = pos.ord; selPat(pos.pat); chainRefs.forEach((b, i) => b.classList.toggle('play', i === pos.ord)); if (S.tab === 'agent') { const hd = $('#inspBody .sec:last-child h3 small'); if (hd) hd.textContent = 'pattern ' + pat().name; } } }
      if (RG) $('#ph').style.left = GUT + (pos.step + f) * RG.cw + 'px';
      if (S.mode === 'agent' && OG) $('#ovPh').style.left = OG.G + ((eng.loopPattern ? S.ord : pos.ord) + (pos.step + f) / S.song.steps) * OG.bw + 'px';
      const led = Math.floor(pos.step / 4);
      if (led !== lastLed) { lastLed = led; const L = $('#leds').children; for (let i = 0; i < L.length; i++) L[i].classList.toggle('on', i === led); $('#time').textContent = S.song.patterns[pos.pat].name + ' · ' + (Math.floor(pos.step / 16) + 1) + '.' + (Math.floor(pos.step / 4) % 4 + 1); $('#stats').textContent = (eng.loopPattern ? 'LOOP ' : 'SONG ' + (pos.ord + 1) + '/' + S.song.order.length + ' · ') + S.song.patterns[pos.pat].name; }
    } else if (lastLed !== -1) { lastLed = -1; lastPat = -1; lastOrd = -1; for (const l of $('#leds').children) l.classList.remove('on'); chainRefs.forEach((b) => b.classList.remove('play')); $('#stats').textContent = ''; $('#time').textContent = pat().name + ' · 1.1'; }
    if (world) {
      if (eng.ctx && eng.events.length) { const nowT = eng.ctx.currentTime, keep = [], sdNow = 60 / S.song.bpm / 4; for (const ev of eng.events) { if (ev.t <= nowT) world.note(ev, sdNow); else keep.push(ev); } eng.events = keep; }
      if (S.view.stage) { const sdF = 60 / S.song.bpm / 4; au.sd = sdF; au.la = LA_BEATS * 4 * sdF; au.now = eng.ctx ? eng.ctx.currentTime : 0; feedGems(sdF); }
      if (S.view.stage) { try { world.frame(dt, au); } catch (e) { console.error(e); world = null; $('#nogl').style.display = 'flex'; } }
    } else if (eng.events.length > 200) eng.events.length = 0;
  }

  /* ---------- boot ---------- */
  try { if (!window.THREE) throw new Error('three.js missing'); world = new CL.World($('#gl')); world.setOpts(S.view); } catch (e) { console.warn(e); world = null; $('#nogl').style.display = 'flex'; }
  S.mode = S.view.mode === 'agent' ? 'agent' : 'custom'; document.body.dataset.mode = S.mode; $$('#modeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === S.mode));
  updView(); setDock(S.view.dockH); document.body.dataset.stage = S.view.stage ? 'on' : 'off'; $('#stageBtn').classList.toggle('on', !!S.view.stage); $('#stageBtn').textContent = S.view.stage ? 'Stage on' : 'Stage off';
  const saved = LS.get(K_CUR, null);
  try { if (saved && saved.tracks) loadSong(saved, { keep: true }); else throw 0; } catch (e) { loadSong(CL.compose('overworld'), { keep: true, cart: 'overworld' }); }
  S.undo = []; updUndo();
  { const L = LIBV(), st = CL.findStyle(S.song.meta.style); if (st) { L.open[st.bp ? 'bp' : st[L.group]] = true; S.cart = S.cart || st.id; } if (['sound', 'mix', 'world', 'dna', 'agent'].includes(S.view.tab)) S.tab = S.view.tab; renderLib(); renderInsp(); }
  requestAnimationFrame(frame);
})();
