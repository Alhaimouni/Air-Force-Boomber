// Airframe kit: smooth lofted bodies, aerofoil wings, hollow intakes, petal nozzles, canopies, landing gear, stores and markings.
// Nose points to -Z, up +Y, right wing +X. Units: metres. The aircraft themselves are in fleet.js.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, V3 = T.Vector3, XA = new V3(1, 0, 0), YA = new V3(0, 1, 0);
  const K = G.AF = { full: true, glass: null };

  function std(color, metal, rough, o) { return new T.MeshStandardMaterial(Object.assign({ color, metalness: metal, roughness: rough, side: T.DoubleSide }, o)); }
  const M = K.M = {
    dark: std(0x1b1d20, 0.5, 0.55), tire: std(0x202021, 0.0, 0.88), strut: std(0xb8bcc2, 0.85, 0.28), white: std(0xe9ecee, 0.15, 0.4), red: std(0xb02a25, 0.2, 0.5),
    window: new T.MeshStandardMaterial({ color: 0x0a0d11, metalness: 0.9, roughness: 0.05, side: T.DoubleSide }), strutW: std(0xd9dcdf, 0.2, 0.42), hub: std(0xc9cdd1, 0.35, 0.4), spoke: std(0x8d9196, 0.5, 0.5),
    duct: std(0x70757a, 0.1, 0.6), hole: std(0x050607, 0, 1), nozzle: std(0x8a8580, 0.8, 0.42), burn: std(0x5a5046, 0.25, 0.8), cabin: std(0x15171a, 0.1, 0.85), lip: std(0xc6cbd0, 0.95, 0.22), bay: std(0x9fa39c, 0.1, 0.8), blade: std(0x2f3338, 0.8, 0.35), seal: std(0x3a3f45, 0.3, 0.6)
  };
  Object.keys(M).forEach((k) => { M[k].userData.noPaint = true; });
  K.std = std;
  // painted skin: mostly a dielectric coat, so it takes the colour of the light and only shines at an angle
  K.paint = (color, rough) => std(color, 0.12, rough || 0.5);
  K.radome = (color, rough) => { const m = K.paint(color, rough); m.userData.own = true; return m; }; // keeps its own colour under the factory scheme

  // ---------- small parts
  const at = K.at = (o, x, y, z) => { o.position.set(x, y, z); return o; };
  const box = K.box = (w, h, d, mat) => new T.Mesh(new T.BoxGeometry(w, h, d), mat);
  K.cyl = (r1, r2, len, mat, open) => { const g = new T.CylinderGeometry(r2, r1, len, 18, 1, !!open); g.rotateX(Math.PI / 2); return new T.Mesh(g, mat); }; // along Z, r1 at the front
  K.blob = (sx, sy, sz, mat) => { const g = new T.SphereGeometry(1, 20, 14); g.scale(sx, sy, sz); return new T.Mesh(g, mat); };
  const fus = K.fus = (p, sx, sy, mat, seg) => { const g = new T.LatheGeometry(p.map((q) => new T.Vector2(Math.max(q[1], 0.001), q[0])), seg || (K.full ? 22 : 12)); g.rotateX(Math.PI / 2); g.scale(sx, sy, 1); g.computeVertexNormals(); return new T.Mesh(g, mat); };
  const both = K.both = (parent, obj) => { parent.add(obj); const f = new T.Group(); f.scale.x = -1; f.add(obj.clone()); parent.add(f); return obj; };
  const limb = K.limb = (a, b, r, mat, r2, seg) => { const d = new V3().subVectors(b, a), L = d.length(), ms = new T.Mesh(new T.CylinderGeometry(r2 || r, r, L, seg || 10), mat); ms.position.copy(a).addScaledVector(d, 0.5); ms.quaternion.setFromUnitVectors(YA, d.normalize()); return ms; };
  K.PL = (x, y, z, rz) => (o) => { o.position.set(x, y, z); if (rz) o.rotation.z = rz; };
  const quads = (pos, uv, idx, k) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); g.userData.k = k || 'm'; return g; };

  // ---------- lofted bodies
  // A body is a row of cross-sections: [z, halfWidth, top, bottom, waterline?, nTop?, nBottom?, xCentre?]. The upper and lower halves are separate
  // superellipses that meet on the waterline (n = 2 round, 4+ boxy, near 1 a sharp chine). Sections are joined by a monotone cubic, so
  // the lines run smooth without overshooting.
  const norm = (r, o) => [r[0], Math.max(r[1], 0.004), r[2], r[3], r[4] == null ? (r[2] + r[3]) / 2 : r[4], r[5] || o.nt || o.n || 2.2, r[6] || o.nb || o.n || 2.2, r[7] == null ? o.x || 0 : r[7]];
  function smooth(rows, sub) {
    const n = rows.length, out = []; if (sub < 2 || n < 3) return rows;
    const C = rows[0].length, tan = [];
    for (let c = 1; c < C; c++) {
      const d = [], m = []; for (let i = 0; i < n - 1; i++) { const h = rows[i + 1][0] - rows[i][0]; d.push(h > 1e-6 ? (rows[i + 1][c] - rows[i][c]) / h : 0); }
      m.push(d[0]); for (let i = 1; i < n - 1; i++) { const a = d[i - 1], b = d[i], h0 = rows[i][0] - rows[i - 1][0], h1 = rows[i + 1][0] - rows[i][0]; m.push(a * b <= 0 || h0 < 1e-6 || h1 < 1e-6 ? 0 : 3 * (h0 + h1) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b)); } m.push(d[n - 2]);
      tan.push(m);
    }
    for (let i = 0; i < n - 1; i++) {
      const A = rows[i], B = rows[i + 1], h = B[0] - A[0], k = h < 1e-6 ? 1 : sub;
      for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, r = [A[0] + h * t]; for (let c = 1; c < C; c++) r.push(A[c] * (2 * t3 - 3 * t2 + 1) + tan[c - 1][i] * h * (t3 - 2 * t2 + t) + B[c] * (3 * t2 - 2 * t3) + tan[c - 1][i + 1] * h * (t3 - t2)); out.push(r); }
    }
    out.push(rows[n - 1]); return out;
  }
  const dense = (rows, o) => smooth(rows.map((r) => norm(r, o)), o.sub || (K.full ? 4 : 2));
  const sec = (rows, z) => { let i = 0; while (i < rows.length - 2 && rows[i + 1][0] < z) i++; const A = rows[i], B = rows[i + 1], t = clamp((z - A[0]) / Math.max(1e-6, B[0] - A[0]), 0, 1); return A.map((v, c) => (c ? v + (B[c] - v) * t : z)); };
  const pw = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
  const ringPt = (q, a) => { const c = Math.cos(a), s = Math.sin(a), up = a <= Math.PI + 1e-6, e = 2 / (up ? q[5] : q[6]); return [q[7] + pw(c, e) * q[1], q[4] + pw(Math.abs(s) < 1e-9 ? 0 : s, e) * (up ? q[2] - q[4] : q[4] - q[3])]; };
  // o: { n, nt, nb, x, seg, sub, open: 'f'|'a'|'fa', half, rake: [dz/dy, dz/d|x|, blend length], unit: uv 0..1, dense }
  function skinGeo(rows, o) {
    const D = o.dense ? rows : dense(rows, o), H = Math.max(6, (o.seg || (K.full ? 36 : 16)) >> 1), W = H + 1, N = D.length, pos = [], uv = [], idx = [], rk = o.rake, z0 = D[0][0], zL = D[N - 1][0] - z0, q0 = D[0];
    const halves = o.half ? 1 : 2;
    for (let h = 0; h < halves; h++) D.forEach((q) => {
      const P = []; for (let j = 0; j <= H; j++) P.push(ringPt(q, (h + j / H) * Math.PI));
      if (h) P[H] = ringPt(q, 0); let L = 0; const s = [0]; for (let j = 1; j <= H; j++) { L += Math.hypot(P[j][0] - P[j - 1][0], P[j][1] - P[j - 1][1]); s.push(L); }
      P.forEach((p, j) => { let z = q[0]; if (rk) { const f = Math.max(0, 1 - (z - z0) / rk[2]); z += (rk[0] * (p[1] - q0[4]) + rk[1] * (Math.abs(p[0]) - Math.abs(q0[7]))) * f; }
        pos.push(p[0], p[1], z); if (o.unit) uv.push((q[0] - z0) / zL, (h + j / H) / 2); else uv.push(s[j] - L / 2, z); });
    });
    for (let h = 0; h < halves; h++) for (let i = 0; i < N - 1; i++) for (let j = 0; j < H; j++) { const a = (h * N + i) * W + j, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = quads(pos, uv, idx, o.unit ? 'u' : 'm');
    const nm = g.attributes.normal, va = new V3(), vb = new V3();
    if (!o.half) D.forEach((q, i) => { if (Math.min(q[5], q[6]) < 1.7) return; [[i * W, (N + i) * W + H], [i * W + H, (N + i) * W]].forEach((e) => { va.fromBufferAttribute(nm, e[0]); vb.fromBufferAttribute(nm, e[1]); va.add(vb).normalize(); nm.setXYZ(e[0], va.x, va.y, va.z); nm.setXYZ(e[1], va.x, va.y, va.z); }); });
    if (o.half) return g;
    // end caps, with their own vertices so the edge stays crisp
    const caps = []; if (!/f/.test(o.open || '')) caps.push([0, 1]); if (!/a/.test(o.open || '')) caps.push([N - 1, 0]);
    if (!caps.length) return g;
    const P = Array.from(g.attributes.position.array), Nn = Array.from(nm.array), U = Array.from(g.attributes.uv.array), I = Array.from(g.index.array);
    caps.forEach((cp) => { const q = D[cp[0]]; if (q[1] < 0.03 && q[2] - q[3] < 0.06) { /* a point: close it with a fan that shares the tip normal */ }
      const o0 = P.length / 3; P.push(q[7], (q[2] + q[3]) / 2, P[(cp[0] * W) * 3 + 2]); Nn.push(0, 0, cp[1] ? -1 : 1); U.push(0, 0);
      for (let h = 0; h < 2; h++) for (let j = 0; j <= H; j++) { const k = ((h * N + cp[0]) * W + j) * 3; P.push(P[k], P[k + 1], P[k + 2]); Nn.push(0, 0, cp[1] ? -1 : 1); U.push(P[k], P[k + 1]); }
      for (let j = 0; j < 2 * W - 1; j++) { const a = o0 + 1 + j, b = a + 1; if (cp[1]) I.push(o0, b, a); else I.push(o0, a, b); } });
    const G2 = new T.BufferGeometry(); G2.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G2.setAttribute('normal', new T.Float32BufferAttribute(Nn, 3)); G2.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); G2.setIndex(I); G2.userData.k = o.unit ? 'u' : 'm'; return G2;
  }
  K.loft = { sec, ringPt, dense }; // for the cabins and doors (js/board.js)
  const skin = K.skin = (rows, mat, o) => { o = o || {}; const D = o.dense ? rows : dense(rows, o), ms = new T.Mesh(skinGeo(D, Object.assign({}, o, { dense: true })), mat); ms.userData.loft = { rows: D, o }; return ms; };
  // the part of a lofted body ahead of (side -1) or behind (side 1) a plane, closed at the cut
  K.clip = function (ms, z, side) {
    const L = ms.userData.loft, D = L.rows, keep = D.filter((q) => (side < 0 ? q[0] < z - 0.01 : q[0] > z + 0.01)); if (!keep.length) return null;
    if (keep.length < D.length) { const c = sec(D, z); if (side < 0) keep.push(c); else keep.unshift(c); } if (keep.length < 2) return null;
    const o = Object.assign({}, L.o, { dense: true }); if (o.unit) o.unit = false; const r = new T.Mesh(skinGeo(keep, o), ms.material); r.position.copy(ms.position); r.rotation.copy(ms.rotation); r.userData.unit = L.o.unit; return r;
  };
  // a panel lying on a lofted body between z0..z1 and angles a0..a1 (degrees, 0 = right side, 90 = top, 270 = belly), lifted a few millimetres
  const patch = K.patch = function (body, z0, z1, a0, a1, mat, o) {
    o = o || {}; const D = body.userData ? body.userData.loft.rows : body, lf = o.lift || 0.008, NZ = o.nz || (K.full ? 10 : 4), NA = o.na || (K.full ? 14 : 6), pos = [], uv = [], idx = [];
    for (let i = 0; i <= NZ; i++) { const f = i / NZ; for (let j = 0; j <= NA; j++) { const g = j / NA, z = (o.z0b != null ? z0 + (o.z0b - z0) * g : z0) * (1 - f) + (o.z1b != null ? z1 + (o.z1b - z1) * g : z1) * f, q = sec(D, z), a = (a0 + (a1 - a0) * g) * Math.PI / 180, aa = ((a % 6.283185) + 6.283185) % 6.283185, p = ringPt(q, aa);
      pos.push(p[0] + Math.cos(a) * lf, p[1] + Math.sin(a) * lf, z - (o.lz || 0)); if (o.unit) uv.push(o.fu ? 1 - f : f, o.fv ? 1 - g : g); else uv.push(a * q[1], z); } }
    for (let i = 0; i < NZ; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + 1, c = a + NA + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    return new T.Mesh(quads(pos, uv, idx, o.unit ? 'u' : 'm'), mat);
  };
  // where the skin of section q lies at height y: the angle, and the half-width there
  const angAt = (q, y) => { const up = y >= q[4], h = up ? q[2] - q[4] : q[4] - q[3], s = clamp(Math.abs(y - q[4]) / Math.max(1e-6, h), 0, 1), a = Math.asin(Math.min(1, Math.pow(s, (up ? q[5] : q[6]) / 2))); return up ? a : -a; };
  function skinGrid(rows, zs, lohi, na, lf, uvAt) {
    const pos = [], uv = [], idx = [], N = zs.length;
    zs.forEach((z) => { const q = sec(rows, z), r = lohi(z), a0 = angAt(q, r[0]), a1 = angAt(q, r[1]), y0 = clamp(r[0], q[3], q[2]), y1 = clamp(r[1], q[3], q[2]);
      for (let j = 0; j <= na; j++) { const g = j / na, a = uvAt ? angAt(q, y0 + (y1 - y0) * g) : a0 + (a1 - a0) * g, aa = a < 0 ? a + Math.PI * 2 : a, p = ringPt(q, aa); pos.push(p[0] < 1e-3 ? 0 : p[0] + Math.cos(a) * lf, p[1] + Math.sin(a) * lf, z); if (uvAt) uv.push(uvAt(z), g); else uv.push(a * q[1], z); } });
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + 1, c = a + na + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = quads(pos, uv, idx, 'u'), P = g.attributes.position, nm = g.attributes.normal, v = new V3(); for (let i = 0; i < P.count; i++) if (P.getX(i) === 0) { v.fromBufferAttribute(nm, i); v.x = 0; v.normalize(); nm.setXYZ(i, v.x, v.y, v.z); } // no crease where the halves meet on the crown
    return g;
  }
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  // a stripe round both sides of a body between the heights lohi(z) = [low, high]; it closes over the crown wherever the skin is lower than `high`
  K.band = (body, z0, z1, lohi, mat, o) => { o = o || {}; const g = skinGrid(body.userData.loft.rows, steps(z0, z1, o.nz || (K.full ? 110 : 30)), lohi, o.na || (K.full ? 18 : 6), o.lift || 0.02), grp = new T.Group(); both(grp, new T.Mesh(g, mat)); grp.traverse((q) => { q.userData.fpHide = true; }); return grp; };
  // artwork projected square-on to both sides, w long and h high; it reads left to right on each side, or with o.face points the same way as the nose
  K.side = (body, z, y, w, h, mat, o) => { o = o || {}; const z0 = z - w / 2, grp = new T.Group(), make = (rev) => { const ms = new T.Mesh(skinGrid(body.userData.loft.rows, steps(z0, z0 + w, 24), () => [y - h / 2, y + h / 2], 24, o.lift || 0.024, (q) => (rev ? 1 - (q - z0) / w : (q - z0) / w)), mat); ms.renderOrder = o.order || 1; ms.userData.noCast = ms.userData.fpHide = true; return ms; };
    grp.add(make(!o.face)); const f = new T.Group(); f.scale.x = -1; f.add(make(false)); grp.add(f); grp.userData.fpHide = true; return grp; };
  // hollow intake or nacelle front: an outer skin with an open, optionally raked mouth, a wall with thickness, and a duct ending in a fan face
  K.duct = function (rows, mat, o) {
    o = Object.assign({ depth: 1.6, wall: 0.045 }, o); const g = new T.Group(), D = dense(rows, o), z0 = D[0][0], out = skin(D, mat, Object.assign({}, o, { dense: true, open: (o.open || '') + 'f' })); g.add(out);
    const inn = [D[0]], w = o.wall, nI = K.full ? 6 : 2, sh = (q, k, z) => { const r = q.slice(); r[0] = z; r[1] = Math.max(0.02, q[1] - k); r[2] = q[2] - k; r[3] = q[3] + k; return r; };
    inn.push(sh(D[0], w * 0.7, z0 + w * 0.25)); inn.push(sh(D[0], w, z0 + w));
    for (let i = 1; i <= nI; i++) { const z = z0 + w + (o.depth - w) * i / nI, q = sec(D, z), k = w + (o.taper || 0.12) * q[1] * i / nI; inn.push(sh(q, k, z)); }
    const inner = skin(inn, o.inner || M.duct, { dense: true, seg: o.seg, rake: o.rake, open: 'fa' }); g.add(inner);
    const e = inn[inn.length - 1], face = skin([[e[0] - 0.02].concat(e.slice(1)), e], o.fan ? fanMat() : M.hole, { dense: true, unit: false, seg: o.seg }); if (!o.fan) g.add(face);
    else { const f = new T.Mesh(new T.CircleGeometry(e[1] * 1.01, 40), fanMat()); f.rotation.y = Math.PI; f.position.set(e[7], (e[2] + e[3]) / 2, e[0] - 0.02); g.add(f); const sp = fus([[-0.42, 0], [-0.3, 0.12], [0, 0.26]].map((q) => [q[0] * e[1], q[1] * e[1]]), 1, 1, M.blade, 16); sp.position.copy(f.position); g.add(sp);
      if (K.full) { const p = [], q = [], ix = [], R = e[1], N = 26; for (let i = 0; i <= N; i++) { const t = i / N, a = t * 5.6, r = (0.02 + t * 0.19) * R, z = (r < 0.12 * R ? -0.42 + r / R : -0.3 + (r / R - 0.12) * 2.14) * R - 0.012; [0, 1].forEach((k) => { const w = r + (k ? 0.035 * R * (0.4 + t) : 0); p.push(Math.cos(a) * w, Math.sin(a) * w, z + (k ? 0.03 * R * (0.4 + t) : 0) - 0.006 * R); q.push(k, t); }); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const sw = new T.Mesh(quads(p, q, ix, 'u'), M.white); sw.position.copy(f.position); g.add(sw); } } // the white swirl that shows a turning engine
    g.userData.out = out; return g;
  };
  let fanM = null;
  function fanMat() {
    if (fanM) return fanM; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#050607'; x.fillRect(0, 0, 512, 512); x.translate(256, 256);
    for (let i = 0; i < 30; i++) { x.save(); x.rotate(i / 30 * Math.PI * 2); const g = x.createLinearGradient(-20, 0, 34, 0); g.addColorStop(0, '#14171a'); g.addColorStop(0.35, '#a9b0b7'); g.addColorStop(0.7, '#7d858d'); g.addColorStop(1, '#2b3036'); x.fillStyle = g; x.beginPath(); x.moveTo(-6, -58); x.quadraticCurveTo(-34, -150, -8, -254); x.lineTo(34, -250); x.quadraticCurveTo(2, -150, 10, -58); x.closePath(); x.fill(); x.restore(); }
    const g = x.createRadialGradient(0, 0, 10, 0, 0, 256); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.85, 'rgba(0,0,0,0.05)'); g.addColorStop(1, 'rgba(0,0,0,0.5)'); x.fillStyle = g; x.fillRect(-256, -256, 512, 512);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; fanM = std(0xffffff, 0.25, 0.5, { map: t }); fanM.userData.noPaint = true; return fanM;
  }

  // ---------- wings and fins with a real aerofoil section
  const foilY = (c) => { c = clamp(c, 0, 1); return 5 * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c * c * c - 0.1036 * c * c * c * c); }; // half thickness, for unit thickness
  function span(poly, si, zi, s) { let lo = 1e9, hi = -1e9; for (let i = 0; i < poly.length; i++) { const A = poly[i], B = poly[(i + 1) % poly.length], a = A[si], b = B[si]; if ((a <= s && b >= s) || (b <= s && a >= s)) { if (Math.abs(a - b) < 1e-9) continue; const z = A[zi] + (B[zi] - A[zi]) * (s - a) / (b - a); lo = Math.min(lo, z); hi = Math.max(hi, z); } } return hi < lo ? null : [lo, hi]; }
  const thick = (full, si, zi, t) => { let sm = 1e9, sx = -1e9; full.forEach((p) => { sm = Math.min(sm, p[si]); sx = Math.max(sx, p[si]); }); const e = (sx - sm) * 1e-4; let cm = 0; for (let i = 0; i <= 8; i++) { const q = span(full, si, zi, sm + e + (sx - sm - 2 * e) * i / 8); if (q) cm = Math.max(cm, q[1] - q[0]); }
    return (s, z) => { const q = span(full, si, zi, clamp(s, sm + e, sx - e)); if (!q) return 0.004; const c = Math.max(0.02, q[1] - q[0]); return Math.max(0.004, t * Math.pow(c / cm, 0.85) * foilY((z - q[0]) / c)); }; };
  // poly: the outline of this piece, full: the outline of the whole surface it was cut from (sets the thickness, so pieces stay flush)
  // zi: 1 for wings ([x, z] points), 0 for fins ([z, y] points); half: +1/-1 keeps only the upper/lower skin
  function foil(poly, full, zi, t, half, main) {
    const si = 1 - zi, H = thick(full, si, zi, t), S = [...new Set(poly.map((p) => +p[si].toFixed(5)))].sort((a, b) => a - b), MC = K.full ? 12 : 6, pos = [], uv = [], idx = [];
    const put = (s, y, z) => { if (zi) { pos.push(s, y, z); uv.push(s, z); } else { pos.push(-y, s, z); uv.push(s, z); } return pos.length / 3 - 1; };
    const strips = []; for (let i = 0; i < S.length - 1; i++) if (S[i + 1] - S[i] > 1e-4) { const n = Math.max(1, Math.min(6, Math.ceil((S[i + 1] - S[i]) / (K.full ? 1.6 : 6)))); for (let k = 0; k < n; k++) strips.push([S[i] + (S[i + 1] - S[i]) * k / n, S[i] + (S[i + 1] - S[i]) * (k + 1) / n, S[i], S[i + 1]]); }
    let prev = null;
    strips.forEach((st, n) => {
      const e = (st[3] - st[2]) * 1e-4, qa = span(poly, si, zi, Math.max(st[0], st[2] + e)), qb = span(poly, si, zi, Math.min(st[1], st[3] - e)); if (!qa || !qb) return;
      const col = (s, q) => { const up = [], lo = [], zs = [], F = main ? span(full, si, zi, clamp(s, S[0] + 1e-4, S[S.length - 1] - 1e-4)) : null; for (let j = 0; j <= MC; j++) { const u = j / MC, c = (1 - Math.cos(u * Math.PI)) / 2 * 0.6 + u * u * 0.4, z = F ? clamp(F[0] + (F[1] - F[0]) * c, q[0], q[1]) : q[0] + (q[1] - q[0]) * c, y = H(s, z); zs.push(z); up.push(put(s, half === -1 ? 0 : y, z)); lo.push(put(s, half === 1 ? 0 : -y, z)); } return { up, lo, s, q, zs }; };
      const A = col(st[0], qa), B = col(st[1], qb);
      const f = zi ? 1 : -1, tri = (a, b, c) => (f > 0 ? idx.push(a, b, c) : idx.push(a, c, b));
      for (let j = 0; j < MC; j++) { tri(A.up[j], A.up[j + 1], B.up[j]); tri(A.up[j + 1], B.up[j + 1], B.up[j]); tri(A.lo[j], B.lo[j], A.lo[j + 1]); tri(A.lo[j + 1], B.lo[j], B.lo[j + 1]); }
      const wall = (z, s, q0, q1, s1) => { const a = put(s, half === -1 ? 0 : H(s, q0), q0), b = put(s, half === 1 ? 0 : -H(s, q0), q0), c = put(s1, half === -1 ? 0 : H(s1, q1), q1), d = put(s1, half === 1 ? 0 : -H(s1, q1), q1); if (z) { tri(a, b, c); tri(b, d, c); } else { tri(a, c, b); tri(b, c, d); } };
      wall(1, st[0], qa[1], qb[1], st[1]); wall(0, st[0], qa[0], qb[0], st[1]);
      const end = (E, d, O) => { // O: the neighbouring section, where the skin carries on past this station
        const on = (j) => O && Math.min(E.zs[j], E.zs[j + 1]) >= O[0] - 1e-3 && Math.max(E.zs[j], E.zs[j + 1]) <= O[1] + 1e-3; const u = [], l = []; for (let j = 0; j <= MC; j++) { const c = E.up[j] * 3, k = E.lo[j] * 3; u.push(pos.length / 3); pos.push(pos[c], pos[c + 1], pos[c + 2]); uv.push(0, pos[c + 2]); l.push(pos.length / 3); pos.push(pos[k], pos[k + 1], pos[k + 2]); uv.push(0.1, pos[k + 2]); } for (let j = 0; j < MC; j++) { if (on(j)) continue; if (d) { tri(u[j], u[j + 1], l[j]); tri(u[j + 1], l[j + 1], l[j]); } else { tri(u[j], l[j], u[j + 1]); tri(u[j + 1], l[j], l[j + 1]); } } };
      const jump = !prev || Math.abs(prev.q[0] - qa[0]) + Math.abs(prev.q[1] - qa[1]) > 0.02; if (jump) { end(A, 1, main && prev ? prev.q : null); if (prev) end(prev, 0, main ? qa : null); }
      prev = B; if (n === strips.length - 1) end(B, 0);
    });
    return quads(pos, uv, idx, 'm');
  }
  K.wing = (pts, t, mat) => new T.Mesh(foil(pts, pts, 1, t), mat);
  K.fin = (pts, t, mat) => new T.Mesh(foil(pts, pts, 0, t), mat);

  // ---------- hinged control surfaces
  // An outline is notched along chosen edges and the removed strips become separate panels on pivots, so flaps, ailerons, slats, elevators
  // and rudders really move. def: { e: edge index (pts[e] -> pts[e+1]), c: chord in metres, le: leading edge, taper, segs: [[f0, f1, kind, maxAngle], ...] }
  function cutOutline(pts, defs, zi) {
    const si = 1 - zi, n = pts.length, out = [], panels = [], gp = 0.004;
    for (let i = 0; i < n; i++) {
      const A = pts[i], B = pts[(i + 1) % n], d = defs.find((q) => q.e === i);
      out.push(A); if (!d) continue;
      const rev = Math.abs(A[si]) > Math.abs(B[si]), I = rev ? B : A, O = rev ? A : B, off = d.le ? d.c : -d.c;
      const E = (f) => [I[0] + (O[0] - I[0]) * f, I[1] + (O[1] - I[1]) * f], Hh = (f) => { const p = E(f); p[zi] += off * (1 - (d.taper || 0) * f); return p; };
      const path = [];
      d.segs.forEach((sg) => { const f0 = sg[0], f1 = sg[1]; path.push(E(f0), Hh(f0), Hh(f1), E(f1));
        panels.push({ kind: sg[2], max: sg[3], le: !!d.le, quad: [Hh(f0 + gp), Hh(f1 - gp), E(f1 - gp), E(f0 + gp)], h0: Hh(f0), h1: Hh(f1), e1: E(f1), c: d.c * (1 - (d.taper || 0) * f1) }); });
      if (rev) path.reverse();
      path.forEach((p) => out.push(p));
    }
    return { out, panels };
  }
  const regSurf = (m, rec) => { (m.userData.surf || (m.userData.surf = [])).push(rec); };
  const mirrored = (m, grp, side) => { if (side < 0) { const f = new T.Group(); f.scale.x = -1; f.add(grp); m.add(f); } else m.add(grp); };
  // a flat plate hinged at its front edge (speed brakes, spoilers)
  const plate = K.plate = function (m, parent, o) {
    if (!K.full) return;
    const holder = new T.Group(); holder.position.set(o.x, o.y, o.z); holder.rotation.order = 'YXZ'; holder.rotation.y = -(o.sweep || 0); holder.rotation.x = o.tilt || 0; holder.rotation.z = o.bank || 0;
    const pv = new T.Group(), th = o.th || 0.03, g = new T.BoxGeometry(o.w, th, o.len); g.translate(0, 0, o.len / 2); g.userData.k = 'm';
    pv.add(new T.Mesh(g, o.mat)); holder.add(pv); parent.add(holder);
    regSurf(m, { kind: o.kind || 'brake', max: o.max || 0.8, pivot: pv, axis: XA, sgn: o.up ? -1 : 1, side: o.side || 1 });
  };
  K.ctl = function (m, zi, pts, t, mat, defs, place, mirror, o) {
    o = o || {}; const H = thick(pts, 1 - zi, zi, t);
    const tip = pts.reduce((a, p) => (Math.abs(p[1 - zi]) > Math.abs(a[1 - zi]) ? p : a), pts[0]);
    if (zi && !m.userData.tipAt) { const g0 = new T.Group(); place(g0); g0.updateMatrix(); const q = span(pts, 0, 1, Math.abs(tip[0]) * 0.999); m.userData.tipAt = new V3(tip[0], 0, q ? q[0] + (q[1] - q[0]) * 0.35 : tip[1]).applyMatrix4(g0.matrix); m.userData.tipAft = new V3(tip[0], 0, q ? q[1] : tip[1]).applyMatrix4(g0.matrix); }
    if (K.full && K.wicks) { // static dischargers on the fixed part of the trailing edge, next to the tip
      const S = tip[1 - zi]; [0.985, 0.968].forEach((f) => { const q = span(pts, 1 - zi, zi, S * f); if (!q) return; const g = new T.Group(), a = zi ? new V3(S * f, 0, q[1] - 0.02) : new V3(0, S * f, q[1] - 0.02); g.add(limb(a, a.clone().add(new V3(0, 0, 0.16 * K.wicks)), 0.006 * K.wicks, M.dark, 0.003 * K.wicks, 5)); place(g); if (mirror) both(m, g); else m.add(g); }); }
    if (!K.full || !defs || !defs.length) { const w = new T.Mesh(foil(pts, pts, zi, t), mat); place(w); if (mirror) both(m, w); else m.add(w); return; }
    const cut = cutOutline(pts, defs, zi), mainG = foil(cut.out, pts, zi, t, 0, true);
    const parts = cut.panels.map((p) => {
      const split = p.kind === 'ailb' || p.kind === 'split', geos = split ? [foil(p.quad, pts, zi, t, 1), foil(p.quad, pts, zi, t, -1)] : [foil(p.quad, pts, zi, t)];
      geos.forEach((g) => (zi ? g.translate(-p.h0[0], 0, -p.h0[1]) : g.translate(0, -p.h0[1], -p.h0[0])));
      return { p, geos, split, pos: zi ? new V3(p.h0[0], 0, p.h0[1]) : new V3(0, p.h0[1], p.h0[0]), axis: (zi ? new V3(p.h1[0] - p.h0[0], 0, p.h1[1] - p.h0[1]) : new V3(0, p.h1[1] - p.h0[1], p.h1[0] - p.h0[0])).normalize() };
    });
    (mirror ? [1, -1] : [1]).forEach((side) => {
      const grp = new T.Group(); place(grp); grp.add(new T.Mesh(mainG, mat));
      parts.forEach((pt) => {
        pt.geos.forEach((geo, gi) => {
          const pv = new T.Group(); pv.position.copy(pt.pos); pv.add(new T.Mesh(geo, o.mat2 || mat)); grp.add(pv);
          regSurf(m, { kind: pt.split ? pt.p.kind + (gi ? 'L' : 'U') : pt.p.kind, max: pt.p.max, pivot: pv, axis: pt.axis, sgn: pt.p.le ? -1 : 1, side });
        });
        if (zi && (pt.p.kind === 'flap' || pt.p.kind === 'flaperon')) { grp.updateMatrix(); const v = new V3(pt.p.e1[0], 0, pt.p.e1[1]).applyMatrix4(grp.matrix); (m.userData.flapTips || (m.userData.flapTips = [])).push([v.x * side, v.y, v.z]); }
      });
      // spoilers lie on the skin: [x, z, width, length, sweep, under, kind, max]
      (o.plates || []).forEach((q) => { const u = q[5] ? -1 : 1, y0 = H(q[0], q[1]), y1 = H(q[0], q[1] + q[3]); plate(m, grp, { x: q[0], y: u * (y0 + 0.004), z: q[1], w: q[2], len: q[3], sweep: q[4], tilt: u * Math.atan2(y0 - y1, q[3]), up: !q[5], kind: q[6] || 'spoiler', max: q[7] || 0.75, mat: o.mat2 || mat, side, th: 0.025 }); });
      mirrored(m, grp, side);
    });
  };
  // a surface that pivots as a whole about a spanwise (wing) or vertical (fin) axis at chord position zp
  K.allMove = function (m, zi, pts, t, mat, zp, place, mirror, kind, max) {
    if (!K.full) { const w = new T.Mesh(foil(pts, pts, zi, t), mat); place(w); if (mirror) both(m, w); else m.add(w); return; }
    const g = foil(pts, pts, zi, t); g.translate(0, 0, -zp);
    (mirror ? [1, -1] : [1]).forEach((side) => {
      const grp = new T.Group(); place(grp); const pv = new T.Group(); pv.position.z = zp; pv.add(new T.Mesh(g, mat)); grp.add(pv);
      regSurf(m, { kind, max, pivot: pv, axis: zi ? XA : YA, sgn: 1, side }); mirrored(m, grp, side);
    });
  };

  // ---------- engines
  // variable exhaust nozzles built from overlapping petals: they close down at military power and open again in afterburner
  function petals(r1, r2, len, n, saw) { // saw: how far the petals run out to a point
    const pos = [], uv = [], idx = [], prof = [[0, r1], [len * 0.28, r1 * 1.0], [len * 0.62, r1 * 0.96 + r2 * 0.02], [len, r2]], C = n * 4;
    prof.forEach((p, i) => { for (let k = 0; k <= C; k++) { const q = k % 4, a = (Math.floor(k / 4) + (saw ? [0, 0.46, 0.92, 0.96] : [0, 0.8, 0.86, 0.94])[q]) / n * Math.PI * 2, d = i === 0 ? 0 : (q >= (saw ? 3 : 2) ? 0.035 * r1 : 0); pos.push(Math.cos(a) * (p[1] - d), Math.sin(a) * (p[1] - d), p[0] + (saw && i === 3 && q === 1 ? saw : 0)); uv.push(a * p[1], p[0]); } });
    for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < C; k++) { const a = i * (C + 1) + k, b = a + 1, c = a + C + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    return quads(pos, uv, idx, 'm');
  }
  K.nozzle = function (m, r1, r2, len, x, y, z, twin, saw) {
    const ud = m.userData; ud.soot = r1; if (!ud.abMat) { ud.abMat = new T.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.9, metalness: 0.2, emissive: 0xff7a30, emissiveIntensity: 0, side: T.DoubleSide }); ud.abMat.userData.noPaint = true; }
    (twin ? [1, -1] : [1]).forEach((sd) => {
      const nz = new T.Group(); nz.position.set(x * sd, y, z);
      if (!K.full) { nz.add(K.cyl(r1, r2, len, M.nozzle, true)); const c = new T.Mesh(new T.CircleGeometry(r1 * 0.95, 14), M.hole); c.position.z = -len * 0.2; nz.add(c); m.add(nz); return; }
      const g = petals(r1, r2, len, 15, saw); g.translate(0, 0, -len / 2); nz.add(new T.Mesh(g, M.nozzle));
      nz.add(at(fus([[-len * 0.9, r1 * 0.9], [-len * 0.15, r2 * 0.72], [len * 0.12, r2 * 0.74], [len / 2 - 0.01, r2 * 0.97]], 1, 1, M.burn, 30), 0, 0, 0));
      const f = new T.Mesh(new T.CircleGeometry(r1 * 0.92, 28), ud.abMat); f.position.z = -len * 0.88; nz.add(f);
      nz.add(at(fus([[-len * 0.88, r1 * 0.34], [-len * 0.6, r1 * 0.26], [-len * 0.4, 0]], 1, 1, M.burn, 14), 0, 0, 0));
      for (let i = 0; i < 3; i++) nz.add(at(new T.Mesh(new T.TorusGeometry(r1 * (0.42 + i * 0.18), 0.012, 4, 26), M.nozzle), 0, 0, -len * 0.88 + 0.006));
      m.add(nz); (ud.nozzles || (ud.nozzles = [])).push(nz);
    });
  };

  // afterburner plume: a soft shell whose brightness follows the path through it, with standing shock diamonds
  const FV = `#include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 vN; varying vec3 vV; varying float vZ; varying float vA;
    void main(){ vZ = uv.y; vA = uv.x; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv;
      #include <logdepthbuf_vertex>
    }`;
  const FF = `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform float t; uniform float core; varying vec3 vN; varying vec3 vV; varying float vZ; varying float vA;
    float h(float n){ return fract(sin(n) * 43758.5453); } float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); float n = i.x + i.y * 57.0; return mix(mix(h(n), h(n + 1.0), f.x), mix(h(n + 57.0), h(n + 58.0), f.x), f.y); }
    void main(){
      #include <logdepthbuf_fragment>
      float e = abs(dot(normalize(vN), normalize(vV))), s = smoothstep(0.0, 0.85, e); s *= s;
      float n = ns(vec2(vA * 9.0, vZ * 7.0 - t * 14.0)) * 0.6 + ns(vec2(vA * 21.0, vZ * 19.0 - t * 26.0)) * 0.4;
      float fade = pow(1.0 - vZ, core > 0.5 ? 1.2 : 1.7) * smoothstep(0.0, 0.03, vZ);
      float d = pow(0.5 + 0.5 * cos(vZ * 44.0 * (1.0 + vZ * 0.5)), 5.0) * (1.0 - smoothstep(0.1, 0.75, vZ));
      vec3 c = core > 0.5 ? mix(vec3(0.55, 0.62, 1.5), vec3(1.7, 0.75, 0.3), smoothstep(0.0, 0.6, vZ)) * 1.6 + vec3(2.6, 2.0, 1.5) * d : mix(vec3(0.62, 0.42, 1.0), vec3(1.5, 0.5, 0.14), smoothstep(0.05, 0.5, vZ));
      gl_FragColor = vec4(c * s * fade * (0.55 + 0.75 * n) * (core > 0.5 ? 0.8 : 0.5), 1.0); }`;
  const flameU = K.flameT = { value: 0 }; const flameM = [0, 1].map((k) => new T.ShaderMaterial({ uniforms: { t: flameU, core: { value: k } }, vertexShader: FV, fragmentShader: FF, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false }));
  K.flames = function (model, engines, r, len) {
    const flames = [], shell = (k, L) => { const p = [], uv = [], ix = [], N = 14, C = 20; for (let i = 0; i <= N; i++) { const z = i / N, rr = r * k * (1 + 0.28 * Math.sin(Math.min(1, z * 3) * Math.PI) * 0.5) * Math.pow(1 - z, 0.55); for (let j = 0; j <= C; j++) { const a = j / C * Math.PI * 2; p.push(Math.cos(a) * rr, Math.sin(a) * rr, z * L); uv.push(j / C, z); } } for (let i = 0; i < N; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, b = a + 1, c = a + C + 1, d = c + 1; ix.push(a, b, c, b, d, c); } return quads(p, uv, ix); };
    const g0 = shell(0.92, len), g1 = shell(0.55, len * 0.72);
    engines.forEach((e) => { const grp = new T.Group(); grp.position.set(e[0], e[1], e[2] - 0.35 * r); const a = new T.Mesh(g0, flameM[0]), b = new T.Mesh(g1, flameM[1]); a.renderOrder = b.renderOrder = 3; grp.add(a, b); grp.visible = false; model.add(grp); flames.push(grp); });
    model.userData.flames = flames;
  };

  // ---------- canopy: a glass blister with its metal frame, over a dark cabin
  // rows: [z, halfWidth, top, sill]; frames: z positions of the hoops
  // how each canopy opens. from/to: the part that moves (left out: from the front, to the end); hinge: 'aft' the front rises, 'fore' the back
  // rises, 'side' it swings over to the right, 'slide' it runs back over the spine
  const LID = { f16: { to: -2.95, hinge: 'aft' }, f22: { hinge: 'aft' }, f35: { hinge: 'fore' }, su27: { from: -6.75, hinge: 'aft' }, su57: { from: -6.55, to: -4.7, hinge: 'slide' }, a10: { from: -6.0, hinge: 'aft' }, mig29: { from: -5.15, hinge: 'aft' }, rafale: { from: -5.1, hinge: 'side' }, typhoon: { from: -5.4, hinge: 'aft' }, j20: { hinge: 'aft' }, sr71: { from: -11.75, to: -10.25, hinge: 'aft' } };
  // k: 0 shut .. 1 open
  K.openLid = function (ud, k) {
    const L = ud.lid, h = ud.lidHow; if (!L) return; const y = h.y; L.rotation.set(0, 0, 0); L.position.set(0, 0, 0);
    if (h.hinge === 'slide') { L.position.set(0, 0.16 * Math.min(1, k * 4), (h.z1 - h.z0) * 0.8 * Math.max(0, k * 1.15 - 0.15)); return; }
    if (h.hinge === 'side') { const a = -1.0 * k; L.rotation.z = a; L.position.set(h.x - h.x * Math.cos(a) + y * Math.sin(a), y - h.x * Math.sin(a) - y * Math.cos(a), 0); return; }
    const a = (h.hinge === 'fore' ? -0.62 : 0.72) * k, z = h.hinge === 'fore' ? h.z0 : h.z1; L.rotation.x = a; L.position.set(0, y - y * Math.cos(a) + z * Math.sin(a), z - y * Math.sin(a) - z * Math.cos(a));
  };
  K.canopy = function (core, hull, rows, frames, mat) {
    const R = rows.map((r) => [r[0], r[1], r[2], r[3] - 0.1, r[3]]), hide = (o) => { o.userData.fpHide = true; core.add(o); return o; }, z0 = rows[0][0], z1 = rows[rows.length - 1][0];
    // the part that opens is a glass of its own, hung in a group that can move: see LID
    const ud = core.parent.userData, how = K.full && LID[K.id], cutAt = (v, d) => (v == null ? d : v), all = dense(R, { half: true, n: 2 }), a0 = how ? cutAt(how.from, z0) : z0, a1 = how ? cutAt(how.to, z1) : z1, lid = new T.Group();
    const gopt = { half: true, n: 2, seg: K.full ? 44 : 20, dense: true }, cut = (p, q) => { const L = all.filter((r) => r[0] > p + 0.01 && r[0] < q - 0.01); L.unshift(sec(all, p)); L.push(sec(all, q)); return L; };
    const gl = skin(all, K.glass, gopt), into = (o, z) => { if (how && z > a0 - 0.001 && z < a1 + 0.001) { o.userData.fpHide = true; lid.add(o); } else hide(o); };
    if (!how) { gl.renderOrder = 2; hide(gl); } else { core.add(lid); ud.lid = lid; ud.lidHow = Object.assign({ z0: a0, z1: a1 }, how); [[z0, a0], [a0, a1], [a1, z1]].forEach((p) => { if (p[1] - p[0] < 0.02) return; const s = skin(cut(p[0], p[1]), K.glass, gopt); s.renderOrder = 2; into(s, (p[0] + p[1]) / 2); }); }
    const HR = hull.userData.loft.rows, RD = dense(R, {}); if (how) { const h = ud.lidHow, q = sec(RD, h.hinge === 'side' ? (h.z0 + h.z1) / 2 : h.hinge === 'fore' ? h.z0 : h.z1); h.y = q[4]; h.x = q[1]; } ud.sill = (z) => { const q = sec(RD, z); return [q[1], q[4]]; }; // the tub: a dark lining over the part of the hull that lies under the glass
    { const cab = []; for (let i = 0; i <= 12; i++) { const z = z0 + (z1 - z0) * (0.05 + 0.9 * i / 12), q = sec(RD, z), h = sec(HR, z), sl = q[4]; cab.push([z, q[1] * 0.985, Math.min(Math.max(h[2] + 0.02, sl + 0.02), sl + (q[2] - sl) * 0.9), sl - 0.1, sl - 0.02]); } hide(skin(cab, M.cabin, { half: true, n: 4.5, sub: 1, seg: 30 })); }
    if (!K.full) return gl;
    const F = mat || M.seal; [[z0, a0], [a0, a1], [a1, z1]].forEach((p) => { if (p[1] - p[0] > 0.06) [[0, 7], [173, 180]].forEach((a) => into(patch(gl, p[0] + 0.02, p[1] - 0.02, a[0], a[1], F, { lift: 0.007, nz: 24, na: 3 }), (p[0] + p[1]) / 2)); });
    frames.forEach((f) => { const at0 = how && Math.abs(f - a0) < 0.01, at1 = how && Math.abs(f - a1) < 0.01; if (at0 || at1) { into(patch(gl, f - 0.035, f - 0.002, 0, 180, F, { lift: 0.008, nz: 1, na: 24 }), f - 0.02); into(patch(gl, f + 0.002, f + 0.035, 0, 180, F, { lift: 0.008, nz: 1, na: 24 }), f + 0.02); } else into(patch(gl, f - 0.035, f + 0.035, 0, 180, F, { lift: 0.008, nz: 1, na: 24 }), f); });
    return gl;
  };

  // ---------- probing the finished skin, so that everything bolted to it really touches it
  const RC = new T.Raycaster(), _o = new V3(), _d = new V3();
  function probe(m, ox, oy, oz, dx, dy, dz, skip) {
    const list = []; m.traverse((o) => { if (o.isMesh && o.visible && !o.material.transparent && !(skip && skip(o)) && o.material.blending !== T.AdditiveBlending) list.push(o); });
    RC.set(_o.set(ox, oy, oz), _d.set(dx, dy, dz)); RC.far = 500; const h = RC.intersectObjects(list, false); return h.length ? h[0].point : null;
  }
  K.under = (m, x, z, skip) => { const p = probe(m, x, -90, z, 0, 1, 0, skip); return p ? p.y : null; };
  K.over = (m, x, z, skip) => { const p = probe(m, x, 90, z, 0, -1, 0, skip); return p ? p.y : null; };
  K.behind = (m, x, y) => { const p = probe(m, x, y, 90, 0, 0, -1); return p ? p.z : null; };

  // many heights on one finished model: its triangles laid out once, then each look-up is a quick scan. under/over as above
  K.heights = function (m) {
    const L = [], v = new V3(); m.updateMatrixWorld(true); m.traverse((o) => { if (!o.isMesh || !o.visible || o.material.transparent || o.material.blending === T.AdditiveBlending) return; const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, W = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); W[i * 3] = v.x; W[i * 3 + 1] = v.y; W[i * 3 + 2] = v.z; } for (let i = 0; i < n; i++) { const k = (I ? I.getX(i) : i) * 3; L.push(W[k], W[k + 1], W[k + 2]); } });
    const A = new Float32Array(L), at = (x, z, s) => { let y = null; for (let i = 0; i < A.length; i += 9) { const ax = A[i] - x, bx = A[i + 3] - x, cx = A[i + 6] - x; if ((ax > 0 && bx > 0 && cx > 0) || (ax < 0 && bx < 0 && cx < 0)) continue; const az = A[i + 2] - z, bz = A[i + 5] - z, cz = A[i + 8] - z; if ((az > 0 && bz > 0 && cz > 0) || (az < 0 && bz < 0 && cz < 0)) continue; const u = bx * cz - cx * bz, w = cx * az - ax * cz, t = ax * bz - bx * az, d = u + w + t; if (!d || (d > 0 ? u < 0 || w < 0 || t < 0 : u > 0 || w > 0 || t > 0)) continue; const h = (A[i + 1] * u + A[i + 4] * w + A[i + 7] * t) / d; if (y === null || h * s > y * s) y = h; } return y; };
    return { under: (x, z) => at(x, z, -1), over: (x, z) => at(x, z, 1) };
  };

  // ---------- landing gear: legs that swing into their bays behind doors, sprung oleo struts, spinning wheels
  // o: { nz, mz: nose/main z, tr: main track, rx: main leg root x (if the leg splays), r: main wheel radius, nr, twin, ntwin, bogie, nose/main: fold, noseXs, mainZs }
  K.gear = function (model, s, o) {
    const g = new T.Group(), ud = model.userData, HT = K.heights(model);
    const roots = [], nr = o.nr || o.r * 0.75;
    (o.noseXs || [0]).forEach((nx, i) => roots.push({ x: nx, rx: nx, z: o.nz, r: nr, dbl: o.ntwin != null ? o.ntwin : o.twin, nose: true, phase: -0.06 + i * 0.03 }));
    (o.mainZs || [0]).forEach((dz, i) => [1, -1].forEach((sd) => roots.push({ x: sd * o.tr, rx: sd * (o.rx || o.tr), z: o.mz + dz, r: o.r, dbl: o.twin, nose: false, phase: (sd < 0 ? 0.01 : 0) + (i % 3) * 0.02 })));
    roots.forEach((q, i) => { const p = roots[i - 1]; if (p && !q.nose && p.z === q.z && p.rx === -q.rx) { q.y = p.y; q.hd = p.hd; if (p.bx) { q.bx = [p.bx[1], p.bx[0]]; q.bz = p.bz; } return; } const y = HT.under(q.rx, q.z); if (y == null) console.error('gear: nothing above the leg', s.id, q.rx, q.z); q.y = y == null ? -0.5 : y; const o2 = HT.over(q.rx, q.z); q.hd = Math.min(q.r * 0.5, Math.max(0.02, ((o2 == null ? q.y : o2) - q.y) * 0.8));
      if (!K.full) return;
      // how far the skin stays level round the leg: the bay may reach only that far
      const reach = (dx, dz, max) => { let k = 0.05; for (let t = 0.05; t <= max; t += 0.05) { const u = HT.under(q.rx + dx * t, q.z + dz * t); if (u == null || Math.abs(u - q.y) > 0.05) break; k = t; } return k; }; q.bx = [reach(-1, 0, q.r * 1.6), reach(1, 0, q.r * 1.6)]; q.bz = [reach(0, -1, q.r * 1.8), reach(0, 1, q.r * 1.8)]; });
    const U = (x, z, d) => { const y = HT.under(x, z); return y == null ? d : y; }, doorsAt = roots.map((q) => { const L = s.gearH + q.y - q.r, fold = q.nose ? (o.nose || 'fwd') : (o.main || 'fwd'), dw = q.r * (q.dbl ? 1.0 : 0.62), dl = Math.min((L + q.r) * 1.0, q.nose ? 99 : 9), zc = q.z + (fold === 'aft' ? 1 : -1) * dl * 0.42; q.fold = fold; q.L = L; q.dw = dw; q.dl = dl; q.zc = zc; return !K.full || (fold === 'in' && !q.nose) ? [] : [1, -1].map((sd) => { const x = q.rx + sd * dw, a = U(x, zc - dl / 2, null), b = U(x, zc + dl / 2, null); return { sd, a: a == null ? (b == null ? q.y : b) : a, b: b == null ? (a == null ? q.y : a) : b }; }); });
    model.add(g); ud.gear = g;
    if (!K.full) {
      roots.forEach((q) => { g.add(limb(new V3(q.rx, q.y + 0.1, q.z), new V3(q.x, -s.gearH + q.r, q.z), q.r * 0.16, M.strut)); const wg = new T.CylinderGeometry(q.r, q.r, q.r * 0.55, 14); wg.rotateZ(Math.PI / 2); (q.dbl ? [-q.r * 0.45, q.r * 0.45] : [0]).forEach((k) => (o.bogie && !q.nose ? [-q.r * 1.1, q.r * 1.1] : [0]).forEach((bz) => g.add(at(new T.Mesh(wg, M.tire), q.x + k, -s.gearH + q.r, q.z + bz)))); });
      return;
    }
    ud.legs = []; ud.oleoD = o.r * 0.42; ud.gearArm = Math.abs(o.nz - o.mz);
    const brakeMat = ud.brakeMat = new T.MeshStandardMaterial({ color: 0x3a3d41, metalness: 0.7, roughness: 0.45, emissive: 0xff3a05, emissiveIntensity: 0 }); brakeMat.userData.noPaint = true;
    const lampMat = ud.lampMat = new T.MeshBasicMaterial({ color: 0x30343a, fog: false, toneMapped: false }); lampMat.userData.noPaint = true; const doorMat = o.door || K.paint(0x8a9096);
    const TIRE = new Map(), tire = (r) => { if (TIRE.has(r)) return TIRE.get(r); const p = [[0.62, -0.2], [0.8, -0.27], [0.95, -0.24], [0.995, -0.13], [0.972, -0.125], [0.972, -0.09], [1, -0.085], [1, -0.02], [0.972, -0.015], [0.972, 0.015], [1, 0.02], [1, 0.085], [0.972, 0.09], [0.972, 0.125], [0.995, 0.13], [0.95, 0.24], [0.8, 0.27], [0.62, 0.2]].map((q) => new T.Vector2(q[0] * r, q[1] * r)); const tg = new T.LatheGeometry(p, 26); tg.rotateZ(Math.PI / 2); TIRE.set(r, tg); return tg; };
    roots.forEach((q, qi) => {
      const { x, z, r, dbl, nose, L, fold } = q, off = x - q.rx, root = new T.Group(); root.position.set(q.rx, q.y, z); g.add(root);
      const piv = new T.Group(); root.add(piv); const steer = new T.Group(); piv.add(steer);
      const knee = (f) => new V3(off * Math.min(1, f / 0.55), -L * f, 0); // a splayed leg runs outward, then straight down to the axle
      steer.add(limb(new V3(0, Math.min(r * 0.35, q.hd), 0), knee(0.55), r * 0.19, M.strutW, r * 0.17, 14)); if (off) steer.add(limb(knee(0.55), knee(0.66), r * 0.17, M.strutW, r * 0.17, 14));
      steer.add(at(new T.Mesh(new T.CylinderGeometry(r * 0.215, r * 0.215, r * 0.14, 14), M.strut), off, -L * 0.6, 0));
      steer.add(limb(new V3(0, Math.min(r * 0.2, q.hd), fold === 'aft' ? r * 1.1 : -r * 1.1), knee(0.46), r * 0.075, M.strut)); if (!nose) steer.add(limb(new V3(-Math.sign(x) * r * 0.8, Math.min(r * 0.25, q.hd), 0), knee(0.4), r * 0.07, M.strut));
      const low = new T.Group(); low.position.x = 0; steer.add(low);
      low.add(limb(new V3(off, -L * 0.42, 0), new V3(off, -L, 0), r * 0.115, M.strut, r * 0.115, 14));
      steer.add(limb(new V3(off, -L * 0.56, r * 0.1), new V3(off, -L * 0.72, r * 0.42), r * 0.05, M.strutW)); low.add(limb(new V3(off, -L * 0.7, r * 0.42), new V3(off, -L * 0.94, r * 0.08), r * 0.05, M.strutW));   // torque links
      const bogie = !nose && o.bogie, zs = bogie ? [-r * 1.12, r * 1.12] : [0], xs = dbl ? [-r * 0.46, r * 0.46] : [nose ? 0 : Math.sign(x) * r * 0.36];
      if (bogie) low.add(at(box(r * 0.26, r * 0.26, r * 2.5, M.strutW), off, -L, 0));
      if (!dbl && nose) [-1, 1].forEach((sd) => low.add(limb(new V3(off + sd * r * 0.33, -L, 0), new V3(off + sd * r * 0.3, -L * 0.72 - 0, 0), r * 0.06, M.strutW)), low.add(at(box(r * 0.75, r * 0.14, r * 0.2, M.strutW), off, Math.min(-L + r * 1.08, -L * 0.7), 0)));   // fork
      const wheels = [];
      zs.forEach((wz) => {
        const ax = new T.Mesh(new T.CylinderGeometry(r * 0.09, r * 0.09, dbl ? r * 1.3 : r * 0.72, 10), M.strut); ax.rotation.z = Math.PI / 2; ax.position.set(off + (dbl ? 0 : xs[0] * 0.5), -L, wz); low.add(ax);
        xs.forEach((wx) => {
          const wh = new T.Group(); wh.position.set(off + wx, -L, wz);
          const hg = new T.CylinderGeometry(r * 0.64, r * 0.64, r * 0.3, 20); hg.rotateZ(Math.PI / 2); const cg = new T.CylinderGeometry(r * 0.2, r * 0.24, r * 0.46, 12); cg.rotateZ(Math.PI / 2);
          wh.add(new T.Mesh(tire(r), M.tire), new T.Mesh(hg, nose ? M.hub : brakeMat), new T.Mesh(cg, M.hub)); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; wh.add(at(box(r * 0.36, r * 0.1, r * 0.22, M.spoke), 0, Math.sin(a) * r * 0.42, Math.cos(a) * r * 0.42)); wh.children[wh.children.length - 1].rotation.x = -a; }
          low.add(wh); wheels.push(wh);
        });
      });
      const doors = [];
      if (fold === 'in') { const dx = Math.sign(x) * r * (dbl ? 0.95 : 0.7); piv.add(at(box(0.03, L * 0.7, r * 1.6, doorMat), off + dx, -L * 0.33, 0)); [-0.12, -0.45].forEach((f) => piv.add(limb(knee(-f), new V3(off + dx, L * f, 0), r * 0.05, M.strut))); } // door carried on the leg
      else doorsAt[qi].forEach((d) => { // twin bay doors hinged on the skin
        const dg = new T.BoxGeometry(q.dw, 0.03, q.dl); dg.translate(-d.sd * q.dw / 2, 0, 0); dg.userData.k = 'm'; const h = new T.Group(); h.position.set(d.sd * q.dw, (d.a + d.b) / 2 - q.y + 0.012, q.zc - z); h.rotation.x = -Math.atan2(d.b - d.a, q.dl); const dr = new T.Mesh(dg, doorMat); h.add(dr); root.add(h); doors.push({ o: dr, sd: d.sd });
      });
      { const w0 = Math.min(q.bx[0], q.dw * 0.85), w1 = Math.min(q.bx[1], q.dw * 0.85), l0 = Math.min(q.bz[0], q.dl * 0.4), l1 = Math.min(q.bz[1], q.dl * 0.4); root.add(at(box(w0 + w1, q.hd, l0 + l1, M.bay), (w1 - w0) / 2, q.hd / 2 - 0.012, (l1 - l0) / 2)); }
      if (nose) [-1, 1].forEach((sd) => { const c = K.cyl(r * 0.2, r * 0.13, r * 0.18, M.strut); steer.add(at(c, sd * r * 0.32, -L * 0.34, -r * 0.2)); const lp = new T.Mesh(new T.CircleGeometry(r * 0.17, 14), lampMat); lp.rotation.y = Math.PI; steer.add(at(lp, sd * r * 0.32, -L * 0.34, -r * 0.295)); steer.add(limb(new V3(0, -L * 0.34, 0), new V3(sd * r * 0.32, -L * 0.34, -r * 0.15), r * 0.05, M.strut)); }); // landing and taxi lights
      ud.legs.push({ root, piv, steer, low, fold, nose, x, L, r, doors, wheels, phase: q.phase });
    });
  };

  // ---------- missiles on their launch rails
  K.aam = function (len, r, col) {
    const g = new T.Group(), b = std(col || 0xd6dadd, 0.15, 0.45), h = std(0x8a7a52, 0.2, 0.5); b.userData.noPaint = h.userData.noPaint = true;
    g.add(fus([[-len / 2, 0], [-len / 2 + r * 1.2, r * 0.62], [-len / 2 + r * 4, r], [len / 2, r], [len / 2, r * 0.6]], 1, 1, b, 14)); g.add(at(fus([[-r * 0.5, r * 1.03], [r * 0.5, r * 1.03]], 1, 1, h, 14), 0, 0, -len * 0.12));
    const f0 = new T.Shape([[0, 0], [r * 2.6, len * 0.05], [r * 2.6, len * 0.085], [0, len * 0.09]].map((q) => new T.Vector2(q[0], q[1]))), f1 = new T.Shape([[0, 0], [r * 3.2, len * 0.08], [r * 3.2, len * 0.14], [0, len * 0.14]].map((q) => new T.Vector2(q[0], q[1])));
    [[f0, -len * 0.3], [f1, len * 0.34]].forEach((f) => { const sg = new T.ExtrudeGeometry(f[0], { depth: 0.008, bevelEnabled: false }); sg.rotateX(Math.PI / 2); for (let i = 0; i < 4; i++) { const ms = new T.Mesh(sg, b); ms.rotation.z = Math.PI / 4 + i * Math.PI / 2; ms.position.z = f[1]; g.add(ms); } });
    return g;
  };

  // ---------- markings: decals that follow the skin
  const decalC = new Map();
  K.decal = function (kind, txt, col) {
    const key = kind + '|' + (txt || '') + '|' + (col || ''); if (decalC.has(key)) return decalC.get(key);
    const c = document.createElement('canvas'), wide = kind === 'text'; c.width = wide ? 512 : 256; c.height = wide ? 128 : 256; const x = c.getContext('2d'), star = (cx, cy, r) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.382 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); x.fill(); }, disc = (r, f) => { x.fillStyle = f; x.beginPath(); x.arc(128, 128, r, 0, 7); x.fill(); };
    if (kind === 'text') { x.fillStyle = col || '#2b3036'; x.font = 'bold 104px "Arial Narrow", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 256, 68, 500); }
    else if (kind === 'usaf') { x.fillStyle = col || '#39424b'; x.fillRect(8, 96, 240, 56); disc(66, col || '#39424b'); x.clearRect(16, 104, 224, 40); disc(60, col || '#39424b'); x.fillStyle = 'rgba(190,198,205,0.95)'; star(128, 128, 58); }
    else if (kind === 'vvs') { x.fillStyle = '#f2f2ee'; star(128, 134, 122); x.fillStyle = '#1f3f9a'; star(128, 133, 112); x.fillStyle = '#f2f2ee'; star(128, 132, 100); x.fillStyle = '#c4161c'; star(128, 131, 88); }
    else if (kind === 'armee') { disc(110, '#c22a30'); disc(76, '#f1f1ee'); disc(42, '#20407f'); }
    else if (kind === 'raf') { disc(110, '#2c4a7d'); disc(52, '#b2363c'); }
    else if (kind === 'plaaf') { x.fillStyle = '#b01f24'; x.fillRect(8, 104, 240, 52); x.fillStyle = '#d9b03a'; x.fillRect(8, 122, 240, 16); x.fillStyle = '#d9b03a'; star(128, 134, 88); x.fillStyle = '#b01f24'; star(128, 133, 74); }
    else if (kind === 'warn') { x.strokeStyle = col || '#7a2a24'; x.lineWidth = 12; x.strokeRect(20, 20, 216, 216); x.fillStyle = col || '#7a2a24'; x.beginPath(); x.moveTo(128, 210); x.lineTo(56, 70); x.lineTo(200, 70); x.closePath(); x.fill(); }
    else if (kind === 'eject') { x.fillStyle = '#c9c4ba'; x.beginPath(); x.moveTo(128, 246); x.lineTo(10, 20); x.lineTo(246, 20); x.closePath(); x.fill(); x.fillStyle = '#b3261f'; x.beginPath(); x.moveTo(128, 220); x.lineTo(34, 34); x.lineTo(222, 34); x.closePath(); x.fill(); x.fillStyle = '#f1efe9'; x.font = 'bold 40px Arial, sans-serif'; x.textAlign = 'center'; x.fillText('DANGER', 128, 84, 140); x.font = 'bold 24px Arial, sans-serif'; x.fillText('EJECTION', 128, 114, 104); x.fillText('SEAT', 128, 140, 70); }
    else if (kind === 'shark') { // gums, teeth and eye of the 23rd Fighter Group, nose to the left
      x.beginPath(); x.moveTo(4, 118); x.bezierCurveTo(70, 104, 160, 112, 250, 46); x.bezierCurveTo(236, 120, 180, 214, 6, 206); x.closePath(); x.fillStyle = '#17191b'; x.fill(); x.save(); x.clip(); x.fillStyle = '#a3201d'; x.beginPath(); x.moveTo(-6, 132); x.bezierCurveTo(70, 118, 160, 126, 236, 70); x.bezierCurveTo(222, 126, 170, 200, -6, 194); x.fill(); x.fillStyle = '#efece4'; for (let i = 0; i < 9; i++) { const u = i / 9, px = u * 224, yt = 128 - 20 * u * u - 34 * u * u * u, w = 25 - i * 0.8; x.beginPath(); x.moveTo(px, yt - 4); x.lineTo(px + w, yt - 4 - u * 9); x.lineTo(px + w * 0.4, yt + 36 - u * 12); x.fill(); const yb = 198 - 4 * u - 66 * u * u * u; x.beginPath(); x.moveTo(px, yb + 4); x.lineTo(px + w, yb + 2 - u * 22); x.lineTo(px + w * 0.5, yb - 30 + u * 6); x.fill(); } x.restore();
      x.fillStyle = '#efece4'; x.beginPath(); x.ellipse(150, 62, 26, 17, -0.25, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = '#17191b'; x.stroke(); x.fillStyle = '#17191b'; x.beginPath(); x.arc(144, 62, 9, 0, 7); x.fill(); }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const mt = new T.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0.05, side: T.DoubleSide }); mt.userData.noPaint = true; mt.userData.decal = true; decalC.set(key, mt); return mt;
  };
  // on a wing (zi 1) or fin (zi 0): centred at span s, chord z, size w (span) x h (chord); face +1 top/outboard, -1 underside
  K.mark = function (m, zi, pts, t, place, s, z, w, h, mat, face, o) {
    if (!K.full) return; o = o || {}; const H = thick(pts, 1 - zi, zi, t), N = 8, pos = [], uv = [], idx = [], grp = new T.Group(); place(grp);
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const a = i / N - 0.5, b = j / N - 0.5, sp = s + a * w, zz = z + b * h, y = face * (H(sp, zz) + 0.008); if (zi) { pos.push(sp, y, zz); uv.push(o.flip ? 0.5 - a : a + 0.5, 0.5 - b); } else { pos.push(y, sp, zz); uv.push((face > 0) !== !!o.flip ? 0.5 - b : 0.5 + b, a + 0.5); } }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = quads(pos, uv, idx, 'u'), nm = g.attributes.normal, up = zi ? 1 : 0; if (nm.array[up] * face < 0) for (let i = 0; i < nm.array.length; i++) nm.array[i] *= -1;
    const ms = new T.Mesh(g, mat); ms.renderOrder = 1; ms.userData.noCast = true; if (o.left) { const f = new T.Group(); f.scale.x = -1; grp.add(ms); f.add(grp); m.add(f); } else { grp.add(ms); m.add(grp); }
  };
  // on a body, both sides: centred at z and angle a (degrees above the waterline), length along z, height in degrees
  K.markBody = function (m, body, z, a, len, deg, mat) {
    if (!K.full) return; [[a - deg / 2, a + deg / 2, true], [180 - a - deg / 2, 180 - a + deg / 2, false]].forEach((q) => { const p = patch(body, z - len / 2, z + len / 2, q[0], q[1], mat, { unit: true, fu: q[2], fv: !q[2], lift: 0.007 }); p.renderOrder = 1; p.userData.noCast = true; p.userData.fpHide = true; m.add(p); });
  };
})();
