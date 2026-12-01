/* CHIPTUNE.LAB — cartridge worlds: one procedural voxel diorama per track, played live by the music */
(function () {
  'use strict';
  const CL = (window.CL = window.CL || {});
  const T = window.THREE;
  const mod = (a, n) => ((a % n) + n) % n;

  /* palette per theme: [day, night]. top = ground tones, side = cliff, glow = accent light */
  const V = (sky, sun, top, side, glow, o) => Object.assign({ sky, sun, top, side, glow }, o || {});
  CL.THEMES = {
    forest: { name: 'Forest', mascot: 'slime', v: [
      V(['#3f9bff', '#bfe9ff'], { c: '#fff3a8', k: 'sun' }, ['#5fbf4a', '#4aa63e', '#79d05a'], '#7a5236', '#fff06a', { part: ['leaf', '#b6f08a', 40], leaf: ['#2f8f3c', '#3fae4a'], trunk: '#6b4226', clouds: 3 }),
      V(['#0b1030', '#2a2a6e'], { c: '#e9f1ff', k: 'moon' }, ['#1f5a4a', '#1a4a44', '#2a6c52'], '#3a2a3a', '#9dff8a', { part: ['firefly', '#c8ff7a', 46], leaf: ['#16463f', '#1e5a48'], trunk: '#2c1e2c', stars: 1 })] },
    castle: { name: 'Castle', mascot: 'knight', v: [
      V(['#58a6ff', '#ffe9c2'], { c: '#fff1b0', k: 'sun' }, ['#6fbf5a', '#62ad52', '#84cc66'], '#8a7f76', '#ffd24d', { part: ['dust', '#fff6c8', 26], stone: ['#b9b3aa', '#9d968d'], roof: '#d2453f', clouds: 3 }),
      V(['#07060f', '#231a3a'], { c: '#cfd8ff', k: 'moon' }, ['#3a3a4c', '#32323f', '#454558'], '#22212c', '#ff9a3d', { part: ['ember', '#ffb347', 30], stone: ['#55546a', '#474659'], roof: '#5b2a4a', stars: 1 })] },
    volcano: { name: 'Volcano', mascot: 'flame', vn: ['dusk', 'night'], v: [
      V(['#ff9a5a', '#ffe0a3'], { c: '#fff7d6', k: 'sun' }, ['#5a4a48', '#4a3d3d', '#6b5852'], '#3a2c2e', '#ff6a1f', { part: ['ember', '#ffb347', 50], lava: '#ff7a1f' }),
      V(['#120308', '#4a0f14'], { c: '#ff5a3a', k: 'moon' }, ['#2e2228', '#261c22', '#3a2a30'], '#1a1216', '#ff4d1a', { part: ['ember', '#ff8a3d', 70], lava: '#ff5a1a', stars: 1 })] },
    space: { name: 'Space', mascot: 'alien', vn: ['blue moon', 'pink moon'], v: [
      V(['#050510', '#141438'], { c: '#7ad7ff', k: 'planet' }, ['#9a9aa8', '#8a8a99', '#aaaab8'], '#5c5c6b', '#59e0ff', { part: ['dust', '#ffffff', 30], stars: 1, crystal: '#59e0ff' }),
      V(['#0a0418', '#2a0f44'], { c: '#ff9ad5', k: 'planet' }, ['#6a4a8a', '#5c3f7a', '#7a589c'], '#3a2456', '#ff7ad9', { part: ['dust', '#ffd0ff', 30], stars: 1, crystal: '#7affc8' })] },
    synthwave: { name: 'Synthwave', mascot: 'robot', vn: ['dusk', 'night'], v: [
      V(['#2a1a5e', '#ff7a9e'], { c: '#ffd24d', k: 'stripes' }, ['#1a1440', '#1a1440', '#1a1440'], '#120d2e', '#ff4d7e', { part: ['dust', '#ffd0e0', 20], grid: '#59e0ff', eq: ['#ff4d7e', '#ffb54d'], plate: 1 }),
      V(['#05030f', '#3a0f5a'], { c: '#ff4d7e', k: 'stripes' }, ['#0d0a22', '#0d0a22', '#0d0a22'], '#080616', '#ff4d7e', { part: ['dust', '#b4a0ff', 20], grid: '#ff4dd2', eq: ['#59e0ff', '#c59bff'], plate: 1, stars: 1 })] },
    ocean: { name: 'Ocean', mascot: 'crab', v: [
      V(['#2a9dff', '#c8f4ff'], { c: '#fff7c2', k: 'sun' }, ['#f2dc9a', '#e8cf86', '#f7e6b0'], '#c9a66a', '#fff06a', { water: '#2f86e0', part: ['dust', '#ffffff', 16], leaf: ['#3fae4a', '#59c85a'], trunk: '#8a5a32', clouds: 4 }),
      V(['#040a22', '#0f2a55'], { c: '#dff1ff', k: 'moon' }, ['#5a6a8a', '#4f5f7f', '#6a7a9a'], '#2a3a5a', '#59ffe0', { water: '#123a7a', part: ['bubble', '#7affea', 44], leaf: ['#1c5a5a', '#267070'], trunk: '#3a3350', stars: 1 })] },
    haunted: { name: 'Haunted', mascot: 'ghost', vn: ['harvest', 'night'], v: [
      V(['#ff9a4d', '#ffe2a8'], { c: '#fff0b0', k: 'sun' }, ['#c98a3a', '#b87a30', '#d99a48'], '#6b4a2a', '#ffb347', { part: ['leaf', '#ffb347', 44], trunk: '#5a3a22', leaf: ['#d9642a', '#f08a2a'], cozy: 1, clouds: 2 }),
      V(['#0a0616', '#2a1444'], { c: '#eaffd0', k: 'moon' }, ['#3a3350', '#322c46', '#453d5c'], '#1f1a2e', '#b6ff5a', { part: ['firefly', '#b6ff5a', 34], trunk: '#15111f', leaf: [], stars: 1 })] },
    snow: { name: 'Snow', mascot: 'penguin', v: [
      V(['#6ab8ff', '#e8f6ff'], { c: '#ffffff', k: 'sun' }, ['#f4f8ff', '#e6eefc', '#ffffff'], '#8f9bb5', '#ffd24d', { part: ['snow', '#ffffff', 80], leaf: ['#2f6f5a', '#3a8468'], trunk: '#5a4030', clouds: 3 }),
      V(['#060a24', '#1c2a5a'], { c: '#e9f1ff', k: 'moon' }, ['#b8c6e8', '#a8b8de', '#cad6f2'], '#4a5578', '#ffd98a', { part: ['snow', '#dfe9ff', 90], leaf: ['#1c4450', '#245260'], trunk: '#2a2233', stars: 1 })] },
    desert: { name: 'Desert', mascot: 'cactus', v: [
      V(['#3fb0ff', '#ffe9b0'], { c: '#fff7c2', k: 'sun' }, ['#f0c46a', '#e6b65a', '#f7d27c'], '#c08a3e', '#59e0ff', { part: ['dust', '#ffe7b0', 30], stone: ['#e0b060', '#cf9e50'], leaf: ['#3f9a4a', '#4fb05a'], trunk: '#8a5a32' }),
      V(['#0a0828', '#3a1f5a'], { c: '#fff0d0', k: 'moon' }, ['#7a5a8a', '#6c4f7c', '#8a689a'], '#45305a', '#ffb54d', { part: ['dust', '#d8c0ff', 30], stone: ['#8f6aa0', '#7c5a8c'], leaf: ['#2a6a5a', '#347a66'], trunk: '#3a2a44', stars: 1 })] },
    city: { name: 'City', mascot: 'robot', v: [
      V(['#58b0ff', '#d8f0ff'], { c: '#fff7d6', k: 'sun' }, ['#8a8f9c', '#7d828f', '#969ba8'], '#5a5e6b', '#ffd24d', { part: ['dust', '#ffffff', 16], bld: ['#c9d2e0', '#aab6c9', '#e0c9b0', '#b0c4d9'], win: '#fff3a8', road: '#3d404b', clouds: 3, plate: 1 }),
      V(['#04040e', '#1a1440'], { c: '#dfe6ff', k: 'moon' }, ['#23263a', '#1e2134', '#2a2d44'], '#14162a', '#59e0ff', { part: ['rain', '#7aa8ff', 80], bld: ['#1c2040', '#232850', '#2a2446', '#181c38'], win: '#ffd24d', road: '#0e1020', stars: 1, plate: 1 })] },
    clouds: { name: 'Clouds', mascot: 'puff', vn: ['day', 'sunset'], v: [
      V(['#4aa8ff', '#d8f4ff'], { c: '#fff7c2', k: 'sun' }, ['#7fdc7a', '#6fd06c', '#92e68a'], '#b08a5a', '#ffe66a', { part: ['dust', '#ffffff', 26], leaf: ['#4fc06a', '#62d27a'], trunk: '#8a5a32', clouds: 9, rainbow: 1 }),
      V(['#2a1a5e', '#ff8a7a'], { c: '#ffe0a8', k: 'sun' }, ['#6a8ac8', '#5c7cba', '#7a98d4'], '#4a4a7a', '#ffd98a', { part: ['firefly', '#ffe9a8', 30], leaf: ['#4a6ab0', '#5a7ac0'], trunk: '#3a3460', clouds: 9, cloudC: '#ffb0a0', stars: 1 })] },
    candy: { name: 'Candy', mascot: 'cat', v: [
      V(['#ff9ad0', '#fff0c8'], { c: '#ffffff', k: 'sun' }, ['#ffb8dc', '#ffa6d2', '#ffc8e4'], '#c86a9a', '#fff06a', { part: ['confetti', '#ffffff', 40], candy: ['#ff4d7e', '#59e0ff', '#ffd24d', '#7affc8', '#c59bff'], clouds: 3, cloudC: '#fff0f8' }),
      V(['#12062a', '#4a1a6a'], { c: '#ffe0f0', k: 'moon' }, ['#8a4aa8', '#7c409a', '#9a58b8'], '#4a2466', '#ff7ad9', { part: ['confetti', '#ffffff', 70], candy: ['#ff4d7e', '#59e0ff', '#ffd24d', '#7affc8', '#c59bff'], stars: 1 })] },
  };

  /* seeded value noise */
  function makeNoise(seed) {
    const R = CL.rng(seed), p = new Float32Array(1024); for (let i = 0; i < 1024; i++) p[i] = R();
    const g = (x, y) => p[((x & 31) + (y & 31) * 32) & 1023], sm = (t) => t * t * (3 - 2 * t);
    const n = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = sm(x - xi), fy = sm(y - yi); return g(xi, yi) * (1 - fx) * (1 - fy) + g(xi + 1, yi) * fx * (1 - fy) + g(xi, yi + 1) * (1 - fx) * fy + g(xi + 1, yi + 1) * fx * fy; };
    return (x, y) => 0.6 * n(x, y) + 0.3 * n(x * 2.1 + 9, y * 2.1 + 5) + 0.1 * n(x * 4.3 + 3, y * 4.3 + 7);
  }

  /* build the voxel lists for a theme */
  function buildWorld(theme, night, seed) {
    const th = CL.THEMES[theme] || CL.THEMES.forest, P = th.v[night ? 1 : 0], R = CL.rng(seed * 7919 + 13), nz = makeNoise(seed + 77), N = 12;
    const lit = [], glow = [], water = [], eq = [], hmap = {}, used = {};
    const key = (x, z) => x + ',' + z, pick = (a) => a[Math.floor(R() * a.length) % a.length];
    const vox = (x, y, z, c, sx, sy, sz) => lit.push([x, y + (sy || 1) / 2, z, sx || 1, sy || 1, sz || 1, c]);
    const glo = (x, y, z, c, sx, sy, sz) => glow.push([x, y + (sy || 1) / 2, z, sx || 1, sy || 1, sz || 1, c]);
    const hAt = (x, z) => (hmap[key(x, z)] == null ? -99 : hmap[key(x, z)]);
    const free = (x, z, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (used[key(x + a, z + b)] || hAt(x + a, z + b) < 0) return false; return Math.hypot(x, z) > 3.6; };
    const take = (x, z, r) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) used[key(x + a, z + b)] = 1; };
    const wl = P.water ? 3 : -1;
    /* terrain */
    for (let x = -N; x <= N; x++) for (let z = -N; z <= N; z++) {
      const nx = x / N, nzz = z / N, r = P.plate ? Math.max(Math.abs(nx), Math.abs(nzz)) : Math.hypot(nx, nzz), n = nz(x * 0.16 + 20, z * 0.16 + 20);
      const edge = P.plate ? 0.97 : 0.9 + 0.1 * nz(x * 0.3, z * 0.3);
      if (r > edge) continue;
      let h;
      switch (theme) {
        case 'volcano': h = 2 + 10 * Math.pow(Math.max(0, 1 - r * 1.25), 1.15) + n * 2; if (r < 0.2) h = 7.5; break;
        case 'snow': { const d = Math.hypot(nx + 0.25, nzz + 0.2); h = 2.5 + 10 * Math.pow(Math.max(0, 1 - d * 1.5), 1.3) + n * 2.2; break; }
        case 'desert': h = 2.6 + 1.6 * Math.sin(x * 0.45 + n * 3) + n * 1.6; break;
        case 'ocean': h = 0.6 + 6.5 * Math.max(0, n - 0.42) * (1.2 - r) + (r < 0.35 ? 1.4 : 0); break;
        case 'space': { h = 3 + n * 2.2; const cx = Math.round(nz(3, 9) * 14 - 7), cz = Math.round(nz(8, 2) * 14 - 7), cd = Math.hypot(x - cx, z - cz); if (cd < 3.2) h -= 1.6; else if (cd < 4.2) h += 0.8; break; }
        case 'synthwave': case 'city': h = 2; break;
        case 'castle': h = 2.6 + Math.round(n * 3) * 0.8; break;
        case 'candy': h = 2.4 + n * 4.4; break;
        case 'clouds': h = 2.2 + n * 3.2; break;
        default: h = 2.2 + n * 4;
      }
      h = Math.max(1, Math.round(h));
      if (Math.hypot(x, z) < 3.2 && theme !== 'volcano') h = Math.max(h, wl + 1);
      hmap[key(x, z)] = h;
      const depth = P.plate ? 2 + Math.round(3 * (1 - r)) : Math.round(2 + 9 * Math.pow(Math.max(0, 1 - r / edge), 0.75) + n * 2);
      let top = P.top[Math.floor(n * 2.99 + R() * 0.5) % 3], side = P.side;
      if (theme === 'snow' && h > 9) top = '#ffffff';
      if (theme === 'volcano' && h > 9) { top = side; }
      if (theme === 'city' && (mod(x, 6) === 0 || mod(z, 6) === 0)) top = P.road;
      if (wl > 0 && h <= wl) { vox(x, -depth, z, P.top[1], 1, h + depth); water.push([x, wl - 0.4, z]); hmap[key(x, z)] = -1; continue; }
      vox(x, -depth, z, side, 1, h + depth - 0.5); vox(x, h - 0.5, z, top, 1, 0.5);
      if (theme === 'volcano' && (r < 0.2 || (Math.abs(nz(x * 0.5 + 40, z * 0.5) - 0.5) < 0.035 && r < 0.8))) { glo(x, h - 0.05, z, P.lava, 1, 0.12); used[key(x, z)] = 1; }
      if (theme === 'synthwave' && (mod(x, 4) === 0 || mod(z, 4) === 0)) glo(x, h - 0.03, z, P.grid, mod(x, 4) === 0 ? 0.16 : 1, 0.06, mod(z, 4) === 0 ? 0.16 : 1);
    }
    /* props */
    const tree = (x, z, big) => { const y = hAt(x, z), t = big ? 3 : 2; for (let i = 0; i < t; i++) vox(x, y + i, z, P.trunk, 0.6, 1, 0.6); const lc = P.leaf; if (!lc.length) { vox(x + 1, y + t - 1, z, P.trunk, 1, 0.5, 0.5); vox(x - 1, y + t, z, P.trunk, 1, 0.5, 0.5); vox(x, y + t, z, P.trunk, 0.5, 1.4, 0.5); return; } vox(x, y + t, z, lc[0], 3, 1.2, 3); vox(x, y + t + 1.2, z, lc[1], 2, 1.1, 2); if (big) vox(x, y + t + 2.3, z, lc[0], 1, 0.9, 1); };
    const pine = (x, z) => { const y = hAt(x, z); vox(x, y, z, P.trunk, 0.5, 1, 0.5); vox(x, y + 1, z, P.leaf[0], 2.6, 0.9, 2.6); vox(x, y + 1.9, z, P.leaf[1], 1.8, 0.9, 1.8); vox(x, y + 2.8, z, P.leaf[0], 1, 0.9, 1); if (theme === 'snow') vox(x, y + 3.7, z, '#ffffff', 0.6, 0.4, 0.6); };
    const palm = (x, z) => { const y = hAt(x, z); for (let i = 0; i < 4; i++) vox(x + (i > 1 ? 0.3 : 0), y + i, z, P.trunk, 0.5, 1, 0.5); for (const [a, b] of [[1.2, 0], [-1.2, 0], [0, 1.2], [0, -1.2]]) vox(x + 0.3 + a, y + 3.7, z + b, P.leaf[0], a ? 2 : 0.8, 0.4, b ? 2 : 0.8); vox(x + 0.3, y + 4, z, P.leaf[1], 1, 0.5, 1); };
    const cactus = (x, z) => { const y = hAt(x, z), c = P.leaf[0]; vox(x, y, z, c, 0.8, 3, 0.8); vox(x + 0.8, y + 1, z, c, 0.8, 0.6, 0.6); vox(x + 1.1, y + 1.4, z, c, 0.5, 1.2, 0.5); vox(x - 0.8, y + 1.6, z, P.leaf[1], 0.8, 0.5, 0.6); };
    const pyramid = (x, z, b) => { const y = hAt(x, z); for (let i = 0; i < b; i++) vox(x, y + i, z, P.stone[i % 2], (b - i) * 2 - 1, 1, (b - i) * 2 - 1); glo(x, y + b, z, P.glow, 0.5, 0.5, 0.5); };
    const tower = (x, z, hh) => { const y = hAt(x, z); vox(x, y, z, P.stone[0], 2, hh, 2); vox(x, y + hh, z, P.stone[1], 2.6, 0.6, 2.6); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) vox(x + a, y + hh + 0.6, z + b, P.stone[0], 0.6, 0.6, 0.6); glo(x, y + hh * 0.6, z + 1.02, P.glow, 0.5, 0.8, 0.1); glo(x + 1.02, y + hh * 0.35, z, P.glow, 0.1, 0.8, 0.5); };
    const house = (x, z, wall, roof) => { const y = hAt(x, z); vox(x, y, z, wall, 3, 2, 3); vox(x, y + 2, z, roof, 3.6, 0.7, 3.6); vox(x, y + 2.7, z, roof, 2.2, 0.7, 2.2); glo(x, y + 0.6, z + 1.52, P.glow, 0.7, 0.8, 0.1); glo(x + 1.52, y + 0.7, z, P.glow, 0.1, 0.7, 0.7); };
    const scatter = (n, r, fn) => { for (let i = 0, k = 0; i < n && k < n * 30; k++) { const x = Math.round(R() * 22 - 11), z = Math.round(R() * 22 - 11); if (!free(x, z, r)) continue; take(x, z, r); fn(x, z); i++; } };
    const rock = (x, z) => { const y = hAt(x, z); vox(x, y, z, P.side, 1.4, 0.9, 1.2); vox(x + 0.3, y + 0.8, z, P.top[1], 0.8, 0.5, 0.7); };
    const crystal = (x, z, c) => { const y = hAt(x, z); glo(x, y, z, c, 0.6, 2, 0.6); glo(x + 0.6, y, z + 0.2, c, 0.4, 1.1, 0.4); glo(x - 0.4, y, z - 0.4, c, 0.4, 0.7, 0.4); };
    switch (theme) {
      case 'forest': scatter(16, 1, (x, z) => tree(x, z, R() < 0.4)); scatter(8, 0, rock);
        scatter(8, 0, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#f4ead0', 0.4, 0.6, 0.4); (night ? glo : vox)(x, y + 0.6, z, night ? P.glow : '#e0453f', 1, 0.5, 1); }); break;
      case 'castle': {
        for (const [a, b] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) { take(a, b, 1); tower(a, b, 6 + Math.floor(R() * 3)); }
        for (let i = -5; i <= 5; i++) for (const [x, z] of [[i, -7], [i, 7], [-7, i], [7, i]]) { if (hAt(x, z) < 0 || (Math.abs(i) < 2 && z === 7)) continue; used[key(x, z)] = 1; vox(x, hAt(x, z), z, P.stone[mod(i, 2)], 1, 2.5 + (mod(i, 2) ? 0.6 : 0), 1); }
        scatter(3, 1, (x, z) => house(x, z, P.stone[1], P.roof)); scatter(6, 0, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#5a4030', 0.3, 1.6, 0.3); glo(x, y + 1.6, z, P.glow, 0.5, 0.6, 0.5); });
        scatter(5, 0, rock); break; }
      case 'volcano': scatter(14, 0, rock); scatter(6, 0, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#2a1f22', 0.5, 2.2, 0.5); vox(x + 0.5, y + 1.2, z, '#2a1f22', 0.8, 0.4, 0.4); }); scatter(5, 0, (x, z) => crystal(x, z, P.lava)); break;
      case 'space': scatter(9, 0, (x, z) => crystal(x, z, P.crystal)); scatter(8, 0, rock);
        scatter(1, 2, (x, z) => { const y = hAt(x, z); vox(x, y + 1, z, '#f2f4ff', 1.6, 4, 1.6); vox(x, y + 5, z, '#ff4d7e', 1, 1.2, 1); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) vox(x + a, y, z + b, '#ff4d7e', 0.6, 1.6, 0.6); glo(x, y + 3, z + 0.82, P.glow, 0.7, 0.7, 0.1); glo(x, y + 0.2, z, '#ffb54d', 0.8, 0.8, 0.8); });
        scatter(2, 1, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#d8dcf0', 2.6, 1.2, 2.6); glo(x, y + 1.2, z, P.glow, 1.6, 0.8, 1.6); vox(x + 1.6, y, z, '#8a8aa0', 0.2, 3, 0.2); glo(x + 1.6, y + 3, z, '#ff4d7e', 0.4, 0.4, 0.4); }); break;
      case 'synthwave':
        for (let i = 0; i < 16; i++) { const x = -11 + Math.floor(i / 2) * 3 + (i % 2), z = i % 2 ? -10 : -9; used[key(x, z)] = 1; eq.push([i < 8 ? -11 + i * 1.5 : 0.5 + (i - 8) * 1.5, 2, -10.5, i]); }
        scatter(8, 1, (x, z) => { const y = hAt(x, z); for (let i = 0; i < 4; i++) vox(x, y + i, z, '#2a1a4a', 0.4, 1, 0.4); for (const [a, b] of [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]]) glo(x + a, y + 3.8, z + b, P.grid, a ? 1.8 : 0.6, 0.3, b ? 1.8 : 0.6); });
        scatter(5, 1, (x, z) => { const y = hAt(x, z), hh = 2 + Math.floor(R() * 4); vox(x, y, z, '#1f1650', 2, hh, 2); glo(x, y + hh, z, P.glow, 2.2, 0.15, 2.2); glo(x, y + hh * 0.5, z + 1.02, P.grid, 1.2, 0.3, 0.1); }); break;
      case 'ocean': scatter(7, 0, palm); scatter(6, 0, rock); scatter(1, 1, (x, z) => house(x, z, '#e8d2a0', '#d2453f'));
        for (let i = 0; i < 2; i++) { const w = water[Math.floor(R() * water.length)]; if (!w) break; const [x, , z] = w; vox(x, wl - 0.3, z, '#8a5a32', 3, 0.7, 1.4); vox(x, wl + 0.4, z, '#5a4030', 0.2, 2.6, 0.2); vox(x + 0.6, wl + 1.2, z, '#f4f4ff', 1.2, 1.6, 0.1); }
        if (night) for (let i = 0; i < 22; i++) { const w = water[Math.floor(R() * water.length)]; if (w) glo(w[0] + R() - 0.5, wl - 0.02, w[2] + R() - 0.5, P.glow, 0.3, 0.1, 0.3); } break;
      case 'haunted':
        if (P.cozy) { scatter(4, 1, (x, z) => house(x, z, '#f0d8a8', '#b8452a')); scatter(10, 1, (x, z) => tree(x, z, R() < 0.3)); scatter(12, 0, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#f08a2a', 0.9, 0.7, 0.9); vox(x, y + 0.7, z, '#3f7a2a', 0.2, 0.3, 0.2); }); scatter(8, 0, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#e8c860', 1, 0.8, 1); vox(x, y + 0.8, z, '#f0d470', 0.6, 0.4, 0.6); }); } else {
          scatter(1, 2, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#2c2440', 4, 4, 3); vox(x, y + 4, z, '#1a1428', 4.6, 0.8, 3.6); vox(x, y + 4.8, z, '#1a1428', 3, 0.8, 2.2); vox(x - 1.6, y + 4, z, '#2c2440', 1.2, 3, 1.2); for (const a of [-1.2, 0, 1.2]) glo(x + a, y + 1.6, z + 1.52, P.glow, 0.5, 0.9, 0.1); glo(x - 1.6, y + 5.6, z + 0.62, P.glow, 0.5, 0.6, 0.1); });
          scatter(11, 1, (x, z) => tree(x, z, 1)); scatter(12, 0, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#7a7590', 0.8, 1.1, 0.3); vox(x, y + 1.1, z, '#7a7590', 0.5, 0.3, 0.3); }); scatter(6, 0, (x, z) => glo(x, hAt(x, z), z, '#ff8a2a', 0.8, 0.7, 0.8)); } break;
      case 'snow': scatter(15, 1, pine); scatter(5, 0, rock); scatter(1, 1, (x, z) => house(x, z, '#8a5a3a', '#f4f8ff'));
        scatter(2, 0, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#ffffff', 1.3, 1.1, 1.3); vox(x, y + 1.1, z, '#ffffff', 0.9, 0.8, 0.9); vox(x, y + 1.4, z + 0.5, '#ff8a2a', 0.2, 0.2, 0.4); vox(x, y + 1.9, z, '#22223a', 0.7, 0.4, 0.7); }); break;
      case 'desert': scatter(1, 3, (x, z) => pyramid(x, z, 4)); scatter(1, 2, (x, z) => pyramid(x, z, 3)); scatter(10, 0, cactus); scatter(3, 0, palm); scatter(7, 0, rock);
        scatter(1, 1, (x, z) => { const y = hAt(x, z); glo(x, y - 0.4, z, night ? '#3a8aff' : '#59c8ff', 3, 0.45, 3); }); break;
      case 'city':
        for (let bx = -9; bx <= 9; bx += 6) for (let bz = -9; bz <= 9; bz += 6) {
          if (Math.hypot(bx, bz) < 5) continue;
          for (let q = 0; q < 2; q++) { const x = bx + (q ? 1.5 : -1), z = bz + (q ? -1 : 1.5) * (R() < 0.5 ? 1 : -1), w = q ? 2 : 3, hh = 3 + Math.floor(R() * (night ? 10 : 8)), c = pick(P.bld);
            vox(x, 2, z, c, w, hh, w); vox(x, 2 + hh, z, P.road, w * 0.5, 0.5, w * 0.5);
            for (let fy = 1; fy < hh; fy += 1.5) for (let k = 0; k < w; k++) { if (R() < (night ? 0.55 : 0.25)) glo(x - w / 2 + 0.5 + k, 2 + fy, z + w / 2 + 0.02, P.win, 0.5, 0.6, 0.06); if (R() < (night ? 0.55 : 0.25)) glo(x + w / 2 + 0.02, 2 + fy, z - w / 2 + 0.5 + k, P.win, 0.06, 0.6, 0.5); if (R() < (night ? 0.4 : 0.2)) glo(x - w / 2 - 0.02, 2 + fy, z - w / 2 + 0.5 + k, P.win, 0.06, 0.6, 0.5); if (R() < (night ? 0.4 : 0.2)) glo(x - w / 2 + 0.5 + k, 2 + fy, z - w / 2 - 0.02, P.win, 0.5, 0.6, 0.06); }
            if (R() < 0.5) { vox(x, 2.5 + hh, z, '#8a8aa0', 0.15, 2, 0.15); glo(x, 4.5 + hh, z, '#ff4d7e', 0.35, 0.35, 0.35); } }
        }
        for (let i = -9; i <= 9; i += 3) { if (Math.abs(i) < 4) continue; vox(i, 2, 0.4, '#3a3d4a', 0.15, 1.6, 0.15); glo(i, 3.6, 0.4, P.glow, 0.5, 0.25, 0.5); } break;
      case 'clouds': scatter(9, 1, (x, z) => tree(x, z, R() < 0.5)); scatter(5, 0, rock); scatter(1, 1, (x, z) => house(x, z, '#fff0d8', '#59a8ff'));
        if (P.rainbow) { const cs = ['#ff4d7e', '#ffb54d', '#fff06a', '#6fe0a8', '#59e0ff', '#c59bff']; for (let a = 0; a <= 32; a++) { const t = (a / 32) * Math.PI; for (let k = 0; k < 6; k++) glo(Math.cos(t) * (14 - k * 0.55), Math.sin(t) * (14 - k * 0.55) - 1, -9, cs[k], 0.7, 0.55, 0.4); } } break;
      case 'candy': {
        scatter(9, 0, (x, z) => { const y = hAt(x, z), c = pick(P.candy); vox(x, y, z, '#fff6f0', 0.25, 2.6, 0.25); (night ? glo : vox)(x, y + 2.6, z, c, 1.7, 1.7, 0.5); vox(x, y + 3.1, z + 0.02, '#ffffff', 0.7, 0.7, 0.56); });
        scatter(8, 0, (x, z) => { const y = hAt(x, z); for (let i = 0; i < 4; i++) vox(x, y + i * 0.7, z, i % 2 ? '#ffffff' : '#ff4d7e', 0.45, 0.7, 0.45); vox(x + 0.45, y + 2.6, z, '#ff4d7e', 0.9, 0.45, 0.45); });
        scatter(10, 0, (x, z) => { const y = hAt(x, z), c = pick(P.candy); (night ? glo : vox)(x, y, z, c, 1.1, 0.7, 1.1); vox(x, y + 0.7, z, '#ffffff', 0.5, 0.25, 0.5); });
        scatter(1, 1, (x, z) => { const y = hAt(x, z); vox(x, y, z, '#f4d0a0', 3, 1.2, 3); vox(x, y + 1.2, z, '#ff9ad0', 3.2, 0.5, 3.2); vox(x, y + 1.7, z, '#f4d0a0', 2, 1, 2); vox(x, y + 2.7, z, '#ffffff', 2.2, 0.4, 2.2); glo(x, y + 3.1, z, '#ff4d7e', 0.5, 0.6, 0.5); }); break; }
      default:
    }
    let stageY = 4; for (let x = -3; x <= 3; x++) for (let z = -3; z <= 3; z++) stageY = Math.max(stageY, hAt(x, z));
    return { P, th, lit, glow, water, eq, stageY: stageY + 3.5, wl };
  }

  function instanced(list, mat, geo) {
    if (!list.length) return null;
    const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(), c = new T.Color();
    list.forEach((v, i) => { o.position.set(v[0], v[1], v[2]); o.scale.set(v[3], v[4], v[5]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(v[6])); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.frustumCulled = false;
    if (!mat.isMeshBasicMaterial) m.castShadow = m.receiveShadow = true;
    return m;
  }
  function skyTexture(a, b) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, a); gr.addColorStop(0.75, b); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
    const t = new T.CanvasTexture(c); t.magFilter = T.LinearFilter; return t;
  }
  function sunTexture(s) {
    const n = 48, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x - n / 2 + 0.5, dy = y - n / 2 + 0.5, d = Math.hypot(dx, dy);
      if (s.k === 'planet') { const ring = Math.abs(Math.hypot(dx, dy * 3.2) - 21) < 1.6; if (d < 12) { g.fillStyle = (y + Math.floor(dx * 0.3)) % 5 < 2 ? s.c : '#ffffff'; g.globalAlpha = (y + Math.floor(dx * 0.3)) % 5 < 2 ? 1 : 0.75; g.fillRect(x, y, 1, 1); } else if (ring) { g.globalAlpha = 0.8; g.fillStyle = '#ffffff'; g.fillRect(x, y, 1, 1); } g.globalAlpha = 1; continue; }
      if (d > 20) continue;
      if (s.k === 'stripes' && y > n / 2 && (y - n / 2) % 5 >= 5 - (y - n / 2) / 6) continue;
      if (s.k === 'moon' && Math.hypot(dx - 7, dy - 5) < 17 && d > 2) { if (Math.hypot(dx - 7, dy - 5) < 15) continue; }
      g.fillStyle = s.k === 'stripes' ? (y < n * 0.45 ? '#ffe66a' : y < n * 0.62 ? s.c : '#ff4d7e') : s.c; g.fillRect(x, y, 1, 1);
    }
    const t = new T.CanvasTexture(c); t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; return t;
  }

  /* one cell of a note highway: lane dividers left and right, a beat line across */
  function laneTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    g.fillStyle = 'rgba(255,255,255,0.09)'; g.fillRect(0, 0, 64, 64); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, 0, 2, 64); g.fillRect(62, 0, 2, 64);
    g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(0, 0, 64, 2); g.fillRect(0, 62, 64, 2);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }

  /* tiny pixel-art cartridge label */
  CL.thumb = function (theme, night, seed) {
    const th = CL.THEMES[theme] || CL.THEMES.forest, P = th.v[night ? 1 : 0], W = 40, Hh = 22, c = document.createElement('canvas'); c.width = W; c.height = Hh;
    const g = c.getContext('2d'), R = CL.rng((seed || 1) * 31 + 5), nz = makeNoise((seed || 1) + 3);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { g.fillStyle = y / Hh + ((x + y) % 2 ? 0.08 : -0.08) < 0.5 ? P.sky[0] : P.sky[1]; g.fillRect(x, y, 1, 1); }
    if (P.stars) { g.fillStyle = '#ffffff'; for (let i = 0; i < 12; i++) g.fillRect(Math.floor(R() * W), Math.floor(R() * 10), 1, 1); }
    g.fillStyle = P.sun.c; const sx = 28 + Math.floor(R() * 6), sy = 6; for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y <= 16 && !(P.sun.k === 'stripes' && y > 0 && y % 2) && !(P.sun.k === 'moon' && (x - 2) * (x - 2) + (y - 1) * (y - 1) < 12)) g.fillRect(sx + x, sy + y, 1, 1);
    for (let x = 0; x < W; x++) {
      const edge = Math.min(1, Math.min(x, W - 1 - x) / 6), h = Math.round((4 + nz(x * 0.2, 3) * 9 * (theme === 'volcano' || theme === 'snow' ? 1.5 : 1)) * edge + (P.plate ? 3 : 0));
      if (h <= 0) continue;
      g.fillStyle = P.side; g.fillRect(x, Hh - h, 1, h); g.fillStyle = P.top[x % 3]; g.fillRect(x, Hh - h, 1, 2);
      if (R() < 0.22 && edge >= 1) { g.fillStyle = R() < 0.5 ? P.glow : (P.leaf && P.leaf[0]) || (P.bld && P.bld[0]) || P.glow; const ph = 2 + Math.floor(R() * (P.bld ? 7 : 3)); g.fillRect(x, Hh - h - ph, P.bld ? 2 : 1, ph); }
    }
    if (P.water) { g.fillStyle = P.water; g.globalAlpha = 0.85; g.fillRect(0, Hh - 3, W, 3); g.globalAlpha = 1; }
    return c.toDataURL();
  };

  const DRUM_ROW = [49, 46, 42, 39, 38, 37, 45, 41, 36];
  /* lit material: every voxel is brighter on top than at its base, which reads as soft ambient shading */
  const LIT = (c, o) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.82, metalness: 0, vertexColors: true }, o || {}));
  const QUAD_VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const BLUR_FS = `
    precision mediump float; uniform sampler2D tD; uniform vec2 d; varying vec2 vUv;
    void main(){
      vec3 c=texture2D(tD,vUv).rgb*.227;
      c+=(texture2D(tD,vUv+d*1.385).rgb+texture2D(tD,vUv-d*1.385).rgb)*.316;
      c+=(texture2D(tD,vUv+d*3.231).rgb+texture2D(tD,vUv-d*3.231).rgb)*.0703;
      gl_FragColor=vec4(c,1.);
    }`;
  const ADD_FS = `
    precision mediump float; uniform sampler2D tD; uniform float str, flash; varying vec2 vUv;
    void main(){ gl_FragColor=vec4(texture2D(tD,vUv).rgb*str+flash*vec3(.3,.29,.36),1.); }`;

  CL.World = class {
    constructor(canvas) {
      this.canvas = canvas; this.opts = { glow: true, shadow: true, orbit: true, notes: true };
      const r = (this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
      this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(32, 1, 1, 600);
      this.az = 0.6; this.el = 0.42; this.dist = 72; this.tgtY = 4.5;
      this.root = new T.Group(); this.scene.add(this.root);
      /* sky light from above, one shadow-casting sun, a soft fill from the other side */
      this.hemi = new T.HemisphereLight(0xffffff, 0x444444, 0.7); this.sun = new T.DirectionalLight(0xffffff, 1); this.fill = new T.DirectionalLight(0xffffff, 0.25);
      this.sun.position.set(-38, 54, -58); this.fill.position.set(44, 18, 52);
      const sh = this.sun.shadow; sh.mapSize.set(2048, 2048); sh.camera.left = sh.camera.bottom = -32; sh.camera.right = sh.camera.top = 32; sh.camera.near = 10; sh.camera.far = 200; sh.bias = -0.0006; sh.normalBias = 0.06; this.sun.castShadow = true;
      this.scene.add(this.hemi, this.sun, this.fill);
      this.box = new T.BoxGeometry(1, 1, 1);
      { const pos = this.box.attributes.position, col = new Float32Array(pos.count * 3); for (let i = 0; i < pos.count; i++) { const up = pos.getY(i) > 0; col[i * 3] = up ? 1 : 0.66; col[i * 3 + 1] = up ? 1 : 0.66; col[i * 3 + 2] = up ? 1 : 0.74; } this.box.setAttribute('color', new T.BufferAttribute(col, 3)); }
      /* glow: emissive voxels are rendered alone, blurred, and added over the lit scene */
      const rt = (depth) => new T.WebGLRenderTarget(4, 4, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: depth });
      this.rtG = rt(true); this.rtA = rt(false); this.rtB = rt(false); this.black = new T.MeshBasicMaterial({ color: 0x000000 }); this.blackI = new T.MeshBasicMaterial({ color: 0x000000 });
      this.pScene = new T.Scene(); this.pCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this.blurMat = new T.ShaderMaterial({ uniforms: { tD: { value: null }, d: { value: new T.Vector2() } }, vertexShader: QUAD_VS, fragmentShader: BLUR_FS, depthTest: false, depthWrite: false });
      this.addMat = new T.ShaderMaterial({ uniforms: { tD: { value: this.rtB.texture }, str: { value: 1 }, flash: { value: 0 } }, vertexShader: QUAD_VS, fragmentShader: ADD_FS, blending: T.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false });
      this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.blurMat); this.quad.frustumCulled = false; this.pScene.add(this.quad);
      this.kick = 0; this.flash = 0; this.t = 0; this.key = ''; this.chars = []; this.tiles = []; this.parts = null; this.clouds = [];
      this.band = new T.Group(); this.scene.add(this.band);
      /* note cubes */
      this.NMAX = 180; this.nMat = new T.MeshBasicMaterial({ color: 0xffffff });
      this.nMesh = new T.InstancedMesh(this.box, this.nMat, this.NMAX); this.nMesh.frustumCulled = false; this.scene.add(this.nMesh);
      this.nState = []; for (let i = 0; i < this.NMAX; i++) this.nState.push({ life: 0 });
      this.nCol = new T.Color(); this.o3 = new T.Object3D(); this.nI = 0;
      for (let i = 0; i < this.NMAX; i++) { this.o3.scale.set(0, 0, 0); this.o3.updateMatrix(); this.nMesh.setMatrixAt(i, this.o3.matrix); this.nMesh.setColorAt(i, this.nCol.set('#fff')); }
      /* note highway: gems (head + sustain tail) slide down a ramp to each character and land on the beat */
      this.GMAX = 230; this.gMesh = new T.InstancedMesh(this.box, new T.MeshBasicMaterial({ color: 0xffffff }), this.GMAX * 2); this.gMesh.frustumCulled = false; this.scene.add(this.gMesh);
      for (let i = 0; i < this.GMAX * 2; i++) { this.nMesh.getMatrixAt(0, this.o3.matrix); this.gMesh.setMatrixAt(i, this.o3.matrix); this.gMesh.setColorAt(i, this.nCol.set('#fff')); }
      this.gems = []; this.gN = 0; this.now = 0; this.laneTex = laneTexture(); this.LANE = { L: 11, H: 4.6, r0: 19.8, NB: 4 };
      /* kick ring */
      this.ring = new T.Mesh(new T.RingGeometry(0.9, 1, 64), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false }));
      this.ring.rotation.x = -Math.PI / 2; this.scene.add(this.ring);
      this._drag();
      this.resize();
    }
    _drag() {
      const c = this.canvas; let d = null;
      c.addEventListener('pointerdown', (e) => { d = { x: e.clientX, y: e.clientY, az: this.az, el: this.el }; c.setPointerCapture(e.pointerId); this.held = true; });
      c.addEventListener('pointermove', (e) => { if (!d) return; this.az = d.az - (e.clientX - d.x) * 0.008; this.el = Math.max(0.08, Math.min(1.25, d.el + (e.clientY - d.y) * 0.006)); });
      const up = () => { d = null; this.held = false; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
      c.addEventListener('wheel', (e) => { e.preventDefault(); this.dist = Math.max(28, Math.min(110, this.dist * (e.deltaY > 0 ? 1.08 : 0.93))); }, { passive: false });
    }
    setOpts(o) { Object.assign(this.opts, o); this.sun.castShadow = !!this.opts.shadow; this.resize(); }
    resize() {
      const w = this.canvas.clientWidth || 640, h = this.canvas.clientHeight || 360;
      if (w === this.vw && h === this.vh) return;
      this.vw = w; this.vh = h; this.r.setSize(w, h, false);
      const pr = this.r.getPixelRatio(), gw = Math.max(8, Math.round((w * pr) / 2)), gh = Math.max(8, Math.round((h * pr) / 2));
      this.rtG.setSize(gw, gh); this.rtA.setSize(gw >> 1, gh >> 1); this.rtB.setSize(gw >> 1, gh >> 1);
      this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    }
    /* cfg: {theme, night, seed}; tracks: [{color, drums}] */
    setWorld(cfg, tracks) {
      const key = cfg.theme + '|' + (cfg.night ? 1 : 0) + '|' + cfg.seed;
      if (key !== this.key) { this.key = key; this._build(cfg); }
      const tk = tracks.map((t) => [t.color, t.drums ? 'd' : t.role, t.lo, t.hi].join(':')).join(',');
      if (tk !== this.tk) { this.tk = tk; this._band(tracks); }
    }
    _clear(g) { while (g.children.length) { const c = g.children.pop(); if (c.geometry && c.geometry !== this.box) c.geometry.dispose(); if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } if (c.children && c.children.length) this._clear(c); } }
    _build(cfg) {
      this._clear(this.root);
      const w = (this.w = buildWorld(cfg.theme, cfg.night, cfg.seed || 1)), P = w.P, root = this.root;
      if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose();
      this.scene.background = skyTexture(P.sky[0], P.sky[1]);
      const dark = (this.dark = new T.Color(P.sky[0]).getHSL({}).l < 0.25), W = new T.Color('#ffffff');
      this.hemi.color.set(P.sky[1]).lerp(new T.Color(dark ? '#aab4ff' : '#ffffff'), dark ? 0.55 : 0.45); this.hemi.groundColor.set(P.side).lerp(new T.Color(dark ? '#3a3a5a' : '#8a7a6a'), 0.5); this.hemi.intensity = dark ? 0.78 : 0.62;
      this.sun.color.set(P.sun.c).lerp(W, dark ? 0.35 : 0.6); this.sun.intensity = dark ? 0.95 : 1.05;
      this.fill.color.set(P.sky[0]).lerp(W, 0.3); this.fill.intensity = dark ? 0.4 : 0.22;
      this.scene.fog = new T.Fog(P.sky[1], 75, 240);
      const litM = instanced(w.lit, LIT(0xffffff), this.box); if (litM) root.add(litM);
      this.glowMat = new T.MeshBasicMaterial({ color: 0xffffff }); const gl = instanced(w.glow, this.glowMat, this.box); if (gl) root.add(gl);
      /* water */
      this.waterM = null;
      if (w.water.length) { this.waterM = new T.InstancedMesh(this.box, LIT(P.water, { transparent: true, opacity: 0.82, roughness: 0.18, metalness: 0.15 }), w.water.length); this.waterM.frustumCulled = false; this.waterM.receiveShadow = true; for (let i = 0; i < w.water.length; i++) this.waterM.setColorAt(i, this.nCol.set('#ffffff')); root.add(this.waterM); }
      /* eq bars */
      this.eqM = null;
      if (w.eq.length) { this.eqM = new T.InstancedMesh(this.box, new T.MeshBasicMaterial({ color: 0xa8a8a8 }), w.eq.length); this.eqM.frustumCulled = false; const c = new T.Color(), a = new T.Color(P.eq[0]), b = new T.Color(P.eq[1]); w.eq.forEach((e, i) => this.eqM.setColorAt(i, c.copy(a).lerp(b, i / 15))); root.add(this.eqM); }
      /* sun / moon / planet */
      this.sunS = new T.Sprite(new T.SpriteMaterial({ map: sunTexture(P.sun), fog: false, depthWrite: false })); this.sunS.position.set(-46, 26, -70); this.sunS.scale.set(34, 34, 1); root.add(this.sunS);
      /* stars */
      if (P.stars) { const R = CL.rng(cfg.seed + 5), pos = []; for (let i = 0; i < 260; i++) { const a = R() * 6.283, e = R() * 1.2 + 0.05, rr = 170; pos.push(Math.cos(a) * Math.cos(e) * rr, Math.sin(e) * rr, Math.sin(a) * Math.cos(e) * rr); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const pts = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })); pts.frustumCulled = false; root.add(pts); }
      /* clouds */
      this.clouds = [];
      if (P.clouds) { const R = CL.rng(cfg.seed + 9), cc = P.cloudC || '#ffffff'; for (let i = 0; i < P.clouds; i++) { const l = [], n = 3 + Math.floor(R() * 3); for (let k = 0; k < n; k++) l.push([k * 1.6 - n * 0.8, R() * 0.6, R() - 0.5, 2.4 + R() * 1.4, 1 + R() * 0.8, 1.8 + R(), cc]); const m = instanced(l, LIT(0xffffff), this.box); const c = { m, a: R() * 6.283, r: 17 + R() * 9, y: (P.clouds > 5 ? 2 : 11) + R() * 11, s: 0.02 + R() * 0.04 }; this.clouds.push(c); root.add(m); } }
      /* particles */
      const [pt, pc, pn] = P.part; this.pType = pt; this.pN = pn; this.pPos = new Float32Array(pn * 3); this.pVel = new Float32Array(pn * 3);
      const R = CL.rng(cfg.seed + 21); for (let i = 0; i < pn; i++) { this.pPos[i * 3] = R() * 36 - 18; this.pPos[i * 3 + 1] = R() * 24 - 2; this.pPos[i * 3 + 2] = R() * 36 - 18; this.pVel[i * 3] = R() - 0.5; this.pVel[i * 3 + 1] = R(); this.pVel[i * 3 + 2] = R() - 0.5; }
      const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(this.pPos, 3));
      const pm = new T.PointsMaterial({ color: pc, size: pt === 'rain' ? 0.18 : 0.34, sizeAttenuation: true });
      if (pt === 'confetti') { const cols = new Float32Array(pn * 3), c = new T.Color(); for (let i = 0; i < pn; i++) { c.set(P.candy[i % P.candy.length]); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; } pg.setAttribute('color', new T.BufferAttribute(cols, 3)); pm.vertexColors = true; pm.color.set('#ffffff'); }
      this.parts = new T.Points(pg, pm); this.parts.frustumCulled = false; root.add(this.parts);
      /* floating stage + mascot */
      const st = (this.stage = new T.Group()); st.position.set(0, w.stageY, 0); root.add(st);
      const slab = new T.Mesh(this.box, LIT(P.side)); slab.scale.set(5, 0.8, 5); slab.position.y = -0.4; slab.castShadow = slab.receiveShadow = true; st.add(slab);
      const under = new T.Mesh(this.box, LIT(P.side)); under.scale.set(3, 0.8, 3); under.position.y = -1.2; under.castShadow = true; st.add(under);
      this.rimMat = new T.MeshBasicMaterial({ color: P.glow });
      for (const [a, b, sx, sz] of [[0, 2.4, 5, 0.2], [0, -2.4, 5, 0.2], [2.4, 0, 0.2, 5], [-2.4, 0, 0.2, 5]]) { const m = new T.Mesh(this.box, this.rimMat); m.scale.set(sx, 0.2, sz); m.position.set(a, 0.05, b); st.add(m); }
      this.mascot = this._mascot(w.th.mascot, P); st.add(this.mascot);
      this.ring.material.color.set(P.glow); this.ringY = w.stageY - 1.6;
      this.tgtY = Math.max(4, w.stageY * 0.55);
    }
    _mascot(kind, P) {
      const g = new T.Group(), L = (c) => LIT(c), B = (c) => new T.MeshBasicMaterial({ color: c });
      const add = (mat, sx, sy, sz, x, y, z, par) => { const m = new T.Mesh(this.box, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = m.receiveShadow = !mat.isMeshBasicMaterial; (par || g).add(m); return m; };
      const K = { slime: ['#7be04a', '#b6ff8a'], knight: ['#c8ccd8', '#ff4d7e'], flame: ['#ff7a1f', '#ffe66a'], alien: ['#7affc8', '#59e0ff'], robot: ['#c8ccd8', '#59e0ff'], crab: ['#ff5a4d', '#ffb54d'], ghost: ['#f4f4ff', '#b6ff5a'], penguin: ['#22263a', '#ffb54d'], cactus: ['#4fb05a', '#ff7ad9'], puff: ['#ffffff', '#59e0ff'], cat: ['#ffb8dc', '#ff4d7e'] }[kind] || ['#ffffff', '#ff4d7e'];
      const body = new T.Group(); g.add(body); g.userData.body = body;
      add(kind === 'flame' ? B(K[0]) : L(K[0]), 1.8, 1.6, 1.6, 0, 1.1, 0, body);
      if (kind === 'penguin' || kind === 'crab' || kind === 'cat' || kind === 'slime') add(L(kind === 'penguin' ? '#f4f4ff' : K[1]), 1.1, 0.9, 0.2, 0, 0.9, 0.75, body);
      add(B('#14101e'), 0.3, 0.4, 0.15, -0.45, 1.4, 0.82, body); add(B('#14101e'), 0.3, 0.4, 0.15, 0.45, 1.4, 0.82, body);
      if (kind === 'robot') add(B(K[1]), 1.5, 0.35, 0.12, 0, 1.4, 0.86, body);
      if (kind === 'cat' || kind === 'alien') { add(L(K[0]), 0.5, 0.6, 0.4, -0.6, 2.2, 0, body); add(L(K[0]), 0.5, 0.6, 0.4, 0.6, 2.2, 0, body); }
      if (kind === 'robot' || kind === 'alien') { add(L('#8a8aa0'), 0.12, 0.8, 0.12, 0, 2.3, 0, body); add(B(K[1]), 0.35, 0.35, 0.35, 0, 2.8, 0, body); }
      if (kind === 'knight') { add(L(K[0]), 2, 0.5, 1.8, 0, 2, 0, body); add(B(K[1]), 0.3, 0.9, 0.9, 0, 2.6, -0.2, body); }
      if (kind === 'flame') { add(B(K[1]), 1.1, 0.9, 1, 0, 2.2, 0, body); add(B('#ffffff'), 0.5, 0.7, 0.5, 0, 2.9, 0, body); }
      if (kind === 'ghost' || kind === 'puff') add(B(K[1]), 1.4, 0.15, 1.4, 0, 2.5, 0, body);
      if (kind === 'cactus') { add(B(K[1]), 0.5, 0.4, 0.5, 0.3, 2.05, 0, body); add(L(K[0]), 0.5, 0.9, 0.5, 1.15, 1.3, 0, body); }
      if (kind === 'penguin') add(L(K[1]), 0.5, 0.25, 0.4, 0, 1.15, 0.95, body);
      if (kind === 'crab') { add(L(K[0]), 0.7, 0.7, 0.5, -1.3, 1.5, 0.2, body); add(L(K[0]), 0.7, 0.7, 0.5, 1.3, 1.5, 0.2, body); }
      g.userData.feet = [add(L(K[1]), 0.6, 0.35, 0.8, -0.5, 0.17, 0.1), add(L(K[1]), 0.6, 0.35, 0.8, 0.5, 0.17, 0.1)];
      if (kind === 'ghost' || kind === 'flame' || kind === 'puff') g.userData.feet.forEach((f) => (f.visible = false));
      g.userData.float = kind === 'ghost' || kind === 'flame' || kind === 'puff';
      return g;
    }
    /* one voxel character per line of the song, in the track's colour, dressed for its role */
    _char(role, col) {
      const g = new T.Group(), body = new T.Group(), L = (c) => LIT(c), B = (c) => new T.MeshBasicMaterial({ color: c });
      const add = (mat, sx, sy, sz, x, y, z, par) => { const m = new T.Mesh(this.box, mat); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = m.receiveShadow = !mat.isMeshBasicMaterial; (par || body).add(m); return m; };
      const light = col.clone().offsetHSL(0, -0.1, 0.22), dark = col.clone().offsetHSL(0, 0, -0.22), main = L(col), big = role === 'bass' ? 1.25 : role === 'arp' ? 0.78 : 1;
      g.add(body); g.userData = { body, feet: [], sticks: [], float: role === 'pad' };
      add(main, 1.5 * big, 1.35, 1.3, 0, 0.95, 0); add(L(light), 0.9 * big, 0.7, 0.16, 0, 0.75, 0.62);
      add(B('#14101e'), 0.26, 0.34, 0.12, -0.36 * big, 1.25, 0.68); add(B('#14101e'), 0.26, 0.34, 0.12, 0.36 * big, 1.25, 0.68);
      if (role === 'lead') { add(L(dark), 1.3, 1.1, 0.14, 0, 0.85, -0.74); add(L('#8a8aa0'), 0.1, 0.5, 0.1, 0, 1.85, 0); add(B('#ffffff'), 0.42, 0.42, 0.42, 0, 2.3, 0); }
      else if (role === 'harm') { add(main, 0.42, 0.55, 0.3, -0.5, 1.85, 0); add(main, 0.42, 0.55, 0.3, 0.5, 1.85, 0); add(L(light), 0.2, 0.3, 0.1, -0.5, 1.85, 0.16); add(L(light), 0.2, 0.3, 0.1, 0.5, 1.85, 0.16); }
      else if (role === 'arp') { add(L('#8a8aa0'), 0.1, 0.35, 0.1, 0, 1.8, 0); add(B(light), 1.3, 0.1, 0.22, 0, 2, 0); add(B(light), 0.22, 0.1, 1.3, 0, 2, 0); }
      else if (role === 'bass') { add(B('#14101e'), 1.6, 0.3, 0.14, 0, 1.27, 0.72); add(L(dark), 1.95, 0.3, 1.4, 0, 1.75, 0); }
      else if (role === 'drums') { add(B('#ffffff'), 1.56, 0.2, 1.36, 0, 1.52, 0); g.userData.sticks = [add(L('#f2e2b0'), 0.14, 0.14, 1.1, -0.98, 1.05, 0.5), add(L('#f2e2b0'), 0.14, 0.14, 1.1, 0.98, 1.05, 0.5)]; }
      else if (role === 'pad') { add(B(light), 1.5, 0.12, 0.2, 0, 2.15, 0.65); add(B(light), 1.5, 0.12, 0.2, 0, 2.15, -0.65); add(B(light), 0.2, 0.12, 1.5, 0.65, 2.15, 0); add(B(light), 0.2, 0.12, 1.5, -0.65, 2.15, 0); }
      else { add(L('#8a8aa0'), 0.1, 0.5, 0.1, 0, 1.85, 0); add(B(light), 0.32, 0.32, 0.32, 0, 2.2, 0); }
      if (role !== 'pad') g.userData.feet = [add(L(dark), 0.5, 0.3, 0.7, -0.4 * big, 0.15, 0.08, g), add(L(dark), 0.5, 0.3, 0.7, 0.4 * big, 0.15, 0.08, g)];
      return g;
    }
    /* the band: every line gets a character and its own arc of stepping stones around the island.
       A melodic line hops to the stone of the pitch it plays (low on one side, high on the other); the drummer has a stone per drum. */
    _band(tracks) {
      this._clear(this.band); this.clearGems(); this.chars = []; const n = Math.max(1, tracks.length), R0 = 18.5, tiles = [];
      tracks.forEach((tr, i) => {
        const span = ((2 * Math.PI) / n) * 0.8, a0 = -Math.PI / 2 + (i / n) * 2 * Math.PI + ((2 * Math.PI) / n) * 0.1, K = Math.max(5, Math.min(10, Math.round((span * R0) / 2.35)));
        const col = new T.Color(tr.color), role = tr.drums ? 'drums' : tr.role || 'lead', g = this._char(role, col); g.scale.setScalar(1.7); this.band.add(g);
        const c = { g, col, a0, span, K, r: R0, first: tiles.length, pos: (K - 1) / 2, from: (K - 1) / 2, to: (K - 1) / 2, t: 1, dur: 0.1, h: 0, y: 0, hold: 0, land: 0, hit: 0, drums: !!tr.drums, lo: tr.lo, hi: tr.hi, ph: i * 0.37, lean: 0 };
        for (let k = 0; k < K; k++) tiles.push({ a: a0 + (span * k) / (K - 1), c, f: 0 });
        /* this character's highway: one lane per stone, fanning outward and up */
        { const LN = this.LANE, pos = [], uv = [], idx = []; LN.r0 = R0 + 1.3;
          for (let k = 0; k <= K; k++) { const a = a0 + (span * (k - 0.5)) / (K - 1), ca = Math.cos(a), sa = Math.sin(a); pos.push(ca * LN.r0, 0.1, sa * LN.r0, ca * (LN.r0 + LN.L), 0.1 + LN.H, sa * (LN.r0 + LN.L)); uv.push(k, 0, k, LN.NB); if (k < K) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
          const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
          c.ramp = new T.Mesh(geo, new T.MeshBasicMaterial({ map: this.laneTex, color: col.clone().multiplyScalar(0.85), transparent: true, opacity: 0.5, side: T.DoubleSide, depthWrite: false })); c.ramp.frustumCulled = false; this.band.add(c.ramp); }
        this.chars.push(c);
      });
      this.tiles = tiles; if (!tiles.length) return;
      const base = new T.InstancedMesh(this.box, LIT('#2a2c40'), tiles.length), top = new T.InstancedMesh(this.box, new T.MeshBasicMaterial({ color: 0xffffff }), tiles.length), o = this.o3;
      tiles.forEach((tl, k) => {
        o.rotation.set(0, -tl.a, 0); o.position.set(Math.cos(tl.a) * R0, -0.45, Math.sin(tl.a) * R0); o.scale.set(2.05, 0.8, 2.05); o.updateMatrix(); base.setMatrixAt(k, o.matrix); base.setColorAt(k, this.nCol.set('#ffffff'));
        o.position.y = 0; o.scale.set(1.75, 0.16, 1.75); o.updateMatrix(); top.setMatrixAt(k, o.matrix); top.setColorAt(k, this.nCol.copy(tl.c.col).multiplyScalar(0.3));
      });
      o.rotation.set(0, 0, 0); base.frustumCulled = top.frustumCulled = false; base.castShadow = base.receiveShadow = true; this.tileTop = top; this.band.add(base, top);
    }
    _tile(c, p, drums) { if (drums) { const i = DRUM_ROW.indexOf(p); return Math.round(((i < 0 ? 4 : i) / (DRUM_ROW.length - 1)) * (c.K - 1)); } return Math.round(Math.max(0, Math.min(1, (p - c.lo) / Math.max(1, c.hi - c.lo))) * (c.K - 1)); }
    /* a note is coming: it will sound at audio time `hit` and last `len` seconds */
    gem(ti, p, drums, hit, len, v) { const c = this.chars[ti]; if (!c || !this.opts.notes || this.gems.length >= this.GMAX) return; this.gems.push({ c, tile: this._tile(c, p, drums), hit, len: drums ? 0 : len, v: v == null ? 0.8 : v, big: drums && p === 36 }); }
    clearGems() { this.gems.length = 0; for (const c of this.chars || []) c.antHit = null; }
    /* a note was played: ev {ti, p, v, l, d}; sd = seconds per 16th step */
    note(ev, sd) {
      const c = this.chars[ev.ti]; if (!c) return; sd = sd || 0.12;
      const tile = this._tile(c, ev.p, ev.d); if (ev.d) c.hit = 1;
      /* with the highway on, the character has already jumped so as to land right now */
      if (!(c.antHit != null && Math.abs(this.now - c.antHit) < 0.09)) { c.from = c.pos; c.to = tile; c.t = 0; c.dur = Math.max(0.06, Math.min(0.13, sd * 0.7)); c.h = 0.9 + Math.min(4, Math.abs(tile - c.pos)) * 0.45 + ev.v * 1; }
      c.hold = ev.d ? 0 : (ev.l || 1) * sd; this.tiles[c.first + tile].f = 1;
      const b = { a: c.a0 + (c.span * tile) / (c.K - 1), r: c.r, color: c.col };
      if (ev.d) {
        if (ev.p === 36) { this.kick = 1; this.ringT = 0; }
        else if (ev.p === 38 || ev.p === 39) this.flash = Math.max(this.flash, 0.5 * ev.v);
        else if (ev.p === 49) { this.flash = 1; for (let i = 0; i < 14; i++) this._spawn(b, 60, 0.6, true, i / 14); }
      }
      if (this.opts.notes) { this._spawn(b, ev.d ? 56 : ev.p, ev.v * 0.8, true, Math.random()); if (ev.v > 0.75) this._spawn(b, ev.d ? 70 : ev.p, ev.v * 0.6, true, Math.random()); }
    }
    _spawn(b, p, v, spark, ph, len) {
      const s = this.nState[this.nI]; this.nI = (this.nI + 1) % this.NMAX;
      s.life = s.max = spark ? 0.55 : Math.min(3.2, 1.1 + (len || 1) * 0.16); s.a = b.a; s.r = b.r; s.spark = spark; s.ph = ph;
      s.y = 3 + Math.max(0, Math.min(1, (p - 36) / 52)) * 13; s.size = (spark ? 0.45 : 0.75) * (0.5 + v * 0.7); s.dir = b.a % 2 > 1 ? 1 : -1; s.c = b.color;
    }
    frame(dt, au) {
      const t = (this.t += dt), o = this.opts, lvl = au.level || 0;
      if (o.orbit && !this.held) this.az += dt * 0.07;
      /* notes from the engine */
      this.kick *= Math.pow(0.002, dt); this.flash *= Math.pow(0.0008, dt);
      /* camera */
      const d = this.dist * (1 - this.kick * 0.012), ce = Math.cos(this.el);
      this.cam.position.set(Math.sin(this.az) * ce * d, this.tgtY + Math.sin(this.el) * d, Math.cos(this.az) * ce * d); this.cam.lookAt(0, this.tgtY, 0);
      this.root.position.y = Math.sin(t * 0.8) * 0.25 - this.kick * 0.35;
      if (this.sunS) { const s = 34 * (1 + this.kick * 0.1 + lvl * 0.12); this.sunS.scale.set(s, s, 1); }
      if (this.glowMat) this.glowMat.color.setScalar(0.72 + Math.min(0.5, lvl * 0.9) + this.kick * 0.18);
      if (this.rimMat) this.rimMat.color.copy(this.ring.material.color).multiplyScalar(0.6 + this.kick * 0.6 + lvl * 0.4);
      /* water */
      if (this.waterM) { const w = this.w.water, ob = this.o3; for (let i = 0; i < w.length; i++) { const y = w[i][1] + Math.sin(t * 1.6 + w[i][0] * 0.6 + w[i][2] * 0.45) * 0.14 + this.kick * 0.2 * Math.sin(w[i][0] + w[i][2]); ob.position.set(w[i][0], y, w[i][2]); ob.scale.set(1, 0.8, 1); ob.rotation.set(0, 0, 0); ob.updateMatrix(); this.waterM.setMatrixAt(i, ob.matrix); } this.waterM.instanceMatrix.needsUpdate = true; }
      /* eq bars */
      if (this.eqM) { const e = this.w.eq, ob = this.o3, bands = au.bands; for (let i = 0; i < e.length; i++) { const v = bands ? bands[2 + i * 5] / 255 : 0, hh = 0.4 + v * 9 + Math.sin(t * 2 + i) * 0.15; ob.position.set(e[i][0], 2 + hh / 2, e[i][2]); ob.scale.set(0.8, hh, 0.8); ob.rotation.set(0, 0, 0); ob.updateMatrix(); this.eqM.setMatrixAt(i, ob.matrix); } this.eqM.instanceMatrix.needsUpdate = true; }
      /* clouds */
      for (const c of this.clouds) { c.a += dt * c.s; c.m.position.set(Math.cos(c.a) * c.r, c.y + Math.sin(t * 0.5 + c.r) * 0.4, Math.sin(c.a) * c.r); c.m.rotation.y = -c.a; }
      /* particles */
      if (this.parts) {
        const p = this.pPos, v = this.pVel, ty = this.pType;
        for (let i = 0; i < this.pN; i++) {
          const j = i * 3;
          if (ty === 'snow') { p[j + 1] -= dt * (1.6 + v[j + 1]); p[j] += Math.sin(t + i) * dt * 0.6; }
          else if (ty === 'rain') { p[j + 1] -= dt * (16 + v[j + 1] * 6); }
          else if (ty === 'confetti') { p[j + 1] -= dt * (1.2 + v[j + 1] * 1.5); p[j] += Math.sin(t * 2 + i) * dt; }
          else if (ty === 'ember') { p[j + 1] += dt * (1.5 + v[j + 1] * 2.5 + lvl * 4); p[j] += Math.sin(t * 1.5 + i) * dt * 0.8; }
          else if (ty === 'bubble') { p[j + 1] += dt * (0.7 + v[j + 1]); p[j] += Math.sin(t + i * 2) * dt * 0.4; }
          else if (ty === 'leaf') { p[j + 1] -= dt * (0.6 + v[j + 1] * 0.6); p[j] += dt * (0.8 + Math.sin(t + i)); }
          else if (ty === 'firefly') { p[j] += Math.sin(t * 0.7 + i * 1.3) * dt * 1.2; p[j + 1] += Math.cos(t * 0.9 + i) * dt * 0.8; p[j + 2] += Math.sin(t * 0.5 + i * 2.1) * dt * 1.2; }
          else { p[j] += v[j] * dt * 0.5; p[j + 1] += Math.sin(t * 0.4 + i) * dt * 0.2; }
          if (p[j + 1] < -4) p[j + 1] = 22; if (p[j + 1] > 23) p[j + 1] = -3; if (p[j] > 19) p[j] = -19; if (p[j] < -19) p[j] = 19;
        }
        this.parts.geometry.attributes.position.needsUpdate = true;
      }
      /* stage + mascot */
      if (this.mascot) {
        const bt = au.beat, play = bt != null, ph = play ? bt % 1 : (t * 0.5) % 1, hop = play ? Math.pow(Math.sin(ph * Math.PI), 0.6) : Math.sin(t * 2) * 0.12 + 0.12;
        const m = this.mascot, u = m.userData, sq = play ? 1 + 0.22 * Math.cos(ph * Math.PI * 2) * (ph < 0.2 || ph > 0.8 ? -1 : 0.4) : 1;
        m.position.y = (u.float ? 0.8 : 0) + hop * (play ? 1.5 : 1); u.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
        m.rotation.y = this.az + (play ? Math.sin(Math.floor(bt) * 1.7) * 0.5 + Math.sin(bt * Math.PI) * 0.25 : Math.sin(t * 0.6) * 0.3);
        m.rotation.z = play ? Math.sin(bt * Math.PI) * 0.12 : 0;
        u.feet[0].position.y = 0.17 + (play && Math.floor(bt) % 2 ? hop * 0.5 : 0); u.feet[1].position.y = 0.17 + (play && Math.floor(bt) % 2 === 0 ? hop * 0.5 : 0);
        this.stage.position.y = this.w.stageY + Math.sin(t * 1.1) * 0.3 - this.kick * 0.4; this.stage.rotation.y = Math.sin(t * 0.2) * 0.2;
      }
      /* kick ring */
      if (this.ringT != null) { this.ringT += dt; const k = this.ringT / 0.7; if (k >= 1) { this.ringT = null; this.ring.material.opacity = 0; } else { const s = 4 + k * 24; this.ring.scale.set(s, s, 1); this.ring.position.y = this.ringY + this.root.position.y; this.ring.material.opacity = (1 - k) * 0.9; } }
      /* highway: place every pending gem by its time-to-hit; a held note keeps feeding its tail into the stone */
      {
        const G = this.gems, now = (this.now = au.now || 0), la = au.la || 1.5, LN = this.LANE, ob = this.o3, by = this.band.position.y, slope = Math.atan2(LN.H, LN.L), W = this.nCol; let w = 0, gi = 0;
        for (const c of this.chars) { c._nx = null; if (c.ramp) c.ramp.visible = !!o.notes; }
        const put = (c, tile, dd, sx, sy, sz, k) => { const a = c.a0 + (c.span * tile) / (c.K - 1), r = LN.r0 + dd; ob.position.set(Math.cos(a) * r, 0.34 + (dd / LN.L) * LN.H + by, Math.sin(a) * r); ob.rotation.set(0, -a, slope); ob.scale.set(sx, sy, sz); ob.updateMatrix(); this.gMesh.setMatrixAt(gi, ob.matrix); this.gMesh.setColorAt(gi, W.copy(c.col).multiplyScalar(k)); gi++; };
        for (let i = 0; i < G.length; i++) {
          const g = G[i]; if (now > g.hit + Math.max(g.len, 0.02)) continue; G[w++] = g;
          const f = (g.hit - now) / la, c = g.c; if (f > 1.02) continue;
          if (f > 0 && (!c._nx || g.hit < c._nx.hit)) c._nx = g;
          const d = Math.max(0, f) * LN.L, k = 0.75 + g.v * 0.5 + (f < 0.07 ? 0.5 : 0);
          if (f >= 0) put(c, g.tile, d, g.big ? 0.8 : 0.6, 0.32, g.big ? 1.7 : 1.3, k + 0.35);
          if (g.len > la * 0.045) { const d1 = Math.min(LN.L, Math.max(0, (g.hit + g.len - now) / la) * LN.L); if (d1 - d > 0.2) put(c, g.tile, (d + d1) / 2, d1 - d, 0.1, 0.36, k * 0.75); }
        }
        G.length = w; const used = gi;
        if (used || this.gN) { ob.rotation.set(0, 0, 0); ob.scale.set(0, 0, 0); ob.updateMatrix(); for (; gi < this.gN; gi++) this.gMesh.setMatrixAt(gi, ob.matrix); this.gN = used; this.gMesh.instanceMatrix.needsUpdate = true; this.gMesh.instanceColor.needsUpdate = true; }
        this.laneTex.offset.y = au.beat != null ? au.beat % 1 : 0;
      }
      /* the band: jump so as to land on the note's stone exactly when it sounds, squash, stretch while it is held, bounce on the beat in between */
      {
        const bt = au.beat, play = bt != null, beatB = play ? Math.pow(Math.abs(Math.sin(bt * Math.PI)), 0.7) * 0.5 : 0;
        this.band.position.y = Math.sin(t * 0.9) * 0.25;
        for (const c of this.chars) {
          const nx = c._nx; if (nx && nx.hit !== c.antHit && nx.hit - this.now <= Math.max(0.06, Math.min(0.13, (au.sd || 0.12) * 0.7))) { c.from = c.pos; c.to = nx.tile; c.t = 0; c.dur = Math.max(0.04, nx.hit - this.now); c.h = 0.9 + Math.min(4, Math.abs(nx.tile - c.pos)) * 0.45 + nx.v; c.antHit = nx.hit; }
          const u = c.g.userData, moving = c.t < 1;
          if (moving) { c.t = Math.min(1, c.t + dt / c.dur); const e = c.t * c.t * (3 - 2 * c.t); c.pos = c.from + (c.to - c.from) * e; c.y = Math.sin(c.t * Math.PI) * c.h; c.lean = Math.sign(c.to - c.from) * Math.sin(c.t * Math.PI) * 0.3; if (c.t >= 1) { c.land = 1; c.y = 0; c.lean = 0; } }
          c.land *= Math.pow(0.0006, dt); c.hit *= Math.pow(0.002, dt); c.hold = Math.max(0, c.hold - dt);
          const a = c.a0 + (c.span * c.pos) / (c.K - 1), idle = moving ? 0 : play ? beatB : Math.sin(t * 2 + c.ph) * 0.05 + 0.05;
          c.g.position.set(Math.cos(a) * c.r, 0.08 + (u.float ? 0.5 : 0) + c.y + idle, Math.sin(a) * c.r);
          const sy = (1 - c.land * 0.3) * (c.hold > 0 && !moving ? 1.12 + Math.sin(t * 34) * 0.03 : 1) * (moving ? 1 + 0.16 * Math.sin(c.t * Math.PI) : 1), sx = 1 / Math.sqrt(sy);
          u.body.scale.set(sx, sy, sx); c.g.rotation.set(0, this.az + c.lean * 0.6, -c.lean * 0.5);
          if (u.feet.length) { u.feet[0].position.y = 0.15 + (moving ? 0.25 : 0); u.feet[1].position.y = 0.15 + (play && Math.floor(bt * 2) % 2 ? idle * 0.6 : 0); }
          for (let k = 0; k < u.sticks.length; k++) u.sticks[k].rotation.x = 0.5 - c.hit * 1.3 * (k ? 1 : 0.6);
        }
        if (this.tileTop) { for (let k = 0; k < this.tiles.length; k++) { const tl = this.tiles[k]; tl.f *= Math.pow(0.012, dt); this.tileTop.setColorAt(k, this.nCol.copy(tl.c.col).multiplyScalar(0.3 + tl.f * 1.3)); } this.tileTop.instanceColor.needsUpdate = true; }
      }
      /* note cubes */
      const ob = this.o3; let any = false;
      for (let i = 0; i < this.NMAX; i++) {
        const s = this.nState[i]; if (s.life <= 0) { if (s.live) { s.live = false; ob.scale.set(0, 0, 0); ob.updateMatrix(); this.nMesh.setMatrixAt(i, ob.matrix); any = true; } continue; }
        s.life -= dt; s.live = true; any = true; const k = 1 - s.life / s.max; let x, y, z, sc;
        if (s.spark) { const a = s.a + (s.ph - 0.5) * 2.4, rr = s.r + k * 6 * (s.ph - 0.3); x = Math.cos(a) * rr; z = Math.sin(a) * rr; y = 2.5 + (s.y - 3) * 0.5 * Math.sin(k * Math.PI * 0.9) + k * 3; sc = s.size * (1 - k); }
        else { const up = Math.min(1, k * 5), e = 1 - (1 - up) * (1 - up), a = s.a + s.dir * Math.max(0, k - 0.12) * 2.6, rr = s.r - Math.max(0, k - 0.12) * 5.5; x = Math.cos(a) * rr; z = Math.sin(a) * rr; y = 2.4 + (s.y - 2.4) * e + Math.sin(k * 9) * 0.25; sc = s.size * (k < 0.08 ? k / 0.08 : k > 0.7 ? (1 - k) / 0.3 : 1) * (1 + this.kick * 0.2); }
        ob.position.set(x, y, z); ob.scale.set(sc, sc, sc); ob.rotation.set(k * 3, k * 5, 0); ob.updateMatrix(); this.nMesh.setMatrixAt(i, ob.matrix); this.nMesh.setColorAt(i, s.c);
      }
      if (any) { this.nMesh.instanceMatrix.needsUpdate = true; if (this.nMesh.instanceColor) this.nMesh.instanceColor.needsUpdate = true; }
      /* render: glow voxels alone → blur → lit scene with shadows → add the glow on top */
      const r = this.r;
      if (o.glow) {
        const sw = []; this.scene.traverse((m) => { if (m.isMesh && m.material && !m.material.isMeshBasicMaterial) { sw.push(m, m.material); m.material = m.isInstancedMesh ? this.blackI : this.black; } });
        const bg = this.scene.background, fog = this.scene.fog; this.scene.background = null; this.scene.fog = null; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 1);
        r.setRenderTarget(this.rtG); r.render(this.scene, this.cam);
        this.scene.background = bg; this.scene.fog = fog; for (let i = 0; i < sw.length; i += 2) sw[i].material = sw[i + 1]; r.shadowMap.autoUpdate = true;
        const bu = this.blurMat.uniforms; this.quad.material = this.blurMat;
        const pass = (src, dst, dx, dy) => { bu.tD.value = src.texture; bu.d.value.set(dx / src.width, dy / src.height); r.setRenderTarget(dst); r.render(this.pScene, this.pCam); };
        pass(this.rtG, this.rtA, 1, 0); pass(this.rtA, this.rtB, 0, 1); pass(this.rtB, this.rtA, 2.2, 0); pass(this.rtA, this.rtB, 0, 2.2);
      }
      r.setRenderTarget(null); r.render(this.scene, this.cam);
      if (o.glow || this.flash > 0.01) { const u = this.addMat.uniforms; u.str.value = o.glow ? (this.dark ? 1.2 : 0.65) + this.kick * 0.2 : 0; u.flash.value = this.flash; this.quad.material = this.addMat; r.autoClear = false; r.render(this.pScene, this.pCam); r.autoClear = true; }
    }
  };
})();
