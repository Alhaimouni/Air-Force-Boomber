// Terrain engine: everything that makes the ground look like ground while costing the GPU as little as possible.
//  - heights: a 125 m grid with eroded valleys, river gorges and road cuttings, worked out once while the game loads
//  - mesh: a quadtree of patches (CDLOD). One draw call; triangles are spent near the camera and thinned out smoothly with distance
//  - surface: colours and bumps come from small repeating textures, which are cheaper than computing noise for every pixel
//  - trees: a fixed pool of flat tree pictures that follows the camera, in one draw call
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smoothstep = G.smoothstep;
  const TR = G.Terrain = {};
  const NF = TR.N = 1536, W = NF + 1; // cells along one side of the fine grid

  // ---------- repeating noise
  // value noise that repeats every `per` cells, sampled over an n x n image
  function tileNoise(n, per, seed, out, amp) {
    const r = G.rng(seed), g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r();
    const xi = new Int32Array(n), xj = new Int32Array(n), xf = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i * per / n, k = Math.floor(x), f = x - k; xi[i] = k % per; xj[i] = (k + 1) % per; xf[i] = f * f * f * (f * (f * 6 - 15) + 10); }
    for (let j = 0; j < n; j++) { const a = xi[j] * per, b = xj[j] * per, v = xf[j];
      for (let i = 0; i < n; i++) { const p = xi[i], q = xj[i], u = xf[i], s = g[a + p] + (g[a + q] - g[a + p]) * u, t = g[b + p] + (g[b + q] - g[b + p]) * u; out[j * n + i] += (s + (t - s) * v) * amp; } }
  }
  TR.tileNoise = tileNoise;
  const stretch = (a) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < a.length; i++) { if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; } const k = 1 / (hi - lo); for (let i = 0; i < a.length; i++) a[i] = (a[i] - lo) * k; return a; };
  const tiled = (data, n, aniso) => { const t = new T.DataTexture(data, n, n, T.RGBAFormat, T.UnsignedByteType); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  // slope of a repeating height image, packed into two bytes
  const slopes = (h, n, k, d, c) => { for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; d[o + c] = clamp(127.5 - (h[j * n + (i + 1) % n] - h[j * n + (i + n - 1) % n]) * k, 0, 255); d[o + c + 1] = clamp(127.5 - (h[((j + 1) % n) * n + i] - h[((j + n - 1) % n) * n + i]) * k, 0, 255); } };

  // R: soft clouds of noise, G: fine grain, BA: bumps
  TR.detailTexture = function () {
    const n = 512, a = new Float32Array(n * n), b = new Float32Array(n * n), d = new Uint8Array(n * n * 4);
    [4, 8, 16, 32, 64, 128].forEach((p, i) => tileNoise(n, p, 11 + i, a, Math.pow(0.56, i))); [64, 128, 256].forEach((p, i) => tileNoise(n, p, 31 + i, b, Math.pow(0.8, i)));
    stretch(a); stretch(b); slopes(a, n, 900, d, 2);
    for (let i = 0; i < a.length; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; }
    return tiled(d, n, 1);
  };
  // the roof of a wood seen from above. RG: bumps, B: height within the crown, A: a tint for each tree
  TR.crownTexture = function () {
    const n = 512, r = G.rng(77), h = new Float32Array(n * n), id = new Float32Array(n * n), d = new Uint8Array(n * n * 4), nz = new Float32Array(n * n);
    tileNoise(n, 64, 5, nz, 0.6); tileNoise(n, 128, 6, nz, 0.4);
    for (let k = 0; k < 620; k++) { const cx = r() * n, cy = r() * n, R = 11 + r() * 13, top = 0.6 + r() * 0.4, t = r();
      for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) { const dx = x - cx, dy = y - cy, q = (dx * dx + dy * dy) / (R * R); if (q > 1) continue; const o = ((y + n) % n) * n + (x + n) % n, v = top * Math.sqrt(1 - q) * (0.72 + 0.5 * nz[o]); if (v > h[o]) { h[o] = v; id[o] = t; } } }
    slopes(h, n, 420, d, 0); for (let i = 0; i < h.length; i++) { d[i * 4 + 2] = clamp(h[i], 0, 1) * 255; d[i * 4 + 3] = id[i] * 255; }
    return tiled(d, n, 1);
  };

  // ---------- heights
  // twice as fine in both directions with a cubic B-spline, which never overshoots: flat ground stays exactly flat
  TR.refine = function (h, n) {
    const m = n * 2, a = n + 1, b = m + 1, t = new Float32Array(b * a), o = new Float32Array(b * b);
    for (let j = 0; j < a; j++) for (let i = 0; i < b; i++) { const k = i >> 1, r = j * a, p = h[r + k], q = h[r + Math.min(k + 1, n)]; t[j * b + i] = i & 1 ? (h[r + Math.max(k - 1, 0)] + h[r + Math.min(k + 2, n)] + 23 * (p + q)) / 48 : (h[r + Math.max(k - 1, 0)] + 4 * p + q) / 6; }
    for (let j = 0; j < b; j++) { const k = j >> 1, r0 = Math.max(k - 1, 0) * b, r1 = k * b, r2 = Math.min(k + 1, n) * b, r3 = Math.min(k + 2, n) * b; for (let i = 0; i < b; i++) o[j * b + i] = j & 1 ? (t[r0 + i] + t[r3 + i] + 23 * (t[r1 + i] + t[r2 + i])) / 48 : (t[r0 + i] + 4 * t[r1 + i] + t[r2 + i]) / 6; }
    return o;
  };
  // Water running downhill cuts valleys: each round finds where every point drains to, adds up the rain that passes
  // through it and wears it down towards its outlet. Leaves branching valleys with sharp ridges between them.
  TR.erode = function (h, n, rounds, K) {
    const a = n + 1, N2 = a * a, h0 = h.slice(), rec = new Int32Array(N2), len = new Float32Array(N2), area = new Float32Array(N2), ord = new Int32Array(N2), bins = new Int32Array(4098);
    const D = [-1, 1, -a, a, -a - 1, -a + 1, a - 1, a + 1];
    for (let it = 0; it < rounds; it++) {
      bins.fill(0); let cnt = 0;
      for (let i = 0; i < N2; i++) if (h[i] > 0.5) { bins[Math.min(4096, h[i] | 0) + 1]++; cnt++; }
      for (let i = 1; i < bins.length; i++) bins[i] += bins[i - 1];
      for (let i = 0; i < N2; i++) if (h[i] > 0.5) ord[bins[Math.min(4096, h[i] | 0)]++] = i; // lowest first
      area.fill(1);
      for (let q = 0; q < cnt; q++) { const i = ord[q], x = i % a; rec[i] = i; if (x === 0 || x === n || i < a || i >= N2 - a) continue; let best = 0; for (let k = 0; k < 8; k++) { const s = (h[i] - h[i + D[k]]) * (k < 4 ? 1 : 0.7071); if (s > best) { best = s; rec[i] = i + D[k]; len[i] = k < 4 ? 1 : 1.4142; } } }
      for (let q = cnt - 1; q >= 0; q--) { const i = ord[q]; if (rec[i] !== i) area[rec[i]] += area[i]; }
      for (let q = 0; q < cnt; q++) { const i = ord[q], o = rec[i]; if (o === i) continue; const f = K * Math.sqrt(Math.min(area[i], 900)) / len[i]; h[i] = (h[i] + f * Math.max(h[o], 0)) / (1 + f); h[i] += (h0[i] - h[i]) * 0.07; }
    }
    return area;
  };
  // distance (m) from every grid point to the nearest of some polylines, out to `reach`; val carries a value along the line
  TR.lineField = function (lines, n, size, reach) {
    const a = n + 1, c = size / n, half = size / 2, dist = new Float32Array(a * a).fill(1e9), val = new Float32Array(a * a);
    lines.forEach((P) => { for (let s = 0; s < P.length - 1; s++) { const p = P[s], q = P[s + 1], dx = q.x - p.x, dz = q.z - p.z, L2 = dx * dx + dz * dz || 1;
      const x0 = Math.max(0, Math.ceil((Math.min(p.x, q.x) - reach + half) / c)), x1 = Math.min(n, Math.floor((Math.max(p.x, q.x) + reach + half) / c)), z0 = Math.max(0, Math.ceil((Math.min(p.z, q.z) - reach + half) / c)), z1 = Math.min(n, Math.floor((Math.max(p.z, q.z) + reach + half) / c));
      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const x = i * c - half - p.x, z = j * c - half - p.z, t = clamp((x * dx + z * dz) / L2, 0, 1), d = Math.hypot(x - dx * t, z - dz * t), o = j * a + i; if (d < dist[o]) { dist[o] = d; val[o] = (p.y || 0) + ((q.y || 0) - (p.y || 0)) * t; } } } });
    return { dist, val };
  };
  // RG: slope of the ground, B: how sheltered a point is (hollows are dark), A: height around the waterline
  TR.geoTexture = function (h, cell, sea) {
    const d = new Uint8Array(W * W * 4), half = NF / 4, lowW = half + 1, low = new Float32Array(lowW * lowW), t = new Float32Array(lowW * lowW);
    for (let j = 0; j <= half; j++) for (let i = 0; i <= half; i++) low[j * lowW + i] = h[j * 4 * W + i * 4];
    for (let p = 0; p < 2; p++) { const s = p ? t : low, o = p ? low : t, st = p ? lowW : 1; for (let j = 0; j <= half; j++) for (let i = 0; i <= half; i++) { const e = p ? j : i, k = j * lowW + i, m = e > 0 ? st : 0, q = e < half ? st : 0; o[k] = (s[k - m] + 2 * s[k] + s[k + q]) / 4; } }
    for (let j = 0; j < W; j++) { const fz = j / 4, jz = Math.min(half - 1, fz | 0), v = fz - jz;
      for (let i = 0; i < W; i++) { const k = j * W + i, o = k * 4, e = h[k], sx = (h[k + (i < NF ? 1 : 0)] - h[k - (i ? 1 : 0)]) / (2 * cell), sz = (h[k + (j < NF ? W : 0)] - h[k - (j ? W : 0)]) / (2 * cell), l = 1 / Math.sqrt(sx * sx + sz * sz + 1);
        const fx = i / 4, ix = Math.min(half - 1, fx | 0), u = fx - ix, q = jz * lowW + ix, av = (low[q] * (1 - u) + low[q + 1] * u) * (1 - v) + (low[q + lowW] * (1 - u) + low[q + lowW + 1] * u) * v;
        d[o] = 127.5 - sx * l * 127 + 0.5; d[o + 1] = 127.5 - sz * l * 127 + 0.5; d[o + 2] = clamp(150 + (e - av) * 1.1, 40, 255); d[o + 3] = clamp((e - sea) / 24 + 0.5, 0, 1) * 255; } }
    const x = new T.DataTexture(d, W, W, T.RGBAFormat, T.UnsignedByteType); x.magFilter = T.LinearFilter; x.minFilter = T.LinearMipmapLinearFilter; x.generateMipmaps = true; x.needsUpdate = true; return x;
  };

  // ---------- shared shader pieces
  TR.U = { tDet: { value: null }, tGeo: { value: null }, uCloudT: { value: 0 } };
  // cloud shade drifting over land, sea and trees
  TR.CLOUDS = 'float cloudShade(vec2 p){ vec2 q = p * 0.000052 + uCloudT * vec2(0.00042, 0.00017); float c = texture2D(tDet, q).r; if (cameraPosition.y > 25000.0) c = mix(c, textureLod(tDet, q * 0.071, 0.0).r, smoothstep(25000.0, 120000.0, cameraPosition.y)); return 1.0 - 0.42 * smoothstep(0.54, 0.68, c); }';

  // ---------- mesh
  const Q = 16; // quads along one side of a patch
  class Land {
    // far: { n, lo, hi } for ground whose heights are worked out in the shader (the other countries) instead of read from `heights`
    constructor(scene, heights, size, mat, far) {
      this.size = size; this.cell = far ? size / (far.n * Q) : size / NF; this.reach = 1e9; this.leaf = this.cell * Q; this.range = 8000; this.cap = 1024;
      const pos = [], idx = []; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) pos.push(i, 0, j);
      for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + Q + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx);
      this.nodes = new T.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); this.nodes.setUsage(T.DynamicDrawUsage); g.setAttribute('iNode', this.nodes); g.instanceCount = 0; this.geo = g;
      if (!far) { const tex = this.tex = new T.DataTexture(heights, W, W, T.RedFormat, T.FloatType); tex.minFilter = tex.magFilter = T.NearestFilter; tex.needsUpdate = true; }
      const m = this.mesh = new T.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
      // lowest and highest ground in every patch, level by level
      this.lv = []; let n = far ? far.n : NF / Q, lo = far ? far.lo : new Float32Array(n * n).fill(1e9), hi = far ? far.hi : new Float32Array(n * n).fill(-1e9);
      if (!far) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let y = 0; y <= Q; y++) for (let x = 0; x <= Q; x++) { const v = heights[(j * Q + y) * W + i * Q + x], k = j * n + i; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
      this.lv.push({ n, lo, hi });
      while (n > 3) { const s = n / 2, a = new Float32Array(s * s), b = new Float32Array(s * s); for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) { const k = j * 2 * n + i * 2; a[j * s + i] = Math.min(lo[k], lo[k + 1], lo[k + n], lo[k + n + 1]); b[j * s + i] = Math.max(hi[k], hi[k + 1], hi[k + n], hi[k + n + 1]); } n = s; lo = a; hi = b; this.lv.push({ n, lo, hi }); }
      this.fr = new T.Frustum(); this.box = new T.Box3(); this.m4 = new T.Matrix4(); this.p = new T.Vector3();
    }
    _add(L, i, j) { if (this.cnt >= this.cap) return; const s = this.leaf * (1 << L), a = this.nodes.array, o = this.cnt++ * 4; a[o] = i * s - this.size / 2; a[o + 1] = j * s - this.size / 2; a[o + 2] = this.cell * (1 << L); a[o + 3] = L === this.lv.length - 1 ? 1e9 : this.range * (1 << L); }
    _pick(L, i, j) {
      const l = this.lv[L], k = j * l.n + i, s = this.leaf * (1 << L), b = this.box, h = this.size / 2;
      if (l.hi[k] < -30) return; // sea bed too deep to be seen
      b.min.set(i * s - h, l.lo[k], j * s - h); b.max.set((i + 1) * s - h, l.hi[k], (j + 1) * s - h);
      const away = b.distanceToPoint(this.p); if (away > this.reach) return; // lost in the haze
      const y0 = b.min.y; if (away > 30000 || s > 30000) { const X = Math.max(Math.abs(b.min.x - this.p.x), Math.abs(b.max.x - this.p.x)), Z = Math.max(Math.abs(b.min.z - this.p.z), Math.abs(b.max.z - this.p.z)), d = Math.hypot(X, Z) + 2000; b.min.y -= d * d / 1.27e7; } // sunk below the horizon
      if (!this.fr.intersectsBox(b)) return; b.min.y = y0;
      if (L === 0 || away > this.range * (1 << (L - 1))) { this._add(L, i, j); return; } // far enough for the coarser patch
      for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) this._pick(L - 1, i * 2 + x, j * 2 + y);
    }
    // flat water: a tile wherever a patch, or one beside it, dips below `level`. Beyond the home map the ocean sheet takes over
    seaGeometry(level) {
      const { n, lo } = this.lv[0], pos = [], idx = [], s = this.leaf, h = this.size / 2, wet = (i, j) => i >= 0 && j >= 0 && i < n && j < n && lo[j * n + i] < level;
      const quad = (x0, z0, x1, z1) => { const k = pos.length / 3; pos.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let w = false; for (let y = -1; y <= 1 && !w; y++) for (let x = -1; x <= 1; x++) if (wet(i + x, j + y)) { w = true; break; } if (w) quad(i * s - h, j * s - h, (i + 1) * s - h, (j + 1) * s - h); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(pos.map((v, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(idx); return g;
    }
    // choose the patches for this view; call once the camera has its final place for the frame
    // reach: how far away ground can still be made out through the haze
    update(cam, reach) {
      this.reach = reach || 1e9; this.p.copy(cam.position); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.cnt = 0;
      const t = this.lv.length - 1, n = this.lv[t].n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this._pick(t, i, j);
      this.geo.instanceCount = this.cnt; this.mesh.visible = this.cnt > 0; this.nodes.clearUpdateRanges(); this.nodes.addUpdateRange(0, this.cnt * 4); this.nodes.needsUpdate = true;
    }
  }
  TR.Land = Land;
  TR.LAND_PARS = `attribute vec4 iNode; uniform highp sampler2D tH; varying vec3 vTp;
    float landH(vec2 w){ return texelFetch(tH, clamp(ivec2(floor(w / ${(192000 / NF).toFixed(4)} + ${(NF / 2 + 0.5).toFixed(1)})), ivec2(0), ivec2(${NF})), 0).r; }`;
  // odd vertices slide onto their even neighbours as a patch nears the end of its range, so detail never pops or cracks
  TR.LAND_VERT = `vec2 lw = iNode.xy + position.xz * iNode.z; float lh = landH(lw);
    float lk = clamp((distance(vec3(lw.x, lh, lw.y), cameraPosition) / iNode.w - 0.86) / 0.12, 0.0, 1.0);
    vec2 le = lw - mod(position.xz, 2.0) * iNode.z; lh = mix(lh, landH(le), lk); lw = mix(lw, le, lk);
    vec3 transformed = vec3(lw.x, lh, lw.y); vTp = transformed; transformed = bend(transformed);`;

  // ---------- trees
  // pictures: four clumps and four single trees from the side (top half), the same from above (bottom half)
  function treeAtlas() {
    const S = 128, c = document.createElement('canvas'); c.width = S * 8; c.height = S * 2; const x = c.getContext('2d'), r = G.rng(2024);
    const leaf = (cx, cy, R, l, hue) => { x.fillStyle = `hsl(${hue + r() * 16 - 8},${20 + r() * 14}%,${l}%)`; x.beginPath(); x.ellipse(cx, cy, R, R * 0.8, r() * 3, 0, 7); x.fill(); };
    const broad = (cx, base, w, h) => { x.fillStyle = '#4a3c2c'; x.fillRect(cx - w * 0.04, base - h * 0.4, w * 0.08, h * 0.4); const lobes = []; for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = Math.sqrt(r()); lobes.push([cx + Math.cos(a) * d * w * 0.3, base - h * 0.6 + Math.sin(a) * d * h * 0.24, w * (0.15 + r() * 0.08)]); }
      for (let p = 0; p < 3; p++) lobes.forEach((q) => { for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * q[2], ly = Math.sin(a) * d; leaf(q[0] + Math.cos(a) * d - p * 0.8, q[1] + ly - p * 1.2, 1.6 + r() * 2.2, 9 + p * 5.5 + r() * 7 - ly / q[2] * 5, 84); } }); };
    const fir = (cx, base, w, h) => { x.fillStyle = '#3c3024'; x.fillRect(cx - 1.2, base - h * 0.2, 2.4, h * 0.2); for (let k = 0; k < 13; k++) { const t = k / 12, y = base - h * (0.1 + 0.9 * t), ww = w * 0.5 * (1 - t) * (0.85 + r() * 0.3) + 0.8; for (let i = 0; i < 34 * (1 - t) + 4; i++) { const u = r() * 2 - 1; leaf(cx + u * ww, y + Math.abs(u) * h * 0.05 + r() * 3, 1.3 + r() * 1.5, 12 + r() * 9 + (1 - Math.abs(u)) * 5 - u * 3, 128); } } };
    const top = (cx, cy, R, hue) => { for (let p = 0; p < 3; p++) for (let i = 0; i < R * 6; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * R * (1 - p * 0.24); leaf(cx + Math.cos(a) * d - p * R * 0.12, cy + Math.sin(a) * d - p * R * 0.12, 1.6 + r() * 2, 8 + p * 6 + r() * 6, hue); } };
    for (let k = 0; k < 8; k++) { const con = k % 2 === 0, X = k * S, clump = k < 4; x.save(); x.beginPath(); x.rect(X + 1, 0, S - 2, S - 1); x.clip();
      const n = clump ? 6 : 1; for (let i = 0; i < n; i++) { const u = clump ? 0.15 + 0.7 * ((i * 2 + 1) % n) / (n - 1) + (r() - 0.5) * 0.08 : 0.5, hh = clump ? 62 + r() * 34 : 112, ww = con ? hh * 0.42 : hh * 0.74; (con ? fir : broad)(X + clamp(u * S, ww * 0.5, S - ww * 0.5), S - 2, ww, hh); } x.restore();
      x.save(); x.beginPath(); x.rect(X + 1, S + 1, S - 2, S - 2); x.clip(); if (clump) for (let i = 0; i < 8; i++) { const a = i * 2.4, d = i ? 14 + i * 4 : 0; top(X + 64 + Math.cos(a) * d, S + 64 + Math.sin(a) * d, con ? 10 + r() * 4 : 14 + r() * 5, con ? 128 : 84); } else top(X + 64, S + 64, con ? 26 : 44, con ? 128 : 84); x.restore(); }
    // colour the empty pixels too, so that smaller mip levels do not pick up a dark rim
    const im = x.getImageData(0, 0, c.width, c.height), d = im.data, o = new Uint8Array(d.length); for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] > 0; o[i] = a ? d[i] : 48; o[i + 1] = a ? d[i + 1] : 64; o[i + 2] = a ? d[i + 2] : 34; o[i + 3] = d[i + 3]; }
    const t = new T.DataTexture(o, c.width, c.height, T.RGBAFormat, T.UnsignedByteType); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  const VS = `attribute vec4 iPos; attribute vec2 iVar; uniform float uFar; varying vec2 vT; varying vec2 vQ; varying float vShade; varying vec3 vN; varying vec3 vW;
    #include <common>
    #include <fog_pars_vertex>
    #include <logdepthbuf_pars_vertex>
    void main(){
      vec3 c = iPos.xyz, e = cameraPosition - c; float d = length(e), s = iPos.w * smoothstep(uFar, uFar * 0.82, d); e /= max(d, 0.01);
      float over = step(0.62 + 0.12 * iVar.y, e.y); // seen from above: switch to the picture of the crowns
      vec3 rt = normalize(vec3(e.z, 0.0, -e.x) + vec3(1e-4, 0.0, 0.0)), up = cross(e, rt); if (iVar.y > 0.5) vQ = vec2(-position.x, position.y); else vQ = position.xy;
      vec3 p = c + rt * position.x * s + up * (position.y + mix(0.94, 0.0, over)) * s * 0.5 * mix(1.0, 2.0, over); p.y += over * s * 0.4;
      vT = vec2((iVar.x + vQ.x * 0.98 + 0.5) / 8.0, over > 0.5 ? 0.75 - position.y * 0.245 : 0.25 - position.y * 0.245); vShade = 0.78 + 0.44 * fract(iVar.y * 7.3); vW = p;
      vN = normalize(rt * position.x * 1.5 + up * position.y * 0.9 + e * 0.5 + vec3(0.0, 0.45, 0.0));
      vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition; if (s <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      #include <logdepthbuf_vertex>
      #include <fog_vertex>
    }`;
  const FS = `uniform sampler2D tTree; uniform sampler2D tDet; uniform float uCloudT; uniform vec3 uSun; varying vec2 vT; varying vec2 vQ; varying float vShade; varying vec3 vN; varying vec3 vW;
    #include <common>
    #include <fog_pars_fragment>
    #include <logdepthbuf_pars_fragment>
    ${TR.CLOUDS}
    void main(){
      vec4 t = texture2D(tTree, vT); vec2 px = fwidth(vT * vec2(1024.0, 256.0)); float a = t.a * (1.0 + 0.3 * max(0.0, log2(max(px.x, px.y)))); if (a < 0.42) discard;
      #include <logdepthbuf_fragment>
      vec3 n = normalize(vN); float l = max(dot(n, uSun) * 0.75 + 0.25, 0.0) * cloudShade(vW.xz), ws = 1.0; if (uWx[0].x > 0.5) { gWv = wxGet(vFogW); gWd = true; ws = gWv.w; } l *= ws;
      gl_FragColor = vec4(t.rgb * vShade * (uWx[${G.WX.S0 + 4}].rgb * vec3(1.02, 0.94, 0.82) * l * 1.25 + uWx[${G.WX.S0 + 3}].rgb * mix(vec3(0.2, 0.2, 0.16), vec3(0.36, 0.45, 0.6), n.y * 0.5 + 0.5) * (0.38 + 0.62 * ws)), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`;
  const CELL = 500, GRID = 20, SIDE = 12, PER = SIDE * SIDE; // 20 x 20 squares of 500 m, each with room for 144 clumps
  class Trees {
    // plant(x, z, rnd) returns null or [size in metres, picture 0-7]
    constructor(scene, heightAt, plant, fixed) {
      this.heightAt = heightAt; this.plant = plant; this.scene = scene; this.far = { value: 4600 }; this.has = new Float64Array(GRID * GRID).fill(NaN); this.hasZ = new Float64Array(GRID * GRID).fill(NaN); this.count = new Uint16Array(GRID * GRID); this.live = 0;
      this.mat = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, fog: true, uniforms: Object.assign(T.UniformsUtils.clone(T.UniformsLib.fog), { tTree: { value: treeAtlas() }, tDet: TR.U.tDet, uCloudT: TR.U.uCloudT, uSun: { value: G.SUN }, uFar: this.far }) });
      this.roam = this._mesh(GRID * GRID * PER); 
