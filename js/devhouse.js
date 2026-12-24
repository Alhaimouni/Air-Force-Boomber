// The devhouse: the family house of Haimouni and Yoshi beside the main runway, in a heart-shaped garden, with a grey 1998 Renault
// Laguna in the drive. This file is the garden; the building is in home.js and the life of the two in family.js. Nothing in the game can damage it: World registers it as shielded, and FX keeps burn marks
// and lasting fires out of the garden.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, V3 = T.Vector3, PI = Math.PI;
  const DH = G.DEVHOUSE = { x: -105, z: 1490, ry: 1.0, R: 44, name: 'devhouse' };
  const S = 38; // garden heart: metres per unit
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
  G.Parts = Parts; G.heartAt = heart;
  const BOX = new T.BoxGeometry(1, 1, 1), PANE = new T.PlaneGeometry(1, 1), SPH = new T.SphereGeometry(1, 14, 10), DOT = new T.SphereGeometry(1, 6, 4);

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

  G.heartGeo = heartGeo;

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

  // ---------- the garden's own furniture
  const BEDS = [[-11.5, 17, 3.2, 0xe0203c, 0xff9ab4], [-21, 3, 3.0, 0xff86a8, 0xffffff], [21.5, 2.5, 3.0, 0xf4c84a, 0xffffff]]; // hearts of roses: x, z, size, colours
  const BORDERS = [[3.6, 8.4, 4.25, 5.2], [-8.4, -3.4, 5.95, 6.8], [-22.6, -18.6, -9.6, -8.6], [9.1, 9.9, -5.6, -0.4]];
  const gravelTex = (r) => canvasTex(256, 256, (x) => { x.fillStyle = grey(190); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 4200; i++) { x.fillStyle = grey(130 + r() * 125); x.beginPath(); x.ellipse(r() * 256, r() * 256, 1 + r() * 2.2, 1 + r() * 1.6, r() * 3, 0, 6.3); x.fill(); } }, true);
  const flagTex = (r) => canvasTex(512, 512, (x) => { x.fillStyle = grey(112); x.fillRect(0, 0, 512, 512); let y = 0; [92, 74, 104, 84, 78, 80].forEach((h) => { let a = 0; while (a < 512) { let w = 80 + r() * 90; if (512 - a - w < 60) w = 512 - a; x.fillStyle = grey(180 + r() * 55); x.beginPath(); x.roundRect(a + 3, y + 3, w - 6, h - 6, 9); x.fill(); for (let q = 0; q < 50; q++) { x.fillStyle = 'rgba(0,0,0,' + r() * 0.1 + ')'; x.fillRect(a + 6 + r() * (w - 18), y + 6 + r() * (h - 16), 2 + r() * 9, 1 + r() * 4); } a += w; } y += h; }); }, true);
  const PLACES = G.GARDEN = { bench: [14.2, -11.5, PI / 2], pond: [18.6, -11.5, 2.7], swing: [14.5, 4.5, -0.5], table: [6.4, -10.4], veg: [-20.6, -11.2], BEDS, BORDERS };
  function furnish(fine, r, house) {
    const m = new Parts(), W = 0x8a5a3a, D = 0x5c3a24, SOIL = 0x4a3222, CYL = new T.CylinderGeometry(1, 1, 1, 18), cyl = (hex, x, y, z, a, h) => m.at(CYL, hex, x, y, z, a, h, a), things = house.things = [];
    const at = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return (hex, px, py, pz, w, h, d, rx) => m.box(hex, x + px * c + pz * s, 0.12 + py, z - px * s + pz * c, w, h, d, rx || 0, a, 0); };
    // soil of the borders and beds, edged with stone or boards
    BORDERS.forEach((b, i) => { const x = (b[0] + b[1]) / 2, z = (b[2] + b[3]) / 2, w = b[1] - b[0], d = b[3] - b[2]; m.box(SOIL, x, 0.17, z, w, 0.14, d); [[x, b[2], w + 0.1, 0.1], [x, b[3], w + 0.1, 0.1], [b[0], z, 0.1, d], [b[1], z, 0.1, d]].forEach((e) => m.box(0xa89a84, e[0], 0.18, e[1], e[2], 0.2, e[3])); for (let k = 0; k < w * d * 16; k++) m.at(DOT, k % 2 ? 0x4a7a36 : 0x5f9444, b[0] + 0.1 + r() * (w - 0.2), 0.24 + r() * 0.12, b[2] + 0.1 + r() * (d - 0.2), 0.1, 0.09, 0.1); });
    // kitchen garden: three raised beds of vegetables and a trellis
    { const [vx, vz] = PLACES.veg; [0, 1.9, 3.8].forEach((o, j) => { const z = vz - o; m.box(SOIL, vx, 0.32, z, 4, 0.3, 0.9); [[vx, z - 0.48, 4.1, 0.06], [vx, z + 0.48, 4.1, 0.06], [vx - 2.03, z, 0.06, 0.96], [vx + 2.03, z, 0.06, 0.96]].forEach((e) => m.box(W, e[0], 0.32, e[1], e[2], 0.42, e[3])); [-1.4, -0.5, 0.5, 1.4].forEach((x) => things.push([vx + x, z, 0.62]));
        for (let k = 0; k < 9; k++) { const x = vx - 1.75 + k * 0.44; if (j === 0) { for (let q = 0; q < 7; q++) m.at(DOT, q % 2 ? 0x7ab84a : 0x94cc5c, x + Math.cos(q) * 0.09, 0.55 + (q % 3) * 0.03, z + Math.sin(q) * 0.09, 0.09, 0.05, 0.09); } else if (j === 1) { m.box(0x4a7a36, x, 0.9, z, 0.025, 0.9, 0.025); for (let q = 0; q < 6; q++) { m.at(DOT, 0x4f8a3a, x + (q % 2 ? 0.09 : -0.09), 0.62 + q * 0.12, z + Math.sin(q * 2) * 0.09, 0.09, 0.05, 0.08); if (q % 2) m.at(DOT, 0xd8301e, x - 0.09, 0.6 + q * 0.12, z + 0.1, 0.04, 0.04, 0.04); } } else for (let q = 0; q < 5; q++) m.box(0x5fa040, x + (q - 2) * 0.03, 0.62, z + (q % 2) * 0.05, 0.015, 0.34, 0.02, (q - 2) * 0.12, 0, (2 - q) * 0.2); } }); }
    // wheelbarrow, spade, crates
    { const b = at(-17.3, -9.4, 0.7); b(0x3f7a5a, 0, 0.45, 0, 0.62, 0.3, 0.8); b(SOIL, 0, 0.6, 0, 0.54, 0.04, 0.72); [-1, 1].forEach((s) => { b(W, s * 0.27, 0.36, -0.5, 0.04, 0.04, 1.4, 0.18); b(D, s * 0.25, 0.16, -0.25, 0.04, 0.32, 0.04); }); m.add(new T.TorusGeometry(0.17, 0.045, 8, 18), new T.Matrix4().makeRotationY(0.7 + PI / 2).setPosition(-17.3 + Math.sin(0.7) * 0.6, 0.32, -9.4 + Math.cos(0.7) * 0.6), 0x1d1d1f); things.push([-17.3, -9.4, 0.6]); }
    // pond with lilies, stones round it and a bench
    { const [x, z, R] = PLACES.pond; for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI, k = 0.2 + r() * 0.13; m.at(SPH, [0x9a9284, 0x847c70, 0xaca292][i % 3], x + Math.cos(a) * R, 0.17, z + Math.sin(a) * R, k * 1.3, k * 0.75, k, 0, -a + PI / 2, 0); } for (let i = 0; i < 9; i++) { const a = i * 2.4, d = R * 0.75 * Math.sqrt((i + 1) / 10); cyl(0x4f8f4a, x + Math.cos(a) * d, 0.185, z + Math.sin(a) * d, 0.17 + r() * 0.1, 0.012); if (i % 3 === 0) for (let q = 0; q < 6; q++) m.at(DOT, 0xffc0d4, x + Math.cos(a) * d + Math.cos(q) * 0.06, 0.24, z + Math.sin(a) * d + Math.sin(q) * 0.06, 0.05, 0.035, 0.05); } for (let i = 0; i < 24; i++) { const a = 0.4 + r() * 1.5; m.box(0x5a8a40, x + Math.cos(a) * (R + 0.1), 0.6, z + Math.sin(a) * (R + 0.1), 0.02, 0.8 + r() * 0.5, 0.02, (r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3); }
      const w = new T.Mesh(new T.CircleGeometry(R, 40), new T.MeshStandardMaterial({ color: 0x2a5a5e, roughness: 0.06, metalness: 0.2, envMap: house.world.cityMat.envMap || null })); w.rotation.x = -PI / 2; w.position.set(x, 0.17, z); w.receiveShadow = true; fine.add(w); things.push([x, z, R + 0.15]);
      const b = at(...PLACES.bench); [-0.16, 0, 0.16].forEach((d) => b(W, 0, 0.44, d, 1.6, 0.035, 0.13)); [0.62, 0.78].forEach((y) => b(W, 0, y, -0.27, 1.6, 0.12, 0.03, -0.12)); [-0.7, 0.7].forEach((s) => { b(0x2a2c2e, s, 0.22, 0.14, 0.05, 0.44, 0.05); b(0x2a2c2e, s, 0.42, -0.24, 0.05, 0.86, 0.05); b(0x2a2c2e, s, 0.62, -0.03, 0.05, 0.04, 0.44); }); [-0.5, 0, 0.5].forEach((k) => things.push([PLACES.bench[0], PLACES.bench[1] + k, 0.36])); }
    // a table under a parasol on the terrace
    { const [x, z] = PLACES.table; cyl(W, x, 0.86, z, 0.62, 0.05); cyl(0x2a2c2e, x, 1.4, z, 0.025, 2.6); cyl(0x2a2c2e, x, 0.16, z, 0.3, 0.07); m.at(new T.ConeGeometry(1.75, 0.55, 8, 1, true), 0xc8483c, x, 2.62, z, 1, 1, 1); m.at(new T.ConeGeometry(1.1, 0.346, 8, 1, true), 0xf6ecd8, x, 2.735, z, 1, 1, 1); things.push([x, z, 0.62]);
      [PI / 2, -PI / 2].forEach((a) => { const c = at(x - Math.sin(a) * 1.05, z - Math.cos(a) * 1.05, a); c(W, 0, 0.45, 0, 0.46, 0.04, 0.44); c(W, 0, 0.78, -0.22, 0.46, 0.4, 0.03, -0.1); [-1, 1].forEach((p) => [-1, 1].forEach((q) => c(D, p * 0.2, 0.22, q * 0.19, 0.04, 0.44, 0.04))); things.push([x - Math.sin(a) * 1.05, z - Math.cos(a) * 1.05, 0.28]); }); m.at(SPH, 0xf2ead8, x + 0.18, 0.96, z + 0.12, 0.1, 0.08, 0.1); [-0.25, 0.3].forEach((d) => cyl(0xfdfdfa, x + d, 0.93, z - 0.12, 0.04, 0.08)); }
    // a swing seat for two: frame here, the seat moves
    { const [x, z, a] = PLACES.swing, f = at(x, z, a), s = new Parts(); [-1.1, 1.1].forEach((q) => [-1, 1].forEach((e) => f(W, q, 1.05, e * 0.42, 0.08, 2.2, 0.08, -e * 0.38))); f(W, 0, 2.08, 0, 2.5, 0.1, 0.1); f(0xe8dcc6, 0, 2.2, 0, 2.6, 0.03, 1.3); for (let i = 0; i < 7; i++) f(i % 2 ? 0xc8483c : 0xf6ecd8, -1.11 + i * 0.37, 2.12, 0.65, 0.37, 0.17, 0.02);
      [-0.17, 0, 0.17].forEach((d) => s.box(W, 0, -1.6, d, 1.7, 0.04, 0.15)); s.box(0xe8a0a8, 0, -1.55, 0, 1.6, 0.07, 0.5); [-1.4, -1.22].forEach((y) => s.box(W, 0, y, -0.27, 1.7, 0.12, 0.03, -0.15)); [-0.82, 0.82].forEach((q) => { s.box(0x3a3c3e, q, -0.8, 0.2, 0.018, 1.6, 0.018); s.box(0x3a3c3e, q, -0.8, -0.22, 0.018, 1.6, 0.018); }); const sm = s.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); sm.position.set(x, 2.16, z); sm.rotation.set(0, a, 0, 'YXZ'); house.swingSeat = sm; fine.add(sm); [-0.6, 0, 0.6].forEach((k) => things.push([x + Math.cos(a) * k, z - Math.sin(a) * k, 0.4])); [-1.1, 1.1].forEach((q) => things.push([x + Math.cos(a) * q, z - Math.sin(a) * q, 0.25])); }
    // low lamps along the path
    { const g = new Parts(); [[-1.6, 10.5], [-2.7, 15.5], [-2.3, 20.5], [1.2, 11.5], [0.2, 16.5]].forEach((q) => { cyl(0x2a2c2e, q[0], 0.42, q[1], 0.03, 0.62); cyl(0x2a2c2e, q[0], 0.92, q[1], 0.11, 0.03); g.at(CYL, 0xffe2a8, q[0], 0.82, q[1], 0.065, 0.16, 0.065); things.push([q[0], q[1], 0.12]); }); for (let i = 1; i < g.u.length + 1; i += 2) g.u[i - 1] = 2; const gm = new T.Mesh(g.mesh(house.glassMat, false).geometry, new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xffb45a, emissiveIntensity: 0 })); house.pathLamps = gm.material; fine.add(gm); }
    fine.add(m.mesh(G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }))));
  }

  class DevHouse {
    constructor(world) {
      const r = G.rng(1998), root = this.root = new T.Group(), fine = this.fine = new T.Group(), env = world.cityMat.envMap, y0 = world.groundHeight(DH.x, DH.z);
      root.position.set(DH.x, y0, DH.z); root.rotation.y = DH.ry; root.add(fine); this.world = world; this.puff = 0;
      // the garden: a heart-shaped lawn, a path to the door, a gravel drive from the gate to where the car stands, a terrace at the back
      const flat = (pts, y, hex, map, off) => { const g = new T.ShapeGeometry(new T.Shape(pts.map((p) => new T.Vector2(p[0], -p[1])))); g.rotateX(-PI / 2); const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) / 3, U.getY(i) / 3);
        const m = new T.Mesh(g, G.sunShadow(new T.MeshStandardMaterial({ color: hex, map, roughness: 1, polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off }))); m.position.y = y; m.receiveShadow = true; root.add(m); };
      const lawn = []; for (let i = 0; i < 120; i++) lawn.push(garden(i / 120 * 2 * PI)); const grass = grassTex(r), gate = garden(T_GATE), gz = gate[1], tip = garden(PI)[1], gravel = gravelTex(r), flags = flagTex(r);
      const CAR = [10.5, 15, -0.53], band = (pts, w) => { const a = [], b = []; pts.forEach((p, i) => { const q = pts[Math.max(0, i - 1)], n = pts[Math.min(pts.length - 1, i + 1)], dx = n[0] - q[0], dz = n[1] - q[1], l = Math.hypot(dx, dz), W = p[2] || w; a.push([p[0] + dz / l * W, p[1] - dx / l * W]); b.unshift([p[0] - dz / l * W, p[1] + dx / l * W]); }); return a.concat(b); };
      this.gate = new V3(0, y0, gz).applyMatrix4(new T.Matrix4().makeRotationY(DH.ry).setPosition(DH.x, 0, DH.z));
      flat(lawn, 0.1, 0x6a9c46, grass, -2);
      const DRIVE = [[0, tip + 1, 3.3], [0, gz, gate[0] - 0.5], [1.6, 28, 2.8], [4.6, 24, 2.3], [7.6, 19.6, 2.2], [CAR[0], CAR[1], 2.3], [12.4, 11.7, 2.2], [13.2, 10.4, 1.7]]; flat(band(DRIVE, 2), 0.13, 0xc4b498, gravel, -4);
      flat(band([[-0.1, 6.5], [-0.3, 9.5], [-1.1, 13], [-1.4, 17], [-0.6, 21.5], [0.7, 25.5]], 0.85), 0.135, 0xcfc4b0, flags, -5);
      flat([[-3, -7.1], [9, -7.1], [9.4, -12.6], [3.2, -12.6], [1.6, -10], [-3, -9.6]], 0.13, 0xcfc4b0, flags, -4);

      // the heart-shaped hedge round it all, open at the gate
      const leaf = leafTex(r), leafMat = G.sunShadow(new T.MeshStandardMaterial({ map: leaf, roughness: 0.95, vertexColors: false, color: 0xffffff })), prof = [[-0.55, 0], [-0.6, 0.5], [-0.52, 0.95], [-0.25, 1.15], [0.25, 1.15], [0.52, 0.95], [0.6, 0.5], [0.55, 0]];
      const hedgeMat = leafMat.clone(); hedgeMat.color.set(0x5c9c42); hedgeMat.side = T.DoubleSide; G.sunShadow(hedgeMat);
      { const p = [], u = [], ix = [], n = prof.length;
        [1, -1].forEach((sd) => { const NS = 180, o = p.length / 3; let len = 0, px = 0, pz = 0;
          for (let i = 0; i <= NS; i++) { const t = 0.0 + (T_GATE - 0.0) * i / NS, a = garden(t), e = garden(Math.min(t + 0.01, PI)), q = garden(Math.max(t - 0.01, 0)); let tx = e[0] - q[0], tz = e[1] - q[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; if (i) len += Math.hypot(a[0] - px, a[1] - pz); px = a[0]; pz = a[1];
            prof.forEach((f, j) => { const k = 1 + (r() - 0.5) * 0.14; p.push((a[0] + tz * f[0] * k) * sd, 0.05 + f[1] * k, a[1] - tx * f[0] * k); u.push(len / 1.6, j / (n - 1) * 2.2); }); }
          for (let i = 0; i < NS; i++) for (let j = 0; j < n - 1; j++) { const a = o + i * n + j, b = a + 1, c = a + n, d = c + 1; if (sd > 0) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
          const e0 = o + NS * n; for (let j = 1; j < n - 1; j++) if (sd > 0) ix.push(e0, e0 + j + 1, e0 + j); else ix.push(e0, e0 + j, e0 + j + 1); });
        const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
        const m = new T.Mesh(g, hedgeMat); m.castShadow = m.receiveShadow = true; m.layers.enable(2); root.add(m); }

      // heart-shaped bushes all the way round, clipped to stand up and face outward, with blossom on them
      const nearDrive = (x, z) => DRIVE.some((q) => Math.hypot(x - q[0], z - q[1]) < 5.2), spots = []; { let last = null; for (let t = 0.12; t < PI - 0.5; t += 0.004) { const p = garden(t, 0.9); if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 6) continue; last = p; if (Math.abs(p[0]) < 11.5 && p[1] < 9 && p[1] > -16) continue; [1, -1].forEach((s) => { if (s > 0 && nearDrive(p[0], p[1])) return; spots.push([p[0] * s, p[1], Math.atan2(p[0] * s, p[1]), 1.4]); }); } }
      [1, -1].forEach((s) => { spots.push([s * (gate[0] + 0.5), gz + 0.6, 0, 1.0]); }); spots.push([-1.9, 8.1, 0, 0.6], [1.8, 8.1, 0, 0.6]); // a taller pair at the gate, a small pair at the porch
      const hg = heartGeo(32, 10, 0.5, 0.07, r), hearts = new T.InstancedMesh(hg, leafMat, spots.length), greens = [0x74b84c, 0x86c656, 0x68ac46, 0x94cf5e], o3 = new T.Object3D();
      const trunks = new T.InstancedMesh(new T.CylinderGeometry(0.09, 0.13, 1, 8), new T.MeshStandardMaterial({ color: 0x6a4a30, roughness: 1 }), spots.length), petal = new T.IcosahedronGeometry(1, 0), PER = 26, blooms = [], bed = [];
      spots.forEach((s, i) => {
        const k = s[3], y = 1.55 * k + 0.05; o3.rotation.set(0, s[2], 0); o3.position.set(s[0], y, s[1]); o3.scale.setScalar(k); o3.updateMatrix(); hearts.setMatrixAt(i, o3.matrix); hearts.setColorAt(i, col.set(greens[i % 4]));
        const hx = [0xe8304f, 0xff8fb0, 0xffffff, 0xd81e3c][(i >> 1) % 4]; const M = o3.matrix.clone(), P = hg.attributes.position;
        for (let q = 0; q < PER; q++) { const v = new V3().fromBufferAttribute(P, (2 + Math.floor(r() * 7)) * 33 + Math.floor(r() * 32)).multiplyScalar(1.01).applyMatrix4(M); blooms.push([v.x, v.y, v.z, 0.06 + r() * 0.045, hx]); }
        o3.position.set(s[0], 0.35 * k, s[1]); o3.scale.set(k, 0.75 * k, k); o3.updateMatrix(); trunks.setMatrixAt(i, o3.matrix);
      });
      // three heart-shaped beds of roses in the lawn, borders along the front of the house, and the flowers of the kitchen garden
      BEDS.forEach((b) => { for (let i = 0; i < 380; i++) { const e = i < 100, h = heart(r() * 2 * PI), k = e ? 1 : Math.sqrt(r()) * 0.93; bed.push([b[0] + h[0] * b[2] * k, 0.26 + r() * 0.12, b[1] - h[1] * b[2] * k, 0.12 + r() * 0.05, e ? b[4] : b[3]]); } });
      BORDERS.forEach((b) => { const n = Math.round((b[1] - b[0]) * (b[3] - b[2]) * 26); for (let i = 0; i < n; i++) bed.push([b[0] + 0.1 + r() * (b[1] - b[0] - 0.2), 0.28 + r() * 0.3, b[2] + 0.1 + r() * (b[3] - b[2] - 0.2), 0.05 + r() * 0.05, [0xe8304f, 0xffffff, 0xff9ab4, 0xf4c84a, 0xa878d8, 0xff8a3c][Math.floor(r() * 6)]]); });
      const all = blooms.concat(bed), bm = new T.InstancedMesh(petal, new T.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), all.length);
      all.forEach((b, i) => { o3.position.set(b[0], b[1], b[2]); o3.rotation.set(r() * 6, r() * 6, 0); o3.scale.setScalar(b[3]); o3.updateMatrix(); bm.setMatrixAt(i, o3.matrix); bm.setColorAt(i, col.set(b[4])); });
      hearts.castShadow = hearts.receiveShadow = trunks.castShadow = bm.receiveShadow = true; hearts.layers.enable(2); [hearts, trunks, bm].forEach((m) => m.computeBoundingSphere()); root.add(hearts); fine.add(trunks, bm);

      // the building
      const HM = G.Home; HM.toHouse.value.copy(new T.Matrix4().makeRotationY(DH.ry).setPosition(DH.x, y0, DH.z)).invert(); this.glassMat = HM.glassMat(env); const B = HM.build({ indoor: HM.indoorMat, glass: this.glassMat, tiles: tileTex(r) }), inside = this.inside = new T.Group();
      B.out.forEach((m) => root.add(m)); B.inside.forEach((m) => inside.add(m)); this.doors = B.doors; B.doors.forEach((d) => root.add(d)); root.add(inside);
      furnish(fine, r, this);
      { // over the fireplace, and the posters of the game room
        const pic = (w, h, W, H, x, y, z, ry, paint) => { const t = HM.canvasTex(w, h, paint), m = new T.Mesh(new T.PlaneGeometry(W, H), HM.indoorMat(t)), n = m.geometry.attributes.position.count; m.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); m.position.set(x, y, z); m.rotation.y = ry; inside.add(m); };
        const fr = new Parts(); fr.box(0x5c3a24, -8.0, 2.42, 1, 0.05, 0.84, 1.12); [[-6.15], [-3.2]].forEach((q) => fr.box(0x17181b, -1.37, 2.12, q[0], 0.02, 0.98, 0.7)); inside.add(fr.mesh(HM.indoorMat()));
        pic(512, 384, 1.02, 0.75, -7.97, 2.42, 1, PI / 2, (c, w, h) => { c.fillStyle = '#fbf3e2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b8483c'; c.lineWidth = 6; c.strokeRect(20, 20, w - 40, h - 40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#d8304a'; c.font = '110px serif'; c.fillText('\u2665', w / 2, 115); c.fillStyle = '#4a2e1a'; c.font = 'italic 46px Georgia, serif'; c.fillText('Home sweet home', w / 2, 220); c.font = 'bold 44px Georgia, serif'; c.fillText('By Haimouni', w / 2, 300); });
        const jet = (c, x, y, s) => { c.save(); c.translate(x, y); c.rotate(0.6); c.scale(s, s); c.beginPath(); [[0, -60], [6, -30], [9, -8], [46, 20], [46, 28], [9, 20], [8, 38], [24, 52], [24, 58], [0, 52]].forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); [[-24, 58], [-24, 52], [-8, 38], [-9, 20], [-46, 28], [-46, 20], [-9, -8], [-6, -30]].forEach((p) => c.lineTo(p[0], p[1])); c.fill(); c.restore(); };
        pic(288, 420, 0.64, 0.92, -1.385, 2.12, -6.15, -PI / 2, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#12335a'); g.addColorStop(0.65, '#e88a4a'); g.addColorStop(1, '#3a1e2a'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe2a0'; c.beginPath(); c.arc(w * 0.64, h * 0.6, 34, 0, 7); c.fill(); c.fillStyle = '#10151c'; jet(c, w * 0.45, h * 0.34, 1.35); c.fillStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 34px "Segoe UI", sans-serif'; c.fillText('AIR BOOMBER', w / 2, h - 44); c.font = '16px "Segoe UI", sans-serif'; c.fillText('by Haimouni', w / 2, h - 20); });
        pic(288, 420, 0.64, 0.92, -1.385, 2.12, -3.2, -PI / 2, (c, w, h) => { c.fillStyle = '#e8e2d2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(40,70,110,0.25)'; c.lineWidth = 1; for (let i = 0; i < w; i += 18) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); } for (let i = 0; i < h; i += 18) { c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke(); } c.fillStyle = '#24466e'; [[0.3, 0.2, 0.8], [0.7, 0.42, 0.95], [0.32, 0.68, 1.1]].forEach((q) => jet(c, w * q[0], h * q[1], q[2])); c.textAlign = 'center'; c.font = 'bold 26px Georgia, serif'; c.fillText('FIGHTERS', w / 2, h - 24); }); }
      const car = laguna(env); car.position.set(CAR[0], 0.14, CAR[1]); car.rotation.y = CAR[2]; root.add(car);
      { // name board by the gate
        const x = -gate[0] - 1.9, z = gz + 0.9, p = new Parts(); [-0.8, 0.8].forEach((s) => p.box(0x6b4429, x + s, 0.85, z, 0.12, 1.7, 0.12)); p.box(0x7a5030, x, 1.35, z, 1.9, 0.72, 0.08); fine.add(p.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
        const t = canvasTex(512, 192, (c, w, h) => { c.fillStyle = '#7a5030'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f6ead0'; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#fff4dc'; c.font = 'bold 84px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('devhouse', w / 2, h / 2 - 8); c.fillStyle = '#ff5a72'; c.font = '34px serif'; c.fillText('\u2665', w / 2, h - 34); });
        const b = new T.Mesh(new T.PlaneGeometry(1.84, 0.68), new T.MeshStandardMaterial({ map: t, roughness: 0.9 })); b.position.set(x, 1.35, z + 0.045); fine.add(b); }

      root.updateMatrixWorld(true); root.traverse((o) => { o.matrixAutoUpdate = false; }); this.doors.forEach((d) => { d.matrixAutoUpdate = true; }); world.scene.add(root); this.y0 = y0; this.inv = root.matrixWorld.clone().invert();
      // circles that stop whoever walks or drives here: Haimouni and Yoshi (kept up to date by family.js), plants, garden furniture
      this.round = [[0, -99, 0.3], [0, -99, 0.3]].concat([-1.45, 0, 1.45].map((k) => [CAR[0] + Math.sin(CAR[2]) * k, CAR[1] + Math.cos(CAR[2]) * k, 0.95]), spots.map((q) => [q[0], q[1], 0.45 * q[3]]), this.things); this.hedge = []; for (let t = 0; t <= T_GATE; t += 0.014) { const p = garden(t); this.hedge.push(p, [-p[0], p[1]]); }
      this.chimney = new V3(...HM.CHIMNEY).applyMatrix4(root.matrixWorld); this.guest = null; this._v = new V3();
      // what bombs and aircraft run into: the house, then the car
      const solid = (x0, x1, z0, z1, h) => { const a = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((q) => new V3(q[0], 0, q[1]).applyMatrix4(root.matrixWorld)), xs = a.map((q) => q.x), zz = a.map((q) => q.z), X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zz), Z1 = Math.max(...zz); world.addShielded({ x: (X0 + X1) / 2, z: (Z0 + Z1) / 2, hw: (X1 - X0) / 2, hd: (Z1 - Z0) / 2, h: y0 + h, name: DH.name }); };
      solid(-8.5, 0, -7, 5.6, 9.4); solid(0, 8.5, -7, 5.6, 9.4); solid(8.6, 12.4, 13.1, 16.9, 1.45);
      this.family = G.Family ? new G.Family(this) : null;
    }
    // ---------- for someone on foot. Points are in the house's own coordinates (see local)
    local(p, out) { return out.copy(p).applyMatrix4(this.inv); }
    within(l) { return G.Home.within(l); }
    floor(l) { const f = G.Home.floor(l); return f != null ? f : l.x * l.x + l.z * l.z < 1600 ? 0.12 : 0; }
    // push a person (or a car's corner) of radius r out of walls, furniture and plants
    push(l, r, mine) {
      G.Home.push(l, r); if (l.y > 1.6) return;
      const out = (x, z, R) => { const dx = l.x - x, dz = l.z - z, d = Math.hypot(dx, dz); if (d < R && d > 1e-5) { l.x = x + dx / d * R; l.z = z + dz / d * R; } };
      for (let i = mine ? 2 : 0; i < this.round.length; i++) { const c = this.round[i]; if (i > 1 || Math.abs(this.family ? this.family.y(i) - l.y : 0) < 1.5) out(c[0], c[1], c[2] + r); }
      if (l.y < 0.95) this.hedge.forEach((h) => out(h[0], h[1], 0.5 + r));
    }
    // is this point inside the building, walls and roof included? (for the camera)
    blocks(l) { return G.Home.blocks(l); }
    // someone on foot is about: walk.js reports where, in the house's own coordinates, or null when they have gone
    swing(dt, l) { if (l) { this.guest = this._v.copy(l); this.doorA = 1; } else { this.guest = null; this.doorA = 0; } }
    update(dt, cam) {
      if (!cam) return; const dx = cam.x - DH.x, dz = cam.z - DH.z, dy = cam.y - this.y0, d2 = dx * dx + dz * dz + dy * dy, d = Math.sqrt(d2), k = clamp(this.world.lodK || 1, 0.75, 4), U = G.Home.U;
      this.root.visible = d2 < 9e7 * k * k; this.fine.visible = d2 < 4e6 * k * k; U.uFar.value = G.smoothstep(55 * k, 110 * k, d); this.inside.visible = U.uFar.value < 1; const clear = U.uFar.value >= 1; if (this.glassMat.depthWrite !== clear) this.glassMat.depthWrite = clear;
      if (this.family) this.family.update(dt, cam, d);
      { const n = G.Sky.lamps; U.uDayIn.value = 0.95 * clamp(G.Sky.level * 1.15, 0, 1); this.pathLamps.emissiveIntensity = n * 2.2; } // daylight indoors, and the lamps along the path
      // a door opens for whoever comes near it, the player or the family
      if (d < 400) this.doors.forEach((o) => { const q = o.userData, near = (l) => l && Math.abs(l.y - q.y) < 1.2 && Math.hypot(l.x - q.x, l.z - q.z) < 1.7, to = near(this.guest) || (this.family && this.family.people.some((p) => near(p.pos) && p.moving)) ? 1 : 0; q.a += (to - q.a) * (1 - Math.exp(-6 * dt)); if (q.a < 1e-3) q.a = 0; o.rotation.y = -q.a * 1.7 * q.dir; });
      if (d2 < 2.2e6 && G.fx && (this.puff -= dt) <= 0) { this.puff = 0.4; const c = this.chimney; G.fx.smoke.spawn(c.x, c.y, c.z, 0.5 + Math.random() * 0.3, 1.3, 0.3, 6, 0.35, 2.4, 0.86, 0.86, 0.88, 0.3, 0.15, -0.05); }
    }
  }
  // is this point in the garden? FX asks before leaving a burn mark or a lasting fire
  G.devGuard = (x, z, pad) => Math.hypot(x - DH.x, z - DH.z) < DH.R + (pad || 0);
  G.DevHouse = DevHouse;
})();
