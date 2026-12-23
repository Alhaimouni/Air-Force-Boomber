// Time of day: where the sun, the moon and the stars stand, and what colour that makes everything.
//  - the sun follows its real path for 32 degrees north in April; the moon and the stars turn with it
//  - low sun and twilight colours come from light scattered in the air (Rayleigh, haze and ozone), worked out in a small
//    table (40 directions round the sun x 32 heights) that is refreshed only while the sun is low; high sun keeps the plain day sky
//  - every surface reads the light level, the colour of the haze and how far the lamps are lit from five shared numbers (G.WX.sky)
//  - how much of the sun and the moon gets through the clouds is measured once a frame, so neither shines through a cloud
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, smoothstep = G.smoothstep, mix = (a, b, t) => a + (b - a) * t, RAD = Math.PI / 180;
  const S = G.WX.sky, SUN = G.SUN = new V3(0.45, 0.62, 0.64).normalize(); // SUN: where the main light comes from: the sun, or at night the moon
  // // S: [env level, lamps, share of windows lit, cockpit flood] [haze towards the sun, sun x] [haze both ways, sun z] [light of the sky, -] [light of the sun or moon, sun seen]
  const LAT = 32 * RAD, SUN_RA = 26 * RAD, SUN_DEC = 10 * RAD, E0 = new V3(0, Math.cos(LAT), Math.sin(LAT)), POLE = new V3(0, Math.sin(LAT), -Math.cos(LAT)); // north is -z, east is +x
  // the direction of something at hour angle H and declination d
  const place = (H, d, o) => { const c = Math.cos(d); return o.copy(E0).multiplyScalar(c * Math.cos(H)).addScaledVector(POLE, Math.sin(d)).setX(-c * Math.sin(H)).normalize(); };

  // ---------- light through the air
  const RG = 6360, RT = 6440, BR = [5.8e-3, 13.5e-3, 33.1e-3], BM = 5e-3, BO = [0.65e-3, 1.881e-3, 0.085e-3]; // per km
  const NH = 24, NM = 64, tab = new Float32Array(NH * NM * 3);
  const dens = (h) => [Math.exp(-h / 8), Math.exp(-h / 1.2), Math.max(0, 1 - Math.abs(h - 25) / 15)];
  (function fill() {
    for (let j = 0; j < NH; j++) for (let i = 0; i < NM; i++) {
      const q = j / (NH - 1), h = q * q * 80, x = i / (NM - 1) * 1.64 - 0.64, mu = x * Math.abs(x), r = RG + h, k = (j * NM + i) * 3, hit = mu < 0 && r * r * (1 - mu * mu) < RG * RG; if (hit) continue; // the ground is in the way
      const L = -r * mu + Math.sqrt(Math.max(0, r * r * (mu * mu - 1) + RT * RT)); let a = 0, b = 0, c = 0; for (let s = 0; s < 40; s++) { const u = (s + 0.5) / 40, t = L * u * u, dt = L * 2 * u / 40, d = dens(Math.max(0, Math.sqrt(r * r + t * t + 2 * r * mu * t) - RG)); a += d[0] * dt; b += d[1] * dt; c += d[2] * dt; }
      for (let n = 0; n < 3; n++) tab[k + n] = Math.exp(-(a * BR[n] + b * BM * 1.1 + c * BO[n]));
    }
  })();
  function trans(h, mu, o) {
    const y = clamp(Math.sqrt(Math.max(h, 0) / 80), 0, 1) * (NH - 1), x = clamp((Math.sign(mu) * Math.sqrt(Math.abs(mu)) + 0.64) / 1.64, 0, 1) * (NM - 1), j = Math.min(NH - 2, y | 0), i = Math.min(NM - 2, x | 0), v = y - j, u = x - i, k = (j * NM + i) * 3;
    for (let n = 0; n < 3; n++) o[n] = (tab[k + n] * (1 - u) + tab[k + 3 + n] * u) * (1 - v) + (tab[k + NM * 3 + n] * (1 - u) + tab[k + NM * 3 + 3 + n] * u) * v; return o;
  }
  // light arriving from one direction. e: height of the view, a: angle round from the sun, se: height of the sun
  const _t = [0, 0, 0];
  function scatter(e, a, se, o) {
    const sy = Math.sin(e), cy = Math.cos(e), ss = Math.sin(se), cs = Math.cos(se), r0 = RG + 0.4, nu = cy * Math.cos(a) * cs + sy * ss, L = -r0 * sy + Math.sqrt(r0 * r0 * (sy * sy - 1) + RT * RT);
    const pr = 0.0597 * (1 + nu * nu), g = 0.76, pm = 0.1194 * (1 - g * g) * (1 + nu * nu) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * nu, 1.5)); let a0 = 0, b0 = 0, c0 = 0; o[0] = o[1] = o[2] = 0;
    for (let s = 0; s < 18; s++) {
      const u = (s + 0.5) / 18, t = L * u * u, dt = L * 2 * u / 18, r = Math.sqrt(r0 * r0 + t * t + 2 * r0 * sy * t), h = r - RG, d = dens(h); a0 += d[0] * dt * 0.5; b0 += d[1] * dt * 0.5; c0 += d[2] * dt * 0.5;
      trans(h, (r0 * ss + t * nu) / r, _t); // the sun as seen from that point: long after sunset it still lights the upper air
      for (let n = 0; n < 3; n++) { const see = Math.exp(-(a0 * BR[n] + b0 * BM * 1.1 + c0 * BO[n])); o[n] += see * _t[n] * (d[0] * BR[n] * (pr + 0.05) + d[1] * BM * (pm + 0.02)) * dt; }
      a0 += d[0] * dt * 0.5; b0 += d[1] * dt * 0.5; c0 += d[2] * dt * 0.5;
    }
    return o;
  }

  const LU = 40, LV = 32, half = T.DataUtils.toHalfFloat, lutA = new Uint16Array(LU * LV * 4), lut = new T.DataTexture(lutA, LU, LV, T.RGBAFormat, T.HalfFloatType); lut.minFilter = lut.magFilter = T.LinearFilter; lut.needsUpdate = true;
  const key = (tb, x) => { for (let i = 1; i < tb.length; i++) if (x <= tb[i][0]) { const a = tb[i - 1], b = tb[i], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * t; } return tb[tb.length - 1][1]; };
  // how bright the sky is shown for each height of the sun: the eye adapts, so this falls far less than the real light does
  const BRIGHT = [[-18, 0], [-14, 0.0022], [-10, 0.009], [-7, 0.026], [-4, 0.068], [-1.5, 0.125], [1, 0.18], [5, 0.25], [12, 0.33], [24, 0.36]];
  const DAY = [0.2, 0.34, 0.56], HAZE = [0.3968, 0.5457, 0.7157], lum = (c) => c[0] * 0.3 + c[1] * 0.55 + c[2] * 0.15;

  const U = { tLut: { value: lut }, uDay: { value: 1 }, uSunC: { value: new V3(1, 1, 1) }, uSunD: { value: new V3().copy(SUN) }, uNight: { value: new V3() }, uCir: { value: new V3(1, 1, 1) }, uFogA: { value: new T.Color().setRGB(HAZE[0], HAZE[1], HAZE[2]) }, uFogB: { value: new V3() }, uFogC: { value: new V3() }, uSee: { value: 1 }, uIn: { value: 0 }, uMoonD: { value: new V3(0, -1, 0) }, uMoonL: { value: 0 }, uFogD: { value: new T.Color().setRGB(HAZE[0], HAZE[1], HAZE[2]) } };

  const Sky = G.Sky = {
    U, hours: 9, rate: 1 / 60, ff: 0, sun: new V3().copy(SUN), moon: new V3(0, -1, 0), el: 40, day: 1, night: 0, seeSun: 1, seeMoon: 1, inside: 0, level: 1, lutEl: 99,
    amb: [1, 1, 1], light: [1, 1, 1], haze: [0, 0, 0], avg: DAY.slice(), PHASES: [['sunrise', 'Sunrise', 5.55], ['morning', 'Morning', 9], ['noon', 'Midday', 12.5], ['sunset', 'Sunset', 17.75], ['night', 'Night', 21.5]],
    trans,

    // work out the whole sky for the present hour. cam: the camera; W: the weather; dt: seconds since the last frame
    update(dt, cam, W, fx, rocket, post) {
      if (this.ff > 0) { const st = Math.min(this.ff, dt * 2.6); this.hours += st; this.ff -= st; } else this.hours += dt * this.rate;
      const Hs = (this.hours % 24 - 12) * 15 * RAD, day = Math.floor((this.hours + 12) / 24), sd = place(Hs, SUN_DEC, this.sun), el = this.el = Math.asin(clamp(sd.y, -1, 1)) / RAD, dw = this.day = smoothstep(7, 24, el);
      const phase = (130 + (day * 12.2) % 100) * RAD, mra = SUN_RA + phase, md = place(Hs - phase, 23.4 * RAD * Math.sin(mra), this.moon), mel = Math.asin(clamp(md.y, -1, 1)) / RAD, full = (1 - Math.cos(phase)) / 2;
      if (rocket) md.copy(G.MOON.pos).normalize(); // the one that can be flown to stays where it is
      const night = this.night = 1 - smoothstep(-9, -1, el), dark = 1 - smoothstep(-16, -7, el), moonUp = smoothstep(-1, 12, mel) * full * night; this.lst = Hs + SUN_RA;

      // sunlight after its way through the air
      const tr = trans(0.4, Math.sin(Math.max(el, -0.6) * RAD), []), t0 = trans(0.4, 0.7, []), l = this.light; for (let n = 0; n < 3; n++) l[n] = mix(Math.pow(tr[n] / t0[n], 0.8) * smoothstep(-1.2, 1.5, el), 1, dw);
      { const m = lum(l); for (let n = 0; n < 3; n++) l[n] = mix(l[n], m, 0.12 * (1 - dw)); }
      U.uSunC.value.set(l[0], l[1], l[2]); const sunL = lum(l);
      if (sunL < 0.003 || el < -1.2) { const k = 0.17 * moonUp * smoothstep(-2, -7, el); l[0] = 0.62 * k; l[1] = 0.86 * k; l[2] = 1.45 * k; SUN.copy(md); } else SUN.copy(sd); // after dusk it is the moon that lights the ground
      if (SUN.y < 0.07) { SUN.y = 0.07; SUN.normalize(); }

      // the sky itself
      if (dw < 1 && el > -18.5) { if (Math.abs(el - this.lutEl) > 0.12) { this.lutEl = el; this._lut(el * RAD); } }
      const base = [0.0036 + 0.0042 * moonUp, 0.0060 + 0.0078 * moonUp, 0.0125 + 0.0150 * moonUp], nk = 1 - smoothstep(-14, -2, el); U.uNight.value.set(base[0] * nk, base[1] * nk, base[2] * nk); U.uDay.value = dw;
      const low = el > -18.5 ? 1 : 0, az = Math.hypot(sd.x, sd.z) || 1, ax = sd.x / az, az2 = sd.z / az, F = this.f0 || (this.f0 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]), A = [], B = [], C = [], amb = this.amb;
      for (let n = 0; n < 3; n++) { const f = [0, 1, 2].map((i) => mix(F[i][n] * low + base[n] * nk * 1.7, HAZE[n], dw)); A[n] = f[1]; B[n] = (f[0] - f[2]) / 2; C[n] = (f[0] + f[2]) / 2 - f[1];
        amb[n] = mix((this.avg[n] * low + base[n] * nk * 3.6) / DAY[n], 1, dw); }
      { const m = lum(amb); for (let n = 0; n < 3; n++) amb[n] = mix(amb[n], m, 0.35 * (1 - dw)); this.level = m; }
      for (let n = 0; n < 3; n++) this.haze[n] = A[n];

      // inside a fair-weather cloud there is only white; and clouds in the way hide the sun and the moon
      const p = cam.position, cl = fx.cl0; let ins = 0, ts = 0, tm = 0;
      if (p.y < 6500) for (let i = 0; i < cl.length; i++) {
        const c = cl[i], x = c[0] - p.x, y = c[1] - p.y, z = c[2] - p.z, r = c[3] * 0.46, r2 = r * r, d2 = x * x + y * y + z * z; if (d2 < r2) ins += c[7] * smoothstep(1, 0.45, Math.sqrt(d2) / r);
        const a = x * sd.x + y * sd.y + z * sd.z; if (a > -r) { const q = 1 - (d2 - a * a) / r2; if (q > 0) ts += c[7] * q * 3.2; } const b = x * md.x + y * md.y + z * md.z; if (b > -r) { const q = 1 - (d2 - b * b) / r2; if (q > 0) tm += c[7] * q * 3.2; }
      }
      if (W.cells.length && p.y < 14000) { ts += this._thick(W, p, sd); tm += this._thick(W, p, md); }
      const e = dt > 0 ? 1 - Math.exp(-dt * 7) : 1; this.seeSun += (Math.exp(-Math.min(ts, 30)) - this.seeSun) * e; this.seeMoon += (Math.exp(-Math.min(tm, 30)) - this.seeMoon) * e; this.inside += (clamp(ins * 0.9, 0, 1) - this.inside) * e;
      const inn = this.inside * smoothstep(0, 0.35, this.inside), white = [0, 1, 2].map((n) => 0.36 * amb[n] + 0.42 * l[n] * (n === 2 ? 0.92 : 1)); this.white = white;
      for (let n = 0; n < 3; n++) { A[n] = mix(A[n], white[n], inn); B[n] *= 1 - inn; C[n] *= 1 - inn; }
      U.uFogA.value.setRGB(A[0], A[1], A[2]); U.uFogB.value.fromArray(B); U.uFogC.value.fromArray(C); U.uSee.value = this.seeSun; U.uIn.value = inn; U.uSunD.value.copy(sd); U.uMoonD.value.copy(md); U.uMoonL.value = moonUp * this.seeMoon; const cir = mix(1, 0.8, 1 - dw); U.uCir.value.set((l[0] * 0.55 + amb[0] * 0.45) * cir, (l[1] * 0.55 + amb[1] * 0.45) * cir, (l[2] * 0.55 + amb[2] * 0.45) * cir);

      // numbers for every other shader. Without the HDR frame haze is laid over a picture that already has its final colours
      const D = this.disp || (this.disp = [new T.Color(), new V3(), new V3()]);
      if (post) { D[0].copy(U.uFogA.value); D[1].copy(U.uFogB.value); D[2].copy(U.uFogC.value); } else { const f = [0, 1, 2].map((n) => [A[n] + B[n] + C[n], A[n], A[n] - B[n] + C[n]]), g = [0, 1, 2].map((i) => film(f[0][i], f[1][i], f[2][i])); for (let n = 0; n < 3; n++) { const x = g[0][n], y = g[1][n], z = g[2][n]; D[0].setComponent ? D[0].setComponent(n, y) : (D[0][['r', 'g', 'b'][n]] = y); D[1].setComponent(n, (x - z) / 2); D[2].setComponent(n, (x + z) / 2 - y); } }
      U.uFogD.value.copy(D[0]); const lamps = this.lamps = 1 - smoothstep(-3.5, 2.5, el), hr = this.hours % 24, late = hr > 12 ? hr : hr + 24, win = lamps * key([[18, 0.5], [22, 0.46], [24.5, 0.2], [28, 0.13], [30, 0.3]], late);
      S[0].set(this.level, lamps, win, lamps); S[1].set(D[1].x, D[1].y, D[1].z, ax); S[2].set(D[2].x, D[2].y, D[2].z, az2); S[3].set(amb[0], amb[1], amb[2], this.inside * this.inside * 0.011); S[4].set(l[0], l[1], l[2], el > -1.2 ? this.seeSun : this.seeMoon);
      this.dark = dark; this.moonUp = moonUp;
    },
    // in the hangar the lamps are on and the time of day does not matter
    indoor() { S[0].set(1, 0, 0, 0); S[1].set(0, 0, 0, 1); S[2].set(0, 0, 0, 0); S[3].set(1, 1, 1, 0); S[4].set(1, 1, 1, 1); },
    // how much cloud and rain lies along a line of sight through the weather
    _thick(W, p, d) { let t = 0, s = 60, a = 0; const o = this._o || (this._o = {}); for (let i = 0; i < 16; i++) { const n = s * 1.42; a = (s + n) / 2; if (p.y + d.y * a > 13000 || d.y < 0) break; t += W.at(p.x + d.x * a, p.y + d.y * a, p.z + d.z * a, o).sigma * (n - s); s = n; } return t + W.at(p.x, p.y, p.z, o).sigma * 60; },
    _lut(se) {
      const o = [0, 0, 0], raw = this._raw || (this._raw = new Float32Array(LU * LV * 3)), av = [0, 0, 0]; let wt = 0;
      for (let j = 0; j < LV; j++) { const v = j / (LV - 1), e = v * v * Math.PI / 2, w = Math.sin(e) * Math.cos(e) * v; for (let i = 0; i < LU; i++) { scatter(e, i / (LU - 1) * Math.PI, se, o); const k = (j * LU + i) * 3; for (let n = 0; n < 3; n++) { raw[k + n] = o[n]; av[n] += o[n] * w; } wt += w; } }
      for (let n = 0; n < 3; n++) av[n] /= wt; const k = key(BRIGHT, se / RAD) / Math.max(1e-12, lum(av)); this.gain = k; this.avg = av.map((q) => q * k);
      const soft = (q) => q / (1 + q * 0.16); // the brightest glow is held back, as film does
      for (let i = 0; i < LU * LV; i++) { for (let n = 0; n < 3; n++) lutA[i * 4 + n] = half(soft(raw[i * 3 + n] * k)); lutA[i * 4 + 3] = half(1); } lut.needsUpdate = true;
      const F = this.f0 || (this.f0 = [[], [], []]), row = 3; [[0, 9], [17, 22], [31, 39]].forEach((c, i) => { for (let n = 0; n < 3; n++) { let q = 0; for (let x = c[0]; x <= c[1]; x++) q += soft(raw[(row * LU + x) * 3 + n] * k); F[i][n] = q / (c[1] - c[0] + 1) * (i ? 1 : 0.85); } }); // the haze takes the colour of the sky just above the horizon
    },
    text() { const h = ((this.hours % 24) + 24) % 24, m = Math.floor(h * 60), e = this.el, am = h < 12; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0') + '  ' + (e > 9 ? (h < 11 ? 'Morning' : h < 14 ? 'Midday' : 'Afternoon') : e > -0.8 ? (am ? 'Sunrise' : 'Sunset') : e > -9 ? (am ? 'Dawn' : 'Dusk') : 'Night'); },
    // run the clock forward quickly to the next part of the day
    skip() { const h = (this.hours + this.ff) % 24; let b = null, bd = 99; this.PHASES.forEach((p) => { const d = ((p[2] - h) % 24 + 24) % 24; if (d > 0.2 && d < bd) { bd = d; b = p; } }); this.ff += bd; return b[1]; }
  };
  // the ground under street lamps: pools of warm light 42 m apart, an even glow from far off
  Sky.POOL = `vec3 lampPool(vec2 p){ vec2 c = (fract(p / 42.0) - 0.5) * 42.0; float w = length(fwidth(p)) / 42.0; return vec3(1.0, 0.62, 0.30) * mix(exp(-dot(c, c) / 95.0) * 2.1 + 0.09, 0.40, smoothstep(0.15, 0.8, w)) * uWx[${G.WX.S0}].y; }`;
  // the same film curve the renderer uses (ACES, as fitted by Stephen Hill), for colours laid over a finished picture
  function film(r, g, b) {
    const x = G.game && G.game.renderer ? G.game.renderer.toneMappingExposure / 0.6 : 1.4667; r *= x; g *= x; b *= x;
    const i = [0.59719 * r + 0.35458 * g + 0.04823 * b, 0.076 * r + 0.90834 * g + 0.01566 * b, 0.0284 * r + 0.13383 * g + 0.83777 * b].map((v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081));
    return [1.60475 * i[0] - 0.53108 * i[1] - 0.07367 * i[2], -0.10208 * i[0] + 1.10813 * i[1] - 0.00605 * i[2], -0.00327 * i[0] - 0.07276 * i[1] + 1.07602 * i[2]].map((v) => { v = clamp(v, 0, 1); return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 0.41666) - 0.055; });
  }

  // ---------- the sky, drawn behind everything. k: brightness, for the copies that light the scene
  G.makeSky = function (k) {
    const mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: Object.assign({ space: { value: 0 }, gain: { value: k || 1 }, disc: { value: k ? 0 : 1 }, uWx: k ? { value: Array.from({ length: G.WX.u.value.length }, () => new T.Vector4()) } : G.WX.u, uWxT: G.WX.t }, U),
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; }',
      fragmentShader: `#include <common>
        varying vec3 vDir; uniform float space; uniform float gain; uniform float disc; uniform sampler2D tLut; uniform float uDay; uniform vec3 uSunC; uniform vec3 uSunD; uniform vec3 uNight; uniform vec3 uCir; uniform vec3 uFogA; uniform vec3 uFogB; uniform vec3 uFogC; uniform vec3 uFogD; uniform float uSee; uniform float uIn; uniform vec3 uMoonD; uniform float uMoonL;
        float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec3 d = normalize(vDir), sun = uSunD; float h = max(d.y, 0.0), s = max(dot(d, sun), 0.0), ka = dot(d.xz, normalize(sun.xz)); vec3 haze = max(uFogA + uFogB * ka + uFogC * ka * ka, 0.0), c = vec3(0.0);
          if (uDay > 0.0) { vec3 zen = vec3(0.045,0.135,0.40), mid = vec3(0.17,0.34,0.66); c = mix(mid, zen, pow(h, 0.62)); c = mix(vec3(0.3968,0.5457,0.7157) * 1.04, c, 1.0 - exp(-h * 7.5)) * uDay; }
          if (uDay < 1.0) { float a = acos(clamp(ka / max(length(d.xz), 1e-3), -1.0, 1.0)) / 3.14159, v = sqrt(asin(min(h, 1.0)) / 1.5708); c += (texture2D(tLut, vec2((a * ${(LU - 1).toFixed(1)} + 0.5) / ${LU.toFixed(1)}, (v * ${(LV - 1).toFixed(1)} + 0.5) / ${LV.toFixed(1)})).rgb * smoothstep(-0.32, -0.2, sun.y) + uNight * (1.0 + 0.9 * exp(-h * 5.0))) * (1.0 - uDay); }
          c = mix(haze, c, smoothstep(-0.01, 0.045, d.y));
          c += uSunC * vec3(1.0,0.82,0.55) * (pow(s, 7.0) * 0.12 + pow(s, 60.0) * 0.35) * (0.4 + 0.6 * exp(-h * 1.5)) * mix(0.55, 1.0, uDay) * mix(0.3, 1.0, uSee);       // glow round the sun
          if (uMoonL > 0.0) { float m = max(dot(d, uMoonD), 0.0); c += vec3(0.55,0.68,0.95) * (pow(m, 24.0) * 0.010 + pow(m, 700.0) * 0.045) * uMoonL; }
          if (d.y > 0.02) { vec2 q = d.xz / (d.y + 0.12); q += (vec2(ns(q * 1.7), ns(q * 1.7 + 9.0)) - 0.5) * 0.7;               // high thin cirrus
            float n = ns(q * vec2(1.1, 3.6)) * 0.5 + ns(q * vec2(2.6, 9.0) + 4.0) * 0.3 + ns(q * vec2(6.0, 21.0) + 8.0) * 0.2;
            float m = smoothstep(0.5, 0.82, n) * smoothstep(0.35, 0.7, ns(q * 0.45 + 2.0)) * smoothstep(0.02, 0.2, d.y); c = mix(c, uCir * (vec3(0.86,0.9,0.96) + vec3(0.8,0.7,0.5) * pow(s, 12.0)), m * 0.3); }
          c *= (1.0 - space); vec3 dc = mix(uSunC / max(max(uSunC.r, uSunC.g), 1e-3), vec3(1.0), 0.15) * smoothstep(-0.03, 0.0, sun.y); // the disc stays bright to the end, only redder
          c += dc * vec3(1.0,0.93,0.8) * (smoothstep(0.999925, 0.999965, s) * mix(14.0, 45.0, uDay) + pow(s, 5000.0) * 3.0) * disc * uSee * uSee * step(-0.012, d.y);
          c = mix(c, uFogA, uIn);
          gl_FragColor = vec4(c * gain, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          if (uWx[0].x > 0.5) { vec3 w = wxSee(wxGet(d * 160000.0)); if (w.y > 0.0) gl_FragColor.rgb = wxMix(gl_FragColor.rgb, uWx[0].z < 0.9 ? uFogD : haze, w, uWx[0].z); }
        }`
    });
    const m = new T.Mesh(new T.SphereGeometry(1000, 32, 16), mat); m.frustumCulled = false; m.renderOrder = -10; return m;
  };

  // ---------- stars: the brightest are the real ones, so the constellations are there; the rest are scattered, thicker along the Milky Way
  const REAL = [[6.752, -16.72, -1.46, 0], [6.399, -52.7, -0.74, 0.15], [14.261, 19.18, -0.05, 1.23], [18.616, 38.78, 0.03, 0], [5.278, 46, 0.08, 0.8], [5.242, -8.2, 0.13, -0.03], [7.655, 5.22, 0.34, 0.42], [5.919, 7.41, 0.5, 1.85], [19.846, 8.87, 0.76, 0.22], [4.599, 16.51, 0.86, 1.54], [16.49, -26.43, 1.06, 1.83], [13.42, -11.16, 0.97, -0.23], [7.755, 28.03, 1.14, 1], [22.961, -29.62, 1.16, 0.09], [20.69, 45.28, 1.25, 0.09], [10.139, 11.97, 1.4, -0.11], [7.577, 31.89, 1.58, 0.03], [6.977, -28.97, 1.5, -0.21],
    [5.418, 6.35, 1.64, -0.22], [5.438, 28.61, 1.65, -0.13], [5.604, -1.2, 1.69, -0.18], [5.679, -1.94, 1.77, -0.21], [5.533, -0.3, 2.23, -0.22], [5.796, -9.67, 2.07, -0.17], [12.9, 55.96, 1.77, -0.02], [11.062, 61.75, 1.79, 1.07], [13.792, 49.31, 1.86, -0.1], [13.399, 54.93, 2.23, 0.06], [11.031, 56.38, 2.37, 0.03], [11.897, 53.69, 2.44, 0.04], [12.257, 57.03, 3.31, 0.08], [2.53, 89.26, 1.98, 0.6], [14.845, 74.16, 2.08, 1.47], [0.675, 56.54, 2.24, 1.17], [0.153, 59.15, 2.28, 0.34], [0.945, 60.72, 2.15, -0.15], [1.43, 60.24, 2.66, 0.13], [1.907, 63.67, 3.35, -0.15], [3.405, 49.86, 1.79, 0.48], [3.136, 40.96, 2.12, -0.05], [2.12, 23.46, 2.01, 1.15], [1.162, 35.62, 2.05, 1.58], [0.14, 29.09, 2.06, -0.11], [2.065, 42.33, 2.1, 1.37], [0.726, -17.99, 2.04, 1.02], [6.629, 16.4, 1.93, 0], [6.378, -17.96, 1.98, -0.24], [7.14, -26.39, 1.83, 0.68],
    [9.46, -8.66, 1.99, 1.44], [11.818, 14.57, 2.14, 0.09], [10.333, 19.84, 2.01, 1.13], [15.578, 26.71, 2.22, 0.03], [17.582, 12.56, 2.08, 0.16], [17.56, -37.1, 1.62, -0.23], [18.403, -34.38, 1.79, -0.03], [18.921, -26.3, 2.05, -0.13], [16.836, -34.29, 2.29, 1.14], [16.006, -22.62, 2.29, -0.12], [16.09, -19.81, 2.56, -0.07], [17.622, -43, 1.86, 0.41], [20.37, 40.26, 2.23, 0.67], [19.512, 27.96, 3.05, 1.09], [20.77, 33.97, 2.48, 1.02], [19.75, 45.13, 2.87, -0.03], [21.736, 9.88, 2.38, 1.52], [23.079, 15.21, 2.49, 0], [23.063, 28.08, 2.42, 1.67], [0.22, 15.18, 2.83, -0.19], [3.791, 24.1, 2.87, -0.09], [3.77, 24.11, 3.7, -0.11], [3.82, 24.05, 3.62, -0.08], [3.75, 24.37, 4.3, -0.07], [3.76, 24.47, 4.1, -0.06], [4.33, 15.63, 3.65, 0.98], [4.477, 19.18, 3.53, 1.01], [12.263, -17.54, 2.59, -0.11], [12.573, -23.4, 2.65, 0.89], [12.443, 60, 5, 0]];
  const STAR = [[0.62, 0.74, 1], [0.8, 0.88, 1], [1, 0.97, 0.9], [1, 0.84, 0.64], [1, 0.68, 0.44]];
  Sky.makeStars = function () {
    const r = G.rng(808), P = [], C = [], add = (ra, dec, m, bv) => { const c = Math.cos(dec); P.push(c * Math.cos(ra), c * Math.sin(ra), Math.sin(dec)); const q = clamp((bv + 0.25) / 0.5, 0, 3.999), i = q | 0, u = q - i; C.push(mix(STAR[i][0], STAR[i + 1][0], u), mix(STAR[i][1], STAR[i + 1][1], u), mix(STAR[i][2], STAR[i + 1][2], u), m); };
    REAL.forEach((q) => add(q[0] * 15 * RAD, q[1] * RAD, q[2], q[3])); const gp = new V3(-0.868, -0.198, 0.456).normalize(), v = new V3(), e1 = new V3(0, 0, 1).cross(gp).normalize(), e2 = new V3().crossVectors(gp, e1); // gp: the pole of the galaxy
    for (let i = 0; i < 5200; i++) {
      if (i % 5 < 2) { const a = r() * 6.283, w = (r() + r() + r() - 1.5) * 0.28; v.copy(e1).multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)).addScaledVector(gp, w).normalize(); } else { const u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u); v.set(Math.cos(a) * s, Math.sin(a) * s, u); }
      add(Math.atan2(v.y, v.x), Math.asin(v.z), Math.max(2.4, 5.9 + Math.log10(r() + 1e-6) * 1.9), r() * r() * 1.8 - 0.2);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('star', new T.Float32BufferAttribute(C, 4));
    const mat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, fog: false, transparent: false, blending: T.AdditiveBlending, uniforms: { on: { value: 0 }, space: { value: 0 }, px: { value: 1 }, moon: U.uMoonD, mr: { value: 0.01 }, inn: U.uIn, time: { value: 0 }, uWx: G.WX.u, uWxT: G.WX.t },
      vertexShader: `#include <common>
        attribute vec4 star; uniform float on; uniform float space; uniform float px; uniform vec3 moon; uniform float mr; uniform float inn; uniform float time; varying vec3 vC;
        void main(){ vec3 d = normalize((modelMatrix * vec4(position, 0.0)).xyz); float f = pow(10.0, -0.4 * (star.w - 2.0)), hz = mix(smoothstep(0.0, 0.3, d.y), 1.0, space); // the air near the ground swallows faint stars and makes bright ones flicker
          float tw = 1.0 + (1.0 - hz * 0.75) * (1.0 - space) * 0.55 * sin(time * (7.0 + fract(star.w * 91.7) * 9.0) + position.x * 90.0);
          float s = clamp(1.25 + 0.85 * pow(f, 0.33), 1.4, 3.6) * px; vC = star.rgb * pow(f, 0.8) * 2.6 * hz * tw * on * (1.0 - inn) * (px * px * 2.6 / (s * s)) * 1.6; if (dot(d, moon) > cos(mr)) vC = vec3(0.0);
          if (uWx[0].x > 0.5) vC *= 1.0 - wxGet(d * 160000.0).y;
          gl_PointSize = s; gl_Position = projectionMatrix * vec4((viewMatrix * vec4(d, 0.0)).xyz * 900.0, 1.0); if (dot(vC, vec3(1.0)) < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`,
      fragmentShader: `#include <common>
        varying vec3 vC; void main(){ vec2 q = gl_PointCoord - 0.5; float a = max(0.0, 1.0 - dot(q, q) * 4.0); gl_FragColor = vec4(min(vC, vec3(6.0)) * a, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const m = new T.Points(g, mat); m.frustumCulled = false; m.renderOrder = -9; m.matrixAutoUpdate = false;
    const X = new V3(), Y = new V3(), E = new V3(1, 0, 0);
    m.turn = (th) => { X.copy(E0).multiplyScalar(Math.cos(th)).addScaledVector(E, -Math.sin(th)); Y.copy(E0).multiplyScalar(Math.sin(th)).addScaledVector(E, Math.cos(th)); m.matrix.makeBasis(X, Y, POLE); m.matrixWorld.copy(m.matrix); };
    return m;
  };

  // ---------- the moon: its real seas and bright craters by latitude and longitude, thousands of smaller craters, and light from where the sun is
  const SEAS = [[33, -16, 18, 1], [28, 17.5, 10.5, 1], [8.5, 31, 13, 1], [17, 59, 8, 1], [-8, 51, 11, 0.9], [-15, 35, 5.5, 0.95], [-21, -17, 10.5, 0.85], [-24, -39, 6.5, 1], [30, -57, 13, 0.9], [10, -52, 16, 0.95], [-6, -46, 11, 0.8], [57, -32, 6, 0.8], [58, -10, 6, 0.8], [56, 12, 6, 0.75], [53, 32, 5, 0.7], [-10, -23, 7, 0.85], [7, -30, 8, 0.8], [13, 4, 4.5, 0.75], [2, 1, 3.5, 0.6], [-5.5, -68, 3, 0.95], [51.6, -9.4, 1.6, 1], [57, 81, 4, 0.7], [-2, 86, 6, 0.6], [13, 86, 6, 0.6], [22, 33, 6, 0.8]];
  const RAYS = [[-43.3, -11.2, 1.5, 1, 32], [9.6, -20, 1.6, 0.75, 12], [8.1, -38, 0.7, 0.8, 9], [23.7, -47.4, 0.8, 1, 6], [16, 47, 0.6, 0.8, 7], [-9, 61, 2.2, 0.35, 6], [61, 24, 0.9, 0.5, 6], [-20.5, 54, 0.9, 0.5, 8], [32, 98, 1, 0.7, 14]];
  const CRATER = `float hs(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hs(i), hs(i + vec3(1, 0, 0)), f.x), mix(hs(i + vec3(0, 1, 0)), hs(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hs(i + vec3(0, 0, 1)), hs(i + vec3(1, 0, 1)), f.x), mix(hs(i + vec3(0, 1, 1)), hs(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    // round bowls with raised rims; big ones rarer than small ones
    float pits(vec3 p, float few){ vec3 c = floor(p); float o = 0.0; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) { vec3 g = c + vec3(float(i), float(j), float(k)); if (hs(g + 7.7) < few) continue; vec3 q = g + 0.2 + 0.6 * vec3(hs(g), hs(g + 3.1), hs(g + 5.3)); float r = 0.16 + 0.3 * pow(hs(g + 9.1), 2.0), x = length(p - q) / r; if (x < 1.7) o += r * (x < 1.0 ? (x * x - 0.72) : 0.28 * pow((1.7 - x) / 0.7, 2.0)); } return o; }`;
  Sky.makeMoon = function (R) {
    const D = (la, lo) => { la *= RAD; lo *= RAD; return [Math.sin(lo) * Math.cos(la), Math.sin(la), Math.cos(lo) * Math.cos(la)]; }, f = (v) => v.toFixed(5), vec = (a) => 'vec3(' + a.map(f).join() + ')';
    // drawn once by the graphics chip into a map: brightness, and the slope of the ground
    const rt = new T.WebGLRenderTarget(2048, 1024, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: false, wrapS: T.RepeatWrapping, anisotropy: 8 });
    const bake = new T.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vU; ${CRATER}
      float fb(vec3 p){ return vn(p) * 0.5 + vn(p * 2.1 + 3.0) * 0.27 + vn(p * 4.3 + 7.0) * 0.15 + vn(p * 9.1 + 1.0) * 0.08; }
      vec3 dirOf(vec2 u){ float lo = (u.x - 0.5) * 6.2831853, la = (u.y - 0.5) * 3.14159265; return vec3(sin(lo) * cos(la), sin(la), cos(lo) * cos(la)); }
      float sea(vec3 p){ vec3 w = normalize(p + (vec3(fb(p * 5.0), fb(p * 5.0 + 11.0), fb(p * 5.0 + 23.0)) - 0.5) * 0.30); float m = 0.0;
        ${SEAS.map((s) => `m = max(m, ${f(s[3])} * smoothstep(${f(Math.cos(s[2] * 1.12 * RAD))}, ${f(Math.cos(s[2] * 0.86 * RAD))}, dot(w, ${vec(D(s[0], s[1]))})));`).join('\n')}
        return m; }
      float hgt(vec3 p, float m){ float o = pits(p * 5.0, 0.35) * 1.0 + pits(p * 11.0 + 3.0, 0.3) * 0.6 + pits(p * 24.0 + 9.0, 0.3) * 0.34 + pits(p * 52.0 + 5.0, 0.35) * 0.17; return (o * mix(1.0, 0.22, m) + (fb(p * 9.0) - 0.5) * 0.35 * (1.0 - m)) * 0.05; }
      void main(){ vec3 p = dirOf(vU); float m = sea(p), a = mix(0.80 + (fb(p * 6.0) - 0.5) * 0.30, 0.40 + (fb(p * 7.0 + 5.0) - 0.5) * 0.26, m), e = 0.0022;
        vec3 E = normalize(cross(vec3(0.0, 1.0, 0.0), p) + vec3(1e-5, 0.0, 0.0)), N = cross(p, E); float h = hgt(p, m); vec2 g = vec2(hgt(normalize(p + E * e), m), hgt(normalize(p + N * e), m)) - h; a -= h * 1.3 * (1.0 - 0.5 * m);
        ${RAYS.map((q) => `{ vec3 c = ${vec(D(q[0], q[1]))}; float d = acos(clamp(dot(p, c), -1.0, 1.0)) * 57.29578, x = d / ${f(q[2])}; vec3 t = normalize(cross(vec3(0.0, 1.0, 0.0), c)), b = cross(c, t); float an = atan(dot(p, b), dot(p, t)); float ry = pow(max(0.0, vn(vec3(cos(an) * 7.0, sin(an) * 7.0, ${f(q[0])})) * 0.6 + vn(vec3(cos(an) * 19.0, sin(an) * 19.0, ${f(q[1])})) * 0.6 - 0.32), 1.5) * 2.2 * exp(-d / ${f(q[4])}) * (0.55 + 0.7 * vn(p * 38.0)); a += ${f(q[3])} * (ry * smoothstep(1.0, 2.0, x) * 0.42 + 0.26 * exp(-x * x * 0.32) + 0.16 * exp(-pow((x - 1.0) * 4.0, 2.0)) - 0.10 * exp(-pow((x - 0.55) * 4.5, 2.0))); }`).join('\n')}
        gl_FragColor = vec4(clamp(a, 0.05, 1.0), 0.5 - g / e * 0.55, 1.0); }` });
    const geo = new T.SphereGeometry(R, 128, 96), mat = new T.ShaderMaterial({ transparent: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, fog: false, uniforms: { map: { value: rt.texture }, L: { value: new V3(0, 0, 1) }, tint: { value: new V3(1, 1, 1) }, solid: { value: 0 }, near: { value: 0 }, uIn: U.uIn, uWx: G.WX.u, uWxT: G.WX.t },
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec3 vP; varying vec3 vW; varying vec3 vE; void main(){ vP = normalize(position); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz - cameraPosition; vE = (vec4(-vW, 0.0) * modelMatrix).xyz; gl_Position = projectionMatrix * viewMatrix * w;
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <logdepthbuf_pars_fragment>
        uniform sampler2D map; uniform vec3 L; uniform vec3 tint; uniform float solid; uniform float near; uniform float uIn; varying vec3 vP; varying vec3 vW; varying vec3 vE; ${CRATER}
        void main(){
          #include <logdepthbuf_fragment>
          vec3 p = normalize(vP); vec4 t = texture2D(map, vec2(atan(p.x, p.z) * 0.15915494 + 0.5, asin(clamp(p.y, -1.0, 1.0)) * 0.31830989 + 0.5));
          vec3 E = normalize(cross(vec3(0.0, 1.0, 0.0), p) + vec3(1e-5, 0.0, 0.0)), N = cross(p, E); vec2 g = (t.gb - 0.5) * 1.8; float al = t.r;
          if (near > 0.0) { float e = 0.00006, h0 = pits(p * 160.0, 0.3) / 160.0 + pits(p * 620.0, 0.3) / 620.0 + pits(p * 2500.0, 0.35) / 2500.0 * near; vec3 a = p + E * e, b = p + N * e; g -= (vec2(pits(a * 160.0, 0.3) / 160.0 + pits(a * 620.0, 0.3) / 620.0 + pits(a * 2500.0, 0.35) / 2500.0 * near, pits(b * 160.0, 0.3) / 160.0 + pits(b * 620.0, 0.3) / 620.0 + pits(b * 2500.0, 0.35) / 2500.0 * near) - h0) / e * 0.35 * near; al *= 1.0 + (vn(p * 900.0) - 0.5) * 0.25 * near; }
          vec3 n = normalize(p + E * g.x + N * g.y); float m0 = max(dot(n, L), 0.0), g0 = dot(p, L), mu = max(dot(p, normalize(vE)), 0.03);
          float s = m0 / (m0 + mu) * 1.75 * smoothstep(-0.03, 0.10, g0); // dust reflects like this: a full moon is as bright at its edge as in the middle
          vec3 c = pow(al, 1.35) * mix(vec3(0.90, 0.95, 1.04), vec3(1.03, 0.99, 0.92), smoothstep(0.35, 0.75, al)) * (s + 0.006) * tint * (1.0 - uIn); if (uWx[0].x > 0.5) c *= 1.0 - wxGet(vW * (160000.0 / length(vW))).y;
          gl_FragColor = vec4(c, solid);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const m = new T.Mesh(geo, mat), look = new T.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), l = new V3(); m.frustumCulled = false; m.renderOrder = -8; m.matrixAutoUpdate = false; m.R = R; m.ang = 0.0115;
    m.bake = (r) => { const sc = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), bake); q.frustumCulled = false; sc.add(q); const o = r.getRenderTarget(); r.setRenderTarget(rt); r.render(sc, new T.Camera()); r.setRenderTarget(o); bake.dispose(); };
    // rocket: the real one, 570 km away; it grows from its size in the sky to its true size as the rocket leaves the air
    m.set = (cam, rocket, space, sunDir) => {
      const d = Sky.moon, u = mat.uniforms, big = rocket ? smoothstep(15000, 160000, cam.y) : 0; if (rocket) m.position.copy(G.MOON.pos); else m.position.copy(cam).addScaledVector(d, 3e5);
      const D0 = m.position.distanceTo(cam), k = mix(m.ang * D0 / R, 1, big * big); Z.copy(rocket ? G.MOON.pos : d).normalize().negate(); X.crossVectors(POLE, Z).normalize(); Y.crossVectors(Z, X); look.makeBasis(X, Y, Z);
      if (rocket) l.copy(Z).multiplyScalar(0.72).addScaledVector(X, 0.6).addScaledVector(Y, 0.25).normalize(); else l.copy(sunDir); u.L.value.set(l.dot(X), l.dot(Y), l.dot(Z));
      m.matrix.copy(look).scale(X.setScalar(k)).setPosition(m.position); m.matrixWorld.copy(m.matrix); mat.depthTest = mat.depthWrite = big > 0.02; u.solid.value = Math.max(space, big > 0 ? 1 : 0) * (space > 0.3 ? 1 : 0); u.near.value = rocket ? 1 - smoothstep(12000, 90000, D0 - R) : 0;
      const e = Math.asin(clamp(d.y, -1, 1)), t = trans(0.4, Math.sin(Math.max(e, -0.01)), []), t1 = trans(0.4, 0.7, []), b = mix(mix(0.36, 1.35, Sky.night), 0.95, space) * mix(0.25 + 0.75 * Sky.seeMoon, 1, space) * (rocket ? 1 : Sky.seeMoon); u.tint.value.set(b * mix(Math.pow(t[0] / t1[0], 0.7), 1, space), b * mix(Math.pow(t[1] / t1[1], 0.7), 1, space), b * mix(Math.pow(t[2] / t1[2], 0.7), 1, space)); m.visible = d.y > -0.03 || space > 0.1; return m;
    };
    return m;
  };

  // ---------- lamps seen from the air: streets, villages, runways, and cars on the highways. One draw call.
  // item: x, y, z, r, g, b, strength, how much of it shows by day; cars also carry the point they drive to
  Sky.makeLamps = function (list) {
    const n = list.length, P = new Float32Array(n * 3), Q = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Float32Array(n * 3); list.forEach((q, i) => { P.set([q[0], q[1], q[2]], i * 3); Q.set(q[8] || [q[0], q[1], q[2]], i * 3); C.set([q[3], q[4], q[5]], i * 3); I.set([q[6], q[7], q[8] ? q[9] : -1], i * 3); });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('to', new T.BufferAttribute(Q, 3)); g.setAttribute('col', new T.BufferAttribute(C, 3)); g.setAttribute('info', new T.BufferAttribute(I, 3));
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: { px: { value: 1 }, foc: { value: 900 }, dens: { value: 0 }, time: { value: 0 }, uWx: G.WX.u, uWxT: G.WX.t },
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec3 to; attribute vec3 col; attribute vec3 info; uniform float px; uniform float foc; uniform float dens; uniform float time; varying vec3 vC;
        void main(){ vec3 p = position, c = col; float lit = uWx[${G.WX.S0}].y, on = mix(info.y, 1.0, lit); if (on <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          if (info.z >= 0.0) { p = mix(position, to, fract(time * 0.25 + info.z)); if (dot(to - position, cameraPosition - p) < 0.0) c = vec3(1.0, 0.05, 0.03) * 0.5; } // headlamps coming, tail lamps going
          vec4 mv = viewMatrix * vec4(p, 1.0); float d = length(mv.xyz), s = foc * 0.9 / d, w = max(s, 1.7 * px); w = min(w, 26.0 * px); float f = min(1.0, pow(s / w, 0.62) * 2.2); // smaller than a pixel: drawn at one pixel, but fainter
          float x = dens * d; f *= exp(-x * x); if (uWx[0].x > 0.5) f *= 1.0 - wxGet(p - cameraPosition).y;
          vC = c * info.x * on * f * mix(0.5, 4.2, lit); gl_PointSize = w; gl_Position = projectionMatrix * mv; if (f * on < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec3 vC; void main(){
          #include <logdepthbuf_fragment>
          vec2 q = gl_PointCoord - 0.5; float a = max(0.0, 1.0 - dot(q, q) * 4.0); gl_FragColor = vec4(vC * (a * a), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    const m = new T.Points(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.matrixAutoUpdate = false; return m;
  };

  // the pool of light an aircraft's landing lamps throw on the runway
  Sky.makeBeam = function () {
    const g = new T.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { k: { value: 0 } },
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec2 vQ; void main(){ vQ = position.xz * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <logdepthbuf_pars_fragment>
        uniform float k; varying vec2 vQ; void main(){
          #include <logdepthbuf_fragment>
          float y = vQ.y * 0.5 + 0.5, w = mix(0.95, 0.3, y), a = smoothstep(1.0, 0.0, abs(vQ.x) / w) * smoothstep(0.0, 0.25, y) * smoothstep(1.0, 0.55, y); gl_FragColor = vec4(vec3(0.30, 0.28, 0.24) * a * a * k * mix(0.5, 1.6, y), 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.renderOrder = 2; return m;
  };
})();
