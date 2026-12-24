// World: sky, terrain, sea, airport, building registry, damage / collapse.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smoothstep = G.smoothstep;

  // ---------- noise
  const SEED = 1337;
  function hash2(ix, iz) {
    let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263)) ^ SEED;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, z, o) {
    let s = 0, a = 0.5, f = 1, n = 0;
    for (let i = 0; i < o; i++) { s += a * vnoise(x * f, z * f); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  }
  G.fbm = fbm;

  const AIRPORTS = G.AIRPORTS = [
    { name: 'Capital Intl', x: 0, z: 0 },
    { name: 'Dunmarrow AB', x: -27000, z: 5000, city: 'Dunmarrow' },
    { name: 'Northpoint', x: -7000, z: -36000, city: 'Northpoint' },
    { name: 'Brackhollow Intl', x: -41500, z: -30000, city: 'Brackhollow' },
    { name: 'Zahrium Intl', x: -5600, z: 50000, city: 'Zahrium' },
    { name: 'Qasmira Intl', x: -27800, z: 41500, city: 'Qasmira' },
    { name: 'Rashadun Intl', x: -42500, z: 41800, city: 'Rashadun', noLink: true }
  ];
  // City names are invented; comments elsewhere name the real place each one is modelled on: Corvessa is New York,
  // Dunmarrow is Westfield, Brackhollow is London, Velmaris is Paris, Zahrium is Dubai, Qasmira is Cairo, Rashadun is Amman,
  // Zerindal is Zarqa, Orbesh is Irbid, Taromere is Jerash, Halvane is Madaba and Sandrith is Petra. Saves store a city or
  // airport by its position in these lists, so names can change but the order must not.
  // the first entry is the original metropolis (elliptical); the rest are circular
  const CITIES = G.CITIES = [
    { name: 'Corvessa', x: 0, z: -9500, rx: 6000, rz: 5200, r: 6000, seed: 5, main: true },
    { name: 'Dunmarrow', x: -23400, z: 4600, r: 2100, seed: 31, style: 'temperate', town: true, core: 0.22, mid: 0.52, hmax: 150, hmid: 60, tallP: 0.3 },
    { name: 'Northpoint', x: -9900, z: -36200, r: 2100, seed: 47, style: 'temperate', town: true, core: 0.22, mid: 0.52, hmax: 150, hmid: 60, tallP: 0.3 },
    { name: 'Brackhollow', x: -34500, z: -30000, r: 3600, seed: 11, style: 'london', core: 0.2, mid: 0.6, hmax: 230, hmid: 60, tallP: 0.18 },
    { name: 'Velmaris', x: -56000, z: -8000, r: 3400, seed: 12, style: 'paris', core: 0.1, mid: 0.8, hmax: 170, hmid: 26, tallP: 0.02 },
    { name: 'Zahrium', x: 600, z: 50000, r: 3800, seed: 13, style: 'gulf', core: 0.42, mid: 0.72, hmax: 400, hmid: 75, tallP: 0.45 },
    { name: 'Qasmira', x: -21000, z: 42000, r: 3500, seed: 14, style: 'cairo', core: 0.1, mid: 0.72, hmax: 140, hmid: 34, tallP: 0.07 },
    // Jordan: the capital, the northern governorates of Zarqa and Irbid, Jerash and Madaba, and Petra in the south
    { name: 'Rashadun', x: -48000, z: 34000, r: 3600, seed: 15, style: 'levant', core: 0, mid: 0.52, hmax: 120, hmid: 22, tallP: 0.012 },
    { name: 'Zerindal', x: -40500, z: 28200, r: 1900, seed: 21, style: 'levant', green: 0.6, core: 0, mid: 0.4, hmax: 60, hmid: 18, tallP: 0, ind: 0.2 },
    { name: 'Orbesh', x: -50500, z: 22000, r: 2200, seed: 22, style: 'levant', core: 0, mid: 0.45, hmax: 70, hmid: 20, tallP: 0.006 },
    { name: 'Taromere', x: -52500, z: 28000, r: 800, seed: 24, style: 'levant', town: true, core: 0, mid: 0.2, hmax: 30, hmid: 14, tallP: 0, ind: 0 },
    { name: 'Halvane', x: -51500, z: 41500, r: 850, seed: 25, style: 'levant', town: true, core: 0, mid: 0.2, hmax: 30, hmid: 14, tallP: 0, ind: 0 },
    { name: 'Sandrith', x: -56000, z: 50500, r: 950, seed: 23, style: 'levant', town: true, green: 0.22, core: 0, mid: 0.25, hmax: 30, hmid: 14, tallP: 0, ind: 0 }
  ];
  function cityS(c, a) {
    const sd = c.seed || 5, n = fbm(Math.cos(a) * 1.5 + sd * 1.37 + 20, Math.sin(a) * 1.5 + sd * 0.71 + 20, 3);
    return clamp(0.52 + (n - 0.28) * 1.25, 0.48, 1);
  }
  // normalised distance from a city's centre: below 1 is inside its outline
  G.cityDn = function (c, x, z) {
    const rx = c.rx || c.r, rz = c.rz || c.r, dx = (x - c.x) / rx, dz = (z - c.z) / rz, d = Math.hypot(dx, dz);
    if (d > 1.15) return d;
    return d / (cityS(c, Math.atan2(dz, dx)) * (0.93 + 0.14 * fbm(x / 520 + (c.seed || 5), z / 520, 2)));
  };
  // point on the outline in direction a, pushed out by `out` metres
  G.cityEdge = function (c, a, out) {
    const s = cityS(c, a), rx = (c.rx || c.r) * s + (out || 0), rz = (c.rz || c.r) * s + (out || 0);
    return [c.x + Math.cos(a) * rx, c.z + Math.sin(a) * rz];
  };
  const ISLANDS = G.ISLANDS = [
    { x: 22000, z: -20000, r: 4800, h: 520 }, { x: 31000, z: 4000, r: 3200, h: 300 }, { x: 18500, z: 21000, r: 2600, h: 170 },
    { x: 40000, z: -40000, r: 6500, h: 850 }, { x: 27000, z: 38000, r: 3800, h: 320 }, { x: 47000, z: 19000, r: 5200, h: 600 },
    { x: 16000, z: -42000, r: 2400, h: 140 }, { x: 36000, z: 58000, r: 4200, h: 260 }, { x: 58000, z: -8000, r: 3600, h: 380 }
  ];
  const LAKES = G.LAKES = [
    { x: -14000, z: -22000, r: 2300 }, { x: -22000, z: -12000, r: 1900 }, { x: -44500, z: -17000, r: 2700 }, { x: -52000, z: -36000, r: 2100 },
    { x: -20000, z: -47000, r: 2500 }, { x: -65000, z: -22000, r: 2000 }, { x: -39000, z: -3000, r: 1800 }, { x: -59000, z: 7000, r: 2200 },
    { x: -12500, z: 19500, r: 1500 }, { x: -36000, z: 49000, r: 1600 }, { x: -70000, z: -46000, r: 2400 }, { x: -30000, z: -58000, r: 2000 },
    { x: -58300, z: 37500, r: 2000 }, { x: -58600, z: 41000, r: 2000 } // the Dead Sea
  ];
  // land cover: where forests and farmland sit (shared by the ground shader and tree placement)
  function forestF(x, z) {
    const f = fbm(x / 2300 + 9, z / 2300 + 3, 3) * 0.75 + fbm(x / 700, z / 700 + 5, 2) * 0.25;
    return smoothstep(0.5, 0.62, f) * (1 - desertF(x, z));
  }
  function farmF(x, z, fo) {
    return (1 - smoothstep(0.02, 0.3, flatMask(x, z))) * (1 - desertF(x, z)) * (1 - fo) * smoothstep(0.3, 0.45, fbm(x / 5200 + 31, z / 5200 + 7, 2));
  }
  const DRY = [[-96, 30], [-84, 25], [-66, 9], [-52, 12], [-40, 14], [-30, 22], [-20, 32], [-10, 30], [2, 25], [12, 33], [30, 14], [50, 34], [96, 28]]; // where green country turns to desert, from west to east (km)
  function desertF(x, z) {
    const X = x / 1000; let i = 0; while (i < DRY.length - 2 && X > DRY[i + 1][0]) i++; const a = DRY[i], b = DRY[i + 1], mid = (a[1] + (b[1] - a[1]) * smoothstep(a[0], b[0], X)) * 1000;
    return smoothstep(mid - 6000, mid + 6000, z + (fbm(x / 7000, z / 7000 + 4, 3) - 0.5) * 11000);
  }
  G.desertF = desertF;
  function flatMask(x, z) {
    const zc = clamp(z, -12500, 3000);
    let m = smoothstep(8200, 17500, Math.hypot(x, z - zc));
    for (let i = 1; i < AIRPORTS.length; i++) {
      const a = AIRPORTS[i], zz = clamp(z, a.z - 3500, a.z + 3500);
      m = Math.min(m, smoothstep(5800, 12500, Math.hypot(x - a.x, z - zz)));
    }
    for (let i = 1; i < CITIES.length; i++) { const c = CITIES[i]; m = Math.min(m, smoothstep(c.r + 3200, c.r + 11000, Math.hypot(x - c.x, z - c.z))); }
    return m;
  }
  function rawH(x, z) {
    const m = flatMask(x, z), des = desertF(x, z);
    const ridge = 1 - Math.abs(fbm(x / 9000 + 5, z / 9000 + 9, 4) * 2 - 1);
    let h = m * m * (ridge * ridge * 3100 + fbm(x / 2500, z / 2500, 3) * 500) * (1 - 0.5 * des) + Math.min(1, m * 5) * fbm(x / 1800 + 3, z / 1800, 2) * 60;
    h += Math.min(1, m * 4) * des * Math.abs(Math.sin(x / 520 + fbm(x / 3000, z / 3000, 2) * 9)) * 45; // dunes
    const inl = G.Lands.home(x, z), s = 1 - smoothstep(-1300, 1300, inl); // the coast; ranges begin some way behind it
    h *= 1 - (1 - smoothstep(0, 9000, inl)) * smoothstep(20, 400, h) * 0.8; h = h * (1 - s) - s * 80;
    for (let i = 0; i < LAKES.length; i++) {
      const lk = LAKES[i], d = Math.hypot(x - lk.x, z - lk.z) * (0.8 + 0.4 * vnoise(x / 1900 + i * 3, z / 1900));
      if (d < lk.r * 2) { const k = smoothstep(lk.r * 2, lk.r * 0.85, d); h = h * (1 - k) + (-15) * k; }
    }
    for (let i = 0; i < ISLANDS.length; i++) {
      const il = ISLANDS[i], d = Math.hypot(x - il.x, z - il.z) * (0.36 + 1.25 * fbm(x / (il.r * 0.85) + i * 7, z / (il.r * 0.85) + 3, 4));
      if (d < il.r) { const t = 1 - d / il.r, hi = -80 + smoothstep(0, 0.28, t) * 84 + smoothstep(0.28, 1, t) * il.h * (0.35 + 0.65 * fbm(x / 1500, z / 1500 + i, 3)); if (hi > h) h = hi; }
    }
    return h;
  }

  // ---------- geometry builder with facade attributes
  const colCache = {};
  const C = (hex) => colCache[hex] || (colCache[hex] = new T.Color(hex));
  G.C = C;
  const F0 = [1, 1, 0, 0];
  class GB {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.f = []; this.F = { p: [], n: [], c: [], u: [], f: [] }; this.M = { p: [], n: [], c: [], u: [], f: [] }; this._t = this; this.fine = 0; this.minx = 1e9; this.maxx = -1e9; this.minz = 1e9; this.maxz = -1e9; this.maxy = 0; this.ox = 0; this.oz = 0; } // F: small parts, drawn only up close; M: medium parts, dropped at long range
    _v(v, nx, ny, nz, col, uu, vv, fac) {
      const px = v[0] + this.ox, pz = v[2] + this.oz;
      const t = this._t; t.p.push(px, v[1], pz); t.n.push(nx, ny, nz); t.c.push(col.r, col.g, col.b); t.u.push(uu, vv);
      t.f.push(fac[0], fac[1], fac[2], fac[3]);
      if (px < this.minx) this.minx = px; if (px > this.maxx) this.maxx = px;
      if (pz < this.minz) this.minz = pz; if (pz > this.maxz) this.maxz = pz;
      if (v[1] > this.maxy) this.maxy = v[1];
    }
    tri(a, b, c, col, up) {
      let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (up && ny < 0) { const t = b; b = c; c = t; nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      this._v(a, nx, ny, nz, col, 0, 0, F0); this._v(b, nx, ny, nz, col, 0, 0, F0); this._v(c, nx, ny, nz, col, 0, 0, F0);
    }
    quad(a, b, c, d, col, fac, u0, u1, v0, v1) {
      fac = fac || F0;
      const e = d[0] === a[0] && d[1] === a[1] && d[2] === a[2] ? c : d; // a wall that starts at nothing is a triangle: without this it has no direction and shines white
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      u0 = u0 || 0; u1 = u1 || 0; v0 = v0 || 0; v1 = v1 || 0;
      this._v(a, nx, ny, nz, col, u0, v0, fac); this._v(b, nx, ny, nz, col, u1, v0, fac); this._v(c, nx, ny, nz, col, u1, v1, fac);
      this._v(a, nx, ny, nz, col, u0, v0, fac); this._v(c, nx, ny, nz, col, u1, v1, fac); this._v(d, nx, ny, nz, col, u0, v1, fac);
    }
    // extrude polygon [[x,z],...] between y0..y1; o: top (scale), twist (rad), segs, cx, cz, cap, capCol
    prism(poly, y0, y1, col, fac, o) {
      o = o || {};
      let P = poly;
      let A = 0;
      for (let i = 0; i < P.length; i++) { const j = (i + 1) % P.length; A += P[i][0] * P[j][1] - P[j][0] * P[i][1]; }
      if (A > 0) P = P.slice().reverse();
      const n = P.length, top = o.top === undefined ? 1 : o.top, tw = o.twist || 0, segs = o.segs || (tw ? 20 : 1);
      let bx0 = 1e9, bx1 = -1e9, bz0 = 1e9, bz1 = -1e9; for (let i = 0; i < n; i++) { const q = P[i]; if (q[0] < bx0) bx0 = q[0]; if (q[0] > bx1) bx1 = q[0]; if (q[1] < bz0) bz0 = q[1]; if (q[1] > bz1) bz1 = q[1]; }
      const keep = this._t, tier = this._tier(bx1 - bx0, Math.abs(y1 - y0), bz1 - bz0); if (tier && keep === this) this._t = tier === 1 ? this.F : this.M;
      let cx = o.cx, cz = o.cz;
      if (cx === undefined) { cx = 0; cz = 0; P.forEach((p) => { cx += p[0] / n; cz += p[1] / n; }); }
      const lv = [];
      for (let s = 0; s <= segs; s++) {
        const t = s / segs, sc = 1 + (top - 1) * t, a = tw * t, ca = Math.cos(a), sa = Math.sin(a), y = y0 + (y1 - y0) * t;
        lv.push(P.map((p) => { const dx = (p[0] - cx) * sc, dz = (p[1] - cz) * sc; return [cx + dx * ca - dz * sa, y, cz + dx * sa + dz * ca]; }));
      }
      let per = 0;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n, len = Math.hypot(P[j][0] - P[i][0], P[j][1] - P[i][1]);
        for (let s = 0; s < segs; s++) {
          this.quad(lv[s][i], lv[s][j], lv[s + 1][j], lv[s + 1][i], col, fac, per, per + len, lv[s][0][1], lv[s + 1][0][1]);
        }
        per += len;
      }
      if (o.cap !== false && top > 0.03) {
        const tp = lv[segs], cc = o.capCol || col;
        const tris = T.ShapeUtils.triangulateShape(tp.map((p) => new T.Vector2(p[0], p[2])), []);
        tris.forEach((f) => this.tri(tp[f[0]], tp[f[1]], tp[f[2]], cc, true));
      }
      this._t = keep;
      return this;
    }
    // Sort a part by size: 1 = small (could not cover a pixel from a few kilometres away), 2 = medium (the same from
    // ten), 0 = the bulk. Each tier is drawn only out to the range where it still shows (see World.update).
    _tier(a, b, c) { if (this.fine) return 1; const mx = Math.max(a, b, c), mid = a + b + c - mx - Math.min(a, b, c); return mid < 2.3 && mid * mx < 13 ? 1 : mid < 6.5 && mx < 14 ? 2 : 0; }
    box(x, y, z, w, h, d, col, fac, capCol, rot) {
      let P = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
      const ca = Math.cos(rot || 0), sa = Math.sin(rot || 0);
      P = P.map((p) => [x + p[0] * ca - p[1] * sa, z + p[0] * sa + p[1] * ca]);
      return this.prism(P, y, y + h, col, fac, { capCol });
    }
    cyl(x, y, z, r, h, n, col, fac, o) { if (r < 1.1 && n > 6) n = 6; return this.prism(GB.ngon(x, z, r, r, n), y, y + h, col, fac, o); }
    static ngon(x, z, rx, rz, n, rot) {
      const P = []; rot = rot || 0;
      for (let i = 0; i < n; i++) { const a = rot + i / n * Math.PI * 2; P.push([x + Math.cos(a) * rx, z + Math.sin(a) * rz]); }
      return P;
    }
    static rect(x, z, w, d) { return [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]]; }
    // gable roof over rectangle; ridge along X if alongX
    gable(x, y, z, w, d, h, col, alongX, wallCol) {
      const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, wc = wallCol || col;
      if (alongX) {
        this.quad([x0, y, z1], [x1, y, z1], [x1, y + h, z], [x0, y + h, z], col);
        this.quad([x1, y, z0], [x0, y, z0], [x0, y + h, z], [x1, y + h, z], col);
        this.tri([x0, y, z0], [x0, y, z1], [x0, y + h, z], wc); this.tri([x1, y, z1], [x1, y, z0], [x1, y + h, z], wc);
      } else {
        this.quad([x1, y, z1], [x1, y, z0], [x, y + h, z0], [x, y + h, z1], col);
        this.quad([x0, y, z0], [x0, y, z1], [x, y + h, z1], [x, y + h, z0], col);
        this.tri([x0, y, z1], [x1, y, z1], [x, y + h, z1], wc); this.tri([x1, y, z0], [x0, y, z0], [x, y + h, z0], wc);
      }
      return this;
    }
    // roof slanting along x from yA (x0) to yB (x1), closed sides
    wedge(x0, x1, z0, z1, y0, yA, yB, col, fac, roofCol) {
      this.quad([x0, yA, z1], [x1, yB, z1], [x1, yB, z0], [x0, yA, z0], roofCol || col);
      this.quad([x0, y0, z1], [x1, y0, z1], [x1, yB, z1], [x0, yA, z1], col, fac, 0, x1 - x0, y0, yB);
      this.quad([x1, y0, z0], [x0, y0, z0], [x0, yA, z0], [x1, yB, z0], col, fac, 0, x1 - x0, y0, yA);
      this.quad([x1, y0, z1], [x1, y0, z0], [x1, yB, z0], [x1, yB, z1], col, fac, 0, z1 - z0, y0, yB);
      this.quad([x0, y0, z0], [x0, y0, z1], [x0, yA, z1], [x0, yA, z0], col, fac, 0, z1 - z0, y0, yA);
      return this;
    }
    add(geom, x, y, z, sx, sy, sz, col, rx, ry, rz) {
      const big = Math.max(Math.abs(sx), Math.abs(sy), Math.abs(sz)); // small copies of round shapes use a lighter mesh
      if (geom.userData.lo && big < 4.2) geom = geom.userData.lo; else if (geom.userData.mid && big < 13) geom = geom.userData.mid;
      const g = geom.index ? (geom.userData.flat || (geom.userData.flat = geom.toNonIndexed())) : geom;
      if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, keep = this._t;
      const tier = this._tier((bb.max.x - bb.min.x) * Math.abs(sx), (bb.max.y - bb.min.y) * Math.abs(sy), (bb.max.z - bb.min.z) * Math.abs(sz)); if (tier && keep === this) this._t = tier === 1 ? this.F : this.M;
      const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx, sy, sz));
      const nm = new T.Matrix3().getNormalMatrix(m);
      const pos = g.attributes.position, nor = g.attributes.normal, v = new T.Vector3(), nn = new T.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m); nn.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
        this._v([v.x, v.y, v.z], nn.x, nn.y, nn.z, col, 0, 0, F0);
      }
      this._t = keep;
      return this;
    }
    build() {
      const g = new T.BufferGeometry(), all = (a, k) => a.concat(this.F[k], this.M[k]);
      g.setAttribute('position', new T.Float32BufferAttribute(all(this.p, 'p'), 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(all(this.n, 'n'), 3));
      g.setAttribute('color', new T.Float32BufferAttribute(all(this.c, 'c'), 3));
      g.setAttribute('fuv', new T.Float32BufferAttribute(all(this.u, 'u'), 2));
      g.setAttribute('facade', new T.Float32BufferAttribute(all(this.f, 'f'), 4));
      g.computeBoundingSphere(); g.computeBoundingBox();
      return g;
    }
  }
  G.GB = GB;

  // Facades. Glass is drawn as glass: each pane reflects the sky and the skyline at its own slight angle, with rooms behind
  // it. Damage is a list of recent hits (uHit: centre and radius); round each one panes are blown out, cracked or stained by
  // smoke, and the wall itself is torn open in the middle. A building that is coming down has a material of its own (uMv = 1)
  // so that its wounds travel with it and its remaining windows give way (uLv).
  const HITS = 16, HU = { uHit: { value: Array.from({ length: HITS }, () => new T.Vector4()) }, uHitT: { value: Array.from({ length: HITS }, () => new T.Vector4()) }, uHitN: { value: 0 }, uNow: { value: 0 } };
  const cityPatch = function (sh) {
    Object.assign(sh.uniforms, HU, this.userData.own || (this.userData.own = { uOrg: { value: new T.Vector3() }, uMv: { value: 0 }, uLv: { value: 0 }, uCr: { value: 0 } }));
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 fuv;\nattribute vec4 facade;\nuniform vec3 uOrg; uniform float uMv;\nvarying vec2 vFuv;\nvarying vec4 vFacade; varying vec3 vWp; varying vec3 vWo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFuv = fuv; vFacade = facade; vWp = (modelMatrix * vec4(position, 1.0)).xyz; vWo = uMv > 0.5 ? position + uOrg : vWp;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vFuv; varying vec4 vFacade; varying vec3 vWp; varying vec3 vWo;
        uniform vec4 uHit[${HITS}]; uniform vec4 uHitT[${HITS}]; uniform int uHitN; uniform float uNow; uniform float uLv; uniform float uCr;
        float fhash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }
        float aab(float x, float a, float b, float w){ w = max(w, 1e-4); return clamp((x - a) / w + 0.5, 0.0, 1.0) * clamp((b - x) / w + 0.5, 0.0, 1.0); }
        // look through the window into a box-shaped room: p = place on the pane, d = view ray in room units
        ${G.Sky.POOL} vec3 gWin = vec3(0.0);
        vec3 room(vec2 p, vec3 d, float h, float far){
          vec3 base = mix(vec3(0.16,0.155,0.15), vec3(0.3,0.28,0.25), h); if (far > 0.99) return base * 0.42;
          vec3 inv = 1.0 / (abs(d) + 1e-4); vec2 lim = vec2(d.x > 0.0 ? 1.0 - p.x : p.x, d.y > 0.0 ? 1.0 - p.y : p.y) * inv.xy; float tz = 1.4 * inv.z, t = min(tz, min(lim.x, lim.y));
          vec2 q = p + d.xy * t; float z = d.z * t / 1.4; vec3 c;
          if (t == tz) c = base * (0.55 + 0.3 * step(0.45, fract(q.x * 3.0 + h * 5.0)) * step(q.y, 0.45 + 0.3 * h));
          else if (t == lim.y) c = d.y > 0.0 ? base * 1.15 + vec3(1.0,0.95,0.82) * step(0.62, h) * step(0.32, abs(fract(q.x * 2.0) - 0.5)) * step(0.3, abs(fract(z * 2.0) - 0.5)) * 1.6 : base * vec3(0.5,0.46,0.42);
          else c = base * 0.8;
          c *= mix(1.0, 0.35, z); return mix(c, base * 0.42, far); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float gGlass = 0.0, gRough = -1.0, gLod = 0.0, gHot = 0.0; vec3 gSpec = vec3(0.04); vec2 gTilt = vec2(0.0);
        {
          float st = vFacade.z, dmg = 0.0, hole = 0.0, soot = 0.0, hot = 0.0, dist = length(vWp - cameraPosition);
          vec2 tp = st > 0.5 ? vFuv : vWo.xz; float tex = fnoise(tp * 0.4), big = fnoise(vWo.xz * 0.05 + vWo.y * 0.09);
          for (int i = 0; i < ${HITS}; i++) { if (i >= uHitN) break;
            vec3 dv = vWo - uHit[i].xyz; float d = length(dv), R = uHit[i].w, age = uNow - uHitT[i].x, hr = uHitT[i].z; if (d > R * 1.25 || d > age * 340.0) continue;
            dmg = max(dmg, 1.0 - d / R * 0.9); float rag = 0.7 + 0.55 * tex + 0.25 * fnoise(tp * 1.5); hole = max(hole, 1.0 - d / (hr * rag));
            vec3 sd = dv; sd.y *= sd.y > 0.0 ? 0.38 : 1.5; soot = max(soot, 1.0 - length(sd) / (hr * 2.7 + 1.0)); hot = max(hot, uHitT[i].y * exp(-age * 0.025) * (1.35 - d / (hr * 1.25))); }
          if (uCr > 0.0) { float cr = fnoise(floor(vFuv / vec2(5.0, 3.7) + vFacade.w) * 0.63 + 3.0) * 0.7 + 0.3 * tex; if (cr < uCr) discard; }
          if (st > 0.5) {
            vec2 cw = vFacade.xy, cell = vFuv / cw, id = floor(cell), f = fract(cell), wf = f, fw = fwidth(cell); float wm, avg; bool curtain = (st > 1.5 && st < 2.5);
            if (st < 1.5) { wm = aab(f.x,0.22,0.78,fw.x)*aab(f.y,0.22,0.78,fw.y); avg = 0.31; wf = (f - 0.22) / 0.56; }
            else if (curtain) { wm = aab(f.x,0.025,0.975,fw.x)*aab(f.y,0.025,0.98,fw.y); avg = 0.9; }
            else if (st < 3.5) { wm = aab(f.y,0.3,0.82,fw.y)*aab(f.x,0.02,0.98,fw.x); avg = 0.5; wf.y = (f.y - 0.3) / 0.52; }
            else { wm = aab(f.x,0.28,0.72,fw.x)*smoothstep(0.0,0.05,f.y); avg = 0.42; wf = vec2((f.x - 0.28) / 0.44, f.y); }
            float hsh = fhash(id + vFacade.w), h2 = fhash(id.yx + vFacade.w * 1.7), h3 = fhash(floor(vec2(id.x * 0.5, id.y)) + vFacade.w);
            float lod = 1.0 - smoothstep(0.35, 1.0, max(fw.x, fw.y)); gLod = lod;
            float wmA = mix(avg, wm, lod);
            vec3 tint = diffuseColor.rgb, wall = curtain ? mix(vec3(0.2), tint, 0.3) * 0.5 : tint * (0.84 + 0.2 * big + 0.14 * (tex - 0.5));
            wall *= mix(0.62, 1.0, smoothstep(0.0, 9.0, vWo.y));                                   // ground-level grime and shade
            float span = curtain ? 1.0 - smoothstep(0.2 - fw.y * 0.5, 0.2 + fw.y * 0.5, f.y) : 0.0; span = mix(0.2, span, lod);            // the opaque band that hides each floor slab
            // which panes have gone, and which are only cracked
            float pr = fhash(id * 1.31 + vFacade.w + 3.7), br = max(dmg * 1.5 - pr * 0.75 - 0.12, uLv > pr * 0.98 ? 1.0 : 0.0), gone = step(0.22, br), crack = step(0.02, br) * (1.0 - gone), rem = 0.0, lines = 0.0;
            if (br > 0.0 && lod > 0.02) {
              vec2 c = wf - 0.5 - (vec2(hsh, h2) - 0.5) * 0.35; float an = atan(c.y, c.x), r = max(abs(wf.x - 0.5), abs(wf.y - 0.5)) * 2.0;
              float saw = abs(fract(an * 1.75 + hsh * 7.0) - 0.5) * 2.0, saw2 = abs(fract(an * 4.1 + h2 * 9.0) - 0.5) * 2.0;
              rem = step(0.62 + 0.3 * saw + 0.12 * saw2 - 0.18 * step(0.75, h2), r) * gone;                // teeth of glass left in the frame
              float ra = length(c); lines = (smoothstep(0.09, 0.0, abs(fract(an * 2.2 + hsh * 5.0 + ra) - 0.5) * ra * 1.5) + smoothstep(0.05, 0.0, abs(fract(ra * 3.1 + 0.12 * sin(an * 9.0)) - 0.5) * 0.35)) * crack * lod; }
            float open = gone * (1.0 - rem * lod);
            vec3 inside = vec3(0.05);
            vec3 V = (vWp - cameraPosition) / max(dist, 0.01), N = normalize(cross(dFdx(vWp), dFdy(vWp))); if (dot(N, V) > 0.0) N = -N;
            float near = clamp(dist / 420.0 - 0.35, 0.0, 1.0);
            vec3 Tn = cross(vec3(0.0,1.0,0.0), N); float tl = length(Tn);
            if (tl > 0.3) { Tn /= tl; vec2 rs = vec2(cw.x * 2.0, cw.y); inside = room(fract(vFuv / rs), vec3(dot(V, Tn) / rs.x * 5.0, V.y / rs.y * 5.0, max(-dot(V, N), 0.02)), h3, near); }
            float glassA = wmA * (1.0 - open);
            // intact glass: a tinted, partly mirrored coating over the room behind
            vec3 g = mix(inside * mix(vec3(0.75), tint * 2.2, 0.7), tint * 0.3 + 0.01, span);
            vec3 refl = curtain ? mix(vec3(0.42), tint * 1.5, 0.6) * 0.95 + 0.06 : vec3(0.16, 0.18, 0.2);
            vec3 voidC = inside * 0.42 * (1.0 - 0.6 * soot); voidC = mix(voidC, vec3(0.2,0.195,0.185) * (0.7 + 0.5 * tex), step(f.y, 0.09) * lod * step(st, 3.5)); // floor slab showing in an empty frame
            vec3 c = mix(wall, g, wmA); c = mix(c, voidC, wmA * open); c += vec3(0.55,0.62,0.64) * lines * wm;
            diffuseColor.rgb = c; gGlass = glassA;
            { // rooms with the lights on after dark: single windows in houses, whole stretches of floor in offices
              vec4 sk = uWx[${G.WX.S0}]; if (sk.z > 0.0) { float who = curtain || st > 2.5 ? fhash(floor(vec2(id.x / 5.0 + h3 * 0.7, id.y)) + vFacade.w * 2.3) * 0.75 + hsh * 0.25 : hsh; float grp = fhash(floor(id / vec2(7.0, 3.0)) + vFacade.w * 3.1), far2 = 1.0 - smoothstep(0.12, 0.3, max(fw.x / 7.0, fw.y / 3.0)); float lit = mix(sk.z * mix(0.45, 0.25 + 1.1 * grp * grp, far2), step(who, sk.z), lod); vec3 lamp = mix(vec3(1.0, 0.62, 0.30), curtain ? vec3(0.86, 0.94, 1.0) : vec3(1.0, 0.80, 0.55), curtain ? step(0.35, h2) : h2);
                gWin = lamp * lit * glassA * (1.0 - span) * (1.0 - min(1.0, dmg * 1.6)) * step(uLv, 0.01) * mix(0.34 + inside * 2.6, vec3(0.62), near) * (curtain ? 0.5 : 0.95) * (0.65 + 0.7 * fhash(id.yx + 5.5)); } } gSpec = refl * (1.0 - 0.35 * span) ; gRough = mix(0.17, 0.07, lod) + crack * 0.2;
            gTilt = ((vec2(hsh, h2) - 0.5) * 0.011 + (wf - 0.5) * vec2(0.004, 0.006) + crack * (vec2(fhash(id + floor(wf * 3.0)), pr) - 0.5) * 0.16) * lod;
          } else { diffuseColor.rgb *= 0.86 + 0.16 * big + 0.16 * (tex - 0.5) * clamp(1.0 - dist / 900.0, 0.0, 1.0); }
          soot = clamp(soot, 0.0, 1.0); float sk = smoothstep(0.0, 0.75, soot * (0.75 + 0.6 * tex)); diffuseColor.rgb *= mix(1.0, 0.13, sk); gGlass *= 1.0 - sk * 0.7;
          if (hole > 0.0) { // torn open: broken concrete round the edge, dark floors inside, slabs sagging across the gap
            float edge = smoothstep(0.0, 0.16, hole), slab = 1.0 - smoothstep(0.1, 0.16, abs(fract(vWo.y / 3.7 + (tex - 0.5) * 0.3 * hole) - 0.5) * (1.0 + hole)); 
            vec3 in3 = mix(vec3(0.012, 0.011, 0.01), vec3(0.11, 0.1, 0.09) * (0.5 + tex), slab * 0.8); diffuseColor.rgb = mix(vec3(0.2, 0.19, 0.175) * (0.3 + 1.1 * tex), in3, edge); gGlass = 0.0; }
          vec2 ep = st > 0.5 ? vFuv : vWo.xz + vWo.y; float em = fnoise(ep * vec2(0.55, 1.1) + 3.0) * 0.6 + fnoise(ep * 2.6 + vec2(0.0, -uNow * 0.35)) * 0.4;
          gHot = clamp(hot, 0.0, 1.2) * smoothstep(0.0, 0.35, hole) * smoothstep(0.52, 0.8, em) * (0.75 + 0.25 * sin(uNow * 7.0 + em * 30.0));
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif (gRough > 0.0) roughnessFactor = mix(roughnessFactor, gRough, gGlass);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (gGlass > 0.05) { vec3 bU = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), bT = cross(bU, normal); normal = normalize(normal + bT * gTilt.x + bU * gTilt.y); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3.6, 0.75, 0.1) * gHot + gWin; if (uWx[' + G.WX.S0 + '].y > 0.0 && vWo.y < 40.0) totalEmissiveRadiance += diffuseColor.rgb * (vWo.y < 1.2 && vFacade.z < 0.5 ? lampPool(vWo.xz) * 0.8 : vec3(1.0, 0.62, 0.30) * 0.16 * uWx[' + G.WX.S0 + '].y * exp(-max(vWo.y - 2.0, 0.0) / 9.0));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor = mix(material.specularColor, gSpec, gGlass);');
  };
  // paved ground that shows the pools of light under the street lamps
  G.lampLit = function (m) {
    m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <project_vertex>', '#include <project_vertex>\nvLp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;\n' + G.Sky.POOL).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (uWx[' + G.WX.S0 + '].y > 0.0) totalEmissiveRadiance += diffuseColor.rgb * lampPool(vLp.xz) * 0.8;'); }; return m;
  };
  function makeCityMaterial(env) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0, side: T.DoubleSide });
    m.onBeforeCompile = cityPatch; G.sunShadow(m); if (env) { m.envMap = env; m.envMapIntensity = 1; } return m;
  }

  function runwayTexture() {
    const W = 256, H = 4096, c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d'), r = G.rng(3);
    const ppm = H / 3600, pxm = W / 60;
    x.fillStyle = '#2b2d30'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 30000; i++) { const v = 30 + Math.floor(r() * 30); x.fillStyle = `rgba(${v},${v},${v + 2},0.5)`; x.fillRect(r() * W, r() * H, 2, 2 + r() * 6); }
    x.fillStyle = '#e8e8e4';
    x.fillRect(1.2 * pxm, 0, 0.9 * pxm, H); x.fillRect(W - 2.1 * pxm, 0, 0.9 * pxm, H);
    for (let m = 120; m < 3480; m += 60) x.fillRect(W / 2 - 0.45 * pxm, m * ppm, 0.9 * pxm, 30 * ppm);
    const end = (flip) => {
      x.save(); if (flip) { x.translate(W, H); x.rotate(Math.PI); }
      // threshold bars (at top of canvas in this frame)
      for (let i = 0; i < 12; i++) { if (i === 5 || i === 6) continue; x.fillRect((4 + i * 4.4) * pxm, 8 * ppm, 2.2 * pxm, 30 * ppm); }
      x.font = 'bold ' + Math.round(13 * pxm) + 'px Arial'; x.textAlign = 'center';
      x.save(); x.translate(W / 2, 62 * ppm); x.scale(1, ppm / pxm * 2.2); x.rotate(Math.PI); x.fillText(flip ? '36' : '18', 0, 0); x.restore();
      [150, 300, 450, 600, 750].forEach((m, i) => {
        const wdt = i === 1 ? 6 : 1.8, n = i === 1 ? 1 : (i < 3 ? 3 : 2);
        for (let k = 0; k < n; k++) { x.fillRect((14 - wdt - k * 3) * pxm, m * ppm, wdt * pxm, 22 * ppm); x.fillRect((46 + k * 3) * pxm, m * ppm, wdt * pxm, 22 * ppm); }
      });
      x.fillStyle = 'rgba(8,8,8,0.35)';
      for (let i = 0; i < 70; i++) x.fillRect(W / 2 + (r() - 0.5) * 22 * pxm, (250 + r() * 500) * ppm, 0.7 * pxm, (40 + r() * 160) * ppm);
      x.fillStyle = '#e8e8e4';
      x.restore();
    };
    end(false); end(true);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 16;
    return t;
  }

  // ---------- World
  const TR = G.Terrain, N0 = 384, N = TR.N, SIZE = 192000, HALF = SIZE / 2, CELL = SIZE / N;
  const PAD = G.PAD = { name: 'Space Center', x: 4300, z: 1500 };
  const SEA = G.SEA = -6;
  // aircraft carrier: bow points north (-z); deck outline in local x,z
  const CARRIER = G.CARRIER = { name: 'Aircraft Carrier', x: 15500, z: 1500, deckY: 16,
    deck: [[-19, -166], [19, -166], [30, -120], [37, -60], [37, 150], [30, 166], [-30, 166], [-39, 120], [-39, -20], [-28, -110]] };
  function onDeck(x, z) {
    const lx = x - CARRIER.x, lz = z - CARRIER.z;
    if (lx < -40 || lx > 38 || lz < -167 || lz > 167) return false;
    const P = CARRIER.deck; let inside = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { if ((P[i][1] > lz) !== (P[j][1] > lz) && lx < (P[j][0] - P[i][0]) * (lz - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) inside = !inside; }
    return inside;
  }
  const CITY = CITIES[0];
  G.CITY = CITY;

  const _ax = new T.Vector3(), _q = new T.Quaternion(), _v = new T.Vector3();
  class World {
    constructor(scene, cityEnv) {
      this.scene = scene;
      this.buildings = []; this.grid = new Map(); this.collapsing = []; this.sams = []; this.cityGroups = []; this.curGroup = null;
      this.paved = []; this.lamps = [];
      this.cityMat = makeCityMaterial(cityEnv); this.hits = []; this.hitT = 0; this.now = 0; this.farDirty = true;
      this.destroyedCount = 0; this.targetCount = 0;
      this._terrain(); AIRPORTS.forEach((a, i) => this._airport(a, i)); this._carrier(); this._spaceCenter();
      G.buildCity(this); this._roads();
      this._batch();
      this._trees(); this._scenery(); this._nightLamps(); this.devhouse = new G.DevHouse(this);
      this._map();
    }

    // where the rivers and highways run (lines on the map, in metres)
    _paths() {
      const V = (x, z) => new T.Vector3(x, 0, z);
      const wiggle = (ax, az, bx, bz, amp, seed) => { // a meandering course that keeps clear of cities and airports
        const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, n = Math.ceil(l / 450), ctl = [];
        for (let s = 0; s <= n; s++) { const t = s / n, e = Math.sin(t * Math.PI), o = e * amp * (vnoise(seed + t * 4.3, seed * 1.7) - 0.5) * 2 + Math.min(1, e * 4) * 620 * (fbm(t * l / 2100 + seed * 9, seed * 3.1, 2) - 0.5) * 2; ctl.push(V(ax + dx * t + nx * o, az + dz * t + nz * o)); }
        for (let k = 0; k < 6; k++) {
          ctl.forEach((p) => {
            CITIES.forEach((c) => { const R = c.r + 1100, ex = p.x - c.x, ez = p.z - c.z, q = Math.hypot(ex, ez); if (q < R) { p.x = c.x + ex / q * R; p.z = c.z + ez / q * R; } });
            AIRPORTS.forEach((a) => { const ex = p.x - a.x - 200, ez = (p.z - a.z) * 0.42, q = Math.hypot(ex, ez); if (q < 1750) { p.x = a.x + 200 + ex / q * 1750; p.z = a.z + ez / q * 1750 / 0.42; } });
            const ex = p.x - PAD.x, ez = p.z - PAD.z, q = Math.hypot(ex, ez); if (q < 1900) { p.x = PAD.x + ex / q * 1900; p.z = PAD.z + ez / q * 1900; }
          });
          if (k < 5) for (let i = 1; i < ctl.length - 1; i++) { ctl[i].x = (ctl[i - 1].x + ctl[i].x * 2 + ctl[i + 1].x) / 4; ctl[i].z = (ctl[i - 1].z + ctl[i].z * 2 + ctl[i + 1].z) / 4; }
        }
        return ctl;
      };
      const L = LAKES, rivers = this.rivers = [[0, 1], [1, 6], [2, 3], [2, 5], [4, 11], [6, 7], [3, 10]].map((p, i) => wiggle(L[p[0]].x, L[p[0]].z, L[p[1]].x, L[p[1]].z, 2600, i + 2)); // lake to lake, and out to the sea
      rivers.push(wiggle(L[0].x, L[0].z, 9000, -26000, 2200, 31), wiggle(L[1].x, L[1].z, 8500, 9000, 3000, 37), wiggle(L[4].x, L[4].z, 9500, -52000, 2600, 41));
      rivers.push(wiggle(-57200, 15500, L[12].x, L[12].z - 1500, 1100, 53)); // the River Jordan runs down to the Dead Sea
      const cityXY = (n) => { if (typeof n !== 'string') return n; const c = CITIES.find((q) => q.name === n); return [c.x, c.z]; };
      this.roadPaths = [['Corvessa', 'Dunmarrow'], ['Dunmarrow', 'Velmaris'], ['Corvessa', 'Northpoint'], ['Northpoint', 'Brackhollow'], ['Brackhollow', 'Velmaris'], ['Dunmarrow', 'Qasmira'], ['Qasmira', 'Zahrium'], ['Qasmira', 'Rashadun'], ['Velmaris', 'Rashadun']]
        .concat([['Brackhollow', 'Rashadun'], ['Northpoint', 'Velmaris'], ['Zahrium', 'Corvessa']])
        .concat([['Rashadun', 'Zerindal'], ['Rashadun', 'Taromere'], ['Taromere', 'Orbesh'], ['Zerindal', 'Orbesh'], ['Rashadun', 'Halvane'], ['Halvane', 'Sandrith'], ['Rashadun', [-42500, 40300]], ['Sandrith', 'Qasmira'], ['Zerindal', 'Qasmira'], ['Orbesh', 'Dunmarrow'], ['Velmaris', 'Dunmarrow'], ['Brackhollow', 'Corvessa']]).map((p, i) => {
          const a = cityXY(p[0]), b = cityXY(p[1]), n = 12, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l, ctl = [];
          for (let s = 0; s <= n; s++) { const t = s / n, o = Math.sin(t * Math.PI) * Math.min(1700, l * 0.13) * (vnoise(i * 3 + 60 + t * 4.3, (i * 3 + 60) * 1.7) - 0.5) * 2; ctl.push(V(a[0] + dx * t + nx * o, a[1] + dz * t + nz * o)); }
          return new T.CatmullRomCurve3(ctl).getSpacedPoints(Math.ceil(l / 110));
        });
    }

    // the shape of the land: broad ranges, then river gorges, then erosion that drains into them, then road cuttings
    _heights() {
      const M = N0 * 2, a0 = N0 + 1, am = M + 1, a = N + 1, c0 = SIZE / N0, cm = SIZE / M;
      let h = new Float32Array(a0 * a0); for (let j = 0; j < a0; j++) for (let i = 0; i < a0; i++) h[j * a0 + i] = rawH(i * c0 - HALF, j * c0 - HALF);
      h = TR.refine(h, N0);
      // broken, ridged relief, stronger the higher the land
      for (let j = 0; j < am; j++) for (let i = 0; i < am; i++) { const k = j * am + i, e = h[k]; if (e < 1) continue; const x = i * cm - HALF, z = j * cm - HALF, A = Math.min(e * 0.6, 800);
        const r1 = 1 - Math.abs(2 * vnoise(x / 2700 + 3, z / 2700) - 1), r2 = 1 - Math.abs(2 * vnoise(x / 1250, z / 1250 + 7) - 1), r3 = vnoise(x / 560 + 1, z / 560); h[k] = Math.max(1, e + A * ((r1 * r1 - 0.35) * 0.75 + (r2 - 0.5) * 0.45 * r1 + (r3 - 0.5) * 0.28)); }
      const rm = TR.lineField(this.rivers, M, SIZE, 4200).dist;
      for (let k = 0; k < h.length; k++) { const d = rm[k]; if (d > 4200 || h[k] <= 0) continue; const w = Math.max(0, d - 260), cap = w * 0.12 + w * w * 0.00011; if (h[k] > cap) h[k] = cap + (h[k] - cap) * smoothstep(1500, 4200, d); }
      const flow = this.flow = TR.erode(h, M, 7, 0.17); this.flowN = M;
      h = TR.refine(h, M);
      const rf = TR.lineField(this.rivers, N, SIZE, 520).dist;
      for (let j = 0; j < a; j++) for (let i = 0; i < a; i++) {
        const k = j * a + i, x = i * CELL - HALF, z = j * CELL - HALF; let e = h[k]; if (e > 3) e += Math.min(e * 0.16, 34) * (vnoise(x / 290, z / 290) - 0.5) * 2 - Math.min(e * 0.08, 55) * Math.abs(2 * vnoise(x / 620 + 4, z / 620 + 9) - 1) + Math.min(e * 0.03, 20);
        if (e < -0.3 && e > -45) e = Math.min(-0.3, e + 13 * (fbm(x / 640, z / 640 + 5, 2) - 0.5) * smoothstep(-0.3, -4, e)); // an irregular shoreline
        const d = rf[k]; if (d < 520) { const w = 120 + 50 * vnoise(x / 1500 + 8, z / 1500), bed = -14 + 14.5 * smoothstep(w * 0.55, w + 150, d); if (e > bed) e = d < w + 150 ? bed : bed + (e - bed) * smoothstep(w + 150, 520, d); }
        h[k] = e;
      }
      this.heights = h;
      // highways keep a gentle grade: smooth the ground along each one, then cut and fill the land to meet it
      const roads = this.roadPaths; roads.forEach((P) => {
        let y = P.map((p) => Math.max(0, this.rawHeight(p.x, p.z))); const flat = y.map((v) => v === 0);
        const smooth = (n) => { for (let t = 0; t < n; t++) { const q = y.slice(); for (let i = 1; i < y.length - 1; i++) q[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4; y = q; } }; smooth(40);
        const soft = y.slice(), G1 = 0.11 * P[0].distanceTo(P[1]); for (let i = 1; i < y.length; i++) y[i] = Math.min(y[i], y[i - 1] + G1); for (let i = y.length - 2; i >= 0; i--) y[i] = Math.min(y[i], y[i + 1] + G1); y = y.map((v, i) => Math.max(v, soft[i] - 300)); smooth(120); // gentle, with steeper passes only in the high mountains
        P.forEach((p, i) => { p.y = flat[i] && y[i] < 0.5 ? 0 : y[i]; });
      });
      const f = TR.lineField(roads, N, SIZE, 1700); this.roadDist = f.dist;
      for (let k = 0; k < h.length; k++) { const d = f.dist[k]; if (d > 1700 || h[k] < 0 || (f.val[k] < 0.02 && h[k] < 0.02) || h[k] < SEA) continue; if (rf[k] < 330) { if (d < 135) h[k] = Math.min(h[k], f.val[k]); continue; } if (d < 460) h[k] = f.val[k] + (h[k] - f.val[k]) * smoothstep(135, 460, d); h[k] = Math.min(h[k], f.val[k] + Math.max(0, d - 135) * 0.8); }
      roads.forEach((P) => P.forEach((p) => { let t = p.y; for (let q = -16; q <= 16; q += 16) t = Math.max(t, this.rawHeight(p.x + q, p.z), this.rawHeight(p.x, p.z + q)); if (t > p.y + 0.02) p.y = t; })); // where two highways meet
    }

    _terrain() {
      this._paths(); this._heights(); const hs = this.heights;
      // land-cover textures: forest, farmland, desert and the beds of streams, plus highways drawn as lines
      const CS = this.coverN = 1024, cim = this.cover = new Uint8Array(CS * CS * 4), fw = this.flowN + 1;
      for (let j = 0; j < CS; j++) for (let i = 0; i < CS; i++) {
        const x = (i + 0.5) / CS * SIZE - HALF, z = (j + 0.5) / CS * SIZE - HALF, k = (j * CS + i) * 4;
        const fx = Math.min(N - 1, (x + HALF) / CELL) | 0, fz = Math.min(N - 1, (z + HALF) / CELL) | 0, q = fz * (N + 1) + fx, hh = hs[q]; if (hh < -2) { cim[k + 2] = hh > -40 ? desertF(x, z) * 255 : 0; continue; }
        let fo = 0, fa = 0; const slope = Math.hypot(hs[q + 1] - hh, hs[q + N + 1] - hh) / CELL;
        if (hh < 1500) { fo = forestF(x, z); if (hh > 25) fo = Math.max(fo, smoothstep(0.4, 0.52, fbm(x / 1500 + 2, z / 1500 + 8, 2)) * smoothstep(25, 160, hh) * (1 - desertF(x, z))); fo *= (1 - smoothstep(1000, 1350, hh)) * (1 - smoothstep(0.55, 0.85, slope)); if (hh < 40) fa = farmF(x, z, fo) * (1 - smoothstep(0.06, 0.16, slope)); }
        if (this._nearField(x, z)) fo = fa = 0;
        const sx = Math.round((x + HALF) / SIZE * (fw - 1)), sz = Math.round((z + HALF) / SIZE * (fw - 1));
        cim[k] = fo * 255; cim[k + 1] = fa * 255; cim[k + 2] = desertF(x, z) * 255; cim[k + 3] = hh > 2 ? clamp(Math.log2(this.flow[sz * fw + sx]) * 24, 0, 255) : 0;
      }
      this.flow = null;
      const coverTex = new T.DataTexture(cim, CS, CS, T.RGBAFormat, T.UnsignedByteType); coverTex.magFilter = coverTex.minFilter = T.LinearFilter; coverTex.needsUpdate = true;
      const LS = 2048, lc = document.createElement('canvas'); lc.width = lc.height = LS; const lx = lc.getContext('2d');
      const tm = (v) => (v + HALF) / SIZE * LS;
      lx.fillStyle = '#000'; lx.fillRect(0, 0, LS, LS); lx.lineCap = 'round'; lx.lineJoin = 'round';
      lx.strokeStyle = '#ff0000'; lx.lineWidth = 1.1; // highways between cities
      this.roadPaths.forEach((pts) => { lx.beginPath(); pts.forEach((q, k) => (k ? lx.lineTo(tm(q.x), tm(q.z)) : lx.moveTo(tm(q.x), tm(q.z)))); lx.stroke(); });
      lx.globalCompositeOperation = 'lighter'; lx.filter = 'blur(7px)';
      CITIES.forEach((c) => { const R0 = (c.r + 5200) / SIZE * LS, g = lx.createRadialGradient(tm(c.x), tm(c.z), (c.r * 0.6) / SIZE * LS, tm(c.x), tm(c.z), R0); const gk = c.green === undefined ? 1 : c.green; g.addColorStop(0, 'rgba(0,255,0,' + 0.95 * gk + ')'); g.addColorStop(0.55, 'rgba(0,255,0,' + 0.6 * gk + ')'); g.addColorStop(1, 'rgba(0,255,0,0)'); lx.fillStyle = g; lx.beginPath(); lx.arc(tm(c.x), tm(c.z), R0, 0, 6.2832); lx.fill(); });
      lx.strokeStyle = 'rgba(0,255,0,0.4)'; lx.lineWidth = 22;
      this.roadPaths.forEach((pts) => { lx.beginPath(); pts.forEach((q, k) => { if (k % 6 === 0) { if (k) lx.lineTo(tm(q.x), tm(q.z)); else lx.moveTo(tm(q.x), tm(q.z)); } }); lx.stroke(); });
      lx.filter = 'none'; lx.globalCompositeOperation = 'source-over';
      const lineTex = new T.CanvasTexture(lc); lineTex.flipY = false; lineTex.anisotropy = 2;
      const U = TR.U; U.tDet.value = TR.detailTexture(); U.tGeo.value = TR.geoTexture(hs, CELL, SEA);
      // how much a place belongs to the open sea: 1 on the coast and beyond, 0 inland (lakes and rivers)
      const LD = G.Lands, ON = 256, od = new Uint8Array(ON * ON); for (let j = 0; j < ON; j++) for (let i = 0; i < ON; i++) od[j * ON + i] = (1 - smoothstep(1700, 5700, LD.home((i + 0.5) / ON * SIZE - HALF, (j + 0.5) / ON * SIZE - HALF))) * 255;
      const ot = LD.U.tOcean.value = new T.DataTexture(od, ON, ON, T.RedFormat, T.UnsignedByteType); ot.magFilter = ot.minFilter = T.LinearFilter; ot.needsUpdate = true; LD.build();
      const heightU = { value: null }, crown = { value: TR.crownTexture() };
      const GUV = `(p * ${(1 / SIZE).toExponential(8)} + 0.5) * ${(N / (N + 1)).toFixed(8)} + ${(0.5 / (N + 1)).toFixed(8)}`;
      // far: the same ground for the other countries, whose shape comes from another set of pictures
      const makeLand = (far) => { const landMat = new T.MeshLambertMaterial(); landMat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U, LD.U, { tCover: { value: coverTex }, tLines: { value: lineTex }, tCrown: crown, tH: heightU });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + (far ? LD.FAR_PARS : TR.LAND_PARS + LD.BEND)).replace('#include <begin_vertex>', TR.LAND_VERT);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec3 vTp; uniform sampler2D tOcean; ${far ? LD.FAR + 'uniform sampler2D tFarCover;' : ''} uniform sampler2D tCover; uniform sampler2D tLines; uniform sampler2D tDet; uniform sampler2D tGeo; uniform sampler2D tCrown; uniform float uCloudT;
            float thash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            ${TR.CLOUDS}`)
          .replace('#include <color_fragment>', `
            vec3 gN; float gRd = 0.0;
            {
              vec2 p = vTp.xz; float dst = length(vTp - cameraPosition), cold = 0.0;
              ${far ? `vec4 fg = farGround(p); if (fg.x < (dst > 9000.0 ? -7.5 : -18.0)) discard; vec4 geo = vec4(-fg.yz / sqrt(1.0 + dot(fg.yz, fg.yz)) * 0.5 + 0.5, clamp(0.59 + fg.w * 0.0035, 0.2, 1.0), 1.0);
              vec4 cov = texture2D(tFarCover, p / ${LD.FS.toFixed(1)} + 0.5), lin = vec4(0.0); cold = cov.g; cov.g = 0.0;`
              : `vec4 geo = texture2D(tGeo, ${GUV}); if (geo.a < 0.02) discard; // deep under water
              vec2 uv = p / ${SIZE.toFixed(1)} + 0.5; vec4 cov = texture2D(tCover, uv), lin = texture2D(tLines, uv);`}
              float nearK = clamp(1.0 - dst / 9000.0, 0.0, 1.0), h = vTp.y;
              // the same small noise picture at four sizes: 5 km, 700 m, 90 m and 11 m across
              const mat2 R1 = mat2(0.80, 0.60, -0.60, 0.80), R2 = mat2(0.45, 0.893, -0.893, 0.45), R3 = mat2(0.96, -0.28, 0.28, 0.96); // turned against each other so that no grid shows
              vec4 dA = texture2D(tDet, p * 0.00019),  dB = texture2D(tDet, R1 * p * 0.00143 + 0.37), dC = texture2D(tDet, R2 * p * 0.0111 + dB.rg * 0.3), dD = vec4(0.5); if (nearK > 0.0) dD = mix(dD, texture2D(tDet, R3 * p * 0.089 + dC.rg * 0.3), min(1.0, nearK * 4.0));
              if (dst > 40000.0) dA = mix(dA, textureLod(tDet, p * 0.0000071 + 0.2, 0.0), smoothstep(40000.0, 200000.0, dst) * 0.85); // from space, patterns hundreds of km wide
              vec2 sl = geo.rg * 2.0 - 1.0; vec2 bB = (dB.ba - 0.5) * R1, bC = (dC.ba - 0.5) * R2, bD = (dD.ba - 0.5) * R3; float steep = dot(sl, sl);
              float relief = smoothstep(0.004, 0.09, steep); float mid = 1.0 - smoothstep(1200.0, 5000.0, dst); bC *= mid; dC.r = mix(0.5, dC.r, mid * 0.7 + 0.3); // small bumps would only show as a pattern from afar
              vec2 bump = (bB * 0.6 + bC * 0.3) * relief + (bC * 0.10 + bD * 0.22) * nearK;
              vec2 rs = sl + bB * 0.25 * relief + bC * 0.22 * relief; float slope = dot(rs, rs) + (dC.r - 0.5) * 0.05;${far ? ' { float up = smoothstep(15000.0, 90000.0, dst) * smoothstep(150.0, 1500.0, h); slope += up * (0.17 + (dA.g - 0.5) * 0.9 + (dA.r - 0.5) * 0.7 + (dB.r - 0.5) * 0.5); }' : ''} // from far off the small crags blur away, but their bare rock still shows
              float des = cov.b;
              // grass: lush in hollows, dry on ridges and exposed ground
              float dry = clamp(dA.r * 0.9 + dB.r * 0.55 - 0.42 - (geo.b - 0.59) * -0.6, 0.0, 1.0);
              vec3 c = mix(vec3(0.085, 0.135, 0.040), vec3(0.215, 0.205, 0.085), dry); c = mix(c, vec3(0.16, 0.145, 0.085), smoothstep(450.0, 1100.0, h + dB.r * 300.0 + cold * 900.0) * 0.8);
              // farmland: a patchwork of fields, some split in two, with hedges between them and rows along them
              if (cov.g > 0.03) {
                vec2 fp = (p + 130.0 * sin(p.yx * 0.00135 + 1.3) + 60.0 * sin(p.yx * vec2(0.0031, 0.0037))) / vec2(330.0, 250.0); vec2 fid = floor(fp), ff = fract(fp); float s1 = thash(fid + 3.1);
                vec2 fw2 = vec2(1.0); if (s1 < 0.35) { fid.x += step(0.5, ff.x) * 0.37; ff.x = fract(ff.x * 2.0); fw2.x = 2.0; } else if (s1 < 0.7) { fid.y += step(0.5, ff.y) * 0.37; ff.y = fract(ff.y * 2.0); fw2.y = 2.0; }
                float fh = thash(fid), fh2 = thash(fid + 17.3);
                vec3 field = fh < 0.42 ? mix(vec3(0.075, 0.135, 0.030), vec3(0.150, 0.200, 0.055), fh2) : fh < 0.62 ? mix(vec3(0.33, 0.265, 0.110), vec3(0.42, 0.345, 0.165), fh2) : fh < 0.8 ? mix(vec3(0.165, 0.110, 0.066), vec3(0.235, 0.165, 0.100), fh2) : mix(vec3(0.17, 0.185, 0.075), vec3(0.24, 0.225, 0.10), fh2);
                float rows = sin((fh2 > 0.5 ? p.x : p.y) * 0.55); field *= (0.80 + 0.40 * dB.r) * (0.88 + 0.24 * dC.r) * (1.0 + rows * 0.09 * clamp(1.0 - dst / 2600.0, 0.0, 1.0));
                vec2 eg = min(ff, 1.0 - ff) / fw2 * vec2(330.0, 250.0); float e = min(eg.x, eg.y), pw = dst * 0.0012; float hedge = (1.0 - smoothstep(3.5, 5.0 + pw, e + (dC.g - 0.5) * 5.0)) * clamp(12.0 / (pw + 6.0), 0.0, 1.0) * step(0.25, thash(fid.yx + 8.0) + 0.1);
                field = mix(field, vec3(0.040, 0.066, 0.024), hedge * 0.9); c = mix(c, field, smoothstep(0.25, 0.45, cov.g + (dB.r - 0.5) * 0.3));
              }
              // desert: sand and gravel plains, pale dry wadis where water once ran, wind ripples
              if (des > 0.01) {
                vec3 sd = mix(vec3(0.47, 0.335, 0.190), vec3(0.36, 0.235, 0.125), smoothstep(0.3, 0.7, dA.r + (dB.r - 0.5) * 0.5)); sd = mix(sd, sd * vec3(0.70, 0.68, 0.68), smoothstep(0.48, 0.72, dB.r * 0.6 + dA.g * 0.5) * 0.8);
                float wv = abs(dA.r * 2.0 - 0.9) + (dB.r - 0.5) * 0.05, wadi = 1.0 - smoothstep(0.012, 0.045, wv); sd = mix(sd, vec3(0.53, 0.43, 0.29), wadi * 0.6);
                float scrub = smoothstep(0.70, 0.80, dC.r + dD.r * 0.25 - 0.1 + smoothstep(0.12, 0.02, wv) * 0.12) * (1.0 - wadi); sd = mix(sd, vec3(0.13, 0.13, 0.065), scrub * 0.55);
                sd *= 1.0 + sin(dot(p, vec2(0.34, 0.2)) + dB.r * 26.0) * 0.045 * nearK;
                // settled land near towns and roads: small walled plots, some planted, some ploughed, dirt lanes between
                if (lin.g > 0.02) {
                vec2 pp = p / 105.0 + sin(p.yx * 0.0041) * 0.22; vec2 pid = floor(pp), pf = fract(pp); float ph = thash(pid), ph2 = thash(pid + 31.7), planted = step(ph, lin.g * 0.62);
                vec3 plot = ph2 < 0.3 ? mix(vec3(0.075, 0.115, 0.034), vec3(0.13, 0.165, 0.052), thash(pid + 5.1)) : ph2 < 0.55 ? vec3(0.18, 0.17, 0.08) : ph2 < 0.8 ? vec3(0.23, 0.155, 0.09) : vec3(0.34, 0.26, 0.15);
                vec2 pe = min(pf, 1.0 - pf); plot = mix(vec3(0.38, 0.30, 0.19), plot * (0.85 + 0.3 * dC.r), smoothstep(0.0, 0.05, min(pe.x, pe.y))); sd = mix(sd, plot, planted * 0.85); }
                c = mix(c, sd, des);
              }
              c *= 0.72 + 0.32 * dC.r + 0.24 * mix(0.5, dD.g, nearK);
              // stream beds: greener ground where water gathers
              float wet = smoothstep(0.42, 0.85, cov.a); c = mix(c, mix(vec3(0.05, 0.085, 0.028), vec3(0.42, 0.34, 0.23), des), wet * 0.5);
              // woods
              float fo = smoothstep(0.38, 0.52, cov.r + (dB.r - 0.5) * 0.45 + (dC.r - 0.5) * 0.25);
              if (fo > 0.0) { vec4 cr = texture2D(tCrown, p * 0.0042); vec4 cr2 = texture2D(tCrown, p.yx * 0.00151 + 0.2); vec3 leaf = mix(vec3(0.020, 0.042, 0.014), vec3(0.058, 0.088, 0.026), cr.a * 0.6 + dB.r * 0.5); leaf = mix(leaf, leaf * vec3(0.62, 0.80, 0.85), smoothstep(250.0, 600.0, h));
                leaf *= (0.35 + 1.0 * cr.b) * (0.75 + 0.5 * cr2.b); c = mix(c, leaf, fo); bump = mix(bump, (cr.rg - 0.5) * 0.95 * clamp(1.4 - dst / 16000.0, 0.35, 1.0) + (cr2.rg - 0.5) * 0.4, fo); }
              // rock shows wherever the ground is too steep to hold soil; layered sandstone in the south
              float rk = smoothstep(0.20, 0.36, slope + smoothstep(700.0, 1700.0, h) * 0.10); 
              if (rk > 0.0) { float band = texture2D(tDet, vec2(h * 0.0042 + dB.r * 0.10, 0.31)).r; vec3 rc = mix(mix(vec3(0.120, 0.112, 0.102), vec3(0.265, 0.245, 0.220), dC.r * 0.65 + dB.r * 0.35), mix(vec3(0.260, 0.120, 0.070), vec3(0.500, 0.300, 0.185), band), des); rc *= 0.70 + 0.6 * dD.r; c = mix(c, rc, rk); rc *= 0.72 + 0.56 * dB.g; bump += (bB * 0.6 + bC * 0.2 + bD * 0.25 * nearK) * rk; }
              // snow lies on high ground but slides off the steep faces
              float sn = smoothstep(1180.0, 1620.0, h + ${far ? '-250.0 + cold * 1900.0' : '0.0'} + (dB.r - 0.5) * 520.0 + (geo.b - 0.59) * -500.0) * (1.0 - smoothstep(0.26, 0.42, slope)) * (1.0 - des); c = mix(c, vec3(0.80, 0.84, 0.90), sn); bump *= 1.0 - sn * 0.55;
              // beaches, darker where the waves reach
              float bh = h + (dC.r - 0.5) * 1.2, sand = smoothstep(-0.4, -1.4, bh); float ocean = ${far ? '1.0 - cold * 0.6' : `texture2D(tOcean, uv).r`}; // lakes and rivers have muddy, grown-over banks instead
              c = mix(c, mix(vec3(0.150, 0.150, 0.085), vec3(0.50, 0.42, 0.28), max(ocean, des * 0.8)) * (0.85 + 0.3 * dD.r), sand); c *= 1.0 - 0.45 * smoothstep(-4.4, -5.6, bh);
              float road = smoothstep(0.32, 0.5, lin.r) * clamp(dst / 9000.0 - 0.2, 0.0, 1.0); c = mix(c, vec3(0.10), road * 0.8); gRd = smoothstep(0.2, 0.6, lin.r) * clamp(dst / 9000.0 - 0.2, 0.0, 1.0) * (0.25 + lin.g); // the road itself is a mesh; this only carries it into the distance
              // far off, the thinned-out mesh is too coarse to hold a river: there the water is painted from the fine map
              float wtr = smoothstep(0.53, 0.47, geo.a) * smoothstep(4500.0, 7500.0, dst); c = mix(c, mix(vec3(0.05, 0.13, 0.22), vec3(0.24, 0.36, 0.50), pow(1.0 - clamp((cameraPosition.y - h) / dst, 0.0, 1.0), 3.0)), wtr); bump *= 1.0 - wtr;
              diffuseColor.rgb = c * clamp(0.42 + geo.b, 0.62, 1.22);
              sl += bump; gN = normalize(vec3(sl.x, sqrt(max(1.0 - dot(sl, sl), 0.06)), sl.y));
            }`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.0, 0.6, 0.28) * 0.10 * gRd * uWx[' + G.WX.S0 + '].y;') // lit highways
          .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= cloudShade(vTp.xz); reflectedLight.indirectDiffuse += diffuseColor.rgb * uWx[' + (G.WX.S0 + 3) + '].rgb * (0.38 + 0.62 * gWx) * mix(vec3(0.10, 0.10, 0.08), vec3(0.17, 0.25, 0.38), gN.y * 0.5 + 0.5);');
      };
      G.sunShadow(landMat); const key = 'land' + (far ? 1 : 0); landMat.customProgramCacheKey = () => key; return landMat; };
      this.land = new TR.Land(this.scene, hs, SIZE, makeLand(false)); heightU.value = this.land.tex;
      this.abroad = new TR.Land(this.scene, null, LD.FS, makeLand(true), LD.patches());
      // Animated sea: two long swells plus scrolling ripples from the noise picture, shallows and surf from the height map.
      // It is laid only where there is water, so the GPU spends nothing on sea hidden under the land.
      const seaU = this.seaU = { time: { value: 0 }, amp: { value: 1 } };
      // far: the ocean beyond the home map. It is one sheet that closes round the whole planet, so it has no edge
      const makeSea = (far) => { const seaMat = new T.MeshStandardMaterial({ color: 0x0d3f5e, roughness: 0.12, metalness: 0.5 }); seaMat.customProgramCacheKey = () => 'sea' + (far ? 1 : 0); seaMat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, U, LD.U, { uTime: seaU.time, uAmp: seaU.amp });
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;' + LD.BEND).replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz; transformed = bend(transformed);`);
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec3 vWp; uniform vec2 uAnchor; uniform sampler2D tOcean; ${far ? LD.FAR + LD.GLOBE : ''} uniform float uTime; uniform float uAmp; uniform sampler2D tDet; uniform sampler2D tGeo; uniform float uCloudT;
            ${TR.CLOUDS}`)
          .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
            vec2 p = vWp.xz; ${far ? `float depth = max(abs(p.x), abs(p.y)) < ${(LD.FH - 2000).toFixed(1)} ? ${SEA.toFixed(1)} - farGround(p).x : 74.0; if (depth < -5.5) discard;`
            : `float shore = texture2D(tGeo, ${GUV}).a; if (shore > 0.738) discard; float depth = (0.5 - shore) * 24.0; // metres of water`}`)
          .replace('#include <color_fragment>', `#include <color_fragment>
            float sDist = length(vWp - cameraPosition), sFade = uAmp / (1.0 + sDist * 0.00016);
            vec2 q1 = p * 0.0021 + uTime * vec2(0.0031, 0.0019), q2 = p.yx * 0.0083 + uTime * vec2(-0.0068, 0.0052), q3 = mat2(0.80, 0.60, -0.60, 0.80) * p * 0.029 + uTime * vec2(0.021, -0.017);
            vec4 w1 = texture2D(tDet, q1), w2 = texture2D(tDet, q2), w3 = texture2D(tDet, q3 + w1.r * 0.6), wl = texture2D(tDet, p * 0.00017 + 0.6); if (sDist > 30000.0) wl = mix(wl, textureLod(tDet, p * 0.0000059 + 0.1, 0.0), smoothstep(30000.0, 160000.0, sDist) * 0.85);
            float ph1 = dot(p, vec2(0.0168, 0.0126)) + uTime * 0.9 + w1.r * 5.0, ph2 = dot(p, vec2(-0.0235, 0.0404)) + uTime * 1.3 + w1.g * 4.0;
            vec2 sw = vec2(0.8, 0.6) * cos(ph1) * 0.030 + vec2(-0.5, 0.86) * cos(ph2) * 0.032 + (w1.ba - 0.5) * 0.22 + (w2.ba - 0.5) * 0.42 + (w3.ba - 0.5) * 0.55;
            depth = max(depth, 0.0); float open = ${far ? '1.0' : `texture2D(tOcean, p / ${SIZE.toFixed(1)} + 0.5).r`}; vec4 gl = vec4(0.0);
            diffuseColor.rgb *= 0.72 + 0.56 * wl.r; diffuseColor.rgb = mix(mix(vec3(0.075, 0.16, 0.15), vec3(0.10, 0.30, 0.29), open), diffuseColor.rgb, smoothstep(0.0, ${far ? '26.0' : '9.0'}, depth));
            sFade *= mix(0.45, 1.0, open); // lakes and rivers lie calmer than the sea
            float cap = open * smoothstep(0.68, 0.84, w1.r * 0.45 + w2.g * 0.35 + (sin(ph1) * 0.5 + 0.5) * 0.28 + (wl.g - 0.5) * 0.3) * smoothstep(0.44, 0.62, w3.g * 0.45 + w2.r * 0.35 + w1.g * 0.2) * clamp(1.3 - sDist * 0.00022, 0.0, 1.0) * uAmp;
            float surf = (1.0 - smoothstep(0.5, 2.6, depth + (w2.r - 0.5) * 2.2 + sin(uTime * 0.55 + w1.r * 12.0) * 0.5)) * (0.45 + 0.55 * w3.g) * open;
            cap = clamp(max(cap * 0.8, surf * 0.8), 0.0, 0.85); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.88), cap);
            ${far ? 'float beyond = smoothstep(620000.0, 780000.0, length(p)); if (beyond > 0.0) { gl = globeAt(p + (texture2D(tDet, p * 0.0000019).rg - 0.5) * 2.4e5 + (texture2D(tDet, p.yx * 0.000011).rg - 0.5) * 5.0e4, sDist); gl.a *= beyond; diffuseColor.rgb = mix(diffuseColor.rgb, gl.rgb, gl.a); }' : ''} // land and cloud on the rest of the planet`)
          .replace('#include <normal_fragment_maps>', 'vec2 hq = p - uAnchor; float hl = length(hq), ha = hl > 40000.0 ? hl / 6371000.0 : 0.0; normal = normalize((viewMatrix * vec4(normalize(vec3(-sw.x * sFade * 1.7 * (1.0 - gl.a), cos(ha), -sw.y * sFade * 1.7 * (1.0 - gl.a)) + vec3(hq.x, 0.0, hq.y) * (sin(ha) / max(hl, 1.0))), 0.0)).xyz);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor + 0.16 * clamp(sDist / 20000.0, 0.0, 1.0), 0.7, cap); roughnessFactor = mix(roughnessFactor, 1.0, gl.a);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= (1.0 - cap) * (1.0 - gl.a);')
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float cs = cloudShade(vWp.xz); reflectedLight.directDiffuse *= cs; reflectedLight.directSpecular *= cs * cs; }');
      }; return seaMat; };
      [new T.Mesh(this.land.seaGeometry(SEA + 0.5), makeSea(false)), new T.Mesh(LD.oceanGeometry(), makeSea(true))].forEach((sea) => { sea.position.y = SEA; sea.frustumCulled = false; sea.matrixAutoUpdate = false; sea.updateMatrix(); this.scene.add(sea); });
    }
    // the grass of an airport and the open ground round the space center
    _nearField(x, z) {
      for (let i = 0; i < AIRPORTS.length; i++) { const a = AIRPORTS[i]; if (Math.abs(z - a.z) < 2300 && x > a.x - 420 && x < a.x + 900) return true; }
      return Math.hypot(x - PAD.x, z - PAD.z) < 1000;
    }

    rawHeight(x, z) {
      if (x < -HALF || x > HALF || z < -HALF || z > HALF) return G.Lands.height(x, z);
      const fx = clamp((x + HALF) / CELL, 0, N - 0.001), fz = clamp((z + HALF) / CELL, 0, N - 0.001);
      const ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz, hs = this.heights, k = iz * (N + 1) + ix;
      // the same two triangles the GPU draws, so wheels meet the ground exactly where it is seen
      return u + v <= 1 ? hs[k] + u * (hs[k + 1] - hs[k]) + v * (hs[k + N + 1] - hs[k]) : hs[k + N + 2] + (1 - u) * (hs[k + N + 1] - hs[k + N + 2]) + (1 - v) * (hs[k + 1] - hs[k + N + 2]);
    }
    groundHeight(x, z) { return onDeck(x, z) ? CARRIER.deckY : Math.max(this.rawHeight(x, z), SEA); }
    onDeck(x, z) { return onDeck(x, z); }
    surfaceAt(x, z) {
      if (onDeck(x, z)) return 'paved';
      if (this.rawHeight(x, z) < SEA + 0.4) return 'water';
      for (let i = 0; i < this.paved.length; i++) { const p = this.paved[i]; if (x > p[0] && x < p[1] && z > p[2] && z < p[3]) return 'paved'; }
      for (let i = 0; i < CITIES.length; i++) { const t = CITIES[i]; if (Math.abs(x - t.x) < t.r + 200 && Math.abs(z - t.z) < t.r + 200 && G.cityDn(t, x, z) < 1.04) return 'paved'; }
      return 'grass';
    }

    _airport(ap, idx) {
      const sc = this.scene, ox = ap.x, oz = ap.z, main = idx === 0;
      if (!this.rwMat) {
        this.rwMat = new T.MeshStandardMaterial({ map: runwayTexture(), roughness: 0.9 }); G.sunShadow(this.rwMat);
        this.apMat = new T.MeshStandardMaterial({ color: 0x3b3e42, roughness: 0.95 }); G.lampLit(this.apMat); G.sunShadow(this.apMat);
        this.shoulderMat = new T.MeshStandardMaterial({ color: 0x55585a, roughness: 0.95 });
        this.roadMat = new T.MeshStandardMaterial({ color: 0x2f3134, roughness: 0.95 });
      }
      const rw = new T.Mesh(new T.PlaneGeometry(60, 3600), this.rwMat);
      rw.rotation.x = -Math.PI / 2; rw.position.set(ox, 0.08, oz); rw.receiveShadow = true; sc.add(rw);
      const slab = (x0, x1, z0, z1, mat, y) => {
        const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), mat || this.apMat);
        m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2 + ox, y || 0.05, (z0 + z1) / 2 + oz); m.receiveShadow = true; sc.add(m);
        this.paved.push([x0 + ox, x1 + ox, z0 + oz, z1 + oz]);
      };
      this.paved.push([ox - 30, ox + 30, oz - 1800, oz + 1800]);
      slab(-42, 42, -1860, 1860, this.shoulderMat, 0.03);
      slab(130, 160, -1750, 1750);
      [-1700, -600, 600, 1700].forEach((z) => slab(30, 130, z - 15, z + 15));
      slab(160, 560, -480, 480);
      if (main) { slab(-410, -390, -4200, 1200, this.roadMat); slab(-390, 130, 1185, 1200, this.roadMat); }
      else if (!ap.noLink) { const t = CITIES.find((c) => c.name === ap.city), tx = t.x - ox; if (tx > 0) slab(560, tx - t.r, -410, -395, this.roadMat); else slab(tx + t.r, -42, -210, -195, this.roadMat); }
      // lights
      const L = (x, z, r, g, b) => { this.lamps.push([x + ox, 0.6, z + oz, r, g, b, 1.5, 0.45]); };
      for (let z = -1800; z <= 1800; z += 60) { L(-31, z, 1, 0.95, 0.8); L(31, z, 1, 0.95, 0.8); }
      for (let x = -27; x <= 27; x += 6) { L(x, 1802, 0.1, 1, 0.2); L(x, -1802, 1, 0.1, 0.1); }
      for (let i = 1; i <= 14; i++) for (let k = -1; k <= 1; k++) L(k * 3, 1800 + i * 30, 1, 1, 1);
      for (let z = -1740; z <= 1740; z += 90) L(145, z, 0.2, 0.4, 1);
      // buildings
      const steel = [0x9aa3aa, 0xb7b9b4, 0x8c959c, 0xa9a08c], nh = main ? 4 : 2;
      for (let i = 0; i < nh; i++) {
        const gb = new GB(), col = C(steel[(i + idx) % 4]);
        const arch = new T.CylinderGeometry(1, 1, 1, 20, 1, false, 0, Math.PI);
        gb.add(arch, 0, 0, 0, 28, 80, 46, col, 0, 0, Math.PI / 2);
        gb.box(40.2, 0, 0, 0.6, 14, 70, C(0x3a3f45), null);
        gb.box(0, 0, 0, 80, 0.3, 92, C(0x4a4d50));
        this.addBuilding(gb, ox + 500, 0, oz - 330 + i * 220, { name: 'Hangar', airport: true, ch: 26 });
      }
      { // control tower
        const gb = new GB();
        gb.cyl(0, 0, 0, 5, 38, 10, C(0xc9c9c4), [3, 4, 1, 3]);
        gb.cyl(0, 38, 0, 9, 6, 10, C(0x2c4a6a), [2, 6, 2, 1], { top: 1.25, capCol: C(0x8a8c8e) });
        gb.cyl(0, 44, 0, 1, 10, 6, C(0xc23a2a));
        this.addBuilding(gb, ox + 300, 0, oz - 620, { name: 'Control tower', airport: true });
      }
      { // terminal
        const gb = new GB();
        if (main) { gb.box(0, 0, 0, 60, 18, 420, C(0x4d6f8f), [3, 4.5, 2, 9], C(0xd8d8d2)); gb.box(-40, 0, 0, 22, 9, 300, C(0xb0aeaa), [5, 4, 3, 4]); }
        else gb.box(0, 0, 0, 44, 12, 170, C(idx === 1 ? 0x8a917c : 0x4d6f8f), [3.5, 4, idx === 1 ? 3 : 2, 5], C(0xd8d8d2));
        this.addBuilding(gb, ox + 640, 0, oz + (main ? 0 : 260), { name: 'Terminal', airport: true });
      }
      // parked aircraft
      const parked = main ? [['a320', 545, -160], ['a320', 545, 0], ['a320', 545, 160]] : idx === 1 ? [['f16', 330, 60], ['typhoon', 330, 110], ['su27', 330, 170], ['mig29', 330, 230], ['a10', 330, 290], ['rafale', 330, 350], ['b1', 345, 430], ['b52', 400, -40], ['tu160', 250, -360]] : [['a320', 545, 250], ['a320', 430, 120]].slice(0, idx === 2 ? 2 : 1);
      parked.forEach((p, i) => {
        G.parkAircraft(this, p[0], ox + p[1], 0, oz + p[2], -Math.PI / 2, (i + idx * 2 + 1) % 5);
      });
      // the flight line beside the take-off end, noses towards the taxiway: any of these can be taken on foot (js/walk.js)
      const line = G.flightLine(idx); slab(160, 305, line.z0, 1700); line.forEach((p) => G.parkAircraft(this, p.id, ox + p.x, 0, oz + p.z, Math.PI / 2, 0));
    }

    _carrier() {
      const c = CARRIER, gb = new GB(), hull = C(0x5d646c), deckC = C(0x33363a), white = C(0xe6e6e0), yel = C(0xd9b02a), Y = c.deckY;
      gb.prism([[0, -168], [14, -140], [20, -80], [20, 140], [16, 166], [-16, 166], [-20, 140], [-20, -80], [-14, -140]], -12, Y - 3, hull, null, { top: 1.0, cap: false });
      gb.prism(c.deck, Y - 3, Y, hull, null, { capCol: deckC });
      gb.box(-39, Y - 9, 40, 10, 6, 60, hull); gb.box(34, Y - 9, -10, 8, 6, 50, hull); // elevators / sponsons
      // deck markings
      for (let z = -160; z < 160; z += 16) gb.box(-4, Y, z + 4, 0.7, 0.06, 8, white);
      gb.box(-16, Y, -60, 0.6, 0.06, 200, white); gb.box(8, Y, -60, 0.6, 0.06, 200, white);
      gb.box(-22, Y, 60, 0.7, 0.06, 215, yel, null, null, 0.14); gb.box(4, Y, 60, 0.7, 0.06, 215, white, null, null, 0.14);
      for (let i = 0; i < 4; i++) gb.box(-9, Y + 0.05, 95 + i * 13, 44, 0.12, 0.5, C(0x9aa0a6), null, null, 0.14); // arrestor wires
      gb.box(-10, Y, -155, 0.7, 0.06, 20, yel); gb.box(10, Y, -155, 0.7, 0.06, 20, yel);
      [[24, 20], [26, 80], [-33, 30], [30, -70]].forEach((t) => { gb.box(t[0], Y, t[1], 2.2, 1.3, 3.6, yel); gb.box(t[0], Y + 1.3, t[1] + 0.6, 1.6, 0.9, 1.4, C(0x2a2c30)); });
      gb.box(34, Y, 125, 3, 9, 3, C(0xd9b02a)); gb.box(30, Y + 9, 125, 12, 1, 1.4, C(0xd9b02a)); // deck crane
      for (let z = -50; z <= 150; z += 25) { gb.box(36.4, Y, z, 0.3, 1.1, 0.3, white); gb.box(-38.4, Y, z * 0.6 + 50, 0.3, 1.1, 0.3, white); }
      const m = new T.Mesh(gb.build(), this.cityMat); m.position.set(c.x, 0, c.z); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m);
      // island superstructure (solid: you can fly into it)
      const ib = new GB(), grey = C(0x6c737b);
      ib.box(0, 0, 0, 11, 16, 34, grey, [3, 4, 1, 2]); ib.box(0, 16, -3, 12, 6, 22, grey, [2.2, 3, 3, 4]); ib.box(0, 22, -3, 8, 5, 12, grey, [2, 2.5, 3, 5]);
      ib.cyl(0, 27, 2, 1, 16, 8, grey); ib.box(0, 36, 2, 8, 3, 1, C(0x8a9097)); ib.box(0, 30, -6, 5, 3, 3, C(0x8a9097)); ib.add(new T.SphereGeometry(1, 12, 8), 0, 30, 10, 2.6, 2.6, 2.6, white);
      this.addBuilding(ib, c.x + 30, Y, c.z + 45, { name: 'carrier island', airport: true, ch: Y + 40, hp: 9 });
      // parked jets along the deck edge
      [['f35', 27, -40, 0.5], ['f16', 28, -15, 0.5], ['f35', 27, 105, 0.4], ['f22', -31, 70, -2.2]].forEach((p) => {
        G.parkAircraft(this, p[0], c.x + p[1], Y, c.z + p[2], p[3], 0, true);
      });
      this.paved.push([c.x - 40, c.x + 38, c.z - 167, c.z + 167]);
      const radarMat = new T.MeshStandardMaterial({ color: 0x8a9097, metalness: 0.6, roughness: 0.4 });
      const spin = (x, y, z, w, h, sp) => { const r = new T.Mesh(new T.BoxGeometry(w, h, 0.5), radarMat); r.position.set(x, y, z); this.scene.add(r); (this.spinners || (this.spinners = [])).push({ m: r, sp }); };
      spin(c.x + 30, Y + 41, c.z + 47, 9, 3.4, 1.6); spin(c.x + 30, Y + 33, c.z + 39, 4, 2, -3.2);
      AIRPORTS.forEach((a) => spin(a.x + 300, 47.5, a.z - 620, 7, 2.6, 1.4));
      // escort destroyers
      const ship = (x, z, rot) => {
        const sb = new GB(), hc = C(0x6a7179), sc2 = C(0x7c838b), dk = C(0x3c4046);
        sb.prism([[0, -78], [7, -55], [9, -10], [9, 62], [6, 76], [-6, 76], [-9, 62], [-9, -10], [-7, -55]], -9, 4, hc, null, { capCol: dk });
        sb.box(0, 4, 4, 13, 6, 46, sc2, [2.4, 3, 1, 3]); sb.box(0, 10, -6, 10, 6, 18, sc2, [1.8, 2.5, 3, 4]); sb.box(0, 16, -8, 6, 3, 8, sc2);
        sb.cyl(0, 19, -6, 0.5, 16, 6, dk); sb.box(0, 30, -6, 6, 1.6, 0.6, dk); sb.cyl(0, 10, 20, 2.4, 9, 10, dk, null, { top: 0.8 });
        sb.cyl(0, 4, -40, 3, 2.4, 10, sc2); sb.add(new T.CylinderGeometry(0.35, 0.35, 9, 6), 0, 6, -46, 1, 1, 1, dk, Math.PI / 2.3, 0, 0);
        sb.box(0, 4, 52, 12, 1.2, 22, dk); sb.box(0, 4, 36, 11, 5, 8, sc2);
        const m = new T.Mesh(sb.build(), this.cityMat); m.position.set(x, 0, z); m.rotation.y = rot; m.matrixAutoUpdate = false; m.updateMatrix(); m.receiveShadow = true; this.scene.add(m);
      };
      ship(c.x + 950, c.z - 700, 0.05); ship(c.x - 1150, c.z + 450, -0.08); ship(c.x + 300, c.z + 1500, 0.02);
    }

    _spaceCenter() {
      const p = PAD, sc = this.scene, red = C(0xb5382c), grey = C(0x9a9a96), wh = C(0xe8e8e4);
      const slab = (x0, x1, z0, z1, col, y) => { const m = new T.Mesh(new T.PlaneGeometry(x1 - x0, z1 - z0), new T.MeshStandardMaterial({ color: col, roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2 + p.x, y || 0.06, (z0 + z1) / 2 + p.z); m.receiveShadow = true; sc.add(m); this.paved.push([x0 + p.x, x1 + p.x, z0 + p.z, z1 + p.z]); };
      slab(-90, 90, -90, 90, 0x6a6c6e); slab(-12, 12, 90, 900, 0x55585a); slab(-760, -12, 880, 900, 0x55585a);
      { const gb = new GB(); // service tower with swing arms
        gb.box(0, 0, 0, 13, 92, 13, red, [2.2, 3.5, 4, 3]); gb.box(0, 92, 0, 6, 14, 6, red); gb.cyl(0, 106, 0, 0.6, 22, 6, wh);
        [22, 44, 66].forEach((y) => gb.box(10, y, 0, 12, 2, 3, grey));
        this.addBuilding(gb, p.x - 30, 0, p.z, { name: 'launch tower', airport: true }); }
      [[55, 55], [-55, 55], [55, -55], [-55, -55]].forEach((o) => { const gb = new GB(); gb.cyl(0, 0, 0, 1.6, 120, 8, wh, null, { top: 0.3 }); this.addBuilding(gb, p.x + o[0], 0, p.z + o[1], { name: 'lightning mast', airport: true, fill: 0.05 }); });
      { const gb = new GB(); // vehicle assembly building
        gb.box(0, 0, 0, 160, 150, 120, wh, [10, 150, 4, 2], C(0xbdbdb8)); gb.box(-100, 0, 0, 50, 60, 100, grey, [4, 4, 3, 5]); gb.box(0, 30, 60.4, 30, 110, 0.6, C(0x4a5058));
        this.addBuilding(gb, p.x - 300, 0, p.z + 1000, { name: 'Vehicle Assembly Building', airport: true }); }
      { const gb = new GB(); gb.box(0, 0, 0, 60, 14, 30, wh, [3, 3.5, 3, 4]); gb.cyl(26, 14, 0, 6, 0.8, 16, grey); this.addBuilding(gb, p.x - 500, 0, p.z + 700, { name: 'Launch control', airport: true }); }
    }

    // register a building built in local coordinates
    addBuilding(gb, x, y, z, o) {
      o = o || {};
      const mesh = null, par = o.group || this.curGroup || this.scene; // drawn as part of a batch until it is hit (see _batch)
      const hw = (gb.maxx - gb.minx) / 2, hd = (gb.maxz - gb.minz) / 2, cx = x + (gb.maxx + gb.minx) / 2, cz = z + (gb.maxz + gb.minz) / 2;
      const h = o.ch || gb.maxy, vol = hw * 2 * hd * 2 * h * (o.fill || 0.6);
      const b = {
        mesh, x: cx, z: cz, hw, hd, h, top: gb.maxy, vol, hp: 1 + vol / 50000, alive: true, scorched: false,
        ox0: x, oy0: y, oz0: z, par, bm: null, rg: null, value: Math.max(1500, Math.round(vol * 0.5 * (o.mult || 1) / 100) * 100), name: o.name || null, airport: !!o.airport, kind: o.kind || 'bld', landmark: !!o.landmark
      };
      if (o.hp) b.hp = o.hp; if (o.value) b.value = o.value;
      b.maxHp = b.hp;
      this.buildings.push(b);
      (this._pend || (this._pend = [])).push({ b, gb }); if (this._batched) this._batch();
      if (!b.airport) this.targetCount++;
      const c0x = Math.floor((cx - hw) / 250), c1x = Math.floor((cx + hw) / 250), c0z = Math.floor((cz - hd) / 250), c1z = Math.floor((cz + hd) / 250);
      for (let ix = c0x; ix <= c1x; ix++) for (let iz = c0z; iz <= c1z; iz++) {
        const k = ix + ',' + iz; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b);
      }
      return b;
    }

    // pavements: how high the ground stands above the street at a point, in metres
    addKerb(x, z, hw, hd, h) {
      const K = this.kerbs || (this.kerbs = new Map());
      for (let ix = Math.floor((x - hw) / 250); ix <= Math.floor((x + hw) / 250); ix++) for (let iz = Math.floor((z - hd) / 250); iz <= Math.floor((z + hd) / 250); iz++) { const k = ix + ',' + iz; let a = K.get(k); if (!a) K.set(k, a = []); a.push([x - hw, x + hw, z - hd, z + hd, h]); }
    }
    kerbAt(x, z) { const a = this.kerbs && this.kerbs.get(Math.floor(x / 250) + ',' + Math.floor(z / 250)); if (a) for (let i = 0; i < a.length; i++) if (x > a[i][0] && x < a[i][1] && z > a[i][2] && z < a[i][3]) return a[i][4]; return 0; }

    // something solid that no blast, crash or falling tower can hurt; it draws itself
    addShielded(o) {
      const b = Object.assign({ mesh: null, bm: null, rg: null, top: o.h, vol: 0, hp: Infinity, maxHp: Infinity, alive: true, scorched: false, value: 0, kind: 'bld', shield: true }, o);
      for (let ix = Math.floor((b.x - b.hw) / 250); ix <= Math.floor((b.x + b.hw) / 250); ix++) for (let iz = Math.floor((b.z - b.hd) / 250); iz <= Math.floor((b.z + b.hd) / 250); iz++) {
        const k = ix + ',' + iz; let a = this.grid.get(k); if (!a) this.grid.set(k, a = []); a.push(b);
      }
      return b;
    }

    // Buildings are merged into one mesh per 700 m cell (two, in fact: the bulk, and a layer of small parts that is only
    // drawn up close), so a city costs a few dozen draw calls instead of thousands. A building keeps its vertex range and is
    // lifted out into a mesh of its own the moment it has to move.
    _batch() {
      const pend = this._pend || []; this._pend = []; this._batched = true; if (!pend.length) return;
      const CS = 700, groups = new Map(); this.fineBatches = this.fineBatches || [];
      pend.forEach((e) => { const k = e.b.par.uuid + '|' + Math.floor(e.b.ox0 / CS) + ',' + Math.floor(e.b.oz0 / CS); let a = groups.get(k); if (!a) groups.set(k, a = []); a.push(e); });
      groups.forEach((list) => {
        let cx = 0, cz = 0; list.forEach((e) => { cx += e.b.ox0; cz += e.b.oz0; }); cx = Math.round(cx / list.length); cz = Math.round(cz / list.length);
        const mk = (k) => {
          const src = (gb) => (k === 1 ? gb.F : k === 2 ? gb.M : gb); let nv = 0; list.forEach((e) => { nv += src(e.gb).p.length / 3; }); if (!nv) return null;
          const P = new Float32Array(nv * 3), Nn = new Int8Array(nv * 3), Cc = new Uint16Array(nv * 3), U = new Float32Array(nv * 2), Fc = new Float32Array(nv * 4); let o = 0;
          list.forEach((e) => {
            const a = src(e.gb), n = a.p.length / 3, b = e.b, dx = b.ox0 - cx, dz = b.oz0 - cz;
            (b.rg || (b.rg = [null, null, null]))[k] = [o, n];
            for (let i = 0; i < n; i++) {
              const j = (o + i) * 3;
              P[j] = a.p[i * 3] + dx; P[j + 1] = a.p[i * 3 + 1] + b.oy0; P[j + 2] = a.p[i * 3 + 2] + dz;
              Nn[j] = Math.round(a.n[i * 3] * 127); Nn[j + 1] = Math.round(a.n[i * 3 + 1] * 127); Nn[j + 2] = Math.round(a.n[i * 3 + 2] * 127);
              Cc[j] = Math.min(65535, a.c[i * 3] * 65535); Cc[j + 1] = Math.min(65535, a.c[i * 3 + 1] * 65535); Cc[j + 2] = Math.min(65535, a.c[i * 3 + 2] * 65535);
            }
            U.set(a.u, o * 2); Fc.set(a.f, o * 4); o += n;
          });
          const g = new T.BufferGeometry();
          g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nn, 3, true)); g.setAttribute('color', new T.BufferAttribute(Cc, 3, true));
          g.setAttribute('fuv', new T.BufferAttribute(U, 2)); g.setAttribute('facade', new T.BufferAttribute(Fc, 4)); g.computeBoundingSphere();
          const m = new T.Mesh(g, this.cityMat); m.position.set(cx, 0, cz); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); if (k !== 1) m.layers.enable(2); list[0].b.par.add(m);
          return m;
        };
        const bm = [mk(0), mk(1), mk(2)];
        list.forEach((e) => { e.b.bm = bm; e.b.bx = cx; e.b.bz = cz; });
        [1, 2].forEach((k) => { if (bm[k]) { const bs = bm[k].geometry.boundingSphere; this.fineBatches.push({ m: bm[k], x: cx + bs.center.x, y: bs.center.y, z: cz + bs.center.z, r: bs.radius, far: k === 1 ? 4200 : 10000 }); } });
      });
    }
    // lift a building out of its batch into a mesh of its own, so it can be moved
    _detach(b) {
      if (b.mesh) return b.mesh;
      const g = new T.BufferGeometry(), parts = b.bm ? [0, 1, 2].filter((k) => b.bm[k] && b.rg[k] && b.rg[k][1] > 0) : [];
      if (parts.length) {
        let total = 0; parts.forEach((k) => { total += b.rg[k][1]; });
        ['position', 'normal', 'color', 'fuv', 'facade'].forEach((nm) => {
          const a0 = b.bm[parts[0]].geometry.attributes[nm], sz = a0.itemSize, arr = new a0.array.constructor(total * sz); let o = 0;
          parts.forEach((k) => { const a = b.bm[k].geometry.attributes[nm], s0 = b.rg[k][0], n = b.rg[k][1]; arr.set(a.array.subarray(s0 * sz, (s0 + n) * sz), o); o += n * sz; });
          g.setAttribute(nm, new T.BufferAttribute(arr, sz, a0.normalized));
        });
        const pa = g.attributes.position.array, dx = b.bx - b.ox0, dz = b.bz - b.oz0;
        for (let i = 0; i < pa.length; i += 3) { pa[i] += dx; pa[i + 1] -= b.oy0; pa[i + 2] += dz; }
        parts.forEach((k) => { const a = b.bm[k].geometry.attributes.position, s0 = b.rg[k][0] * 3, n = b.rg[k][1] * 3; a.array.fill(0, s0, s0 + n); a.addUpdateRange(s0, n); a.needsUpdate = true; });
      } else g.setAttribute('position', new T.BufferAttribute(new Float32Array(9), 3));
      g.computeBoundingSphere();
      const mat = makeCityMaterial(this.cityMat.envMap); mat.userData.own = { uOrg: { value: new T.Vector3(b.ox0, b.oy0, b.oz0) }, uMv: { value: 1 }, uLv: { value: 0 }, uCr: { value: 0 } };
      const m = new T.Mesh(g, mat); m.layers.enable(2); m.position.set(b.ox0, b.oy0, b.oz0); m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix();
      (b.par || this.scene).add(m); b.mesh = m; b.bm = null;
      return m;
    }

    forNear(x, z, r, fn) {
      const c0x = Math.floor((x - r) / 250), c1x = Math.floor((x + r) / 250), c0z = Math.floor((z - r) / 250), c1z = Math.floor((z + r) / 250);
      this._stamp = (this._stamp || 0) + 1;
      for (let ix = c0x; ix <= c1x; ix++) for (let iz = c0z; iz <= c1z; iz++) {
        const a = this.grid.get(ix + ',' + iz); if (!a) continue;
        for (let i = 0; i < a.length; i++) { const b = a[i]; if (b._s === this._stamp) continue; b._s = this._stamp; fn(b); }
      }
    }

    collide(p, r) {
      let hit = null;
      this.forNear(p.x, p.z, r, (b) => {
        if (hit || !b.alive) return;
        if (Math.abs(p.x - b.x) < b.hw + r && Math.abs(p.z - b.z) < b.hd + r && p.y < b.h + r) hit = b;
      });
      return hit;
    }

    nearestClearance(p) {
      let best = 1e9;
      this.forNear(p.x, p.z, 120, (b) => {
        if (!b.alive) return;
        const dx = Math.max(Math.abs(p.x - b.x) - b.hw, 0), dz = Math.max(Math.abs(p.z - b.z) - b.hd, 0), dy = Math.max(p.y - b.h, 0);
        const d = Math.hypot(dx, dz, dy); if (d < best) best = d;
      });
      return best;
    }

    // record a wound: R = how far glass is broken, heat = glowing embers, hole = radius of wall torn away
    addHit(p, R, heat, hole) {
      this.hits.push({ x: p.x, y: p.y, z: p.z, R, t: this.now, heat: heat || 0, hole: hole || 0 }); if (this.hits.length > 220) this.hits.shift(); this.hitT = 0;
    }
    _hitUniforms(cam) { // the shader gets the ones that show most from here
      const H = this.hits; let L = H; if (H.length > HITS) { H.forEach((h) => { h.k = h.R / (Math.hypot(h.x - cam.x, h.y - cam.y, h.z - cam.z) + 20); }); L = H.slice().sort((a, b) => b.k - a.k).slice(0, HITS); }
      L.forEach((h, i) => { HU.uHit.value[i].set(h.x, h.y, h.z, h.R); HU.uHitT.value[i].set(h.t, h.heat, Math.max(h.hole, 0.01), 0); }); HU.uHitN.value = L.length;
    }
    // where a weapon struck a building: the outward normal of the face it met
    wallAt(p) {
      const b = this.collide(p, 2.5); if (!b) return null; const dx = (p.x - b.x) / b.hw, dz = (p.z - b.z) / b.hd, up = p.y - b.h;
      if (up > -2) return { b, x: 0, y: 1, z: 0 };
      const ex = b.hw - Math.abs(p.x - b.x), ez = b.hd - Math.abs(p.z - b.z); return ex < ez ? { b, x: Math.sign(dx) || 1, y: 0, z: 0 } : { b, x: 0, y: 0, z: Math.sign(dz) || 1 };
    }
    // the windowed triangles of a building, in world coordinates, for throwing glass off exactly where it was
    _panes(b) {
      if (b.panes) return b.panes; const tri = [], col = [], area = []; let sum = 0;
      const take = (g, s0, n, ox, oy, oz) => { const P = g.attributes.position, C = g.attributes.color, F = g.attributes.facade; if (!F) return;
        for (let i = s0; i < s0 + n; i += 3) { if (F.array[i * 4 + 2] < 0.5) continue; const q = []; for (let k = 0; k < 3; k++) q.push(P.getX(i + k) + ox, P.getY(i + k) + oy, P.getZ(i + k) + oz);
          const ux = q[3] - q[0], uy = q[4] - q[1], uz = q[5] - q[2], vx = q[6] - q[0], vy = q[7] - q[1], vz = q[8] - q[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 0.5) continue;
          sum += l / 2; area.push(sum); tri.push(q.concat([nx / l, ny / l, nz / l])); col.push([C.getX(i), C.getY(i), C.getZ(i)]); } };
      if (b.mesh) take(b.mesh.geometry, 0, b.mesh.geometry.attributes.position.count, b.ox0, b.oy0, b.oz0);
      else if (b.bm) [0, 2].forEach((k) => { if (b.bm[k] && b.rg[k] && b.rg[k][1]) take(b.bm[k].geometry, b.rg[k][0], b.rg[k][1], b.bx, 0, b.bz); });
      return (b.panes = { tri, col, area, sum });
    }
    _shed(b, tries, fn) {
      const w = this._panes(b); if (!w.sum) return;
      for (let i = 0; i < tries; i++) { const a = Math.random() * w.sum; let lo = 0, hi = w.area.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (w.area[m] < a) lo = m + 1; else hi = m; }
        const t = w.tri[lo]; let u = Math.random(), v = Math.random(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const o = 1 - u - v;
        if (fn(t[0] * o + t[3] * u + t[6] * v, t[1] * o + t[4] * u + t[7] * v, t[2] * o + t[5] * u + t[8] * v, t[9], t[10], t[11], w.col[lo]) === false) return; }
    }
    // glass bursting off every facade within R of p, as the pressure wave reaches it
    shatter(p, R, amount) {
      const fx = G.fx; if (!fx) return; const q = clamp(fx.quality || 1, 0.35, 1.5) * (amount || 1); let left = Math.round(2600 * q); const near = [];
      this.forNear(p.x, p.z, R, (b) => { if (b.shield) return; const d = Math.hypot(Math.max(Math.abs(p.x - b.x) - b.hw, 0), Math.max(p.y - b.h, 0), Math.max(Math.abs(p.z - b.z) - b.hd, 0)); if (d < R && (b.alive || b.falling)) near.push([d, b]); });
      near.sort((a, b) => a[0] - b[0]); if (near.length > 40) near.length = 40;
      near.forEach((e) => { const b = e[1], want = Math.min(left, Math.round(R * R * 0.32 * q * (1 - e[0] / R))); let got = 0; if (want < 1) return;
        this._shed(b, want * 7, (x, y, z, nx, ny, nz, c) => { const d = Math.hypot(x - p.x, y - p.y, z - p.z); if (d > R || Math.random() > 1.15 - d / R) return; const k = 1 - d / R, s = 4 + 24 * k * Math.random(), ix = (x - p.x) / (d + 1), iy = (y - p.y) / (d + 1), iz = (z - p.z) / (d + 1);
          fx.glass.spawn(x + nx * 0.3, y, z + nz * 0.3, nx * s + ix * s * 0.7 + (Math.random() - 0.5) * 5, iy * s * 0.6 + (Math.random() - 0.3) * 6, nz * s + iz * s * 0.7 + (Math.random() - 0.5) * 5, 0.35 + Math.random() * Math.random() * 1.7, 0.3, c, d / 340 + Math.random() * 0.12, 10); return ++got < want ? undefined : false; });
        left -= got; });
    }

    // apply blast; returns stats. delayFn(dist) -> seconds before collapse starts
    blast(p, radius, power, delayFn, noTopple) {
      const out = { money: 0, destroyed: 0, damaged: 0, names: [], penalty: 0 };
      if (!noTopple) { const near = this.collide(p, radius * 0.5); this.addHit(p, radius * (power > 100 ? 1.05 : 1.25), power > 100 ? 0.2 : 1, near || power < 100 ? Math.min(radius * 0.17, 17) : 0.01); this.shatter(p, radius * 1.2, power > 100 ? 1.6 : 1); }
      this.forNear(p.x, p.z, radius + 200, (b) => {
        if (!b.alive) return;
        const dx = Math.max(Math.abs(p.x - b.x) - b.hw, 0), dz = Math.max(Math.abs(p.z - b.z) - b.hd, 0), dy = Math.max(p.y - b.h, 0);
        const d = Math.hypot(dx, dz, dy);
        if (d > radius) return;
        if (b.shield) { out.shield = b.name; return; }
        const f = 1 - d / radius;
        b.hp -= power * 4 * f * f;
        if (b.hp <= 0) {
          this.destroy(b, delayFn ? delayFn(d) : Math.random() * 0.4, power > 100 || noTopple ? null : p);
          if (b.airport) out.penalty += 20000; else { out.money += b.value; out.destroyed++; if (b.name) out.names.push(b.name); }
        } else {
          if (!b.scorched) { this.scorch(b, p); if (!b.airport) { out.money += Math.round(b.value * 0.1); out.damaged++; } }
        }
      });
      return out;
    }

    // a building that was hurt but stands: its wounds are drawn by the facade shader, this adds the fire in them
    scorch(b, p) {
      b.scorched = true; if (!G.fx) return;
      const x = p ? clamp(p.x, b.x - b.hw, b.x + b.hw) : b.x, z = p ? clamp(p.z, b.z - b.hd, b.z + b.hd) : b.z, y = p ? clamp(p.y, 2, b.top * 0.92) : b.top * 0.7;
      if (p && Math.hypot(x - p.x, y - p.y, z - p.z) > 22) return; // only broken windows at that distance
      const ox = p ? Math.sign(p.x - b.x) * (Math.abs(p.x - b.x) > b.hw - 3 ? 1 : 0) : 0, oz = p ? Math.sign(p.z - b.z) * (Math.abs(p.z - b.z) > b.hd - 3 ? 1 : 0) : 0;
      G.fx.addEmitter({ x: x + ox * 1.5, y, z: z + oz * 1.5, size: clamp(4 + b.hw * 0.14, 5, 11), life: 70, fire: 45, vx: ox * 2.5, vz: oz * 2.5 });
    }

    // from: blast position; tall slender buildings hit off-centre may topple away from it
    destroy(b, delay, from) {
      if (!b.alive || b.shield) return;
      b.alive = false; b.falling = true; this._panes(b); this._detach(b);
      if (!b.airport) this.destroyedCount++;
      if (b.kind === 'sam' && b.sam) b.sam.alive = false;
      const c = { b, t: -delay, dust: 0, deb: 0, mode: 'pancake' };
      const wide = Math.max(b.hw, b.hd) * 2;
      if (from && b.top > 55 && b.top / wide > 1.5 && Math.random() < 0.55) {
        let dx = b.x - from.x, dz = b.z - from.z; const l = Math.hypot(dx, dz);
        if (l < 2) { const a = Math.random() * 6.283; dx = Math.cos(a); dz = Math.sin(a); } else { dx /= l; dz /= l; }
        c.mode = 'topple'; c.dx = dx; c.dz = dz; c.th = 0.04; c.om = 0.05;
        const sup = Math.abs(dx) * b.hw + Math.abs(dz) * b.hd;
        c.px = b.x + dx * sup; c.pz = b.z + dz * sup;
      } else c.dur = clamp(Math.sqrt(2 * b.top / 5.2), 1.3, 11.5); // resisted free fall
      this.collapsing.push(c);
      this._mapKill(b);
    }

    update(dt, cam) {
      const fx = G.fx;
      if (this.seaU) this.seaU.time.value += dt;
      this.devhouse.update(dt, cam);
      this.now += dt; HU.uNow.value = this.now; if (cam && (this.hitT -= dt) <= 0) { this.hitT = 0.4; this._hitUniforms(cam); }
      if (this.collapsing.length) this.farDirty = true;
      // level of detail: lodK is how many screen pixels a metre covers relative to a 1080p screen at the normal field of view,
      // so every cut-off below sits where the object has shrunk to well under a pixel, whatever the resolution or zoom
      const lod = clamp(this.lodK || 1, 0.75, 4), full = this.cullDist || 46000;
      TR.U.uCloudT.value = this.now; if (cam) this.trees.update(cam); if (cam) G.cullParked(this, cam, lod);
      if (cam && this.treeChunks) { const td = full * 0.55 + 9000, y2 = cam.y * cam.y; for (let i = 0; i < this.treeChunks.length; i++) { const t = this.treeChunks[i], dx = cam.x - t.x, dz = cam.z - t.z;
        if (t.far) { const lim = Math.min(t.far * lod, full) + t.pad; t.im.visible = dx * dx + dz * dz + y2 < lim * lim; } else t.im.visible = Math.abs(dx) < td && Math.abs(dz) < td && cam.y < 60000; } }
      if (cam && this.fineBatches) { for (let i = 0; i < this.fineBatches.length; i++) { const t = this.fineBatches[i], dx = cam.x - t.x, dy = cam.y - t.y, dz = cam.z - t.z, lim = t.far * lod + t.r; t.m.visible = dx * dx + dy * dy + dz * dz < lim * lim; } }
      if (this.spinners) for (let i = 0; i < this.spinners.length; i++) this.spinners[i].m.rotation.y += this.spinners[i].sp * dt;
      if (this.rotors) for (let i = 0; i < this.rotors.length; i++) this.rotors[i].m.rotation.z += this.rotors[i].sp * dt;
      if (cam) for (let i = 0; i < this.cityGroups.length; i++) { const g = this.cityGroups[i]; g.group.visible = Math.hypot(cam.x - g.x, cam.z - g.z) < (this.cullDist || 46000) + g.r; }
      for (let i = this.collapsing.length - 1; i >= 0; i--) {
        const c = this.collapsing[i], b = c.b, m = b.mesh;
        c.t += dt;
        if (c.t < 0) continue;
        const own = m.material.userData.own;
        if (!c.started) { c.started = true; m.matrixAutoUpdate = true; if (fx) { this._burst(b, c); fx.collapseStart(b); fx.debris(b.x, Math.min(b.top * 0.6, 60), b.z, 6, 14, clamp(b.hw * 0.12, 1.2, 4)); } }
        let done = false;
        c.dust -= dt; c.deb -= dt; own.uLv.value = Math.min(1, c.t / (c.dur ? c.dur * 0.55 : 2.2) + 0.12); own.uCr.value = clamp((c.dur ? c.t / c.dur : c.th / 1.53) - 0.25, 0, 1) * 0.5;
        if (c.mode === 'topple') {
          c.om += 1.5 * 9.81 / b.top * Math.sin(c.th) * dt * 1.5; c.th += c.om * dt;
          const th = Math.min(c.th, 1.53), sink = b.top * 0.12 * (th / 1.53) * (th / 1.53);
          _ax.set(c.dz, 0, -c.dx); _q.setFromAxisAngle(_ax, th);
          _v.set(b.ox0 - c.px, 0, b.oz0 - c.pz).applyQuaternion(_q);
          m.position.set(c.px + _v.x, _v.y - sink, c.pz + _v.z); m.quaternion.copy(_q);
          if (c.dust <= 0 && fx) { c.dust = 0.15; fx.collapseDust(b, 0.2); }
          if (c.deb <= 0 && fx && th > 0.3) { c.deb = 0.25; const s = Math.sin(th) * b.top * Math.random(); fx.debris(c.px + c.dx * s, Math.cos(th) * b.top * 0.6, c.pz + c.dz * s, 2, 8, clamp(b.hw * 0.1, 1, 3)); }
          if (c.th >= 1.53) {
            done = true;
            const out = { money: 0, destroyed: 0, damaged: 0, names: [], penalty: 0 };
            for (let sdist = b.hw + 25; sdist < b.top; sdist += 45) {
              const r = this.blast({ x: c.px + c.dx * sdist, y: 4, z: c.pz + c.dz * sdist }, 32, 1.1, null, true);
              out.money += r.money; out.destroyed += r.destroyed; out.damaged += r.damaged;
            }
            if (fx) fx.toppleImpact(c.px, c.pz, c.dx, c.dz, b.top, Math.max(b.hw, b.hd));
            if (G.onCrush && out.money) G.onCrush(out);
            this._rubble(b, c);
          }
        } else {
          const k = c.t / c.dur;
          m.position.set(b.ox0 + Math.sin(c.t * 37) * 0.35, -b.top * k * k, b.oz0 + Math.cos(c.t * 29) * 0.35);
          m.rotation.z = (c.tilt || (c.tilt = (Math.random() - 0.5) * 0.14)) * k * k; m.rotation.x = (c.tilt2 || (c.tilt2 = (Math.random() - 0.5) * 0.1)) * k * k;
          if (c.dust <= 0 && fx) { c.dust = 0.1; fx.collapseDust(b, k); }
          if (c.deb <= 0 && fx && b.top > 25) { c.deb = 0.3; const a = Math.random() * 6.283; fx.debris(b.x + Math.cos(a) * b.hw, b.top * (1 - k * k) * Math.random(), b.z + Math.sin(a) * b.hd, 2, 9 + b.top * 0.03, clamp(b.hw * 0.1, 1, 3.2)); }
          if (k >= 1) { done = true; if (fx) fx.collapseEnd(b); this._rubble(b); }
        }
        if (done) {
          if (m.parent) m.parent.remove(m); m.geometry.dispose(); m.material.dispose(); b.falling = false; b.panes = null;
          if (fx) fx.addEmitter({ x: b.x, y: 3, z: b.z, size: clamp(10 + b.hw * 0.6, 12, 60), life: 70 + Math.random() * 60, fire: 25 });
          this.collapsing.splice(i, 1);
        }
      }
    }

    // all the glass still in a building that has begun to fall, let go floor by floor as it drops
    _burst(b, c) {
      const fx = G.fx, q = clamp(fx.quality || 1, 0.35, 1.4), n = Math.round(clamp(this._panes(b).sum * 0.16, 60, 2400) * q), topple = c.mode === 'topple', dur = c.dur || 3; let i = 0;
      this._shed(b, n, (x, y, z, nx, ny, nz, col) => { const t = Math.pow(Math.random(), 1.4) * dur * 0.75, k = t / dur, yy = topple ? y : y - b.top * k * k; if (yy < 1) return; const s = 3 + Math.random() * 13, l = topple ? Math.min(1, y / b.top) * t * 6 : 0; i++;
        fx.glass.spawn(x + nx * 0.4 + (topple ? c.dx * l * t : 0), yy, z + nz * 0.4 + (topple ? c.dz * l * t : 0), nx * s + (Math.random() - 0.5) * 5 + (topple ? c.dx * l * 2 : 0), topple ? 0 : -9 * k * Math.random(), nz * s + (Math.random() - 0.5) * 5 + (topple ? c.dz * l * 2 : 0), 0.4 + Math.random() * Math.random() * 2, 0.3, col, t, 9); });
    }

    _rubble(b, c) {
      if (!this.rubbleGeo) { // a heap of broken slabs, beams and bent steel, unit-sized
        const r = G.rng(5), P = [], q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), col = [], bx = new T.BoxGeometry(1, 1, 1).toNonIndexed(), bp = bx.attributes.position;
        for (let i = 0; i < 230; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 1.02, hh = Math.max(0, 1 - d * d) * r(), k = r(), S = k < 0.55 ? [0.1 + r() * 0.24, 0.1, 0.1 + r() * 0.2] : k < 0.85 ? [0.04, 0.12, 0.3 + r() * 0.3] : [0.012, 0.05, 0.5 + r() * 0.3], g = k < 0.85 ? 0.16 + r() * 0.2 : 0.07; e.set((r() - 0.5) * 1.1, r() * 6.28, (r() - 0.5) * 1.1); q.setFromEuler(e);
          for (let j = 0; j < bp.count; j++) { v.fromBufferAttribute(bp, j); v.set(v.x * S[0], v.y * S[1], v.z * S[2]).applyQuaternion(q); P.push(v.x + Math.cos(a) * d, v.y + hh * 0.9, v.z + Math.sin(a) * d); col.push(g, g * 0.96, g * 0.9); } }
        const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = Math.max(0, p.getY(i)), z = p.getZ(i), n = 0.8 + 0.3 * Math.sin(x * 9 + z * 7); P.push(x * 0.97 * n, y * 0.62 * n - 0.02, z * 0.97 * n); col.push(0.13, 0.125, 0.115); } // the packed core
        const out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(P, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3)); out.computeVertexNormals(); this.rubbleGeo = out;
        this.rubbleMat = G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true }));
      }
      const m = new T.Mesh(this.rubbleGeo, this.rubbleMat);
      if (c) { // toppled: a long ridge of rubble where the tower fell
        m.position.set(c.px + c.dx * b.top * 0.48, 0, c.pz + c.dz * b.top * 0.48);
        m.scale.set(b.top * 0.55, clamp(Math.max(b.hw, b.hd) * 0.6, 4, 20), Math.max(b.hw, b.hd) * 1.3); m.rotation.y = -Math.atan2(c.dz, c.dx);
      } else { m.position.set(b.x, 0, b.z); m.scale.set(b.hw * 1.2, clamp(b.top * 0.1, 3, 22), b.hd * 1.2); m.rotation.y = (Math.random() - 0.5) * 0.4; }
      m.matrixAutoUpdate = false; m.updateMatrix(); m.receiveShadow = true; m.layers.enable(2);
      (b.par || this.scene).add(m);
      for (let i = 0; i < 3 && G.fx; i++) { const a = Math.random() * 6.283; G.fx.addEmitter({ x: b.x + Math.cos(a) * b.hw * 0.6, y: 4, z: b.z + Math.sin(a) * b.hd * 0.6, size: 4 + Math.random() * 3, life: 50 + Math.random() * 40, fire: 40 }); }
    }

    addCityGroup(c, group) { this.scene.add(group); this.cityGroups.push({ x: c.x, z: c.z, r: c.r, group }); }

    // highway ribbons laid over the terrain between the cities (bridges where they cross water)
    _roads() {
      const rc = document.createElement('canvas'); rc.width = 64; rc.height = 128; const rx = rc.getContext('2d');
      rx.fillStyle = '#27292c'; rx.fillRect(0, 0, 64, 128);
      for (let i = 0; i < 500; i++) { const v = 32 + Math.floor(Math.random() * 22); rx.fillStyle = `rgba(${v},${v},${v},0.5)`; rx.fillRect(Math.random() * 64, Math.random() * 128, 2, 3); }
      rx.fillStyle = '#e6e6e0'; rx.fillRect(4, 0, 2, 128); rx.fillRect(58, 0, 2, 128);
      rx.fillStyle = '#e0b020'; rx.fillRect(31, 0, 2, 128);
      rx.fillStyle = '#dcdcd6'; rx.fillRect(17, 0, 1.5, 60); rx.fillRect(45, 0, 1.5, 60);
      const tex = new T.CanvasTexture(rc); tex.wrapT = T.RepeatWrapping; tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 16;
      const pos = [], uv = [], idx = []; let vi = 0;
      (this.roadPaths || []).forEach((pts) => {
        let run = 0, prevOK = false;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i], q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(i - 1, 0)];
          let dx = q.x - o.x, dz = q.z - o.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
          const y = Math.max(p.y, SEA + 5) + (Math.abs(p.y) < 0.02 ? 0.45 : 1.6);
          const blocked = CITIES.some((c) => Math.abs(p.x - c.x) < c.r + 300 && Math.abs(p.z - c.z) < c.r + 300 && G.cityDn(c, p.x, p.z) < 1.03) || AIRPORTS.some((a) => Math.abs(p.x - a.x) < 820 && Math.abs(p.z - a.z) < 2000);
          if (i) run += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
          pos.push(p.x - dz * 13, y, p.z + dx * 13, p.x + dz * 13, y, p.z - dx * 13); uv.push(0, run / 40, 1, run / 40);
          if (i && !blocked && prevOK) idx.push(vi - 2, vi - 1, vi, vi - 1, vi + 1, vi);
          prevOK = !blocked; vi += 2;
        }
      });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: 0.9, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m);
    }

    // everything that is a point of light at night
    _nightLamps() {
      const r = G.rng(77), Q = this.lamps;
      CITIES.forEach((c) => { const R = Math.max(c.r, c.rz || 0) + 200, st = c.r > 2500 ? 105 : 84; for (let x = c.x - R; x < c.x + R; x += st) for (let z = c.z - R; z < c.z + R; z += st) { if (G.cityDn(c, x, z) > 1) continue; const w = r(), cool = w > 0.7; Q.push([x + r.range(-9, 9), 8.5, z + r.range(-9, 9), 1, cool ? 0.86 : 0.6, cool ? 0.7 : 0.26, 0.75 + 0.5 * r(), 0]); } });
      this.buildings.forEach((b) => { if (b.top > 110 && b.hw < 90) Q.push([b.x, b.top + 1.5, b.z, 1, 0.06, 0.03, 1.1, 0]); }); // warning lights for aircraft
      const blocked = (p) => CITIES.some((c) => Math.abs(p.x - c.x) < c.r + 300 && Math.abs(p.z - c.z) < c.r + 300 && G.cityDn(c, p.x, p.z) < 1.03) || AIRPORTS.some((a) => Math.abs(p.x - a.x) < 820 && Math.abs(p.z - a.z) < 2000);
      const y = (p) => Math.max(p.y, SEA + 5) + 2.6;
      (this.roadPaths || []).forEach((pts) => { const ph = [r(), r()]; for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if (blocked(a) || blocked(b)) continue; const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / l * 6, nz = (b.x - a.x) / l * 6;
        if (i % 3 < 2) Q.push([a.x + nx, y(a), a.z + nz, 1, 0.95, 0.82, 1, 0, [b.x + nx, y(b), b.z + nz], ph[0]]); if (i % 4) Q.push([b.x - nx, y(b), b.z - nz, 1, 0.95, 0.82, 1, 0, [a.x - nx, y(a), a.z - nz], ph[1]]); } });
      this.lampMesh = G.Sky.makeLamps(Q); this.scene.add(this.lampMesh); this.lamps = null;
    }

    // ground kept clear of trees and farms: airports, the space center, roads and their verges
    _keepOff(x, z) {
      if (this.roadDist[Math.round((z + HALF) / CELL) * (N + 1) + Math.round((x + HALF) / CELL)] < 75) return true;
      for (let i = 0; i < AIRPORTS.length; i++) { const a = AIRPORTS[i]; if ((Math.abs(x - a.x) < 320 && Math.abs(z - a.z) < 3400) || (x > a.x && x < a.x + 760 && Math.abs(z - a.z) < 900)) return true; }
      return Math.hypot(x - PAD.x, z - PAD.z) < 1200;
    }
    // Trees are planted around the camera as it moves, from the same forest map that colours the ground. Woods beyond their
    // reach are carried by the canopy pattern on the ground, so forests look full at any distance.
    _trees() {
      const r = G.rng(99), CS = this.coverN;
      const plant = (x, z, rnd) => {
        const jx = x + (rnd() - 0.5) * 150, jz = z + (rnd() - 0.5) * 150, LD = G.Lands, home = Math.abs(jx) < HALF && Math.abs(jz) < HALF && Math.abs(x) < HALF && Math.abs(z) < HALF, S = home ? SIZE : LD.FS, cv = home ? this.cover : LD.cover, i = (jx / S + 0.5) * CS | 0, j = (jz / S + 0.5) * CS | 0; if (i < 0 || j < 0 || i >= CS || j >= CS) return null;
        const k = (j * CS + i) * 4, fo = cv[k] / 255, cold = home ? 0 : cv[k + 1] / 255, fa = home ? cv[k + 1] / 255 : 0, des = cv[k + 2] / 255, t = rnd();
        if (des > 0.6 || t > (fo > 0.35 ? 0.35 + fo : 0.045 + 0.02 * fa) * (1 - des)) return null;
        const h = this.rawHeight(x, z); if (h < -0.6 || h > 1350 - cold * 1500 || (home && this._keepOff(x, z)) || this.surfaceAt(x, z) !== 'grass') return null;
        const con = h > 420 - cold * 900 || vnoise(x / 6000 + 2, z / 6000) > 0.56 ? 0 : 1, wood = fo > 0.35, size = wood ? 27 + rnd() * 12 : 11 + rnd() * 8;
        return [size * (h > 1000 ? 0.75 : 1), (wood ? 0 : 4) + con + (rnd() < 0.5 ? 2 : 0)];
      };
      this.trees = new TR.Trees(this.scene, (x, z) => this.groundHeight(x, z), plant, this.parkTrees || []); this.treeChunks = [];
      const merge = (parts) => { // parts: [geometry, x, y, z, sx, sy, sz]
        const pos = [], nor = [], v = new T.Vector3();
        parts.forEach((p) => { const gg = p[0].index ? p[0].toNonIndexed() : p[0], a = gg.attributes.position, n = gg.attributes.normal;
          for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); pos.push(v.x * p[4] + p[1], v.y * p[5] + p[2], v.z * p[6] + p[3]); v.fromBufferAttribute(n, i); nor.push(v.x, v.y, v.z); } });
        const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return bg;
      };
      const d = new T.Object3D(), c = new T.Color();
      // farmsteads scattered through the fields
      const barn = merge([[new T.BoxGeometry(1, 1, 1), 0, 2.5, 0, 9, 5, 15], [new T.ConeGeometry(1, 1, 4, 1), 0, 6.6, 0, 7.6, 3.2, 12.6], [new T.BoxGeometry(1, 1, 1), 9, 2, 3, 6, 4, 7], [new T.CylinderGeometry(1, 1, 1, 8), -8, 5, -4, 2.2, 10, 2.2]]);
      const farms = [];
      for (let i = 0; i < 9000 && farms.length < 1400; i++) {
        const x = r.range(-70000, 6500), z = r.range(-60000, 20000);
        if (farmF(x, z, forestF(x, z)) < 0.6 || this.surfaceAt(x, z) !== 'grass' || this.rawHeight(x, z) < -0.2 || this._keepOff(x, z)) continue;
        if (AIRPORTS.some((a) => Math.abs(x - a.x) < 800 && Math.abs(z - a.z) < 3600)) continue;
        farms.push([x, z]); if (farms.length % 3) this.lamps.push([x + 6, this.rawHeight(x, z) + 4, z + 6, 1, 0.72, 0.4, 0.7, 0]);
      }
      const fim = new T.InstancedMesh(barn, new T.MeshLambertMaterial(), farms.length), cols = [0x8a3a2c, 0xd8d2c0, 0x6e5a48, 0xa8a49a, 0x7a3428];
      farms.forEach((p, i) => { d.position.set(p[0], this.rawHeight(p[0], p[1]), p[1]); d.scale.setScalar(r.range(0.9, 1.5)); d.rotation.y = r() * 6.28; d.updateMatrix(); fim.setMatrixAt(i, d.matrix); fim.setColorAt(i, c.set(cols[i % cols.length])); });
      fim.frustumCulled = false; this.scene.add(fim);
    }

    // ---------- scenery that fills the open country: villages and pylons along the highways, sprawl round the cities,
    // olive and palm groves, irrigated fields, greenhouses, desert rocks and mesas, Bedouin camps, wind and solar farms.
    // All instanced and non-colliding, bucketed into chunks so distant ones are skipped.
    _scenery() {
      const r = G.rng(4242), d = new T.Object3D(), col = new T.Color(), v = new T.Vector3(), self = this;
      const merge = (parts) => { // parts: [geometry, x, y, z, sx, sy, sz, colour, ry]
        const pos = [], nor = [], cl = [], e = new T.Euler(), q = new T.Quaternion(), m = new T.Matrix4(), nm = new T.Matrix3(), c = new T.Color();
        parts.forEach((p) => {
          const gg = p[0].index ? p[0].toNonIndexed() : p[0], a = gg.attributes.position, n = gg.attributes.normal;
          m.compose(new T.Vector3(p[1], p[2], p[3]), q.setFromEuler(e.set(0, p[8] || 0, 0)), new T.Vector3(p[4], p[5], p[6])); nm.getNormalMatrix(m); c.set(p[7] === undefined ? 0xffffff : p[7]);
          for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z); cl.push(c.r, c.g, c.b); }
        });
        const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); bg.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); return bg;
      };
      const mat = new T.MeshLambertMaterial({ vertexColors: true }), flatMat = new T.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const lists = new Map();
      // item: [x, y, z, sx, sy, sz, ry, colour]
      const put = (key, x, y, z, sx, sy, sz, ry, hex) => { let a = lists.get(key); if (!a) lists.set(key, a = []); a.push([x, y, z, sx, sy, sz, ry, hex]); };
      const nearAp = (x, z, pad) => AIRPORTS.some((a) => Math.abs(x - a.x) < 900 + (pad || 0) && Math.abs(z - a.z) < 3700 + (pad || 0)) || Math.hypot(x - PAD.x, z - PAD.z) < 1500;
      const ok = (x, z, flat) => {
        const h = self.rawHeight(x, z); if (h < -0.2 || h > 1400) return -1;
        if (self.surfaceAt(x, z) !== 'grass' || nearAp(x, z)) return -1;
        if (flat && (Math.abs(self.rawHeight(x + 30, z) - h) > flat || Math.abs(self.rawHeight(x, z + 30) - h) > flat)) return -1;
        return h;
      };
      const B = new T.BoxGeometry(1, 1, 1), CY = new T.CylinderGeometry(1, 1, 1, 8), CN4 = new T.ConeGeometry(1, 1, 4, 1), CN = new T.ConeGeometry(1, 1, 8, 1), ICO = new T.IcosahedronGeometry(1, 0), SPH = new T.SphereGeometry(1, 8, 6);
      const HC = new T.CylinderGeometry(1, 1, 1, 10, 1, false, Math.PI / 2, Math.PI); HC.rotateX(Math.PI / 2);
      const TAP = new T.CylinderGeometry(0.68, 1, 1, 7), TRK = new T.CylinderGeometry(1, 1, 1, 5, 1, true); // trunks: five open sides
      const DISC = new T.CircleGeometry(1, 48); DISC.rotateX(-Math.PI / 2); const SEC_A = new T.CircleGeometry(1, 20, 0, Math.PI * 0.8); SEC_A.rotateX(-Math.PI / 2); const SEC_B = new T.CircleGeometry(1, 28, Math.PI * 0.8, Math.PI * 1.2); SEC_B.rotateX(-Math.PI / 2);
      const FY = 0.35; // every flat piece lies at one height: they never overlap, so nothing can flicker
      const PLN = new T.PlaneGeometry(1, 1); PLN.rotateX(-Math.PI / 2);
      const geos = {
        flatHouse: merge([[B, 0, 3, 0, 11, 6, 9, 0xffffff], [B, 0, 6.4, -4.3, 11, 0.8, 0.4, 0xffffff], [B, 0, 6.4, 4.3, 11, 0.8, 0.4, 0xffffff], [B, 2.5, 7.2, -1, 3, 2.4, 3.4, 0xf2ecdc], [CY, -3, 7, 2, 0.8, 1.6, 0.8, 0xe8e8e4], [B, 0, 1.6, 4.6, 2, 3.2, 0.2, 0x4a3a2c], [B, 7.5, 1.5, 1, 4, 3, 5, 0xeee6d2]]),
        flatHouse2: merge([[B, 0, 4.8, 0, 12, 9.6, 12, 0xffffff], [B, 0, 10, 0, 12.4, 0.8, 12.4, 0xe2d8c2], [B, -3, 10.9, -3, 3.2, 2.5, 3.6, 0xf2ecdc], [CY, 3, 11.2, 3, 0.85, 1.6, 0.85, 0xe8e8e4], [CY, 1, 11.2, 3, 0.85, 1.6, 0.85, 0x2c2c2c], [B, 0, 5, 6.5, 6, 1, 1.2, 0xd8ceb8]]),
        gableHouse: merge([[B, 0, 2.6, 0, 9, 5.2, 12, 0xffffff], [CN4, 0, 6.9, 0, 7.4, 3.4, 9.8, 0x8a4434, Math.PI / 4], [B, 3, 7, 3, 0.9, 3, 0.9, 0x6e3b30], [B, 7, 1.6, -2, 5, 3.2, 6, 0xd8d2c4]]),
        minaret: merge([[B, 0, 3.5, 0, 9, 7, 9, 0xf2ecdc], [SPH, 0, 7, 0, 3.2, 3, 3.2, 0x4f8f6a], [B, 6.5, 3, -3, 3, 6, 3, 0xf2ecdc], [CY, 6.5, 14, -3, 1.1, 16, 1.1, 0xf2ecdc], [CY, 6.5, 19, -3, 1.9, 0.7, 1.9, 0xe6dcc6], [CN, 6.5, 24.5, -3, 1.3, 5, 1.3, 0x4f8f6a]]),
        steeple: merge([[B, 0, 4, 0, 9, 8, 16, 0xd8d2c4], [CN4, 0, 10.5, 0, 7.5, 5, 12.5, 0x5c3a32, Math.PI / 4], [B, 0, 9, -10, 5, 18, 5, 0xd8d2c4], [CN4, 0, 23, -10, 4, 10, 4, 0x3c4a44, Math.PI / 4]]),
        waterTower: merge([[CY, 0, 9, 0, 0.9, 18, 0.9, 0xb8b8b4], [CY, 0, 20, 0, 4.2, 5, 4.2, 0xe8e8e4], [CN, 0, 23.6, 0, 4.4, 2.2, 4.4, 0xcfcfc8]]),
        pylon: merge([[CN4, 0, 17, 0, 3.4, 34, 3.4, 0x9aa0a6, Math.PI / 4], [B, 0, 27, 0, 16, 0.5, 0.5, 0x9aa0a6], [B, 0, 22, 0, 12, 0.5, 0.5, 0x9aa0a6], [B, 0, 32, 0, 9, 0.5, 0.5, 0x9aa0a6]]),
        rock: merge([[ICO, 0, 0.35, 0, 1, 0.62, 0.9, 0xffffff]]),
        mesa: merge([[TAP, 0, 0.5, 0, 1, 1, 1, 0xffffff], [TAP, 0.15, 0.3, -0.1, 1.45, 0.6, 1.35, 0xe6d2c2, 0.6], [TAP, -0.2, 1.1, 0.15, 0.5, 0.35, 0.45, 0xf0e0d0, 1.3], [ICO, -0.9, 0.2, 0.7, 0.55, 0.45, 0.6, 0xdcc6b4], [ICO, 1.0, 0.15, -0.6, 0.5, 0.35, 0.5, 0xe8d4c4]]),
        olive: merge([[ICO, 0, 2.8, 0, 3, 2.3, 3, 0xffffff], [TRK, 0, 0.8, 0, 0.3, 1.6, 0.3, 0x6a5238]]),
        palm: merge([[TRK, 0, 4.5, 0, 0.32, 9, 0.32, 0x8a7250], [ICO, 0, 9.4, 0, 3.4, 1.3, 3.4, 0x3f6a2c], [ICO, 0, 8.6, 0, 2.2, 1.6, 2.2, 0x4f7a34]]),
        greenhouse: merge([[HC, 0, 0, 0, 4, 3, 44, 0xffffff]]),
        tent: merge([[CN4, 0, 1.7, 0, 9, 3.4, 5, 0xffffff, Math.PI / 4], [B, 0, 0.5, 4.5, 8, 1, 0.2, 0xd8d0c0]]),
        solar: merge([[B, 0, 1.6, 0, 110, 0.15, 3.6, 0x1c2d52], [B, -40, 0.7, 0, 0.3, 1.4, 0.3, 0x8a8c8e], [B, 0, 0.7, 0, 0.3, 1.4, 0.3, 0x8a8c8e], [B, 40, 0.7, 0, 0.3, 1.4, 0.3, 0x8a8c8e]]),
        mast: merge([[CY, 0, 30, 0, 0.6, 20, 0.6, 0xc8102e], [CY, 0, 10, 0, 0.7, 20, 0.7, 0xf2f2f2], [CY, 0, 50, 0, 0.5, 20, 0.5, 0xf2f2f2], [B, 0, 1.5, 3, 4, 3, 4, 0xb8b8b4]]),
        turbine: merge([[CY, 0, 40, 0, 1.6, 80, 1.6, 0xf0f0ee], [B, 0, 81, 0.5, 3, 3, 8, 0xf0f0ee]]),
        boulder: null, disc: DISC, sectorA: SEC_A, sectorB: SEC_B, field: PLN
      };
      geos.boulder = geos.rock;
      const flatKeys = { disc: 1, sectorA: 1, sectorB: 1, field: 1 };
      [DISC, SEC_A, SEC_B, PLN].forEach((g) => g.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)));
      const CREAM = [0xf2ecdc, 0xeae2cf, 0xf6f1e4, 0xe4dac4, 0xd9cdb2, 0xf8f4ea], TEMP = [0xe8e2d2, 0xd9c9a8, 0xc9d6dc, 0xe6d5c3, 0xdcc0a6, 0xf0ede6, 0xbfc9d6];
      this.villages = [];
      // a cluster of houses round a mosque or a church
      const village = (cx, cz, n, rad) => {
        const des = desertF(cx, cz) > 0.5; let made = 0;
        for (let i = 0; i < n; i++) {
          const a = r() * 6.283, rr = Math.sqrt(r()) * rad, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, h = ok(x, z, 2.5); if (h < 0) continue;
          if (i === 0) put(des ? 'minaret' : 'steeple', x, h, z, 1, 1, 1, r() * 6.28, des ? r.pick(CREAM) : r.pick(TEMP));
          else if (i === 1 && n > 9) put('waterTower', x, h, z, 1, 1, 1, 0, 0xffffff);
          else { const k = des ? (r.chance(0.35) ? 'flatHouse2' : 'flatHouse') : 'gableHouse', s = r.range(0.85, 1.25); put(k, x, h, z, s, s, s, Math.round(r() * 4) * 1.5708 + r.range(-0.2, 0.2), des ? r.pick(CREAM) : r.pick(TEMP)); }
          made++;
        }
        if (made > 3) this.villages.push([cx, cz]);
      };
      // along the highways: a village every few kilometres and a line of pylons
      (this.roadPaths || []).forEach((pts) => {
        let since = 900 + r() * 900, gap = 1500 + r() * 1500;
        for (let i = 1; i < pts.length - 1; i++) {
          const p = pts[i], q = pts[i + 1]; let dx = q.x - p.x, dz = q.z - p.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; since += l;
          if (i % 4 === 0) { const x = p.x - dz * 58, z = p.z + dx * 58, h = ok(x, z); if (h >= 0) put('pylon', x, h, z, 1, 1, 1, Math.atan2(dx, dz), 0xffffff); }
          if (since > gap) {
            since = 0; gap = 1500 + r() * 1800; const sd = r.chance(0.5) ? 1 : -1, off = r.range(170, 360);
            village(p.x - dz * off * sd, p.z + dx * off * sd, r.int(7, 18), r.range(110, 210));
          }
        }
      });
      // loose houses thinning out beyond every city's edge
      CITIES.forEach((c) => {
        const n = c.town ? 220 : 800, des = desertF(c.x, c.z) > 0.5;
        for (let i = 0; i < n; i++) {
          const p = G.cityEdge(c, r() * 6.283, 150 + r() * r() * 2600), h = ok(p[0], p[1], 2.5); if (h < 0) continue;
          const k = des ? (r.chance(0.4) ? 'flatHouse2' : 'flatHouse') : 'gableHouse', s = r.range(0.9, 1.3);
          put(k, p[0], h, p[1], s, s, s, Math.round(r() * 4) * 1.5708 + r.range(-0.15, 0.15), des ? r.pick(CREAM) : r.pick(TEMP));
        }
      });
      // hamlets away from the roads
      for (let i = 0; i < 1500; i++) { const x = r.range(-80000, 6500), z = r.range(-60000, 64000); if (ok(x, z, 3) >= 0 && !CITIES.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + 900)) village(x, z, r.int(5, 11), r.range(80, 150)); }
      // desert rocks and boulders
      for (let i = 0; i < 70000; i++) {
        const x = r.range(-82000, 7000), z = r.range(12000, 66000); if (desertF(x, z) < 0.5 || r() > 0.45 + flatMask(x, z)) continue;
        const h = ok(x, z); if (h < 0) continue; const s = r.range(2, 9) * (r.chance(0.08) ? 3 : 1);
        put(s > 12 ? 'boulder' : 'rock', x, h - s * 0.15, z, s * r.range(0.8, 1.4), s * r.range(0.7, 1.5), s * r.range(0.8, 1.4), r() * 6.28, r.pick([0xb89a70, 0xa8845c, 0xc4a57c, 0x9a7654, 0xb08060]));
      }
      const jordan = (n) => CITIES.find((c) => c.name === n);
      // sandstone mesas ring Petra, standing in for the mountains the valley is cut into
      { const c = jordan('Sandrith');
        for (let i = 0; i < 150; i++) {
          const a = r() * 6.283, rr = r.range(1500, 7500), x = c.x + Math.cos(a) * rr, z = c.z + Math.sin(a) * rr;
          if (x > c.x - 3900 && x < c.x - 950 && z > c.z - 1500 && z < c.z + 650) continue;
          const h = ok(x, z); if (h < 0 || this.roadPaths.some((pp) => pp.some((p, k) => k % 3 === 0 && Math.abs(p.x - x) < 220 && Math.abs(p.z - z) < 220))) continue;
          const s = r.range(45, 150); put('mesa', x, h - 2, z, s, r.range(30, 95), s * r.range(0.7, 1.3), r() * 6.28, r.pick([0xc8b09c, 0xbca48e, 0xd2bca4, 0xb09a86, 0xd8c4ac]));
        } }
      // olive groves on the plains of the north and round Madaba, date palms by the Dead Sea and the desert towns
      const grove = (cx, cz, key, nx, nz, sp, hexes) => {
        if (ok(cx, cz, 2) < 0 || ok(cx + nx * sp, cz + nz * sp, 2) < 0) return;
        const ry = r() * 0.6, ca = Math.cos(ry), sa = Math.sin(ry);
        for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
          const lx = a * sp + r.range(-1.5, 1.5), lz = b * sp + r.range(-1.5, 1.5), x = cx + lx * ca - lz * sa, z = cz + lx * sa + lz * ca, h = self.rawHeight(x, z); if (h < -0.2 || self.surfaceAt(x, z) !== 'grass') continue;
          const s = r.range(0.75, 1.2); put(key, x, h, z, s, s, s, r() * 6.28, r.pick(hexes));
        }
      };
      ['Orbesh', 'Taromere', 'Halvane', 'Rashadun', 'Zerindal'].forEach((n, k) => { const c = jordan(n); for (let i = 0; i < (k < 3 ? 80 : 45); i++) { const p = G.cityEdge(c, r() * 6.283, r.range(350, 3600)); grove(p[0], p[1], 'olive', r.int(6, 10), r.int(6, 10), 13, [0x5a6b3a, 0x66754a, 0x4f6034, 0x6f7d50]); } });
      CITIES.forEach((c) => { if (desertF(c.x, c.z) < 0.5) return; for (let i = 0; i < 34; i++) { const p = G.cityEdge(c, r() * 6.283, r.range(250, 3000)); grove(p[0], p[1], 'palm', r.int(3, 6), r.int(3, 6), 11, [0xffffff, 0xe8f0e0, 0xd8e8d0]); } });
      [[-55600, 36000], [-55700, 39500], [-55900, 42300], [-56000, 34500]].forEach((p) => { for (let i = 0; i < 6; i++) grove(p[0] + r.range(-500, 500), p[1] + r.range(-800, 800), 'palm', 5, 5, 11, [0xffffff, 0xe0ecd8]); });
      // irrigated circles and field strips on the flat desert plains, plus plastic greenhouses
      const GREENS = [0x4f7a34, 0x5f8a3a, 0x3f6a2c, 0x7a9a48, 0x9a8a50, 0x6a5a3a];
      const flats = CITIES.filter((c) => desertF(c.x, c.z) > 0.5 && c.name !== 'Sandrith').map((c) => [c.x, c.z, c.r + 3100]).concat(AIRPORTS.filter((a) => desertF(a.x, a.z) > 0.5).map((a) => [a.x, a.z, 5600]));
      // every flat piece claims its rectangle, so no two ever overlap (overlapping coplanar pieces flicker) and none covers a highway
      const claims = new Map(), CL = 500, roadCells = new Set();
      (this.roadPaths || []).forEach((pts) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 20); for (let k = 0; k <= n; k++) roadCells.add(Math.floor((a.x + (b.x - a.x) * k / n) / 40) + ',' + Math.floor((a.z + (b.z - a.z) * k / n) / 40)); } });
      const free = (x0, x1, z0, z1) => {
        for (let ix = Math.floor(x0 / CL); ix <= Math.floor(x1 / CL); ix++) for (let iz = Math.floor(z0 / CL); iz <= Math.floor(z1 / CL); iz++) { const a = claims.get(ix + ',' + iz); if (a) for (let i = 0; i < a.length; i++) { const c = a[i]; if (x0 < c[1] && x1 > c[0] && z0 < c[3] && z1 > c[2]) return false; } }
        for (let ix = Math.floor((x0 - 30) / 40); ix <= Math.floor((x1 + 30) / 40); ix++) for (let iz = Math.floor((z0 - 30) / 40); iz <= Math.floor((z1 + 30) / 40); iz++) if (roadCells.has(ix + ',' + iz)) return false;
        for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { const x = x0 + (x1 - x0) * i / 4, z = z0 + (z1 - z0) * j / 4; if (flatMask(x, z) > 0 || ok(x, z) < 0) return false; }
        return true;
      };
      const claim = (x0, x1, z0, z1) => { const c = [x0, x1, z0, z1]; for (let ix = Math.floor(x0 / CL); ix <= Math.floor(x1 / CL); ix++) for (let iz = Math.floor(z0 / CL); iz <= Math.floor(z1 / CL); iz++) { const k = ix + ',' + iz; let a = claims.get(k); if (!a) claims.set(k, a = []); a.push(c); } };
      const late = []; // things that stand beside the fields are placed after every field has claimed its ground
      for (let i = 0; i < 3000; i++) {
        const fz0 = flats[i % flats.length], fa = r() * 6.283, fr = Math.sqrt(r()) * fz0[2], x = fz0[0] + Math.cos(fa) * fr, z = fz0[1] + Math.sin(fa) * fr;
        if (desertF(x, z) < 0.6 || flatMask(x, z) > 0 || ok(x, z) < 0) continue;
        const t = r();
        if (t < 0.22) { const s = r.range(170, 360), g1 = r.pick(GREENS), g2 = r.pick(GREENS), split = r.chance(0.6), ry = r() * 6.28; if (!free(x - s - 12, x + s + 12, z - s - 12, z + s + 12)) continue;
          claim(x - s - 12, x + s + 12, z - s - 12, z + s + 12);
          if (split) { put('sectorA', x, FY, z, s, 1, s, ry, g2); put('sectorB', x, FY, z, s, 1, s, ry, g1); } else put('disc', x, FY, z, s, 1, s, 0, g1);
          late.push(['flatHouse', x + s + 22, z, 0, 0xe8e8e4]); }
        else if (t < 0.62) { const w = r.range(60, 150), l = r.range(120, 320), ry = Math.round(r() * 2) * 1.5708, n = r.int(1, 4), along = Math.abs(Math.sin(ry)) > 0.5; // along: the strip's long side runs east-west
          for (let k = 0; k < n; k++) { const fx = x + (along ? 0 : k * (w + 8)), fz = z + (along ? k * (w + 8) : 0), hx = (along ? l : w) / 2, hz = (along ? w : l) / 2, col = r.pick(GREENS);
            if (!free(fx - hx - 3, fx + hx + 3, fz - hz - 3, fz + hz + 3)) continue; claim(fx - hx - 3, fx + hx + 3, fz - hz - 3, fz + hz + 3); put('field', fx, FY, fz, w, 1, l, ry, col); } }
        else if (t < 0.75) { const ry = r() * 3.14, n = r.int(4, 10), cl = r.pick([0xf2f4f2, 0xe6ece8, 0xdfe6e0]); for (let k = 0; k < n; k++) late.push(['greenhouse', x + Math.cos(ry) * k * 9.5, z - Math.sin(ry) * k * 9.5, ry, cl, 26]); }
        else if (t < 0.8) { for (let k = 0; k < 3; k++) late.push(['tent', x + r.range(-25, 25), z + r.range(-25, 25), r() * 6.28, r.pick([0x2c2620, 0x3a3028, 0x4a3c30, 0xd8d0c0]), 8]); }
      }
      const clear = (x, z, pad) => { const a = claims.get(Math.floor(x / CL) + ',' + Math.floor(z / CL)); if (a) for (let i = 0; i < a.length; i++) { const c = a[i]; if (x > c[0] - pad && x < c[1] + pad && z > c[2] - pad && z < c[3] + pad) return false; } return true; };
      late.forEach((q) => { if (ok(q[1], q[2]) >= 0 && clear(q[1], q[2], q[5] || 6)) put(q[0], q[1], 0, q[2], q[0] === 'flatHouse' ? 0.8 : 1, q[0] === 'flatHouse' ? 0.8 : 1, q[0] === 'flatHouse' ? 0.8 : 1, q[3], q[4]); });
      // nothing else (rocks, houses, trees) may stand in a field
      lists.forEach((list, key) => { if (flatKeys[key]) return; let n = 0; for (let i = 0; i < list.length; i++) { const it = list[i]; if (clear(it[0], it[2], key === 'greenhouse' ? 26 : 4)) list[n++] = it; } list.length = n; });
      ['flatHouse', 'flatHouse2', 'gableHouse', 'minaret', 'steeple'].forEach((k) => { (lists.get(k) || []).forEach((q, i) => { if (i % 4 === 3) return; const w = (i * 0.618) % 1; this.lamps.push([q[0] + (w - 0.5) * 16, q[1] + 4.5, q[2] + 7, 1, 0.66 + 0.22 * w, 0.34 + 0.4 * w, 0.55 + 0.5 * w, 0]); }); });
      // solar farms outside the desert cities
      [['Zerindal', 2800, 0.3], ['Rashadun', 4600, 2.3], ['Sandrith', 2300, 1.2], ['Zahrium', 5200, 3.6], ['Qasmira', 4700, 5.2], ['Orbesh', 3000, 0.9]].forEach((q) => {
        const c = jordan(q[0]), p = G.cityEdge(c, q[2], q[1]);
        for (let k = 0; k < 16; k++) for (let j = 0; j < 2; j++) { const x = p[0] + j * 124, z = p[1] + k * 7.5; if (ok(x, z, 1.5) >= 0 && ok(x + 55, z, 1.5) >= 0 && ok(x - 55, z, 1.5) >= 0) put('solar', x, self.rawHeight(x, z), z, 1, 1, 1, 0, 0xffffff); }
      });
      // radio masts on high ground
      for (let i = 0; i < 4000 && (lists.get('mast') || []).length < 70; i++) { const x = r.range(-80000, 6500), z = r.range(-60000, 64000), h = ok(x, z); if (h > 260 && h < 1300 && self.rawHeight(x + 400, z) < h && self.rawHeight(x - 400, z) < h && self.rawHeight(x, z + 400) < h && self.rawHeight(x, z - 400) < h) put('mast', x, h, z, 1, 1, 1, 0, 0xffffff); }
      // a wind farm on the ridge between Madaba and Petra; the rotors turn
      const blade = new T.BoxGeometry(1, 1, 1), rotorG = merge([0, 1, 2].map((k) => [blade, 0, 0, 0, 1, 1, 1, 0xf4f4f2]));
      { const pos = [], nor = [], pa = blade.toNonIndexed().attributes.position, na = blade.toNonIndexed().attributes.normal, m4 = new T.Matrix4(), q = new T.Quaternion();
        for (let k = 0; k < 3; k++) { m4.compose(new T.Vector3(0, 0, 0), q.setFromEuler(new T.Euler(0, 0, k * 2.0944)), new T.Vector3(1, 1, 1)); const m2 = new T.Matrix4().makeTranslation(0, 19, 0).scale(new T.Vector3(2.2, 38, 0.5)); m4.multiply(m2); const n3 = new T.Matrix3().getNormalMatrix(m4);
          for (let i = 0; i < pa.count; i++) { v.fromBufferAttribute(pa, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(na, i).applyMatrix3(n3).normalize(); nor.push(v.x, v.y, v.z); } }
        rotorG.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); rotorG.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); rotorG.deleteAttribute('color'); }
      const rotMat = new T.MeshLambertMaterial({ color: 0xf4f4f2 }); this.rotors = [];
      for (let k = 0; k < 18; k++) {
        const x = -51800 + (k % 9) * 420 + (k > 8 ? 210 : 0), z = 45600 + (k > 8 ? 900 : 0) + Math.sin(k * 1.7) * 160, h = ok(x, z); if (h < 0) continue;
        put('turbine', x, h, z, 1, 1, 1, 0, 0xffffff);
        const rm = new T.Mesh(rotorG, rotMat); rm.position.set(x, h + 81, z + 5); rm.rotation.z = k * 0.7; this.scene.add(rm); this.rotors.push({ m: rm, sp: 1.1 + (k % 3) * 0.15, x, z });
      }
      // build the instanced meshes, split into chunks; small things get small chunks and a short draw distance (see update)
      const FAR = { rock: 6500, tent: 7000, olive: 9000, palm: 9000, pylon: 12000, greenhouse: 15000, flatHouse: 17000, flatHouse2: 17000, gableHouse: 17000, solar: 17000, waterTower: 20000, minaret: 22000, steeple: 22000 };
      lists.forEach((list, key) => {
        const buckets = new Map(), far = FAR[key] || 0, CH = far && far < 10000 ? 3000 : far ? 6000 : 8000;
        list.forEach((it) => { const k = Math.floor(it[0] / CH) + ',' + Math.floor(it[2] / CH); let a = buckets.get(k); if (!a) buckets.set(k, a = []); a.push(it); });
        buckets.forEach((items) => {
          const im = new T.InstancedMesh(geos[key], flatKeys[key] ? flatMat : mat, items.length); let sx = 0, sz = 0;
          items.forEach((it, i) => { d.position.set(it[0], it[1], it[2]); d.scale.set(it[3], it[4], it[5]); d.rotation.set(0, it[6], 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, col.set(it[7])); sx += it[0]; sz += it[2]; });
          im.computeBoundingSphere(); im.matrixAutoUpdate = false; if (!flatKeys[key]) im.castShadow = false; im.receiveShadow = !!flatKeys[key];
          this.scene.add(im); this.treeChunks.push({ im, x: sx / items.length, z: sz / items.length, far, pad: CH * 0.75 });
        });
      });
      this.sceneryCount = 0; lists.forEach((l) => { this.sceneryCount += l.length; });
    }

    // last thing before a frame is drawn: choose the ground patches this camera needs
    view(camera, dens) { const y = Math.max(camera.position.y, 1), far = 3.3 / dens / G.airK(y, 0); this.land.update(camera, far); this.abroad.update(camera, far); }
    // how far the finest ground and the trees reach, from the graphics settings
    setDetail(viewKm, fx) { this.land.range = this.abroad.range = clamp(viewKm / 46, 0.6, 1.4) * 8000; this.trees.far.value = clamp(2200 + 2400 * fx, 2800, 4700); }

    // ---------- minimap
    _map() {
      const S = 2048, c = this.mapCanvas = document.createElement('canvas'); c.width = c.height = S;
      const x = this.mapCtx = c.getContext('2d');
      const SPAN = this.mapSpan = 128000; this.mapScale = S / SPAN; this.mapX0 = -74000; this.mapZ0 = -60000;
      const img = x.createImageData(384, 384);
      for (let j = 0; j < 384; j++) for (let i = 0; i < 384; i++) {
        const wx = this.mapX0 + (i + 0.5) / 384 * SPAN, wz = this.mapZ0 + (j + 0.5) / 384 * SPAN, h = this.rawHeight(wx, wz), k = (j * 384 + i) * 4;
        if (h < SEA) { img.data[k] = 16; img.data[k + 1] = 42; img.data[k + 2] = 66; }
        else { const v = clamp(h / 1500, 0, 1), ds = desertF(wx, wz); img.data[k] = 24 + v * 70 + ds * 62; img.data[k + 1] = 44 + v * 50 + ds * 22; img.data[k + 2] = 26 + v * 60 + ds * 10; }
        img.data[k + 3] = 255;
      }
      const tmp = document.createElement('canvas'); tmp.width = tmp.height = 384; tmp.getContext('2d').putImageData(img, 0, 0);
      x.imageSmoothingEnabled = true; x.drawImage(tmp, 0, 0, S, S);
      this.mapFar = G.Lands.mapCanvas((a, b) => this.rawHeight(a, b), desertF); this.mapFarSpan = G.Lands.FS;
      const mx = (wx) => (wx - this.mapX0) * this.mapScale, mz = (wz) => (wz - this.mapZ0) * this.mapScale;
      this.mx = mx; this.mz = mz;
      x.fillStyle = '#ffb13a'; x.fillRect(mx(PAD.x) - 2, mz(PAD.z) - 2, 4, 4);
      x.fillStyle = '#e8edf2'; x.fillRect(mx(CARRIER.x) - 1.5, mz(CARRIER.z - 166), 3, Math.max(5, 332 * this.mapScale));
      x.fillStyle = '#23262a';
      CITIES.forEach((t) => { x.beginPath(); for (let i = 0; i <= 72; i++) { const p = G.cityEdge(t, i / 72 * 6.2832, 120); if (i) x.lineTo(mx(p[0]), mz(p[1])); else x.moveTo(mx(p[0]), mz(p[1])); } x.fill(); });
      AIRPORTS.forEach((a) => {
        x.fillStyle = '#5a5f66'; x.fillRect(mx(a.x + 130), mz(a.z - 1750), 2, 3500 * this.mapScale); x.fillRect(mx(a.x + 160), mz(a.z - 480), 400 * this.mapScale, 960 * this.mapScale);
        x.fillStyle = '#c4cad0'; x.fillRect(mx(a.x - 30) - 1, mz(a.z - 1800), Math.max(3, 60 * this.mapScale), 3600 * this.mapScale);
      });
      x.fillStyle = '#8a8f96'; (this.villages || []).forEach((p) => x.fillRect(mx(p[0]) - 1, mz(p[1]) - 1, 2, 2));
      this.buildings.forEach((b) => {
        const t = clamp(b.h / 200, 0, 1);
        x.fillStyle = b.kind === 'sam' ? '#ff4040' : `rgb(${110 + t * 120},${120 + t * 110},${130 + t * 100})`;
        x.fillRect(mx(b.x - b.hw), mz(b.z - b.hd), Math.max(1.5, b.hw * 2 * this.mapScale), Math.max(1.5, b.hd * 2 * this.mapScale));
      });
    }
    _mapKill(b) {
      const x = this.mapCtx; if (!x) return;
      x.fillStyle = '#5a1c10';
      x.fillRect(this.mx(b.x - b.hw) - 0.5, this.mz(b.z - b.hd) - 0.5, Math.max(2.5, b.hw * 2 * this.mapScale + 1), Math.max(2.5, b.hd * 2 * this.mapScale + 1));
    }
  }
  G.World = World;
})();
