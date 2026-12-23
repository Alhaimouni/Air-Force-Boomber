// The devhouse: a cottage beside the main runway with a couple outside, heart-shaped plants all round it and a grey 1998
// Renault Laguna in the drive. Nothing in the game can damage it: World registers it as shielded, and FX keeps burn marks
// and lasting fires out of the garden.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, V3 = T.Vector3, PI = Math.PI;
  const DH = G.DEVHOUSE = { x: -105, z: 1490, ry: 1.0, R: 30, name: 'devhouse' };
  const S = 26; // garden heart: metres per unit
  // the heart curve, about one unit from its centre; t = 0 is the notch, t = PI the tip
  const heart = (t) => { const s = Math.sin(t); return [16 * s * s * s / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17]; };
  const garden = (t, k) => { const p = heart(t); return [p[0] * S * (k || 1), -p[1] * S * (k || 1)]; }; // the tip points out of the front gate (+z)
  const T_GATE = PI - 0.49, col = new T.Color();

  // ---------- one merged mesh from many coloured parts
  class Parts {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
    add(geo, m4, hex, us, vs) {
      const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, nm = new T.Matrix3().getNormalMatrix(m4), v = new V3();
      col.set(hex);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m4); this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
        this.c.push(col.r, col.g, col.b); this.u.push(U ? U.getX(i) * (us || 1) : 0, U ? U.getY(i) * (vs || 1) : 0);
      }
      return this;
    }
    at(geo, hex, x, y, z, sx, sy, sz, rx, ry, rz, us, vs) {
      return this.add(geo, new T.Matrix4().compose(new V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'YXZ')), new V3(sx, sy, sz)), hex, us, vs);
    }
    box(hex, x, y, z, w, h, d, rx, ry, rz, us, vs) { return this.at(BOX, hex, x, y, z, w, h, d, rx, ry, rz, us, vs); }
    // a rounded limb from a to b
    limb(hex, a, b, r0, r1) {
      const A = new V3(...a), D = new V3(...b).sub(A), L = D.length(), g = new T.CylinderGeometry(r1, r0, L, 10, 1), q = new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize());
      this.add(g, new T.Matrix4().compose(A.clone().addScaledVector(D, 0.5), q, new V3(1, 1, 1)), hex);
      this.at(SPH, hex, a[0], a[1], a[2], r0, r0, r0); return this.at(SPH, hex, b[0], b[1], b[2], r1, r1, r1);
    }
    mesh(mat, cast) {
      const g = new T.BufferGeometry(), F = (a, n) => new T.Float32BufferAttribute(a, n);
      g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('uv', F(this.u, 2));
      const m = new T.Mesh(g, mat); m.castShadow = cast !== false; m.receiveShadow = true; return m;
    }
  }
  const BOX = new T.BoxGeometry(1, 1, 1), SPH = new T.SphereGeometry(1, 14, 10), DOT = new T.SphereGeometry(1, 6, 4);

  // ---------- small painted textures
  function canvasTex(w, h, paint, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  const grey = (v) => { v = Math.round(clamp(v, 0, 255)); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
  const leafTex = (r) => canvasTex(256, 256, (x) => {
    x.fillStyle = grey(135); x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1500; i++) { const px = r() * 256, py = r() * 256, a = r() * 6.28, l = 5 + r() * 5; x.fillStyle = grey(140 + i / 1500 * 75 + r() * 40);
      for (let ox = -256; ox <= 256; ox += 256) for (let oy = -256; oy <= 256; oy += 256) { if (px + ox < -12 || px + ox > 268 || py + oy < -12 || py + oy > 268) continue; x.beginPath(); x.ellipse(px + ox, py + oy, l, l * 0.5, a, 0, 6.3); x.fill(); } }
  }, true);
  const tileTex = (r) => canvasTex(256, 256, (x) => { // overlapping clay tiles, eight courses of eight
    for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const px = i * 32 + (j % 2) * 16, v = 175 + r() * 70; const g = x.createLinearGradient(0, j * 32, 0, j * 32 + 32); g.addColorStop(0, grey(v * 0.6)); g.addColorStop(0.25, grey(v)); g.addColorStop(0.9, grey(v)); g.addColorStop(1, grey(70)); x.fillStyle = g; x.fillRect(px, j * 32, 32, 32); x.fillStyle = 'rgba(20,10,5,0.5)'; x.fillRect(px, j * 32, 2, 32); }
  }, true);
  const grassTex = (r) => canvasTex(256, 256, (x) => { x.fillStyle = grey(205); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { x.strokeStyle = grey(150 + r() * 105); const a = r() * 256, b = r() * 256; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (r() - 0.5) * 5, b - 3 - r() * 5); x.stroke(); } }, true);

  // ---------- a puffy heart, standing up, about 2 m across, facing +z
  function heartGeo(nu, nv, depth, rough, r) {
    const p = [], u = [], ix = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const a = (j / nv - 0.5) * PI, h = heart(i / nu * 2 * PI), c = Math.pow(Math.cos(a), 0.6), k = 1 + (i % nu && j && j < nv ? (r() - 0.5) * rough : 0);
      p.push(h[0] * c * k, (h[1] + 0.05) * c * k - 0.05, Math.sin(a) * depth * k); u.push((h[0] * c + Math.sin(a) * depth * 1.6) * 0.75, (h[1] * c + Math.sin(a) * depth * 0.6) * 0.75);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
    if (g.attributes.normal.getZ((nv - 1) * (nu + 1) + 5) < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); }
    return g;
  }

  // ---------- 1998 Renault Laguna (first generation, face-lifted): 4.51 m long, 1.75 m wide, 1.43 m high, nose toward +z
  function laguna(env) {
    const L0 = -2.25, L1 = 2.26, AX = [1.37, -1.30], WR = 0.31, AR = 0.365;
    const curve = (pts) => (z) => { if (z <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (z <= pts[i][0]) { const a = pts[i - 1], b = pts[i], t = (z - a[0]) / (b[0] - a[0]), s = t * t * (3 - 2 * t) * 0.5 + t * 0.5; return a[1] + (b[1] - a[1]) * s; } return pts[pts.length - 1][1]; };
    const top = curve([[-2.25, 0.86], [-2.2, 0.97], [-2.08, 1.015], [-1.7, 1.0], [-1, 0.95], [0.9, 0.93], [1.35, 0.885], [1.8, 0.8], [2.05, 0.72], [2.18, 0.64], [2.26, 0.54]]); // rear deck, sills of the windows, bonnet
    const wid = curve([[-2.25, 0.74], [-2.1, 0.81], [-1.6, 0.862], [-0.6, 0.876], [0.8, 0.876], [1.5, 0.862], [1.95, 0.81], [2.26, 0.71]]);
    const low = curve([[-2.25, 0.33], [-2.0, 0.27], [-1.6, 0.2], [1.8, 0.19], [2.1, 0.2], [2.26, 0.25]]);
    const bow = (x, z) => { const k = z > 0 ? G.smoothstep(1.5, 2.2, z) * 0.3 : -G.smoothstep(1.6, 2.2, -z) * 0.2; return z - k * Math.pow(Math.abs(x) / 0.8, 2.4); }; // the ends are rounded in plan
    const zs = []; for (let z = L0; z < L1 - 0.001; z += AX.some((a) => Math.abs(z - a) < 0.42) ? 0.045 : Math.abs(z) > 1.95 ? 0.05 : 0.11) zs.push(z); zs.push(L1);
    const ring = (z) => {
      const w = wid(z), t = top(z), b = low(z); let arch = 0; AX.forEach((a) => { const d = Math.abs(z - a); if (d < AR) arch = Math.max(arch, WR + Math.sqrt(AR * AR - d * d)); });
      const sh = t - 0.075 - 0.04 * G.smoothstep(0.9, 2, z), y = (v) => Math.max(v, b, arch), out = [[0, y(b)], [w * 0.88, y(b)], [w * 0.955, y(b + 0.07)], [w * 0.985, y(b + (sh - b) * 0.32)], [w, y(b + (sh - b) * 0.55)], [w * 0.99, y(b + (sh - b) * 0.8)], [w * 0.955, y(sh)], [w * 0.9, y(sh + (t - sh) * 0.62)], [w * 0.78, y(t - 0.012)], [w * 0.5, y(t + 0.012)], [w * 0.22, y(t + 0.022)], [0, y(t + 0.025)]];
      return out;
    };
    const grid = (rows, close) => { // rows of points to an indexed surface, both sides of the car
      const p = [], ix = [], n = rows[0].length;
      [1, -1].forEach((sd) => { const o = p.length / 3; rows.forEach((r) => r.forEach((q) => p.push(q[0] * sd, q[1], q[2])));
        for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { if (close && !close(i, j)) continue; const a = o + i * n + j, b = a + 1, c = a + n, d = c + 1; if (sd > 0) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); } });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
      const N = g.attributes.normal, P = g.attributes.position, half = p.length / 6; // the two halves share their centre line
      for (let i = 0; i < half; i++) if (Math.abs(P.getX(i)) < 1e-6) { const y = N.getY(i), z = N.getZ(i), l = Math.hypot(y, z) || 1; N.setXYZ(i, 0, y / l, z / l); N.setXYZ(i + half, 0, y / l, z / l); }
      return g;
    };
    const rows = zs.map((z) => ring(z).map((q) => [q[0], q[1], bow(q[0], z)]));
    // flat-ish caps close the nose and the tail
    const cap = (z, out) => { const r = ring(z), rr = []; for (let k = 0; k <= 6; k++) rr.push(r.map((q) => { const x = q[0] * (1 - k / 6); return [x, q[1], bow(x, z) + out * Math.sin((q[1] - r[0][1]) / (r[11][1] - r[0][1]) * PI) * 0.03]; })); return rr; };
    const paint = new Parts(), dark = new Parts(), glass = new Parts(), shiny = new Parts(), ID = new T.Matrix4(), GREY = 0x86888a;
    const bodyG = grid(rows), noseG = grid(cap(L1, 1)), tailG = grid(cap(L0, -1).reverse());
    [bodyG, noseG, tailG].forEach((g) => paint.add(g, ID, GREY));
    // cabin: screen, roof and the long sloping tailgate of the hatchback
    const roof = curve([[-1.95, 0.99], [-1.55, 1.15], [-1.0, 1.345], [-0.55, 1.405], [-0.1, 1.415], [0.22, 1.375], [0.5, 1.235], [1.04, 0.92]]);
    const cz = []; for (let z = -1.95; z < 1.041; z += 0.0575) cz.push(z);
    const cRing = (z) => { const h = roof(z), b = Math.min(0.93, h - 0.01), wb = 0.8 - 0.1 * G.smoothstep(1.1, 1.95, -z) - 0.05 * G.smoothstep(0.6, 1.04, z), wt = wb - (h - b) * 0.42, e = Math.min(0.05, (h - b) * 0.4);
      return [[wb, b - 0.05], [wb - 0.01, b + 0.02], [wb - (wb - wt) * 0.5, b + (h - e - b) * 0.5], [wt, h - e], [wt - 0.03, h - e * 0.35], [wt - 0.09, h], [wt * 0.45, h + 0.018], [0, h + 0.024]].map((q) => [q[0], q[1], z]); };
    const cr = cz.map(cRing), isGlass = (i, j) => { const z = cz[i] + 0.03, h = roof(z);
      if (j === 1 || j === 2) return h - 0.93 > 0.12 && z < 0.72 && z > -1.42 && !(Math.abs(z + 0.17) < 0.04) && !(Math.abs(z + 0.98) < 0.035);
      return j >= 5 && ((z > 0.24 && z < 1.0) || (z < -0.98 && z > -1.86)); };
    paint.add(grid(cr, (i, j) => !isGlass(i, j)), ID, GREY); glass.add(grid(cr, isGlass), ID, 0x1c2629);
    // lamps, trim and shut lines are laid on the bodywork by casting rays at it
    const target = new T.Group(); [bodyG, noseG, tailG].forEach((g) => target.add(new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide })))); target.updateMatrixWorld(true); const ray = new T.Raycaster();
    const lay = (parts, hex, o, dir, right, w0, w1, h0, h1, nu, nv, lift) => { // o: origin of the patch plane; w/h may be functions of the other axis
      const D = new V3(...dir).normalize(), R = new V3(...right).normalize(), p = [], ix = [], F = (f, k) => (typeof f === 'function' ? f(k) : f); let last = null;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu, a = F(w0, u) + (F(w1, u) - F(w0, u)) * u, y = F(h0, u) + (F(h1, u) - F(h0, u)) * (j / nv), q = new V3(...o).addScaledVector(R, a); q.y = y; ray.set(q, D); const h = ray.intersectObject(target, true)[0]; if (h) last = h.point; const e = (h ? h.point : last || q).clone().addScaledVector(D, -(lift || 0.008)); p.push(e.x, e.y, e.z); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
      const N = g.attributes.normal; let s = 0; for (let i = 0; i < N.count; i++) s += N.getX(i) * D.x + N.getY(i) * D.y + N.getZ(i) * D.z; if (s > 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(ix); g.computeVertexNormals(); }
      parts.add(g, ID, hex);
    };
    const TRIM = 0x24272a, disc = (u) => Math.sqrt(Math.max(0, 1 - (2 * u - 1) * (2 * u - 1)));
    // front, seen from ahead
    const f = [0, 0, 4], fd = [0, 0, -1], rx = [1, 0, 0];
    lay(dark, TRIM, f, fd, rx, -0.69, 0.69, 0.475, 0.535, 24, 1, 0.024);                                                      // bumper strip
    lay(dark, 0x0e1012, f, fd, rx, -0.36, 0.36, (u) => 0.60 - 0.0 * u, (u) => 0.665 - 0.05 * Math.pow(Math.abs(u - 0.5) < 0.17 ? 1 - Math.abs(u - 0.5) / 0.17 : 0, 0.8), 18, 2, 0.006); // slim grille that dips under the badge
    lay(dark, 0x101214, f, fd, rx, -0.4, 0.4, 0.27, 0.335, 10, 1, 0.006); lay(paint, GREY, f, fd, rx, -0.4, 0.4, 0.296, 0.306, 10, 1, 0.014);   // lower intake
    lay(shiny, 0xf2f2ee, f, fd, rx, -0.26, 0.26, 0.375, 0.465, 4, 1, 0.02);                                                 // number plate
    [-1, 1].forEach((s) => {
      const a = s > 0 ? 0.35 : -0.775, b = s > 0 ? 0.775 : -0.35, o = (u) => (s > 0 ? u : 1 - u);                            // headlamps: slim inside, deeper where they wrap round the corner
      lay(dark, 0x3c4144, f, fd, rx, a - 0.012, b + 0.012, (u) => 0.565 + 0.012 * o(u), (u) => 0.672 + 0.075 * o(u), 12, 3, 0.006);
      lay(shiny, 0xd9e1e6, f, fd, rx, a, b, (u) => 0.575 + 0.012 * o(u), (u) => 0.66 + 0.075 * o(u), 12, 3, 0.013);
      lay(shiny, 0x8d979d, [s * 0.52, 0, 4], fd, rx, -0.04, 0.04, (u) => 0.628 - 0.036 * disc(u), (u) => 0.628 + 0.036 * disc(u), 10, 2, 0.02);
      lay(shiny, 0xe8eef0, [s * 0.6, 0, 4], fd, rx, -0.052, 0.052, (u) => 0.335 - 0.05 * disc(u), (u) => 0.335 + 0.05 * disc(u), 10, 2, 0.016);                              // fog lamps
    });
    // rear: wide lamps either side of the plate, amber above red
    const b = [0, 0, -4], bd = [0, 0, 1];
    lay(dark, TRIM, b, bd, rx, -0.72, 0.72, 0.545, 0.615, 16, 1, 0.012); lay(dark, 0x2a2d30, b, bd, rx, -0.36, 0.36, 0.70, 0.86, 6, 2, 0.006); lay(shiny, 0xf2f2ee, b, bd, rx, -0.26, 0.26, 0.73, 0.83, 4, 1, 0.016);
    [-1, 1].forEach((s) => { const x0 = s > 0 ? 0.36 : -0.72, x1 = s > 0 ? 0.72 : -0.36; lay(shiny, 0xb01018, b, bd, rx, x0, x1, 0.70, 0.79, 6, 1, 0.01); lay(shiny, 0xe07a18, b, bd, rx, x0, x1, 0.79, 0.86, 6, 1, 0.01); });
    // sides
    [-1, 1].forEach((s) => {
      const o = [s * 3, 0, 0], d = [-s, 0, 0], r = [0, 0, 1];
      lay(dark, TRIM, o, d, r, -0.86, 0.92, 0.50, 0.56, 14, 1, 0.014); lay(dark, TRIM, o, d, r, 1.76, 2.1, 0.475, 0.535, 5, 1, 0.012); lay(dark, TRIM, o, d, r, -2.13, -1.7, 0.545, 0.61, 5, 1, 0.012);
      [0.9, -0.17].forEach((z) => lay(dark, 0x3a3d40, o, d, r, z - 0.006, z + 0.006, 0.26, 0.9, 1, 9, 0.003)); lay(dark, 0x3a3d40, o, d, r, (u) => -0.94, (u) => -0.928, 0.72, 0.9, 1, 3, 0.003); lay(dark, 0x3a3d40, o, d, r, -0.9, 0.9, 0.255, 0.265, 8, 1, 0.003);
      [-0.02, -0.8].forEach((z) => lay(dark, 0x1c1e20, o, d, r, z - 0.075, z + 0.075, 0.745, 0.79, 4, 2, 0.018));             // door handles
      dark.at(SPH, 0x1c1e20, s * 0.9, 0.985, 0.72, 0.105, 0.065, 0.07, 0, s * 0.2, 0); dark.box(0x1c1e20, s * 0.81, 0.95, 0.72, 0.1, 0.03, 0.05); // mirror
      AX.forEach((z) => { // tyre, rim and six spokes
        const tyre = new T.CylinderGeometry(WR, WR, 0.2, 28), rim = new T.CylinderGeometry(0.2, 0.2, 0.02, 24), x = s * 0.755;
        dark.at(tyre, 0x17181a, x, WR, z, 1, 1, 1, 0, 0, PI / 2); dark.at(rim, 0x2a2c2e, x + s * 0.1, WR, z, 1.02, 1, 1.02, 0, 0, PI / 2);
        shiny.add(new T.TorusGeometry(0.197, 0.014, 6, 28), new T.Matrix4().makeRotationY(PI / 2).setPosition(x + s * 0.105, WR, z), 0xc4c9cd);
        for (let k = 0; k < 6; k++) { const a = k * PI / 3 + 0.3; shiny.box(0xc4c9cd, x + s * 0.112, WR + Math.sin(a) * 0.1, z + Math.cos(a) * 0.1, 0.022, 0.055, 0.2, -a, 0, 0); }
        shiny.at(new T.CylinderGeometry(0.055, 0.055, 0.03, 12), 0xb0b5b9, x + s * 0.115, WR, z, 1, 1, 1, 0, 0, PI / 2);
        dark.box(0x0c0d0e, s * 0.6, 0.45, z, 0.1, 0.5, 0.7);                                                                  // inside of the wheel arch
      });
      dark.box(0x15171a, s * 0.3, 0.955, 0.98, 0.5, 0.015, 0.03, 0, s * 0.12, 0);                                             // wipers
    });
    dark.box(0x101113, 0, 0.3, 0, 1.3, 0.2, 3.9);
    // the diamond on the nose
    { ray.set(new V3(0, 0.685, 4), new V3(0, 0, -1)); const h = ray.intersectObject(target, true)[0], z = h ? h.point.z : 2.1, sh = new T.Shape(), ho = new T.Path(); [[0, 0.062], [0.047, 0], [0, -0.062], [-0.047, 0]].forEach((q, i) => (i ? sh.lineTo(q[0], q[1]) : sh.moveTo(q[0], q[1]))); [[0, 0.032], [-0.023, 0], [0, -0.032], [0.023, 0]].forEach((q, i) => (i ? ho.lineTo(q[0], q[1]) : ho.moveTo(q[0], q[1]))); sh.holes.push(ho);
      shiny.at(new T.ExtrudeGeometry(sh, { depth: 0.015, bevelEnabled: false }), 0xe4e8ea, 0, 0.685, z + 0.004, 1, 1, 1, -0.35, 0, 0); }
    target.children.forEach((m) => m.material.dispose());
    const std = (o) => { const m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, side: T.DoubleSide }, o)); if (env) m.envMap = env; return m; };
    const g = new T.Group();
    g.add(paint.mesh(std({ metalness: 0.4, roughness: 0.34 })), dark.mesh(std({ roughness: 0.75 })), glass.mesh(std({ metalness: 0.3, roughness: 0.06 })), shiny.mesh(std({ metalness: 0.25, roughness: 0.25 })));
    return g;
  }

  // ---------- the couple, hand in hand, facing +z; the ground is y = 0
  function couple() {
    const m = new Parts(), SK = 0xe0ac85, SK2 = 0xeabb98;
    const lathe = (pts, hex, x, sz) => m.at(new T.LatheGeometry(pts.map((p) => new T.Vector2(p[0], p[1])), 20), hex, x, 0, 0, 1, 1, sz);
    const head = (x, y, s, skin) => {
      m.limb(skin, [x, y - 0.24 * s, 0], [x, y - 0.1 * s, 0], 0.052 * s, 0.05 * s); m.at(SPH, skin, x, y, 0, 0.088 * s, 0.118 * s, 0.1 * s); m.at(SPH, skin, x, y - 0.012, 0.1 * s, 0.014, 0.02, 0.018);
      [-1, 1].forEach((e) => { m.at(SPH, 0xf4efe8, x + e * 0.033, y + 0.015, 0.086 * s, 0.013, 0.007, 0.008); m.at(SPH, 0x2a1a10, x + e * 0.033, y + 0.015, 0.0905 * s, 0.007, 0.007, 0.006); m.box(0x3a261a, x + e * 0.034, y + 0.036, 0.09 * s, 0.03, 0.006, 0.01); m.at(SPH, skin, x + e * 0.088 * s, y, 0, 0.014, 0.028, 0.018); });
      m.add(new T.TorusGeometry(0.022, 0.004, 5, 10, PI), new T.Matrix4().makeRotationZ(PI).setPosition(x, y - 0.04, 0.09 * s), 0xb04a44);
    };
    { // him: jeans, a dark green jumper, short dark hair
      const x = -0.32;
      [-1, 1].forEach((s) => { m.limb(0x2c3a56, [x + s * 0.1, 0.92, 0], [x + s * 0.115, 0.5, 0.01], 0.092, 0.068); m.limb(0x2c3a56, [x + s * 0.115, 0.5, 0.01], [x + s * 0.12, 0.09, -0.01], 0.068, 0.055); m.at(SPH, 0x4a2f1e, x + s * 0.125, 0.045, 0.05, 0.052, 0.05, 0.13); });
      lathe([[0, 0.86], [0.165, 0.87], [0.17, 0.95], [0.165, 1.08], [0.19, 1.28], [0.2, 1.4], [0.17, 1.47], [0.08, 1.52], [0, 1.53]], 0x2f5a45, x, 0.62);
      m.limb(0x2f5a45, [x - 0.2, 1.42, 0], [x - 0.27, 1.14, -0.02], 0.062, 0.05); m.limb(0x2f5a45, [x - 0.27, 1.14, -0.02], [x - 0.25, 0.9, 0.06], 0.05, 0.04); m.at(SPH, SK, x - 0.247, 0.84, 0.07, 0.036, 0.06, 0.04);
      m.limb(0x2f5a45, [x + 0.2, 1.42, 0], [x + 0.26, 1.14, -0.02], 0.062, 0.05); m.limb(0x2f5a45, [x + 0.26, 1.14, -0.02], [-0.02, 0.92, 0.05], 0.05, 0.04); m.at(SPH, SK, 0.0, 0.88, 0.055, 0.042, 0.055, 0.042);
      head(x, 1.69, 1, SK); m.at(SPH, 0x2a1c14, x, 1.735, -0.018, 0.098, 0.095, 0.105); m.at(SPH, 0x2a1c14, x, 1.79, 0.035, 0.075, 0.035, 0.06);
    }
    { // her: a red summer dress and long brown hair
      const x = 0.3;
      [-1, 1].forEach((s) => { m.limb(SK2, [x + s * 0.07, 0.6, 0], [x + s * 0.075, 0.08, 0], 0.056, 0.036); m.at(SPH, 0x8a2030, x + s * 0.078, 0.035, 0.04, 0.04, 0.036, 0.105); });
      lathe([[0.27, 0.46], [0.275, 0.48], [0.225, 0.7], [0.165, 0.92], [0.125, 1.06], [0.145, 1.2], [0.155, 1.28], [0.14, 1.35], [0.07, 1.4], [0, 1.41]], 0xc22f3f, x, 0.72); lathe([[0.129, 1.035], [0.134, 1.06], [0.131, 1.085]], 0xf2e6d0, x, 0.74);
      m.limb(0xc22f3f, [x + 0.155, 1.32, 0], [x + 0.19, 1.2, 0], 0.05, 0.05); m.limb(SK2, [x + 0.19, 1.2, 0], [x + 0.22, 1.05, -0.02], 0.038, 0.034); m.limb(SK2, [x + 0.22, 1.05, -0.02], [x + 0.2, 0.83, 0.05], 0.034, 0.026); m.at(SPH, SK2, x + 0.198, 0.78, 0.06, 0.03, 0.052, 0.034);
      m.limb(0xc22f3f, [x - 0.155, 1.32, 0], [x - 0.19, 1.2, 0], 0.05, 0.05); m.limb(SK2, [x - 0.19, 1.2, 0], [x - 0.21, 1.06, -0.01], 0.038, 0.034); m.limb(SK2, [x - 0.21, 1.06, -0.01], [0.01, 0.91, 0.05], 0.034, 0.028); m.at(SPH, SK2, 0.012, 0.88, 0.06, 0.036, 0.05, 0.038);
      head(x, 1.56, 0.95, SK2); m.at(SPH, 0x5a3420, x, 1.6, -0.02, 0.1, 0.098, 0.108); m.at(SPH, 0x5a3420, x, 1.42, -0.075, 0.105, 0.23, 0.06); [-1, 1].forEach((s) => m.at(SPH, 0x5a3420, x + s * 0.088, 1.48, 0.005, 0.03, 0.14, 0.055));
    }
    return m;
  }

  // ---------- the cottage; its front wall is at z = 2.8
  function cottage(tex, glowMat) {
    const wall = new Parts(), roof = new Parts(), glow = new Parts(), CREAM = 0xf6dca8, WOOD = 0x6b4429, WHITE = 0xfff4de, STONE = 0xa8957a, TILE = 0xa8492f;
    const W = 11, D0 = -5.2, D1 = 2.8, H = 3.1, zc = (D0 + D1) / 2, hd = (D1 - D0) / 2, rise = 4;
    const prism = (pts, len) => { const s = new T.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); return new T.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); };
    wall.at(prism([[-hd, 0.4], [hd, 0.4], [hd, H], [0, H + rise], [-hd, H]], W), CREAM, -W / 2, 0, zc, 1, 1, 1, 0, PI / 2, 0); wall.box(STONE, 0, 0.25, zc, W + 0.3, 0.5, hd * 2 + 0.3);
    const slab = (hex, x, y, z, w, l, ry, rx) => roof.box(hex, x, y, z, w, 0.2, l, rx, ry, 0, w / 3.2, l / 3.2);
    const pitch = Math.atan2(rise, hd), over = 0.75, sl = Math.hypot(hd, rise) + over;
    [1, -1].forEach((s) => { const k = (sl / 2) / Math.hypot(hd, rise); slab(TILE, 0, H + rise - rise * k + 0.14, zc + s * hd * k, W + 1.3, sl, s > 0 ? 0 : PI, pitch); });
    roof.box(0x8a3a26, 0, H + rise + 0.2, zc, W + 1.35, 0.2, 0.34);
    [-1, 1].forEach((s) => [-1, 1].forEach((e) => { const L = Math.hypot(hd, rise) + over, k = L / 2 / Math.hypot(hd, rise); wall.box(WHITE, s * (W / 2 + 0.62), H + rise - rise * k - 0.02, zc + e * hd * k, 0.08, 0.3, L, e * pitch, 0, 0); }));
    // the wing at the front with its own gable
    const wx = -2.9, ww = 4.4, wz = 4.1, wr = 2.75, wp = Math.atan2(wr, ww / 2), wl = Math.hypot(ww / 2, wr) + 0.5;
    wall.at(prism([[-ww / 2, 0.4], [ww / 2, 0.4], [ww / 2, H], [0, H + wr], [-ww / 2, H]], wz + 1), CREAM, wx, 0, -1, 1, 1, 1); wall.box(STONE, wx, 0.25, 1.6, ww + 0.3, 0.5, wz * 2 - 2.9);
    [1, -1].forEach((s) => { const k = (wl / 2) / Math.hypot(ww / 2, wr); roof.at(BOX, TILE, wx + s * ww / 2 * k, H + wr - wr * k + 0.12, 1.9, wl, 0.2, 5.6, 0, 0, -s * wp, 5.6 / 3.2, 5.6 / 3.2); wall.box(WHITE, wx + s * ww / 2 * k, H + wr - wr * k - 0.03, wz + 0.58, wl, 0.28, 0.08, 0, 0, -s * wp); });
    // windows: warm light behind white bars, with shutters and a box of flowers
    const window_ = (x, y, z, w, h, ry, shut, flowers) => {
      const ca = Math.cos(ry), sa = Math.sin(ry), P = (parts, hex, a, b, c, bw, bh, bd) => parts.box(hex, x + a * ca + c * sa, y + b, z - a * sa + c * ca, bw, bh, bd, 0, ry, 0);
      P(glow, 0xffd79a, 0, 0, 0.03, w, h, 0.05); [-1, 1].forEach((s) => { P(wall, WHITE, s * w / 2, 0, 0.06, 0.1, h + 0.1, 0.12); P(wall, WHITE, 0, s * h / 2, 0.06, w + 0.1, 0.1, 0.12); if (shut) { P(wall, 0x4f7a6a, s * (w / 2 + 0.34), 0, 0.05, 0.52, h + 0.1, 0.07); for (let k = -3; k <= 3; k++) P(wall, 0x3f6456, s * (w / 2 + 0.34), k * h / 7.5, 0.09, 0.42, 0.05, 0.03); } });
      P(wall, WHITE, 0, 0, 0.07, 0.05, h, 0.06); P(wall, WHITE, 0, h * 0.12, 0.07, w, 0.05, 0.06);
      if (flowers) { P(wall, WOOD, 0, -h / 2 - 0.2, 0.2, w + 0.2, 0.24, 0.32); for (let k = 0; k < 11; k++) { const a = -w / 2 + k * w / 10; wall.at(DOT, [0xe23a56, 0xf7a1b4, 0xffffff][k % 3], x + a * ca + 0.24 * sa, y - h / 2 + 0.02 + (k % 2) * 0.07, z - a * sa + 0.24 * ca, 0.09, 0.08, 0.09); wall.at(DOT, 0x4a7a36, x + (a + 0.05) * ca + 0.3 * sa, y - h / 2 - 0.06, z - (a + 0.05) * sa + 0.3 * ca, 0.1, 0.09, 0.09); } }
    };
    window_(wx, 1.85, wz, 1.9, 1.35, 0, true, true); window_(4.1, 1.85, D1, 1.3, 1.3, 0, true, true);
    window_(W / 2, 1.85, -2.7, 1.4, 1.3, PI / 2, true, true); window_(W / 2, 1.85, 0.6, 1.4, 1.3, PI / 2, true, true); window_(W / 2, 4.6, zc, 1.1, 1.2, PI / 2, false, true);
    window_(-W / 2, 1.85, -2.7, 1.4, 1.3, -PI / 2, true, true); window_(-W / 2, 1.85, 0.4, 1.4, 1.3, -PI / 2, true, true); window_(-W / 2, 4.6, zc, 1.1, 1.2, -PI / 2, false, true);
    [-3.4, 0, 3.4].forEach((x) => window_(x, 1.85, D0, 1.3, 1.3, PI, true, false));
    { const hs = new T.Shape(); for (let i = 0; i <= 40; i++) { const p = heart(i / 40 * 2 * PI); if (i) hs.lineTo(p[0], p[1]); else hs.moveTo(p[0], p[1]); } const g = new T.ExtrudeGeometry(hs, { depth: 1, bevelEnabled: false }); wall.at(g, WHITE, wx, 4.25, wz - 0.02, 0.56, 0.56, 0.08); glow.at(g, 0xffd79a, wx, 4.25, wz, 0.44, 0.44, 0.09); } // a heart in the gable
    // door and porch
    const dx = 1.5; wall.box(WHITE, dx, 1.62, D1 + 0.04, 1.3, 2.4, 0.12); wall.box(0xa32a2a, dx, 1.56, D1 + 0.09, 1.04, 2.2, 0.1); [-1, 1].forEach((s) => wall.box(0x8a2020, dx + s * 0.24, 1.05, D1 + 0.15, 0.36, 0.8, 0.03)); glow.box(0xffd79a, dx, 2.15, D1 + 0.13, 0.76, 0.55, 0.05); wall.box(WHITE, dx, 2.15, D1 + 0.16, 0.05, 0.55, 0.03); wall.at(SPH, 0xd8b04a, dx + 0.4, 1.5, D1 + 0.2, 0.05, 0.05, 0.05);
    wall.add(new T.TorusGeometry(0.2, 0.06, 6, 18), new T.Matrix4().makeTranslation(dx, 1.62, D1 + 0.18), 0x3f7a36);
    wall.box(0x8a6242, 2.5, 0.3, D1 + 1.2, 6.2, 0.26, 2.4); wall.box(0x7a5538, dx, 0.12, D1 + 2.65, 1.8, 0.22, 0.6);
    [-0.45, 2.75, 5.4].forEach((x) => { wall.box(WHITE, x, 1.62, D1 + 2.25, 0.16, 2.5, 0.16); }); wall.box(WHITE, 2.48, 2.86, D1 + 2.25, 6.1, 0.18, 0.2);
    roof.box(TILE, 2.6, 3.17, D1 + 1.32, 6.7, 0.14, 2.75, 0.235, 0, 0, 2.1, 0.86);
    for (let x = 2.95; x < 5.4; x += 0.22) wall.box(WHITE, x, 0.85, D1 + 2.25, 0.05, 0.8, 0.05); wall.box(WHITE, 4.08, 1.28, D1 + 2.25, 2.6, 0.08, 0.1);
    for (let i = 0; i <= 22; i++) { const u = i / 22, x = -0.4 + 5.75 * u; glow.at(DOT, 0xffe2a8, x, 2.72 - 0.16 * Math.abs(Math.sin(u * PI * 3)), D1 + 2.4, 0.045, 0.055, 0.045); } // string of lights
    wall.box(WOOD, 4.1, 0.75, D1 + 0.75, 1.6, 0.08, 0.5); wall.box(WOOD, 4.1, 1.08, D1 + 0.5, 1.6, 0.45, 0.06); [-1, 1].forEach((s) => wall.box(WOOD, 4.1 + s * 0.7, 0.58, D1 + 0.75, 0.08, 0.32, 0.45)); // bench
    // chimney
    wall.box(0x9a5a44, 3.3, 6.4, zc - 0.6, 1.0, 4.2, 0.9); wall.box(0x7c4636, 3.3, 8.55, zc - 0.6, 1.2, 0.2, 1.1); [-0.22, 0.22].forEach((s) => wall.at(new T.CylinderGeometry(0.13, 0.16, 0.5, 10), 0xb0603f, 3.3 + s, 8.85, zc - 0.6, 1, 1, 1));
    const wm = wall.mesh(G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }))), rm = roof.mesh(G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: tex }))), gm = glow.mesh(glowMat, false);
    [wm, rm].forEach((q) => q.layers.enable(2));
    return [wm, rm, gm];
  }

  class DevHouse {
    constructor(world) {
      const r = G.rng(1998), root = this.root = new T.Group(), fine = this.fine = new T.Group(), env = world.cityMat.envMap, y0 = world.groundHeight(DH.x, DH.z);
      root.position.set(DH.x, y0, DH.z); root.rotation.y = DH.ry; root.add(fine); this.world = world; this.puff = 0;
      // the garden: a heart-shaped lawn, a path to the door and a drive for the car
      const flat = (pts, y, hex, map, off) => { const g = new T.ShapeGeometry(new T.Shape(pts.map((p) => new T.Vector2(p[0], -p[1])))); g.rotateX(-PI / 2); const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) / 3, U.getY(i) / 3);
        const m = new T.Mesh(g, G.sunShadow(new T.MeshStandardMaterial({ color: hex, map, roughness: 1, polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off }))); m.position.y = y; m.receiveShadow = true; root.add(m); };
      const lawn = []; for (let i = 0; i < 96; i++) lawn.push(garden(i / 96 * 2 * PI)); const grass = grassTex(r), gate = garden(T_GATE), gz = gate[1], tip = garden(PI)[1];
      flat(lawn, 0.1, 0x5f9a3c, grass, -2);
      flat([[0.6, 5.4], [2.4, 5.4], [2.3, 9], [1.9, 13], [gate[0] - 0.7, gz], [1.4, tip + 1], [-1.4, tip + 1], [-gate[0] + 0.7, gz], [-0.9, 15], [0.4, 10]], 0.13, 0xc9b48e, grass, -4);
      const CAR = [5.6, 10.4, -0.95]; { const a = []; for (let i = 0; i < 28; i++) { const q = i / 28 * 2 * PI, c = Math.cos(q), s = Math.sin(q), k = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(s), 4), -0.25), px = c * k * 1.75, pz = s * k * 3.5; a.push([CAR[0] + px * Math.cos(CAR[2]) + pz * Math.sin(CAR[2]), CAR[1] - px * Math.sin(CAR[2]) + pz * Math.cos(CAR[2])]); } flat(a, 0.14, 0xb9a682, grass, -5); }

      // the heart-shaped hedge round it all, open at the gate
      const leaf = leafTex(r), leafMat = G.sunShadow(new T.MeshStandardMaterial({ map: leaf, roughness: 0.95, vertexColors: false, color: 0xffffff })), prof = [[-0.55, 0], [-0.6, 0.5], [-0.52, 0.95], [-0.25, 1.15], [0.25, 1.15], [0.52, 0.95], [0.6, 0.5], [0.55, 0]];
      const hedgeMat = leafMat.clone(); hedgeMat.color.set(0x5c9c42); hedgeMat.side = T.DoubleSide; G.sunShadow(hedgeMat);
      { const p = [], u = [], ix = [], n = prof.length;
        [1, -1].forEach((sd) => { const NS = 130, o = p.length / 3; let len = 0, px = 0, pz = 0;
          for (let i = 0; i <= NS; i++) { const t = 0.0 + (T_GATE - 0.0) * i / NS, a = garden(t), e = garden(Math.min(t + 0.01, PI)), q = garden(Math.max(t - 0.01, 0)); let tx = e[0] - q[0], tz = e[1] - q[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; if (i) len += Math.hypot(a[0] - px, a[1] - pz); px = a[0]; pz = a[1];
            prof.forEach((f, j) => { const k = 1 + (r() - 0.5) * 0.14; p.push((a[0] + tz * f[0] * k) * sd, 0.05 + f[1] * k, a[1] - tx * f[0] * k); u.push(len / 1.6, j / (n - 1) * 2.2); }); }
          for (let i = 0; i < NS; i++) for (let j = 0; j < n - 1; j++) { const a = o + i * n + j, b = a + 1, c = a + n, d = c + 1; if (sd > 0) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
          const e0 = o + NS * n; for (let j = 1; j < n - 1; j++) if (sd > 0) ix.push(e0, e0 + j + 1, e0 + j); else ix.push(e0, e0 + j, e0 + j + 1); });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
        const m = new T.Mesh(g, hedgeMat); m.castShadow = m.receiveShadow = true; m.layers.enable(2); root.add(m); }

      // heart-shaped bushes all the way round, clipped to stand up and face outward, with blossom on them
      const spots = []; { let last = null; for (let t = 0.12; t < PI - 0.5; t += 0.004) { const p = garden(t, 0.87); if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 4.9) continue; last = p; if (Math.hypot(p[0], p[1] + 5) < 5 || (Math.abs(p[0]) < 7.5 && p[1] < 4 && p[1] > -6.2)) continue; [1, -1].forEach((s) => spots.push([p[0] * s, p[1], Math.atan2(p[0] * s, p[1]), 1.4])); } }
      [1, -1].forEach((s) => { spots.push([s * (gate[0] + 0.35), gz + 0.5, 0, 1.0]); }); spots.push([-0.35, 6.0, 0, 0.62], [3.4, 6.1, 0, 0.62]); // a taller pair at the gate, a small pair at the porch
      const hg = heartGeo(32, 10, 0.5, 0.07, r), hearts = new T.InstancedMesh(hg, leafMat, spots.length), greens = [0x74b84c, 0x86c656, 0x68ac46, 0x94cf5e], o3 = new T.Object3D();
      const trunks = new T.InstancedMesh(new T.CylinderGeometry(0.09, 0.13, 1, 8), new T.MeshStandardMaterial({ color: 0x6a4a30, roughness: 1 }), spots.length), petal = new T.IcosahedronGeometry(1, 0), PER = 26, blooms = [], bed = [];
      spots.forEach((s, i) => {
        const k = s[3], y = 1.55 * k + 0.05; o3.rotation.set(0, s[2], 0); o3.position.set(s[0], y, s[1]); o3.scale.setScalar(k); o3.updateMatrix(); hearts.setMatrixAt(i, o3.matrix); hearts.setColorAt(i, col.set(greens[i % 4]));
        const hx = [0xe8304f, 0xff8fb0, 0xffffff, 0xd81e3c][(i >> 1) % 4]; const M = o3.matrix.clone(), P = hg.attributes.position;
        for (let q = 0; q < PER; q++) { const v = new V3().fromBufferAttribute(P, (2 + Math.floor(r() * 7)) * 33 + Math.floor(r() * 32)).multiplyScalar(1.01).applyMatrix4(M); blooms.push([v.x, v.y, v.z, 0.06 + r() * 0.045, hx]); }
        o3.position.set(s[0], 0.35 * k, s[1]); o3.scale.set(k, 0.75 * k, k); o3.updateMatrix(); trunks.setMatrixAt(i, o3.matrix);
      });
      // two heart-shaped beds of roses in the lawn
      [[-9.5, 9.5, 2.7, 0xe0203c, 0xff9ab4], [-14.5, 1.0, 2.4, 0xff86a8, 0xffffff], [14.5, 1.0, 2.4, 0xff86a8, 0xffffff]].forEach((b) => { for (let i = 0; i < 330; i++) { const e = i < 90, h = heart(r() * 2 * PI), k = e ? 1 : Math.sqrt(r()) * 0.93; bed.push([b[0] + h[0] * b[2] * k, 0.26 + r() * 0.12, b[1] - h[1] * b[2] * k, 0.13 + r() * 0.05, e ? b[4] : b[3]]); } });
      const all = blooms.concat(bed), bm = new T.InstancedMesh(petal, new T.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), all.length);
      all.forEach((b, i) => { o3.position.set(b[0], b[1], b[2]); o3.rotation.set(r() * 6, r() * 6, 0); o3.scale.setScalar(b[3]); o3.updateMatrix(); bm.setMatrixAt(i, o3.matrix); bm.setColorAt(i, col.set(b[4])); });
      hearts.castShadow = hearts.receiveShadow = trunks.castShadow = bm.receiveShadow = true; hearts.layers.enable(2); [hearts, trunks, bm].forEach((m) => m.computeBoundingSphere()); root.add(hearts); fine.add(trunks, bm);

      this.glow = new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xffa94d, emissiveIntensity: 0.75, roughness: 0.35 });
      cottage(tileTex(r), this.glow).forEach((m) => root.add(m));
      const car = laguna(env); car.position.set(CAR[0], 0.14, CAR[1]); car.rotation.y = CAR[2]; root.add(car);
      const pair = couple().mesh(G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide }))); pair.position.set(-0.6, 0.12, 8.4); pair.rotation.y = 0.1; fine.add(pair);
      { // name board by the gate
        const x = -gate[0] - 1.9, z = gz + 0.9, p = new Parts(); [-0.8, 0.8].forEach((s) => p.box(0x6b4429, x + s, 0.85, z, 0.12, 1.7, 0.12)); p.box(0x7a5030, x, 1.35, z, 1.9, 0.72, 0.08); fine.add(p.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
        const t = canvasTex(512, 192, (c, w, h) => { c.fillStyle = '#7a5030'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f6ead0'; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#fff4dc'; c.font = 'bold 84px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('devhouse', w / 2, h / 2 - 8); c.fillStyle = '#ff5a72'; c.font = '34px serif'; c.fillText('\u2665', w / 2, h - 34); });
        const b = new T.Mesh(new T.PlaneGeometry(1.84, 0.68), new T.MeshStandardMaterial({ map: t, roughness: 0.9 })); b.position.set(x, 1.35, z + 0.045); fine.add(b); }

      root.updateMatrixWorld(true); root.traverse((o) => { o.matrixAutoUpdate = false; }); world.scene.add(root);
      this.chimney = new V3(3.3, 9.2, -1.8).applyMatrix4(root.matrixWorld);
      // what bombs and aircraft run into: the house, then the car and the couple
      const solid = (x0, x1, z0, z1, h) => { const a = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((q) => new V3(q[0], 0, q[1]).applyMatrix4(root.matrixWorld)), xs = a.map((q) => q.x), zz = a.map((q) => q.z), X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zz), Z1 = Math.max(...zz); world.addShielded({ x: (X0 + X1) / 2, z: (Z0 + Z1) / 2, hw: (X1 - X0) / 2, hd: (Z1 - Z0) / 2, h: y0 + h, name: DH.name }); };
      solid(-5, 5, -5, 4.6, 7.2); solid(3.8, 7.4, 8.6, 12.2, 1.45); solid(-1.1, -0.1, 7.9, 8.9, 1.8);
    }
    update(dt, cam) {
      if (!cam) return; const dx = cam.x - DH.x, dz = cam.z - DH.z, d2 = dx * dx + dz * dz + cam.y * cam.y, k = clamp(this.world.lodK || 1, 0.75, 4);
      this.root.visible = d2 < 9e7 * k * k; this.fine.visible = d2 < 4e6 * k * k;
      if (d2 < 2.2e6 && G.fx && (this.puff -= dt) <= 0) { this.puff = 0.4; const c = this.chimney; G.fx.smoke.spawn(c.x, c.y, c.z, 0.5 + Math.random() * 0.3, 1.3, 0.3, 6, 0.35, 2.4, 0.86, 0.86, 0.88, 0.3, 0.15, -0.05); }
    }
  }
  // is this point in the garden? FX asks before leaving a burn mark or a lasting fire
  G.devGuard = (x, z, pad) => Math.hypot(x - DH.x, z - DH.z) < DH.R + (pad || 0);
  G.DevHouse = DevHouse;
})();
