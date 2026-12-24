// People: Haimouni (in his flight suit or at home) and Yoshi. One continuous skin over a real skeleton, a gait taken from how people
// actually walk and run, and a small set of things they can do. Used on foot, on the boarding stairs, in the car and round the house.
//
//   const p = G.Person('pilot' | 'haimouni' | 'yoshi');  scene.add(p.root);   // feet at y = 0, facing +z, metres
//   p.update(dt, { v: speed in m/s, turn: rad/s, air: bool, act: name or null, look: [yaw, pitch] })   every frame; moving root is up to you
//   act: 'sit', 'type' (sitting, at a laptop), 'drive', 'garden' (kneeling, hands in the flowers), 'water', 'pick', 'talk', 'wave', 'climb', 'sleep' (lying on the back)
//   p.hand(side, v) / p.foot(side, v)   side -1 is x < 0 (their right), 1 is x > 0; v: a point in root's own coordinates to reach for, or null to let go
//   p.bones: hips spine chest neck head, armL foreL handL thighL shinL footL and the same with R   (L is x > 0)
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, K = G.AF, clamp = G.clamp, PI = Math.PI, { SM, cone, ell, mix3, lin } = K.sdf, ss = G.smoothstep;
  const fold = (x, y, z) => Math.sin(x * 1.7 + 1.3 * Math.sin(y * 1.1 + z)) * Math.cos(z * 1.9 + 1.1 * Math.sin(x * 1.3 - y)) + 0.5 * Math.sin(y * 2.7 + x * 2.1 + Math.sin(z * 2.3));
  const A0 = 0.49, AD = [Math.sin(A0), -Math.cos(A0), 0], LU = 0.285, LF = 0.25, LT = 0.415, LS = 0.42; // arms are modelled held a little away from the body
  const LOOK = {
    pilot: { him: true, top: 0x5b6345, leg: 0x5b6345, shoe: 0x17130f, suit: true, scale: 1 },
    haimouni: { him: true, top: 0x2c5743, leg: 0x2b3a58, shoe: 0x5a3a24, scale: 1 },
    yoshi: { him: false, top: 0xb92a3c, leg: 0xe2b08e, shoe: 0x8a2030, scale: 0.935 }
  };
  const skeleton = (him) => {
    const S = [him ? 0.178 : 0.152, him ? 1.402 : 1.396, -0.014], E = S.map((q, i) => q + AD[i] * LU), W = E.map((q, i) => q + AD[i] * LF), hx = him ? 0.092 : 0.09;
    return { S, E, W, H: [hx, 0.925, 0], N: [hx + 0.008, 0.925 - LT, 0.008], F: [hx + 0.012, 0.925 - LT - LS, -0.012] };
  };

  // ---------- body, clothes and shoes
  function bodyGeo(L) {
    const him = L.him, B = skeleton(him), at = (a, b, t) => a.map((q, i) => q + (b[i] - q) * t), Fz = L.suit ? 1.35 : 1, half = at(B.S, B.E, 0.42);
    const torso = (x, y, z) => { const a = Math.abs(x); let d;
      if (him) {
        d = ell(x, y, z, [0, 1.29, -0.008], [0.168, 0.2, 0.112]); d = SM(d, cone(a, y, z, [0.03, 1.44, -0.022], [0.15, 1.393, -0.018], 0.062, 0.058), 0.06); d = SM(d, ell(a, y, z, [0.075, 1.335, 0.058], [0.078, 0.062, 0.042]), 0.05);
        d = SM(d, ell(x, y, z, [0, 1.09, 0.002], [0.148, 0.18, 0.103]), 0.07); d = SM(d, ell(x, y, z, [0, 0.955, -0.004], [0.162, 0.1, 0.112]), 0.06); d = SM(d, ell(a, y, z, [0.07, 0.925, -0.055], [0.08, 0.085, 0.068]), 0.04);
        if (!L.suit && y < 1.06) d = SM(d, Math.max(ell(x, y, z, [0, 0.99, -0.002], [0.178, 0.2, 0.128]), Math.abs(y - 0.96) - 0.055), 0.012); // hem of the jumper
        d = SM(d, cone(x, y, z, [0, 1.44, -0.022], [0, 1.492, -0.01], 0.074, 0.066), 0.03);
      } else {
        d = ell(x, y, z, [0, 1.285, -0.006], [0.138, 0.18, 0.092]); d = SM(d, cone(a, y, z, [0.03, 1.42, -0.018], [0.13, 1.386, -0.014], 0.048, 0.045), 0.05); d = SM(d, ell(a, y, z, [0.062, 1.29, 0.062], [0.062, 0.06, 0.052]), 0.035);
        d = SM(d, ell(x, y, z, [0, 1.1, 0], [0.114, 0.16, 0.084]), 0.06); d = SM(d, ell(x, y, z, [0, 0.97, -0.004], [0.158, 0.1, 0.11]), 0.07); d = SM(d, cone(x, y, z, [0, 1.43, -0.02], [0, 1.49, -0.01], 0.05, 0.046), 0.03);
        const t = clamp((1.06 - y) / 0.52, 0, 1), an = Math.atan2(z, x), r = 0.128 + 0.165 * Math.pow(t, 0.85) + 0.012 * t * Math.sin(an * 9 + 1.5 * Math.sin(an * 2)); // the skirt, in soft pleats
        d = SM(d, Math.max((Math.hypot(x, z * 1.16) - r) * 0.86, y - 1.06, 0.545 - y), 0.02);
      }
      return d; };
    const arm = (a, y, z) => { if (him) { let d = SM(cone(a, y, z, B.S, B.E, 0.061, 0.049), cone(a, y, z, B.E, at(B.E, B.W, 0.93), 0.049, 0.037), 0.02); return d; }
      let d = SM(cone(a, y, z, B.S, B.E, 0.043, 0.034), cone(a, y, z, B.E, B.W, 0.035, 0.024), 0.02); return SM(d, cone(a, y, z, B.S, half, 0.056, 0.053), 0.006); };
    const leg = (a, y, z) => { let d;
      if (him) { d = SM(cone(a, y, z, B.H, B.N, 0.09, 0.064), cone(a, y, z, B.N, [B.F[0], 0.075, B.F[2]], 0.062, 0.056), 0.03); d = SM(d, ell(a, y, z, [B.F[0], 0.36, -0.026], [0.052, 0.12, 0.054]), 0.03); d = Math.max(d, 0.062 - y); if (L.suit) d = SM(d, Math.max(cone(a, y, z, [B.F[0], 0.27, -0.012], [B.F[0], 0.08, -0.012], 0.05, 0.048), y - 0.2), 0.004); }
      else { d = SM(cone(a, y, z, B.H, B.N, 0.078, 0.05), cone(a, y, z, B.N, [B.F[0], 0.07, B.F[2]], 0.047, 0.031), 0.03); d = SM(d, ell(a, y, z, [B.F[0], 0.37, -0.024], [0.042, 0.11, 0.044]), 0.03); }
      return d; };
    const shoe = (a, y, z) => { const k = him ? 1 : 0.82, x0 = B.F[0]; let d = cone(a, y, z, [x0, 0.05, -0.035], [x0 + 0.012, 0.036, 0.13 * k], 0.042 * k, 0.037 * k); d = SM(d, cone(a, y, z, [x0, 0.09, -0.02], [x0 + 0.003, 0.055, 0.045], 0.042 * k, 0.04 * k), 0.02); if (L.suit) d = SM(d, cone(a, y, z, [x0, 0.05, -0.02], [x0, 0.12, -0.016], 0.05, 0.05), 0.02); d = Math.max(d, 0.012 - y);
      return Math.min(d, Math.max(cone(a, 0.03, z, [x0, 0.03, -0.036], [x0 + 0.012, 0.03, 0.128 * k], 0.045 * k, 0.041 * k), Math.abs(y - 0.012) - 0.012)); };
    const wr = (x, y, z) => { // where cloth gathers: elbows, waist, crotch, behind the knees, over the shoes
      const a = Math.abs(x), g = (v, w) => Math.exp(-v * v / (w * w)), el = Math.hypot(a - B.E[0], y - B.E[1]); return Fz * (0.0009 + 0.004 * g(el, 0.06) + 0.0035 * g(y - 0.9, 0.05) + 0.003 * g(y - 0.5, 0.06) + 0.004 * g(y - 0.12, 0.05) + (L.suit ? 0.003 * g(y - 1.05, 0.05) : 0.0015 * g(y - 1.0, 0.05))); };
    const f = (x, y, z) => { const a = Math.abs(x); let d = SM(torso(x, y, z), arm(a, y, z), 0.024); let l = leg(a, y, z); if (him) { l = SM(l, leg(-a, y, z), 0.012); d = SM(d, l, 0.03); } else d = Math.min(d, l);
      if (him || y > 1.07) { if (d < 0.03) d += fold(x * 24, y * 27 + x * 9, z * 22) * wr(x, y, z) * (him || a > 0.19 ? 1 : 0.5); }
      return Math.min(d, shoe(a, y, z)); };
    const top = lin(L.top), legC = lin(L.leg), shoeC = lin(L.shoe), sk = lin(him ? 0xc08a68 : 0xd9a283), black = [0.012, 0.012, 0.013], cream = lin(0xeadfc8), sole = lin(L.suit ? 0x0d0c0b : him ? 0xd8d0c0 : 0x5a1420);
    const bl = (c, q, d) => mix3(c, q, clamp(0.5 - d / 0.011, 0, 1)), sleeve = (a, y) => (a - B.S[0]) * AD[0] + (y - B.S[1]) * AD[1] - LU * 0.42 - 0.05; // bl: q where d < 0
    const geo = K.skin(f, [-0.5, -0.004, -0.31], [0.5, 1.56, 0.31], 0.0105, (x, y, z, nx, ny, nz) => {
      const a = Math.abs(x), dt = torso(x, y, z), da = arm(a, y, z), dl = leg(a, y, z), ds = shoe(a, y, z); let c;
      if (ds < Math.min(dt, da, dl) + 0.001) { c = y < 0.025 ? sole : shoeC; if (him && y > 0.05 && z > -0.01 && z < 0.08 && Math.abs(a - B.F[0]) < 0.016 && Math.sin(z * 420) > 0.2) c = mix3(c, cream, 0.4); }
      else if (him) { c = da < dt - 0.004 ? top : bl(top, legC, y - 0.908);
        const box = (x0, x1, y0, y1) => Math.max(x0 - x, x - x1, y0 - y, y - y1);
        if (L.suit) { if (z > 0) c = mix3(c, lin(0x8a7f58), 0.6 * clamp(1.4 - a / 0.007, 0, 1) * (y > 0.86 ? 1 : 0)); // zip
          if (da > 0.02) c = bl(c, mix3(c, black, 0.3), Math.abs(y - 1.055) - 0.012);
          if (z > 0.03) { const pk = Math.max(0.045 - a, a - 0.12, 1.28 - y, y - 1.36); c = mix3(c, black, 0.35 * clamp(1 - Math.abs(pk) / 0.007, 0, 1)); c = bl(c, lin(0x15130f), box(0.045, 0.115, 1.378, 1.398)); c = bl(c, lin(0x1f4a8a), Math.hypot(x + 0.08, y - 1.392) - 0.02); }
          if (da < dt && nx * x > 0) c = bl(c, lin(x > 0 ? 0xa03030 : 0xb89a40), Math.hypot(y - 1.3, z + 0.012) - 0.032);
          if (z > 0.02 && y < 0.8) { const pk = Math.max(0.055 - a, a - 0.145, 0.6 - y, y - 0.75); c = mix3(c, black, 0.35 * clamp(1 - Math.abs(pk) / 0.007, 0, 1)); } }
        else { if (a < 0.12) c = bl(c, mix3(top, black, 0.3), 1.468 - y); if (da > 0.01) c = bl(c, mix3(c, black, 0.25), Math.abs(y - 0.928) - 0.02); if (da < dt) c = bl(c, mix3(top, black, 0.3), Math.hypot(a - B.W[0], y - B.W[1]) - 0.055);
          if (y < 0.88) { if (Math.abs(nx) > 0.93 && Math.abs(z + 0.004) < 0.007) c = mix3(c, black, 0.35); if (nz > 0) c = mix3(c, [0.12, 0.17, 0.27], 0.3 * nz * Math.exp(-Math.pow((y - 0.66) / 0.16, 2))); if (y < 0.095) c = mix3(c, black, 0.3); } } }
      else if (da < dt - 0.002) c = bl(sk, top, sleeve(a, y)); else if (dl < dt - 0.004 && y < 0.6) c = sk;
      else { c = bl(top, sk, Math.hypot(a, (y - 1.485) * 1.05) - (z > 0 ? 0.108 : 0.086)); if (y < 1.2) c = bl(c, mix3(top, black, 0.75), Math.abs(y - 1.055) - 0.011); if (y < 0.56 && ny < -0.5) c = mix3(top, black, 0.7); }
      const s = clamp(f(x + nx * 0.035, y + ny * 0.035, z + nz * 0.035) / 0.035, 0, 1), s2 = clamp(f(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012) / 0.012, 0, 1), ao = (0.45 + 0.55 * s) * (0.6 + 0.4 * s2), skn = c[0] > 0.3 && c[1] > 0.15; return [c[0] * ao, c[1] * ao * (skn ? 0.8 + 0.2 * ao : 1), c[2] * ao * (skn ? 0.75 + 0.25 * ao : 1)];
    });
    // which bones carry each point
    const P = geo.attributes.position, n = P.count, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4), I = BONE_I;
    for (let i = 0; i < n; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.abs(x), sd = x > 0 ? 'L' : 'R', w = {}, put = (b, v) => { if (v > 1e-3) w[b] = (w[b] || 0) + v; };
      const dt = torso(x, y, z), da = arm(a, y, z), ds = shoe(a, y, z), dl = Math.min(leg(a, y, z), ds), u = (a - B.E[0]) * AD[0] + (y - B.E[1]) * AD[1], us = u + LU;
      const wa = y > 0.8 ? ss(-0.035, 0.05, us) * ss(-0.02, 0.022, dt - da) : 0; let rest = 1 - wa;
      if (wa) { const wf = ss(-0.045, 0.045, u), wh = ss(LF - 0.03, LF + 0.01, u); put('arm' + sd, wa * (1 - wf)); put('fore' + sd, wa * wf * (1 - wh * 0.6)); put('hand' + sd, wa * wf * wh * 0.6); }
      let wl = !him && dl > 0.004 && y > 0.53 ? 0 : 1 - ss(0.82, 0.985, y + (z < 0 ? 0.03 : 0)); if (him && wa > 0.5) wl = 0;
      if (!him && !wl && y < 1.0) { const q = 0.92 * (1 - ss(0.72, 1.0, y)), lr = ss(-0.1, 0.1, x); put('thighL', rest * q * lr); put('thighR', rest * q * (1 - lr)); rest *= 1 - q; }
      else if (wl) { const lr = y > 0.8 ? ss(-0.03, 0.03, x) : x > 0 ? 1 : 0; [['L', lr], ['R', 1 - lr]].forEach((q) => { const k = rest * wl * q[1]; if (k < 1e-3) return; const wk = 1 - ss(B.N[1] - 0.055, B.N[1] + 0.055, y), wfo = ds < 0.004 ? (y < 0.12 ? 1 : 1 - ss(0.12, 0.2, y)) : 1 - ss(0.05, 0.13, y); put('thigh' + q[0], k * (1 - wk)); put('shin' + q[0], k * wk * (1 - wfo)); put('foot' + q[0], k * wk * wfo); }); rest *= 1 - wl; }
      if (rest > 1e-3) { const s1 = ss(0.98, 1.12, y), s2 = ss(1.12, 1.3, y), s3 = ss(1.44, 1.52, y); put('hips', rest * (1 - s1)); put('spine', rest * s1 * (1 - s2)); put('chest', rest * s1 * s2 * (1 - s3)); put('neck', rest * s1 * s2 * s3); }
      const e = Object.keys(w).map((k) => [I[k], w[k]]).sort((p, q) => q[1] - p[1]).slice(0, 4), t = e.reduce((p, q) => p + q[1], 0) || 1; e.forEach((q, j) => { SI[i * 4 + j] = q[0]; SW[i * 4 + j] = q[1] / t; });
    }
    geo.setAttribute('skinIndex', new T.BufferAttribute(SI, 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(SW, 4));
    if (!him) { // with the thighs up, the skirt lies along them instead of standing out like a bell
      const D = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.abs(x); if (y > 1.04 || y < 0.53 || leg(a, y, z) < 0.003 || arm(a, y, z) < 0.004) continue; const t = ss(0, 1, (1.04 - y) / 0.4); D[i * 3] = -x * 0.38 * t; D[i * 3 + 2] = -(z - 0.01) * 0.6 * t; }
      geo.morphAttributes.position = [new T.BufferAttribute(D, 3)]; geo.morphTargetsRelative = true; }
    return geo;
  }
  const BONES = [['hips', null], ['spine', 'hips'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck']], BONE_I = {};
  ['L', 'R'].forEach((s) => BONES.push(['arm' + s, 'chest'], ['fore' + s, 'arm' + s], ['hand' + s, 'fore' + s], ['thigh' + s, 'hips'], ['shin' + s, 'thigh' + s], ['foot' + s, 'shin' + s])); BONES.forEach((b, i) => { BONE_I[b[0]] = i; });

  // ---------- a hand at rest: origin at the wrist, fingers down -y, thumb towards +z, palm towards -x (the left hand; the other is mirrored)
  function handGeo(him) {
    const k = him ? 1 : 0.86, r = him ? 1 : 0.86, fx = [0.004, 0.0, -0.001, 0.003], fz = [0.03, 0.0105, -0.0085, -0.026], len = [[0.04, 0.026, 0.02], [0.045, 0.029, 0.021], [0.042, 0.027, 0.02], [0.032, 0.02, 0.018]], bend = [0.28, 0.36, 0.44, 0.52], F = [];
    for (let i = 0; i < 4; i++) { let p = [fx[i] * k, -0.092 * k + (i === 3 ? 0.008 : i === 0 ? 0.003 : 0), fz[i] * k], a = bend[i] * 0.6; const q = [p]; for (let j = 0; j < 3; j++) { p = [p[0] - Math.sin(a) * len[i][j] * k, p[1] - Math.cos(a) * len[i][j] * k, p[2] + (fz[i] * 0.05)]; q.push(p); a += bend[i] * (j ? 0.6 : 1); } F.push(q); }
    const th = [[-0.004, -0.022, 0.022], [-0.016, -0.05, 0.043], [-0.023, -0.08, 0.05], [-0.028, -0.103, 0.049]].map((q) => q.map((v) => v * k)), R = [0.0092, 0.0095, 0.009, 0.0078].map((q) => q * r);
    const f = (x, y, z) => { let d = SM(cone(x, y, z, [0, him ? 0.022 : 0.04, 0.007], [0, -0.004, 0.008], 0.0195 * r, 0.02 * r), cone(x, y, z, [0, him ? 0.022 : 0.04, -0.007], [0, -0.004, -0.008], 0.0195 * r, 0.02 * r), 0.01);
      for (let i = 0; i < 4; i++) d = SM(d, cone(x, y, z, [0.001, -0.012 * k, fz[i] * 0.55 * k], F[i][0], 0.0145 * r, 0.0118 * r), 0.011); d = SM(d, cone(x, y, z, th[0], th[1], 0.0165 * r, 0.0125 * r), 0.014);
      let q = 1; for (let i = 0; i < 4; i++) { const p = F[i]; q = Math.min(q, SM(SM(cone(x, y, z, p[0], p[1], R[i] * 1.12, R[i]), cone(x, y, z, p[1], p[2], R[i], R[i] * 0.93), 0.002), cone(x, y, z, p[2], p[3], R[i] * 0.93, R[i] * 0.78), 0.002)); } d = SM(d, q, 0.005);
      return SM(d, SM(cone(x, y, z, th[1], th[2], 0.0118 * r, 0.0105 * r), cone(x, y, z, th[2], th[3], 0.0105 * r, 0.0085 * r), 0.002), 0.004); };
    const sk = lin(him ? 0xc08a68 : 0xd9a283), red = lin(him ? 0xa9664e : 0xc97f6a), nail = lin(him ? 0xd8ab94 : 0xb92a3c);
    return K.skin(f, [-0.075, -0.225 * k, -0.055], [0.045, 0.075, 0.075], 0.0036, (x, y, z, nx, ny, nz) => { let c = sk, q = 0; F.forEach((p) => p.slice(0, 3).forEach((b) => { q = Math.max(q, 1 - Math.hypot(x - b[0], y - b[1], z - b[2]) / 0.015); })); if (nx > 0) c = mix3(c, red, clamp(q, 0, 0.45)); if (nx > 0.35) F.forEach((p, i) => { if (Math.hypot(y - p[3][1] - 0.002, z - p[3][2]) < R[i] * 0.72) c = nail; });
      const s = clamp(f(x + nx * 0.006, y + ny * 0.006, z + nz * 0.006) / 0.006, 0, 1), ao = 0.45 + 0.55 * s; return [c[0] * ao, c[1] * ao * (0.72 + 0.28 * ao), c[2] * ao * (0.68 + 0.32 * ao)]; });
  }

  // ---------- head; the origin is between the ears, looking down +z
  const EY = [0.0312, 0.0125, 0.0705];
  function headGeo(him) {
    const sk = lin(him ? 0xc08a68 : 0xd9a283), lip = lin(him ? 0xa5604e : 0xb63c48), hair = lin(him ? 0x1e1611 : 0x4a2c1a), brow = lin(him ? 0x1e1611 : 0x4a2f1e), beard = lin(0x4a382e), red = lin(him ? 0xb47058 : 0xd98a78);
    const jw = him ? 1 : 0.86, streak = (x, y, z) => Math.sin(Math.atan2(x, z + 0.02) * 62 + Math.sin(y * 45) * 1.4) * 0.5 + Math.sin(Math.atan2(x, z) * 23 + y * 30) * 0.5;
    const face = (x, y, z) => { const a = Math.abs(x); let d = ell(x, y, z, [0, 0.043, -0.008], [0.076, 0.089, 0.094]); d = SM(d, ell(x, y, z, [0, -0.018, 0.028], [0.06 * (him ? 1 : 0.95), 0.07, 0.063]), 0.03); d = SM(d, cone(a, y, z, [0.049 * jw, -0.042, -0.01], [0.004, -0.083, him ? 0.066 : 0.064], him ? 0.02 : 0.017, him ? 0.021 : 0.0165), 0.03); d = SM(d, ell(a, y, z, [0.033, -0.036, 0.03], [him ? 0.034 : 0.031, 0.046, 0.05]), 0.025); d = SM(d, ell(x, y, z, [0, -0.043, 0.052], [0.034, 0.032, 0.041]), 0.02);
      d = SM(d, cone(a, y, z, [0.006, 0.036, 0.089], [0.043, 0.032, 0.069], him ? 0.009 : 0.007, 0.007), 0.013); d = -SM(-d, ell(a, y, z, [0.032, 0.0115, 0.1], [0.019, 0.0125, 0.02]), 0.012);
      d = SM(d, cone(a, y, z, [0, 0.018, 0.092], [0, -0.0175, him ? 0.106 : 0.1025], him ? 0.0068 : 0.0055, him ? 0.0098 : 0.0082), 0.012); d = SM(d, ell(a, y, z, [him ? 0.0118 : 0.0098, -0.022, 0.0955], [0.0078, 0.0066, 0.0105]), 0.007); d = -SM(-d, ell(a, y, z, [0.0062, -0.0305, 0.1], [0.0032, 0.0032, 0.005]), 0.003); d = SM(d, ell(a, y, z, [0.045, -0.012, 0.06], [0.018, 0.014, 0.015]), 0.02);
      const smile = a * a * 5; d = SM(d, ell(x, y - smile, z, [0, -0.0462, 0.0868], [0.0225, him ? 0.0042 : 0.005, 0.009]), 0.0025); d = SM(d, ell(x, y - smile, z, [0, -0.0552, 0.0855], [0.019, him ? 0.005 : 0.006, 0.0095]), 0.0025); d = Math.max(d, -ell(x, y - smile, z, [0, -0.0503, 0.0955], [0.021, 0.0008, 0.006]));
      let e = ell(a, y, z, [0.0785, 0.004, -0.016], [0.0072, 0.028, 0.017]); e = Math.max(e, -ell(a, y, z, [0.0855, 0.006, -0.012], [0.0052, 0.018, 0.009])); d = SM(d, e, 0.005);
      return SM(d, cone(x, y, z, [0, -0.05, -0.03], [0, -0.17, -0.035], him ? 0.054 : 0.044, him ? 0.06 : 0.047), 0.03); };
    const hd = him ? (x, y, z) => ell(x, y, z, [0, 0.05, -0.012], [0.081, 0.095, 0.101]) + 0.0007 * streak(x, y, z) + clamp((0.052 - y - (z > 0.02 ? (z - 0.02) * 1.0 : 0) * -1 - (z < -0.03 ? (-z - 0.03) * 1.3 : 0)) * 0.55, 0, 0.05) + clamp((z - 0.05) * 0.62 - (y - 0.088) * 0.45, 0, 0.03)
      : (x, y, z) => { const a = Math.abs(x); let d = ell(x, y, z, [0, 0.05, -0.014], [0.09, 0.1, 0.108]); d = SM(d, ell(x, y, z, [0, -0.09, -0.075], [0.096, 0.17, 0.042]), 0.05); d = SM(d, cone(a, y, z, [0.078, 0.05, 0.0], [0.092, -0.15, -0.02], 0.022, 0.017), 0.03); d += 0.001 * streak(x, y, z);
        return Math.max(d, -ell(x, y, z, [0, -0.02, 0.085], [0.0655, 0.098, 0.1])); };
    const f = (x, y, z) => Math.min(face(x, y, z), hd(x, y, z));
    return K.skin(f, [-0.125, him ? -0.17 : -0.28, -0.14], [0.125, 0.16, 0.135], 0.0029, (x, y, z, nx, ny, nz) => {
      const a = Math.abs(x); let c = sk, skn = true; const bw = him ? 0.0042 : 0.0026, by = 0.0365 + 0.006 * Math.sin((a - 0.012) / 0.036 * PI) - (a - 0.03) * 0.02, smile = a * a * 5, yy = y - smile;
      if (hd(x, y, z) < face(x, y, z)) { const s = streak(x, y, z); c = mix3(hair, him ? [0.05, 0.038, 0.03] : [0.2, 0.1, 0.05], 0.3 + 0.3 * s); skn = false; }
      else if (a > 0.012 && a < 0.049 && Math.abs(y - by) < bw * (1.25 - (a - 0.012) * 14) && z > 0.05) { c = mix3(brow, sk, 0.12 + 0.12 * Math.sin(a * 1500 + y * 700)); skn = false; }
      else if (him && z > -0.012 && y < -0.012 - (z > 0.07 ? 0.017 : 0) && y > -0.108) c = mix3(sk, beard, (0.34 + 0.2 * Math.sin(x * 1900) * Math.sin(y * 1700 + z * 900)) * ss(-0.012, 0.012, z) * (1 - ss(-0.03, -0.012, y)));
      const ck0 = c === sk;
      if (skn && z > 0.07) { const q = Math.max(Math.abs(yy + 0.0508) - (him ? 0.0078 : 0.0092) * Math.sqrt(Math.max(0, 1 - Math.pow(a / 0.0225, 2))), a - 0.0225); c = mix3(c, lip, clamp(0.5 - q / 0.003, 0, 1) * (him ? 0.75 : 0.9)); c = mix3(c, [0.08, 0.02, 0.02], 0.75 * clamp(1.2 - Math.abs(yy + 0.0503) / 0.0016, 0, 1) * (a < 0.0205 ? 1 : 0)); }
      if (skn && ck0) { const ck = Math.exp(-(Math.pow((a - 0.045) / 0.02, 2) + Math.pow((y + 0.015) / 0.018, 2))) * (z > 0.03 ? 1 : 0), ns = Math.exp(-Math.pow(Math.hypot(x, y + 0.02, z - 0.112) / 0.014, 2)); c = mix3(c, red, clamp(ck * (him ? 0.3 : 0.5) + ns * 0.35, 0, 0.6)); }
      const s = clamp(f(x + nx * 0.01, y + ny * 0.01, z + nz * 0.01) / 0.01, 0, 1), ao = 0.45 + 0.55 * s; return [c[0] * ao, c[1] * ao * (skn ? 0.78 + 0.22 * s : 1), c[2] * ao * (skn ? 0.72 + 0.28 * s : 1)]; });
  }
  function eyeGeo(him) { // the ball with its iris, looking down +z
    const g = new T.SphereGeometry(0.0128, 28, 20).rotateX(PI / 2), P = g.attributes.position, c = [], iris = lin(him ? 0x4a2c18 : 0x5a3a1c); for (let i = 0; i < P.count; i++) { const a = P.getZ(i) > 0 ? Math.hypot(P.getX(i), P.getY(i)) / 0.0128 : 1; const q = a < 0.17 ? [0.004, 0.003, 0.003] : a < 0.42 ? mix3(iris, [0.01, 0.006, 0.004], a > 0.37 ? 0.7 : 0) : [0.62, 0.59, 0.56]; c.push(...q); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
  }

  // ---------- cloth: a weave and a skin grain that are only worked out up close
  function cloth(kind) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'skin' ? 0.55 : 0.88 });
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vRest; float pH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float pN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(pH(i), pH(i + vec3(1, 0, 0)), f.x), mix(pH(i + vec3(0, 1, 0)), pH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(pH(i + vec3(0, 0, 1)), pH(i + vec3(1, 0, 1)), f.x), mix(pH(i + vec3(0, 1, 1)), pH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float near = 1.0 - smoothstep(2.5, 6.0, length(vViewPosition)); if (near > 0.0) { float h = ${kind === 'skin' ? 'pN(vRest * 650.0) * 0.00012' : 'pN(vRest * vec3(420.0, 210.0, 420.0)) * 0.0004 + pN(vRest * 90.0) * 0.0009'} * near;
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float d = dot(sx, a); normal = normalize(abs(d) * normal - sign(d) * (dFdx(h) * a + dFdy(h) * b)); } }`);
    };
    m.customProgramCacheKey = () => 'person-' + kind; return G.sunShadow(m);
  }
  const MAT = {}, GEO = {}, once = (o, k, f) => o[k] || (o[k] = f());

  // ---------- how joints turn through one stride (degrees, from heel strike to the next heel strike of the same foot)
  const curve = (pts) => { const n = 64, out = new Float32Array(n), N = pts.length; for (let i = 0; i < n; i++) { const t = i / n; let j = 0; while (j < N - 1 && pts[j + 1][0] <= t) j++; const q = (m) => { const w = Math.floor(m / N), p = pts[((m % N) + N) % N]; return [p[0] + w, p[1]]; }, a = q(j - 1), b = q(j), c = q(j + 1), d = q(j + 2), u = (t - b[0]) / (c[0] - b[0]), m1 = (c[1] - a[1]) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (d[1] - b[1]) / (d[0] - b[0]) * (c[0] - b[0]), u2 = u * u, u3 = u2 * u; out[i] = ((2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c[1] + (u3 - u2) * m2) * PI / 180; } return (t) => { t = (t - Math.floor(t)) * n; const i = Math.floor(t), k = t - i; return out[i % n] * (1 - k) + out[(i + 1) % n] * k; }; };
  const WALK = { hip: curve([[0, 27], [0.12, 23], [0.3, 6], [0.5, -11], [0.6, -5], [0.75, 19], [0.87, 29]]), knee: curve([[0, 4], [0.13, 17], [0.3, 7], [0.42, 6], [0.52, 14], [0.62, 40], [0.73, 61], [0.87, 26], [0.96, 4]]), ank: curve([[0, 2], [0.07, -6], [0.3, 7], [0.46, 11], [0.61, -17], [0.76, 0], [0.9, 3]]) };
  const RUNC = { hip: curve([[0, 36], [0.14, 28], [0.28, 2], [0.38, -16], [0.5, -9], [0.68, 32], [0.84, 54]]), knee: curve([[0, 20], [0.13, 43], [0.28, 24], [0.38, 17], [0.52, 68], [0.67, 108], [0.83, 66], [0.95, 24]]), ank: curve([[0, 5], [0.14, 21], [0.28, 2], [0.38, -24], [0.52, -12], [0.75, 0]]) };

  const _q = new T.Quaternion(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _m = new T.Matrix4(), _e = new T.Euler(), DOWN = new V3(0, -1, 0);
  class Person {
    constructor(look) {
      const L = LOOK[look] || LOOK.pilot, him = L.him, B = this.B = skeleton(him), root = this.root = new T.Group(), in_ = this.in = new T.Group(), b = this.bones = {}; this.look = look; this.him = him; this.scale = L.scale; in_.scale.setScalar(L.scale); root.add(in_);
      const at = { hips: [0, 0.96, 0], spine: [0, 1.07, -0.01], chest: [0, 1.22, -0.01], neck: [0, 1.47, -0.015], head: [0, 1.545, 0.0] }; [['L', 1], ['R', -1]].forEach((q) => { const m = (p) => [p[0] * q[1], p[1], p[2]]; at['arm' + q[0]] = m(B.S); at['fore' + q[0]] = m(B.E); at['hand' + q[0]] = m(B.W); at['thigh' + q[0]] = m(B.H); at['shin' + q[0]] = m(B.N); at['foot' + q[0]] = m(B.F); });
      const list = BONES.map((d) => { const o = b[d[0]] = new T.Bone(), p = d[1] ? at[d[1]] : [0, 0, 0], s = at[d[0]]; o.position.set(s[0] - p[0], s[1] - p[1], s[2] - p[2]); (d[1] ? b[d[1]] : in_).add(o); return o; }); in_.updateMatrixWorld(true);
      const skel = new T.Skeleton(list, BONES.map((d) => new T.Matrix4().makeTranslation(-at[d[0]][0], -at[d[0]][1], -at[d[0]][2])));
      const body = this.body = new T.SkinnedMesh(once(GEO, 'b' + look, () => bodyGeo(L)), once(MAT, 'cloth', () => cloth('cloth'))); body.bindMode = 'attached'; body.bind(skel, new T.Matrix4()); body.boundingSphere = new T.Sphere(new V3(0, 0.9, 0), 1.7); body.castShadow = body.receiveShadow = true; in_.add(body); if (!him) body.onBeforeRender = () => { body.morphTargetInfluences[0] = clamp((-b.thighL.rotation.x - b.thighR.rotation.x) / 2 / 1.25 - 0.15, 0, 1); };
      const skin = once(MAT, 'skin', () => cloth('skin')), add = (bone, geo, mat, x, y, z) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; b[bone].add(m); return m; };
      const head = this.head = add('head', once(GEO, 'h' + him, () => headGeo(him)), skin, 0, 0.055, 0.012), em = once(MAT, 'eye', () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.12 }));
      const lidG = once(GEO, 'lid' + him, () => { const g = new T.SphereGeometry(0.0141, 24, 12, 0, 2 * PI, 0, PI / 2), P = g.attributes.position, n = P.count, c = lin(him ? 0xb07c5e : 0xcd957a), k = [0.03, 0.018, 0.013], col = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.set(P.getY(i) < 0.0004 ? k : c, i * 3); // the edge carries the lashes
         g.setAttribute('color', new T.BufferAttribute(col, 3)); return g; });
      this.eyes = [1, -1].map((s) => { const e = new T.Mesh(once(GEO, 'e' + him, () => eyeGeo(him)), em); e.position.set(EY[0] * s, EY[1], EY[2]); head.add(e); return e; }); this.lids = [1, -1].map((s) => { const e = new T.Mesh(lidG, skin), u = new T.Mesh(lidG, skin); e.position.set(EY[0] * s, EY[1], EY[2]); u.position.copy(e.position); u.rotation.x = PI + 0.42; head.add(e, u); return e; });
      ['L', 'R'].forEach((s, i) => { const h = add('hand' + s, once(GEO, 'p' + him, () => handGeo(him)), skin, 0, 0, 0); h.rotation.z = (i ? -1 : 1) * A0; if (i) h.scale.x = -1; });
      if (look === 'pilot') this.glasses();
      this.ph = Math.random(); this.t = Math.random() * 20; this.v = 0; this.w = {}; this.lean = 0; this.turn = 0; this.reach = {}; this.lk = [0, 0]; this.blink = 2; this.update(0.001, {});
    }
    glasses() { // aviators
      const g = new T.Group(), gold = once(MAT, 'gold', () => new T.MeshStandardMaterial({ color: 0xb09040, metalness: 0.9, roughness: 0.25 })), lens = once(MAT, 'lens', () => new T.MeshStandardMaterial({ color: 0x14100c, metalness: 0.4, roughness: 0.08 }));
      const sh = new T.Shape(); for (let i = 0; i <= 28; i++) { const a = i / 28 * 2 * PI, x = Math.cos(a) * 0.0265, y = Math.sin(a) * 0.022 - (Math.sin(a) < 0 ? 0.003 * (1 + Math.cos(a)) : 0); if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
      [1, -1].forEach((s) => { const l = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false }), lens); l.position.set(0.0325 * s, 0.009, 0.0985); l.rotation.y = s * 0.2; if (s > 0) l.scale.x = -1; g.add(l); l.material.side = T.DoubleSide; const p0 = new V3(0.058 * s, 0.018, 0.092), p1 = new V3(0.083 * s, 0.02, -0.012), e = new T.Mesh(new T.CylinderGeometry(0.0011, 0.0011, p0.distanceTo(p1), 6), gold); e.position.copy(p0).lerp(p1, 0.5); e.quaternion.setFromUnitVectors(new V3(0, 1, 0), p1.sub(p0).normalize()); g.add(e); const rim = new T.Mesh(new T.TorusGeometry(0.0255, 0.0009, 6, 28), gold); rim.scale.y = 0.86; rim.position.copy(l.position); rim.position.y -= 0.001; rim.rotation.y = s * 0.2; g.add(rim); });
      const br = new T.Mesh(new T.CylinderGeometry(0.0011, 0.0011, 0.022, 6), gold); br.rotation.z = PI / 2; br.position.set(0, 0.02, 0.104); g.add(br); this.head.add(g); this.shades = g;
    }
    hand(side, v) { this.reach[side > 0 ? 'armL' : 'armR'] = v ? (this.reach[side > 0 ? 'armL' : 'armR'] || new V3()).copy(v) : null; }
    foot(side, v) { this.reach[side > 0 ? 'thighL' : 'thighR'] = v ? (this.reach[side > 0 ? 'thighL' : 'thighR'] || new V3()).copy(v) : null; }

    update(dt, o) {
      const b = this.bones, B = this.B, him = this.him; this.t += dt; const t = this.t, e = (k) => 1 - Math.exp(-k * dt), want = Math.max(0, o.v || 0) / this.scale; this.v += (want - this.v) * e(12); const v = this.v < 0.03 ? 0 : this.v;
      // what they are doing fades in and out
      const act = o.act || null, W = this.w; if (act && !W[act]) W[act] = 1e-4; if (act !== this.act) { this.act = act; this.actT = 0; } this.actT += dt; let busy = 0; for (const k in W) { W[k] += ((k === act ? 1 : 0) - W[k]) * e(o.snap ? 1e3 : 5.5); if (W[k] < 1e-3 && k !== act) delete W[k]; else busy = Math.max(busy, W[k]); }
      const run = ss(2.3, 3.4, v), mv = ss(0, 0.9, v) * (1 - busy), stride = v < 2.6 ? 0.72 + 0.52 * v : Math.max(0.72 + 0.52 * v, v / 1.48); this.ph = (this.ph + (v > 0 ? v * dt / stride : 0)) % 1; const amp = mv * (run > 0 ? 1 : clamp(0.45 + v * 0.4, 0, 1.12)), R = run * clamp(0.62 + v * 0.06, 0.7, 1.1);
      const mix = (c, p) => WALK[c](p) * amp * (1 - run) + RUNC[c](p) * R * mv, ph = this.ph, s1 = Math.sin(ph * 2 * PI), c1 = Math.cos(ph * 2 * PI);
      this.turn += ((o.turn || 0) - this.turn) * e(6); const acc = clamp((want - this.v) * 0.05, -0.1, 0.14); this.lean += (acc - this.lean) * e(8);
      const air = this.air = (this.air || 0) + ((o.air ? 1 : 0) - (this.air || 0)) * e(12), br = Math.sin(t * 1.45), idle = (1 - mv) * (1 - busy), sway = Math.sin(t * 0.43) * idle;
      // pelvis and spine: they turn against each other, and the hips dip on the side of the swinging leg
      const tw = (0.09 + 0.05 * run) * mv, P = {}; const set = (n, x, y, z) => { P[n] = [x || 0, y || 0, z || 0]; };
      set('hips', 0.03 * mv + 0.07 * run, -c1 * tw * (him ? 1 : 1.2), s1 * (him ? 0.035 : 0.065) * mv + sway * 0.03 - this.turn * 0.03 * mv); set('spine', 0.02 * br * 0.4 + 0.03 * mv + 0.05 * run + this.lean, c1 * tw * 0.9, -s1 * 0.03 * mv - sway * 0.03); set('chest', 0.014 * br + 0.04 * run, c1 * tw * 1.1 + this.turn * 0.04 * mv, -s1 * 0.015 * mv - sway * 0.012);
      this.lk[0] += (clamp(o.look ? o.look[0] : idle * 0.3 * Math.sin(t * 0.31) * Math.sin(t * 0.17), -1.1, 1.1) - this.lk[0]) * e(4); this.lk[1] += (clamp(o.look ? o.look[1] : 0.03 * Math.sin(t * 0.4), -0.6, 0.6) - this.lk[1]) * e(4); // look: yaw to their left, pitch up
      set('neck', -0.05 * run - 0.02 - this.lk[1] * 0.4, this.lk[0] * 0.4 - c1 * tw * 0.5, 0); set('head', -0.05 * mv - 0.08 * run - this.lk[1] * 0.6, this.lk[0] * 0.6 - c1 * tw * 0.5, s1 * 0.012 * mv);
      [['L', 1, 0], ['R', -1, 0.5]].forEach((q) => { const sd = q[1], p = ph + q[2], h = mix('hip', p), k = mix('knee', p), a = mix('ank', p), sw = -Math.sin((p + 0.21) * 2 * PI) * mv; // each arm swings with the other leg
        set('thigh' + q[0], -h * (1 - air) - air * (sd > 0 ? 0.75 : 0.15) - sway * 0.02, 0.06 * sd, sd * (0.035 + 0.015 * idle) - 0.035 * mv * sd - sway * 0.03); set('shin' + q[0], k * (1 - air) + air * (sd > 0 ? 1.0 : 0.6) + 0.02, 0, 0); set('foot' + q[0], -a + air * 0.4, 0.08 * sd * idle, -sd * 0.02);
        const as = (0.36 + 0.42 * run) * (0.55 + 0.45 * clamp(v / 1.5, 0, 1)); set('arm' + q[0], sw * as + 0.05 * run + 0.03 - air * 0.4, -sd * 0.16 * run, -sd * (A0 - 0.055 - 0.1 * run - air * 0.5 - 0.012 * br)); set('fore' + q[0], -(0.2 + 0.12 * mv * Math.max(0, -sw) + 1.25 * run + 0.25 * run * -sw), -sd * (0.35 * run), sd * 0.05); set('hand' + q[0], 0, -sd * 0.3, sd * 0.06); });
      let y = null, dz = 0, lie = 0;
      for (const k in W) { const w = W[k], F = ACT[k]; if (!F) continue; const Q = F(t, this.actT, him, v); for (const n in Q) { if (n === 'y') { y = (y === null ? 0 : y) + Q.y * w; continue; } if (n === 'z') { dz += Q.z * w; continue; } if (n === 'lie') { lie += Q.lie * w; continue; } const p = P[n], q = Q[n]; for (let i = 0; i < 3; i++) p[i] += (q[i] - p[i]) * w; } }
      for (const n in P) { const p = P[n]; b[n].rotation.set(p[0], p[1], p[2]); }
      // stand on the ground: the lowest point of either sole touches it; a run leaves it for a moment twice a stride
      let low = 1e9; if (busy < 0.999) [['L'], ['R']].forEach((q) => { const h = -P['thigh' + q[0]][0] - P.hips[0], k = P['shin' + q[0]][0], f = P['foot' + q[0]][0], a = h - k, ay = -LT * Math.cos(h) - LS * Math.cos(a), g = a - f, cs = Math.cos(g), sn = Math.sin(g); low = Math.min(low, ay - 0.09 * cs - 0.075 * sn, ay - 0.09 * cs + 0.15 * sn); });
      const stand = low > 1e8 ? 0.96 : 0.035 - low + run * mv * 0.055 * Math.max(0, -Math.cos((ph - 0.17) * 4 * PI)); b.hips.position.set(-s1 * 0.018 * mv * (1 - run) + sway * 0.022, stand * (1 - (y === null ? 0 : busy)) + (y === null ? 0 : y + stand * 0), dz); if (y !== null && busy < 0.999) b.hips.position.y = stand * (1 - busy) + y;
      this.in.rotation.x = -lie * PI / 2; this.in.position.y = lie * 0.12;
      // hands and feet that hold on to something
      for (const k in this.reach) if (this.reach[k]) this.ik(k, this.reach[k]);
      // eyes: blink now and then
      this.blink -= dt; const shut = act === 'sleep' || this.blink < 0; if (this.blink < -0.12) this.blink = 1.5 + Math.random() * 4; this.lids.forEach((l) => { l.rotation.x = shut ? 0.42 : -0.3; }); const ex = clamp(Math.sin(t * 0.7) * Math.sin(t * 0.23) * 0.25, -0.2, 0.2); this.eyes.forEach((q) => { q.rotation.set(0.02, ex, 0); });
    }
    // two-bone reach: the elbow or knee is found from the lengths of the two bones; to: in root's coordinates
    ik(name, to) {
      const b = this.bones, arm = name[0] === 'a', up = b[name], s = name[name.length - 1], lo = b[(arm ? 'fore' : 'shin') + s], end = b[(arm ? 'hand' : 'foot') + s], par = up.parent, sd = s === 'L' ? 1 : -1, l1 = lo.position.length(), l2 = end.position.length();
      this.in.updateMatrix(); par.updateMatrix(); _m.copy(par.matrix); for (let o = par.parent; o && o !== this.root; o = o.parent) { o.updateMatrix(); _m.premultiply(o.matrix); } _a.copy(to).applyMatrix4(_m.invert()).sub(up.position); // the target, from the shoulder or hip
      const D = clamp(_a.length(), 0.08, l1 + l2 - 0.003); _a.normalize(); const p = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - p * p)); if (arm) _b.set(sd * 0.55, -0.75, -0.45); else _b.set(sd * 0.15, 0.1, 1); _b.addScaledVector(_a, -_b.dot(_a)).normalize();
      _c.copy(_a).multiplyScalar(p).addScaledVector(_b, h); _d.copy(_a).multiplyScalar(D).sub(_c); // elbow, and from there to the hand
      up.quaternion.setFromUnitVectors(_b.copy(lo.position).normalize(), _c.normalize()); _q.copy(up.quaternion).invert(); _d.applyQuaternion(_q).normalize(); lo.quaternion.setFromUnitVectors(_b.copy(end.position).normalize(), _d);
      if (!arm) { _q.copy(up.quaternion).multiply(lo.quaternion).premultiply(par.quaternion).invert(); end.quaternion.copy(_q); }
    }
    // where a bone is, in root's coordinates
    where(name, out) { const o = this.bones[name]; this.root.updateMatrixWorld(true); return this.root.worldToLocal(out.setFromMatrixPosition(o.matrixWorld)); }
  }

  // ---------- things they do: joint angles, y = height of the hips
  const sit = (kn, hy) => ({ y: hy, hips: [-0.12, 0, 0], spine: [0.08, 0, 0], chest: [0.05, 0, 0], thighL: [-1.45, 0.12, 0.05], thighR: [-1.45, -0.12, -0.05], shinL: [kn, 0, 0], shinR: [kn, 0, 0], footL: [0.02, 0, 0], footR: [0.02, 0, 0] });
  const arms = (o, a, f, h) => { ['L', 'R'].forEach((s, i) => { const q = i ? -1 : 1; o['arm' + s] = [a[0], a[1] * q, -q * (A0 - a[2])]; o['fore' + s] = [f[0], f[1] * q, f[2] * q]; o['hand' + s] = [h[0], h[1] * q, h[2] * q]; }); return o; };
  const ACT = G.PERSON_ACTS = {
    sit: (t) => Object.assign(arms(sit(1.45, 0.52), [-0.12, 0.05, 0.12], [-1.05, -0.2, 0], [0.12, -1.2, 0]), { head: [0.02 + 0.04 * Math.sin(t * 0.5), 0.25 * Math.sin(t * 0.21), 0] }),
    type: (t) => { const o = arms(sit(1.45, 0.52), [-0.42, 0.1, 0.1], [-1.05, -0.4, 0], [-0.05, -1.35, 0]); o.spine = [0.18, 0, 0]; o.head = [0.22 + 0.03 * Math.sin(t * 0.7), 0.05 * Math.sin(t * 0.4), 0]; o.handL[0] += 0.09 * Math.sin(t * 13) * Math.max(0, Math.sin(t * 1.7)); o.handR[0] += 0.09 * Math.sin(t * 11 + 1) * Math.max(0, Math.sin(t * 1.3 + 1)); return o; },
    drive: () => arms(Object.assign(sit(1.05, 0.5), { hips: [-0.3, 0, 0] }), [-0.9, 0.1, 0.1], [-0.6, -0.2, 0], [-0.1, -0.5, 0]),
    garden: (t) => { const s = Math.sin(t * 1.6), o = { y: 0.52, z: 0, hips: [0.45, 0, 0], spine: [0.32, 0, 0], chest: [0.2, 0.06 * s, 0], neck: [0.05, 0, 0], head: [0.02, 0.12 * Math.sin(t * 0.6), 0], thighL: [-1.98, 0.1, 0.06], thighR: [-0.5, -0.05, -0.04], shinL: [1.55, 0, 0], shinR: [1.62, 0, 0], footL: [-0.02, 0, 0], footR: [0.75, 0, 0] }; arms(o, [-1.15, 0.05, 0.05], [-0.45, -0.25, 0], [-0.1, -0.7, 0]); o.armR[0] += 0.18 * s; o.foreR[0] += 0.22 * s; o.armL[0] += 0.1 * Math.sin(t * 1.1 + 1); o.foreL[0] -= 0.12 * Math.sin(t * 1.1 + 1); return o; },
    water: (t) => ({ armR: [-0.75, 0, A0 - 0.12], foreR: [-0.75, 0.1, 0], handR: [0.25 + 0.08 * Math.sin(t * 1.2), -0.2, 0], head: [0.22, -0.1 + 0.15 * Math.sin(t * 0.6), 0], spine: [0.08, -0.08 + 0.12 * Math.sin(t * 0.6), 0] }),
    pick: (t) => { const s = 0.5 - 0.5 * Math.cos(t * 1.5), o = { spine: [0.12 + 0.18 * s, 0, 0], chest: [0.1 * s, 0, 0], head: [0.15, 0, 0] }; arms(o, [-1.0 - 0.3 * s, 0.05, 0.08], [-0.75 + 0.5 * s, -0.3, 0], [0, -0.8, 0]); return o; },
    talk: (t) => { const g = Math.max(0, Math.sin(t * 0.9)), s = Math.sin(t * 2.7); return { armR: [-0.35 - 0.25 * g, 0.1, A0 - 0.16], foreR: [-0.9 - 0.5 * g + 0.15 * s, 0.35, 0], handR: [0.1 * s, -0.7, 0], head: [0.03 * Math.sin(t * 2.1), 0.08 * Math.sin(t * 0.8), 0.04 * Math.sin(t * 1.3)] }; },
    wave: (t) => ({ armR: [-0.35, 0, -1.6], foreR: [-0.5, 0.2, -0.75 + 0.35 * Math.sin(t * 7)], handR: [0, 1.2, 0], head: [-0.04, 0, 0.05] }),
    climb: () => ({ spine: [0.12, 0, 0], head: [-0.25, 0, 0] }),
    sleep: (t) => ({ y: 0.96, lie: 1, spine: [0.01 * Math.sin(t), 0, 0], armL: [0, 0, -(A0 - 0.2)], armR: [-0.35, 0, A0 - 0.12], foreR: [-1.4, 0.7, 0], head: [0.1, 0.25, 0] })
  };
  G.Person = (look) => new Person(look);
})();
