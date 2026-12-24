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
  G.Parts = Parts;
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

  // ---------- inside: one open front room with the fireplace and the dining bay, a bedroom and a kitchen behind it
  // Lamps are worked out in the material itself, so that they cost nothing anywhere else in the world.
  const FL = 0.52, LAMPS = [[-2.9, 2.35, 2.2], [1.4, 2.75, 0.8], [3.3, 0.95, -0.55], [-2.2, 2.7, -3.2], [3.2, 2.7, -3.1]];
  function indoorMat() {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uLamp = { value: LAMPS.map((l) => new V3(...l)) };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp; varying vec3 vHn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHp = position; vHn = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp; varying vec3 vHn; uniform vec3 uLamp[5];')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { reflectedLight.indirectDiffuse *= 0.4; reflectedLight.indirectSpecular *= 0.25; vec3 hn = normalize(vHn), sum = vec3(0.0);
          for (int i = 0; i < 5; i++) { vec3 d = uLamp[i] - vHp; float l2 = dot(d, d), room = (uLamp[i].z < -1.2) == (vHp.z < -1.2) ? 1.0 : 0.25; if (i > 2) room *= (uLamp[i].x < 0.8) == (vHp.x < 0.8) ? 1.0 : 0.3;
            sum += (i == 2 ? vec3(1.0, 0.5, 0.2) : vec3(1.0, 0.82, 0.6)) * room * (0.3 + 0.7 * max(dot(hn, d * inversesqrt(l2)), 0.0)) / (1.0 + 0.55 * l2); }
          reflectedLight.directDiffuse += diffuseColor.rgb * (sum * 1.5 + vec3(0.05, 0.042, 0.034)); }`);
    };
    m.customProgramCacheKey = () => 'devhouse-in'; return m;
  }
  function rooms(m, glow, panel, win, outer) {
    const IVORY = 0xf1e2c4, BLUSH = 0xeccaca, SAGE = 0xc6d6bd, WHITE = 0xfff6e6, OAK = 0x9a6a40, DARK = 0x5c3a24, top = 3.06, CYL = new T.CylinderGeometry(1, 1, 1, 20);
    const cyl = (hex, x, y, z, r, h) => m.at(CYL, hex, x, y, z, r, h, r);
    // plaster on the inside of the outer walls, a different colour in each room
    outer.forEach((o) => { const at = o[3] - o[4] * 0.215, w = (hex, a, b) => { if (b > a) panel(m, hex, o[0], a, b, 0.5, top, at, 0.03, (o[5] || []).filter((h) => h[1] > a && h[0] < b)); };
      if (o[0] === 'z' && o[2] > 2.8 - 1e-6 && o[1] > 0) w(IVORY, o[1] - 0.2, o[2] - 0.2);
      else if (o[0] === 'z') { w(o[3] > 0 ? SAGE : BLUSH, -5, -1.2); w(IVORY, -1.2, 2.6); }
      else if (o[4] < 0) { w(BLUSH, -5.3, 0.8); w(SAGE, 0.8, 5.3); }
      else w(IVORY, Math.max(o[1], -5.3), Math.min(o[2], 5.3)); });
    // partitions with two doorways
    const D = [[-1.7, -0.7, 0.5, 2.6], [0.95, 1.95, 0.5, 2.6]];
    panel(m, IVORY, 'x', -5.3, 5.3, 0.5, top, -1.165, 0.07, D); panel(m, BLUSH, 'x', -5.3, 0.8, 0.5, top, -1.235, 0.07, [D[0]]); panel(m, SAGE, 'x', 0.8, 5.3, 0.5, top, -1.235, 0.07, [D[1]]); m.box(BLUSH, 0.765, 1.78, -3.1, 0.07, 2.56, 3.8); m.box(SAGE, 0.835, 1.78, -3.1, 0.07, 2.56, 3.8);
    D.forEach((d) => { [d[0], d[1]].forEach((x) => m.box(WHITE, x, 1.55, -1.2, 0.08, 2.1, 0.24)); m.box(WHITE, (d[0] + d[1]) / 2, 2.63, -1.2, 1.08, 0.1, 0.24); });
    // floor boards and ceiling
    const wood = [0xa87848, 0x9c6c3e, 0xb08050, 0xa27244]; for (let i = 0; i < 44; i++) m.box(wood[(i * 7 + (i >> 2)) % 4], -5.375 + i * 0.25, FL - 0.02, -1.2, 0.243, 0.04, 8); for (let i = 0; i < 17; i++) m.box(wood[(i * 5 + 1) % 4], -5.0 + i * 0.26, FL - 0.02, 3.4, 0.253, 0.04, 1.3); m.box(0x6b4a2c, 0, 0.485, -0.6, 10.9, 0.02, 9.2);
    m.box(WHITE, 0, 3.08, -1.2, 10.9, 0.04, 7.9); m.box(WHITE, -2.9, 3.08, 3.3, 4.3, 0.04, 1.5); [-4, -1.4, 1.2, 3.8].forEach((x) => m.box(OAK, x, 2.98, 0.75, 0.14, 0.16, 3.8));
    // hanging lamps
    LAMPS.forEach((l, i) => { if (i === 2) return; m.box(0x2a2420, l[0], (l[1] + 0.12 + 3.06) / 2, l[2], 0.02, 3.06 - l[1] - 0.12, 0.02); m.at(new T.CylinderGeometry(0.07, 0.22, 0.2, 18, 1, true), 0xb8483c, l[0], l[1] + 0.06, l[2], 1, 1, 1); glow.at(SPH, 0xffe2a8, l[0], l[1] - 0.02, l[2], 0.075, 0.075, 0.075); });
    // curtains beside the windows
    const cur = (x, z, w, side, hex) => [-1, 1].forEach((s) => { for (let k = 0; k < 4; k++) { const a = s * (w / 2 + 0.03 + k * 0.075); if (side) m.box(hex, x, 1.72, z + a, 0.07, 1.75, 0.055); else m.box(hex, x + a, 1.72, z, 0.055, 1.75, 0.07); } });
    cur(4.1, 2.5, 1.3, 0, 0xb8483c); cur(-2.9, 3.8, 1.9, 0, 0xb8483c); [-3.4, 0].forEach((x) => cur(x, -4.9, 1.3, 0, 0xd87a90)); cur(5.2, 0.6, 1.4, 1, 0xb8483c); cur(-5.2, 0.4, 1.4, 1, 0xb8483c); cur(-5.2, -2.7, 1.4, 1, 0xd87a90);
    // fireplace on the wall under the chimney
    { const x = 3.3, z = -0.93, st = [0x9a8a76, 0x8a7a68, 0xa89884, 0x7e7060];
      for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const px = x - 0.75 + i * 0.3 + (j % 2 ? 0.06 : 0) - 0.03; if (j < 4 && i > 0 && i < 5) continue; m.box(st[(i * 3 + j * 5) % 4], px, FL + 0.11 + j * 0.2, z, 0.28, 0.185, 0.4); }
      m.box(0x1a1512, x, FL + 0.4, -1.1, 1.3, 0.8, 0.04); m.box(0x5a4e44, x, FL + 0.6, z, 1.72, 1.2, 0.3, 0, 0, 0); m.box(0x140f0c, x, FL + 0.38, z + 0.156, 1.12, 0.74, 0.01); m.box(DARK, x, FL + 1.27, z + 0.05, 2.0, 0.1, 0.52); m.box(0x6a5e52, x, FL + 0.03, z + 0.45, 1.8, 0.06, 0.5);
      [[-0.2, 0.09, 0.3], [0.18, 0.09, -0.25], [0, 0.2, 0.05]].forEach((l) => m.at(CYL, 0x4a2e1a, x + l[0], FL + l[1] + 0.05, z + 0.28, 0.06, 0.62, 0.06, 0, l[2], PI / 2));
      [[-0.22, 0.2], [-0.08, 0.34], [0.07, 0.28], [0.22, 0.17]].forEach((f, i) => glow.at(SPH, i % 2 ? 0xff9a3c : 0xffc25a, x + f[0], FL + 0.22 + f[1] / 2, z + 0.26, 0.075, f[1], 0.05));
      [-0.75, 0.75].forEach((s) => { cyl(0xf4ecd8, x + s, FL + 1.42, z + 0.1, 0.03, 0.2); glow.at(SPH, 0xffc25a, x + s, FL + 1.56, z + 0.1, 0.014, 0.035, 0.014); }); }
    // sofa facing the fire, with heart cushions, a low table and a rug
    m.box(0xc9a26a, 3.3, FL + 0.008, 0.45, 2.9, 0.016, 2.0); m.box(0x9a3a34, 3.3, FL + 0.014, 0.45, 2.6, 0.016, 1.7); m.box(0xe6cf9a, 3.3, FL + 0.02, 0.45, 2.0, 0.016, 1.15);
    const SO = 0x3f6f7a; m.box(SO, 3.4, FL + 0.27, 1.5, 2.1, 0.34, 0.85); m.box(SO, 3.4, FL + 0.62, 1.86, 2.1, 0.66, 0.2, 0.12); [-1, 1].forEach((s) => { m.box(SO, 3.4 + s * 1.05, FL + 0.4, 1.5, 0.2, 0.6, 0.9); m.box(0x4a7f8a, 3.4 + s * 0.48, FL + 0.48, 1.44, 0.92, 0.14, 0.76); });
    const hs = new T.Shape(); for (let i = 0; i <= 40; i++) { const p = heart(i / 40 * 2 * PI); if (i) hs.lineTo(p[0], p[1]); else hs.moveTo(p[0], p[1]); }
    const flatHeart = new T.ExtrudeGeometry(hs, { depth: 1, bevelEnabled: false }), puff = heartGeo(24, 8, 0.45, 0, () => 0.5);
    m.at(puff, 0xd8304a, 2.75, FL + 0.76, 1.56, 0.2, 0.2, 0.2, 0.25, 0, 0); m.at(puff, 0xf4a6b6, 4.05, FL + 0.76, 1.56, 0.2, 0.2, 0.2, 0.25, 0, 0);
    m.box(OAK, 3.3, FL + 0.4, 0.45, 1.1, 0.06, 0.5); [-1, 1].forEach((a) => [-1, 1].forEach((b) => m.box(DARK, 3.3 + a * 0.48, FL + 0.19, 0.45 + b * 0.19, 0.06, 0.36, 0.06))); m.box(0x35506a, 3.1, FL + 0.45, 0.42, 0.26, 0.04, 0.19, 0, 0.3); cyl(0xf4ecd8, 3.6, FL + 0.48, 0.5, 0.045, 0.1);
    // dining table for two in the bay
    cyl(OAK, -2.9, FL + 0.74, 2.2, 0.62, 0.05); cyl(DARK, -2.9, FL + 0.37, 2.2, 0.06, 0.72); cyl(DARK, -2.9, FL + 0.03, 2.2, 0.3, 0.05); cyl(0xffffff, -2.9, FL + 0.8, 2.2, 0.05, 0.12); for (let i = 0; i < 7; i++) { const a = i * 0.9; m.at(DOT, 0xd8203c, -2.9 + Math.cos(a) * 0.07 * (i ? 1 : 0), FL + 0.98 + (i % 3) * 0.03, 2.2 + Math.sin(a) * 0.07 * (i ? 1 : 0), 0.045, 0.045, 0.045); m.box(0x3f7a36, -2.9 + Math.cos(a) * 0.03, FL + 0.9, 2.2 + Math.sin(a) * 0.03, 0.01, 0.14, 0.01); }
    [-1, 1].forEach((s) => { const x = -2.9 + s * 0.95; cyl(0xfdfdfa, -2.9 + s * 0.38, FL + 0.775, 2.2, 0.13, 0.015); m.box(OAK, x, FL + 0.45, 2.2, 0.42, 0.05, 0.42); m.box(0xb8483c, x, FL + 0.49, 2.2, 0.38, 0.04, 0.38); m.box(OAK, x + s * 0.19, FL + 0.8, 2.2, 0.04, 0.62, 0.4); [-1, 1].forEach((a) => [-1, 1].forEach((b) => m.box(DARK, x + a * 0.18, FL + 0.22, 2.2 + b * 0.18, 0.04, 0.44, 0.04))); });
    // book shelves
    m.box(DARK, -4.1, FL + 1.0, -1.1, 1.7, 2.0, 0.03); [-1, 1].forEach((s) => m.box(DARK, -4.1 + s * 0.85, FL + 1.0, -0.96, 0.05, 2.0, 0.3)); const bk = [0x8a2f2a, 0x2f5a7a, 0x3f6f4a, 0xc9a040, 0x6a4a7a, 0xd8c8a8]; for (let j = 0; j < 5; j++) { m.box(OAK, -4.1, FL + 0.05 + j * 0.48, -0.96, 1.7, 0.04, 0.3); if (j < 4) for (let i = 0, x = -4.9; x < -3.4; i++) { const w = 0.045 + ((i * 7 + j * 3) % 5) * 0.012, h = 0.26 + ((i * 5 + j) % 4) * 0.035; if ((i + j * 4) % 11 < 9) m.box(bk[(i * 5 + j * 2) % 6], x + w / 2, FL + 0.07 + j * 0.48 + h / 2, -0.98, w * 0.92, h, 0.2); x += w; } }
    // plants
    [[-4.85, 2.1], [5.0, 2.2]].forEach((p) => { m.at(new T.CylinderGeometry(0.2, 0.15, 0.32, 16), 0xb0603f, p[0], FL + 0.16, p[1], 1, 1, 1); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.05; m.at(DOT, i % 2 ? 0x3f7a36 : 0x568f44, p[0] + Math.cos(a) * r, FL + 0.5 + i * 0.045, p[1] + Math.sin(a) * r, 0.13, 0.1, 0.13); } });
    // bedroom: a double bed under the window, two night lamps, a wardrobe, a heart-shaped rug
    { const x = -3.4; m.box(OAK, x, FL + 0.18, -4.0, 1.9, 0.26, 2.1); m.box(DARK, x, FL + 0.55, -4.88, 1.96, 1.1, 0.08); m.box(0xfdf8ee, x, FL + 0.42, -4.0, 1.8, 0.24, 2.0); m.box(0xd86a82, x, FL + 0.5, -3.6, 1.9, 0.14, 1.32); m.box(0xf6d5db, x, FL + 0.515, -4.2, 1.9, 0.13, 0.26);
      [-1, 1].forEach((s) => { m.at(SPH, 0xffffff, x + s * 0.45, FL + 0.62, -4.62, 0.36, 0.1, 0.22); m.box(OAK, x + s * 1.25, FL + 0.25, -4.7, 0.42, 0.5, 0.38); cyl(0xe8d8b8, x + s * 1.25, FL + 0.6, -4.7, 0.035, 0.2); glow.at(new T.CylinderGeometry(0.09, 0.14, 0.18, 14), 0xffe2a8, x + s * 1.25, FL + 0.78, -4.7, 1, 1, 1); });
      m.at(puff, 0xd8203c, x, FL + 0.78, -4.42, 0.19, 0.19, 0.19, -0.5, 0, 0); m.at(flatHeart, 0xe86a80, -1.0, FL + 0.012, -3.3, 0.85, 0.85, 0.012, -PI / 2, 0, 0); m.at(flatHeart, 0xffd9de, -1.0, FL + 0.02, -3.3, 0.6, 0.6, 0.012, -PI / 2, 0, 0);
      m.box(OAK, 0.44, FL + 1.05, -2.3, 0.58, 2.1, 1.3); [-1, 1].forEach((s) => { m.box(0xb08050, 0.14, FL + 1.05, -2.3 + s * 0.32, 0.03, 1.9, 0.58); m.at(SPH, 0xd8b04a, 0.11, FL + 1.05, -2.3 + s * 0.08, 0.025, 0.025, 0.025); }); }
    // kitchen
    { const z = -4.68; m.box(0x5f8a78, 3.55, FL + 0.43, z, 3.3, 0.86, 0.56); m.box(0xe8dcc6, 3.55, FL + 0.89, z + 0.02, 3.36, 0.06, 0.62); for (let i = 0; i < 6; i++) { m.box(0x6f9a88, 2.18 + i * 0.55, FL + 0.44, z + 0.285, 0.49, 0.74, 0.02); m.at(SPH, 0xd8b04a, 2.18 + i * 0.55 + 0.17, FL + 0.7, z + 0.31, 0.02, 0.02, 0.02); }
      m.box(0xb8c0c4, 3.4, FL + 0.925, z + 0.02, 0.6, 0.015, 0.4); m.box(0x6a7276, 3.4, FL + 0.93, z + 0.02, 0.5, 0.015, 0.3); cyl(0xc8d0d4, 3.4, FL + 1.05, z - 0.2, 0.015, 0.26); m.box(0xc8d0d4, 3.4, FL + 1.18, z - 0.11, 0.025, 0.025, 0.2);
      m.box(0x23262a, 4.7, FL + 0.925, z + 0.02, 0.58, 0.02, 0.5); [-1, 1].forEach((a) => [-1, 1].forEach((b) => cyl(0x4a4e52, 4.7 + a * 0.14, FL + 0.94, z + 0.02 + b * 0.12, 0.085, 0.012))); cyl(0xb8483c, 4.56, FL + 1.02, z - 0.1, 0.1, 0.15); m.box(0x1d2024, 4.7, FL + 0.44, z + 0.29, 0.52, 0.5, 0.03);
      m.box(0xf0efe8, 1.35, FL + 0.95, -4.62, 0.68, 1.9, 0.66); m.box(0x9aa0a4, 1.08, FL + 1.2, -4.27, 0.03, 0.5, 0.04); m.box(0x4a4a48, 1.35, FL + 0.75, -4.285, 0.68, 0.012, 0.01); m.box(0x5f8a78, 2.3, FL + 1.65, -4.82, 0.7, 0.7, 0.3); m.box(0x5f8a78, 4.75, FL + 1.65, -4.82, 0.8, 0.7, 0.3);
      m.box(OAK, 3.6, FL + 0.74, -2.6, 1.3, 0.05, 0.7); [-1, 1].forEach((a) => [-1, 1].forEach((b) => m.box(DARK, 3.6 + a * 0.58, FL + 0.36, -2.6 + b * 0.28, 0.05, 0.72, 0.05))); m.at(SPH, 0xd8c8a0, 3.6, FL + 0.8, -2.6, 0.17, 0.06, 0.17); [[0, 0xc22f2f], [2.1, 0xd87a20], [4.2, 0x7aa83a]].forEach((q) => m.at(DOT, q[1], 3.6 + Math.cos(q[0]) * 0.07, FL + 0.88, -2.6 + Math.sin(q[0]) * 0.07, 0.055, 0.055, 0.055)); }
  }
  // what a person on foot can bump into, in the house's own coordinates: [x0, x1, z0, z1, top]
  const SOLID = [[-5.5, -5.1, 2.55, 2.8, 9], [-0.7, 0.92, 2.55, 2.8, 9], [2.08, 5.5, 2.55, 2.8, 9], [-5.1, -0.7, 3.85, 4.1, 9], [-5.35, -4.88, 2.55, 4.1, 9], [-0.92, -0.65, 2.55, 4.1, 9], [5.25, 5.55, -5.2, 2.8, 9], [-5.55, -5.25, -5.2, 2.8, 9], [-5.5, 5.5, -5.25, -4.95, 9],
    [-5.3, -1.7, -1.28, -1.12, 9], [-0.7, 0.95, -1.28, -1.12, 9], [1.95, 5.3, -1.28, -1.12, 9], [0.72, 0.88, -5, -1.2, 9], [2.45, 4.15, -1.15, -0.7, 1.9], [2.25, 4.55, 1.08, 1.98, 1.4], [2.75, 3.85, 0.2, 0.7, 1.0], [-3.35, -2.45, 1.75, 2.65, 1.3], [-4.1, -3.6, 1.98, 2.42, 1.4], [-2.2, -1.7, 1.98, 2.42, 1.4], [-4.95, -3.25, -1.15, -0.8, 9],
    [-4.35, -2.45, -4.95, -2.95, 1.1], [-4.9, -4.4, -4.95, -4.5, 1.1], [-2.4, -1.9, -4.95, -4.5, 1.1], [0.12, 0.75, -2.95, -1.65, 9], [0.98, 5.25, -5, -4.35, 1.5], [2.95, 4.25, -2.95, -2.25, 1.3], [2.87, 5.45, 5.0, 5.1, 1.35], [2.67, 2.83, 4.97, 5.13, 3], [-0.53, -0.37, 4.97, 5.13, 3], [3.3, 4.9, 3.25, 3.8, 1.35]];

  // ---------- the cottage; its front wall is at z = 2.8
  function cottage(tex, glowMat, inMat) {
    const wall = new Parts(), roof = new Parts(), glow = new Parts(), inn = new Parts(), CREAM = 0xf6dca8, WOOD = 0x6b4429, WHITE = 0xfff4de, STONE = 0xa8957a, TILE = 0xa8492f;
    const W = 11, D0 = -5.2, D1 = 2.8, H = 3.1, zc = (D0 + D1) / 2, hd = (D1 - D0) / 2, rise = 4;
    const prism = (pts, len) => { const s = new T.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); return new T.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); };
    // the ground floor is hollow, with real openings for the door and windows; the attic above it is solid
    const panel = (parts, hex, along, a0, a1, y0, y1, at, th, holes) => { // a wall along x or z with its middle at `at`; holes: [from, to, bottom, top]
      const us = [a0, a1]; (holes || []).forEach((h) => us.push(h[0], h[1])); us.sort((p, q) => p - q);
      for (let i = 0; i < us.length - 1; i++) { const p = us[i], q = us[i + 1]; if (q - p < 1e-4) continue; let y = y0;
        (holes || []).filter((h) => h[0] <= p + 1e-4 && h[1] >= q - 1e-4).sort((g, h) => g[2] - h[2]).concat([[0, 0, y1, y1]]).forEach((h) => { if (h[2] - y > 1e-4) { if (along === 'x') parts.box(hex, (p + q) / 2, (y + h[2]) / 2, at, q - p, h[2] - y, th); else parts.box(hex, at, (y + h[2]) / 2, (p + q) / 2, th, h[2] - y, q - p); } y = h[3]; }); }
    };
    const win = (c, w, h, y) => [c - w / 2, c + w / 2, (y || 1.85) - h / 2, (y || 1.85) + h / 2], DOOR = [0.92, 2.08, 0.4, 2.72];
    const outer = [['x', -W / 2, -5.1, D1, 1], ['x', -0.7, W / 2, D1, 1, [DOOR, win(4.1, 1.3, 1.3)]], ['x', -5.1, -0.7, 4.1, 1, [win(-2.9, 1.9, 1.35)]], ['z', D1, 4.1, -5.1, -1], ['z', D1, 4.1, -0.7, 1],
      ['z', D0, D1, W / 2, 1, [win(-2.7, 1.4, 1.3), win(0.6, 1.4, 1.3)]], ['z', D0, D1, -W / 2, -1, [win(-2.7, 1.4, 1.3), win(0.4, 1.4, 1.3)]], ['x', -W / 2, W / 2, D0, -1, [-3.4, 0, 3.4].map((x) => win(x, 1.3, 1.3))]];
    outer.forEach((o) => panel(wall, CREAM, o[0], o[1], o[2], 0.4, H, o[3] - o[4] * 0.1, 0.2, o[5]));
    rooms(inn, glow, panel, win, outer);
    wall.at(prism([[hd, H], [0, H + rise], [-hd, H]], W), CREAM, -W / 2, 0, zc, 1, 1, 1, 0, PI / 2, 0); wall.box(STONE, 0, 0.25, zc, W + 0.3, 0.5, hd * 2 + 0.3);
    const slab = (hex, x, y, z, w, l, ry, rx) => roof.box(hex, x, y, z, w, 0.2, l, rx, ry, 0, w / 3.2, l / 3.2);
    const pitch = Math.atan2(rise, hd), over = 0.75, sl = Math.hypot(hd, rise) + over;
    // the slopes stop at the walls; the eaves beyond them are pieces of their own, so that none hangs into the bay window
    const hyp = Math.hypot(hd, rise), run = (s, x, w, a, b) => { const k = (a + b) / 2 / hyp; slab(TILE, x, H + rise - rise * k + 0.14, zc + s * hd * k, w, b - a, s > 0 ? 0 : PI, pitch); };
    run(1, 0, W + 1.3, 0, hyp); run(-1, 0, W + 1.3, 0, sl); run(1, -5.65, 1.0, hyp, sl); run(1, 2.75, 6.8, hyp, sl);
    roof.box(0x8a3a26, 0, H + rise + 0.2, zc, W + 1.35, 0.2, 0.34);
    [-1, 1].forEach((s) => [-1, 1].forEach((e) => { const L = Math.hypot(hd, rise) + over, k = L / 2 / Math.hypot(hd, rise); wall.box(WHITE, s * (W / 2 + 0.62), H + rise - rise * k - 0.02, zc + e * hd * k, 0.08, 0.3, L, e * pitch, 0, 0); }));
    // the wing at the front with its own gable
    const wx = -2.9, ww = 4.4, wz = 4.1, wr = 2.75, wp = Math.atan2(wr, ww / 2), wl = Math.hypot(ww / 2, wr) + 0.5;
    wall.at(prism([[ww / 2, H], [0, H + wr], [-ww / 2, H]], wz + 1), CREAM, wx, 0, -1, 1, 1, 1); wall.box(STONE, wx, 0.25, 1.6, ww + 0.3, 0.5, wz * 2 - 2.9);
    [1, -1].forEach((s) => { const k = (wl / 2) / Math.hypot(ww / 2, wr); roof.at(BOX, TILE, wx + s * ww / 2 * k, H + wr - wr * k + 0.12, 3.75, wl, 0.2, 1.9, 0, 0, -s * wp, 5.6 / 3.2, 1.9 / 3.2); roof.at(BOX, TILE, wx + s * ww / 4, H + wr / 2 + 0.12, 0.95, wl - 0.5, 0.2, 3.7, 0, 0, -s * wp, 5.2 / 3.2, 3.7 / 3.2); wall.box(WHITE, wx + s * ww / 2 * k, H + wr - wr * k - 0.03, wz + 0.58, wl, 0.28, 0.08, 0, 0, -s * wp); });
    // windows: warm light behind white bars, with shutters and a box of flowers
    const window_ = (x, y, z, w, h, ry, shut, flowers) => {
      const ca = Math.cos(ry), sa = Math.sin(ry), P = (parts, hex, a, b, c, bw, bh, bd) => parts.box(hex, x + a * ca + c * sa, y + b, z - a * sa + c * ca, bw, bh, bd, 0, ry, 0);
      glow.at(PANE, 0xffd79a, x + 0.055 * sa, y, z + 0.055 * ca, w, h, 1, 0, ry, 0); /* one-sided: curtains of warm light from the garden, clear from indoors */ [-1, 1].forEach((s) => { P(wall, WHITE, s * w / 2, 0, 0.06, 0.1, h + 0.1, 0.12); P(wall, WHITE, 0, s * h / 2, 0.06, w + 0.1, 0.1, 0.12); if (shut) { P(wall, 0x4f7a6a, s * (w / 2 + 0.34), 0, 0.05, 0.52, h + 0.1, 0.07); for (let k = -3; k <= 3; k++) P(wall, 0x3f6456, s * (w / 2 + 0.34), k * h / 7.5, 0.09, 0.42, 0.05, 0.03); } });
      P(wall, WHITE, 0, 0, 0.07, 0.05, h, 0.06); P(wall, WHITE, 0, h * 0.12, 0.07, w, 0.05, 0.06);
      if (flowers) { P(wall, WOOD, 0, -h / 2 - 0.2, 0.2, w + 0.2, 0.24, 0.32); for (let k = 0; k < 11; k++) { const a = -w / 2 + k * w / 10; wall.at(DOT, [0xe23a56, 0xf7a1b4, 0xffffff][k % 3], x + a * ca + 0.24 * sa, y - h / 2 + 0.02 + (k % 2) * 0.07, z - a * sa + 0.24 * ca, 0.09, 0.08, 0.09); wall.at(DOT, 0x4a7a36, x + (a + 0.05) * ca + 0.3 * sa, y - h / 2 - 0.06, z - (a + 0.05) * sa + 0.3 * ca, 0.1, 0.09, 0.09); } }
    };
    window_(wx, 1.85, wz, 1.9, 1.35, 0, true, true); window_(4.1, 1.85, D1, 1.3, 1.3, 0, true, true);
    window_(W / 2, 1.85, -2.7, 1.4, 1.3, PI / 2, true, true); window_(W / 2, 1.85, 0.6, 1.4, 1.3, PI / 2, true, true); window_(W / 2, 4.6, zc, 1.1, 1.2, PI / 2, false, true);
    window_(-W / 2, 1.85, -2.7, 1.4, 1.3, -PI / 2, true, true); window_(-W / 2, 1.85, 0.4, 1.4, 1.3, -PI / 2, true, true); window_(-W / 2, 4.6, zc, 1.1, 1.2, -PI / 2, false, true);
    [-3.4, 0, 3.4].forEach((x) => window_(x, 1.85, D0, 1.3, 1.3, PI, true, false));
    { const hs = new T.Shape(); for (let i = 0; i <= 40; i++) { const p = heart(i / 40 * 2 * PI); if (i) hs.lineTo(p[0], p[1]); else hs.moveTo(p[0], p[1]); } const g = new T.ExtrudeGeometry(hs, { depth: 1, bevelEnabled: false }); wall.at(g, WHITE, wx, 4.25, wz - 0.02, 0.56, 0.56, 0.08); glow.at(g, 0xffd79a, wx, 4.25, wz, 0.44, 0.44, 0.09); } // a heart in the gable
    // door and porch
    const dx = 1.5; [-1, 1].forEach((s) => wall.box(WHITE, dx + s * 0.6, 1.62, D1 - 0.06, 0.1, 2.4, 0.34)); wall.box(WHITE, dx, 2.76, D1 - 0.06, 1.3, 0.1, 0.34);
    wall.box(0x8a6242, 2.5, 0.3, D1 + 1.2, 6.2, 0.26, 2.4); wall.box(0x7a5538, dx, 0.12, D1 + 2.65, 1.8, 0.22, 0.6);
    [-0.45, 2.75, 5.4].forEach((x) => { wall.box(WHITE, x, 1.62, D1 + 2.25, 0.16, 2.5, 0.16); }); wall.box(WHITE, 2.48, 2.86, D1 + 2.25, 6.1, 0.18, 0.2);
    roof.box(TILE, 2.6, 3.17, D1 + 1.32, 6.7, 0.14, 2.75, 0.235, 0, 0, 2.1, 0.86);
    for (let x = 2.95; x < 5.4; x += 0.22) wall.box(WHITE, x, 0.85, D1 + 2.25, 0.05, 0.8, 0.05); wall.box(WHITE, 4.08, 1.28, D1 + 2.25, 2.6, 0.08, 0.1);
    for (let i = 0; i <= 22; i++) { const u = i / 22, x = -0.4 + 5.75 * u; glow.at(DOT, 0xffe2a8, x, 2.72 - 0.16 * Math.abs(Math.sin(u * PI * 3)), D1 + 2.4, 0.045, 0.055, 0.045); } // string of lights
    wall.box(WOOD, 4.1, 0.75, D1 + 0.75, 1.6, 0.08, 0.5); wall.box(WOOD, 4.1, 1.08, D1 + 0.5, 1.6, 0.45, 0.06); [-1, 1].forEach((s) => wall.box(WOOD, 4.1 + s * 0.7, 0.58, D1 + 0.75, 0.08, 0.32, 0.45)); // bench
    // chimney
    wall.box(0x9a5a44, 3.3, 6.4, zc - 0.6, 1.0, 4.2, 0.9); wall.box(0x7c4636, 3.3, 8.55, zc - 0.6, 1.2, 0.2, 1.1); [-0.22, 0.22].forEach((s) => wall.at(new T.CylinderGeometry(0.13, 0.16, 0.5, 10), 0xb0603f, 3.3 + s, 8.85, zc - 0.6, 1, 1, 1));
    // the door leaf hangs on its own hinge and swings inwards
    const leaf = new Parts(), lit = new Parts(), hinge = new T.Group(); hinge.position.set(dx + 0.54, 0, D1 + 0.02);
    leaf.box(0xa32a2a, -0.54, 0.98, 0, 1.06, 0.94, 0.09); leaf.box(0xa32a2a, -0.54, 2.57, 0, 1.06, 0.26, 0.09); [-1, 1].forEach((s) => leaf.box(0xa32a2a, -0.54 + s * 0.455, 1.945, 0, 0.15, 0.99, 0.09)); leaf.box(0xa32a2a, -0.54, 1.66, 0, 0.8, 0.42, 0.09);
    [-1, 1].forEach((f) => { [-1, 1].forEach((s) => leaf.box(0x8a2020, -0.54 + s * 0.24, 1.02, f * 0.05, 0.36, 0.7, 0.03)); leaf.at(SPH, 0xd8b04a, -0.98, 1.5, f * 0.09, 0.05, 0.05, 0.05); }); leaf.box(WHITE, -0.54, 2.15, 0, 0.05, 0.58, 0.05); leaf.box(WHITE, -0.54, 2.15, 0, 0.76, 0.05, 0.05);
    leaf.add(new T.TorusGeometry(0.2, 0.06, 6, 18), new T.Matrix4().makeTranslation(-0.54, 1.62, 0.1), 0x3f7a36); lit.at(PANE, 0xffd79a, -0.54, 2.15, 0.01, 0.76, 0.58, 1);
    hinge.add(leaf.mesh(inMat), lit.mesh(glowMat, false)); hinge.userData.door = true;
    const wm = wall.mesh(G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }))), rm = roof.mesh(G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, map: tex }))), gm = glow.mesh(glowMat, false), im = inn.mesh(inMat); im.userData.indoors = true;
    [wm, rm].forEach((q) => q.layers.enable(2));
    return [wm, rm, gm, im, hinge];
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
      cottage(tileTex(r), this.glow, indoorMat()).forEach((m) => { root.add(m); if (m.userData.door) this.door = m; if (m.userData.indoors) this.inside = m; });
      { // over the fireplace
        const t = canvasTex(512, 384, (c, w, h) => { c.fillStyle = '#fbf3e2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#b8483c'; c.lineWidth = 6; c.strokeRect(20, 20, w - 40, h - 40); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#d8304a'; c.font = '110px serif'; c.fillText('\u2665', w / 2, 115); c.fillStyle = '#4a2e1a'; c.font = 'italic 46px Georgia, serif'; c.fillText('Home sweet home', w / 2, 220); c.font = 'bold 44px Georgia, serif'; c.fillText('By Haimouni', w / 2, 300); });
        const fr = new Parts(); fr.box(0x5c3a24, 3.3, 2.42, -1.115, 1.1, 0.84, 0.03); this.fineIn = [fr.mesh(this.inside.material), new T.Mesh(new T.PlaneGeometry(1, 0.75), new T.MeshStandardMaterial({ map: t, roughness: 0.9, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }))]; this.fineIn[1].position.set(3.3, 2.42, -1.095); this.fineIn.forEach((q) => fine.add(q)); }
      const car = laguna(env); car.position.set(CAR[0], 0.14, CAR[1]); car.rotation.y = CAR[2]; root.add(car);
      const pair = couple().mesh(G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide }))); pair.position.set(-0.6, 0.12, 8.4); pair.rotation.y = 0.1; fine.add(pair);
      { // name board by the gate
        const x = -gate[0] - 1.9, z = gz + 0.9, p = new Parts(); [-0.8, 0.8].forEach((s) => p.box(0x6b4429, x + s, 0.85, z, 0.12, 1.7, 0.12)); p.box(0x7a5030, x, 1.35, z, 1.9, 0.72, 0.08); fine.add(p.mesh(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
        const t = canvasTex(512, 192, (c, w, h) => { c.fillStyle = '#7a5030'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f6ead0'; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#fff4dc'; c.font = 'bold 84px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('devhouse', w / 2, h / 2 - 8); c.fillStyle = '#ff5a72'; c.font = '34px serif'; c.fillText('\u2665', w / 2, h - 34); });
        const b = new T.Mesh(new T.PlaneGeometry(1.84, 0.68), new T.MeshStandardMaterial({ map: t, roughness: 0.9 })); b.position.set(x, 1.35, z + 0.045); fine.add(b); }

      root.updateMatrixWorld(true); root.traverse((o) => { o.matrixAutoUpdate = false; }); this.door.matrixAutoUpdate = true; world.scene.add(root); this.doorA = 0; this.y0 = y0; this.inv = root.matrixWorld.clone().invert();
      this.round = [[-0.95, 8.4, 0.35], [-0.27, 8.4, 0.35]].concat([-1.45, 0, 1.45].map((k) => [CAR[0] + Math.sin(CAR[2]) * k, CAR[1] + Math.cos(CAR[2]) * k, 0.95]), spots.map((q) => [q[0], q[1], 0.45 * q[3]])); this.hedge = []; for (let t = 0; t <= T_GATE; t += 0.02) { const p = garden(t); this.hedge.push(p, [-p[0], p[1]]); }
      this.chimney = new V3(3.3, 9.2, -1.8).applyMatrix4(root.matrixWorld);
      // what bombs and aircraft run into: the house, then the car and the couple
      const solid = (x0, x1, z0, z1, h) => { const a = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map((q) => new V3(q[0], 0, q[1]).applyMatrix4(root.matrixWorld)), xs = a.map((q) => q.x), zz = a.map((q) => q.z), X0 = Math.min(...xs), X1 = Math.max(...xs), Z0 = Math.min(...zz), Z1 = Math.max(...zz); world.addShielded({ x: (X0 + X1) / 2, z: (Z0 + Z1) / 2, hw: (X1 - X0) / 2, hd: (Z1 - Z0) / 2, h: y0 + h, name: DH.name }); };
      solid(-5, 5, -5, 4.6, 7.2); solid(3.8, 7.4, 8.6, 12.2, 1.45); solid(-1.1, -0.1, 7.9, 8.9, 1.8);
    }
    // ---------- for someone on foot. Points are in the house's own coordinates (see local)
    local(p, out) { return out.copy(p).applyMatrix4(this.inv); }
    within(l) { return l.y < 3.1 && ((l.x > -5.4 && l.x < 5.4 && l.z > -5.1 && l.z < 2.75) || (l.x > -5 && l.x < -0.8 && l.z > 2.7 && l.z < 4)); }
    floor(l) { return this.within(l) || (l.x > 0.92 && l.x < 2.08 && l.z > 2 && l.z < 2.85) ? FL : l.x > -0.6 && l.x < 5.6 && l.z > 2.7 && l.z < 5.2 ? 0.43 : l.x > 0.6 && l.x < 2.4 && l.z >= 5.2 && l.z < 5.75 ? 0.23 : l.x * l.x + l.z * l.z < 700 ? 0.12 : 0; }
    // push a person of radius r out of walls, furniture and plants
    push(l, r) {
      for (let n = 0; n < 2; n++) for (let i = 0; i < SOLID.length; i++) { const b = SOLID[i]; if (l.y > b[4] - 0.05) continue; const cx = clamp(l.x, b[0], b[1]), cz = clamp(l.z, b[2], b[3]), dx = l.x - cx, dz = l.z - cz, d = Math.hypot(dx, dz); if (d >= r) continue;
        if (d > 1e-5) { l.x = cx + dx / d * r; l.z = cz + dz / d * r; } else { const e = [l.x - b[0], b[1] - l.x, l.z - b[2], b[3] - l.z], k = e.indexOf(Math.min(...e)); if (k === 0) l.x = b[0] - r; else if (k === 1) l.x = b[1] + r; else if (k === 2) l.z = b[2] - r; else l.z = b[3] + r; } }
      const out = (x, z, R) => { const dx = l.x - x, dz = l.z - z, d = Math.hypot(dx, dz); if (d < R && d > 1e-5) { l.x = x + dx / d * R; l.z = z + dz / d * R; } };
      if (l.y < 1.6) this.round.forEach((c) => out(c[0], c[1], c[2] + r)); if (l.y < 0.95) this.hedge.forEach((h) => out(h[0], h[1], 0.5 + r));
    }
    // is this point inside the building, walls and roof included? (for the camera)
    blocks(l) { return l.x > -5.8 && l.x < 5.8 && l.z > -5.6 && l.y < 7.2 && (l.z < 3.1 || (l.x < -0.5 && l.z < 4.4 && l.y < 5.8)) && (l.y < 3.3 || Math.abs(l.z + 1.2) < (7.6 - l.y) * 1.1); }
    // the front door opens for whoever comes near
    swing(dt, l) { const to = l && Math.hypot(l.x - 1.5, l.z - 2.8) < 2.6 && l.y < 3 ? 1 : 0, a = this.doorA + (to - this.doorA) * (1 - Math.exp(-6 * dt)); this.doorA = a < 1e-4 ? 0 : a; this.door.rotation.y = -this.doorA * 1.75; return to; }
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