// park trees never move: one batch per city, drawn only when that city is near
      const by = new Map(); fixed.forEach((p) => { let b = 0, bd = 1e12; G.CITIES.forEach((c, i) => { const q = (c.x - p[0]) * (c.x - p[0]) + (c.z - p[1]) * (c.z - p[1]); if (q < bd) { bd = q; b = i; } }); if (!by.has(b)) by.set(b, []); by.get(b).push(p); });
      this.parks = []; by.forEach((list, b) => { const k = this._mesh(list.length), c = G.CITIES[b]; k.x = c.x; k.z = c.z; k.r = 0; list.forEach((p, i) => { k.r = Math.max(k.r, Math.hypot(p[0] - c.x, p[1] - c.z)); k.P.array.set([p[0], heightAt(p[0], p[1]) - 0.3, p[1], p[2] * 13], i * 4); k.V.array.set([5 + (i % 2) * 2, (i * 0.618) % 1], i * 2); }); this.parks.push(k); });
    }
    _mesh(n) {
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-0.5, -1, 0, 0.5, -1, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const P = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), V = new T.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('iPos', P); g.setAttribute('iVar', V); g.instanceCount = n;
      const m = new T.Mesh(g, this.mat); m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); return { m, P, V };
    }
    // squares that come into reach replace the ones left behind; a few a frame, or all at once after a jump
    update(cam) {
      const on = cam.y - Math.max(0, this.heightAt(cam.x, cam.z)) < this.far.value; for (let i = 0; i < this.parks.length; i++) { const k = this.parks[i]; k.m.visible = on && Math.hypot(cam.x - k.x, cam.z - k.z) < k.r + this.far.value; } this.roam.m.visible = on && this.live > 0; if (!on) return;
      const cx = Math.floor(cam.x / CELL - GRID / 2 + 0.5), cz = Math.floor(cam.z / CELL - GRID / 2 + 0.5); if (cx === this.cx && cz === this.cz && !this.todo) return;
      let left = this.cx === undefined || Math.abs(cx - this.cx) > 3 || Math.abs(cz - this.cz) > 3 ? 1e9 : 12; this.cx = cx; this.cz = cz; this.todo = false; const { P, V } = this.roam;
      P.clearUpdateRanges(); V.clearUpdateRanges(); let n = 0;
      for (let j = cz; j < cz + GRID; j++) for (let i = cx; i < cx + GRID; i++) {
        const s = ((j % GRID) + GRID) % GRID * GRID + ((i % GRID) + GRID) % GRID; if (this.has[s] === i && this.hasZ[s] === j) continue;
        if (left-- <= 0) { this.todo = true; j = 1e9; break; }
        this.has[s] = i; this.hasZ[s] = j; this._fill(s * PER, i, j); n++; if (n < 40) { P.addUpdateRange(s * PER * 4, PER * 4); V.addUpdateRange(s * PER * 2, PER * 2); }
      }
      if (n >= 40) { P.clearUpdateRanges(); V.clearUpdateRanges(); } if (n) { P.needsUpdate = true; V.needsUpdate = true; this.roam.m.visible = this.live > 0; }
    }
    _fill(o, ci, cj) {
      const rnd = G.rng((Math.imul(ci, 73856093) ^ Math.imul(cj, 19349663)) >>> 0 || 1), A = this.roam.P.array, B = this.roam.V.array, st = CELL / SIDE; let k = o; const end = o + PER;
      for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) { const x = ci * CELL + (i + rnd()) * st, z = cj * CELL + (j + rnd()) * st, q = this.plant(x, z, rnd); if (!q) continue; A[k * 4] = x; A[k * 4 + 1] = this.heightAt(x, z) - 0.6; A[k * 4 + 2] = z; A[k * 4 + 3] = q[0]; B[k * 2] = q[1]; B[k * 2 + 1] = rnd(); k++; }
      const s = o / PER; this.live += k - o - this.count[s]; this.count[s] = k - o; // open desert has no trees at all: then nothing is drawn
      for (; k < end; k++) A[k * 4 + 3] = 0;
    }
  }
  TR.Trees = Trees;
})();
