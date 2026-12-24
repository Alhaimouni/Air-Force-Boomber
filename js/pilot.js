// The pilot you see when you look down: hands, arms, body and head. Each part is one continuous skin, drawn round simple bones as a
// smooth distance field and then meshed once, so fingers, palm and wrist flow into each other and close on the control they hold.
(function () {
  'use strict';
  const T = THREE, K = G.AF, V3 = T.Vector3, clamp = G.clamp, cache = {};
  const SM = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }; // smooth union
  // distance to a tapered capsule
  const cone = (x, y, z, a, b, r0, r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], l = bx * bx + by * by + bz * bz, t = l > 0 ? Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / l)) : 0, dx = px - bx * t, dy = py - by * t, dz = pz - bz * t; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r0 + (r1 - r0) * t); };
  const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.sqrt(a * a + b * b + d * d), e = a / r[0], f = b / r[1], g = d / r[2], k1 = Math.sqrt(e * e + f * f + g * g); return k1 > 1e-9 ? k0 * (k0 - 1) / k1 : -Math.min(r[0], r[1], r[2]); };
  const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], lin = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };

  // Mesh the zero surface of f inside lo..hi with cells of h metres (surface nets). paint(x, y, z, nx, ny, nz) gives a linear colour.
  function skin(f, lo, hi, h, paint) {
    const B = 6, nx = Math.ceil((hi[0] - lo[0]) / h / B) * B + 1, ny = Math.ceil((hi[1] - lo[1]) / h / B) * B + 1, nz = Math.ceil((hi[2] - lo[2]) / h / B) * B + 1, D = new Float32Array(nx * ny * nz).fill(1), at = (i, j, k) => i + nx * (j + ny * k), far = h * B * 0.9 + h * 1.5;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { // empty blocks are skipped after one look at their centre
      const c = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h), solid = Math.abs(c) > far; 
      for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[at(a, b, c2)] = solid ? c : f(lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
    }
    const id = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [], C = [], I = [], e = h * 0.4, grad = (x, y, z) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.sqrt(a * a + b * b + c * c) || 1; return [a / l, b / l, c / l]; };
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = at(i, j, k); let m = 0; for (let q = 0; q < 8; q++) if (D[o + (q & 1) + (q >> 1 & 1) * nx + (q >> 2) * nx * ny] < 0) m |= 1 << q; if (m === 0 || m === 255) continue;
      let sx = 0, sy = 0, sz = 0, n = 0; for (let q = 0; q < 8; q++) for (let ax = 0; ax < 3; ax++) { const w = 1 << ax; if (q & w || !((m >> q ^ m >> (q | w)) & 1)) continue; const va = D[o + (q & 1) + (q >> 1 & 1) * nx + (q >> 2) * nx * ny], r = q | w, vb = D[o + (r & 1) + (r >> 1 & 1) * nx + (r >> 2) * nx * ny], t = va / (va - vb); sx += (q & 1) + (ax === 0 ? t : 0); sy += (q >> 1 & 1) + (ax === 1 ? t : 0); sz += (q >> 2) + (ax === 2 ? t : 0); n++; }
      let x = lo[0] + (i + sx / n) * h, y = lo[1] + (j + sy / n) * h, z = lo[2] + (k + sz / n) * h, g = grad(x, y, z); const d = clamp(f(x, y, z), -h * 0.6, h * 0.6); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; g = grad(x, y, z);
      id[o] = P.length / 3; P.push(x, y, z); N.push(g[0], g[1], g[2]); if (paint) { const c = paint(x, y, z, g[0], g[1], g[2]); C.push(c[0], c[1], c[2]); }
    }
    const S = [1, nx, nx * ny]; // one quad for every grid edge the surface crosses
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = at(i, j, k), a = D[o] < 0; for (let ax = 0; ax < 3; ax++) { if (a === D[o + S[ax]] < 0) continue; const u = S[(ax + 1) % 3], v = S[(ax + 2) % 3], q0 = id[o - u - v], q1 = id[o - v], q2 = id[o], q3 = id[o - u]; if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue; if (a) I.push(q0, q1, q2, q0, q2, q3); else I.push(q0, q2, q1, q0, q3, q2); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); if (paint) g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
  }
  K.skin = skin;
  K.sdf = { SM, cone, ell, mix3, lin }; // for the people on foot (js/people.js)

  // ---------- a right hand closed round a bar of radius r standing along +Y at the origin: palm on +X, fingers over the front (-Z), wrist
  // toward +Z. o: { r, civ, trig: index finger on a trigger, stick: thumb over the back of the grip }. fd is the way the forearm leaves.
  const WR = (r) => [r + 0.017, -0.009, 0.084];
  K.handWrist = WR;
  function handBones(o) {
    const r = o.r, g = o.civ ? 0 : 0.0007, fr = [0.0092, 0.0095, 0.009, 0.0079].map((q) => q + g), my = [0.0305, 0.0102, -0.0101, -0.0288], len = [[0.043, 0.026, 0.017], [0.047, 0.029, 0.018], [0.044, 0.027, 0.018], [0.035, 0.021, 0.016]], F = [];
    for (let i = 0; i < 4; i++) {
      const R = r + fr[i], mz = [-0.010, -0.0145, -0.011, -0.004][i], M = [r + 0.0175, my[i], mz], rad = [Math.hypot(M[0], M[2]), R + 0.003, R + 0.0008, R + 0.0002], p = [M]; let th = Math.atan2(-mz, M[0]);
      for (let k = 0; k < 3; k++) { const a = rad[k], b = rad[k + 1], c = len[i][k]; th += Math.acos(clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1)); p.push([Math.cos(th) * b, my[i] * (1 - 0.035 * (k + 1)) - 0.0012 * (k + 1), -Math.sin(th) * b]); }
      if (i === 0 && o.trig) { p[1] = [r - 0.001, my[0] + 0.004, -r - 0.0245]; p[2] = [-r * 0.62, my[0] + 0.0045, -r - 0.0205]; p[3] = [-r - 0.008, my[0] + 0.004, -r - 0.004]; }
      F.push({ p, r: [fr[i] * 1.14, fr[i] * 1.03, fr[i] * 0.95, fr[i] * 0.8] });
    }
    const th = o.stick ? [[r + 0.012, 0.004, 0.073], [r - 0.004, 0.034, 0.045], [r - 0.03, 0.05, 0.0335], [-r - 0.0125, 0.057, 0.014]] : [[r + 0.01, 0.006, 0.072], [r - 0.001, 0.036, 0.042], [r - 0.008, 0.052, 0.014], [r - 0.012, 0.0545, -0.012]];
    return { F, th, tr: [0.0145, 0.0125, 0.0112, 0.0088].map((q) => q + g) };
  }
  K.handGeo = function (o, fd) {
    const key = 'h' + [o.r, o.civ, o.trig, o.stick, o.short].join() + fd.map((q) => q.toFixed(2)).join(); if (cache[key]) return cache[key];
    const { F, th, tr } = handBones(o), r = o.r, civ = o.civ, W = WR(r), L = o.short ? 0.022 : civ ? 0.075 : 0.05, E = [W[0] + fd[0] * L, W[1] + fd[1] * L, W[2] + fd[2] * L], fy = Math.sqrt(1 - fd[1] * fd[1]) || 1, up = [-fd[0] * fd[1] / fy, fy, -fd[2] * fd[1] / fy], sh = (p, k) => [p[0] + up[0] * k, p[1] + up[1] * k, p[2] + up[2] * k];
    const wA = sh(W, 0.0105), wB = sh(W, -0.0105), eA = sh(E, civ ? 0.011 : 0.009), eB = sh(E, civ ? -0.011 : -0.009), cA = [W[0] + fd[0] * 0.012, W[1] + fd[1] * 0.012, W[2] + fd[2] * 0.012];
    const bar = o.stick ? (x, y, z) => Math.hypot(x, z) - r : (x, y, z) => Math.max(Math.hypot(x, z) - r, y - 0.043);
    const f = (x, y, z) => {
      let p = 1; for (let i = 0; i < 4; i++) { const m = F[i].p[0], c = cone(x, y, z, [W[0] - 0.001, W[1] + 0.017 - i * 0.0115, W[2] - 0.012], m, 0.0145, 0.0118); p = i ? SM(p, c, 0.011) : c; }
      p = SM(p, cone(x, y, z, [r + 0.014, -0.022, 0.066], [r + 0.013, -0.03, 0.02], 0.0145, 0.011), 0.012);                    // the heel of the hand
      p = SM(p, cone(x, y, z, th[0], th[1], 0.0175, tr[1] * 1.08), 0.013);                                                     // ball of the thumb
      p = SM(p, SM(cone(x, y, z, wA, eA, 0.0185, civ ? 0.02 : 0.0225), cone(x, y, z, wB, eB, 0.0185, civ ? 0.02 : 0.0225), 0.01), 0.016); // wrist
      let q = 1; for (let i = 0; i < 4; i++) { const b = F[i]; let c = cone(x, y, z, b.p[0], b.p[1], b.r[0], b.r[1]); c = SM(c, cone(x, y, z, b.p[1], b.p[2], b.r[1], b.r[2]), 0.0025); c = SM(c, cone(x, y, z, b.p[2], b.p[3], b.r[2], b.r[3]), 0.002); q = Math.min(q, c); }
      p = SM(p, q, 0.006);
      p = SM(p, SM(cone(x, y, z, th[1], th[2], tr[1], tr[2]), cone(x, y, z, th[2], th[3], tr[2], tr[3]), 0.002), 0.004);
      if (!civ) { const u = (x - W[0]) * fd[0] + (y - W[1]) * fd[1] + (z - W[2]) * fd[2]; if (u > 0) p -= 0.0014 * Math.max(0, 1 - Math.abs(u - 0.017) / 0.009) + 0.0005 * Math.sin(u * 900) * Math.min(1, u * 60); p = Math.max(p, u - (o.short ? 0.036 : 0.046)); } // strap and gathered cuff
      else p = Math.max(p, (x - W[0]) * fd[0] + (y - W[1]) * fd[1] + (z - W[2]) * fd[2] - (o.short ? 0.045 : 0.07));
      return -SM(-p, bar(x, y, z) + 0.0004, 0.003);                                                                             // the flesh gives way to the grip
    };
    const nom = lin(0x6d715a), lea = lin(0x9d9a8b), seam = lin(0x2c2e26), strap = lin(0x2f3129), sk = lin(0xc4906e), red = lin(0xb3705a), pale = lin(0xd9a988);
    const paint = (x, y, z, nx, ny, nz) => {
      const q = Math.hypot(x, z) || 1, inn = -(nx * x + nz * z) / q, u = (x - W[0]) * fd[0] + (y - W[1]) * fd[1] + (z - W[2]) * fd[2]; let c;
      if (civ) { c = inn > 0 ? mix3(sk, pale, Math.min(1, inn * 1.3)) : sk; let k = 0; F.forEach((b) => [0, 1, 2].forEach((j) => { const d = Math.hypot(x - b.p[j][0], y - b.p[j][1], z - b.p[j][2]); k = Math.max(k, 1 - d / 0.016); })); if (inn < 0.2) c = mix3(c, red, clamp(k * 0.9, 0, 0.5)); }
      else { const e = inn - 0.22 + (z > 0.05 ? (z - 0.05) * 8 : 0) * -1; c = u > -0.004 ? nom : e > 0 ? lea : nom; if (u < -0.004 && Math.abs(e) < 0.07) c = mix3(c, seam, 0.65); if (Math.abs(u - 0.017) < 0.0095) c = strap; }
      const s = (d) => clamp(Math.min(f(x + nx * d, y + ny * d, z + nz * d), Math.max(bar(x + nx * d, y, z + nz * d), Math.abs(y) - 0.07)) / d, 0, 1), ao = (0.35 + 0.65 * s(0.005)) * (0.55 + 0.45 * s(0.016)); return [c[0] * ao, c[1] * ao * (civ ? 0.6 + 0.4 * ao : 1), c[2] * ao * (civ ? 0.55 + 0.45 * ao : 1)];
    };
    return (cache[key] = skin(f, [-r - 0.034, -0.062 + Math.min(0, E[1] - 0.0), -r - 0.05], [r + 0.052 + Math.max(0, fd[0] * L), 0.078 + Math.max(0, E[1]), Math.max(0.12, E[2] + 0.03)], 0.003, paint));
  };
  // finger nails for a bare hand: small glossy plates on the back of each fingertip
  K.nails = function (o, mat) {
    const { F, th, tr } = handBones(o), g = new T.Group(), geo = cache.nail || (cache.nail = new T.SphereGeometry(1, 12, 6, 0, 6.2832, 0, 1.25)), X = new V3(), Y = new V3(), Z = new V3();
    F.map((b) => [b.p[2], b.p[3], b.r[3]]).concat([[th[2], th[3], tr[3]]]).forEach((q, i) => {
      const a = new V3(...q[0]), b = new V3(...q[1]); Z.subVectors(b, a).normalize(); if (i === 4) Y.set(o.stick ? -0.35 : -0.75, 0.9, o.stick ? 0.7 : 0.1); else Y.set(b.x + a.x * 0.4, 0, b.z + a.z * 0.4); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); X.crossVectors(Y, Z);
      const m = new T.Mesh(geo, mat); m.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); m.scale.set(q[2] * 0.7, 0.0026, q[2] * 0.88); m.position.copy(b).addScaledVector(Y, q[2] * 0.86).addScaledVector(Z, q[2] * 0.2); g.add(m); });
    return g;
  };

  // ---------- sleeves: cloth over the arm bone from the origin along +Y, gathered into folds at the elbow and the cuff
  const nz3 = (x, y, z) => Math.sin(x * 1.7 + 1.3 * Math.sin(y * 1.1 + z)) * Math.cos(z * 1.9 + 1.1 * Math.sin(x * 1.3 - y)) + 0.5 * Math.sin(y * 2.7 + x * 2.1 + Math.sin(z * 2.3));
  K.sleeve = function (len, r0, r1, r2, cuff, seed, loose) {
    const key = 's' + [len, r0, r1, r2, cuff, seed, loose].join(); if (cache[key]) return cache[key];
    const N = 64, M = 40, pos = [], idx = [], col = [], ring = (y, r, amp, shade) => { for (let j = 0; j <= M; j++) { const a = j / M * 6.28319, cs = Math.cos(a), sn = Math.sin(a), t = y / len, end = Math.max(Math.exp(-t * t * 16), 0.75 * Math.exp(-(1 - t) * (1 - t) * 26)), w = nz3(cs * 1.7 + seed, y * 62 + sn * 2.2, sn * 1.7), v = nz3(cs * 1.1 - seed, y * 19, sn * 1.4 + 4), k = amp * Math.max(-0.0038, (loose || 1) * (w * 0.0042 * (0.22 + end) + v * 0.0035)); pos.push(cs * (r + k), y, sn * (r + k)); const c = shade * clamp(0.86 + w * 0.13 * (0.3 + end) + v * 0.05, 0.4, 1.1); col.push(c, c, c); } };
    let n = 0; const add = (y, r, amp, s) => { ring(y, r, amp, s); n++; };
    for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; add(-Math.cos(a) * r0 * 0.85, Math.max(0.0005, Math.sin(a) * r0), Math.sin(a), 1); }
    for (let i = 1; i <= N; i++) { const t = i / N; add(t * len, t < 0.5 ? r0 + (r1 - r0) * t * 2 : r1 + (r2 - r1) * (t * 2 - 1), 1, 1); }
    if (cuff) { add(len + 0.001, r2 + 0.0022, 0.35, 0.75); add(len + 0.003, r2 + 0.003, 0.2, 1); add(len + 0.024, r2 + 0.0024, 0.15, 1); add(len + 0.026, r2 + 0.0008, 0.1, 0.8); add(len + 0.025, r2 - 0.0025, 0.1, 0.35); add(len - 0.012, r2 - 0.0075, 0, 0.12); }
    else for (let i = 1; i <= 8; i++) { const a = i / 8 * Math.PI / 2; add(len + Math.sin(a) * r2 * 0.85, Math.max(0.0005, Math.cos(a) * r2), Math.cos(a), 1); }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const q = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * (M + 1), b = a + M; const x = q.getX(a) + q.getX(b), y = q.getY(a) + q.getY(b), z = q.getZ(a) + q.getZ(b), l = Math.hypot(x, y, z) || 1; q.setXYZ(a, x / l, y / l, z / l); q.setXYZ(b, x / l, y / l, z / l); }
    return (cache[key] = g);
  };

  // ---------- arms: shoulder and hand are given, the elbow is found from the lengths of the two bones, every frame
  const LU = 0.3, LF = 0.265, _s = new V3(), _w = new V3(), _d = new V3(), _p = new V3(), _e = new V3(), UP = new V3(0, 1, 0);
  function elbow(S, W, pole, out) { _d.subVectors(W, S); const D = clamp(_d.length(), 0.08, LU + LF - 0.002); _d.normalize(); const a = (LU * LU - LF * LF + D * D) / (2 * D), h = Math.sqrt(Math.max(0, LU * LU - a * a)); _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); return out.copy(S).addScaledVector(_d, a).addScaledVector(_p, h); }
  K.elbow = elbow;
  K.poseArms = function (arms, top) {
    for (let i = 0; i < arms.length; i++) { const A = arms[i]; _w.copy(A.pt); for (let o = A.on; o && o !== top; o = o.parent) { o.updateMatrix(); _w.applyMatrix4(o.matrix); }
      if (A.last && A.last.distanceToSquared(_w) < 1e-10) continue; (A.last || (A.last = new V3())).copy(_w);
      _s.copy(A.sh); const reach = LU + LF - 0.004; if (_s.distanceTo(_w) > reach) _s.lerp(_w, 1 - reach / _s.distanceTo(_w)); // the shoulder follows a far reach
      elbow(_s, _w, A.pole, _e); A.up.position.copy(_s); A.up.quaternion.setFromUnitVectors(UP, _d.subVectors(_e, _s).normalize()); A.fore.position.copy(_e); A.fore.quaternion.setFromUnitVectors(UP, _d.subVectors(_w, _e).normalize()); }
  };
  K.ARM = { LU, LF };

  // ---------- control grip: moulded, with a palm rest and a swept head
  K.gripGeo = () => cache.grip || (cache.grip = skin((x, y, z) => { let d = Math.max(cone(x, y, z * 0.93, [0, -0.09, 0], [0, 0.05, 0], 0.0186, 0.0176), -0.076 - y); d = SM(d, cone(x, y, z, [0, 0.052, -0.004], [0.001, 0.071, 0.004], 0.0195, 0.0215), 0.012); d = SM(d, cone(x, y, z, [0, 0.074, -0.012], [0, 0.07, 0.014], 0.017, 0.0165), 0.008); d = SM(d, ell(x, y, z, [0.012, -0.0605, 0.004], [0.032, 0.0065, 0.03]), 0.01); return d; }, [-0.034, -0.084, -0.042], [0.054, 0.104, 0.046], 0.0034, (x, y, z) => { const s = Math.abs(x) < 0.0014 && y > -0.05 ? 0.55 : 1; return [0.021 * s, 0.022 * s, 0.024 * s]; }));

  // ---------- body: torso, thighs, knees and shins as one garment, then the boots. z is where the hips sit.
  K.bodyGeo = function (civ) {
    const key = 'b' + civ; if (cache[key]) return cache[key];
    const suit = lin(civ ? 0xe4e7ea : 0x656a50), leg = lin(civ ? 0x202738 : 0x656a50), gs = lin(0x434b36), belt = lin(0x15171a);
    const legs = (x, y, z) => { const a = Math.abs(x), k = x < 0 ? 1.3 : 0, H = [0.1, -0.775, -0.01], N = [0.155, -0.672, -0.47], A = [0.172, -0.93, -0.84]; let d = SM(cone(a, y, z, H, N, 0.093, 0.066), cone(a, y, z, [0.158, -0.69, -0.49], A, 0.064, 0.055), 0.03); const w = nz3(a * 26 + k, y * 30 + z * 34, z * 22 - k), kn = Math.exp(-Math.pow((z + 0.42) / 0.07, 2)), hp = Math.exp(-Math.pow((z + 0.08) / 0.09, 2)); return d + w * (0.0016 + 0.0035 * kn + 0.0045 * hp) + 0.0022 * Math.sin(z * 14 + a * 30 + k); };
    const torso = (x, y, z) => { let d = ell(x, y, z, [0, -0.52, 0.02], [0.185, 0.3, 0.118]); d = SM(d, cone(Math.abs(x), y, z, [0.03, -0.335, 0.035], [0.17, -0.352, 0.03], 0.085, 0.068), 0.06); d = SM(d, ell(x, y, z, [0, -0.77, 0.0], [0.19, 0.12, 0.13]), 0.07); return d + nz3(x * 20, y * 24 + x * 6, z * 16) * (0.002 + 0.003 * Math.exp(-Math.pow((y + 0.68) / 0.08, 2))); };
    const f = (x, y, z) => SM(legs(x, y, z), torso(x, y, z), 0.03);
    return (cache[key] = skin(f, [-0.27, -1.0, -0.94], [0.27, -0.24, 0.18], 0.012, (x, y, z, nx, ny, nz) => {
      const L = legs(x, y, z) < torso(x, y, z) + 0.004; let c = L ? leg : suit; const a = Math.abs(x); if (civ && y < -0.655 && y > -0.695 && z > -0.2) c = belt;
      if (!civ && L) { const t = z < -0.14 && z > -0.37 && ny > 0.1; if (t || (y < -0.76 && z < -0.55)) c = gs; if ((Math.abs(z + 0.14) < 0.007 || Math.abs(z + 0.37) < 0.007) && ny > 0) c = mix3(c, [0, 0, 0], 0.5); } // g-suit bladders with their seams
      if (civ && L && Math.abs(a - 0.128 - (z + 0.2) * -0.12) < 0.006 && ny > 0.6) c = mix3(c, [1, 1, 1], 0.035);                       // trouser crease
      const s = clamp(f(x + nx * 0.03, y + ny * 0.03, z + nz * 0.03) / 0.03, 0, 1), s2 = clamp(f(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012) / 0.012, 0, 1), ao = (0.4 + 0.6 * s) * (0.5 + 0.5 * s2); return [c[0] * ao, c[1] * ao, c[2] * ao]; }));
  };
  K.bootGeo = () => cache.boot || (cache.boot = skin((x, y, z) => { let d = cone(x, y, z, [0, 0.06, 0.09], [0, -0.03, 0.03], 0.06, 0.05); d = SM(d, cone(x, y, z, [0, -0.04, 0.03], [0.004, -0.052, -0.13], 0.045, 0.04), 0.03); d = Math.max(d, -0.078 - y); const sole = Math.max(cone(x, 0, z, [0, 0, 0.045], [0.004, 0, -0.135], 0.043, 0.046), Math.abs(y + 0.078) - 0.011); return Math.min(d, sole); }, [-0.07, -0.1, -0.2], [0.07, 0.14, 0.17], 0.0085, (x, y, z, nx, ny) => { const lace = Math.abs(x) < 0.02 && ny > 0.3 && z > -0.09 && Math.sin((z - y) * 330) > 0.3 ? 1.9 : 1, s = y < -0.066 ? 0.5 : 1; return [0.016 * lace * s, 0.0155 * lace * s, 0.015 * lace * s]; }));

  // ---------- head of the other pilot, looking down -Z; the origin is between the ears
  K.headGeo = () => cache.head || (cache.head = (() => {
    const sk = lin(0xc08a68), lip = lin(0xa86452), hair = lin(0x2c2119), brow = lin(0x33251b), beard = lin(0x9b7058), eyeW = [0.62, 0.6, 0.57];
    const hd = (x, y, z) => { return ell(x, y, z, [0, 0.045, 0.012], [0.0805, 0.092, 0.1]) + 0.0025 * Math.sin(x * 260 + z * 60) * 0.35 - 0.006 + clamp((0.05 - y - (z < -0.02 ? (-z - 0.02) * 1.1 : 0)) * 0.6, 0, 0.05) + clamp((-z - 0.058) * 0.5 - (y - 0.09) * 0.4, 0, 0.03); };
    const face = (x, y, z) => { const a = Math.abs(x); let d = ell(x, y, z, [0, 0.042, 0.01], [0.077, 0.09, 0.096]); d = SM(d, ell(x, y, z, [0, -0.02, -0.03], [0.062, 0.07, 0.065]), 0.03); d = SM(d, cone(a, y, z, [0.05, -0.045, 0.01], [0.014, -0.083, -0.07], 0.018, 0.017), 0.03); // skull, face, jaw
      d = SM(d, cone(a, y, z, [0.006, 0.036, -0.09], [0.042, 0.032, -0.072], 0.009, 0.007), 0.012); d = -SM(-d, ell(a, y, z, [0.031, 0.012, -0.1], [0.018, 0.013, 0.019]), 0.012); d = SM(d, ell(a, y, z, [0.031, 0.013, -0.074], [0.0135, 0.0115, 0.0125]), 0.002); // brow, eye socket, eye
      d = SM(d, cone(a, y, z, [0, 0.016, -0.094], [0, -0.02, -0.113], 0.006, 0.0095), 0.01); d = SM(d, ell(a, y, z, [0.011, -0.023, -0.1], [0.008, 0.007, 0.011]), 0.006); d = SM(d, ell(a, y, z, [0.045, -0.012, -0.062], [0.018, 0.014, 0.015]), 0.02); // nose, cheeks
      d = SM(d, ell(x, y, z, [0, -0.0445, -0.092], [0.024, 0.0048, 0.009]), 0.003); d = SM(d, ell(x, y, z, [0, -0.0545, -0.09], [0.02, 0.0055, 0.0095]), 0.003); d = SM(d, ell(a, y, z, [0.082, 0.004, 0.012], [0.007, 0.029, 0.017]), 0.006); // lips, ears
      return SM(d, cone(x, y, z, [0, -0.05, 0.03], [0, -0.2, 0.055], 0.052, 0.06), 0.03); };
    const f = (x, y, z) => Math.min(face(x, y, z), hd(x, y, z));
    return skin(f, [-0.1, -0.2, -0.13], [0.1, 0.15, 0.14], 0.0038, (x, y, z, nx, ny, nz) => { const a = Math.abs(x); let c = sk; if (hd(x, y, z) < face(x, y, z)) c = mix3(hair, [0.05, 0.04, 0.03], 0.5 + 0.5 * Math.sin(x * 700 + y * 90)); else if (a > 0.012 && a < 0.047 && Math.abs(y - 0.036 + (a - 0.03) * 0.1) < 0.0042 && z < -0.06) c = brow; else if (z < -0.08 && a < 0.021 && y < -0.041 && y > -0.059) c = lip; else if (ell(a, y, z, [0.031, 0.0115, -0.074], [0.0145, 0.0062, 0.0145]) < 0.0004 && z < -0.08) c = Math.hypot(a - 0.031, y - 0.012) < 0.005 ? [0.02, 0.014, 0.01] : eyeW; else if (y < -0.028 && y > -0.1 && z < 0.02) c = mix3(sk, beard, 0.55);
      const s = clamp(f(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01) / 0.01, 0, 1), ao = 0.45 + 0.55 * s; return [c[0] * ao, c[1] * ao * (0.8 + 0.2 * s), c[2] * ao * (0.75 + 0.25 * s)]; });
  })());
})();
