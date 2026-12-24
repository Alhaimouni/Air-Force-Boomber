// People: Haimouni (in his flight suit or at home) and Yoshi. Real human bodies, faces, hair and clothes (js/peopledata.js, built by
// tools/people from public-domain MakeHuman data) over one skeleton, a gait taken from how people actually walk and run, and a set of
// things they can do. Used on foot, on the boarding stairs, in the car and round the house.
//
//   const p = G.Person('pilot' | 'haimouni' | 'yoshi');  scene.add(p.root);   // feet at y = 0, facing +z, metres
//   p.update(dt, { v: speed in m/s, turn: rad/s, air: bool, act: name or null, look: [yaw, pitch], talk: bool, smile: 0..1 })   every frame; moving root is up to you
//   act: 'sit', 'type' (sitting, at a laptop), 'drive', 'garden' (kneeling, hands in the flowers), 'water', 'pick', 'talk', 'wave', 'climb', 'sleep' (lying on the back)
//   p.hand(side, v) / p.foot(side, v)   side -1 is x < 0 (their right), 1 is x > 0; v: a point in root's own coordinates to reach for, or null to let go
//   p.showHand(side, on)   hide a hand where something else draws it;  p.head: the head with its hair, eyes and glasses, to hide in first person
//   p.bones: hips spine chest neck head, armL foreL handL fingL tipL thumbL thighL shinL footL toeL and the same with R   (L is x > 0)
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, PI = Math.PI, ss = G.smoothstep, D = G.PEOPLE;
  const A0 = 0.49, EY = [0.0312, 0.0125, 0.0705]; // arms are modelled held a little away from the body; where the glasses expect the eyes
  const LOOK = { pilot: { him: true, scale: 1 }, haimouni: { him: true, scale: 1 }, yoshi: { him: false, scale: 0.935 } };
  const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck' }; ['L', 'R'].forEach((s) => Object.assign(PARENT, { ['arm' + s]: 'chest', ['fore' + s]: 'arm' + s, ['hand' + s]: 'fore' + s, ['thigh' + s]: 'hips', ['shin' + s]: 'thigh' + s, ['foot' + s]: 'shin' + s, ['toe' + s]: 'foot' + s, ['fing' + s]: 'hand' + s, ['tip' + s]: 'fing' + s, ['thumb' + s]: 'hand' + s }));

  // ---------- reading the figures
  let BUF = null; const MAT = {}, GEO = {}, TEX = {}, once = (o, k, f) => o[k] || (o[k] = f());
  const arr = (r, C) => { if (!BUF) { const s = atob(D.bin), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); BUF = u.buffer; D.bin = null; } return new C(BUF, r[0], r[1]); };
  const part = (who, n) => { let w = D.who[who], p = w.parts[n]; return typeof p === 'string' ? D.who[p].parts[n] : p; };
  const tex = (k, srgb) => once(TEX, k, () => { const t = new T.Texture(), im = new Image(); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; im.onload = () => { t.image = im; t.needsUpdate = true; }; im.src = D.img[k]; return t; });
  const MORPH = ['blink', 'talk', 'smile'];
  function geo(p) {
    const g = new T.BufferGeometry(), n = p.n, q = arr(p.pos, Uint16Array), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = p.lo[i % 3] + q[i] / 65535 * p.rg[i % 3];
    g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(arr(p.nor, Int8Array), 3, true)); g.setAttribute('uv', new T.BufferAttribute(arr(p.uv, Uint16Array), 2, true));
    g.setAttribute('skinIndex', new T.BufferAttribute(arr(p.si, Uint8Array), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(arr(p.sw, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(arr(p.ix, Uint16Array), 1));
    if (p.md) { g.morphAttributes.position = MORPH.map((k) => { const m = p.md[k], ix = arr(m[0], Uint16Array), d = arr(m[1], Int8Array), o = new Float32Array(n * 3); for (let i = 0; i < ix.length; i++) for (let j = 0; j < 3; j++) o[ix[i] * 3 + j] = d[i * 3 + j] / 127 * m[2]; return new T.BufferAttribute(o, 3); }); g.morphTargetsRelative = true; }
    return g;
  }
  // skin with pores and a warm edge to the shadows; cloth with its weave; both only worked out up close
  function mat(kind, p) {
    const o = { map: tex(p.img, true), roughness: { skin: 0.52, head: 0.5, hair: 0.5, fur: 0.8, shoes: 0.45, eyes: 0.12 }[kind] || 0.86 };
    if (kind === 'hair') Object.assign(o, { alphaTest: 0.42, side: T.DoubleSide }); if (kind === 'fur') Object.assign(o, { transparent: true, depthWrite: false, side: T.DoubleSide, alphaTest: 0.03 }); if (kind === 'cloth' || kind === 'shoes') o.side = T.DoubleSide; if (kind === 'eyes') o.color = 0xd8d4d0;
    if (p.nrm) { o.normalMap = tex(p.img + '_n'); o.normalScale = new T.Vector2(0.8, 0.8); }
    const m = new T.MeshStandardMaterial(o), skin = kind === 'skin' || kind === 'head'; if (skin) m.defines.P_SKIN = 1; if (skin || kind === 'cloth') { m.defines.P_PULL = skin ? !/^yoshi/.test(p.img) ? '0.0' : '(abs(position.x) > 0.2 ? 0.045 : 0.0)' : p.skirt ? '0.045' : '0.03'; m.onBeforeCompile = near; } return G.sunShadow(m);
  }
  function near(sh) {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;').replace('#include <logdepthbuf_vertex>', `#include <logdepthbuf_vertex>
      #if defined(P_PULL) && defined(USE_LOGDEPTHBUF) && defined(USE_LOGDEPTHBUF_EXT) // cloth lies over what is just under it, so that skin never comes through; arms and hands lie over both
        if (vIsPerspective != 0.0) vFragDepth -= P_PULL;
      #elif defined(P_PULL)
        { vec4 q = projectionMatrix * (mvPosition + vec4(0.0, 0.0, P_PULL, 0.0)); gl_Position.z = q.z / q.w * gl_Position.w; }
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRest; float pH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float pN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(pH(i), pH(i + vec3(1, 0, 0)), f.x), mix(pH(i + vec3(0, 1, 0)), pH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(pH(i + vec3(0, 0, 1)), pH(i + vec3(1, 0, 1)), f.x), mix(pH(i + vec3(0, 1, 1)), pH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float nr = 1.0 - smoothstep(2.0, 5.0, length(vViewPosition)); if (nr > 0.0) {
        #ifdef P_SKIN
          float h = pN(vRest * 900.0) * 0.00007 * nr;
        #else
          float h = pN(vRest * vec3(520.0, 260.0, 520.0)) * 0.00022 * nr;
        #endif
        vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float d = dot(sx, a); normal = normalize(abs(d) * normal - sign(d) * (dFdx(h) * a + dFdy(h) * b)); } }`)
      .replace('#include <opaque_fragment>', `
      #ifdef P_SKIN
        { float f = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0); outgoingLight *= mix(vec3(1.0), vec3(1.12, 0.97, 0.92), f * 0.7); }
      #endif
      #include <opaque_fragment>`);
  }

  // ---------- how joints turn through one stride (degrees, from heel strike to the next heel strike of the same foot)
  const curve = (pts) => { const n = 64, out = new Float32Array(n), N = pts.length; for (let i = 0; i < n; i++) { const t = i / n; let j = 0; while (j < N - 1 && pts[j + 1][0] <= t) j++; const q = (m) => { const w = Math.floor(m / N), p = pts[((m % N) + N) % N]; return [p[0] + w, p[1]]; }, a = q(j - 1), b = q(j), c = q(j + 1), d = q(j + 2), u = (t - b[0]) / (c[0] - b[0]), m1 = (c[1] - a[1]) / (c[0] - a[0]) * (c[0] - b[0]), m2 = (d[1] - b[1]) / (d[0] - b[0]) * (c[0] - b[0]), u2 = u * u, u3 = u2 * u; out[i] = ((2 * u3 - 3 * u2 + 1) * b[1] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c[1] + (u3 - u2) * m2) * PI / 180; } return (t) => { t = (t - Math.floor(t)) * n; const i = Math.floor(t), k = t - i; return out[i % n] * (1 - k) + out[(i + 1) % n] * k; }; };
  const WALK = { hip: curve([[0, 27], [0.12, 23], [0.3, 6], [0.5, -11], [0.6, -5], [0.75, 19], [0.87, 29]]), knee: curve([[0, 4], [0.13, 17], [0.3, 7], [0.42, 6], [0.52, 14], [0.62, 40], [0.73, 61], [0.87, 26], [0.96, 4]]), ank: curve([[0, 2], [0.07, -6], [0.3, 7], [0.46, 11], [0.61, -17], [0.76, 0], [0.9, 3]]) };
  const RUNC = { hip: curve([[0, 36], [0.14, 28], [0.28, 2], [0.38, -16], [0.5, -9], [0.68, 32], [0.84, 54]]), knee: curve([[0, 20], [0.13, 43], [0.28, 24], [0.38, 17], [0.52, 68], [0.67, 108], [0.83, 66], [0.95, 24]]), ank: curve([[0, 5], [0.14, 21], [0.28, 2], [0.38, -24], [0.52, -12], [0.75, 0]]) };

  const _q = new T.Quaternion(), _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _m = new T.Matrix4(), _e = new T.Euler(), DOWN = new V3(0, -1, 0);
  class Person {
    constructor(look) {
      if (!LOOK[look]) look = 'pilot'; const L = LOOK[look], W = D.who[look], him = L.him, root = this.root = new T.Group(), in_ = this.in = new T.Group(), b = this.bones = {}; this.look = look; this.him = him; this.scale = L.scale; in_.scale.setScalar(L.scale); root.add(in_);
      const at = {}; for (const k in W.at) { at[k] = W.at[k]; if (k.endsWith('L')) at[k.slice(0, -1) + 'R'] = [-W.at[k][0], W.at[k][1], W.at[k][2]]; }
      const mk = (n) => { if (b[n]) return b[n]; const q = PARENT[n], o = new T.Bone(), p = q ? at[q] : [0, 0, 0], s = at[n]; (q ? mk(q) : in_).add(o); o.position.set(s[0] - p[0], s[1] - p[1], s[2] - p[2]); return (b[n] = o); }, list = D.bones.map(mk); in_.updateMatrixWorld(true);
      const skel = new T.Skeleton(list, D.bones.map((n) => new T.Matrix4().makeTranslation(-at[n][0], -at[n][1], -at[n][2])));
      this.LT = at.thighL[1] - at.shinL[1]; this.LS = at.shinL[1] - at.footL[1]; this.ank = at.footL[1]; this.ball = at.toeL[2] - at.footL[2]; this.legs = (this.LT + this.LS) / 0.835; this.hh = at.hips[1] - at.thighL[1];
      const head = this.head = new T.Group(); head.position.set(0, 0.055, 0.012); b.head.add(head);
      const skin = (n, par, r, y) => { const p = part(look, n), shared = p.img, m = new T.SkinnedMesh(once(GEO, shared, () => geo(p)), once(MAT, shared, () => mat(n, p))); m.bindMode = 'attached'; m.bind(skel, new T.Matrix4()); m.boundingSphere = new T.Sphere(new V3(0, y, 0), r); m.castShadow = n !== 'fur'; m.receiveShadow = true; if (p.md) m.updateMorphTargets(); par.add(m); return m; };
      this.body = skin('cloth', in_, 1.7, 0.9); skin('shoes', in_, 1.7, 0.9); skin('skin', in_, 1.7, 0.9); this.face = [skin('head', head, 0.6, 0), skin('fur', head, 0.6, 0)]; const hair = skin('hair', head, 0.8, 0), soft = skin('hair', head, 0.8, 0); soft.material = once(MAT, 'soft' + part(look, 'hair').img, () => { const m = mat('hair', part(look, 'hair')); m.alphaTest = 0.02; m.transparent = true; m.depthWrite = false; return m; }); soft.castShadow = false; soft.renderOrder = 2; this.face[1].renderOrder = 1; // the solid strands, then their soft ends
      this.rest = { L: b.armL.position.clone(), R: b.armR.position.clone() };
      // the eyes turn on their own
      const E = W.eye, H = at.head, ep = part(look, 'eyes'); this.eyes = [1, -1].map((s) => { const g = once(GEO, ep.img + s, () => { const q = geo(ep), P = q.attributes.position, I = q.index.array, ix = []; for (let i = 0; i < I.length; i += 3) if (P.getX(I[i]) * s > 0) ix.push(I[i], I[i + 1], I[i + 2]); q.setIndex(ix); q.deleteAttribute('skinIndex'); q.deleteAttribute('skinWeight'); q.translate(-E[0] * s, -E[1], -E[2]); return q; }), e = new T.Mesh(g, once(MAT, ep.img, () => mat('eyes', ep))); e.position.set(E[0] * s, E[1] - H[1] - 0.055, E[2] - H[2] - 0.012); e.receiveShadow = true; head.add(e); return e; });
      if (look === 'pilot') this.glasses();
      const travel = (C, a, z) => { const x = (p) => { const h = C.hip(p), k = C.knee(p); return this.LT * Math.sin(h) + this.LS * Math.sin(h - k); }; return (x(a) - x(z)) / (z - a); }; this.wT = travel(WALK, 0.08, 0.48); this.rT = travel(RUNC, 0.04, 0.34); // how far a planted foot carries the body in one stride
      this.ph = Math.random(); this.t = Math.random() * 20; this.v = 0; this.w = {}; this.lean = 0; this.turn = 0; this.reach = {}; this.lk = [0, 0]; this.blink = 2; this.gz = [0, 0]; this.gT = 0; this.mouth = 0; this.sm = 0; this.gr = [0, 0]; this.pl = [{ e: 0, z: 0 }, { e: 0, z: 0 }]; this.update(0.001, {});
    }
    glasses() { // aviators
      const g = new T.Group(), gold = once(MAT, 'gold', () => new T.MeshStandardMaterial({ color: 0xb09040, metalness: 0.9, roughness: 0.25 })), lens = once(MAT, 'lens', () => new T.MeshStandardMaterial({ color: 0x14100c, metalness: 0.4, roughness: 0.08 }));
      const sh = new T.Shape(); for (let i = 0; i <= 28; i++) { const a = i / 28 * 2 * PI, x = Math.cos(a) * 0.0265, y = Math.sin(a) * 0.022 - (Math.sin(a) < 0 ? 0.003 * (1 + Math.cos(a)) : 0); if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
      [1, -1].forEach((s) => { const l = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.0012, bevelEnabled: false }), lens); l.position.set(0.0325 * s, 0.009, 0.0985); l.rotation.y = s * 0.2; if (s > 0) l.scale.x = -1; g.add(l); l.material.side = T.DoubleSide; const p0 = new V3(0.058 * s, 0.018, 0.092), p1 = new V3(0.083 * s, 0.02, -0.012), e = new T.Mesh(new T.CylinderGeometry(0.0011, 0.0011, p0.distanceTo(p1), 6), gold); e.position.copy(p0).lerp(p1, 0.5); e.quaternion.setFromUnitVectors(new V3(0, 1, 0), p1.sub(p0).normalize()); g.add(e); const rim = new T.Mesh(new T.TorusGeometry(0.0255, 0.0009, 6, 28), gold); rim.scale.y = 0.86; rim.position.copy(l.position); rim.position.y -= 0.001; rim.rotation.y = s * 0.2; g.add(rim); });
      const br = new T.Mesh(new T.CylinderGeometry(0.0011, 0.0011, 0.022, 6), gold); br.rotation.z = PI / 2; br.position.set(0, 0.02, 0.104); g.add(br); const e = this.eyes[0].position; g.position.set(0, e.y - EY[1] - 0.004, e.z - EY[2] + 0.008); g.scale.set(e.x / EY[0] * 1.06, 1, 1); this.head.add(g); this.shades = g;
    }
    hand(side, v) { this.reach[side > 0 ? 'armL' : 'armR'] = v ? (this.reach[side > 0 ? 'armL' : 'armR'] || new V3()).copy(v) : null; }
    foot(side, v) { this.reach[side > 0 ? 'thighL' : 'thighR'] = v ? (this.reach[side > 0 ? 'thighL' : 'thighR'] || new V3()).copy(v).setY(v.y + (this.ank - 0.09) * this.scale) : null; }
    showHand(side, on) { this.bones[side > 0 ? 'handL' : 'handR'].scale.setScalar(on ? 1 : 1e-4); }

    update(dt, o) {
      const b = this.bones, him = this.him; this.t += dt; const t = this.t, e = (k) => 1 - Math.exp(-k * dt), want = Math.max(0, o.v || 0) / this.scale; this.v += (want - this.v) * e(want > this.v ? 9 : 12); const v = this.v < 0.03 ? 0 : this.v;
      // what they are doing fades in and out
      const act = o.act || null, W = this.w; if (act && !W[act]) W[act] = 1e-4; if (act !== this.act) { this.act = act; this.actT = 0; } this.actT += dt; let busy = 0; for (const k in W) { W[k] += ((k === act ? 1 : 0) - W[k]) * e(o.snap ? 1e3 : 5.5); if (W[k] < 1e-3 && k !== act) delete W[k]; else busy = Math.max(busy, W[k]); }
      this.turn += (clamp(o.turn || 0, -6, 6) - this.turn) * e(6); const acc = clamp((want - this.v) * 0.05, -0.1, 0.14); this.lean += (acc - this.lean) * e(8);
      // the length of a step follows the speed, and the swing of the legs follows the step, so that a planted foot stays where it is; turning on the spot takes small steps
      const step = (1 - ss(0.1, 0.6, v)) * ss(0.5, 1.6, Math.abs(this.turn)), run = ss(2.3, 3.4, v), stride = (v < 2.6 ? 0.72 + 0.52 * v : Math.max(0.72 + 0.52 * v, v / 1.48)) * this.legs, mv = Math.max(ss(0, 0.9, v), step * 0.6) * (1 - busy);
      this.ph = (this.ph + (v > 0 ? v * dt / stride : 0) + step * dt * 0.85) % 1; const amp = (1 - step) * (1 - busy) * ss(0, 0.3, v) * clamp(stride / this.wT, 0.3, 1.25) + step * 0.12, R = clamp(stride / this.rT, 0.6, 1.12), lift = mv * (0.55 + 0.45 * ss(0.2, 1.2, v));
      const duty = Math.min(0.3, 0.3 * R * this.rT / stride), rp = (p) => { p = (p % 1 + 1) % 1; return p < duty ? 0.04 + p / duty * 0.3 : 0.34 + (p - duty) / (1 - duty) * 0.7; }; // the faster the run, the shorter each foot is down
      const mix = (c, p) => WALK[c](p) * (c === 'hip' ? amp : lift) * (1 - run) + RUNC[c](rp(p)) * R * mv * run, ph = this.ph, s1 = Math.sin(ph * 2 * PI), c1 = Math.cos(ph * 2 * PI);
      // standing still, the weight rests on one leg and now and then moves to the other
      const air = this.air = (this.air || 0) + ((o.air ? 1 : 0) - (this.air || 0)) * e(12), br = Math.sin(t * 1.45), idle = (1 - Math.min(1, mv * 1.4)) * (1 - busy), sway = Math.tanh(4 * Math.sin(t * 0.19 + Math.sin(t * 0.07))) * idle + 0.08 * Math.sin(t * 0.7) * idle;
      // pelvis and spine: they turn against each other, and the hips dip on the side of the swinging leg
      const tw = (0.085 + 0.05 * run) * mv, P = {}; const set = (n, x, y, z) => { P[n] = [x || 0, y || 0, z || 0]; };
      set('hips', 0.03 * mv + 0.07 * run, -c1 * tw * (him ? 1 : 1.15), s1 * (him ? 0.035 : 0.055) * mv + sway * (him ? 0.035 : 0.05) - this.turn * 0.025 * Math.min(1, v / 2)); set('spine', 0.008 * br + 0.03 * mv + 0.05 * run + this.lean, c1 * tw * 0.9, -s1 * 0.03 * mv - sway * 0.04); set('chest', 0.014 * br + 0.04 * run, c1 * tw * 1.1 + clamp(this.turn * 0.05, -0.2, 0.2), -s1 * 0.012 * mv - sway * 0.014);
      this.lk[0] += (clamp(o.look ? o.look[0] : clamp(this.turn * 0.18, -0.45, 0.45) + idle * 0.45 * Math.sin(t * 0.31) * Math.sin(t * 0.17), -1.1, 1.1) - this.lk[0]) * e(5); this.lk[1] += (clamp(o.look ? o.look[1] : 0.03 * Math.sin(t * 0.4), -0.6, 0.6) - this.lk[1]) * e(5); // look: yaw to their left, pitch up
      set('neck', -0.05 * run - 0.02 - this.lk[1] * 0.4, this.lk[0] * 0.4 - c1 * tw * 0.5, 0); set('head', -0.05 * mv - 0.1 * run - this.lean * 0.7 - this.lk[1] * 0.6, this.lk[0] * 0.6 - c1 * tw * 0.5, s1 * 0.008 * mv + sway * 0.015);
      [['L', 1, 0], ['R', -1, 0.5]].forEach((q) => { const S = q[0], sd = q[1], p = ph + q[2], h = mix('hip', p), k = mix('knee', p), a = mix('ank', p), sw = -Math.sin((p + 0.21) * 2 * PI) * mv, free = Math.max(0, -sway * sd); // each arm swings with the other leg; the leg that carries less bends a little
        set('thigh' + S, -h * (1 - air) - air * (sd > 0 ? 0.75 : 0.15) - free * 0.17, (0.07 + 0.1 * free) * sd, sd * (0.03 + 0.02 * idle) - 0.03 * mv * sd - sway * 0.035); set('shin' + S, k * (1 - air) + air * (sd > 0 ? 1.0 : 0.6) + 0.02 + free * 0.32, 0, 0); set('foot' + S, -a + air * 0.4 - free * 0.13, 0.07 * sd * idle, -sd * 0.02);
        const as = (0.34 + 0.42 * run) * (0.5 + 0.5 * clamp(v / 1.5, 0, 1)) * (sd > 0 ? 1 : 0.92); set('arm' + S, sw * as + 0.06 * run + 0.02 - air * 0.4, -sd * 0.16 * run, -sd * (A0 - 0.1 - 0.08 * run - air * 0.5 - 0.01 * br - 0.02 * free)); set('fore' + S, -(0.2 + 0.2 * mv * (1 - run) * Math.max(0, -sw) + 1.25 * run + 0.25 * run * -sw), -sd * (0.35 * run), sd * 0.05); set('hand' + S, 0.05 * sw, -sd * 0.15, sd * 0.05);
        const gr = this.reach['arm' + S] && act !== 'type' && act !== 'game' && act !== 'piano' ? 0.85 : 0; this.gr[sd > 0 ? 0 : 1] += (gr - this.gr[sd > 0 ? 0 : 1]) * e(9); const G_ = Math.max(0.24, this.gr[sd > 0 ? 0 : 1], 0.55 * run * mv, HOLDS[act] || 0) + 0.04 * Math.sin(t * 0.6 + sd); set('fing' + S, 0, 0, -sd * G_ * 1.05); set('tip' + S, 0, 0, -sd * G_ * 1.15); set('thumb' + S, 0, 0, -sd * G_ * 0.35); set('toe' + S); });
      let y = null, dz = 0, lie = 0;
      for (const k in W) { const w = W[k], F = ACT[k]; if (!F) continue; const Q = F(t, this.actT, him, v); for (const n in Q) { if (n === 'y') { y = (y === null ? 0 : y) + Q.y * (k === 'garden' ? this.legs : 1) * w; continue; } if (n === 'z') { dz += Q.z * w; continue; } if (n === 'lie') { lie += Q.lie * w; continue; } const p = P[n], q = Q[n]; if (p) for (let i = 0; i < 3; i++) p[i] += (q[i] - p[i]) * w; } }
      // a planted foot stays exactly where it came down: the thigh gives or takes the last few centimetres
      ['L', 'R'].forEach((S, i) => { const q = this.pl[i], T_ = P['thigh' + S], a = -T_[0] - P.hips[0], c = a - P['shin' + S][0], f = c - P['foot' + S][0], z = this.LT * Math.sin(a) + this.LS * Math.sin(c) + this.ball * Math.cos(f) + (this.ank - 0.02) * Math.sin(f), p = (ph + i * 0.5) % 1, w0 = 0.06 * (1 - run) + 0.02 * run, w1 = 0.57 * (1 - run) + (duty - 0.02) * run, on = v > 0.05 && p > w0 && p < w1 && this.air < 0.1 && busy < 0.5;
        if (on && !q.on) q.z = z + q.e; if (on) { q.z -= v * dt; q.e = clamp(q.z - z, -0.22, 0.22); } else q.e *= Math.exp(-dt * (6 + 5 * v)); q.on = on; const k = q.e * (1 - busy) / (this.LT + this.LS); T_[0] -= k; P['foot' + S][0] += k; });
      // stand on the ground: the lowest point of heel, ball or toe touches it, and the toes bend as the heel comes up; a run leaves the ground for a moment twice a stride
      let low = 1e9; ['L', 'R'].forEach((S) => { const a = -P['thigh' + S][0] - P.hips[0] - P['shin' + S][0], g = a - P['foot' + S][0], cs = Math.cos(g), sn = Math.sin(g), up = clamp(-g - 0.05, 0, 0.75) * (1 - air) * (1 - busy); P['toe' + S][0] -= up; if (busy > 0.999) return; const ay = -this.LT * Math.cos(-P['thigh' + S][0] - P.hips[0]) - this.LS * Math.cos(a), by = ay - (this.ank - 0.008) * cs + this.ball * sn; low = Math.min(low, ay - this.ank * cs - 0.065 * sn, by, by + 0.07 * Math.sin(g + up)); });
      const stand = low > 1e8 ? 0.96 : this.hh - low + run * mv * 0.055 * Math.max(0, -Math.cos((ph - 0.17) * 4 * PI)); b.hips.position.set(-s1 * 0.02 * mv * (1 - run) + sway * 0.03, y === null ? stand : stand * (1 - busy) + y, dz);
      for (const n in P) { const p = P[n]; b[n].rotation.set(p[0], p[1], p[2]); }
      ['L', 'R'].forEach((S) => { const sd = S === 'L' ? 1 : -1, r = this.rest[S], d = clamp(-P['arm' + S][2] * sd / A0, -1.5, 1) * (1 - Math.min(1, Math.abs(P['arm' + S][0]) * 0.6)); b['arm' + S].position.set(r.x - sd * 0.034 * d, r.y - 0.014 * d, r.z); }); // the collar bones come down with the arms
      this.in.rotation.x = -lie * PI / 2; this.in.position.y = lie * 0.12;
      // hands and feet that hold on to something
      for (const k in this.reach) if (this.reach[k]) this.ik(k, this.reach[k]);
      // the face: the eyes move in quick jumps, they blink, talk and smile
      this.blink -= dt; const shut = act === 'sleep' ? 1 : this.blink < 0 ? Math.sin(clamp(-this.blink / 0.16, 0, 1) * PI) : 0; if (this.blink < -0.16) this.blink = 1.5 + Math.random() * 4; this.gT -= dt; if (this.gT < 0) { this.gT = 0.6 + Math.random() * 2.6; this.gz = [(Math.random() - 0.5) * 0.34, (Math.random() - 0.5) * 0.12]; }
      const ex = this.gz[0] + clamp((o.look ? o.look[0] : 0) - this.lk[0], -0.35, 0.35); this.eyes.forEach((q) => { q.rotation.x += (-this.gz[1] - q.rotation.x) * e(30); q.rotation.y += (ex - q.rotation.y) * e(30); });
      const say = o.talk || act === 'talk' || act === 'sitTalk' ? clamp(0.45 + 0.5 * Math.sin(t * 11) + 0.4 * Math.sin(t * 17.3 + 1), 0, 1) * (Math.sin(t * 1.3) > -0.6 ? 1 : 0) : 0; this.mouth += (say - this.mouth) * e(18); this.sm += ((o.smile !== undefined ? o.smile : act === 'wave' || act === 'talk' || act === 'sitTalk' ? 0.7 : 0.15) - this.sm) * e(3); this.face.forEach((m) => { const q = m.morphTargetInfluences; q[0] = shut; q[1] = this.mouth * 0.8; q[2] = this.sm; });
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
  const HOLDS = { water: 1, pick: 0.5, garden: 0.5, drive: 0.9, climb: 0.7, cook: 0.9, eat: 0.6, sip: 0.8, paint: 0.8, trim: 0.9, wash: 0.5, read: 0.45, sit: 0.15 }; // how far the fingers close
  const ACT = G.PERSON_ACTS = {
    sit: (t, at, him) => Object.assign(arms(sit(1.45, 0.52), him ? [-0.3, 0.05, 0.0] : [-0.2, 0.05, 0.02], him ? [-1.0, 0.5, 0] : [-0.95, 0.2, 0], [0.3, -1.2, 0]), { head: [0.02 + 0.04 * Math.sin(t * 0.5), 0.25 * Math.sin(t * 0.21), 0] }),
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
