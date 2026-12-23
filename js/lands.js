// The wider world: the coastline of the home country, the other countries far out at sea, and the round Earth they lie on.
//  - outlines: every land is a hand-drawn outline whose edge is roughened by noise, so no two coasts look alike
//  - heights: the far countries use a 1 km grid with eroded valleys; a repeating 64 km picture adds hills down to 125 m
//  - bend: everything far away sinks below the horizon as it does on the real Earth, so the map has no edge to see
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smoothstep = G.smoothstep, fbm = G.fbm, TR = G.Terrain, SEA = G.SEA;
  const L = G.Lands = {}, km = (P) => P.map((p) => [p[0] * 1000, p[1] * 1000]);

  // metres to the outline: above 0 inside, below 0 outside
  function sdf(P, x, z) {
    let d = 1e18, s = 1;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const a = P[i], b = P[j], ex = b[0] - a[0], ez = b[1] - a[1], wx = x - a[0], wz = z - a[1], t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez), 0, 1), dx = wx - ex * t, dz = wz - ez * t, q = dx * dx + dz * dz;
      if (q < d) d = q;
      const c1 = z >= a[1], c2 = z < b[1], c3 = ex * wz > ez * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return -s * Math.sqrt(d);
  }

  // ---------- home: two arms of land reach round the eastern bay, the west and south are broken by gulfs and capes
  const HOME = km([[7.7, -55], [14, -62], [27, -66], [41, -75], [47, -83], [36, -87], [21, -81], [5, -84], [-8, -91], [-21, -86], [-29, -75], [-38, -79], [-47, -90], [-62, -88], [-69, -77], [-67, -66], [-77, -58], [-88, -61], [-92, -49], [-84, -37], [-74, -32], [-75, -20],
    [-84, -11], [-90, 1], [-83, 9], [-70, 14], [-66, 22], [-77, 29], [-89, 36], [-91, 49], [-79, 57], [-69, 61], [-66, 72], [-73, 83], [-60, 90], [-46, 83], [-38, 69], [-27, 67], [-19, 79], [-4, 88], [9, 82], [19, 90], [34, 87], [31, 77], [17, 71], [7.7, 63]]);
  const CAPES = [[-38000, 11500, 5200], [27500, 9000, 5600]]; // headlands on the east coast: z, how far out, half width
  // how far inland a place is, in metres (below 0: at sea). The straight stretch by the capital keeps its old shoreline.
  L.home = function (x, z) {
    const old = 7700 - x - (fbm(z / 5000, 3.3, 2) - 0.5) * 3000 + CAPES.reduce((s, c) => s + c[1] * Math.exp(-(z - c[0]) * (z - c[0]) / (c[2] * c[2])), 0) * (0.75 + 0.5 * fbm(x / 3000, z / 3000 + 9, 3)); if (x > -9000 && z > -48000 && z < 56000) return old;
    const e = sdf(HOME, x, z) + (fbm(x / 13000 + 3, z / 13000 + 8, 4) - 0.5) * 13000 + (fbm(x / 2600, z / 2600 + 5, 3) - 0.5) * 3400;
    const w = smoothstep(-15000, -9000, x) * smoothstep(-56000, -48000, z) * (1 - smoothstep(56000, 63000, z)); return e + (old - e) * w;
  };

  // ---------- the other countries. at: centre (km), turn: radians, P: outline (km), top: highest ranges (m), des/wood/cold: climate 0-1
  const BIG = L.BIG = [
    { at: [255, -70], turn: 0.1, top: 2300, des: 0, wood: 0.75, cold: 0, P: [[-70, -128], [-28, -150], [6, -118], [40, -122], [62, -84], [34, -52], [52, -18], [88, 2], [80, 46], [38, 58], [22, 96], [48, 132], [20, 158], [-22, 138], [-30, 88], [-64, 66], [-96, 24], [-70, -4], [-38, -22], [-52, -62], [-88, -90]] },   // a crooked green country, pinched at the waist
    { at: [250, 235], turn: 0, top: 1500, des: 1, wood: 0, cold: 0, P: [[-112, -30], [-78, -66], [-30, -58], [8, -84], [58, -72], [96, -36], [128, -42], [140, 4], [104, 34], [112, 74], [70, 92], [34, 70], [26, 28], [-2, 12], [-20, 44], [-8, 88], [-46, 104], [-88, 72], [-84, 28], [-122, 12]] },           // a dry land wrapped round a deep southern gulf
    { at: [-20, 270], turn: 0.25, top: 1100, des: 0.15, wood: 1, cold: 0, P: [[-40, -104], [-12, -112], [2, -70], [-6, -28], [22, 6], [58, 22], [92, 16], [104, 44], [62, 66], [14, 54], [-18, 76], [-52, 68], [-44, 28], [-30, -8], [-42, -52]] },                                                // a boot of rain forest
    { at: [-290, 190], turn: -0.35, top: 2700, des: 0.75, wood: 0.1, cold: 0, P: [[-150, -26], [-104, -62], [-52, -48], [-10, -72], [44, -54], [90, -66], [134, -34], [150, 10], [112, 26], [84, 62], [40, 48], [10, 74], [-36, 60], [-70, 84], [-112, 50], [-98, 14]] },                                 // broad highlands
    { at: [-265, -75], turn: 0.5, top: 3100, des: 0, wood: 0.65, cold: 0.25, P: [[-14, -168], [16, -150], [22, -104], [48, -66], [34, -24], [58, 14], [44, 62], [66, 104], [40, 150], [8, 166], [-8, 122], [-34, 86], [-16, 40], [-42, 4], [-22, -44], [-44, -92], [-36, -140]] },                      // long and narrow, a wall of mountains
    { at: [-70, -300], turn: 0, top: 2600, des: 0, wood: 0.15, cold: 0.8, P: [[-190, -34], [-140, -82], [-92, -70], [-60, -104], [0, -92], [40, -116], [102, -88], [150, -96], [186, -44], [160, -8], [170, 34], [122, 26], [104, 66], [76, 30], [52, 74], [30, 24], [-4, 58], [-22, 12], [-60, 62], [-76, 14], [-118, 46], [-136, 4]] }, // the frozen north, cut by fjords
    { at: [470, 40], turn: 0.2, top: 2100, des: 0.4, wood: 0.4, cold: 0, P: [[-60, -140], [0, -168], [64, -130], [104, -70], [118, 10], [88, 84], [30, 130], [-30, 142], [4, 96], [44, 40], [48, -22], [16, -74], [-36, -92]] },                                                                         // a crescent
    { at: [310, -330], turn: 0.4, top: 2400, des: 0, wood: 0.4, cold: 0.6, P: [[-120, -14], [-84, -60], [-30, -40], [2, -78], [50, -66], [54, -24], [100, -30], [128, 14], [86, 40], [40, 28], [16, 66], [-30, 52], [-50, 18], [-92, 36]] },
    { at: [60, 480], turn: 0, top: 1800, des: 0.55, wood: 0.25, cold: 0, P: [[-170, -20], [-120, -70], [-50, -44], [20, -76], [90, -50], [150, -70], [190, -10], [140, 40], [80, 24], [40, 70], [-30, 80], [-60, 34], [-120, 50]] },
    { at: [-510, -190], turn: 0.9, top: 1900, des: 0, wood: 0.6, cold: 0.45, P: [[-130, 0], [-90, -56], [-20, -72], [30, -40], [90, -62], [140, -16], [100, 38], [30, 30], [10, 82], [-50, 90], [-70, 40]] },
    { at: [150, 118], turn: 0.3, top: 1300, des: 0.2, wood: 0.8, cold: 0, P: [[-22, -16], [-4, -26], [16, -16], [26, 2], [12, 10], [16, 26], [-4, 22], [-10, 6], [-28, 2]] },                                                                                                                  // two smaller stepping stones on the way
    { at: [-155, 40], turn: 0, top: 1700, des: 0, wood: 0.8, cold: 0, P: [[-14, -34], [6, -40], [14, -18], [6, 0], [22, 18], [12, 40], [-10, 34], [-8, 10], [-24, -6]] },
    { at: [100, -165], turn: 0.8, top: 1400, des: 0, wood: 0.7, cold: 0.3, P: [[-36, -8], [-16, -22], [8, -12], [30, -20], [44, 0], [24, 12], [4, 8], [-8, 24], [-26, 16]] }
  ];
  BIG.forEach((b) => { const c = Math.cos(b.turn), s = Math.sin(b.turn); b.P = b.P.map((p) => [(b.at[0] + p[0] * c - p[1] * s) * 1000, (b.at[1] + p[0] * s + p[1] * c) * 1000]); const X = b.P.map((p) => p[0]), Z = b.P.map((p) => p[1]), m = 24000; b.box = [Math.min(...X) - m, Math.max(...X) + m, Math.min(...Z) - m, Math.max(...Z) + m]; });

  // ---------- far heights
  const FN = 1536, FC = 1000, FS = FN * FC, FH = FS / 2, FA = FN + 1, TN = 512, TC = 125, HOMEH = 96000; // far grid, and the repeating hills
  Object.assign(L, { FN, FC, FS, FH });
  const half = (v) => T.DataUtils.toHalfFloat(clamp(v, -60000, 60000)), back = (v) => T.DataUtils.fromHalfFloat(v);
  const amp = (e) => (e < -24 ? 0 : clamp(16 + e * 0.7, 0, 620)); // how tall the small hills are on ground of this height
  const smooth = (e, t) => Math.max(e + amp(e) * t, Math.min(1.5, (e - 4) * 3)); // away from the shore, hollows never dip to the beach
  L.build = function () {
    const N2 = FA * FA, h = new Float32Array(N2).fill(-80), who = new Uint8Array(N2);
    BIG.forEach((b, n) => {
      const i0 = Math.max(1, Math.floor((b.box[0] + FH) / FC)), i1 = Math.min(FN - 1, Math.ceil((b.box[1] + FH) / FC)), j0 = Math.max(1, Math.floor((b.box[2] + FH) / FC)), j1 = Math.min(FN - 1, Math.ceil((b.box[3] + FH) / FC)), o = n * 7.3, small = b.box[1] - b.box[0] < 130000 ? 0.5 : 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = i * FC - FH, z = j * FC - FH; if (Math.max(Math.abs(x), Math.abs(z)) < 103000) continue;
        let e = sdf(b.P, x, z); if (e < -24000) continue;
        e += ((fbm(x / 34000 + o, z / 34000, 4) - 0.5) * 46000 + (fbm(x / 6500, z / 6500 + o, 3) - 0.5) * 9000) * small; if (e < -6000) continue;
        const k = j * FA + i, in1 = smoothstep(500, 26000 * small, e), r0 = 1 - Math.abs(fbm(x / 47000 + o + 5, z / 47000 + 2, 3) * 2 - 1), r1 = 1 - Math.abs(fbm(x / 15000 + o, z / 15000 + 6, 4) * 2 - 1), r = r0 * (0.45 + 0.65 * r1 * r1), range = smoothstep(0.36, 0.62, fbm(x / 95000 + o, z / 95000 + 7, 3)); // ranges in some parts, plains in others
        const v = -80 + smoothstep(-5000, 1500, e) * 94 + in1 * (16 + 90 * fbm(x / 15000, z / 15000 + o, 3) + range * r * r * b.top * 1.5 + range * b.top * 0.16 * fbm(x / 9000 + o, z / 9000, 3));
        if (v > h[k]) { h[k] = v; who[k] = n + 1; }
      }
    });
    const flow = TR.erode(h, FN, 5, 0.12);
    // the repeating hills: ridges and gullies at several sizes
    const a = new Float32Array(TN * TN), b = new Float32Array(TN * TN), c = new Float32Array(TN * TN); TR.tileNoise(TN, 9, 301, a, 1); TR.tileNoise(TN, 21, 302, b, 1); TR.tileNoise(TN, 47, 303, c, 1); const d = new Float32Array(TN * TN); TR.tileNoise(TN, 110, 304, d, 1);
    for (let i = 0; i < a.length; i++) { const r1 = 1 - Math.abs(a[i] * 2 - 1), r2 = 1 - Math.abs(b[i] * 2 - 1), r3 = 1 - Math.abs(c[i] * 2 - 1); a[i] = r1 * r1 * 0.62 + r2 * r2 * (0.18 + 0.5 * r1) + r3 * (0.06 + 0.24 * r2) + d[i] * 0.12; }
    // water carves them like the home mountains; a wide margin is carved along and faded over the seam, so that the picture still repeats
    const PD = 48, PN = TN + PD * 2, pa = PN + 1, pad = new Float32Array(pa * pa), M = TN - 1; for (let j = 0; j < pa; j++) for (let i = 0; i < pa; i++) pad[j * pa + i] = 60 + 1150 * a[((j - PD) & M) * TN + ((i - PD) & M)];
    TR.erode(pad, PN, 6, 0.16);
    const row = (j, i) => { const q = j * pa + PD, w = smoothstep(TN - PD, TN, i); return w > 0 ? pad[q + i] * (1 - w) + pad[q + i - TN] * w : pad[q + i]; };
    let mean = 0; for (let j = 0; j < TN; j++) { const w = smoothstep(TN - PD, TN, j); for (let i = 0; i < TN; i++) { const v = row(j + PD, i); a[j * TN + i] = w > 0 ? v * (1 - w) + row(j + PD - TN, i) * w : v; mean += a[j * TN + i]; } }
    mean /= a.length; const tile = new Uint16Array(TN * TN * 4), th = L.th = new Float32Array(TN * TN); for (let i = 0; i < a.length; i++) { const q = half(clamp((a[i] - mean) / 620, -0.6, 1.4)); tile[i * 4] = q; th[i] = back(q); }
    for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) { const k = j * TN + i, w = TN - 1; tile[k * 4 + 1] = half((th[j * TN + ((i + 1) & w)] - th[j * TN + ((i - 1) & w)]) / (2 * TC) * 1000); tile[k * 4 + 2] = half((th[((j + 1) & w) * TN + i] - th[((j - 1) & w) * TN + i]) / (2 * TC) * 1000);
      let s = 0; for (let y = -8; y <= 8; y += 4) for (let x = -8; x <= 8; x += 4) s += th[((j + y) & w) * TN + ((i + x) & w)]; tile[k * 4 + 3] = half(th[k] - s / 25); }
    const tex = (dat, n, wrap) => { const t = new T.DataTexture(dat, n, n, T.RGBAFormat, T.HalfFloatType); t.magFilter = T.LinearFilter; t.minFilter = wrap ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = !!wrap; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t; };
    // R: height, GB: slope, A: how sheltered. Stored in 16 bits; the same rounded numbers are used for landing on it
    const f = new Uint16Array(N2 * 4), H = L.h = new Float32Array(N2); for (let i = 0; i < N2; i++) { f[i * 4] = half(h[i]); H[i] = back(f[i * 4]); }
    for (let j = 1; j < FN; j++) for (let i = 1; i < FN; i++) { const k = j * FA + i; if (H[k] <= -80 && H[k + 1] <= -80 && H[k + FA] <= -80 && H[k - 1] <= -80 && H[k - FA] <= -80) continue; f[k * 4 + 1] = half((H[k + 1] - H[k - 1]) / (2 * FC)); f[k * 4 + 2] = half((H[k + FA] - H[k - FA]) / (2 * FC)); f[k * 4 + 3] = half(H[k] - (H[k + 1] + H[k - 1] + H[k + FA] + H[k - FA] + H[k + FA + 1] + H[k + FA - 1] + H[k - FA + 1] + H[k - FA - 1]) / 8); }
    // land cover. R: woods, G: cold, B: desert, A: streams
    const CN = L.coverN = 1024, cv = L.cover = new Uint8Array(CN * CN * 4);
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) {
      const x = (i + 0.5) / CN * FS - FH, z = (j + 0.5) / CN * FS - FH, q = Math.round((z + FH) / FC) * FA + Math.round((x + FH) / FC), n = who[q], k = (j * CN + i) * 4; if (!n) continue;
      const b = BIG[n - 1], hh = H[q], cold = clamp(b.cold + (b.cold > 0 && b.cold < 1 ? (fbm(x / 60000, z / 60000, 2) - 0.5) * 0.5 : 0), 0, 1), des = b.des <= 0 ? 0 : b.des >= 1 ? 1 : smoothstep(0.42, 0.58, fbm(x / 70000 + n, z / 70000, 3) + b.des - 0.5);
      cv[k] = smoothstep(0.62, 0.45, fbm(x / 9000 + n, z / 9000, 3) + 0.5 - b.wood * 0.55) * (1 - des) * (1 - smoothstep(900, 1300, hh + cold * 700)) * 255; cv[k + 1] = cold * 255; cv[k + 2] = des * 255; cv[k + 3] = hh > 2 ? clamp(Math.log2(flow[q]) * 22, 0, 255) : 0;
    }
    // spread the climate a little way out to sea, so that beaches keep the colours of their country
    const src = cv.slice(); for (let j = 1; j < CN - 1; j++) for (let i = 1; i < CN - 1; i++) { const k = (j * CN + i) * 4; if (src[k + 1] || src[k + 2]) continue; for (let c = 1; c < 3; c++) cv[k + c] = Math.max(src[k + c - 4], src[k + c + 4], src[k + c - CN * 4], src[k + c + CN * 4]); }
    const ct = new T.DataTexture(cv, CN, CN, T.RGBAFormat, T.UnsignedByteType); ct.magFilter = ct.minFilter = T.LinearFilter; ct.needsUpdate = true;
    L.U.tLandF.value = tex(f, FA, false); L.U.tTile.value = tex(tile, TN, true); L.U.tFarCover.value = ct; L.U.tGlobe.value = globe();
  };
  // height of one 125 m grid point; the vertex shader does exactly the same sum
  function point(i, j) {
    const fx = i / 8, fz = j / 8, ix = Math.min(FN - 1, fx | 0), iz = Math.min(FN - 1, fz | 0), u = fx - ix, v = fz - iz, k = iz * FA + ix, H = L.h, e = (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + FA] * (1 - u) + H[k + FA + 1] * u) * v;
    return e < -24 ? e : smooth(e, L.th[(j & (TN - 1)) * TN + (i & (TN - 1))]);
  }
  L.height = function (x, z) {
    const M = FN * 8, fx = (x + FH) / TC, fz = (z + FH) / TC; if (!(fx > 0 && fz > 0 && fx < M && fz < M)) return -80;
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, b = point(i + 1, j), c = point(i, j + 1); if (u + v <= 1) { const a = point(i, j); return a + u * (b - a) + v * (c - a); }
    const d = point(i + 1, j + 1); return d + (1 - u) * (c - d) + (1 - v) * (b - d);
  };
  // lowest and highest ground in every 2 km patch of the far country
  L.patches = function () {
    const n = FN / 2, lo = new Float32Array(n * n), hi = new Float32Array(n * n), H = L.h;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let a = 1e9, b = -1e9; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) { const v = H[(j * 2 + y) * FA + i * 2 + x]; if (v < a) a = v; if (v > b) b = v; } lo[j * n + i] = smooth(a, -0.6); hi[j * n + i] = smooth(b, 1.4); }
    return { n, lo, hi };
  };

  // ---------- the rest of the planet, as seen from space: continents, ice and weather
  function globe() {
    const w = 1024, h = 512, d = new Uint8Array(w * h * 4), r = G.rng(4242), Q = 32, g = new Float32Array(Q * Q * Q); for (let i = 0; i < g.length; i++) g[i] = r();
    const n3 = (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let u = x - a, v = y - b, q = z - c; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); q = q * q * (3 - 2 * q); const s = (i, j, k) => g[(((c + k) & 31) * Q + ((b + j) & 31)) * Q + ((a + i) & 31)], m = (p, o, t) => p + (o - p) * t; return m(m(m(s(0, 0, 0), s(1, 0, 0), u), m(s(0, 1, 0), s(1, 1, 0), u), v), m(m(s(0, 0, 1), s(1, 0, 1), u), m(s(0, 1, 1), s(1, 1, 1), u), v), q); };
    const f3 = (x, y, z, o) => { let s = 0, a = 0.5, n = 0; for (let i = 0; i < o; i++) { s += a * n3(x, y, z); n += a; a *= 0.55; x *= 2.03; y *= 2.03; z *= 2.03; } return s / n; };
    for (let j = 0; j < h; j++) { const la = (j + 0.5) / h * Math.PI - Math.PI / 2, cl = Math.cos(la), nz = Math.sin(la); for (let i = 0; i < w; i++) {
      const lo = (i + 0.5) / w * Math.PI * 2 - Math.PI, nx = Math.sin(lo) * cl, ny = Math.cos(lo) * cl, k = (j * w + i) * 4, home = Math.acos(clamp(ny, -1, 1)) * 6371; // km from the play area
      const n = f3(nx * 1.7 + 9, ny * 1.7 + 4, nz * 1.7 + 6, 6) - 0.10 * smoothstep(4800, 2600, home), dry = f3(nx * 2.4 + 20, ny * 2.4, nz * 2.4 + 11, 4), wp = f3(nx * 2 + 3, ny * 2, nz * 2, 3) * 3, cloud = f3(nx * 4 + wp, ny * 4 + 8, nz * 7 + wp, 6);
      let R = 0, Gc = 0, B = 0, A = 0; // A: 1 where it is not open water
      if (n > 0.535) { const q = clamp((dry - 0.42) * 7, 0, 1), s = 0.8 + 0.5 * f3(nx * 14, ny * 14, nz * 14, 3); R = (28 + 100 * q) * s; Gc = (44 + 48 * q) * s; B = (18 + 34 * q) * s; A = smoothstep(0.535, 0.543, n); }
      const ice = smoothstep(0.86, 0.93, Math.abs(nz) + (dry - 0.5) * 0.25); R += (225 - R) * ice; Gc += (232 - Gc) * ice; B += (240 - B) * ice; A = Math.max(A, ice);
      const c = smoothstep(0.52, 0.72, cloud) * 0.85 * smoothstep(700, 2200, home); if (A + c > 0) { const t = c / (c + A * (1 - c)); R += (240 - R) * t; Gc += (243 - Gc) * t; B += (248 - B) * t; } d[k] = R; d[k + 1] = Gc; d[k + 2] = B; d[k + 3] = (1 - (1 - A) * (1 - c)) * 255; } }
    const t = new T.DataTexture(d, w, h, T.RGBAFormat, T.UnsignedByteType); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  // ---------- shared shader pieces
  const R = L.R = 6371000;
  L.U = { uAnchor: { value: new T.Vector2() }, tLandF: { value: null }, tTile: { value: null }, tFarCover: { value: null }, tGlobe: { value: null }, tOcean: { value: null } };
  // the flat map laid over the round Earth. Nothing moves within 40 km of the eye, so the ground under the wheels is never touched
  L.BEND = `uniform vec2 uAnchor; vec3 bend(vec3 p){ vec2 q = p.xz - uAnchor; float d = length(q), w = smoothstep(40000.0, 140000.0, d); if (w <= 0.0) return p; float a = d / ${R.toFixed(1)}, s = sin(a * 0.5); return vec3(uAnchor + q * mix(1.0, sin(a) / a, w), p.y * mix(1.0, cos(a), w) - 2.0 * s * s * ${R.toFixed(1)} * w).xzy; }`;
  L.drop = function (x, z) { const d = Math.hypot(x - L.U.uAnchor.value.x, z - L.U.uAnchor.value.y), s = Math.sin(d / R * 0.5); return 2 * s * s * R * smoothstep(40000, 140000, d); };
  // the point of the Earth under the eye; high up it settles on the middle of the map, so the planet holds still in space
  L.anchor = function (p) { const k = 1 - smoothstep(90000, 330000, p.y); L.U.uAnchor.value.set(p.x * k, p.z * k); };
  // far height at a point: x height, yz slope, w shelter
  L.FAR = `uniform highp sampler2D tLandF; uniform highp sampler2D tTile;
    vec4 farGround(vec2 p){ vec4 f = texture2D(tLandF, ((p + ${FH.toFixed(1)}) * ${(1 / FC).toFixed(6)} + 0.5) / ${FA.toFixed(1)}); if (f.x < -24.0) return f; vec4 t = texture2D(tTile, (p + ${FH.toFixed(1)}) * ${(1 / (TN * TC)).toExponential(8)} + ${(0.5 / TN).toFixed(8)}); float k = 16.0 + f.x * 0.7, a = clamp(k, 0.0, 620.0), da = k > 0.0 && k < 620.0 ? 0.7 : 0.0; float v = f.x + a * t.x, lo = min(1.5, (f.x - 4.0) * 3.0); if (v < lo) return vec4(lo, 0.0, 0.0, 0.0); return vec4(v, f.yz * (1.0 + da * t.x) + t.yz * a * 0.001, f.w * 0.35 + a * t.w); }`;
  L.FAR_PARS = `attribute vec4 iNode; varying vec3 vTp; uniform highp sampler2D tLandF; uniform highp sampler2D tTile; ${L.BEND}
    float landH(vec2 w){ ivec2 g = ivec2(floor((w + ${FH.toFixed(1)}) / ${TC.toFixed(1)} + 0.5)), c = min(g / 8, ivec2(${FN - 1})); vec2 f = vec2(g - c * 8) / 8.0;
      float e = mix(mix(texelFetch(tLandF, c, 0).r, texelFetch(tLandF, c + ivec2(1, 0), 0).r, f.x), mix(texelFetch(tLandF, c + ivec2(0, 1), 0).r, texelFetch(tLandF, c + ivec2(1), 0).r, f.x), f.y);
      return e < -24.0 ? e : max(e + clamp(16.0 + e * 0.7, 0.0, 620.0) * texelFetch(tTile, g & ${TN - 1}, 0).r, min(1.5, (e - 4.0) * 3.0)); }`;
  // the planet's own colours at a map point; a: how much of it covers the water
  L.GLOBE = `uniform sampler2D tGlobe; vec4 globeAt(vec2 p, float dist){ float l = length(p), a = l / ${R.toFixed(1)}; vec3 n = vec3(p / max(l, 1.0) * sin(a), cos(a)); return textureLod(tGlobe, vec2(atan(n.x, n.z) / 6.2831853 + 0.5, asin(clamp(n.y, -1.0, 1.0)) / 3.14159265 + 0.5), clamp(log2(dist / 3.0e7), 0.0, 6.0)); }`;
  // a sheet of water from the edge of the home map outwards, finer near and coarser far, that closes round the whole planet.
  // Nothing of it lies under the home country, where it would be hidden and only cost time
  L.oceanGeometry = function () {
    const S = 256, rad = []; for (let r = HOMEH - 1500; r < R * Math.PI * 0.999; r *= 1.06) rad.push(r); rad.push(R * Math.PI * 0.9995);
    const n = rad.length, pos = new Float32Array(n * (S + 1) * 3), nor = new Float32Array(pos.length), idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i <= S; i++) { // rings go from square to round
      const a = i / S * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(s)), q = rad[j] * (1 + (sq - 1) * (1 - smoothstep(HOMEH, 900000, rad[j]))), k = (j * (S + 1) + i) * 3; pos[k] = c * q; pos[k + 2] = s * q; nor[k + 1] = 1;
      if (j < n - 1 && i < S) { const p = j * (S + 1) + i, o = p + S + 1; idx.push(p, p + 1, o, p + 1, o + 1, o); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setIndex(idx); return g;
  };

  // colours for the pilot's map
  L.mapCanvas = function (heightAt, desertAt) {
    const n = 768, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), CN = L.coverN;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const X = (i + 0.5) / n * FS - FH, Z = (j + 0.5) / n * FS - FH, home = Math.max(Math.abs(X), Math.abs(Z)) < HOMEH, h = home ? heightAt(X, Z) : L.h[Math.round((Z + FH) / FC) * FA + Math.round((X + FH) / FC)], k = (j * n + i) * 4, q = ((Z + FH) / FS * CN | 0) * CN + ((X + FH) / FS * CN | 0);
      if (h < SEA) { im.data[k] = 16; im.data[k + 1] = 42; im.data[k + 2] = 66; } else { const v = clamp(h / 1500, 0, 1), ds = home ? desertAt(X, Z) : L.cover[q * 4 + 2] / 255, w = home ? 0 : L.cover[q * 4 + 1] / 255; im.data[k] = 24 + v * 70 + ds * 62 + w * 90; im.data[k + 1] = 44 + v * 50 + ds * 22 + w * 85; im.data[k + 2] = 26 + v * 60 + ds * 10 + w * 110; } im.data[k + 3] = 255; }
    x.putImageData(im, 0, 0); return c;
  };
})();
