// Getting into an aircraft and out of it, the way it is done for each one. A stairs truck drives up to the fighters and the airliners and the
// canopy or the door opens; the bombers let a ladder down from a hatch in the belly; on the carrier a folding ladder hangs on the side.
// The big ones can be walked through, from the door to the flight deck.
//
// A sequence is a generator that is given dt every frame; pressing E while it runs plays the rest at once. The aircraft's own frame: nose -z, left -x.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, K = G.AF, clamp = G.clamp, ss = G.smoothstep, PI = Math.PI, EYE = 1.64;
  const lerp = (a, b, t) => a + (b - a) * t, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------- what each large aircraft is like inside. y: floor, c: ceiling. rooms: where a person's middle may go, { x0, x1, z0, z1, y, y1 (a slope along z) }.
  // win: holes in the lining, [z0, z1, angle0, angle1] in degrees round the hull (0 right, 90 top), the same places as the panes on the outside
  const mirror = (l) => l.concat(l.map((q) => [q[0], q[1], 180 - q[3], 180 - q[2]]));
  const rowWin = (z0, z1, step, w, a0, a1) => { const o = []; for (let z = z0; z < z1; z += step) o.push([z, z + w, a0, a1]); return mirror(o); };
  const BIG = {
    a320: { door: { z: -13.9, w: 0.85, h: 1.86 }, y: -0.35, stair: 1.25, cy: -0.12, shells: [{ z0: -17.3, z1: 12, y: -0.36, c: 1.86, wall: 0xdfe3e6, ceil: 0xf2f4f5, floor: 0x39434f, win: mirror([[-16.95, -16.1, 64, 86], [-16.8, -16.05, 44, 61], [-16.4, -15.7, 27, 41]]).concat(rowWin(-11.6, 11, 0.533, 0.24, 16, 27)) }],
      rooms: [{ x0: -1.75, x1: 0.35, z0: -14.25, z1: -12.7, y: -0.35 }, { x0: -0.22, x1: 0.22, z0: -14.3, z1: 11.3, y: -0.35 }, { x0: -0.2, x1: 0.2, z0: -15.75, z1: -14.2, y: -0.12 }] },
    an225: { door: { z: -30.9, w: 1.05, h: 1.95 }, y: -2.5, stair: 1.15, cy: 1.48, look: 0.86, shells: [{ z0: -31.9, z1: 26, y: -2.5, c: 1.3, wall: 0xaab4a6, ceil: 0xc3cbc0, floor: 0x6d7478, ribs: 1.5, noCeil: true }, { z0: -40.2, z1: -25.4, y: 1.48, c: 3.3, wall: 0x9fb5b0, ceil: 0xd7dedb, floor: 0x4d5550, noFloor: true, win: mirror([[-39.9, -37.75, 62, 87], [-39.7, -38.0, 40, 59], [-38.9, -37.2, 18, 37], [-33.2, -32.85, 12, 19], [-31.2, -30.85, 12, 19], [-29.2, -28.85, 12, 19]]) }],
      rooms: [{ x0: -3.0, x1: 2.7, z0: -31.5, z1: -29.2, y: -2.5 }, { x0: -2.7, x1: -0.1, z0: -31.5, z1: 25.4, y: -2.5 }, { x0: -2.7, x1: 2.7, z0: -25.9, z1: -23.6, y: -2.5 }, { x0: 2.2, x1: 2.7, z0: -25, z1: 25.4, y: -2.5 }, { x0: -2.7, x1: 2.7, z0: 18, z1: 25.4, y: -2.5 }, { x0: 1.55, x1: 2.05, z0: -30.5, z1: -26, y: 1.48, y1: -2.5 }, { x0: -0.35, x1: 2.05, z0: -31.6, z1: -30.4, y: 1.48 }, { x0: -0.35, x1: 0.35, z0: -36.7, z1: -26.6, y: 1.48 }, { x0: -0.22, x1: 0.22, z0: -37.0, z1: -36.6, y: 1.48 }] },
    beluga: { door: { z: -22.5, w: 0.9, h: 1.9 }, y: -1.17, stair: 1.2, cy: -1.17, shells: [{ z0: -27, z1: -21.15, y: -1.17, c: 0.95, wall: 0xdfe3e6, ceil: 0xf2f4f5, floor: 0x39434f, win: mirror([[-26.4, -25.3, 48, 82], [-25.9, -24.6, 28, 45], [-25.2, -24.1, 14, 26]]) }, { z0: -21.15, z1: -19.2, y: -1.17, c: 2.6, wall: 0xcfd6d2, ceil: 0xe6ebe8, floor: 0x5c6468 }, { z0: -19.2, z1: 21, y: 0.2, c: 99, wall: 0xc4cdc4, ceil: 0xc4cdc4, floor: 0x70777a, ribs: 1.6 }],
      rooms: [{ x0: -2.75, x1: 1.6, z0: -23.0, z1: -21.55, y: -1.17 }, { x0: -0.22, x1: 0.22, z0: -24.0, z1: -22.9, y: -1.17 }, { x0: 0.65, x1: 1.35, z0: -21.7, z1: -21.0, y: -1.17 }, { x0: 0.65, x1: 1.35, z0: -21.05, z1: -19.0, y: -1.17, y1: 0.2 }, { x0: -3.0, x1: 3.0, z0: -19.05, z1: -15.6, y: 0.2 }, { x0: -3.5, x1: -2.6, z0: -17, z1: 20.4, y: 0.2 }, { x0: 2.6, x1: 3.5, z0: -17, z1: 20.4, y: 0.2 }, { x0: -3.4, x1: 3.4, z0: 16.2, z1: 20.4, y: 0.2 }] },
    b52: { hatch: { x: 0, z: -17.7 }, y: 0.48, cy: 0.48, look: 0.93, shells: [{ z0: -22.7, z1: -16.6, y: 0.48, c: 2.02, wall: 0x5d6a62, ceil: 0x59655e, floor: 0x33383a, win: mirror([[-22.5, -21.75, 66, 87], [-22.25, -21.5, 45, 62], [-21.75, -21.0, 26, 41]]) }], rooms: [{ x0: -0.25, x1: 0.25, z0: -20.7, z1: -17.0, y: 0.48 }] },
    b1: { hatch: { x: 0, z: -13.3 }, y: 0.08, cy: 0.08, shells: [{ z0: -19.3, z1: -12.4, y: 0.08, c: 1.62, wall: 0x59616a, ceil: 0x565e66, floor: 0x33383c, win: mirror([[-18.9, -17.7, 62, 87], [-18.55, -17.15, 31, 57]]) }], rooms: [{ x0: -0.25, x1: 0.25, z0: -17.5, z1: -12.8, y: 0.08 }] },
    tu160: { hatch: { x: 0, z: -17.2 }, y: 0.23, cy: 0.23, shells: [{ z0: -23.2, z1: -16.2, y: 0.23, c: 1.85, wall: 0x6f9290, ceil: 0x7d9c9a, floor: 0x3a4242, win: mirror([[-22.8, -21.55, 62, 87], [-22.35, -21.1, 33, 57]]) }], rooms: [{ x0: -0.25, x1: 0.25, z0: -21.4, z1: -16.7, y: 0.23 }] },
    b2: { hatch: { x: -0.75, z: -5.0 }, y: 0.28, cy: 0.28, shells: [{ z0: -8.7, z1: -4.2, y: 0.28, c: 1.78, wall: 0x59616a, ceil: 0x565e66, floor: 0x33383c, win: mirror([[-8.57, -7.3, 63, 87], [-8.3, -7.05, 29, 57]]) }], rooms: [{ x0: -1.0, x1: 0.6, z0: -5.7, z1: -4.6, y: 0.28 }, { x0: -0.25, x1: 0.25, z0: -6.8, z1: -5.5, y: 0.28 }] }
  };
  const half = (H, z, y) => { const q = K.loft.sec(H, z), up = y >= q[4], h = up ? q[2] - q[4] : q[4] - q[3], n = up ? q[5] : q[6]; return q[1] * Math.pow(Math.max(0, 1 - Math.pow(clamp(Math.abs(y - q[4]) / Math.max(h, 1e-6), 0, 1), n)), 1 / n); };

  // ---------- light indoors is worked out in the material: lamps along the ceiling, whatever the time of day
  let inMat = null;
  function cabinMat() {
    if (inMat) return inMat; const m = inMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp; varying vec3 vHn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHp = position; vHn = normal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp; varying vec3 vHn;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 n = normalize(vHn); float bay = 0.86 + 0.14 * cos(vHp.z * 2.1); reflectedLight.indirectDiffuse *= 0.3; reflectedLight.indirectSpecular *= 0.2; reflectedLight.directDiffuse *= 0.0; reflectedLight.directSpecular *= 0.0;
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.95, 0.87) * bay * (0.34 + 0.24 * max(n.y, 0.0) + 0.1 * abs(n.x) + 0.05 * abs(n.z)); }`);
    }; m.customProgramCacheKey = () => 'cabin-in'; return m;
  }
  // the lining between two stations of the hull, cut open at the windows
  function shell(H, S, P) {
    const { sec, ringPt } = K.loft, D = PI / 180, near = (l) => l.sort((a, b) => a - b).filter((v, i, L) => !i || v - L[i - 1] > 1e-3), zs = [], as = [], win = S.win || [], col = new T.Color();
    for (let z = S.z0; z < S.z1; z += S.ribs ? S.ribs / 2 : 0.8) zs.push(z); zs.push(S.z1); for (let a = 0; a <= 360; a += 5) as.push(a); win.forEach((w) => { zs.push(w[0], w[1]); as.push(w[2], w[3]); });
    const Z = near(zs), A = near(as), pt = (q, a) => { const r = a % 360 * D, p = ringPt(q, r), y = p[1] - Math.sin(r) * 0.1; return [p[0] - Math.cos(r) * 0.1, clamp(y, S.y, S.c)]; }, put = (hex, k, p) => { col.set(hex); p.forEach((q) => { P.p.push(q[0], q[1], q[2]); P.c.push(col.r * k, col.g * k, col.b * k); P.u.push(0, 0); }); };
    const N = (a, b, c) => { const u = new V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), v = new V3(c[0] - a[0], c[1] - a[1], c[2] - a[2]); u.cross(v); if (u.lengthSq() < 1e-12) return null; u.normalize(); return u; };
    const quad = (a, b, c, d, hex, k, inx, iny) => { [[a, b, c], [a, c, d]].forEach((t) => { const n = N(...t); if (!n) return; if (n.x * (inx - t[0][0]) + n.y * (iny - t[0][1]) < 0) n.negate(); put(hex, k, t); for (let i = 0; i < 3; i++) P.n.push(n.x, n.y, n.z); }); };
    for (let i = 0; i < Z.length - 1; i++) { const z0 = Z[i], z1 = Z[i + 1], zm = (z0 + z1) / 2, q0 = sec(H, z0), q1 = sec(H, z1), iy = (S.y + Math.min(S.c, q0[2])) / 2, R = A.map((a) => [pt(q0, a), pt(q1, a)]);
      for (let j = 0; j < A.length - 1; j++) { const am = (A[j] + A[j + 1]) / 2, a = R[j], b = R[j + 1], fl = a[0][1] <= S.y + 1e-4 && b[0][1] <= S.y + 1e-4, ce = a[0][1] >= S.c - 1e-4 && b[0][1] >= S.c - 1e-4; if ((fl && S.noFloor) || (ce && S.noCeil)) continue;
        const w = win.find((q) => zm > q[0] && zm < q[1] && am > q[2] && am < q[3]); if (w) continue;
        if (S.door && zm > S.door[0] && zm < S.door[1] && am > 90 && am < 270 && !fl && (a[0][1] + b[0][1]) / 2 < S.door[2]) { quad([a[0][0], a[0][1], z0], [a[1][0], a[1][1], z1], [b[1][0], b[1][1], z1], [b[0][0], b[0][1], z0], 0xb9c0c5, 0.8, 0, iy); continue; }
        quad([a[0][0], a[0][1], z0], [a[1][0], a[1][1], z1], [b[1][0], b[1][1], z1], [b[0][0], b[0][1], z0], fl ? S.floor : ce ? S.ceil : S.wall, S.ribs && !fl && i % 2 ? 0.93 : 1, 0, iy); } }
    // frames round the windows, ribs in the holds, and the wall at either end
    win.forEach((w) => { const e = (z, a) => { const p = pt(sec(H, z), a); return [p[0], p[1], z]; }, t = w[3] - w[2] < 15 && w[1] - w[0] < 0.5 ? 0.022 : 0.035, n = 4; for (let i = 0; i < n; i++) { const a0 = lerp(w[2], w[3], i / n), a1 = lerp(w[2], w[3], (i + 1) / n); [w[0], w[1]].forEach((z) => { P.limb(0x9aa3aa, e(z, a0), e(z, a1), t, t); }); } [w[2], w[3]].forEach((a) => P.limb(0x9aa3aa, e(w[0], a), e(w[1], a), t, t)); });
    if (S.ribs) for (let z = S.z0 + 0.4; z < S.z1; z += S.ribs) { const q = sec(H, z); for (let a = 0; a < 360; a += 15) { const u = pt(q, a), v = pt(q, a + 15); if ((u[1] <= S.y + 0.01 && v[1] <= S.y + 0.01) || (u[1] >= S.c - 0.01 && v[1] >= S.c - 0.01)) continue; P.limb(0x8d978c, [u[0] * 0.985, u[1], z], [v[0] * 0.985, v[1], z], 0.05, 0.05); } }
  }
  const wallAt = (P, H, hex, z, y0, y1, hole) => { // a bulkhead across the hull, with a doorway: hole = [x0, x1, top]
    const n = 8; for (let i = 0; i < n; i++) { const a = lerp(y0, y1, i / n), b = lerp(y0, y1, (i + 1) / n), w = Math.max(half(H, z, a + 0.01), half(H, z, b - 0.01)) - 0.02, ym = (a + b) / 2, put = (x0, x1) => { if (x1 - x0 > 0.01) P.box(hex, (x0 + x1) / 2, ym, z, x1 - x0, b - a + 0.002, 0.06); }; if (hole && ym < hole[2]) { put(-w, hole[0]); put(hole[1], w); } else put(-w, w); } };
  // a floor or ceiling across the hull at height y, left open where the stairs come through: hole = [x0, x1, z0, z1]
  const deck = (P, H, hex, y, z0, z1, th, hole) => { for (let z = z0; z < z1 - 0.01; z += 0.5) { const e = Math.min(z1, z + 0.5), zm = (z + e) / 2, w = half(H, zm, y) - 0.1, put = (a, b) => { if (b - a > 0.01) P.box(hex, (a + b) / 2, y - th / 2, zm, b - a, th, e - z + 0.002); }; if (hole && zm > hole[2] && zm < hole[3]) { put(-w, hole[0]); put(hole[1], w); } else put(-w, w); } };
  const steps = (P, hex, x0, x1, za, ya, zb, yb, rails) => { // a flight from (za, ya) up to (zb, yb)
    const n = Math.round((yb - ya) / 0.21), x = (x0 + x1) / 2, w = x1 - x0, dz = (zb - za) / n, dy = (yb - ya) / n; for (let i = 1; i <= n; i++) { P.box(hex, x, ya + i * dy - 0.02, za + (i - 0.5) * dz, w, 0.04, Math.abs(dz) + 0.04); P.box(0xd8b23a, x, ya + i * dy + 0.002, za + (i - 1) * dz + Math.sign(dz) * 0.02, w, 0.006, 0.03); }
    [x0, x1].forEach((q) => { P.limb(hex, [q, ya, za], [q, yb, zb], 0.04, 0.04); if (rails) { P.limb(0xd8dcdf, [q, ya + 0.9, za], [q, yb + 0.9, zb], 0.02, 0.02); for (let i = 0; i <= 4; i++) { const t = i / 4; P.limb(0xd8dcdf, [q, lerp(ya, yb, t), lerp(za, zb, t)], [q, lerp(ya, yb, t) + 0.9, lerp(za, zb, t)], 0.015, 0.015); } } }); };
  // the flight deck: two seats, the panel with its screens, pedestal, overhead panel. e: the captain's eye, y: floor
  function flightDeck(P, L, e, y, blue, look) { // look: height of the eye when the windows are low
    const sx = Math.abs(e[0]), z = e[2], DK = 0x22262a, MID = blue ? 0x5d7282 : 0x4a5157;
    [-sx, sx].forEach((x) => { P.box(0x2c3540, x, y + 0.42, z + 0.12, 0.5, 0.14, 0.5); P.box(0x2c3540, x, y + 0.85, z + 0.42, 0.48, 0.8, 0.12, 0.1); P.box(0x37424e, x, y + 1.33, z + 0.46, 0.28, 0.2, 0.1); P.box(DK, x, y + 0.18, z + 0.15, 0.26, 0.36, 0.4); [-1, 1].forEach((s) => P.box(DK, x + s * 0.29, y + 0.64, z + 0.2, 0.06, 0.05, 0.36)); });
    const w = sx + 0.36, pz = z - 0.72, py = look ? y + look - 0.5 : Math.max(y + 0.5, e[1] - 0.56); P.box(MID, 0, py, pz, w * 2, 0.5, 0.12, -0.12); P.box(0x14171a, 0, py + 0.29, pz + 0.02, w * 2 + 0.08, 0.06, 0.4); P.box(MID, 0, (y + py - 0.2) / 2, pz - 0.06, w * 2, py - 0.2 - y, 0.1); P.box(MID, 0, y + 0.3, z - 0.18, 0.3, 0.6, 1.0); P.box(DK, 0, y + 0.61, z - 0.18, 0.28, 0.02, 0.96);
    for (let i = 0; i < 4; i++) P.box(0xc9ced2, -0.06 + i * 0.04, y + 0.7, z - 0.25, 0.018, 0.18, 0.03, 0.3);
    [[-sx - 0.13, 0x3aa0ff], [-sx + 0.13, 0x46e08a], [-0.02, 0xffb648], [sx - 0.13, 0x46e08a], [sx + 0.13, 0x3aa0ff]].forEach((q) => { P.box(0x0a0d10, q[0], py + 0.03, pz + 0.066, 0.23, 0.23, 0.012, -0.12); L.box(0x0d2434, q[0], py + 0.03, pz + 0.074, 0.2, 0.2, 0.006, -0.12); L.box(q[1], q[0], py + 0.05, pz + 0.079, 0.15, 0.012, 0.004, -0.12); L.box(q[1], q[0] - 0.05, py + 0.0, pz + 0.08, 0.012, 0.1, 0.004, -0.12); L.box(0xe6f2ff, q[0] + 0.03, py - 0.01, pz + 0.08, 0.07, 0.006, 0.004, -0.12); });
    for (let i = 0; i < 26; i++) L.box([0xffc45a, 0x6fe39a, 0xe8eef2][i % 3], -0.11 + (i % 5) * 0.055, y + 0.624, z - 0.62 + Math.floor(i / 5) * 0.16, 0.016, 0.006, 0.016);
    [-sx, sx].forEach((x) => { P.limb(DK, [x, y, z - 0.45], [x, y + 0.62, z - 0.36], 0.025, 0.02); P.box(DK, x, y + 0.66, z - 0.36, 0.3, 0.045, 0.045); [-1, 1].forEach((s) => P.box(DK, x + s * 0.15, y + 0.71, z - 0.36, 0.03, 0.12, 0.04)); });
  }
  const FIT = {
    a320(P, L, H, S) {
      wallAt(P, H, 0xe3e6e8, -14.62, -0.4, 1.9, [-0.36, 0.36, 1.72]); P.box(0xcfd5da, 0.34, 0.74, -14.3, 0.05, 1.9, 0.6); wallAt(P, H, 0xe3e6e8, 12, -0.4, 1.9); P.box(0x5b6672, 0, 0.65, 11.94, 0.7, 1.9, 0.05); P.box(0x4a545e, 0, -0.2, -14.55, 0.7, 0.24, 0.3);
      P.box(0xd5dade, 1.15, 0.55, -13.6, 0.95, 1.8, 1.5); P.box(0x8f9aa3, 0.66, 0.6, -13.6, 0.02, 0.02, 1.4); for (let i = 0; i < 3; i++) P.box(0xaab3ba, 0.665, 0.1, -14.1 + i * 0.5, 0.02, 0.7, 0.42);   // galley
      wallAt(P, H, 0xdfe3e6, -12.35, -0.4, 1.9, [-0.42, 0.42, 1.9]);
      const st = 0x2d4a78, hd = 0xe8ebee; for (let i = 0; i < 28; i++) { const z = -11.35 + i * 0.8; [-1, 1].forEach((s) => { P.box(0x4d5660, s * 1.03, -0.12, z, 1.34, 0.06, 0.4); [0.53, 1.03, 1.53].forEach((x) => { P.box(st, s * x, 0.05, z - 0.02, 0.45, 0.13, 0.44); P.box(st, s * x, 0.43, z + 0.25, 0.44, 0.68, 0.1, 0.16); P.box(hd, s * x, 0.7, z + 0.225, 0.26, 0.18, 0.02, 0.16); }); [0.29, 0.78, 1.28, 1.72].forEach((x) => P.box(0x394049, s * x, 0.24, z + 0.02, 0.045, 0.04, 0.36)); }); }
      [-1, 1].forEach((s) => { P.box(0xe9ecee, s * 1.12, 1.42, -0.2, 0.72, 0.36, 24); P.box(0xcfd5da, s * 0.755, 1.4, -0.2, 0.012, 0.3, 24); for (let i = 0; i < 12; i++) P.box(0xb4bcc2, s * 0.748, 1.42, -11.2 + i * 2, 0.012, 0.34, 0.02); L.box(0xfff4e0, s * 0.72, 1.7, -0.2, 0.05, 0.03, 23.6); L.box(0xffb84a, s * 0.24, -0.345, -0.2, 0.012, 0.006, 23); });
    },
    an225(P, L, H, S) {
      const hole = [1.35, 2.25, -30.4, -26.3]; deck(P, H, 0xc3cbc0, 1.48, -31.9, 26, 0.18, hole); deck(P, H, 0x4d5550, 1.49, -40.2, -25.4, 0.02, hole); wallAt(P, H, 0x9ba697, -31.85, -2.5, 1.4); wallAt(P, H, 0x9ba697, 25.95, -2.5, 1.4); wallAt(P, H, 0x9fb5b0, -25.45, 1.48, 3.3); wallAt(P, H, 0xa9bdb8, -36.2, 1.48, 3.3, [-0.36, 0.36, 3.2]);
      steps(P, 0x6f777c, 1.4, 2.2, -26.2, -2.5, -30.45, 1.48, true); [[1.35, -30.4, 1.35, -26.3], [2.25, -30.4, 2.25, -26.3], [1.35, -26.3, 2.25, -26.3]].forEach((q) => { P.limb(0xd8b23a, [q[0], 2.4, q[1]], [q[2], 2.4, q[3]], 0.02, 0.02); [0, 0.5, 1].forEach((t) => P.limb(0xd8b23a, [lerp(q[0], q[2], t), 1.48, lerp(q[1], q[3], t)], [lerp(q[0], q[2], t), 2.4, lerp(q[1], q[3], t)], 0.018, 0.018)); });
      // the upper deck: engineers' panel, table and seats, bunks
      P.box(0x46504f, 2.0, 2.3, -35.2, 0.5, 1.6, 1.7); for (let i = 0; i < 40; i++) { L.box([0xffc45a, 0x6fe39a, 0xff6a4a, 0xe8eef2][i % 4], 1.745, 1.95 + Math.floor(i / 8) * 0.2, -35.9 + (i % 8) * 0.19, 0.008, 0.05, 0.05); } P.box(0x2c3540, 1.2, 1.95, -35.2, 0.45, 0.12, 0.45); P.box(0x2c3540, 1.2, 2.3, -34.95, 0.45, 0.65, 0.1); P.box(0x22262a, 1.2, 1.7, -35.2, 0.12, 0.4, 0.12);
      P.box(0x8a6a48, -1.5, 2.2, -33.4, 1.1, 0.05, 1.2); P.box(0x5a5f63, -1.5, 1.85, -33.4, 0.1, 0.7, 0.1); [-34.4, -32.4].forEach((z, i) => { P.box(0x35557e, -1.5, 1.92, z, 1.3, 0.16, 0.5); P.box(0x35557e, -1.5, 2.3, z + (i ? 0.28 : -0.28), 1.3, 0.65, 0.1); }); [1.95, 2.75].forEach((y) => { P.box(0xb08a5a, -1.7, y, -29.6, 0.9, 0.06, 2.1); P.box(0xe7e2d6, -1.7, y + 0.1, -29.6, 0.84, 0.14, 2.0); P.box(0x35557e, -1.7, y + 0.18, -29.2, 0.86, 0.05, 1.2); });
      for (let z = -38; z < -26; z += 2.4) L.box(0xfff4e0, 0, 3.285, z, 0.9, 0.02, 0.16);
      // the hold: tie-down rings, rails, lamps, and a load of crates, containers and a wrapped engine
      for (let z = -30; z < 25; z += 2) { [-2.75, -0.95, 0.95, 2.75].forEach((x) => P.box(0x4a5054, x, -2.492, z, 0.14, 0.012, 0.14)); L.box(0xfff1da, -1.4, 1.285, z, 0.22, 0.02, 0.9); L.box(0xfff1da, 1.0, 1.285, z, 0.22, 0.02, 0.9); } [-0.2, 2.1].forEach((x) => P.box(0x596065, x, -2.485, 0, 0.08, 0.03, 52)); [-1, 1].forEach((s) => P.box(0xd8b23a, s * 3.05, -1.35, -2, 0.03, 0.09, 54));
      [[-21, 4.6, 2.3, 0x9c3b2e], [-15.4, 5.6, 2.35, 0x2f6390], [-9, 5.6, 2.35, 0x7a8287]].forEach((q) => { P.box(q[3], 0.98, -2.42 + q[2] / 2, q[0], 1.85, q[2], q[1]); for (let k = -q[1] / 2 + 0.2; k < q[1] / 2; k += 0.3) [-1, 1].forEach((s) => P.box(q[3], 0.98 + s * 0.94, -2.42 + q[2] / 2, q[0] + k, 0.04, q[2] - 0.2, 0.13)); });
      for (let i = 0; i < 12; i++) { const h = 0.7 + (i * 37 % 5) * 0.2, z = -4.4 + Math.floor(i / 2) * 1.5; P.box([0xa57c4c, 0xb58a55, 0x8f6b41][i % 3], 0.55 + (i % 2) * 0.88, -2.42 + h / 2, z, 0.84, h, 1.3); P.box(0x6b4e2e, 0.55 + (i % 2) * 0.88, -2.42 + h, z, 0.86, 0.03, 0.1); P.box(0x6b4e2e, 0.12 + (i % 2) * 0.88, -2.42 + h / 2, z, 0.02, h, 0.1); }
      P.box(0x3b4146, 0.98, -2.2, 10.5, 1.8, 0.35, 5.6); P.limb(0xdfe3e2, [0.98, -1.05, 8.6], [0.98, -1.05, 12.2], 0.85, 0.7); [8.9, 10.4, 11.9].forEach((z) => P.at(new T.TorusGeometry(0.87, 0.03, 6, 24), 0xd88a2a, 0.98, -1.05, z, 1, 1, 1));
      [-28, -20, -12, -4, 4, 12, 20].forEach((z) => { P.box(0xc23a2a, -2.95, -0.9, z, 0.12, 0.42, 0.14); });
    },
    beluga(P, L, H, S) {
      wallAt(P, H, 0xe3e6e8, -23.35, -1.2, 1, [-0.36, 0.36, 0.72]); wallAt(P, H, 0xdfe3e6, -21.15, -1.2, 2.65, [0.55, 1.45, 0.88]); deck(P, H, 0xe6ebe8, 0.97, -21.2, -21.1, 0.02); wallAt(P, H, 0xc4cdc4, -19.2, -1.2, 0.2, [0.6, 1.4, 9]); wallAt(P, H, 0xc4cdc4, -19.2, 2.58, 7.2); wallAt(P, H, 0xc4cdc4, 21, 0.1, 8); steps(P, 0x6f777c, 0.6, 1.4, -21.05, -1.17, -19.15, 0.2, true);
      [-1.95, -1.35].forEach((x) => { P.box(0x35557e, x, -0.72, -21.45, 0.5, 0.14, 0.46); P.box(0x35557e, x, -0.3, -21.23, 0.5, 0.75, 0.1); }); P.box(0xd5dade, 1.95, -0.25, -22.6, 0.7, 1.8, 1.1); L.box(0xfff4e0, 0, 0.94, -22.3, 1.6, 0.02, 0.14); L.box(0xfff4e0, 0, 0.94, -24.2, 0.7, 0.02, 0.1); L.box(0xfff4e0, 1, 2.58, -20.2, 0.8, 0.02, 0.14);
      // the hold: rails in the floor and an airliner's wing on its cradle, the load this aircraft was made for
      [-1.7, 1.7].forEach((x) => P.box(0x4a5054, x, 0.21, 1, 0.12, 0.03, 39)); for (let z = -17.5; z < 20; z += 3.2) [-1, 1].forEach((s) => { L.box(0xfff1da, s * 2.4, 7.0, z, 0.16, 0.06, 1.4); P.box(0x7c867c, s * 2.4, 7.06, z, 0.24, 0.06, 1.5); });
      const N = 22, w = new T.BufferGeometry(), p = []; for (let i = 0; i < N; i++) for (let k = 0; k < 2; k++) { const f = (t) => { const z = -13.5 + t * 27.5, c = lerp(4.6, 1.2, t), th = lerp(0.42, 0.09, t), y0 = 0.95; return [[-th * 0.4, y0, z], [-th, y0 + c * 0.3, z], [-th * 0.6, y0 + c * 0.72, z], [0, y0 + c, z], [th * 0.6, y0 + c * 0.72, z], [th, y0 + c * 0.3, z], [th * 0.4, y0, z], [-th * 0.4, y0, z]]; }, a = f(i / N), b = f((i + 1) / N); if (k) break; for (let j = 0; j < 7; j++) p.push(...a[j], ...b[j], ...b[j + 1], ...a[j], ...b[j + 1], ...a[j + 1]); }
      w.setAttribute('position', new T.Float32BufferAttribute(p, 3)); w.computeVertexNormals(); P.at(w, 0xb7c49a, 0, 0, 0, 1, 1, 1); wingEnd(P, 4.6, 0.42, -13.5); [-11.5, -5, 1.5, 8, 12].forEach((z) => { P.box(0xd8a02a, 0, 0.5, z, 2.2, 0.14, 0.3); [-1, 1].forEach((s) => { P.limb(0xd8a02a, [s * 1.05, 0.5, z], [s * 0.38, 2.0, z], 0.06, 0.05); P.box(0xd8a02a, s * 1.0, 0.33, z, 0.2, 0.26, 0.3); }); });
    },
    bomber(P, L, H, S, id) {
      const q = S.shells[0], h = S.hatch, y = q.y; wallAt(P, H, q.wall, q.z1, y - 0.05, q.c + 0.05); P.box(0x15181a, h.x, y + 0.012, h.z, 0.62, 0.012, 0.8); [-0.33, 0.33].forEach((x) => P.box(0xd8b23a, h.x + x, y + 0.016, h.z, 0.04, 0.02, 0.86)); [-0.43, 0.43].forEach((z) => P.box(0xd8b23a, h.x, y + 0.016, h.z + z, 0.7, 0.02, 0.04));
      const z0 = S.rooms[S.rooms.length - 1].z0 + 1.5, w = half(H, z0, y + 0.8) - 0.32, sd = id === 'b2' ? [] : [-1, 1]; for (let z = z0; z < q.z1 - 1.3; z += 1.5) sd.forEach((s) => { P.box(0x39413f, s * w, y + 0.7, z, 0.4, 1.2, 1.2); for (let i = 0; i < 15; i++) L.box([0xffc45a, 0x6fe39a, 0xe8eef2, 0xff6a4a][i % 4], s * (w - 0.205), y + 0.5 + Math.floor(i / 5) * 0.18, z - 0.42 + (i % 5) * 0.2, 0.008, 0.045, 0.06); P.box(0x2c3540, s * 0.62, y + 0.4, z, 0.44, 0.14, 0.46); P.box(0x2c3540, s * 0.62, y + 0.8, z + 0.27, 0.44, 0.75, 0.1); });
      if (id === 'b2') { P.box(0x3d454c, 0, y + 0.55, q.z1 - 0.3, 2.2, 1.0, 0.35); P.box(0xe7e2d6, 1.0, y + 0.12, -5.1, 0.6, 0.12, 1.3); } L.box(0xffd9a0, 0, Math.min(q.c, K.loft.sec(H, z0)[2] - 0.14) - 0.02, z0 + 0.6, 0.3, 0.02, 0.5);
    }
  };
  const wingEnd = (P, c, th, z) => P.box(0x8f9a78, 0, 0.95 + c * 0.42, z, th * 1.1, c * 0.75, 0.05);
  const cabins = {};
  function cabin(id, H) {
    if (cabins[id]) return cabins[id]; const S = BIG[id], P = new G.Parts(), L = new G.Parts(), spec = G.aircraftById(id), g = new T.Group();
    S.shells.forEach((q, i) => shell(H, S.door && S.y === q.y && !i ? Object.assign({ door: [S.door.z - S.door.w / 2, S.door.z + S.door.w / 2, S.y + S.door.h] }, q) : q, P)); (FIT[id] || FIT.bomber)(P, L, H, S, id); flightDeck(P, L, spec.cam.cockpit, S.cy, id === 'a320' || id === 'beluga', S.look);
    { const q = S.shells.find((s) => spec.cam.cockpit[2] > s.z0 && spec.cam.cockpit[2] < s.z1); wallAt(P, H, 0x14171a, q.z0 + 0.02, q.y - 0.05, spec.cam.cockpit[1] - 0.34); if (id === 'a320') P.box(0x39434f, 0, -0.14, -16.0, 3.4, 0.04, 2.7); }
    const m = P.mesh(cabinMat(), false), l = L.mesh(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, toneMapped: false }), false); m.receiveShadow = false; m.frustumCulled = l.frustumCulled = false; g.add(m, l); return (cabins[id] = g);
  }

  // ---------- the stairs truck. Its frame: forward +z, z = 0 is the front edge of the platform; H: height of the platform, over: how far the platform reaches past the body
  const PLAT = 0.95;
  let bodyMat = null, lampMat = null;
  function truck(H, run, over, wide) {
    bodyMat = bodyMat || G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, side: T.DoubleSide })); lampMat = lampMat || new T.MeshBasicMaterial({ color: 0xffa020, toneMapped: false });
    const P = new G.Parts(), F = new G.Parts(), g = new T.Group(), zf = -(over + 0.3), zr = -PLAT - run * (1 - 0.95 / H), W = wide ? 2.0 : 1.7, len = zf - zr, zm = (zf + zr) / 2, WH = 0xf0f2f2, YE = 0xe9b51e, DK = 0x24282c, ch = Math.min(1.75, H - 0.42), sw = wide ? 1.25 : 0.85;
    P.box(DK, 0, 0.5, zm, W * 0.8, 0.16, len); P.box(WH, 0, 0.68, zm, W, 0.24, len); P.box(YE, 0, 0.6, zm, W + 0.02, 0.07, len + 0.02); P.box(DK, 0, 0.42, zf + 0.05, W, 0.2, 0.12); P.box(DK, 0, 0.42, zr - 0.03, W, 0.2, 0.1);
    const cl = 1.25, cz = zf - cl / 2; P.box(WH, 0, 0.8 + (ch - 0.8) * 0.22, cz, W - 0.04, (ch - 0.8) * 0.44, cl); P.box(0x1c2830, 0, 0.8 + (ch - 0.8) * 0.68, cz - 0.02, W - 0.1, (ch - 0.8) * 0.5, cl - 0.12); P.box(WH, 0, ch, cz - 0.02, W - 0.06, 0.07, cl - 0.06); [-1, 1].forEach((s) => [cz - cl / 2 + 0.08, cz + cl / 2 - 0.12].forEach((z) => P.box(WH, s * (W / 2 - 0.06), 0.8 + (ch - 0.8) * 0.68, z, 0.07, (ch - 0.8) * 0.5, 0.07)));
    [-1, 1].forEach((s) => { P.box(0xfff6d8, s * (W / 2 - 0.22), 0.7, zf + 0.012, 0.24, 0.12, 0.02); P.box(0xb02018, s * (W / 2 - 0.16), 0.7, zr - 0.012, 0.16, 0.1, 0.02); P.limb(DK, [s * (W / 2), 1.0, zf - 0.12], [s * (W / 2 + 0.16), 1.1, zf - 0.08], 0.012, 0.012); P.box(DK, s * (W / 2 + 0.17), 1.12, zf - 0.08, 0.1, 0.2, 0.03); });
    P.box(0x8f979d, 0, 0.88, zf - cl - 0.35, W * 0.7, 0.2, 0.6); // the hydraulics under the flight
    // the flight itself, on a hinge at the rear
    const zb = -PLAT - run, y0 = 0.0, n = Math.round((H - y0) / (wide ? 0.2 : 0.23)); steps(F, 0xb9c0c5, -sw / 2, sw / 2, zb, y0, -PLAT, H, true); F.box(0xaab2b8, 0, H - 0.05, -PLAT / 2, sw, 0.1, PLAT); F.box(DK, 0, H + 0.004, -PLAT / 2, sw - 0.08, 0.01, PLAT - 0.08); F.box(DK, 0, H - 0.05, 0.02, sw + 0.1, 0.1, 0.05);
    [-1, 1].forEach((s) => { const x = s * sw / 2; F.limb(0xd8dcdf, [x, H + 0.9, -PLAT], [x, H + 0.9, -0.2], 0.02, 0.02); [-PLAT, -0.2].forEach((z) => F.limb(0xd8dcdf, [x, H, z], [x, H + 0.9, z], 0.018, 0.018)); F.limb(0xd8dcdf, [x, H + 0.45, -PLAT], [x, H + 0.45, -0.2], 0.013, 0.013); });
    const body = P.mesh(bodyMat), flight = new T.Group(), fm = F.mesh(bodyMat); fm.position.set(0, -y0, -zb); flight.position.set(0, y0, zb); flight.add(fm); g.add(body, flight);
    const legs = new G.Parts(); [-1, 1].forEach((s) => { legs.limb(0x8f979d, [s * sw * 0.36, 0.8, -PLAT - run * 0.35], [s * sw * 0.36, H - 0.12, -PLAT * 0.8], 0.05, 0.04); }); const ram = legs.mesh(bodyMat); g.add(ram);
    const tyre = new T.CylinderGeometry(0.36, 0.36, 0.24, 20).rotateZ(PI / 2), wheels = [[1, zf - 0.75], [-1, zf - 0.75], [1, zr + 0.6], [-1, zr + 0.6]].map((q) => { const w = new T.Group(), a = new G.Parts(); a.at(tyre, 0x16181a, 0, 0, 0, 1, 1, 1); a.at(new T.CylinderGeometry(0.2, 0.2, 0.26, 12).rotateZ(PI / 2), 0xb9c0c5, 0, 0, 0, 1, 1, 1); a.box(0x70777c, 0, 0, 0, 0.27, 0.3, 0.05); w.add(a.mesh(bodyMat)); w.position.set(q[0] * (W / 2 - 0.12), 0.36, q[1]); g.add(w); return w; });
    const bc = new T.Mesh(new T.SphereGeometry(0.075, 12, 8), lampMat); bc.position.set(W / 2 - 0.25, ch + 0.08, cz); g.add(bc);
    return { g, flight, ram, wheels, beacon: bc, n, H, run, plat: PLAT, zr: zb, W, raise(k) { flight.rotation.x = (1 - k) * Math.min(0.2, (H - ch - 0.12) / (run + PLAT) * 0.9); ram.scale.y = 0.75 + 0.25 * k; } };
  }
  const runOf = (H, over, b) => Math.max(H * (b ? b.stair : 0.9), (1.95 + over) / (1 - 0.95 / H)); // long enough for the truck to have room for its wheels
  // a ladder that unfolds, hung from (0, H, 0) and leaning back towards -z
  function ladder(H, run) {
    const P = new G.Parts(), n = Math.round(H / 0.28); bodyMat = bodyMat || G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, side: T.DoubleSide })); [-0.21, 0.21].forEach((x) => { P.limb(0xc7cdd1, [x, 0, 0], [x, -H, -run], 0.02, 0.02); }); for (let i = 1; i < n; i++) P.limb(0xe9b51e, [-0.21, -i / n * H, -i / n * run], [0.21, -i / n * H, -i / n * run], 0.014, 0.014);
    const g = new T.Group(), m = P.mesh(bodyMat); g.add(m); m.position.y = H; return { g, n, H, run, plat: 0, raise(k) { m.scale.set(1, Math.max(0.05, k), Math.max(0.05, k)); }, ladder: true };
  }

  // ---------- state
  let g, api, W, man, pos, floorAt, S = null; // S: what is going on now
  const _v = new V3(), _w = new V3(), _q = new T.Vector3();
  const tail = []; // trucks on their way out

  const B = G.Board = {
    BIG, cabin, truck,
    init(game, a, walk, person, floor) { g = game; api = a; W = walk; pos = walk.pos; man = person; floorAt = floor; },
    get on() { return !!S; }, get cabin_() { return S && S.cab; }, get inside() { return !!(S && S.cab); }, get seq() { return !!(S && S.run); }, get state() { return S; },
    reset() { if (S) { drop(S); if (S.fresh && S.model !== g.model) g.scene.remove(S.model); hide(false); } S = null; tail.forEach((t) => g.scene.remove(t.g)); tail.length = 0; if (man) { man.hand(1, null); man.hand(-1, null); man.foot(1, null); man.foot(-1, null); } },
    // get into e, one of the parked aircraft or one of your own
    enter(e) {
      begin(e); const s = S; g.camPitch = -0.1;
      if (!s.big && !e.own) { // the fighters change places with a complete model, cockpit and all
        const m = G.buildAircraft(e.spec, { paint: {} }), u = m.userData; m.position.copy(e.model.position); m.rotation.y = e.yaw; if (u.cockpit) u.cockpit.visible = false; if (u.fp) u.fp.visible = false; (u.flames || []).forEach((f) => { f.visible = false; }); g.scene.add(m); e.model.visible = false; e.out = true; s.model = m; s.fresh = true;
      }
      if (s.model.userData.driver) s.model.userData.driver.visible = false; s.run = s.big ? inBig(s) : inJet(s); s.run.next(); api.msg(s.big && s.big.hatch ? 'Boarding the ' + e.spec.name + ' through the belly hatch. E to skip' : 'Boarding the ' + e.spec.name + '. E to skip');
    },
    // out of e, which has just been left standing with its engine off
    leave(e) { begin(e); const s = S; if (s.model.userData.driver) s.model.userData.driver.visible = false; if (s.big) { const c = s.spec.cam.cockpit; s.cab = { x: 0, z: s.big.rooms.reduce((m, r) => (r.y === s.big.cy && r.z0 < m ? r.z0 : m), 99) + 0.25, y: s.big.cy, by: 0 }; s.cab.z = Math.min(s.cab.z, c[2] + 1.6); hide(true); s.call = callUp(s); s.call.next(); g.camYaw = s.yaw + PI; g.camPitch = -0.08; W.setFirst(true); toWorld(s); } else { s.run = outJet(s); s.run.next(); } },
    press(code) {
      if (!S) return false; if (S.run) { if (code === 'KeyE' || code === 'Enter' || code === 'Space') { S.skip = true; api.fade(); } return true; }
      if (S.cab && (code === 'KeyE' || code === 'Enter')) {
        const at = spot(S); if (at === 'seat') { const s = S, e = s.e; e.out = false; finish(true); W.take(e, null, true); }
        else if (at === 'door') { if (!S.ready) api.msg(S.big.door ? 'The stairs are still on their way' : 'The ladder is still coming down'); else { S.run = outBig(S); S.run.next(); } } else api.msg('Go forward to the flight deck, or back to the ' + (S.big.door ? 'door' : 'hatch'));
        return true; }
      return code !== 'KeyV';
    },
    update(dt, k, J) {
      for (let i = tail.length - 1; i >= 0; i--) { const t = tail[i]; t.t += dt; t.raise(1 - ss(0, 1.5, t.t)); if (roll(t, dt) || t.t > 40) { g.scene.remove(t.g); tail.splice(i, 1); } }
      if (!S) return false;
      const s = S; if (s.truck && s.truck.beacon) s.truck.beacon.visible = Math.sin(g.time * 9) > 0;
      if (s.call) { const r = s.call.next(dt); if (r.done) s.call = null; }
      if (s.run) { let n = s.skip ? 4000 : 1; const d = s.skip ? 0.05 : dt; while (n-- && S === s && s.run) { if (s.skip && s.call) { if (s.call.next(d).done) s.call = null; } const r = s.run.next(d); if (r.done) s.run = null; } s.skip = false; if (S === s && s.cab) toWorld(s); return true; }
      if (s.cab) { walkCabin(s, dt, k, J); return true; }
      return false;
    },
    // what E would do on board
    prompt() { if (!S || S.run || !S.cab) return S && S.run ? 'Skip' : ''; const at = spot(S); return at === 'seat' ? 'Take the seat and fly' : at === 'door' ? (S.ready ? 'Get out' : S.big.door ? 'The stairs are on their way' : 'The ladder is coming down') : ''; },
    // the room for the camera behind the walker on board: how far back it may go
    clear(p) { const s = S; toLocal(s, p, _w); const q = s.big.shells.find((r) => _w.z > r.z0 + 0.2 && _w.z < r.z1 - 0.2 && _w.y > r.y + 0.15 && _w.y < Math.min(r.c, 90) - 0.12); return !!q && Math.abs(_w.x) < half(s.hull, _w.z, _w.y) - 0.35; },
    get tall() { const s = S, r = s.big.shells.find((q) => s.cab.z > q.z0 && s.cab.z < q.z1 && Math.abs(q.y - s.cab.y) < 1.5); return r ? Math.min(r.c, K.loft.sec(s.hull, s.cab.z)[2] - 0.12) - s.cab.y : 2; }
  };
  const toLocal = (s, p, o) => { const x = p.x - s.o.x, z = p.z - s.o.z, c = Math.cos(s.yaw), n = Math.sin(s.yaw); return o.set(x * c - z * n, p.y - s.o.y, x * n + z * c); };
  const world = (s, x, y, z, o) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return o.set(s.o.x + x * c + z * n, s.o.y + y, s.o.z - x * n + z * c); };
  const toWorld = (s) => { world(s, s.cab.x, s.cab.y, s.cab.z, pos); };
  function begin(e) {
    const big = BIG[e.spec.id], ud = e.model.userData; S = { e, spec: e.spec, model: e.model, yaw: e.yaw, big, o: new V3(e.x, e.y + e.spec.gearH, e.z), gy: e.y, hull: ud.hull || G.hullOf(e) };
    if (big) doorway(S);
  }
  // the doorway in the skin and the door that closes it; for the bombers the hatch in the belly
  function doorway(s) {
    const D = s.big.door, h = s.big.hatch, grp = s.door = new T.Group(), { sec } = K.loft, dark = new T.MeshBasicMaterial({ color: 0x0b0d0f, side: T.DoubleSide }), leafM = new T.MeshStandardMaterial({ color: s.spec.civil ? 0xe9ecee : 0x5d646a, roughness: 0.45, side: T.DoubleSide }); grp.position.copy(s.o); grp.rotation.y = s.yaw; g.scene.add(grp);
    if (D) { const mk = (lift, m, pad) => { const p = [], ix = [], N = 12, M = 4, z0 = D.z - D.w / 2 - pad, z1 = D.z + D.w / 2 + pad; for (let i = 0; i <= M; i++) { const z = lerp(z0, z1, i / M); for (let j = 0; j <= N; j++) { const y = lerp(s.big.y - pad, s.big.y + D.h + pad, j / N); p.push(-half(s.hull, z, y) - lift, y, z); } } for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); } const q = new T.BufferGeometry(); q.setAttribute('position', new T.Float32BufferAttribute(p, 3)); q.setIndex(ix); q.computeVertexNormals(); const o = new T.Mesh(q, m); grp.add(o); return o; };
      s.hole = mk(0.034, dark, 0); s.hole.visible = false; s.leaf = mk(0.045, leafM, 0.02); s.leaf.castShadow = true; }
    else { const q = sec(s.hull, h.z), y = s.belly = q[3]; const a = new T.Mesh(new T.BoxGeometry(0.72, 0.05, 0.9), dark), l = new T.Group(), lm = new T.Mesh(new T.BoxGeometry(0.72, 0.03, 0.9), leafM); a.position.set(h.x, y + 0.012, h.z); a.visible = false; s.hole = a; l.position.set(h.x, y - 0.02, h.z - 0.45); lm.position.z = 0.45; l.add(lm); s.leaf = l; l.visible = false; grp.add(a, l); }
  }
  const openDoor = (s, k) => { const D = s.big.door; s.hole.visible = k > 0.02; if (D) { s.leaf.position.x = -0.13 * Math.min(1, k * 4); s.leaf.position.z = -(D.w + 0.1) * Math.max(0, k * 1.25 - 0.25); s.leaf.visible = s.spec.civil || k > 0.02; } else { s.leaf.visible = k > 0.02; s.leaf.rotation.x = 1.75 * k; } };
  // on board, the fuselage gives way to the cabin
  function hide(on) {
    const s = S; if (!s || !s.big) return; const ud = s.model.userData; if (ud.core) { ud.aboard = on; ud.core.visible = !on; } (ud.coreParts || []).forEach((o) => { o.visible = !on; }); if (s.door) s.door.visible = !on;
    if (on) { const c = s.room = cabin(s.spec.id, s.hull); c.position.copy(s.o); c.rotation.y = s.yaw; g.scene.add(c); } else if (s.room) { g.scene.remove(s.room); s.room = null; }
  }
  function drop(s) { if (s.truck) { g.scene.remove(s.truck.g); s.truck = null; } if (s.door) g.scene.remove(s.door); }
  // the end: the truck drives off by itself, the door shuts
  function finish(cut) { const s = S; hide(false); if (s.truck) { if (s.truck.ladder) g.scene.remove(s.truck.g); else { const t = s.truck; t.low = 1; t.t = 0; t.k = 0; t.v = 0; t.out = true; t.back = true; t.path = t.away; tail.push(t); } s.truck = null; } if (s.door) g.scene.remove(s.door); if (s.model.userData.lid) K.openLid(s.model.userData, 0); S = null; [1, -1].forEach((q) => { man.hand(q, null); man.foot(q, null); }); if (cut) man.root.visible = false; }

  // ---------- the truck's way in and out: a curve, driven with some care
  const bez = (P, t, o) => { const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return o.set(a * P[0].x + b * P[1].x + c * P[2].x + d * P[3].x, 0, a * P[0].z + b * P[1].z + c * P[2].z + d * P[3].z); };
  function place(t, k) { const P = t.path, e = 0.01; bez(P, k, _v); const a = k > 1 - e ? k - e : k; bez(P, a, _q); bez(P, a + e, _w); const h = Math.atan2(_w.x - _q.x, _w.z - _q.z) + (t.back ? PI : 0); t.g.position.set(_v.x, floorAt(_v.x, _v.z, 1e3), _v.z); t.g.rotation.y = h; }
  function roll(t, dt) { // true when it is there
    if (t.L == null || t.LP !== t.path) { t.LP = t.path; t.L = 0; bez(t.path, 0, _v); let x = _v.x, z = _v.z; for (let i = 1; i <= 24; i++) { bez(t.path, i / 24, _v); t.L += Math.hypot(_v.x - x, _v.z - z); x = _v.x; z = _v.z; } }
    const left = (1 - t.k) * t.L, top = Math.min(t.back ? 2.6 : 8.5, 0.35 + Math.sqrt(2 * 1.6 * Math.max(0, t.out && !t.back ? 60 : left))); t.v += clamp(top - t.v, -4 * dt, 2.6 * dt); bez(t.path, t.k, _q); bez(t.path, Math.min(1, t.k + 0.02), _w); const sp = Math.max(0.05, Math.hypot(_w.x - _q.x, _w.z - _q.z) / 0.02); t.k = Math.min(1, t.k + t.v * dt / sp); place(t, t.k); t.wheels.forEach((w) => { w.rotation.x += (t.back ? -1 : 1) * t.v * dt / 0.36; });
    if (t.k >= 1 && t.back) { t.back = false; t.k = 0; t.v = 0; t.path = t.far; return false; } return t.k >= 1;
  }
  // stairs truck to (x, z) in the aircraft's frame, square on to the left side; H: height above the ground
  const hits = (e, p) => { const dx = p.x - e.x, dz = p.z - e.z, c = Math.cos(e.yaw), n = Math.sin(e.yaw), x = Math.abs(dx * c - dz * n), z = dx * n + dz * c, L = e.spec.length; if (Math.abs(z) > L / 2 + 1.5) return false; return x < 2.6 + e.spec.span * 0.03 || (z > -L * 0.24 && x < e.spec.span / 2 + 1.2); }; // body or wings of a standing aircraft
  function sendTruck(s, x, z, H, run, over, wide) {
    const t = truck(H, run, over, wide), P = world(s, x, 0, z, new V3()), into = new V3(Math.cos(s.yaw), 0, -Math.sin(s.yaw)), nose = new V3(-Math.sin(s.yaw), 0, -Math.cos(s.yaw)), at = (a, b) => P.clone().addScaledVector(nose, a).addScaledVector(into, -b); t.raise(0);
    const free = (p) => { _v.set(p.x, s.gy + 1.5, p.z); return !g.world.collide(_v, 2.2) && g.world.surfaceAt(p.x, p.z) !== 'water' && !(g.world.onDeck && g.world.onDeck(p.x, p.z)) && !(g.world.parked || []).concat(W.left).some((e) => !e.out && e !== s.e && hits(e, p)); };
    let path = null; for (const q of [[48, 7], [32, 7], [48, 20], [22, 9], [0, 26], [12, 12]]) { const p = [at(q[0], q[1]), at(q[0] * 0.4, 13), at(0, 13), P]; if ([0, 0.2, 0.4, 0.6, 0.75].every((k) => free(bez(p, k, new V3())))) { path = p; break; } } if (!path) return null;
    t.path = path; t.k = 0; t.v = 7; t.away = [P, at(0, 5), at(0, 11), at(-7, 11)]; t.far = [at(-7, 11), at(3, 11), at(20, 14), path[0]]; /* back out, then forward and off */ g.scene.add(t.g); place(t, 0); const pl = roll; t.drive = (dt) => pl(t, dt); return t;
  }
  function fold(s, x, z, H, run, dx, dz) { const t = ladder(H, run); world(s, x, 0, z, t.g.position); t.g.position.y = s.gy; t.g.rotation.y = s.yaw + Math.atan2(dx, dz); t.raise(0); g.scene.add(t.g); return t; }
  // brings the stairs or the ladder up and opens the canopy, door or hatch. s.ready when a person can use it
  function* callUp(s, jet) {
    let dt = yield; const b = s.big, ud = s.model.userData, hatch = b && b.hatch; let H, over = 0;
    if (hatch) { H = s.o.y + s.belly - s.gy; s.top = [hatch.x, s.belly, hatch.z + 0.32]; }
    else if (b) { H = s.o.y + b.y - s.gy; s.top = [-half(s.hull, b.door.z, b.y + 0.3) - 0.14, b.y, b.door.z]; over = Math.max(0, K.loft.sec(s.hull, b.door.z)[1] - half(s.hull, b.door.z, b.y + 0.3)); }
    else { const z = s.spec.cam.cockpit[2] + 0.05, q = ud.sill(z), hw = K.loft.sec(s.hull, z)[1]; s.sill = q; H = s.o.y + q[1] - s.gy - 0.02; s.top = [-q[0] - 0.16, q[1] - 0.02, z]; over = Math.max(0, hw - q[0]) + 0.05; }
    if (!hatch && !s.deck) { s.truck = sendTruck(s, s.top[0], s.top[2], H, runOf(H, over, b), over, !!b); }
    if (s.truck) { while (!s.truck.drive(dt)) dt = yield; G.audio.clunk(); }
    else { s.truck = hatch ? fold(s, s.top[0], s.top[2], H, 0.55, 0, -1) : b ? truck(H, runOf(H, over, b), over, true) : fold(s, s.top[0] + 0.05, s.top[2], H, clamp(over * H / Math.max(0.3, s.sill[1] - K.loft.sec(s.hull, s.top[2])[4]) + 0.15, H * 0.22, H * 0.8), 1, 0); if (b && !hatch) { const t = s.truck; world(s, s.top[0], 0, s.top[2], t.g.position); t.g.position.y = s.gy; t.g.rotation.y = s.yaw + PI / 2; t.away = t.far = [0, 1, 2, 3].map((i) => world(s, s.top[0] - i * 3, 0, s.top[2], new V3())); g.scene.add(t.g); } }
    const T0 = s.truck.ladder ? 1.6 : 1.4; let up = !hatch, noise = false; for (let t = 0; t < 2.6; t += dt) { const o = ss(0, hatch ? 1.2 : 2.2, t); if (b) openDoor(s, o); else K.openLid(ud, o); s.truck.raise(ss(0, T0, hatch ? t - 0.9 : t)); if (!noise && t > 1.2) { noise = true; G.audio.clunk(); } dt = yield; }
    s.truck.raise(1); s.ready = true;
  }
  function* shut(s, time) { let dt = yield; const ud = s.model.userData; for (let t = 0; t < time; t += dt) { K.openLid(ud, 1 - ss(0, time, t)); if (s.big) openDoor(s, 1 - ss(0, time, t)); dt = yield; } K.openLid(ud, 0); G.audio.clunk(); }

  // ---------- the person
  let face = 0;
  const turn = (to, dt, k) => { face += wrap(to - face) * (1 - Math.exp(-(k || 9) * dt)); };
  const show = (dt, o) => { man.root.position.copy(pos); man.root.rotation.y = face; man.root.visible = true; man.update(dt, o || {}); };
  function* go(x, z, v, dt0) { // walk to a point of the world
    let dt = dt0, sp = 0, st = 0, n = 0; while (n++ < 3000) { const dx = x - pos.x, dz = z - pos.z, d = Math.hypot(dx, dz); if (d < 0.06) break; sp = Math.min(v, sp + 4 * dt, 0.4 + d * 2.5); turn(Math.atan2(dx, dz), dt); const m = Math.min(d, sp * dt); pos.x += dx / d * m; pos.z += dz / d * m; pos.y += (floorAt(pos.x, pos.z, pos.y) - pos.y) * Math.min(1, 14 * dt); show(dt, { v: sp }); const q = Math.floor(man.ph * 2); if (q !== st) { st = q; if (!S.skip) G.audio.step(0.6); } dt = yield; } return dt;
  }
  // to a place in the aircraft's frame, round the nose if it is in the way
  function* goLocal(s, x, z, v, dt) { toLocal(s, pos, _v); const nz = -s.spec.length * 0.5 - 3; if (_v.x > 0.3 && x < 0) { if (_v.z > nz) { world(s, Math.max(_v.x, 3), 0, nz, _w); dt = yield* go(_w.x, _w.z, v, dt); } world(s, -3, 0, nz, _w); dt = yield* go(_w.x, _w.z, v, dt); } world(s, x, 0, z, _w); return yield* go(_w.x, _w.z, v, dt); }
  // up (dir 1) or down (-1) the flight. Each foot stands on its own tread; on a ladder the hands go from rung to rung
  function* climb(s, dir, dt) {
    const t = s.truck, n = t.n, G0 = t.g, h = G0.rotation.y, fx = Math.sin(h), fz = Math.cos(h), rise = t.H / n, run = t.run / n, lad = t.ladder, gap = lad ? 0.3 : 0, at = (u) => { const b = t.plat + t.run * (1 - u / n) + gap; pos.set(G0.position.x - fx * b, s.gy + u * rise, G0.position.z - fz * b); };
    const foot = (u, p) => { const c = (u - p) / 2, m = Math.floor(c), f = c - m, T1 = 2 * m + p + 1, k = f < 0.4 ? ss(0, 1, f / 0.4) : 1, i = clamp(lerp(T1 - 2, T1, k), 0, n), l = f < 0.4 ? Math.sin(f / 0.4 * PI) : 0; return [i, l]; }, rate = lad ? 2.1 : 2.5, sc = 1 / man.scale; let last = -1; // l: how far through the air
    const up = lad ? h : dir > 0 ? h : h + PI; for (let u = dir > 0 ? 0 : n; dir > 0 ? u < n : u > 0; u += dir * rate * dt) {
      u = clamp(u, 0, n); at(u); turn(up, dt, 14); const low = lad ? 0.1 : 0.05, c = Math.cos(face), q = Math.sin(face); pos.y -= low * Math.min(1, Math.min(u, n - u)); const rel = (x, i, back, y) => { const b = (i - u) * run + gap - back, dx = fx * b, dz = fz * b; return _v.set(x + (dx * c - dz * q), i * rise + s.gy - pos.y + y, dx * q + dz * c); };
      [[1, 0], [-1, 1]].forEach((w) => { const f = foot(u, w[1]), v = rel(w[0] * 0.1, f[0], lad ? 0.1 + 0.08 * f[1] : run * 0.45 - (dir < 0 ? 0.02 : 0), 0.095 + (lad ? 0.03 : 0.09) * f[1]); man.foot(w[0], v); if (lad) { const a = foot(u + 1, w[1]); man.hand(w[0], rel(w[0] * 0.17, a[0], 0.02, 1.22 + 0.02)); } else if (w[0] > 0) { man.hand(1, _v.set(t.W > 1.8 ? 0.5 : 0.4, 0.94 - (up === h ? -0.12 : 0.16), 0.2)); } });
      show(dt, { v: 0, act: 'climb', look: [0, lad ? 0.25 : dir > 0 ? 0.15 : -0.35] }); const k = Math.floor(u); if (k !== last) { last = k; if (!s.skip) G.audio.step(0.5); } dt = yield; }
    at(dir > 0 ? n : 0); [1, -1].forEach((q) => { man.hand(q, null); man.foot(q, null); }); return dt;
  }
  function* slide(x, y, z, v, dt, o) { const a = pos.clone(), d = Math.hypot(x - a.x, z - a.z), T1 = Math.max(0.05, d / v), h = Math.atan2(x - a.x, z - a.z); for (let t = 0; t < T1; t += dt) { pos.set(lerp(a.x, x, t / T1), lerp(a.y, y, t / T1), lerp(a.z, z, t / T1)); turn(h, dt); show(dt, Object.assign({ v: d > 0.1 ? v : 0 }, o)); dt = yield; } pos.set(x, y, z); return dt; }
  const feet = (s) => { const t = s.truck, h = t.g.rotation.y, b = t.plat + t.run + (t.ladder ? 0.32 : 0.45); return [t.g.position.x - Math.sin(h) * b, t.g.position.z - Math.cos(h) * b]; };
  // from the edge of the cockpit into the seat, k 0..1, and the same backwards for getting out
  function seatPose(s, k, dt) {
    const e = s.spec.cam.cockpit, a = s.top, yS = e[1] - 1.13, up = clamp(k * 1.7, 0, 1), dn = ss(0.5, 1, k), x = lerp(a[0] - (s.truck.ladder ? 0.18 : 0.25), 0, ss(0, 1, up)), z = lerp(a[2], e[2] + 0.12, dn); world(s, x, 0, z, _w); const bump = Math.sin(clamp(k * 1.6, 0, 1) * PI) * 0.16; pos.set(_w.x, s.o.y + lerp(lerp(a[1], e[1] - 0.86, ss(0.15, 1, up)), yS, dn) + bump, _w.z);
    turn(lerp(s.yaw + PI / 2, s.yaw + PI, 1) - (k < 0.45 ? PI / 2 : 0), dt, 8); show(dt, { v: 0, act: k > 0.5 ? 'drive' : k > 0.05 ? 'over' : null });
  }
  function* outOfTheWay(s, dt) { // stand clear while the truck drives in, and watch it
    const b = s.big, z = b ? (b.door ? b.door.z : b.hatch.z) : s.spec.cam.cockpit[2]; dt = yield* goLocal(s, b && b.hatch ? -2.2 : -(K.loft.sec(s.hull, z)[1] + (b ? 6.5 : 4.2)), z + (b && b.hatch ? 2 : b ? 4.6 : 3.2), 1.9, dt);
    while (!s.ready) { const p = s.truck ? s.truck.g.position : s.o; turn(Math.atan2(p.x - pos.x, p.z - pos.z), dt, 4); show(dt); dt = yield; } return dt;
  }
  function* start(s) { s.deck = s.e.carrier || g.world.onDeck(s.o.x, s.o.z); face = man.root.rotation.y; s.call = callUp(s); s.call.next(); return yield; }
  function* inJet(s) {
    let dt = yield* start(s); dt = yield* outOfTheWay(s, dt); const f = feet(s); dt = yield* go(f[0], f[1], 1.8, dt); dt = yield* climb(s, 1, dt);
    if (!s.truck.ladder) { world(s, s.top[0] - 0.25, s.top[1], s.top[2], _w); dt = yield* slide(_w.x, _w.y, _w.z, 1.3, dt); }
    for (let k = 0; k < 1; k += dt / 1.9) { seatPose(s, k, dt); dt = yield; } const c = shut(s, 1.5); c.next(); while (!c.next(dt).done) { seatPose(s, 1, dt); dt = yield; }
    const e = s.e, m = s.fresh ? s.model : null, ud = s.model.userData; if (ud.driver) ud.driver.visible = true; finish(true); W.take(e, m);
  }
  function* outJet(s) {
    s.deck = g.world.onDeck(s.o.x, s.o.z); s.call = callUp(s); s.call.next(); let dt = yield; face = s.yaw + PI; const e = s.spec.cam.cockpit; s.top = [-0.6, e[1] - 0.6, e[2]]; s.truck = s.truck || null; const sit = () => { world(s, 0, e[1] - 1.13, e[2] + 0.12, pos); show(dt, { act: 'drive' }); };
    while (!s.ready) { sit(); dt = yield; } for (let k = 1; k > 0; k -= dt / 1.9) { seatPose(s, k, dt); dt = yield; }
    if (!s.truck.ladder) { const h = s.truck.g.rotation.y, p = s.truck.g.position; dt = yield* slide(p.x - Math.sin(h) * PLAT, s.o.y + s.top[1], p.z - Math.cos(h) * PLAT, 1.2, dt); } dt = yield* climb(s, -1, dt); yield* away(s, dt);
  }
  function* away(s, dt) { const h = s.truck.g.rotation.y, f = feet(s), lad = s.truck.ladder, hatch = s.big && s.big.hatch; pos.y = s.gy + 0.05; if (hatch) { world(s, -2.4, 0, s.big.hatch.z + 1.2, _w); dt = yield* go(_w.x, _w.z, 1.7, dt); } else dt = yield* go(f[0] - Math.sin(h) * (lad ? 0.8 : 1.2) + Math.cos(h) * (lad ? 0 : 2.6), f[1] - Math.cos(h) * (lad ? 0.8 : 1.2) - Math.sin(h) * (lad ? 0 : 2.6), 1.7, dt); const c = shut(s, 1.2); c.next(); while (!c.next(dt).done) { show(dt); dt = yield; } W.face(face); finish(false); }
  function* inBig(s) {
    let dt = yield* start(s); dt = yield* outOfTheWay(s, dt); const f = feet(s), b = s.big; dt = yield* go(f[0], f[1], 1.8, dt); dt = yield* climb(s, 1, dt);
    if (b.door) { world(s, s.top[0] - 0.15, b.y, b.door.z, _w); dt = yield* slide(_w.x, _w.y, _w.z, 1.3, dt); } api.fade(); G.audio.clunk(); const r = b.rooms[0]; s.cab = b.door ? { x: r.x0 + 0.1, z: clamp(b.door.z, r.z0, r.z1), y: b.y } : { x: clamp(b.hatch.x, r.x0, r.x1), z: clamp(b.hatch.z, r.z0, r.z1), y: b.y }; hide(true); W.setFirst(B.tall < 2.35 || !!b.door); g.camYaw = !b.door ? s.yaw : s.spec.id === 'an225' ? s.yaw - PI / 2 : s.yaw - PI / 2 - 0.75; g.camPitch = -0.06; face = g.camYaw + PI; toWorld(s);
    api.msg('On board. Walk forward to the flight deck');
  }
  function* outBig(s) {
    let dt = yield; const b = s.big; api.fade(); G.audio.clunk(); hide(false); s.cab = null; W.setFirst(false); face = s.yaw - PI / 2; if (b.door) { world(s, s.top[0] - 0.15, b.y, b.door.z, pos); g.camYaw = s.yaw + PI / 2 + 0.7; const h = s.truck.g.rotation.y, p = s.truck.g.position; dt = yield* slide(p.x - Math.sin(h) * PLAT, pos.y, p.z - Math.cos(h) * PLAT, 1.3, dt); } else { g.camYaw = s.yaw + 0.9; face = s.truck.g.rotation.y; } dt = yield* climb(s, -1, dt); yield* away(s, dt);
  }

  // ---------- walking about on board
  const spot = (s) => { const c = s.cab, b = s.big, e = s.spec.cam.cockpit; if (Math.abs(c.y - b.cy) < 0.3 && c.z - e[2] < 1.5) return 'seat'; const d = b.door || b.hatch; if (Math.abs(c.y - b.y) < 0.3 && Math.hypot(c.z - d.z, c.x - (b.door ? b.rooms[0].x0 : d.x)) < (b.door ? 1.15 : 0.85)) return 'door'; return ''; };
  const roomAt = (s, x, z, y) => { let best = null, bd = 0.6; s.big.rooms.forEach((r) => { if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) return; const f = r.y1 == null ? r.y : lerp(r.y, r.y1, (z - r.z0) / (r.z1 - r.z0)), d = Math.abs(f - y); if (d < bd) { bd = d; best = f; } }); return best; };
  let stp = 0, sp = 0;
  function walkCabin(s, dt, k, J) {
    const c = s.cab, side = clamp((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + J.roll, -1, 1), fwd = clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - J.pitch, -1, 1), run = k.ShiftLeft || k.ShiftRight || J.thr > 0.4; g.camYaw += ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) * 2.1 * dt - J.lookX * 2.4 * dt; g.camPitch = clamp(g.camPitch - J.lookY * 1.6 * dt, -1.35, 1.35);
    const m = Math.min(1, Math.hypot(side, fwd)), a = g.camYaw - s.yaw, want = m > 0.05 ? m * (run ? 4 : 1.7) : 0, h = Math.atan2(-Math.sin(a) * fwd + Math.cos(a) * side, -Math.cos(a) * fwd - Math.sin(a) * side); sp += (want - sp) * (1 - Math.exp(-8 * dt)); const x0 = c.x, z0 = c.z, f0 = face; if (want) c.h = h;
    if (sp > 0.05 && c.h != null) { const n = Math.ceil(sp * dt / 0.08); for (let i = 0; i < n; i++) { const d = sp * dt / n, dx = Math.sin(c.h) * d, dz = Math.cos(c.h) * d; for (const q of [[dx, dz], [dx, 0], [0, dz]]) { const y = roomAt(s, c.x + q[0], c.z + q[1], c.y); if (y != null) { c.x += q[0]; c.z += q[1]; c.y = y; break; } } } }
    if (want) turn(c.h + s.yaw, dt, 11); toWorld(s); const v = Math.hypot(c.x - x0, c.z - z0) / Math.max(dt, 1e-4), rel = wrap(g.camYaw + PI - face); show(dt, { v: v < 0.1 ? 0 : v, turn: (face - f0) / Math.max(dt, 1e-4), look: Math.abs(rel) < 1.9 ? [rel, g.camPitch * 0.7] : null }); const q = Math.floor(man.ph * 2); if (q !== stp) { stp = q; if (v > 0.4) G.audio.step(0.6); }
  }
  G.PERSON_ACTS.over = () => ({ spine: [0.25, 0, 0], chest: [0.12, 0, 0], thighL: [-1.45, 0, 0.05], shinL: [1.7, 0, 0], thighR: [-0.1, 0, 0], shinR: [0.2, 0, 0], armL: [-0.9, 0, -0.35], foreL: [-0.5, 0, 0], armR: [-0.8, 0, 0.35], foreR: [-0.6, 0, 0], head: [0.15, 0, 0] });
  // the head keeps clear of the curve of the wall
  B.head = (o) => { if (!S || !S.cab) return o; const s = S, c = s.cab, w = Math.max(0, half(s.hull, c.z, c.y + B.eye()) - 0.32); return world(s, clamp(c.x, -w, w), c.y + B.eye(), c.z, o); };
  // standing height, bending down between the seats to look out through the windscreen
  B.eye = () => { if (!S || !S.cab) return EYE; const s = S, c = s.cab, e = Math.min(EYE, B.tall - 0.13); if (Math.abs(c.y - s.big.cy) > 0.3) return e; const z0 = s.big.rooms.reduce((m, r) => (r.y === s.big.cy ? Math.min(m, r.z0) : m), 99); return lerp(e, Math.min(e, s.big.look || s.spec.cam.cockpit[1] + 0.08 - s.big.cy), 1 - ss(0.1, 1.3, c.z - z0)); };
})();
