// What the outside of an aircraft is made of: panel lines, factory paint schemes, weathering, soot, heat-stained metal, and the soft shade in
// corners, intakes and wheel bays. All of it hangs on one extra vertex attribute worked out once when the aircraft is built:
//   skn = where the vertex sits on the airframe at rest (x, y, z) and how much of the sky is hidden from it (w); sup = how far the skin faces up.
// So the paint stays put on moving flaps and swing wings, and the shade costs nothing while flying.
(function () {
  'use strict';
  const T = THREE, K = G.AF, V3 = T.Vector3, clamp = G.clamp;

  // ---------- panel tiles, 1024 px a side: 'std' riveted military skin, 'stealth' large taped panels, 'liner' clean airliner skin
  const tiles = {};
  K.tile = function (kind) {
    if (tiles[kind]) return tiles[kind];
    const S = 1024, r = G.rng(kind === 'std' ? 21 : kind === 'stealth' ? 77 : 45), mk = (f) => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = f; x.fillRect(0, 0, S, S); return x; }, C = mk('#f6f6f6'), H = mk('#a0a0a0'), R = mk('#8c8c8c');
    const stl = kind === 'stealth', ln = kind === 'liner', min = stl ? 210 : ln ? 170 : 92, P = [];
    // cut the tile in two again and again, as real skins are laid out: long joints first, small panels inside them
    const split = (x, y, w, h, d) => {
      const lng = Math.max(w, h), can = lng >= min * 2, stop = d > 1 && r.chance(stl ? 0.34 : 0.13); if (!can || stop) { P.push([x, y, w, h, d]); return; }
      const f = 0.36 + r() * 0.28; if (h > w * (0.75 + r() * 0.5)) { const c = Math.round(h * f); split(x, y, w, c, d + 1); split(x, y + c, w, h - c, d + 1); } else { const c = Math.round(w * f); split(x, y, c, h, d + 1); split(x + c, y, w - c, h, d + 1); }
    };
    split(0, 0, S, S, 0);
    P.forEach((p) => { const v = (ln ? 244 : 240) + r() * (ln ? 6 : 11) | 0, q = 130 + r() * 22 | 0; C.fillStyle = `rgb(${v},${v},${v})`; C.fillRect(p[0], p[1], p[2], p[3]); R.fillStyle = `rgb(${q},${q},${q})`; R.fillRect(p[0], p[1], p[2], p[3]); });
    const la = stl ? 0.3 : ln ? 0.2 : 0.36;
    P.forEach((p) => {
      const a = la * (p[4] > 4 ? 0.72 : 1);
      if (stl) { C.strokeStyle = 'rgba(255,255,255,0.5)'; C.lineWidth = 9; C.strokeRect(p[0], p[1], p[2], p[3]); } // the joints are sealed with tape, a shade lighter than the coat
      C.strokeStyle = `rgba(18,20,23,${a})`; C.lineWidth = 1.5; C.strokeRect(p[0], p[1], p[2], p[3]); H.strokeStyle = '#3a3a3a'; H.lineWidth = 2.4; H.strokeRect(p[0], p[1], p[2], p[3]); R.strokeStyle = '#cfcfcf'; R.lineWidth = 3; R.strokeRect(p[0], p[1], p[2], p[3]);
      if (!stl) { C.fillStyle = `rgba(18,20,23,${ln ? 0.1 : 0.17})`; const st = ln ? 7 : 9, m = 6; for (let i = m; i < p[2] - 3; i += st) { C.fillRect(p[0] + i, p[1] + m, 1.5, 1.5); C.fillRect(p[0] + i, p[1] + p[3] - m, 1.5, 1.5); } for (let i = m; i < p[3] - 3; i += st) { C.fillRect(p[0] + m, p[1] + i, 1.5, 1.5); C.fillRect(p[0] + p[2] - m, p[1] + i, 1.5, 1.5); } }
      if (!r.chance(ln ? 0.1 : 0.27)) return;
      const w = 24 + r() * 42, h = 20 + r() * 34, hx = p[0] + 16 + r() * Math.max(1, p[2] - w - 32), hy = p[1] + 16 + r() * Math.max(1, p[3] - h - 32), oval = r.chance(0.3);
      [[C, `rgba(18,20,23,${la * 0.95})`, 1.3], [H, '#505050', 2]].forEach((q) => { const x = q[0]; x.strokeStyle = q[1]; x.lineWidth = q[2]; x.beginPath();
        if (stl) { const n = 4, zz = (x0, y0, x1, y1, nx, ny) => { for (let i = 1; i <= n * 2; i++) { const t = i / (n * 2), o = i % 2 ? 7 : 0; x.lineTo(x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o); } }; x.moveTo(hx, hy); zz(hx, hy, hx + w, hy, 0, -1); x.lineTo(hx + w, hy + h); zz(hx + w, hy + h, hx, hy + h, 0, 1); x.closePath(); } // saw-toothed edges
        else if (oval) x.ellipse(hx + w / 2, hy + h / 2, w * 0.36, h * 0.36, 0, 0, 7); else x.roundRect(hx, hy, w, h, 5); x.stroke(); });
      if (!stl && !oval) { C.fillStyle = 'rgba(18,20,23,0.3)'; [[4, 4], [w - 6, 4], [4, h - 6], [w - 6, h - 6]].forEach((q) => C.fillRect(hx + q[0], hy + q[1], 2, 2)); }
      if (kind === 'std' && r.chance(0.4)) { C.fillStyle = 'rgba(30,32,36,0.42)'; for (let k = 0; k < 3; k++) for (let i = 0; i < 6; i++) if (!r.chance(0.2)) C.fillRect(hx + 7 + i * 3.4, hy + h + 5 + k * 4, 2.4, 1.6); } // stencilled servicing notes
    });
    return (tiles[kind] = { c: C.canvas, h: H.canvas, r: R.canvas });
  };

  // four tileable cloud patterns in one picture, spread over the whole 0..1 range: one look-up in place of dozens of sums a pixel
  let nz = null;
  function noise() {
    if (nz) return nz; const N = 256, d = new Uint8Array(N * N * 4), hs = (i, j, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 2147483647 / 3 | 0); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    for (let c = 0; c < 4; c++) {
      const f = new Float32Array(N * N); let lo = 9, hi = -9;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let v = 0, a = 0.5; for (let o = 0; o < 5; o++) { const n = 4 << o, x = i / N * n, y = j / N * n, x0 = x | 0, y0 = y | 0, s = c * 7 + o; let u = x - x0, w = y - y0; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w); const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; v += a * ((hs(x0, y0, s) * (1 - u) + hs(x1, y0, s) * u) * (1 - w) + (hs(x0, y1, s) * (1 - u) + hs(x1, y1, s) * u) * w); a *= 0.5; } f[j * N + i] = v; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      for (let i = 0; i < f.length; i++) d[i * 4 + c] = (f[i] - lo) / (hi - lo) * 255;
    }
    nz = new T.DataTexture(d, N, N, T.RGBAFormat); nz.wrapS = nz.wrapT = T.RepeatWrapping; nz.magFilter = T.LinearFilter; nz.minFilter = T.LinearMipmapLinearFilter; nz.generateMipmaps = true; nz.needsUpdate = true; return nz;
  }

  // ---------- factory schemes. c: colours; how: the pattern on top; k: size of the patches (per metre); soft: width of the sprayed edge;
  // under: colour below; line: how far the skin must turn down (0 = level sides) before the lower colour starts
  const SCH = K.SCHEMES = {
    f16: { how: 'viper', c: [0x5c656e, 0x858d95], under: 0xa7aeb4, line: -0.25 },
    a10: { how: 'cloud', c: [0x929a9d, 0x6c7578], k: 0.05, soft: 0.05, at: 0.53, under: 0x9aa2a5, line: -0.45 },
    su27: { how: 'cloud3', c: [0x9db9cc, 0x6f93b1, 0x8298a8], k: 0.05, soft: 0.012, at: 0.52, under: 0xaec6d4, line: -0.3 },
    mig29: { how: 'cloud', c: [0xa3ada4, 0x76857b], k: 0.055, soft: 0.015, at: 0.5, under: 0xb4bfc2, line: -0.3 },
    su57: { how: 'pixel', c: [0x8297a8, 0x4e5f70], k: 0.06, soft: 0.01, at: 0.47, under: 0xa9bccb, line: -0.2 },
    f22: { how: 'cloud', c: [0x8b939a, 0x6d757d], k: 0.045, soft: 0.09, at: 0.5, under: 0x8d959c, line: -0.3 },
    j20: { how: 'cloud', c: [0x5d656d, 0x4d555d], k: 0.05, soft: 0.05, at: 0.5, under: 0x6a727a, line: -0.35 },
    b1: { how: 'cloud', c: [0x5d646b, 0x4f565d], k: 0.02, soft: 0.08, at: 0.55, under: 0x5d646b, line: -0.5 }
  };
  const S3 = (h) => new T.Color(h);
  // o: { kind: 'paint' | 'trim' | 'heat', metric: uv runs in metres along the skin, sch, dirt, ex: exhausts [|x|, y, z, r] }
  K.coat = function (mat, o) {
    const u = { tNz: { value: noise() }, uSc: { value: [S3(0), S3(0), S3(0), S3(0)] }, uSp: { value: new T.Vector4(0.05, 0.03, 0.5, -0.3) }, uEx: { value: [new T.Vector4(0, 0, 1e4, 1), new T.Vector4(0, 0, 1e4, 1)] }, uDt: { value: o.dirt == null ? 1 : o.dirt } }, s = o.sch, paint = o.kind === 'paint';
    if (s) { s.c.forEach((h, i) => u.uSc.value[i].set(h)); u.uSc.value[3].set(s.under); u.uSp.value.set(s.k || 0.05, s.soft || 0.03, s.at || 0.5, s.line); } (o.ex || []).forEach((e, i) => { if (i < 2) u.uEx.value[i].set(e[0], e[1], e[2], e[3]); });
    const soot = paint && o.ex && o.ex.length ? o.ex.length > 1 ? 2 : 1 : 0, cloud = (q) => `texture2D(tNz, ${q}).r`;
    const pat = !s ? '' : `vec2 sp = vSkn.xz * uSp.x + vec2(vSkn.y * uSp.x * 0.8, 0.37); vec3 sc;
      ${s.how === 'viper' ? 'float wob = (nA.g - 0.5) * 1.6, up = smoothstep(0.3, 0.42, vSup + wob * 0.12) * (1.0 - smoothstep(3.0, 3.3, vSkn.z + wob * 1.4)) * (1.0 - smoothstep(3.2, 3.45, abs(vSkn.x) + wob * 0.5)); sc = mix(uSc[1], uSc[0], up);'
        : s.how === 'pixel' ? 'vec2 px = floor(vSkn.xz * 3.2) / 3.2 + vec2(floor(vSkn.y * 3.2) / 3.2 * 0.8, 0.0); float pn = texture2D(tNz, px * uSp.x + 0.37, -8.0).r; sc = mix(uSc[0], uSc[1], step(uSp.z, pn - smoothstep(3.5, 6.5, abs(vSkn.x)) * 0.22 + 0.06));'
        : `float pn = ${cloud('sp')}; sc = mix(uSc[0], uSc[1], smoothstep(uSp.z - uSp.y, uSp.z + uSp.y, pn));` + (s.how === 'cloud3' ? ` float pm = ${cloud('sp.yx + 0.41')}; sc = mix(sc, uSc[2], smoothstep(0.6 - uSp.y, 0.6 + uSp.y, pm));` : '')}
      float dn = 1.0 - smoothstep(uSp.w - 0.07, uSp.w + 0.07, vSup + (nA.g - 0.5) * 0.16); diffuseColor.rgb *= mix(sc, uSc[3], dn);`;
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 skn; attribute float sup; varying vec4 vSkn; varying float vSup;${o.metric ? ' varying vec2 vSk;' : ''}`).replace('#include <uv_vertex>', `#include <uv_vertex>\nvSkn = skn; vSup = sup;${o.metric ? ' vSk = uv;' : ''}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vSkn; varying float vSup; uniform sampler2D tNz; uniform vec3 uSc[4]; uniform vec4 uSp; uniform vec4 uEx[2]; uniform float uDt; float kRough = 0.0;${o.metric ? ' varying vec2 vSk;' : ''}`)
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + (paint ? `
          vec4 nA = texture2D(tNz, vSkn.zx * 0.061 + vSkn.y * 0.047); ${pat}
          vec4 nB = texture2D(tNz, ${o.metric ? 'vec2(vSk.x * 0.83, vSk.y * 0.052)' : 'vec2((vSkn.x + vSkn.y) * 0.83, vSkn.z * 0.052)'}); // drawn out along the airflow
          diffuseColor.rgb *= 1.0 + (nA.b - 0.5) * 0.16 * uDt;
          float grime = smoothstep(0.5, 0.92, nB.a) * (0.2 + 0.5 * smoothstep(0.2, -0.6, vSup)) * uDt; kRough = (nA.a - 0.5) * 0.2 + grime * 0.12;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.51, 0.46), grime);
          ${[0, 1].slice(0, soot).map((i) => `{ vec4 e = uEx[${i}]; float d = length(vec2(abs(vSkn.x) - e.x, vSkn.y - e.y)); float q = smoothstep(e.z - 3.4 * e.w, e.z - 0.2 * e.w, vSkn.z) * exp(-max(0.0, d - e.w) / (e.w * 0.5)) * (0.45 + 0.55 * nB.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.04, 0.036), q * 0.62); kRough += q * 0.2; }`).join('')}`
          : o.kind === 'heat' ? `
          vec4 nB = texture2D(tNz, ${o.flat ? 'vec2(vSkn.x * 0.9, vSkn.z * 0.06)' : 'vec2(atan(vSkn.y - uEx[0].y, abs(vSkn.x) - uEx[0].x) * 1.7, vSkn.z * 0.09)'}), nA = texture2D(tNz, vSkn.zx * 0.31);
          diffuseColor.rgb = mix(mix(vec3(0.22, 0.20, 0.185), vec3(0.40, 0.40, 0.41), nB.r), mix(vec3(0.27, 0.20, 0.14), vec3(0.19, 0.21, 0.28), nA.g), smoothstep(0.35, 0.75, nB.b) * ${o.flat ? '0.25' : '0.7'}); kRough = (nB.g - 0.5) * 0.3;` : ''))
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + kRough, 0.05, 1.0);')
        // the picture of the sky is dark below the horizon; what is really down there is sunlit land. Bellies and leaning fins get the light it throws back
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          { float kA = 1.0 - vSkn.w; vec3 kL = vec3(0.0);
            #if NUM_DIR_LIGHTS > 0
              vec3 kU = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), kR = reflect(-normalize(vViewPosition), normal);
              kL = vec3(0.46, 0.43, 0.37) * directionalLights[0].color * max(0.0, dot(directionalLights[0].direction, kU));
              reflectedLight.indirectDiffuse += kL * (0.5 - 0.5 * dot(normal, kU)) * BRDF_Lambert(material.diffuseColor);
              reflectedLight.indirectSpecular += kL * RECIPROCAL_PI * smoothstep(0.15, -0.35, dot(kR, kU)) * material.specularColor;
            #endif
            reflectedLight.indirectDiffuse *= kA; reflectedLight.indirectSpecular *= kA * kA;
            reflectedLight.directSpecular *= smoothstep(0.0, 0.45, kA); }`);
    };
    const key = ['coat', o.kind, o.metric ? 1 : 0, o.flat ? 1 : 0, s ? s.how : '', soot].join('|'); mat.customProgramCacheKey = () => key; return mat;
  };

  // ---------- the soft shade: the airframe is looked at from all round into small depth pictures, and each vertex counts the views that see it
  const known = new Map();
  function shade(L, full) {
    const ND = full ? 28 : 14, N = full ? 208 : 104, Z = new Float32Array(N * N), lo = new V3(1e9, 1e9, 1e9), hi = new V3(-1e9, -1e9, -1e9); L.forEach((e) => { const P = e.P; for (let i = 0; i < P.length; i += 3) { lo.x = Math.min(lo.x, P[i]); hi.x = Math.max(hi.x, P[i]); lo.y = Math.min(lo.y, P[i + 1]); hi.y = Math.max(hi.y, P[i + 1]); lo.z = Math.min(lo.z, P[i + 2]); hi.z = Math.max(hi.z, P[i + 2]); } });
    const c = lo.clone().add(hi).multiplyScalar(0.5), d = new V3(), u = new V3(), v = new V3(), scr = new Float32Array(3 * Math.max(...L.map((e) => e.P.length / 3))); L.forEach((e) => { const n = e.P.length / 3; e.a = new Float32Array(n); e.wa = new Float32Array(n); e.b = new Float32Array(n); e.wb = new Float32Array(n); });
    for (let k = 0; k < ND; k++) {
      const y = 1 - 2 * (k + 0.5) / ND, rr = Math.sqrt(1 - y * y), an = k * 2.39996 + 0.7; d.set(Math.cos(an) * rr, y, Math.sin(an) * rr); u.set(0, 1, 0); if (Math.abs(y) > 0.8) u.set(1, 0, 0); u.cross(d).normalize(); v.crossVectors(d, u); Z.fill(-1e9);
      // a picture just large enough for this view
      let ru = 0, rv = 0; for (let q = 0; q < 8; q++) { const px = (q & 1 ? hi.x : lo.x) - c.x, py = (q & 2 ? hi.y : lo.y) - c.y, pz = (q & 4 ? hi.z : lo.z) - c.z; ru = Math.max(ru, Math.abs(px * u.x + py * u.y + pz * u.z)); rv = Math.max(rv, Math.abs(px * v.x + py * v.y + pz * v.z)); }
      const su = (N - 4) / (2 * ru), sv = (N - 4) / (2 * rv), tx = Math.max(1 / su, 1 / sv), h = N / 2;
      [false, true].forEach((late) => {
        L.forEach((e) => { if (e.late !== late) return; const P = e.P, I = e.I, nv = P.length / 3; for (let i = 0; i < nv; i++) { const x = P[i * 3] - c.x, yy = P[i * 3 + 1] - c.y, z = P[i * 3 + 2] - c.z; scr[i * 3] = (x * u.x + yy * u.y + z * u.z) * su + h; scr[i * 3 + 1] = (x * v.x + yy * v.y + z * v.z) * sv + h; scr[i * 3 + 2] = x * d.x + yy * d.y + z * d.z; }
          const nt = I ? I.length : nv;
          for (let t = 0; t < nt; t += 3) {
            const a = (I ? I[t] : t) * 3, b = (I ? I[t + 1] : t + 1) * 3, g = (I ? I[t + 2] : t + 2) * 3, ax = scr[a], ay = scr[a + 1], bx = scr[b] - ax, by = scr[b + 1] - ay, gx = scr[g] - ax, gy = scr[g + 1] - ay, det = bx * gy - gx * by; if (det > -1e-6 && det < 1e-6) continue;
            const x0 = Math.ceil(ax + Math.min(0, bx, gx) - 0.5), x1 = Math.floor(ax + Math.max(0, bx, gx) - 0.5), y0 = Math.ceil(ay + Math.min(0, by, gy) - 0.5), y1 = Math.floor(ay + Math.max(0, by, gy) - 0.5); if (x1 < x0 || y1 < y0) continue; const za = scr[a + 2], zb = (scr[b + 2] - za) / det, zg = (scr[g + 2] - za) / det;
            for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const qx = i + 0.5 - ax, qy = j + 0.5 - ay, s = qx * gy - gx * qy, w = bx * qy - qx * by; if (det > 0 ? s < 0 || w < 0 || s + w > det : s > 0 || w > 0 || s + w < det) continue; const z = za + s * zb + w * zg, m = j * N + i; if (z > Z[m]) Z[m] = z; }
          } });
        L.forEach((e) => { if (e.late !== late) return; const P = e.P, M = e.N, n = P.length / 3;
          for (let i = 0; i < n; i++) { const nx = M[i * 3], ny = M[i * 3 + 1], nz = M[i * 3 + 2], co = nx * d.x + ny * d.y + nz * d.z, w = Math.abs(co); if (w < 0.08) continue; const o = (co > 0 ? 1 : -1) * tx * 1.1, x = P[i * 3] + nx * o - c.x, yy = P[i * 3 + 1] + ny * o - c.y, z = P[i * 3 + 2] + nz * o - c.z, i0 = (x * u.x + yy * u.y + z * u.z) * su + h | 0, j0 = (x * v.x + yy * v.y + z * v.z) * sv + h | 0, open = x * d.x + yy * d.y + z * d.z + tx * 0.7 + 0.015 >= Z[clamp(j0, 0, N - 1) * N + clamp(i0, 0, N - 1)] ? w : 0;
            if (co > 0) { e.a[i] += open; e.wa[i] += w; } else { e.b[i] += open; e.wb[i] += w; } } });
      });
    }
    return L.map((e) => { const n = e.P.length / 3, o = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = e.wa[i] ? e.a[i] / e.wa[i] : 0, b = e.wb[i] ? e.b[i] / e.wb[i] : 0, f = b < a + 0.18; o[i * 2] = 1 - Math.min(1, Math.max(a, b) * 1.06); o[i * 2 + 1] = f ? e.N[i * 3 + 1] : -e.N[i * 3 + 1]; } return o; });
  }
  const _m = new T.Matrix4(), _i = new T.Matrix4(), _n = new T.Matrix3(), _v = new V3();
  // give every solid piece under `root` its place on the airframe m. key: aircraft whose shade is remembered; left out: no shade (first-person nose)
  K.dress = function (m, root, key) {
    m.updateMatrixWorld(true); _i.copy(m.matrixWorld).invert(); const ud = m.userData, L = [], late = new Set(); if (key) [ud.gear].concat(ud.stores || []).forEach((g) => { if (g) g.traverse((o) => late.add(o)); });
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes.normal || o.material.transparent || !o.material.isMeshStandardMaterial) return; const A = o.geometry.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3); _m.multiplyMatrices(_i, o.matrixWorld); _n.getNormalMatrix(_m);
      for (let i = 0; i < n; i++) { _v.fromBufferAttribute(A.position, i).applyMatrix4(_m); P[i * 3] = _v.x; P[i * 3 + 1] = _v.y; P[i * 3 + 2] = _v.z; _v.fromBufferAttribute(A.normal, i).applyMatrix3(_n).normalize(); N[i * 3] = _v.x; N[i * 3 + 1] = _v.y; N[i * 3 + 2] = _v.z; }
      L.push({ o, P, N, I: o.geometry.index && o.geometry.index.array, late: late.has(o) });
    });
    if (!L.length) return; let S = null; if (key) { const kk = key + '|' + L.map((e) => e.P.length).join(); S = known.get(kk); if (!S) known.set(kk, S = shade(L, K.full)); }
    L.forEach((e, q) => { const g0 = e.o.geometry, g = new T.BufferGeometry(), n = e.P.length / 3, a = new Float32Array(n * 4), b = new Float32Array(n), s = S && S[q];
      for (let i = 0; i < n; i++) { a[i * 4] = e.P[i * 3]; a[i * 4 + 1] = e.P[i * 3 + 1]; a[i * 4 + 2] = e.P[i * 3 + 2]; a[i * 4 + 3] = s ? s[i * 2] : 0; b[i] = s ? s[i * 2 + 1] : e.N[i * 3 + 1]; }
      Object.keys(g0.attributes).forEach((k) => g.setAttribute(k, g0.attributes[k])); g.setIndex(g0.index); g.userData = g0.userData; g.setAttribute('skn', new T.BufferAttribute(a, 4)); g.setAttribute('sup', new T.BufferAttribute(b, 1)); e.o.geometry = g; });
  };
})();
