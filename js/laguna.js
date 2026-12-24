// The look of Haimouni's car: a grey 1998 Renault Laguna hatchback (first generation, face-lifted), 4.51 m long, 1.75 m wide,
// 1.43 m high, nose toward +z, with its cabin, glass, lamps and wheels. js/car.js drives it.
// The bodywork is one surface, wall(u, s): u runs round the plan of the car from the middle of the nose to the middle of the tail,
// s climbs from the sill over the shoulder. Every lamp, strip, vent and shut line is laid on that surface, so it all follows the metal.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, PI = Math.PI, Parts = G.Parts, ID = new T.Matrix4(), lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot;
  const AX = [1.37, -1.30], WR = 0.31, AR = 0.358, DZ = [-0.17, 0.9]; // axles, tyre and arch radius, the driver's door on the left (+x)
  const SEAT = [0.36, 0.04, -0.19], HINGE = [0.86, 0, 0.9], HUB = [0.36, 0.8, 0.25], TILT = 0.42;
  const GREY = 0x84868a, TRIM = 0x1d1f21, BLACK = 0x0a0b0c, CHROME = 0xe6eaec;
  const canvasTex = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

  // a curve through the points that never overshoots them
  function curve(q) {
    const n = q.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((q[i + 1][1] - q[i][1]) / (q[i + 1][0] - q[i][0]));
    for (let i = 0; i < n; i++) m.push(!i ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));
    return (x) => { if (x <= q[0][0]) return q[0][1]; if (x >= q[n - 1][0]) return q[n - 1][1]; let i = 0; while (x > q[i + 1][0]) i++; const h = q[i + 1][0] - q[i][0], t = (x - q[i][0]) / h, a = t * t, b = a * t; return (2 * b - 3 * a + 1) * q[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * q[i + 1][1] + (b - a) * h * m[i + 1]; };
  }
  // loose triangles, each with the number of the part it belongs to, to one smooth-shaded geometry per part. Edges sharper than `deg` stay sharp
  function Soup() {
    const p = [], part = [];
    return {
      tri(k, a, b, c) { p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); part.push(k); },
      quad(k, a, b, c, d) { this.tri(k, a, b, c); this.tri(k, b, d, c); },
      done(count, deg) {
        const n = part.length, fn = new Float32Array(n * 3), at = new Map(), key = (i) => Math.round(p[i] * 5000) + ',' + Math.round(p[i + 1] * 5000) + ',' + Math.round(p[i + 2] * 5000), ks = [], lim = Math.cos(deg * PI / 180), out = Array.from({ length: count }, () => [[], []]);
        for (let f = 0; f < n; f++) { const o = f * 9, ax = p[o + 3] - p[o], ay = p[o + 4] - p[o + 1], az = p[o + 5] - p[o + 2], bx = p[o + 6] - p[o], by = p[o + 7] - p[o + 1], bz = p[o + 8] - p[o + 2]; fn[f * 3] = ay * bz - az * by; fn[f * 3 + 1] = az * bx - ax * bz; fn[f * 3 + 2] = ax * by - ay * bx;
          for (let c = 0; c < 3; c++) { const k = key(o + c * 3); ks.push(k); const l = at.get(k); if (l) l.push(f); else at.set(k, [f]); } }
        for (let f = 0; f < n; f++) { const x = fn[f * 3], y = fn[f * 3 + 1], z = fn[f * 3 + 2], l = hyp(x, y, z), g = out[part[f]]; if (l < 1e-9 || part[f] < 0) continue;
          for (let c = 0; c < 3; c++) { let a = 0, b = 0, d = 0; for (const e of at.get(ks[f * 3 + c])) { const u = fn[e * 3], v = fn[e * 3 + 1], w = fn[e * 3 + 2], q = hyp(u, v, w); if (q > 1e-9 && (u * x + v * y + w * z) / (q * l) > lim) { a += u; b += v; d += w; } } const r = hyp(a, b, d) || 1, o = f * 9 + c * 3; g[0].push(p[o], p[o + 1], p[o + 2]); g[1].push(a / r, b / r, d / r); } }
        return out.map((g) => { const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(g[0], 3)); e.setAttribute('normal', new T.Float32BufferAttribute(g[1], 3)); return e; });
      }
    };
  }
  // a box with rounded edges
  function rbox(w, h, d, r) {
    const g = new T.BoxGeometry(2, 2, 2, 5, 5, 5), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2], v = [0, 0, 0], q = [0, 0, 0]; r = Math.min(r, H[0], H[1], H[2]) * 0.999;
    const m = (t, a) => { const k = Math.round((t + 1) * 2.5), s = k < 3 ? -1 : 1, e = k < 3 ? k : 5 - k; return s * (a - r + r * [1, 0.42, 0][e]); };
    for (let i = 0; i < P.count; i++) { let l = 0; for (let k = 0; k < 3; k++) { const a = m(P.getComponent(i, k), H[k]); v[k] = clamp(a, r - H[k], H[k] - r); q[k] = a - v[k]; l += q[k] * q[k]; } l = Math.sqrt(l) || 1; P.setXYZ(i, v[0] + q[0] / l * r, v[1] + q[1] / l * r, v[2] + q[2] / l * r); N.setXYZ(i, q[0] / l, q[1] / l, q[2] / l); }
    return g;
  }

  // ---------- the lower body
  const OUT = (function () { // the widest outline in plan, half of it, by arc length
    const q = [[0, 2.262], [0.25, 2.252], [0.47, 2.214], [0.64, 2.135], [0.757, 2.0], [0.82, 1.8], [0.853, 1.5], [0.868, 1.0], [0.875, 0.3], [0.875, -0.4], [0.870, -1.0], [0.856, -1.5], [0.828, -1.85], [0.785, -2.04], [0.69, -2.165], [0.5, -2.225], [0.25, -2.244], [0, -2.249]];
    const c = new T.CatmullRomCurve3([[-0.25, 2.252]].concat(q, [[-0.25, -2.244]]).map((e) => new V3(e[0], 0, e[1])), false, 'centripetal'), n = 1900, a = 1 / (q.length + 1), pts = []; let L = 0;
    for (let i = 0; i <= n; i++) { const e = c.getPoint(a + (1 - 2 * a) * i / n); if (i) L += hyp(e.x - pts[i - 1][0], e.z - pts[i - 1][1]); pts.push([e.x, e.z, L]); }
    const at = (u) => { u = clamp(u, 0, L); let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][2] <= u) lo = m; else hi = m; } const A = pts[lo], B = pts[hi], t = (u - A[2]) / (B[2] - A[2] || 1), P = pts[Math.max(0, lo - 4)], Q = pts[Math.min(n, hi + 4)], l = hyp(Q[0] - P[0], Q[1] - P[1]); return [lerp(A[0], B[0], t), lerp(A[1], B[1], t), -(Q[1] - P[1]) / l, (Q[0] - P[0]) / l]; };
    return { L, at, z(z) { let i = 1; while (i < n && pts[i][1] > z) i++; const A = pts[i - 1], B = pts[i]; return lerp(A[2], B[2], clamp((z - A[1]) / (B[1] - A[1] || 1), 0, 1)); }, x(x, end) { let i = 1; if (end > 0) { while (i < n && pts[i][0] < x) i++; return pts[i][2]; } i = n - 1; while (i > 0 && pts[i][0] < x) i--; return pts[i][2]; } };
  })();
  const spine = curve([[-2.2, 0.995], [-2.08, 1.018], [-1.9, 1.02], [-1.3, 0.985], [0, 0.958], [0.9, 0.955], [1.1, 0.945], [1.4, 0.905], [1.7, 0.85], [1.93, 0.793], [2.08, 0.742], [2.2, 0.69]]);
  // bonnet, window sills and tail from above, with the two creases of the bonnet that run together toward the badge
  function deck(x, z) { const a = Math.abs(x), e = G.smoothstep(1.0, 1.25, z), r = (a - lerp(0.56, 0.2, clamp((z - 1.0) / 1.1, 0, 1))) / 0.05; return spine(z) - (z < -1.6 ? 0.035 : 0.05) * x * x / 0.64 - e * 0.02 * a * a * a + e * 0.007 * (r > 0 ? Math.exp(-r * r) : 1 / (1 + r * r * 0.15)); }
  // heights of the feature rows at the nose, the sides and the tail, and how far each lies inside the widest outline:
  // 0 lower edge, 1 sill, 2-3 rubbing strip, 4 top of the bumper, 5-6 lamps, 7 where the shoulder begins to turn over
  const KF = [0.185, 0.25, 0.465, 0.535, 0.572, 0.59, 0.71, 0.76], KS = [0.185, 0.272, 0.50, 0.56, 0.60, 0.65, 0.77, 0.87], KR = [0.27, 0.32, 0.55, 0.612, 0.652, 0.70, 0.885, 0.94];
  const IF = curve([[0.185, 0.075], [0.25, 0.038], [0.36, 0.012], [0.465, 0], [0.535, 0.002], [0.572, 0.016], [0.59, 0.045], [0.71, 0.10], [0.76, 0.128]]), IS = curve([[0.185, 0.06], [0.272, 0.036], [0.4, 0.012], [0.53, 0.001], [0.62, 0.001], [0.74, 0.008], [0.87, 0.024]]), IR = curve([[0.27, 0.075], [0.32, 0.042], [0.45, 0.01], [0.55, 0], [0.612, 0.001], [0.645, 0.01], [0.665, 0.03], [0.70, 0.043], [0.885, 0.072], [0.94, 0.088]]);
  const arch = (z) => { let y = 0; AX.forEach((a) => { const d = Math.abs(z - a); if (d < AR + 1e-6) y = Math.max(y, WR + Math.sqrt(Math.max(0, AR * AR - d * d))); }); return y; };
  function wall(u, s, open) { // open: keep clear of the wheel arches
    const o = OUT.at(u), f = o[3] > 0 ? o[3] * o[3] : 0, r = o[3] < 0 ? o[3] * o[3] : 0, e = 1 - f - r, k = Math.min(6, Math.floor(s)), t = Math.min(1, s - k), ax = Math.abs(o[0]);
    const back = G.smoothstep(-0.6, -1.6, o[1]), ks = (i) => KS[i] + (i < 2 ? (i ? 0.03 : 0.065) * G.smoothstep(-1.5, -1.8, o[1]) : i === 5 ? 0.05 * back : i === 6 ? lerp(-0.035 * G.smoothstep(1.3, 2, o[1]), 0.115, back) : i === 7 ? 0.05 * back : 0), kf = (i) => KF[i] + (i === 5 ? 0.02 * (1 - G.smoothstep(0.3, 0.62, ax)) : i === 6 ? -0.036 * (1 - G.smoothstep(0.3, 0.68, ax)) : 0);
    const yf = lerp(kf(k), kf(k + 1), t), ys = lerp(ks(k), ks(k + 1), t), yr = lerp(KR[k], KR[k + 1], t), R = 0.075 * f + 0.045 * e + 0.055 * r;
    let I = f * IF(yf) + e * IS(ys) + r * IR(yr), y = f * yf + e * ys + r * yr;
    if (s > 6) { const top = I = f * IF(lerp(KF[6], KF[7], Math.min(1, s - 6))) + e * IS(ys) + r * IR(yr), I7 = f * IF(9) + e * IS(9) + r * IR(9), y7 = deck(o[0] - o[2] * (I7 + R), o[1] - o[3] * (I7 + R)) - R * (1 - 0.35 * f), y6 = f * kf(6) + e * ks(6) + r * KR[6];
      if (s <= 7) y = lerp(y6, y7, t); else { const a = (s - 7) * PI / 2; I = I7 + R * (1 - Math.cos(a)); y = lerp(y7, deck(o[0] - o[2] * I, o[1] - o[3] * I), Math.sin(a)); } }
    if (open) y = Math.max(y, open === 2 ? 0 : arch(o[1]));
    if (e > 0.5) AX.forEach((a) => { const d = hyp(o[1] - a, y - WR) - AR; if (d > -0.05 && d < 0.2) I -= 0.010 * G.smoothstep(0.5, 0.9, e) * Math.exp(-d * d / 0.0034); }); // lips of the arches
    return [o[0] - o[2] * I, y, o[1] - o[3] * I];
  }
  // the same surface by height: find the row
  function wallY(u, y) { let a = 0, b = 8; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (wall(u, m)[1] < y) a = m; else b = m; } return wall(u, a); }
  const withN = (f) => (a, b, lift) => { const e = 0.004, p = f(a, b), q0 = f(a + e, b), q = hyp(q0[0] - p[0], q0[1] - p[1], q0[2] - p[2]) > 0.001 ? q0 : f(a - e, b), r = f(a, b + e), x = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], y = [r[0] - p[0], r[1] - p[1], r[2] - p[2]]; let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = (hyp(...n) || 1) * (n[0] * p[0] + n[1] * (p[1] - 0.45) + n[2] * (p[2] - clamp(p[2], -1.2, 1.2)) < 0 ? -1 : 1); n = n.map((v) => v / l); return { p: [p[0] + n[0] * (lift || 0), p[1] + n[1] * (lift || 0), p[2] + n[2] * (lift || 0)], n }; };
  // three ways to name a place on it, all with the height second: across the nose, along the flank, across the tail. The side is the sign of x or of `sd`
  const mir = (p, s) => (s < 0 ? [-p[0], p[1], p[2]] : p);
  const nose = withN((x, y) => mir(wallY(OUT.x(Math.abs(x), 1) - 0, y), x)), tail = withN((x, y) => mir(wallY(OUT.x(Math.abs(x), -1), y), x)), round = (sd) => withN((u, y) => mir(wallY(u, y), sd)), flank = (sd) => withN((z, y) => mir(wallY(OUT.z(z), y), sd));
  const above = withN((x, z) => [x, deck(x, z), z]);

  // ---------- the greenhouse: q climbs from the sills to the roof, g runs 0-1 windscreen, 1-2 its corner, 2-3 side windows, 3-4 corner, 4-5 tailgate
  const roofline = curve([[-1.4, 1.32], [-1.2, 1.366], [-0.9, 1.405], [-0.4, 1.428], [-0.1, 1.428], [0.15, 1.412], [0.32, 1.385], [0.5, 1.34]]), roof = (x, z) => roofline(z) - 0.045 * x * x / 0.34;
  function plan(g, q) {
    const X = 0.778 - 0.15 * q - 0.045 * q * q, zf = 1.13 - 0.83 * q + 0.025 * Math.sin(PI * q), zr = -1.985 + 0.81 * q - 0.05 * Math.sin(PI * q), Xf = X - 0.012, Xr = X - 0.075, a = Xf - 0.055, b = Xr - 0.12, bz = (p0, p1, p2, t) => { const s = 1 - t; return [s * s * p0[0] + 2 * s * t * p1[0] + t * t * p2[0], s * s * p0[1] + 2 * s * t * p1[1] + t * t * p2[1]]; };
    const F0 = [a, zf - 0.16], F1 = [Xf, zf - 0.16 - 0.32 / a * 0.055], F2 = [Xf, F1[1] - 0.08], R0 = [b, zr + 0.10], R1 = [Xr, zr + 0.10 + 0.2 / b * 0.12], R2 = [Xr, R1[1] + 0.12];
    if (g <= 1) return [a * g, zf - 0.16 * g * g]; if (g < 2) return bz(F0, F1, F2, g - 1); if (g <= 3) { const v = g - 2; return [Xf + 0.022 * Math.sin(PI * Math.min(1, v * 1.25)) * (1 - v) - (Xf - Xr) * v * v, lerp(F2[1], R2[1], v)]; } if (g < 4) return bz(R2, R1, R0, g - 3); return [b * (5 - g), zr + 0.10 * (5 - g) * (5 - g)];
  }
  function pane(g, q) { const a = plan(g, 0), b = plan(g, 1), p = plan(g, q); return [p[0], lerp(deck(a[0], a[1]) - 0.014, roof(b[0], b[1]) - 0.03, q), p[1]]; }
  const sideAt = (z) => { let a = 2, b = 3; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (plan(m, 0)[1] > z) a = m; else b = m; } return a; };

  // ---------- laying things on a surface f(a, b, lift) -> { p, n }
  const sheet = (parts, hex, f, a0, a1, b0, b1, na, nb, lift, uv) => { // b0, b1 and lift may be functions of the way across
    const F = (v, t, s) => (typeof v === 'function' ? v(t, s) : v || 0), P = [], S = Soup(), U = []; for (let j = 0; j <= nb; j++) for (let i = 0; i <= na; i++) { const t = i / na, s = j / nb; P.push(f(lerp(a0, a1, t), lerp(F(b0, t), F(b1, t), s), F(lift, t, s))); }
    const c = (na + 1) * (nb >> 1) + (na >> 1), A = P[c].p, B = P[c + 1].p, C = P[c + na + 1].p, N = P[c].n, flip = ((B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1])) * N[0] + ((B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2])) * N[1] + ((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) * N[2] < 0;
    const p = [], n = [], ix = []; P.forEach((q, i) => { p.push(...q.p); U.push((i % (na + 1)) / na, Math.floor(i / (na + 1)) / nb); }); for (let j = 0; j < nb; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + 1, d = a + na + 1, e = d + 1; ix.push(...(flip ? [a, d, b, b, d, e] : [a, b, d, b, e, d])); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(ix); g.computeVertexNormals(); parts.add(g, ID, hex); };
  // a ribbon along a path on the surface: flat for a shut line, domed (`rise`) for a moulding
  const ribbon = (parts, hex, f, path, w, lift, rise, step) => {
    const q = []; path.forEach((e, i) => { if (!i) return q.push(e); const o = path[i - 1], n = Math.max(1, Math.ceil(hyp(e[0] - o[0], e[1] - o[1]) / (step || 0.05))); for (let k = 1; k <= n; k++) q.push([lerp(o[0], e[0], k / n), lerp(o[1], e[1], k / n)]); });
    const P = q.map((e) => f(e[0], e[1], lift)), m = rise ? 6 : 1, p = [], ix = [], loop = hyp(q[0][0] - q[q.length - 1][0], q[0][1] - q[q.length - 1][1]) < 1e-6;
    P.forEach((e, i) => { const l = P.length, A = P[i ? i - 1 : loop ? l - 2 : 0].p, B = P[i < l - 1 ? i + 1 : loop ? 1 : l - 1].p, t = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], n = e.n; let c = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]]; const r = hyp(...c) || 1; for (let k = 0; k <= m; k++) { const a = rise ? -Math.cos(PI * k / m) : k * 2 - 1, h = rise ? Math.sin(PI * k / m) * rise : 0; p.push(e.p[0] + c[0] / r * a * w / 2 + n[0] * h, e.p[1] + c[1] / r * a * w / 2 + n[1] * h, e.p[2] + c[2] / r * a * w / 2 + n[2] * h); }
      if (i) for (let k = 0; k < m; k++) { const a = (i - 1) * (m + 1) + k, b = a + 1, d = a + m + 1, h = d + 1; ix.push(a, d, b, b, d, h); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); parts.add(g, ID, hex); };
  const oval = (x, y, a, b, n) => { const q = []; for (let i = 0; i <= (n || 24); i++) { const t = i / (n || 24) * PI * 2; q.push([x + Math.cos(t) * a, y + Math.sin(t) * b]); } return q; };
  // a filled disc on the surface
  const disc = (parts, hex, f, x, y, a, b, lift, dome) => { const S = Soup(), n = 28, R = [0, 0.35, 0.7, 0.92, 1], at = (r, t) => { const q = f(x + Math.cos(t) * a * r, y + Math.sin(t) * b * r, lift + (dome || 0) * (1 - r * r)); return q.p; }, N = f(x, y).n; for (let k = 0; k < 4; k++) for (let i = 0; i < n; i++) { const t0 = i / n * 2 * PI, t1 = (i + 1) / n * 2 * PI, A = at(R[k], t0), B = at(R[k], t1), C = at(R[k + 1], t0), D = at(R[k + 1], t1), c = ((D[1] - A[1]) * (C[2] - A[2]) - (D[2] - A[2]) * (C[1] - A[1])) * N[0] + ((D[2] - A[2]) * (C[0] - A[0]) - (D[0] - A[0]) * (C[2] - A[2])) * N[1] + ((D[0] - A[0]) * (C[1] - A[1]) - (D[1] - A[1]) * (C[0] - A[0])) * N[2]; if (c > 0) S.quad(0, A, B, C, D); else S.quad(0, B, A, D, C); } parts.add(S.done(1, 60)[0], ID, hex); };

  // ---------- wheels: a tyre with grooves, a seven-spoke alloy, brake disc and calliper
  function wheelGeo() {
    const tyre = new Parts(), rim = new Parts(), Q = new T.Matrix4().makeRotationZ(-PI / 2), prof = [[0.197, 0.078], [0.206, 0.093], [0.222, 0.098], [0.226, 0.0995], [0.245, 0.1005], [0.27, 0.0995], [0.274, 0.098], [0.29, 0.094], [0.301, 0.086], [0.307, 0.074], [0.3095, 0.062]]; [0.045, 0.015].forEach((x) => prof.push([0.31, x + 0.005], [0.303, x + 0.004], [0.303, x - 0.004], [0.31, x - 0.005]));
    const pts = prof.concat(prof.slice().reverse().map((q) => [q[0], -q[1]])).map((q) => new T.Vector2(q[0], q[1])).reverse(); const S = Soup(), n = 64, at = (p, i) => [p.y, Math.cos(i / n * 2 * PI) * p.x, Math.sin(i / n * 2 * PI) * p.x];
    for (let k = 0; k < pts.length - 1; k++) for (let i = 0; i < n; i++) S.quad(0, at(pts[k], i), at(pts[k], i + 1), at(pts[k + 1], i), at(pts[k + 1], i + 1)); tyre.add(S.done(1, 50)[0], ID, 0x141516);
    const B = Soup(), bar = [[0.150, -0.09], [0.190, -0.085], [0.180, 0.03], [0.184, 0.07], [0.192, 0.082], [0.2, 0.087], [0.2035, 0.083], [0.2, 0.074]].map((q) => new T.Vector2(q[0], q[1])); for (let k = 0; k < bar.length - 1; k++) for (let i = 0; i < n; i++) B.quad(0, at(bar[k], i), at(bar[k + 1], i), at(bar[k], i + 1), at(bar[k + 1], i + 1)); rim.add(B.done(1, 50)[0], ID, 0xb9bec2);
    // the face: hub, seven spokes that widen into both ends, and the outer ring; openings between them with walls as deep as the metal
    const F = Soup(), NS = 7, RR = [0, 0.03, 0.055, 0.07, 0.078, 0.084, 0.091, 0.1, 0.112, 0.124, 0.136, 0.146, 0.154, 0.16, 0.164, 0.17, 0.18, 0.187], half = (r) => 0.0125 + 0.013 * Math.pow(clamp((0.105 - r) / 0.035, 0, 1), 2) + 0.012 * Math.pow(clamp((r - 0.14) / 0.026, 0, 1), 2), A7 = PI / NS, under = (r) => lerp(0.032, 0.046, (r - 0.078) / 0.086), crown = curve([[0, 0.052], [0.055, 0.055], [0.078, 0.060], [0.13, 0.070], [0.17, 0.0735], [0.187, 0.072]]);
    const spot = (r, k, t, z) => { const w = Math.min(half(clamp(r, 0.07, 0.17)) / Math.max(r, 0.07), A7 * 0.98), a = 2 * A7 * k + (Math.abs(t) <= 1 ? w * t : Math.sign(t) * lerp(w, A7, Math.abs(t) - 1)), round = r > 0.07 && r < 0.172 ? 0.006 * Math.pow(Math.min(1, Math.abs(t)), 4) : 0; return [z === undefined ? crown(r) - round : z, Math.cos(a) * r, Math.sin(a) * r]; }, TT = [-2, -1.66, -1.33, -1, -0.7, 0, 0.7, 1, 1.33, 1.66, 2];
    for (let k = 0; k < NS; k++) for (let i = 0; i < RR.length - 1; i++) { const r0 = RR[i], r1 = RR[i + 1], open = i >= 4 && i < 14; for (let j = 0; j < TT.length - 1; j++) { const t0 = TT[j], t1 = TT[j + 1], gapHere = open && (j < 3 || j > 6); if (!gapHere) F.quad(0, spot(r0, k, t0), spot(r1, k, t0), spot(r0, k, t1), spot(r1, k, t1)); else if (i === 4) F.quad(0, spot(r0, k, t0), spot(r0, k, t1), spot(r0, k, t0, under(r0)), spot(r0, k, t1, under(r0))); if (gapHere && i === 13) F.quad(0, spot(r1, k, t0, under(r1)), spot(r1, k, t1, under(r1)), spot(r1, k, t0), spot(r1, k, t1)); }
      if (open) [-1, 1].forEach((t) => { const q = [spot(r0, k, t), spot(r1, k, t), spot(r0, k, t, under(r0)), spot(r1, k, t, under(r1))]; if (t < 0) F.quad(0, q[0], q[2], q[1], q[3]); else F.quad(0, q[0], q[1], q[2], q[3]); }); }
    rim.add(F.done(1, 42)[0], ID, 0xc9cdd0);
    const CY = new T.CylinderGeometry(1, 1, 1, 40), disk = (hex, x, r, h) => rim.at(CY, hex, x, 0, 0, r, h, r, 0, 0, PI / 2); disk(0x6f7274, -0.005, 0.13, 0.02); disk(0x3a3c3e, 0.012, 0.07, 0.03); disk(0xaeb3b7, 0.054, 0.030, 0.010); disk(0x2a2c2e, 0.0595, 0.024, 0.002); disk(0x0d0e0f, -0.07, 0.185, 0.01);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.4; rim.at(CY, 0x6c7175, 0.053, Math.sin(a) * 0.045, Math.cos(a) * 0.045, 0.008, 0.012, 0.008, 0, 0, PI / 2); } rim.box(CHROME, 0.061, 0, 0, 0.002, 0.018, 0.018, PI / 4);
    return { tyre, rim };
  }

  // ---------- seats, dashboard, console and door cards
  function cabin(m, soft, door, dSoft) {
    const CLOTH = 0x3d4149, INLAY = 0x555b66, SIDE = 0x2b2d32, DASH = 0x202224, CARD = 0x2f3135, CYL = new T.CylinderGeometry(1, 1, 1, 24), R = (p, hex, x, y, z, w, h, d, r, rx, ry, rz) => p.at(rbox(w, h, d, r), hex, x, y, z, 1, 1, 1, rx, ry, rz);
    soft.box(0x18191b, 0, 0.405, -0.25, 1.5, 0.02, 2.4); soft.box(0x121314, 0, 0.62, 0.985, 1.5, 0.55, 0.02); [-1, 1].forEach((e) => soft.box(0x121314, e * 0.795, 0.6, 0.925, 0.03, 0.58, 0.14));
    [-1, 1].forEach((s) => {
      const x = s * 0.36;
      R(soft, CLOTH, x, 0.49, -0.23, 0.36, 0.14, 0.5, 0.05, -0.1); R(soft, INLAY, x, 0.505, -0.23, 0.26, 0.13, 0.46, 0.05, -0.1); [-1, 1].forEach((e) => { R(soft, SIDE, x + e * 0.205, 0.515, -0.24, 0.1, 0.16, 0.5, 0.045, -0.1); R(soft, SIDE, x + e * 0.2, 0.80, -0.54, 0.095, 0.48, 0.17, 0.045, -0.2, -e * 0.25); });
      R(soft, CLOTH, x, 0.82, -0.57, 0.38, 0.62, 0.13, 0.06, -0.2); R(soft, INLAY, x, 0.79, -0.552, 0.25, 0.5, 0.12, 0.05, -0.2); R(soft, SIDE, x, 1.195, -0.655, 0.25, 0.16, 0.1, 0.045, -0.15); [-0.05, 0.05].forEach((e) => m.at(CYL, 0x9a9da0, x + e, 1.115, -0.64, 0.006, 0.1, 0.006, -0.15)); m.box(0x15161a, x + s * 0.2, 0.43, -0.24, 0.03, 0.04, 0.5);
      R(soft, CARD, s * 0.808, 0.6, -0.72, 0.035, 0.56, 0.98, 0.015);
      const p = s < 0 ? m : door, q = s < 0 ? soft : dSoft; R(q, CARD, s * 0.808, 0.6, 0.365, 0.035, 0.56, 1.03, 0.015); R(q, INLAY, s * 0.79, 0.72, 0.3, 0.02, 0.15, 0.7, 0.01); R(q, SIDE, s * 0.768, 0.655, 0.22, 0.07, 0.06, 0.52, 0.025); R(q, SIDE, s * 0.785, 0.42, 0.32, 0.05, 0.13, 0.7, 0.02);
      R(p, 0xaab0b4, s * 0.782, 0.80, 0.56, 0.016, 0.025, 0.1, 0.007); p.at(CYL, 0x0f1011, s * 0.788, 0.47, 0.66, 0.085, 0.014, 0.085, 0, 0, PI / 2); p.at(CYL, 0x2a2c2e, s * 0.788, 0.47, 0.66, 0.07, 0.02, 0.07, 0, 0, PI / 2);
      m.limb(0x202226, [s * 0.60, 1.28, -0.3], [s * 0.66, 0.5, -0.38], 0.014, 0.014); // belts
    });
    [-1, 1].forEach((s) => { R(soft, CLOTH, s * 0.34, 0.5, -1.05, 0.67, 0.17, 0.48, 0.06, -0.08); R(soft, INLAY, s * 0.36, 0.515, -1.04, 0.44, 0.155, 0.45, 0.05, -0.08); R(soft, CLOTH, s * 0.34, 0.79, -1.33, 0.67, 0.52, 0.14, 0.06, -0.25); R(soft, INLAY, s * 0.36, 0.78, -1.315, 0.44, 0.42, 0.135, 0.05, -0.25); R(soft, SIDE, s * 0.36, 1.05, -1.42, 0.26, 0.11, 0.08, 0.035, -0.2); }); soft.box(0x1c1d20, 0, 0.965, -1.6, 1.34, 0.02, 0.42);
    // dashboard: one curved section drawn right across, with a hood over the dials
    const sec = (q, w) => { const s = new T.Shape(); q.forEach((e, i) => (i === 0 ? s.moveTo(-e[0], e[1]) : e.length === 4 ? s.quadraticCurveTo(-e[2], e[3], -e[0], e[1]) : s.lineTo(-e[0], e[1]))); return new T.ExtrudeGeometry(s, { depth: w - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, curveSegments: 10 }); };
    const put = (g, hex, x) => soft.at(g, hex, x, 0, 0, 1, 1, 1, 0, PI / 2, 0), W2 = 1.44;
    put(sec([[0.98, 0.875], [0.98, 0.55], [0.74, 0.55], [0.69, 0.72, 0.70, 0.62], [0.66, 0.85, 0.685, 0.79], [0.69, 0.935, 0.625, 0.93]], W2), DASH, -W2 / 2 + 0.01);
    put(sec([[0.86, 0.92], [0.61, 0.90], [0.56, 0.945, 0.545, 0.935], [0.66, 0.982, 0.59, 0.978], [0.86, 0.93, 0.76, 0.975]], 0.46), 0x1b1d1f, HUB[0] - 0.22);
    [-1, 1].forEach((s) => R(soft, 0x1b1d1f, HUB[0] + s * 0.205, 0.875, 0.635, 0.03, 0.15, 0.14, 0.012, 0.3));
    R(soft, 0x26282b, 0, 0.735, 0.635, 0.29, 0.36, 0.12, 0.03, 0.18); R(m, 0x08090a, 0, 0.79, 0.578, 0.2, 0.055, 0.012, 0.005, 0.18); m.box(0x5fe08a, 0.03, 0.795, 0.571, 0.07, 0.016, 0.002, 0.18); [-0.085, 0.085].forEach((x) => m.at(CYL, 0x2a2c2e, x, 0.79, 0.568, 0.012, 0.014, 0.012, PI / 2 + 0.18));
    [-0.09, 0, 0.09].forEach((x) => { m.at(CYL, 0x101113, x, 0.695, 0.59, 0.027, 0.022, 0.027, PI / 2 + 0.18); m.box(0xd0d4d6, x, 0.712, 0.576, 0.003, 0.014, 0.004, 0.18); });
    [-0.075, 0.075, -0.63, 0.63].forEach((x) => { const y = 0.875, z = Math.abs(x) > 0.5 ? 0.652 : 0.592; R(m, 0x0c0d0e, x, y, z, 0.125, 0.06, 0.03, 0.012, 0.15); for (let k = -1; k < 2; k++) m.box(0x2c2f32, x, y + k * 0.016, z - 0.016, 0.105, 0.004, 0.006, 0.15); });
    R(soft, 0x292b2e, -0.42, 0.71, 0.66, 0.44, 0.17, 0.06, 0.025, 0.22); R(m, 0x0e0f10, -0.42, 0.775, 0.625, 0.09, 0.016, 0.012, 0.004, 0.22); // glove box
    R(soft, 0x26282b, 0, 0.47, 0.12, 0.2, 0.17, 1.0, 0.035); R(soft, 0x1a1b1d, 0, 0.555, 0.26, 0.13, 0.02, 0.2, 0.008); m.at(new T.ConeGeometry(0.045, 0.09, 16), 0x141517, 0, 0.6, 0.235, 1, 1, 1); m.limb(0x9a9da0, [0, 0.6, 0.23], [0, 0.68, 0.2], 0.007, 0.007); m.at(new T.SphereGeometry(1, 16, 12), 0x101113, 0, 0.7, 0.193, 0.025, 0.034, 0.027);
    R(soft, 0x17181a, 0, 0.585, -0.14, 0.035, 0.035, 0.24, 0.015, -0.2); R(soft, SIDE, 0, 0.6, -0.34, 0.16, 0.12, 0.26, 0.03);
    R(m, 0x141517, 0, 1.29, 0.27, 0.23, 0.065, 0.03, 0.02); m.limb(0x141517, [0, 1.32, 0.285], [0, 1.37, 0.32], 0.008, 0.012); [-1, 1].forEach((s) => R(soft, 0xb5b0a4, s * 0.31, 1.345, 0.13, 0.34, 0.016, 0.13, 0.008, 0.18));
    m.limb(0x17181a, [HUB[0], 0.79, 0.28], [HUB[0], 0.70, 0.68], 0.036, 0.05); [-1, 1].forEach((s) => m.limb(0x101113, [HUB[0] + s * 0.03, 0.785, 0.31], [HUB[0] + s * 0.17, 0.82, 0.31], 0.007, 0.01)); [-0.09, 0, 0.09].forEach((x) => R(m, 0x0c0d0f, HUB[0] + x, 0.5, 0.72, 0.06, 0.075, 0.02, 0.008, 0.5));
  }

  function build(env) {
    const N = {}; ['paint', 'dark', 'soft', 'gap', 'gloss', 'chrome', 'glass', 'lens', 'front', 'rear', 'dPaint', 'dDark', 'dSoft', 'dGap', 'dGloss', 'dGlass'].forEach((k) => { N[k] = new Parts(); });
    const { paint, dark, gap, gloss, chrome, front, rear, dPaint, dDark, dGap } = N, both = (f) => [1, -1].forEach(f);
    // ---- the shell. Lines across the car: evenly spaced, and exactly on every edge that matters
    const LF = [OUT.x(0.335, 1), OUT.z(1.90)], LR = [OUT.x(0.405, -1), OUT.z(-1.93)], GR_ = [OUT.x(0.085, 1), OUT.x(0.295, 1)], UD = [OUT.z(DZ[1]), OUT.z(DZ[0])], CAB = [OUT.z(0.98), OUT.z(-1.90)];
    const us = [0, OUT.L].concat(LF, LR, GR_, UD), fill = (a, b, d) => { const n = Math.ceil((b - a) / d); for (let i = 1; i < n; i++) us.push(lerp(a, b, i / n)); };
    fill(0, OUT.z(1.76), 0.035); fill(OUT.z(1.0), OUT.z(-0.93), 0.08); fill(OUT.z(-1.67), OUT.L, 0.035); AX.forEach((a) => { [0.02, 0.045, 0.075, 0.11, 0.15].forEach((d) => us.push(OUT.z(a + AR + d), OUT.z(a - AR - d))); for (let i = 0; i <= 26; i++) us.push(OUT.z(a + AR * Math.cos(PI * i / 26))); }); us.sort((a, b) => a - b);
    const cols = []; us.forEach((u) => { if (cols.length && u - cols[cols.length - 1].u < 0.0015) return; const z = OUT.at(u)[1], e = AX.some((a) => Math.abs(Math.abs(z - a) - AR) < 0.002); if (e && AX.some((a) => Math.abs(z - a - AR) < 0.002)) cols.push({ u, open: 2 }); cols.push({ u, open: 1 }); if (e && AX.some((a) => Math.abs(z - a + AR) < 0.002)) cols.push({ u, open: 2 }); });
    CAB.forEach((c, k) => { let i = 0; while (cols[i].u < c) i++; const u = cols[i].u; cols.splice(i, 0, { u, open: 1, cab: !k ? 0 : 1 }); cols[i + 1].cab = !k ? 1 : 0; cols[i].end = true; });
    const SS = [0, 0.5, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.33, 2.66, 3, 3.33, 3.66, 4, 4.25, 4.5, 4.75, 5, 5.2, 5.4, 5.6, 5.8, 6, 6.33, 6.66, 7, 7.2, 7.4, 7.6, 7.8, 8], TV = [0.06, 0.15, 0.28, 0.42, 0.56, 0.7, 0.85, 1], body = Soup(), uF = OUT.z(0.98), uB = OUT.z(-1.90);
    const inCab = (c) => (c.cab !== undefined ? c.cab === 1 : c.u > uF && c.u < uB);
    const lines = cols.map((c) => { const r = SS.map((s) => wall(c.u, s, c.open)), E = r[r.length - 1]; let tx = 0, tz; if (inCab(c)) { const g = plan(sideAt(clamp(E[2], -1.7, 0.84)), 0); tx = Math.min(E[0] - 0.012, g[0] - 0.02); tz = E[2]; } else if (c.u < (uF + uB) / 2) tz = lerp(2.055, 0.98, Math.min(1, c.u / uF)); else tz = lerp(-2.08, -1.9, Math.min(1, (OUT.L - c.u) / (OUT.L - uB))); TV.forEach((v) => { const x = lerp(E[0], tx, v), z = lerp(E[2], tz, v); r.push([x, deck(x, z), z]); }); return r; });
    const nW = SS.length - 1, lastRow = SS.length + TV.length - 1, mid = (i) => (cols[i].u + cols[i + 1].u) / 2;
    for (let i = 0; i < cols.length - 1; i++) { const u = mid(i), inD = u > UD[0] && u < UD[1], A = lines[i], B = lines[i + 1]; if (cols[i + 1].u - cols[i].u < 1e-6 && cols[i].end) continue;
      for (let j = 0; j < lastRow; j++) { const s = j < nW ? (SS[j] + SS[j + 1]) / 2 : 9, lamp = s > 5 && s < 6; if (lamp && ((u > LF[0] && u < LF[1]) || (u > LR[0] && u < LR[1]) || (u > GR_[0] && u < GR_[1]))) continue;
        both((sd) => { const a = mir(A[j], sd), b = mir(B[j], sd), c = mir(A[j + 1], sd), d = mir(B[j + 1], sd), k = sd > 0 && inD && s > 1 ? 1 : 0; if (sd > 0) body.quad(k, a, c, b, d); else body.quad(k, a, b, c, d); }); } }
    const shell = body.done(2, 38); paint.add(shell[0], ID, GREY); dPaint.add(shell[1], ID, GREY);
    // ---- pillars, roof and glass
    const gB = sideAt(DZ[0]), gA = sideAt(0.835), gR = sideAt(-1.40), gQ = sideAt(-1.13), gs = [0, 0.2, 0.4, 0.6, 0.8, 0.95, 0.975, 1, 1.25, 1.5, 1.75, 2, gA, gA + 0.012, gB - 0.028, gB - 0.012, gB, gB + 0.012, gB + 0.028, gQ - 0.01, gQ + 0.01, gR - 0.014, gR, 3, 3.2, 3.4, 3.6, 3.8, 4, 4.07, 4.11, 4.3, 4.5, 4.75, 5]; for (let g = gA + 0.06; g < gB - 0.04; g += 0.055) gs.push(g); for (let g = gB + 0.07; g < gQ - 0.03; g += 0.055) gs.push(g); gs.push(gQ + 0.06, lerp(gR, 3, 0.35), lerp(gR, 3, 0.7)); gs.sort((a, b) => a - b);
    const qs = [0, 0.045, 0.075, 0.2, 0.34, 0.48, 0.62, 0.76, 0.885, 0.92, 1], top = Soup(), RV = [0.12, 0.28, 0.45, 0.63, 0.82, 1];
    const drop = (g, q) => (g > gB + 0.05 && g < 3 && q > 0.5 && q < 0.95 ? q - 0.09 * Math.pow(clamp((g - gB - 0.05) / (gR - gB - 0.05), 0, 1), 3) * G.smoothstep(0.5, 0.88, q) : q); // the side windows dip toward the tail
    const ribs = gs.map((g) => { const r = qs.map((q) => pane(g, drop(g, q))), a = pane(g, 0.97), P0 = r[r.length - 1], k = (roof(P0[0], P0[2]) - P0[1]) / (P0[1] - a[1]), P1 = [P0[0] + (P0[0] - a[0]) * k, 0, P0[2] + (P0[2] - a[2]) * k], tz = g <= 2 ? lerp(pane(0, 1)[2] - 0.1, plan(2, 1)[1], g / 2) : g >= 3 ? lerp(pane(5, 1)[2] + 0.1, plan(3, 1)[1], (5 - g) / 2) : P0[2], l = hyp(P1[0], tz - P1[2]) || 1, P2 = [P1[0] - P1[0] / l * 0.05, 0, P1[2] + (tz - P1[2]) / l * 0.05]; P1[1] = roof(P1[0], P1[2]); P2[1] = roof(P2[0], P2[2]);
      for (let i = 1; i <= 4; i++) { const t = i / 4, s = 1 - t; r.push([0, 1, 2].map((e) => s * s * P0[e] + 2 * s * t * P1[e] + t * t * P2[e])); } RV.forEach((v) => { const x = lerp(P2[0], 0, v), z = lerp(P2[2], tz, v); r.push([x, roof(x, z), z]); }); return r; });
    for (let i = 0; i < gs.length - 1; i++) { const g = (gs[i] + gs[i + 1]) / 2, A = ribs[i], B = ribs[i + 1];
      for (let j = 0; j < A.length - 1; j++) { const w = j >= 2 && j < 8, rub = j >= 1 && j < 9; let k = 0; // 0 paint, 1 glass, 2 black surround
        if (g < 0.95 || g > 4.11) k = w ? 1 : rub ? 2 : 0; else if (g < 0.975 || (g > 4.07 && g < 4.11)) k = rub ? 2 : 0; else if (g > gA && g < gR) { const bar = g < gA + 0.012 || g > gR - 0.014 || Math.abs(g - gQ) < 0.01 || Math.abs(g - gB) < 0.028; k = rub ? (w && !bar ? 1 : 2) : 0; }
        both((sd) => { const dr = sd > 0 && g > gA - 0.001 && g < gB && j < 9 ? 3 : 0, a = mir(A[j], sd), b = mir(B[j], sd), c = mir(A[j + 1], sd), d = mir(B[j + 1], sd); if (sd > 0) top.quad(k + dr, a, c, b, d); else top.quad(k + dr, a, b, c, d); }); } }
    const cab = top.done(6, 38), inner = new T.Matrix4().makeScale(0.965, 1, 0.99).setPosition(0, -0.014, 0); paint.add(cab[0], ID, GREY); N.glass.add(cab[1], ID, 0x26332f); gloss.add(cab[2], ID, BLACK); dPaint.add(cab[3], ID, GREY); N.dGlass.add(cab[4], ID, 0x26332f); N.dGloss.add(cab[5], ID, BLACK); N.soft.add(cab[0], inner, 0xb5b0a4); N.dSoft.add(cab[3], inner, 0x2f3135);
    // ---- wheel arches: the edge turned inward, and a dark tub behind it
    AX.forEach((a) => both((sd) => { const S = Soup(), D = Soup(), n = 40, edge = []; for (let i = 0; i <= n; i++) { const end = i === 0 || i === n, t = PI * clamp((i - 1) / (n - 2), 0, 1), z = a + Math.cos(t) * AR, u = OUT.z(z), y = end ? wall(u, 0, 2)[1] + 0.002 : WR + Math.sin(t) * AR; const e = wallY(u, y); edge.push([e[0], y, z]); }
      const off = (e, x, k) => [x, WR + (e[1] - WR) * k, a + (e[2] - a) * k]; for (let i = 0; i < n; i++) { const e = edge[i], f = edge[i + 1], q = (S_, k, A, B, C, E) => (sd > 0 ? S_.quad(k, A, C, B, E) : S_.quad(k, mir(A, -1), mir(B, -1), mir(C, -1), mir(E, -1))); q(S, 0, e, f, off(e, e[0] - 0.018, 0.992), off(f, f[0] - 0.018, 0.992)); q(D, 0, off(e, e[0] - 0.016, 0.992), off(f, f[0] - 0.016, 0.992), off(e, 0.42, 1.03), off(f, 0.42, 1.03)); q(D, 0, off(e, 0.42, 1.03), off(f, 0.42, 1.03), off(e, 0.42, 0), off(f, 0.42, 0)); }
      paint.add(S.done(1, 60)[0], ID, GREY); dark.add(D.done(1, 60)[0], ID, 0x0b0c0d); }));
    dark.box(0x0d0e0f, 0, 0.27, 0.03, 1.56, 0.12, 1.86); dark.box(0x0d0e0f, 0, 0.27, 1.93, 0.9, 0.1, 0.3); dark.box(0x0d0e0f, 0, 0.34, -1.92, 0.9, 0.08, 0.34); dark.box(0x0d0e0f, 0, 0.29, 0, 0.8, 0.1, 3.8);
    // ---- the nose
    const strip = (parts, f, path, w) => ribbon(parts, TRIM, f, path, w, 0.0005, 0.012), LINE = 0x08090a, cut = (parts, f, path, w) => ribbon(parts, LINE, f, path, w || 0.0055, 0.0012), uy = (u, s) => wall(u, s)[1];
    both((sd) => { const R = round(sd), P = [], e = OUT.z(1.76); for (let i = 0; i <= 40; i++) { const u = lerp(0, e, i / 40); P.push([u, (uy(u, 2) + uy(u, 3)) / 2]); } strip(gloss, R, P, 0.062);
      // lamp: a deep housing with two reflectors and an amber indicator behind a clear cover
      const y0 = (t) => uy(lerp(LF[0], LF[1], t), 5), y1 = (t) => uy(lerp(LF[0], LF[1], t), 6), deep = (t) => -0.052 * Math.pow(Math.sin(PI * clamp(0.04 + t * 0.92, 0, 1)), 0.35);
      sheet(chrome, 0x9fa7ac, R, LF[0], LF[1], y0, y1, 26, 5, (t, s) => deep(t) * (s <= 0 || s >= 1 ? 0 : 1)); sheet(N.lens, 0xdfeaf0, R, LF[0], LF[1], y0, y1, 26, 5, 0.0005);
      sheet(gloss, 0xff8a1e, R, lerp(LF[0], LF[1], 0.78), lerp(LF[0], LF[1], 0.985), (t) => y0(0.78 + 0.205 * t) + 0.005, (t) => y1(0.78 + 0.205 * t) - 0.005, 48, 3, (t) => -0.010 + 0.0016 * Math.sin(t * 75));
      const E = []; for (let i = 0; i <= 26; i++) E.push([lerp(LF[0], LF[1], i / 26), y0(i / 26)]); for (let i = 26; i >= 0; i--) E.push([lerp(LF[0], LF[1], i / 26), y1(i / 26)]); E.push(E[0]); ribbon(gloss, 0x0c0d0e, R, E, 0.007, 0.0008);
      [[0.455, 0.036], [0.575, 0.043]].forEach((q) => { const u = OUT.x(q[0], 1), y = (uy(u, 5) + uy(u, 6)) / 2 + 0.002, p = R(u, y, -0.016).p, bowl = new T.LatheGeometry([0.12, 0.35, 0.6, 0.82, 1].map((r) => new T.Vector2(r * q[1], r * r * 0.034 - 0.034)), 24), m = new T.Matrix4().makeRotationX(PI / 2).setPosition(p[0], p[1], p[2]); front.add(bowl, m, 0xeef2f4); front.at(new T.SphereGeometry(1, 12, 8), 0xffffff, p[0], p[1], p[2] - 0.022, 0.010, 0.010, 0.016); chrome.add(new T.TorusGeometry(q[1], 0.0025, 6, 28), new T.Matrix4().setPosition(p[0], p[1], p[2]), CHROME); });
      // grille: a slot each side of the badge with one painted bar
      const g0 = (t) => uy(lerp(GR_[0], GR_[1], t), 5), g1 = (t) => uy(lerp(GR_[0], GR_[1], t), 6); sheet(dark, 0x060707, R, GR_[0], GR_[1], g0, g1, 8, 4, (t, s) => (t <= 0 || t >= 1 || s <= 0 || s >= 1 ? 0 : -0.04)); [0.33, 0.67].forEach((k) => ribbon(paint, GREY, R, [0, 0.25, 0.5, 0.75, 1].map((t) => [lerp(GR_[0], GR_[1], t), lerp(g0(t), g1(t), k)]), 0.010, -0.008, 0.006));
      // round fog lamps
      const f = nose, fx = sd * 0.585; disc(dark, 0x090a0a, f, fx, 0.345, 0.064, 0.064, 0.0015); ribbon(gloss, TRIM, f, oval(fx, 0.345, 0.061, 0.061), 0.013, 0.001, 0.006, 0.02); disc(chrome, 0x59626a, f, fx, 0.345, 0.049, 0.049, 0.003, 0.002); disc(front, 0xf4f6f8, f, fx, 0.345, 0.020, 0.020, 0.005, 0.004); disc(N.lens, 0xe6eef2, f, fx, 0.345, 0.051, 0.051, 0.006, 0.010);
      cut(gap, R, Array.from({ length: 21 }, (_, i) => { const u = lerp(GR_[1], OUT.z(1.74), i / 20); return [u, uy(u, 4.75)]; }).slice(2), 0.005); // between bumper and wing
    });
    { const v0 = 0.232, v1 = 0.352; sheet(dark, 0x070808, nose, -0.44, 0.44, v0, v1, 20, 3, 0.0015); for (let k = 0; k <= 4; k++) ribbon(paint, GREY, nose, [[-0.445, lerp(v0, v1, k / 4)], [0.445, lerp(v0, v1, k / 4)]], k === 0 || k === 4 ? 0.012 : 0.009, 0.001, 0.007); both((s) => ribbon(paint, GREY, nose, [[s * 0.44, v0], [s * 0.44, v1]], 0.012, 0.001, 0.007)); }
    // bonnet, its edge and the scuttle under the windscreen
    both((sd) => { const q = []; for (let i = 0; i <= 24; i++) { const z = lerp(1.0, 2.0, i / 24), x = lerp(0.735, 0.70, i / 24) - 0.06 * Math.pow(i / 24, 6); q.push([sd * x, z]); } for (let i = 1; i <= 16; i++) { const x = lerp(0.64, 0, i / 16); q.push([sd * x, 2.0 + 0.068 * (1 - Math.pow(x / 0.64, 2.4))]); } cut(gap, above, q); });
    sheet(N.soft, 0x121314, above, -0.66, 0.66, (t) => Math.min(0.945, plan(Math.abs(t * 2 - 1) * 0.98, 0)[1] - 0.03), (t) => 1.175 - 0.155 * Math.pow(Math.abs(t * 2 - 1), 2), 24, 2, 0.004); both((s) => { const p = above(s * 0.32, 1.42, 0.004).p; gloss.at(rbox(0.03, 0.01, 0.022, 0.004), TRIM, p[0], p[1], p[2], 1, 1, 1, 0.12); });
    [[0.50, 0.03], [-0.16, -0.62]].forEach((w) => { // wipers lying on the glass
      const on = (x, up) => { const g = clamp(Math.abs(x) / 0.69, 0, 1), p = pane(g, 0.075 + up); return [x, p[1] + 0.016, p[2] + 0.012]; }, a = on(w[0], 0.0), b = on(w[1], 0.05); a[1] -= 0.02; a[2] += 0.03; gloss.limb(0x0b0c0d, a, on(lerp(w[0], w[1], 0.52), 0.045), 0.007, 0.004); const A = on(lerp(w[0], w[1], 0.06), 0.03); gloss.limb(0x0b0c0d, A, on(lerp(w[0], w[1], 0.5), 0.045), 0.004, 0.005); gloss.limb(0x0b0c0d, on(lerp(w[0], w[1], 0.5), 0.045), b, 0.005, 0.004); });
    const badge = (s, y, f, sd, tilt) => { const R0 = [[0, 1], [0.76, 0], [0, -1], [-0.76, 0]], sh = new T.Shape(), ho = new T.Path(); R0.forEach((q, i) => sh[i ? 'lineTo' : 'moveTo'](q[0] * s, q[1] * s)); R0.slice().reverse().forEach((q, i) => ho[i ? 'lineTo' : 'moveTo'](q[0] * s * 0.5, q[1] * s * 0.5)); sh.holes.push(ho); const p = f(0, y, 0.001).p; chrome.at(new T.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelThickness: s * 0.12, bevelSize: s * 0.13, bevelOffset: -s * 0.13, bevelSegments: 1 }), CHROME, p[0], p[1], p[2], 1, 1, 1, tilt, sd > 0 ? 0 : PI, 0); };
    badge(0.066, 0.66, nose, 1, -0.45);
    // ---- the flanks
    both((sd) => {
      const f = flank(sd), L = sd > 0, D = L ? N.dGloss : gloss, dg = L ? dGap : gap;
      strip(gloss, f, [[-0.185, 0.53], [-0.88, 0.53]], 0.058); strip(D, f, [[0.885, 0.53], [-0.155, 0.53]], 0.058);
      const aft = [[-0.17, 0.284], [-0.80, 0.284]]; for (let i = 0; i <= 12; i++) { const t = lerp(PI - 0.05, PI / 2 + 0.5, 1 - i / 12), a = lerp(PI * 0.02, PI * 0.36, i / 12); aft.push([-1.30 + Math.cos(a) * (AR + 0.07), WR + Math.sin(a) * (AR + 0.07)]); } aft.push([-1.13, 0.76], [-1.15, 0.90]);
      cut(gap, f, [[0.9, 0.284], [0.9, 0.90]]); cut(gap, f, [[-0.17, 0.284], [-0.17, 0.915]]); cut(gap, f, [[0.9, 0.284], [-0.17, 0.284]]); cut(gap, f, aft); cut(gap, f, [[0.9, 0.236], [-0.87, 0.236]], 0.003);
      [[0.0, dg, D], [-0.965, gap, gloss]].forEach((h) => { disc(h[1] === dGap ? N.dSoft : N.soft, 0x0b0c0d, f, h[0], 0.775, 0.092, 0.026, 0.0012); ribbon(h[2], 0x141516, f, [[h[0] - 0.085, 0.782], [h[0] + 0.085, 0.782]], 0.026, 0.004, 0.017); }); disc(D, 0x2a2c2e, f, 0.115 - 0.235, 0.775, 0.010, 0.010, 0.002);
      disc(gloss, 0xe8861c, f, 1.02 - 0.03, 0.665, 0.032, 0.015, 0.001, 0.006); // side repeater
      const T0 = tail, U = round(sd), P = [], e = OUT.z(-1.67); for (let i = 0; i <= 36; i++) { const u = lerp(OUT.L, e, i / 36); P.push([u, (uy(u, 2) + uy(u, 3)) / 2]); } strip(gloss, U, P, 0.058);
      cut(gap, U, Array.from({ length: 21 }, (_, i) => { const u = lerp(OUT.L, OUT.z(-1.66), i / 20); return [u, uy(u, 4.5)]; }));
      // mirror
      const M = L ? N.dPaint : paint, K = L ? N.dGloss : gloss, C = L ? N.dGloss : chrome, mg = rbox(0.20, 0.135, 0.12, 0.052), mp = mg.attributes.position; for (let i = 0; i < mp.count; i++) { const z = mp.getZ(i); if (z > 0) { mp.setX(i, mp.getX(i) * (1 - z * 2.2)); mp.setY(i, mp.getY(i) * (1 - z * 2.6)); } } mg.computeVertexNormals();
      M.at(mg, GREY, sd * 0.915, 0.992, 0.70, 1, 1, 1, 0, sd * 0.12, 0); K.at(rbox(0.185, 0.12, 0.012, 0.005), BLACK, sd * 0.908, 0.992, 0.643, 1, 1, 1, 0, sd * 0.12, 0); K.at(rbox(0.165, 0.10, 0.008, 0.003), 0xb8c4cc, sd * 0.907, 0.992, 0.6385, 1, 1, 1, 0, sd * 0.12, 0); K.at(rbox(0.15, 0.11, 0.085, 0.035), TRIM, sd * 0.80, 0.968, 0.70);
    });
    { const f = flank(-1); cut(gap, f, oval(-1.62, 0.80, 0.075, 0.072), 0.004); } // fuel flap
    // ---- the tail: lamps on the corners, amber above red, joined by a black panel with the number plate
    both((sd) => { const R = round(sd), y0 = (t) => uy(lerp(LR[0], LR[1], t), 5), y1 = (t) => uy(lerp(LR[0], LR[1], t), 6); sheet(rear, 0xffffff, R, LR[0], LR[1], y0, y1, 24, 6, (t, s) => 0.002 + 0.008 * Math.sqrt(Math.max(0, Math.sin(PI * s) * Math.min(1, 12 * t, 12 * (1 - t))))); const E = []; for (let i = 0; i <= 20; i++) E.push([lerp(LR[0], LR[1], i / 20), y0(i / 20)]); for (let i = 20; i >= 0; i--) E.push([lerp(LR[0], LR[1], i / 20), y1(i / 20)]); E.push(E[0]); ribbon(gloss, 0x0c0d0e, R, E, 0.007, 0.001); });
    { const y = (s) => (t) => uy(OUT.x(Math.abs(t * 2 - 1) * 0.40, -1), s); sheet(gloss, 0x17191b, tail, -0.402, 0.402, y(5.03), y(5.97), 24, 5, 0.004); }
    badge(0.036, 0.918, tail, -1, 0.3);
    sheet(dark, 0x141516, tail, -0.52, 0.52, 0.278, 0.325, 14, 2, 0.002);
    { // tailgate edge up both sides of the rear window, wiper, stop lamp and aerial
      const side = (sd) => withN((g, q) => mir(pane(g, q), sd)); both((sd) => cut(gap, side(sd), [[3.55, 0.03], [3.55, 0.97]])); ribbon(gloss, 0x0b0c0d, withN((x, q) => { const p = pane(5 - Math.abs(x) / 0.6, q); return [x, p[1], p[2]]; }), [[0.0, 0.05], [-0.30, 0.13]], 0.014, 0.012, 0.008, 0.03);
      sheet(rear, 0xffffff, (x, q, l) => { const p = pane(5 - Math.abs(x) / 0.6, q); return { p: [x, p[1] + 0.01 + l, p[2] - 0.006], n: [0, 0.6, -0.8] }; }, -0.13, 0.13, 0.925, 0.965, 6, 1, 0.001);
      gloss.at(new T.CylinderGeometry(0.012, 0.018, 0.02, 12), BLACK, 0, 1.392, -0.86, 1, 1, 1); gloss.limb(0x0c0d0e, [0, 1.395, -0.86], [0, 1.60, -1.12], 0.0035, 0.002); }
    cabin(dark, N.soft, dDark, N.dSoft);
    // jambs of the driver's door, seen when it stands open
    { const f = flank(1), J = Soup(), D = Soup(), Q = []; for (let i = 0; i <= 8; i++) Q.push([0.9, lerp(0.284, 0.9, i / 8)]); const add = (S, path, x) => { for (let i = 0; i < path.length - 1; i++) { const a = f(path[i][0], path[i][1], -0.006).p, b = f(path[i + 1][0], path[i + 1][1], -0.006).p; S.quad(0, a, b, [x, a[1], a[2]], [x, b[1], b[2]]); } }; [[J, 0.80, 0], [D, 0.80, 0.002]].forEach((o) => { add(o[0], Q.map((e) => [e[0] - o[2], e[1]]), o[1]); add(o[0], Q.map((e) => [-0.17 + o[2], e[1]]), o[1]); add(o[0], [[0.9, 0.284 + o[2]], [0.36, 0.284 + o[2]], [-0.17, 0.284 + o[2]]], o[1]); }); paint.add(J.done(1, 40)[0], ID, 0x6f7478); dPaint.add(D.done(1, 40)[0], ID, 0x6f7478); }

    // ---- materials
    const mk = (o, K) => { const m = new (K || T.MeshStandardMaterial)(Object.assign({ vertexColors: true, side: T.DoubleSide }, o)); if (env) m.envMap = env; return m; };
    const glassy = (o) => { const m = mk(Object.assign({ roughness: 0.03, metalness: 0, transparent: true, depthWrite: false, envMapIntensity: 1.1 }, o)); // a reflection hides what is behind it, clear glass does not
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'float gF = pow(1.0 - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 3.0); vec3 gS = reflectedLight.indirectSpecular + reflectedLight.directSpecular; float gA = clamp(diffuseColor.a + 0.5 * gF + max(gS.r, max(gS.g, gS.b)) * 0.6, 0.0, 0.96); outgoingLight = (outgoingLight - gS) + gS / max(gA, 0.12) * mix(0.5, 1.0, gF); diffuseColor.a = gA;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'carglass'; return m; };
    const lampTex = canvasTex(512, 256, (c, w, h) => { // u: from the plate out to the corner, v: up
      c.fillStyle = '#9c0b12'; c.fillRect(0, 0, w, h); c.fillStyle = '#d96a12'; c.fillRect(0, 0, w, h * 0.40); c.fillStyle = '#d9d6d2'; c.fillRect(w * 0.05, h * 0.47, w * 0.2, h * 0.42); for (let y = 0; y < h; y += 8) { c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(0, y, w, 2); c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(0, y + 4, w, 3); } for (let x = 0; x < w; x += 14) { c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x, 0, 3, h); c.fillStyle = 'rgba(0,0,0,0.10)'; c.fillRect(x + 7, 0, 4, h); }
      [[0.42, 0.68], [0.72, 0.68]].forEach((q) => { const g = c.createRadialGradient(q[0] * w, q[1] * h, 4, q[0] * w, q[1] * h, 66); g.addColorStop(0, 'rgba(255,110,90,0.75)'); g.addColorStop(0.5, 'rgba(255,40,30,0.25)'); g.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = g; c.fillRect(0, h * 0.42, w, h); }); c.fillStyle = 'rgba(15,4,4,0.85)'; c.fillRect(0, h * 0.40, w, 5); c.fillRect(w * 0.27, h * 0.42, 5, h); });
    const glow = canvasTex(64, 32, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(w * 0.29, h * 0.43, w, h * 0.55); });
    const mat = { paint: mk({ metalness: 0.55, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.15 }, T.MeshPhysicalMaterial), dark: mk({ roughness: 0.7 }), soft: mk({ roughness: 0.92 }), gap: mk({ roughness: 1, envMapIntensity: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), gloss: mk({ roughness: 0.32, metalness: 0 }), chrome: mk({ roughness: 0.12, metalness: 1, envMapIntensity: 1.3 }), glass: glassy({ opacity: 0.42 }), lens: glassy({ opacity: 0.07 }), front: mk({ roughness: 0.15, metalness: 0.6, emissive: 0xfff0cc, emissiveIntensity: 0 }), rear: mk({ map: lampTex, roughness: 0.12, metalness: 0, emissive: 0xff1008, emissiveIntensity: 0, emissiveMap: glow, envMapIntensity: 1.3 }), rim: mk({ roughness: 0.32, metalness: 0.75, envMapIntensity: 1.1 }) };
    [mat.paint, mat.dark, mat.soft].forEach((q) => G.sunShadow(q));
    const car = new T.Group(), bodyG = new T.Group(), door = new T.Group(); car.rotation.order = bodyG.rotation.order = 'YXZ'; car.add(bodyG); bodyG.add(door); door.position.set(...HINGE);
    const cast = { paint: 1, dark: 1, soft: 1 }, mesh = {}; Object.keys(N).forEach((k) => { const d = k[0] === 'd' && k !== 'dark', base = d ? k[1].toLowerCase() + k.slice(2) : k; if (!N[k].p.length) return; const m = mesh[k] = N[k].mesh(mat[base], !!cast[base]); if (d) { m.position.set(-HINGE[0], -HINGE[1], -HINGE[2]); door.add(m); } else bodyG.add(m); if (base === 'glass') m.renderOrder = 2; if (base === 'lens') m.renderOrder = 1; });
    { // number plates and the name on the tailgate
      const plate = canvasTex(512, 112, (c, w, h) => { c.fillStyle = '#f3f3ee'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b3f9c'; c.fillRect(0, 0, 44, h); c.strokeStyle = '#15171a'; c.lineWidth = 5; c.strokeRect(3, 3, w - 6, h - 6); c.fillStyle = '#15171a'; c.font = 'bold 78px "Arial Narrow", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('HAIMOUNI', w / 2 + 20, h / 2 + 5, 420); }), pm = mk({ map: plate, vertexColors: false, roughness: 0.4 });
      const at = (y, f, sd, lift) => { const a = f(0, y - 0.05, lift).p, b = f(0, y + 0.05, lift).p, p = new T.Mesh(new T.PlaneGeometry(0.50, 0.108), pm), back = new T.Mesh(rbox(0.515, 0.122, 0.012, 0.005), mat.gloss); back.geometry.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(back.geometry.attributes.position.count * 3).fill(0.012), 3)); const g = new T.Group(); g.position.set(0, y, sd > 0 ? Math.max(a[2], b[2]) : Math.min(a[2], b[2])); g.rotation.set(sd > 0 ? 0 : 0, sd > 0 ? 0 : PI, 0); p.position.z = 0.0068; g.add(back, p); bodyG.add(g); }; at(0.412, nose, 1, 0.012); at(0.792, tail, -1, 0.004);
      const word = canvasTex(512, 64, (c, w) => { c.fillStyle = '#eef1f3'; c.font = 'italic bold 46px Arial, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('LAGUNA', 6, 34); c.textAlign = 'right'; c.fillText('1.8 16V', w - 6, 34); }), wm = new T.MeshStandardMaterial({ map: word, transparent: true, metalness: 0.7, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); if (env) wm.envMap = env;
      const S = new Parts(); sheet(S, 0xffffff, tail, 0.50, -0.50, 0.898, 0.955, 20, 2, 0.002); const m = S.mesh(wm, false); bodyG.add(m); }
    // four wheels, each on a pivot that steers and a hub that turns
    const WG = wheelGeo(), tm = WG.tyre.mesh(mk({ roughness: 0.88 })), rm = WG.rim.mesh(mat.rim, false), cal = new Parts(); rm.receiveShadow = false; cal.at(rbox(0.06, 0.09, 0.15, 0.02), 0x54585b, 0, 0.0, 0.0, 1, 1, 1);
    const wheels = [[0.742, AX[0]], [-0.742, AX[0]], [0.735, AX[1]], [-0.735, AX[1]]].map((w, i) => { const pivot = new T.Group(), hub = new T.Group(), side = new T.Group(); if (w[0] < 0) side.rotation.y = PI; side.add(tm.clone(), rm.clone()); hub.add(side); const c = cal.mesh(mat.dark, false); c.position.set(-Math.sign(w[0]) * 0.012, 0.07, -0.10); c.rotation.x = 0.6; pivot.position.set(w[0], WR, w[1]); pivot.add(hub, c); car.add(pivot); return { pivot, hub, front: i < 2 }; });
    { // the dark of the ground right under the car
      const t = canvasTex(64, 128, (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = hyp(Math.max(0, Math.abs(x - 31.5) - 17) / 14, Math.max(0, Math.abs(y - 63.5) - 48) / 15); d.data[(y * w + x) * 4 + 3] = 255 * Math.pow(clamp(1 - a, 0, 1), 1.5); } c.putImageData(d, 0, 0); }), m = new T.Mesh(new T.PlaneGeometry(2.5, 5.3), new T.MeshBasicMaterial({ map: t, color: 0x000000, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); m.rotation.x = -PI / 2; m.position.y = 0.03; car.add(m); }
    // steering wheel
    const sw = new T.Group(), rim = new Parts(), hubG = rbox(0.17, 0.13, 0.05, 0.024); rim.add(new T.TorusGeometry(0.185, 0.0155, 12, 48), ID, 0x141517); rim.at(hubG, 0x1d1f21, 0, -0.012, -0.004, 1, 1, 1); [[-1, 0.12], [1, 0.12], [-0.42, -1], [0.42, -1]].forEach((q) => { const a = Math.atan2(q[1], q[0]); rim.at(rbox(0.12, 0.034, 0.02, 0.009), 0x1d1f21, Math.cos(a) * 0.125, Math.sin(a) * 0.125, 0, 1, 1, 1, 0, 0, a); }); [[0, 0.018], [0.0137, 0], [0, -0.018], [-0.0137, 0]].forEach((q, i, A) => { const r = A[(i + 1) % 4]; rim.limb(0xc9ced1, [q[0], q[1], -0.031], [r[0], r[1], -0.031], 0.0026, 0.0026); });
    const col = new T.Group(); col.position.set(...HUB); col.rotation.x = TILT; sw.add(rim.mesh(mat.dark, false)); col.add(sw); bodyG.add(col);
    // dials: speed to 220 on the left, revs to 7 on the right (as the driver sees them)
    const face = canvasTex(1024, 400, (c, w, h) => { c.scale(2, 2); c.fillStyle = '#0b0d0f'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
      [[130, 220, 20, 10, 1], [382, 7, 1, 0.5, 1]].forEach((d) => { const g = c.createRadialGradient(d[0], 100, 20, d[0], 100, 96); g.addColorStop(0, '#1b1f23'); g.addColorStop(0.9, '#0e1113'); g.addColorStop(0.93, '#5a6167'); g.addColorStop(1, '#15181a'); c.fillStyle = g; c.beginPath(); c.arc(d[0], 100, 96, 0, 7); c.fill(); for (let v = 0; v <= d[1] + 1e-6; v += d[3]) { const a = (-225 + 270 * v / d[1]) * PI / 180, big = Math.abs(v / d[2] - Math.round(v / d[2])) < 1e-6, r0 = big ? 72 : 78; c.strokeStyle = d[1] === 7 && v >= 6 ? '#ff5a3c' : '#e8ecef'; c.lineWidth = big ? 4 : 2; c.beginPath(); c.moveTo(d[0] + Math.cos(a) * r0, 100 + Math.sin(a) * r0); c.lineTo(d[0] + Math.cos(a) * 88, 100 + Math.sin(a) * 88); c.stroke(); if (big && (d[1] === 7 || v % 40 === 0)) { c.fillStyle = '#e8ecef'; c.font = 'bold 19px Arial'; c.fillText(v, d[0] + Math.cos(a) * 54, 100 + Math.sin(a) * 54); } } });
      c.fillStyle = '#9aa4ac'; c.font = '14px Arial'; c.fillText('km/h', 130, 160); c.fillText('rpm x1000', 382, 160); c.fillStyle = '#0a2015'; c.fillRect(232, 118, 48, 20); c.fillStyle = '#6fe39a'; c.font = 'bold 11px Arial'; c.fillText('214 306', 256, 128); });
    const dials = new T.Group(); dials.position.set(HUB[0], 0.875, 0.6); dials.rotation.set(0.3, PI, 0, 'YXZ'); dials.add(new T.Mesh(new T.PlaneGeometry(0.36, 0.14), new T.MeshBasicMaterial({ map: face, color: 0x9a9a9a })));
    const needle = (x) => { const n = new T.Group(), b = new T.Mesh(new T.PlaneGeometry(0.05, 0.003), new T.MeshBasicMaterial({ color: 0xff4a2a })); b.position.x = 0.022; n.add(b); n.position.set(x, 0, 0.003); dials.add(n); return n; }, nV = needle(-0.0886), nR = needle(0.0886); bodyG.add(dials);
    // the driver: the same person who walks about, holding the wheel wherever it has turned to
    const man = G.Person('pilot'); man.root.visible = false; man.root.position.set(...SEAT); bodyG.add(man.root);
    const FD = new V3(0.12, -0.42, 0.9).normalize(), hg = G.AF.handGeo({ r: 0.015, civ: 1 }, FD.toArray()), hm = mk({ roughness: 0.6 }), W = G.AF.handWrist(0.015), wrist = new V3(...W).addScaledVector(FD, 0.03);
    const cuffP = new Parts(), cq = new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), FD), cAt = (d) => new T.Matrix4().compose(new V3(...W).addScaledVector(FD, d), cq, new V3(1, 1, 1)); // the pilot's long sleeve, from the wrist to where the arm behind takes over
    cuffP.add(new T.CylinderGeometry(0.046, 0.039, 0.13, 28, 1, true), cAt(0.085), 0x4f5b33); cuffP.add(new T.TorusGeometry(0.038, 0.0035, 8, 28), cAt(0.022).multiply(new T.Matrix4().makeRotationX(PI / 2)), 0x465029); const cuff = cuffP.mesh(mat.soft).geometry, cloth = mat.soft;
    const grips = [1, -1].map((s) => { const q = new T.Group(), m = new T.Mesh(hg, hm); m.scale.x = -s; m.add(new T.Mesh(cuff, cloth)); q.add(m); q.visible = false; col.add(q); return { s, q, wrist: wrist.clone().setX(-s * wrist.x) }; }); // closed hands on the rim, shown in place of the open ones
    return { car, body: bodyG, door, wheels, sw, nV, nR, man, grips, front: mesh.front, rear: mesh.rear, glass: mat.glass, panes: [mesh.glass, mesh.dGlass] };
  }
  G.Laguna = { build, WHEELS: [[0.742, AX[0]], [-0.742, AX[0]], [0.735, AX[1]], [-0.735, AX[1]]], WR, SEAT, HINGE, HUB, TILT };
})();
