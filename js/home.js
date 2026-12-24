// The devhouse building: a two-storey family house with every room furnished. Ground floor: living room, Haimouni's game room,
// hall and stairs, kitchen with a dining table. Upstairs: bedroom, bathroom, landing with a balcony, Yoshi's studio, library.
// All numbers are metres in the house's own coordinates: +z is the front, y = 0 the lawn. G.Home holds the plan of the house
// (rooms, stairs, what is solid); the people who live in it are in family.js, the garden round it in devhouse.js.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, V3 = T.Vector3, PI = Math.PI;
  const X0 = -8.5, X1 = 8.5, Z0 = -7, Z1 = 4, WX = -3.2, WZ = 5.6;          // the main block, and the front wing (x X0..WX, out to WZ)
  const FL = 0.5, C1 = 3.3, UP = 3.62, C2 = 6.3, H = 6.4;                    // floors, ceilings, top of the walls
  const XA = -1.3, XB = 2.3, ZL = -2.3, ZR = -1.2;                          // partitions: left and right of the hall, back of the left rooms, back of the studio
  const ST = { x0: 1.2, x1: 2.3, z0: -2.6, z1: 2.0 };                       // the stairs rise from z1 to z0
  const PORCH = { x0: -3.2, x1: 3.2, z: 6.2, y: 0.43 }, BALC = 3.52, DOORX = -0.1;
  const ROOMS = ['living room', 'game room', 'hall', 'kitchen', 'bedroom', 'bathroom', 'landing', 'studio', 'library'];
  const roomOf = (x, y, z) => { const up = y > 3.45; return x < XA ? (z > ZL ? 0 : 1) + (up ? 4 : 0) : x < XB ? (up ? 6 : 2) : !up ? 3 : z > ZR ? 7 : 8; };
  // two lamps to a room: position, then colour
  const WARM = [1, 0.8, 0.56], FIRE = [1.5, 0.72, 0.26], SOFT = [1, 0.74, 0.5], COOL = [1, 0.93, 0.84];
  const LAMPS = [[[-5.2, 2.75, 1], WARM], [[-7.3, 0.95, 1], FIRE], [[-4.6, 2.75, -4.4], WARM], [[-6.6, 1.75, -6.3], SOFT], [[-0.1, 2.75, 1.4], WARM], [[-0.1, 2.75, -4.6], WARM], [[5.5, 2.2, 0.9], WARM], [[5.3, 2.5, -4.4], COOL],
    [[-5, 5.75, 1.2], WARM], [[-7.85, 4.55, -0.65], SOFT], [[-4.6, 5.75, -4.6], COOL], [[-4.2, 5.6, -6.2], COOL], [[-0.1, 5.75, 1.6], WARM], [[-0.1, 5.75, -4.4], WARM], [[5.3, 5.75, 1.3], WARM], [[7.4, 5.2, -0.6], SOFT], [[5, 5.75, -4.2], WARM], [[7.7, 5.1, -5.2], SOFT]];
  const U = { uLamp: { value: LAMPS.map((l) => new V3(...l[0])) }, uLampC: { value: LAMPS.map((l) => new V3(...l[1])) }, uOn: { value: new Float32Array(9).fill(1) }, uDayIn: { value: 1 }, uFar: { value: 0 } };

  // ---------- textures
  function canvasTex(w, h, paint, repeat) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  const grey = (v) => { v = Math.round(clamp(v, 0, 255)); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
  const plankTex = (r) => canvasTex(512, 512, (x) => { // eight boards, two metres of floor
    for (let j = 0; j < 8; j++) { let a = r() * 200; const y = j * 64; for (let k = 0; k < 3; k++) { const v = 178 + r() * 60, w = 512 / 2.2; for (let o = -512; o <= 512; o += 512) { x.fillStyle = grey(v); x.fillRect(a + o, y, w, 64); }
      for (let q = 0; q < 26; q++) { const gy = y + 3 + r() * 58, gx = a + r() * w; x.strokeStyle = 'rgba(40,20,8,' + (0.05 + r() * 0.13) + ')'; x.lineWidth = 0.7 + r(); for (let o = -512; o <= 512; o += 512) { x.beginPath(); x.moveTo(gx + o, gy); x.bezierCurveTo(gx + 40 + o, gy + 3, gx + 80 + o, gy - 3, Math.min(gx + 130, a + w) + o, gy); x.stroke(); } }
      for (let o = -512; o <= 512; o += 512) { x.fillStyle = 'rgba(20,10,4,0.6)'; x.fillRect(a + o, y, 1.6, 64); } a += w; } x.fillStyle = 'rgba(20,10,4,0.65)'; x.fillRect(0, y, 512, 1.8); }
  }, true);
  const stoneTex = (r) => canvasTex(512, 512, (x) => { // coursed rubble, two metres
    x.fillStyle = grey(120); x.fillRect(0, 0, 512, 512); let y = 0; const rows = [58, 46, 70, 52, 64, 44, 60, 54, 64];
    rows.forEach((h) => { let a = 0; while (a < 512) { let w = 50 + r() * 80; if (512 - a - w < 45) w = 512 - a; const v = 165 + r() * 80, g = x.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, grey(v + 14)); g.addColorStop(0.8, grey(v - 8)); g.addColorStop(1, grey(v - 45)); x.fillStyle = g; x.beginPath(); x.roundRect(a + 2.5, y + 2.5, w - 5, h - 5, 7); x.fill();
      for (let q = 0; q < 40; q++) { x.fillStyle = 'rgba(' + (r() < 0.5 ? '0,0,0,' : '255,255,255,') + (r() * 0.12) + ')'; x.fillRect(a + 4 + r() * (w - 12), y + 4 + r() * (h - 12), 2 + r() * 6, 1 + r() * 4); } a += w; } y += h; });
  }, true);
  const plasterTex = (r) => canvasTex(256, 256, (x) => { x.fillStyle = grey(238); x.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { x.fillStyle = 'rgba(' + (r() < 0.5 ? '90,80,70,' : '255,255,255,') + (0.03 + r() * 0.1) + ')'; const s = 1 + r() * 3.4; x.fillRect(r() * 256, r() * 256, s, s * 0.7); } }, true);
  const tileTex = (r) => canvasTex(256, 256, (x) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = grey(222 + r() * 26); x.fillRect(i * 64, j * 64, 64, 64); } x.fillStyle = grey(168); for (let i = 0; i < 4; i++) { x.fillRect(i * 64, 0, 2, 256); x.fillRect(0, i * 64, 256, 2); } }, true);

  // ---------- light indoors. It is worked out in the materials, so it costs nothing anywhere else in the world: each point is lit
  // by the two lamps of its own room, by daylight near the outer walls, and by whatever sun really comes in through the windows.
  function indoorMat(map, opt) {
    const m = new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.82, side: T.DoubleSide, map: map || null }, opt));
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp; varying vec3 vHn; uniform mat4 uToHouse;').replace('#include <project_vertex>', '#include <project_vertex>\nvHp = (uToHouse * modelMatrix * vec4(transformed, 1.0)).xyz; vHn = mat3(uToHouse) * mat3(modelMatrix) * objectNormal;');
      sh.uniforms.uToHouse = Home.toHouse;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp; varying vec3 vHn; ' + PARS)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float k = houseIn(vHp); if (k > 0.0) { reflectedLight.indirectDiffuse *= mix(1.0, 0.3, k); reflectedLight.indirectSpecular *= mix(1.0, 0.2, k); reflectedLight.directDiffuse += diffuseColor.rgb * houseLight(vHp, normalize(vHn)) * k; } }');
    };
    m.customProgramCacheKey = () => 'home-in' + (map ? 1 : 0); return m;
  }
  const PARS = `uniform vec3 uLamp[18]; uniform vec3 uLampC[18]; uniform float uOn[9]; uniform float uDayIn;
    float houseIn(vec3 p) { return (p.x > ${X0.toFixed(2)} && p.x < ${X1.toFixed(2)} && p.z > ${Z0.toFixed(2)} && p.y > 0.3 && p.y < 6.5 && (p.z < ${Z1.toFixed(2)} || (p.x < ${WX.toFixed(2)} && p.z < ${WZ.toFixed(2)}))) ? 1.0 : 0.0; }
    vec3 oneLamp(int i, vec3 p, vec3 n) { vec3 d = uLamp[i] - p; float l2 = dot(d, d); return uLampC[i] * (0.32 + 0.68 * max(dot(n, d * inversesqrt(l2 + 1e-4)), 0.0)) / (1.0 + 0.42 * l2); }
    vec3 houseLight(vec3 p, vec3 n) {
      bool up = p.y > 3.45; vec3 c; float on;
      if (p.x > ${XA.toFixed(2)} && p.x < ${XB.toFixed(2)}) c = (oneLamp(4, p, n) + oneLamp(5, p, n)) * uOn[2] * (up ? 0.5 : 1.0) + (oneLamp(12, p, n) + oneLamp(13, p, n)) * uOn[6] * (up ? 1.0 : 0.5);
      else { int r = p.x < 0.0 ? (p.z > ${ZL.toFixed(2)} ? 0 : 1) + (up ? 4 : 0) : !up ? 3 : p.z > ${ZR.toFixed(2)} ? 7 : 8; c = (oneLamp(r * 2, p, n) + oneLamp(r * 2 + 1, p, n)) * uOn[r]; if (r == 0) c += oneLamp(1, p, n) * (1.0 - uOn[0]) * 0.8; }
      float e = min(min(8.25 - abs(p.x), p.z + 6.75), max(3.75 - p.z, 0.0)); if (p.x < ${WX.toFixed(2)}) e = min(min(8.25 - abs(p.x), p.z + 6.75), max(5.35 - p.z, 0.0));
      return c * 1.45 + vec3(0.02, 0.018, 0.016) + uDayIn * vec3(0.92, 0.97, 1.0) * (0.17 + 0.3 * exp(-max(e, 0.0) * 0.45)) * (0.8 + 0.2 * n.y);
    }`;
  // the same light for something that is sometimes indoors and sometimes in the garden (the people, what they carry)
  G.homeLit = function (mat) {
    if (mat.userData.homeLit) return mat; mat.userData.homeLit = true; mat.needsUpdate = true; // materials that people share must not be done twice
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r); Object.assign(sh.uniforms, U); sh.uniforms.uToHouse = Home.toHouse;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp; varying vec3 vHn; uniform mat4 uToHouse;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 hw = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nhw = instanceMatrix * hw;\n#endif\nvHp = (uToHouse * modelMatrix * hw).xyz; } vHn = mat3(uToHouse) * mat3(modelMatrix) * objectNormal;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHp; varying vec3 vHn; ' + PARS)
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n{ float k = houseIn(vHp); if (k > 0.0) { reflectedLight.indirectDiffuse *= 0.3; reflectedLight.indirectSpecular *= 0.2; reflectedLight.directDiffuse += diffuseColor.rgb * houseLight(vHp, normalize(vHn)); } }');
    };
    mat.customProgramCacheKey = () => 'home|' + key; return mat;
  };
  // window glass: clear from near by, so the rooms can be seen; from afar an opaque pane that glows when the room behind it is lit
  function glassMat(env) {
    const m = new T.MeshStandardMaterial({ color: 0x31424c, roughness: 0.08, metalness: 0.1, transparent: true, side: T.DoubleSide, depthWrite: false, envMap: env || null });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRm; uniform float uOn[9];').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm = uOn[int(uv.x + 0.5)];').replace('#include <uv_vertex>', '#include <uv_vertex>');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRm; uniform float uFar;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.6, 0.27) * vRm * mix(0.05, 0.85, uFar); diffuseColor.a = mix(0.2, 1.0, uFar);'); };
    m.customProgramCacheKey = () => 'home-glass'; return m;
  }
  // bulbs, shades and flames; uv.x holds the room
  function glowMat() {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRm; uniform float uOn[9];').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm = uv.x < 8.6 ? uOn[int(uv.x + 0.5)] : 1.0;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRm;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vRm * 1.5;'); };
    m.customProgramCacheKey = () => 'home-glow'; return m;
  }

  const SOLID = []; // [x0, x1, z0, z1, from, to]: what a person can bump into
  const solid = (x0, x1, z0, z1, y0, y1) => SOLID.push([Math.min(x0, x1), Math.max(x0, x1), Math.min(z0, z1), Math.max(z0, z1), y0, y1]);

  function build(mats) {
    const P = G.Parts, BOX = new T.BoxGeometry(1, 1, 1), PANE = new T.PlaneGeometry(1, 1), SPH = new T.SphereGeometry(1, 16, 12), DOT = new T.SphereGeometry(1, 7, 5), CYL = new T.CylinderGeometry(1, 1, 1, 20);
    const r = G.rng(77), wall = new P(), stone = new P(), wood = new P(), roof = new P(), inn = new P(), plank = new P(), tile = new P(), glow = new P(), glass = new P();
    const PLASTER = 0xefe0c4, WHITE = 0xfbf6ea, TIMBER = 0x6b4630, STONE = 0xb9a88e, TILE = 0x9a4630, OAK = 0xa87848, DARK = 0x5c3a24, SHUT = 0x3f6a62;
    // vertex uv.x of the parts added by fn becomes the room number
    const inRoom = (parts, room, fn) => { const n = parts.u.length; fn(); for (let i = n; i < parts.u.length; i += 2) { parts.u[i] = room; parts.u[i + 1] = 0; } };
    // furniture is drawn in a frame of its own: x to its right, z to its front
    const kit = (x, z, ry, y) => { const M = new T.Matrix4().makeRotationY(ry || 0).setPosition(x, y, z), rm = roomOf(x, y + 0.5, z), q = new T.Quaternion(), e = new T.Euler(0, 0, 0, 'YXZ'); const at = (parts, geo, hex, px, py, pz, sx, sy, sz, rx, ry2, rz) => parts.add(geo, new T.Matrix4().compose(new V3(px, py, pz), q.setFromEuler(e.set(rx || 0, ry2 || 0, rz || 0)), new V3(sx, sy, sz)).premultiply(M), hex);
      const k = { at: (geo, hex, ...a) => { at(inn, geo, hex, ...a); return k; }, box: (hex, ...a) => { at(inn, BOX, hex, ...a); return k; }, cyl: (hex, px, py, pz, rad, h, rad2, rx, rz) => { at(inn, rad2 == null ? CYL : new T.CylinderGeometry(rad2 / rad, 1, 1, 20), hex, px, py, pz, rad, h, rad, rx, 0, rz); return k; }, ball: (hex, px, py, pz, a, b, c, rx, ry2, rz) => { at(inn, SPH, hex, px, py, pz, a, b == null ? a : b, c == null ? a : c, rx, ry2, rz); return k; }, dot: (hex, px, py, pz, a, b, c) => { at(inn, DOT, hex, px, py, pz, a, b == null ? a : b, c == null ? a : c); return k; },
        lamp: (geo, hex, ...a) => { inRoom(glow, rm, () => at(glow, geo, hex, ...a)); return k; }, legs: (hex, w, d, h, t) => { [-1, 1].forEach((a) => [-1, 1].forEach((b) => k.box(hex, a * (w / 2 - t), h / 2, b * (d / 2 - t), t, h, t))); return k; },
        solid: (x0, x1, z0, z1, h) => { const a = new V3(x0, 0, z0).applyMatrix4(M), b = new V3(x1, 0, z1).applyMatrix4(M); solid(a.x, b.x, a.z, b.z, y - 0.2, y + h); return k; } }; return k; };
    const G0 = (x, z, ry) => kit(x, z, ry, FL), G1 = (x, z, ry) => kit(x, z, ry, UP);
    const flowers = (k, x, y, z, hexes, n, s) => { for (let i = 0; i < n; i++) { const a = i * 2.4, d = 0.09 * s * Math.sqrt(i / n) * 1.3; k.box(0x4a7a3a, x + Math.cos(a) * d * 0.5, y + 0.08 * s, z + Math.sin(a) * d * 0.5, 0.01, 0.2 * s, 0.01, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); k.dot(hexes[i % hexes.length], x + Math.cos(a) * d, y + (0.2 + (i % 3) * 0.035) * s, z + Math.sin(a) * d, 0.042 * s, 0.036 * s, 0.042 * s); if (i % 2) k.dot(0x5a8f48, x + Math.cos(a + 1) * d, y + 0.11 * s, z + Math.sin(a + 1) * d, 0.05 * s, 0.02 * s, 0.03 * s); } };
    const pot = (k, x, z, h) => { k.cyl(0xb8694a, x, 0.17, z, 0.15, 0.34, 0.21); k.cyl(0x3a2a1e, x, 0.335, z, 0.19, 0.02); for (let i = 0; i < 22; i++) { const a = i * 2.4, t = i / 22, d = 0.08 + 0.24 * Math.sin(t * 2.6); k.at(DOT, i % 2 ? 0x3f7a3a : 0x5a9448, x + Math.cos(a) * d, 0.42 + t * h, z + Math.sin(a) * d, 0.15, 0.035, 0.07, 0, -a, 0.5); } k.cyl(0x5a4028, x, 0.4 + h * 0.4, z, 0.018, h * 0.85); };

    // ---------- walls: hollow, with real openings
    const panel = (parts, hex, along, a0, a1, y0, y1, at, th, holes) => { // holes: [from, to, bottom, top]
      if (a1 - a0 < 1e-4) return; holes = (holes || []).filter((h) => h[1] > a0 && h[0] < a1 && h[3] > y0 && h[2] < y1); const us = [a0, a1]; holes.forEach((h) => us.push(clamp(h[0], a0, a1), clamp(h[1], a0, a1))); us.sort((p, q) => p - q);
      for (let i = 0; i < us.length - 1; i++) { const p = us[i], q = us[i + 1]; if (q - p < 1e-4) continue; let y = y0;
        holes.filter((h) => h[0] <= p + 1e-4 && h[1] >= q - 1e-4).sort((g, h) => g[2] - h[2]).concat([[0, 0, y1, y1]]).forEach((h) => { const t = Math.min(h[2], y1); if (t - y > 1e-4) { if (along === 'x') parts.box(hex, (p + q) / 2, (y + t) / 2, at, q - p, t - y, th); else parts.box(hex, at, (y + t) / 2, (p + q) / 2, th, t - y, q - p); } y = Math.max(y, h[3]); }); }
    };
    // every window: [wall, middle along it, width, height, middle height, shutters, flower box]; every door: [wall, middle, width, top]
    const LOW = 2.05, HIGH = 5.05, WIN = [['bay', -5.85, 2.4, 1.6, LOW, 1, 1], ['front', 5.35, 2.4, 1.6, LOW, 1, 1], ['left', 3.05, 1.2, 1.5, LOW, 1, 0], ['left', -1.1, 1.0, 1.5, LOW, 1, 0], ['left', -4.5, 1.6, 1.4, LOW, 1, 1], ['right', 1.3, 1.8, 1.5, LOW, 1, 1], ['right', -3.5, 1.4, 1.2, LOW + 0.15, 1, 0], ['back', -5.2, 1.8, 1.2, LOW + 0.15, 1, 0], ['back', 5.3, 1.6, 1.1, LOW + 0.2, 1, 0],
      ['bay', -5.85, 2.0, 1.4, HIGH, 1, 1], ['front', 5.35, 2.0, 1.4, HIGH, 1, 1], ['left', 3.05, 1.1, 1.3, HIGH, 1, 0], ['left', -1.6, 1.0, 1.3, HIGH, 1, 0], ['left', -4.7, 0.9, 1.0, HIGH + 0.15, 0, 0], ['right', 1.3, 1.8, 1.4, HIGH, 1, 1], ['right', -4, 1.6, 1.3, HIGH, 1, 0], ['back', -2.6, 0.9, 1.0, HIGH + 0.15, 0, 0], ['back', 0.5, 1.2, 1.3, HIGH, 1, 0], ['back', 5.3, 1.6, 1.3, HIGH, 1, 0]];
    const DOORS = [['front', DOORX, 1.16, FL - 0.1, 2.72], ['back', DOORX, 1.16, FL - 0.1, 2.72], ['front', DOORX, 1.16, UP - 0.1, 5.85]];
    const wallAt = { front: ['x', Z1, 1], back: ['x', Z0, -1], left: ['z', X0, -1], right: ['z', X1, 1], bay: ['x', WZ, 1] };
    const holesIn = (w, flr) => WIN.filter((q) => q[0] === w).map((q) => [q[1] - q[2] / 2, q[1] + q[2] / 2, q[4] - q[3] / 2, q[4] + q[3] / 2]).concat(DOORS.filter((q) => q[0] === w).map((q) => [q[1] - q[2] / 2, q[1] + q[2] / 2, flr ? 0 : q[3], q[4]]));
    [['front', WX, X1], ['back', X0, X1], ['left', Z0, WZ], ['right', Z0, Z1], ['bay', X0, WX]].forEach((o) => { const w = wallAt[o[0]], hs = holesIn(o[0]), at = w[1] - w[2] * 0.1, low = o[0] === 'bay' || (o[0] === 'left');
      panel(low ? stone : wall, low ? STONE : PLASTER, w[0], o[1], o[2], 0.3, 3.42, at, 0.2, hs); panel(wall, PLASTER, w[0], o[1], o[2], 3.42, H, at, 0.2, hs); });
    panel(stone, STONE, 'z', Z1 - 0.1, WZ, 0.3, 3.42, WX - 0.1, 0.2); panel(wall, PLASTER, 'z', Z1 - 0.1, WZ, 3.42, H, WX - 0.1, 0.2);
    // plinth, string course, corner boards
    const M = (X0 + X1) / 2; stone.box(STONE, M, 0.24, (Z0 + Z1) / 2, X1 - X0 + 0.24, 0.44, Z1 - Z0 + 0.24); stone.box(STONE, (X0 + WX) / 2, 0.24, (Z1 + WZ) / 2, WX - X0 + 0.24, 0.44, WZ - Z1 + 0.24);
    wall.box(WHITE, (WX + X1) / 2, 3.45, Z1 + 0.03, X1 - WX, 0.16, 0.1); wall.box(WHITE, M, 3.45, Z0 - 0.03, X1 - X0 + 0.1, 0.16, 0.1); wall.box(WHITE, X1 + 0.03, 3.45, (Z0 + Z1) / 2, 0.1, 0.16, Z1 - Z0 + 0.1); wall.box(WHITE, X0 - 0.03, 3.45, (Z0 + WZ) / 2, 0.1, 0.16, WZ - Z0 + 0.1); wall.box(WHITE, (X0 + WX) / 2, 3.45, WZ + 0.03, WX - X0 + 0.1, 0.16, 0.1);
    [[X1, Z1], [X1, Z0], [X0, Z0]].forEach((c) => wall.box(WHITE, c[0], 1.95 + 1.4, c[1], 0.22, H - 0.5, 0.22));

    // plaster inside, a colour to a room
    const COL = [0xf0e2c6, 0x9fb4bd, 0xf4ecdc, 0xdfe6d2, 0xf0d6d2, 0xe4eef0, 0xf4ecdc, 0xf6e6cc, 0xc9d3c0], inw = (w, a, b, room, up) => { const q = wallAt[w]; panel(inn, COL[room], q[0], a, b, up ? UP : FL, up ? C2 : C1, q[1] - q[2] * 0.215, 0.03, holesIn(w)); };
    [0, 1].forEach((u) => { const L = u ? 4 : 0, B = u ? 5 : 1; inw('left', ZL, WZ - 0.2, L, u); inw('left', Z0 + 0.2, ZL, B, u); inw('back', X0 + 0.2, XA, B, u); inw('back', XA, XB, u ? 6 : 2, u); inw('back', XB, X1 - 0.2, u ? 8 : 3, u); inw('front', WX - 0.23, XA, L, u); inw('front', XA, XB, u ? 6 : 2, u); inw('front', XB, X1 - 0.2, u ? 7 : 3, u); inw('bay', X0 + 0.2, WX - 0.2, L, u);
      if (u) { inw('right', ZR, Z1 - 0.2, 7, u); inw('right', Z0 + 0.2, ZR, 8, u); } else inw('right', Z0 + 0.2, Z1 - 0.2, 3, u); panel(inn, COL[L], 'z', Z1 - 0.2, WZ - 0.2, u ? UP : FL, u ? C2 : C1, WX - 0.215, 0.03); });
    // partitions, each face in the colour of its own room, with cased openings
    const part = (along, at, a0, a1, up, cN, cP, doors) => { const y0 = up ? UP : FL, y1 = up ? C2 : C1, hs = (doors || []).map((d) => [d[0], d[1], y0 - 0.1, y0 + 2.15]); panel(inn, COL[cN], along, a0, a1, y0, y1, at - 0.04, 0.07, hs); panel(inn, COL[cP], along, a0, a1, y0, y1, at + 0.04, 0.07, hs);
      hs.forEach((h) => { const c = (h[0] + h[1]) / 2, w = h[1] - h[0], b = (a, y, l, t) => (along === 'x' ? inn.box(WHITE, a, y, at, l, t, 0.22) : inn.box(WHITE, at, y, a, 0.22, t, l)); b(h[0], y0 + 1.08, 0.09, 2.16); b(h[1], y0 + 1.08, 0.09, 2.16); b(c, y0 + 2.18, w + 0.18, 0.1); });
      const us = [a0].concat(...hs.map((h) => [h[0], h[1]]), [a1]); for (let i = 0; i < us.length; i += 2) if (along === 'x') solid(us[i], us[i + 1], at - 0.08, at + 0.08, y0 - 0.2, y1 + 0.3); else solid(at - 0.08, at + 0.08, us[i], us[i + 1], y0 - 0.2, y1 + 0.3); };
    part('x', ZL, X0 + 0.2, XA, 0, 1, 0); part('z', XA, Z0 + 0.2, ZL, 0, 1, 2, [[-4.95, -3.85]]); part('z', XA, ZL, Z1 - 0.2, 0, 0, 2, [[0.1, 2.0]]); part('z', XB, Z0 + 0.2, Z1 - 0.2, 0, 2, 3, [[-5.6, -4.5], [2.4, 3.5]]);
    part('x', ZL, X0 + 0.2, XA, 1, 5, 4); part('z', XA, Z0 + 0.2, ZL, 1, 5, 6, [[-5.25, -4.2]]); part('z', XA, ZL, Z1 - 0.2, 1, 4, 6, [[-0.65, 0.45]]); part('z', XB, Z0 + 0.2, ZR, 1, 6, 8, [[-5.25, -4.2]]); part('z', XB, ZR, Z1 - 0.2, 1, 6, 7, [[2.4, 3.5]]); part('x', ZR, XB, X1 - 0.2, 1, 8, 7);
    // the outside walls as obstacles, with gaps at the doors
    [[-0.5, C1 + 0.2, 0], [C1 + 0.2, 9, 1]].forEach((v) => { const d = DOORX, w = 0.58, a = v[0], b = v[1]; solid(X0, WX, WZ - 0.25, WZ, a, b); solid(X0, X0 + 0.25, Z0, WZ, a, b); solid(X1 - 0.25, X1, Z0, Z1, a, b); solid(WX - 0.25, WX, Z1 - 0.25, WZ, a, b); solid(WX - 0.2, d - w, Z1 - 0.25, Z1, a, b); solid(d + w, X1, Z1 - 0.25, Z1, a, b);
      if (v[2]) solid(X0, X1, Z0, Z0 + 0.25, a, b); else { solid(X0, d - w, Z0, Z0 + 0.25, a, b); solid(d + w, X1, Z0, Z0 + 0.25, a, b); } });

    // floors and ceilings, open over the stairs
    const deck = (parts, hex, x0, x1, z0, z1, y, t) => parts.box(hex, (x0 + x1) / 2, y - t / 2, (z0 + z1) / 2, x1 - x0, t, z1 - z0);
    deck(plank, 0xb98250, X0 + 0.2, X1 - 0.2, Z0 + 0.2, Z1 - 0.2, FL, 0.04); deck(plank, 0xb98250, X0 + 0.2, WX - 0.2, Z1 - 0.2, WZ - 0.2, FL, 0.04); deck(plank, 0xb98250, DOORX - 0.6, DOORX + 0.6, Z1 - 0.2, Z1, FL, 0.04); deck(plank, 0xb98250, DOORX - 0.6, DOORX + 0.6, Z0, Z0 + 0.2, FL, 0.04); deck(tile, 0xe6e0d4, XB + 0.08, X1 - 0.23, Z0 + 0.23, -2.9, FL + 0.006, 0.02);
    const cut = (parts, hex, y, t) => { deck(parts, hex, X0 + 0.2, ST.x0, Z0 + 0.2, Z1 - 0.2, y, t); deck(parts, hex, ST.x1, X1 - 0.2, Z0 + 0.2, Z1 - 0.2, y, t); deck(parts, hex, ST.x0, ST.x1, Z0 + 0.2, ST.z0, y, t); deck(parts, hex, ST.x0, ST.x1, ST.z1, Z1 - 0.2, y, t); deck(parts, hex, X0 + 0.2, WX - 0.2, Z1 - 0.2, WZ - 0.2, y, t); };
    cut(plank, 0xc08c5c, UP, 0.04); cut(inn, WHITE, UP - 0.04, UP - 0.04 - C1); deck(tile, 0xf0f4f4, X0 + 0.23, XA - 0.08, Z0 + 0.23, ZL - 0.08, UP + 0.006, 0.02); deck(plank, 0xc08c5c, DOORX - 0.6, DOORX + 0.6, Z1 - 0.2, Z1, UP, 0.04);
    deck(inn, WHITE, X0 + 0.2, X1 - 0.2, Z0 + 0.2, Z1 - 0.2, C2 + 0.04, 0.04); deck(inn, WHITE, X0 + 0.2, WX - 0.2, Z1 - 0.2, WZ - 0.2, C2 + 0.04, 0.04);
    [-6.9, -5.2, -3.5].forEach((x) => inn.box(TIMBER, x, C1 - 0.08, 1.5, 0.16, 0.16, 7.5)); // beams of the living room

    // ---------- stairs, their railing, and the rail round the opening above
    { const N = 17, run = (ST.z1 - ST.z0) / N, rise = (UP - FL) / N, xm = (ST.x0 + ST.x1) / 2, w = ST.x1 - ST.x0;
      for (let i = 0; i < N; i++) { const z = ST.z1 - (i + 0.5) * run, y = FL + (i + 1) * rise; plank.box(0xb98250, xm, y - 0.02, z + 0.015, w, 0.04, run + 0.03); inn.box(WHITE, xm, (FL + y) / 2 - 0.02, z, w - 0.02, y - FL - 0.04, run); inn.box(0xa83a3a, xm, y + 0.004, z + 0.01, 0.62, 0.012, run + 0.01); if (i % 2 === 0) inn.box(WHITE, ST.x0 + 0.04, y + 0.45, z, 0.035, 0.9, 0.035); }
      const L = Math.hypot(ST.z1 - ST.z0, UP - FL), a = Math.atan2(UP - FL, ST.z1 - ST.z0); inn.box(TIMBER, ST.x0 + 0.04, (FL + UP) / 2 + 1.0, (ST.z0 + ST.z1) / 2, 0.07, 0.07, L, a); inn.box(TIMBER, ST.x0 + 0.04, FL + 0.55, ST.z1 + 0.05, 0.11, 1.1, 0.11); inn.ball;
      for (let z = ST.z0 + 0.1; z < ST.z1; z += 0.16) inn.box(WHITE, ST.x0 - 0.02, UP + 0.45, z, 0.03, 0.9, 0.03); inn.box(TIMBER, ST.x0 - 0.02, UP + 0.93, (ST.z0 + ST.z1) / 2, 0.08, 0.06, ST.z1 - ST.z0 + 0.1); for (let x = ST.x0 + 0.1; x < ST.x1; x += 0.16) inn.box(WHITE, x, UP + 0.45, ST.z1 + 0.03, 0.03, 0.9, 0.03); inn.box(TIMBER, xm, UP + 0.93, ST.z1 + 0.03, w, 0.06, 0.08);
      solid(ST.x0 - 0.05, ST.x0 + 0.05, ST.z0 + 0.05, ST.z1, -0.5, UP + 1); solid(ST.x0, ST.x1, ST.z1 - 0.02, ST.z1 + 0.08, UP - 0.4, UP + 1); solid(ST.x0, ST.x1, ST.z0 - 0.06, ST.z0, -0.5, 1.9); }

    // framed pictures
    [[0, -1.42, 2.15, -1.2, 1], [0, -2.0, 2.2, 3.74, 2], [2, 2.2, 2.1, -4.0, 1], [2, -1.2, 2.1, -1.5, 3], [3, 2.42, 2.1, -2.9, 3], [4, -1.42, 5.2, 1.3, 1], [6, 2.2, 5.2, -5.9, 1], [7, 3.4, 5.2, 3.74, 2], [8, 2.42, 5.2, -2.6, 3], [1, -8.21, 2.2, -3.0, 3]].forEach((q, i) => { const w = i % 3 ? 0.6 : 0.8, h = i % 3 ? 0.76 : 0.6, C = [[0x8fb4c8, 0x5a8f5a, 0xe8c070], [0xe8a890, 0xa84a5a, 0xf4e0b0], [0x3a5a7a, 0xc8d8e0, 0xd87a4a]][i % 3], side = q[4] !== 2, d = q[4] === 3 ? 1 : -1, B = (hex, a, b, bw, bh, o) => (side ? inn.box(hex, q[1] + d * o, q[2] + b, q[3] + a, 0.02, bh, bw) : inn.box(hex, q[1] + a, q[2] + b, q[3] - o, bw, bh, 0.02));
      B(0x4a3020, 0, 0, w, h, 0.01); B(0xfbf6ea, 0, 0, w - 0.06, h - 0.06, 0.014); B(C[0], 0, h * 0.1, w - 0.2, h - 0.4, 0.018); B(C[1], 0, -h * 0.17, w - 0.2, h * 0.24, 0.02); B(C[2], w * 0.12, h * 0.13, 0.1, 0.1, 0.022); });

    // ---------- ceiling lamps
    [[-5.2, 1, 0], [-4.6, -4.4, 0], [-0.1, 1.4, 0], [-0.1, -4.6, 0], [5.5, 0.9, 0, 0.55], [4.7, -4.2, 0, 0.3], [5.9, -4.2, 0, 0.3], [-5, 1.2, 1], [-4.6, -4.6, 1], [-0.1, 1.6, 1], [-0.1, -4.4, 1], [5.3, 1.3, 1], [5, -4.2, 1]].forEach((l) => { const k = kit(l[0], l[1], 0, l[2] ? C2 : C1), d = l[3] || 0.32; k.box(0x2a2420, 0, -d / 2, 0, 0.018, d, 0.018); k.at(new T.CylinderGeometry(0.06, 0.24, 0.2, 22, 1, true), l[3] ? 0x2f4a48 : 0xf2e2c4, 0, -d - 0.06, 0, 1, 1, 1); inRoom(glow, roomOf(l[0], l[2] ? 5 : 2, l[1]), () => glow.at(SPH, 0xffe2a8, l[0], (l[2] ? C2 : C1) - d - 0.12, l[1], 0.07, 0.07, 0.07)); });
    // curtains
    WIN.forEach((q) => { const w = wallAt[q[0]], up = q[4] > 3.4, a = w[1] - w[2] * 0.3, hex = [0xb85a48, 0x34505e, 0, 0x8aa07a, 0xd89aa4, 0, 0, 0xd8a24a, 0x6a7a5a][roomOf(w[0] === 'x' ? q[1] : a, up ? 5 : 2, w[0] === 'x' ? a : q[1])]; if (!hex) return; const top = q[4] + q[3] / 2 + 0.12, bot = (up ? UP : FL) + 0.08, h = top - bot;
      if (w[0] === 'x') inn.box(0x4a3426, q[1], top + 0.02, a, q[2] + 0.9, 0.03, 0.03); else inn.box(0x4a3426, a, top + 0.02, q[1], 0.03, 0.03, q[2] + 0.9);
      [-1, 1].forEach((s) => { for (let k = 0; k < 6; k++) { const e = q[1] + s * (q[2] / 2 + 0.02 + k * 0.062), t = 0.045 + (k % 2) * 0.035; if (w[0] === 'x') inn.at(CYL, hex, e, bot + h / 2, a, 0.034, h, t); else inn.at(CYL, hex, a, bot + h / 2, e, t, h, 0.034); } }); });

    // ---------- living room
    { const k = G0(-8.24, 1.0, PI / 2); // fireplace, front toward +x
      [[-0.85, 0.42], [0.85, 0.42]].forEach((q) => { const o = q[0]; for (let j = 0; j < 6; j++) k.box([0xa39580, 0x91836e, 0xb0a28c][(j * 2 + (o > 0 ? 1 : 0)) % 3], o, 0.1 + j * 0.2, 0.2, q[1] - (j % 2) * 0.05, 0.19, 0.44); });
      for (let i = 0; i < 6; i++) k.box([0xa39580, 0x91836e, 0xb0a28c][i % 3], -0.62 + i * 0.25, 1.05, 0.2, 0.24, 0.24, 0.42); k.box(0x17110e, 0, 0.48, 0.02, 1.3, 0.96, 0.04).box(TIMBER, 0, 1.25, 0.26, 2.3, 0.11, 0.56).box(0x7a6e60, 0, 0.03, 0.62, 2.1, 0.06, 0.5); [-0.64, 0.64].forEach((x) => k.box(0x1d1612, x, 0.48, 0.18, 0.03, 0.96, 0.36));
      [[-0.2, 0.1, 0.3], [0.18, 0.1, -0.25], [0, 0.21, 0.05]].forEach((l) => k.at(CYL, 0x4a2e1a, l[0], l[1], 0.22, 0.06, 0.62, 0.06, 0, l[2], PI / 2)); [-0.95, 0.95].forEach((x) => k.cyl(0xf4ecd8, x, 1.41, 0.28, 0.03, 0.2)); k.box(0x7a5a40, 0.75, 1.42, 0.22, 0.02, 0.22, 0.16).ball(0x3a6a8a, -0.55, 1.4, 0.27, 0.06, 0.09, 0.06);
      k.solid(-1.1, 1.1, -0.1, 0.62, 2.6); for (let j = 0; j < 9; j++) k.box([0xa39580, 0x91836e, 0xb0a28c][j % 3], 0, 1.4 + j * 0.165, 0.09, 1.5, 0.155, 0.18);
      inRoom(glow, 9, () => { [-0.95, 0.95].forEach((x) => glow.at(DOT, 0xffc25a, -8.24 + 0.28, FL + 1.55, 1.0 - x, 0.014, 0.035, 0.014)); }); }
    { const k = G0(-5.9, 1.0, 0); k.box(0xd6c096, 0.1, 0.008, 0, 2.9, 0.016, 3.0).box(0x8a3430, 0.1, 0.014, 0, 2.6, 0.016, 2.7).box(0xe2cca0, 0.1, 0.02, 0, 2.0, 0.016, 2.1).box(0x8a3430, 0.1, 0.024, 0, 1.7, 0.016, 1.8);
      k.box(OAK, 0, 0.4, 0, 0.6, 0.05, 1.2).legs(DARK, 0.6, 1.2, 0.38, 0.05).box(OAK, 0, 0.14, 0, 0.5, 0.025, 1.05).solid(-0.3, 0.3, -0.6, 0.6, 0.45); k.box(0x35506a, 0.06, 0.44, 0.28, 0.2, 0.035, 0.27, 0, 0.3).box(0xb8483c, 0.05, 0.47, 0.27, 0.19, 0.03, 0.25, 0, 0.1); k.cyl(0x8fb0a8, -0.02, 0.5, -0.3, 0.045, 0.14, 0.06); flowers(k, -0.02, 0.55, -0.3, [0xffffff, 0xf4a6b6, 0xd8304a], 9, 0.9); }
    const sofa = (k, w, hex, hi, n) => { k.box(hex, 0, 0.2, 0, w, 0.24, 0.86).box(hex, 0, 0.56, -0.36, w, 0.62, 0.2, -0.12); [-1, 1].forEach((s) => { k.box(hex, s * (w / 2 + 0.02), 0.32, 0.02, 0.2, 0.5, 0.86); k.at(CYL, hex, s * (w / 2 + 0.02), 0.57, 0.02, 0.11, 0.86, 0.09, PI / 2, 0, 0); }); for (let i = 0; i < n; i++) { const cw = (w - 0.2) / n, x = -w / 2 + 0.1 + cw * (i + 0.5); k.at(SPH, hi, x, 0.385, 0.05, cw / 2 * 1.02, 0.09, 0.4); k.box(hi, x, 0.36, 0.05, cw - 0.03, 0.12, 0.72); k.box(hi, x, 0.62, -0.25, cw - 0.04, 0.42, 0.14, -0.14); } k.legs(DARK, w, 0.8, 0.09, 0.06); k.solid(-w / 2 - 0.12, w / 2 + 0.12, -0.46, 0.44, 0.9); };
    { const k = G0(-4.3, 1.0, -PI / 2); sofa(k, 2.1, 0x4f6f78, 0x5f828b, 2); const h = G.heartGeo(24, 8, 0.45, 0, () => 0.5); k.at(h, 0xd8304a, -0.82, 0.62, -0.08, 0.19, 0.19, 0.19, -0.25, 0.2, 0).at(h, 0xf4b6c0, 0.82, 0.62, -0.08, 0.19, 0.19, 0.19, -0.25, -0.2, 0); }
    { const k = G0(-6.7, -1.35, 0.35); sofa(k, 0.72, 0xb07a48, 0xc08a58, 1); }
    const books = [0x8a2f2a, 0x2f5a7a, 0x3f6f4a, 0xc9a040, 0x6a4a7a, 0xd8c8a8, 0x3a3a44, 0xa85a3a], shelf = (k, w, h, fill) => { const n = Math.round(h / 0.38); k.box(DARK, 0, h / 2, 0.015, w, h, 0.03); [-1, 1].forEach((s) => k.box(TIMBER, s * (w / 2 - 0.02), h / 2, 0.16, 0.04, h, 0.32)); for (let j = 0; j <= n; j++) k.box(TIMBER, 0, 0.03 + j * (h - 0.05) / n, 0.16, w, 0.035, 0.32);
      for (let j = 0; j < n; j++) { const y = 0.05 + j * (h - 0.05) / n; if (fill && fill(k, j, y)) continue; for (let x = -w / 2 + 0.06, i = 0; x < w / 2 - 0.09; i++) { const t = 0.028 + r() * 0.03, bh = 0.2 + r() * 0.09; if (r() > 0.12) k.box(books[Math.floor(r() * 8)], x + t / 2, y + bh / 2, 0.15, t * 0.92, bh, 0.2, 0, 0, r() < 0.06 ? 0.12 : 0); x += t; } } k.solid(-w / 2, w / 2, -0.05, 0.34, h); };
    shelf(G0(-3.0, ZL + 0.08, 0), 2.2, 2.1);
    { const k = G0(-2.35, 3.36, PI); // piano, its keys toward the room
      k.box(0x241a16, 0, 0.62, -0.12, 1.46, 1.2, 0.32).box(0x241a16, 0, 0.66, 0.18, 1.46, 0.1, 0.36).box(0x2c201a, 0, 1.24, -0.1, 1.5, 0.04, 0.38).box(0xf4f0e4, 0, 0.72, 0.24, 1.26, 0.02, 0.15); for (let i = 0; i < 34; i++) if ([0, 1, 3, 4, 5].indexOf(i % 7) >= 0) k.box(0x15110f, -0.6 + i * 0.0365, 0.735, 0.2, 0.018, 0.02, 0.09); [-0.66, 0.66].forEach((x) => k.box(0x241a16, x, 0.32, 0.3, 0.07, 0.64, 0.07)); k.box(0xfaf6ea, 0, 1.0, 0.06, 0.42, 0.28, 0.01, -0.2); k.solid(-0.75, 0.75, -0.3, 0.36, 1.3);
      k.box(0x3a2a22, 0, 0.47, 0.84, 0.6, 0.07, 0.32).legs(0x241a16, 0.56, 0.3, 0.45, 0.04).solid(-0.3, 0.3, 0.68, 1.0, 0.5); }
    { const k = G0(-5.85, 5.1, PI); k.box(WHITE, 0, 0.22, 0, 2.6, 0.44, 0.5).box(0xc98a78, 0, 0.48, 0, 2.55, 0.1, 0.48); [-1, 1].forEach((s) => k.box(s > 0 ? 0xe8d8b8 : 0x5f828b, s * 0.95, 0.68, -0.1, 0.4, 0.34, 0.12, -0.25)); k.solid(-1.3, 1.3, -0.25, 0.25, 0.6); }
    pot(G0(-7.75, 4.2, 0), 0, 0, 1.1); pot(G0(-1.72, -1.7, 0), 0, 0, 0.9); solid(-8, -7.5, 3.95, 4.45, 0, 1.8); solid(-1.95, -1.5, -1.95, -1.45, 0, 1.8);

    // ---------- Haimouni's game room: the desk with his laptop, model aircraft, posters
    { const k = G0(-5.2, -6.32, 0); k.box(0x6a4530, 0, 0.73, 0.08, 1.9, 0.05, 0.78).box(0x2a2a2e, 0, 0.758, 0.22, 0.9, 0.006, 0.36); [-0.88, 0.88].forEach((x) => k.box(0x24262a, x, 0.36, 0.08, 0.05, 0.72, 0.66)); k.box(0x5a3a28, 0.62, 0.54, 0.12, 0.42, 0.32, 0.6).solid(-0.95, 0.95, -0.35, 0.47, 0.8);
      k.box(0x3a3d42, 0, 0.772, 0.2, 0.44, 0.02, 0.29).box(0x15171a, 0, 0.784, 0.17, 0.4, 0.004, 0.14).box(0x2a2c30, 0, 0.784, 0.29, 0.13, 0.004, 0.07); for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) k.box(0x33363c, -0.18 + i * 0.03, 0.788, 0.115 + j * 0.032, 0.024, 0.005, 0.025); // the keyboard
      k.box(0x3a3d42, 0, 0.925, 0.012, 0.44, 0.29, 0.012, -0.22); k.ball(0x202226, 0.55, 0.78, 0.24, 0.032, 0.02, 0.052); k.cyl(0xb8483c, -0.42, 0.81, 0.18, 0.04, 0.1); k.cyl(0x2a2c30, -0.72, 0.765, -0.05, 0.08, 0.02).cyl(0x2a2c30, -0.72, 0.93, -0.05, 0.01, 0.34).lamp(new T.CylinderGeometry(0.05, 0.11, 0.12, 16), 0xffe2a8, -0.66, 1.1, -0.02, 1, 1, 1); k.box(0x8a9094, 0.72, 0.8, -0.1, 0.1, 0.09, 0.1);
      // a joystick and a small F-16 on the desk
      k.cyl(0x17181b, 0.33, 0.785, 0.32, 0.07, 0.04, 0.05).cyl(0x17181b, 0.33, 0.87, 0.32, 0.017, 0.16, 0.022, 0.1).ball(0x9a1f1f, 0.33, 0.95, 0.33, 0.01); }
    const jet = (k, x, y, z, s, hex, ry) => { const c = Math.cos(ry), n = Math.sin(ry), at = (geo, h, a, b, d, sx, sy, sz, rx, r2, rz) => k.at(geo, h, x + (a * c + d * n) * s, y + b * s, z + (-a * n + d * c) * s, sx * s, sy * s, sz * s, rx, ry + (r2 || 0), rz); at(SPH, hex, 0, 0, 0, 0.05, 0.045, 0.42); at(BOX, hex, 0, 0, -0.03, 0.5, 0.012, 0.16); at(BOX, hex, 0, 0, -0.33, 0.26, 0.01, 0.09); at(BOX, hex, 0, 0.09, -0.32, 0.012, 0.16, 0.1); at(SPH, 0x1a2630, 0, 0.035, 0.16, 0.028, 0.03, 0.09); };
    { const k = G0(-6.2, ZL - 0.1, PI); shelf(k, 2.6, 1.9, (q, j, y) => { if (j !== 1 && j !== 3) return false; [-0.85, 0, 0.85].forEach((x, i) => { q.cyl(0x24262a, x, y + 0.02, 0.17, 0.06, 0.02).cyl(0x9aa0a4, x, y + 0.08, 0.17, 0.006, 0.12); jet(q, x, y + 0.16, 0.17, 0.55, [0x8a949c, 0x4a5258, 0xc8ccd0, 0x3a4a3a, 0x9aa4aa, 0x24262a][i + (j > 1 ? 3 : 0)], 0.9); }); return true; }); }
    { const k = G0(-3.55, -5.75, -0.6); k.ball(0x3a5a78, 0, 0.24, 0, 0.5, 0.27, 0.5).ball(0x44688a, 0, 0.45, -0.25, 0.42, 0.34, 0.26, -0.3); solid(-3.95, -3.15, -6.2, -5.4, 0, 0.9); } // a bean bag to watch from
    { const k = G0(-5, -4.35, 0); k.box(0x2c4656, 0, 0.008, 0, 2.6, 0.016, 1.7).box(0x4a6c7e, 0, 0.013, 0, 2.3, 0.016, 1.4); }
    // ---------- hall
    { const k = G0(-1.08, 2.95, PI / 2); k.box(OAK, 0, 0.8, 0, 0.9, 0.04, 0.28).legs(DARK, 0.9, 0.28, 0.78, 0.04).solid(-0.45, 0.45, -0.2, 0.15, 0.85); k.cyl(0xe8e4da, -0.2, 0.92, 0, 0.05, 0.2, 0.07); flowers(k, -0.2, 0.98, 0, [0xe8304f, 0xffffff, 0xff9ab4], 13, 1.2); k.box(0x5c3a24, 0.0, 1.55, -0.1, 0.6, 0.75, 0.03).box(0xb8ccd4, 0, 1.55, -0.08, 0.5, 0.65, 0.01).cyl(0xd8b04a, 0.24, 0.83, 0.02, 0.07, 0.015); }
    { const k = G0(DOORX, -0.6, 0); k.box(0x8a3430, 0, 0.008, 0, 0.9, 0.014, 5.4).box(0xd8bf8a, 0, 0.012, 0, 0.72, 0.014, 5.2).box(0x8a3430, 0, 0.016, 0, 0.6, 0.014, 5.05); k.box(0x5a4636, 0, 0.01, 4.0, 0.9, 0.02, 0.55).box(0x5a4636, 0, 0.01, -5.7, 0.9, 0.02, 0.5); }
    { const k = G0(2.05, -6.2, 0); k.cyl(TIMBER, 0, 0.9, 0, 0.025, 1.8).cyl(TIMBER, 0, 0.02, 0, 0.2, 0.04); [0, 2.1, 4.2].forEach((a) => k.box(TIMBER, Math.cos(a) * 0.1, 1.72, Math.sin(a) * 0.1, 0.22, 0.03, 0.03, 0, -a, 0.4)); k.ball(0x59633f, 0.02, 1.25, 0.12, 0.15, 0.42, 0.09).ball(0xa85a5a, -0.1, 1.3, -0.08, 0.1, 0.38, 0.12).solid(-0.2, 0.2, -0.2, 0.2, 1.8); }

    // ---------- kitchen and dining
    { const z = -6.42, CAB = 0x54786c, k = G0(5.45, z, 0); k.box(CAB, 0, 0.45, 0, 4.9, 0.8, 0.6).box(0x2a2c2e, 0, 0.04, 0.02, 4.8, 0.08, 0.52).box(0xe9e2d4, 0, 0.9, 0.02, 4.96, 0.05, 0.66).solid(-2.45, 2.45, -0.4, 0.36, 1.4); for (let i = 0; i < 8; i++) { if (i === 6) continue; k.box(0x648a7e, -2.13 + i * 0.6, 0.47, 0.305, 0.55, 0.72, 0.02).box(0xd8b04a, -2.13 + i * 0.6, 0.76, 0.325, 0.16, 0.014, 0.016); }
      k.box(0xf4f0e6, 0, 1.12, -0.33, 4.9, 0.4, 0.015); for (let i = 0; i < 24; i++) k.box(0xc9d6cf, -2.35 + i * 0.205, 1.12, -0.32, 0.006, 0.4, 0.008); // splashback
      k.box(0xb8c0c4, -0.15, 0.928, 0.03, 0.72, 0.015, 0.44).box(0x5a6266, -0.15, 0.934, 0.03, 0.6, 0.012, 0.32).cyl(0xc8d0d4, -0.15, 1.08, -0.2, 0.014, 0.3).box(0xc8d0d4, -0.15, 1.225, -0.1, 0.024, 0.024, 0.22);
      k.box(0x1d2024, 1.55, 0.93, 0.03, 0.62, 0.02, 0.52).box(0x26292d, 1.55, 0.46, 0.31, 0.58, 0.74, 0.02).box(0x0c0d0f, 1.55, 0.42, 0.322, 0.46, 0.4, 0.01).box(0xc8d0d4, 1.55, 0.72, 0.335, 0.46, 0.02, 0.02); [-1, 1].forEach((a) => [-1, 1].forEach((b) => k.cyl(0x4a4e52, 1.55 + a * 0.15, 0.945, 0.03 + b * 0.12, 0.08, 0.012))); k.cyl(0xb8483c, 1.4, 1.02, -0.09, 0.1, 0.14).cyl(0x9a3a30, 1.4, 1.095, -0.09, 0.104, 0.012).ball(0x24262a, 1.4, 1.11, -0.09, 0.02);
      k.box(0xc8ccce, 1.55, 2.2, -0.08, 0.7, 0.5, 0.46).box(0xb8bcc0, 1.55, 1.92, -0.02, 0.8, 0.08, 0.58); [-1.75, 0.98].forEach((x) => { const w = x < 0 ? 1.3 : 0.42; k.box(CAB, x, 2.0, -0.16, w, 0.85, 0.34); k.box(0x648a7e, x, 2.0, 0.02, w - 0.06, 0.79, 0.015); }); k.box(CAB, 2.2, 2.0, -0.16, 0.5, 0.85, 0.34);
      k.cyl(0xe8d8b8, -1.0, 1.0, -0.1, 0.05, 0.16).cyl(0xe8d8b8, -1.15, 0.98, -0.1, 0.045, 0.12).box(0x24262a, -1.75, 1.03, -0.08, 0.26, 0.22, 0.2).box(0xb88a58, 0.72, 0.94, 0.05, 0.36, 0.02, 0.24).dot(0xd8402c, 0.68, 0.975, 0.05, 0.035).dot(0x6aa83a, 0.79, 0.97, 0.02, 0.03); }
    G0(2.8, -6.4, 0).box(0xe8eaea, 0, 0.98, 0, 0.74, 1.94, 0.68).box(0x8a9094, -0.3, 1.35, 0.36, 0.025, 0.6, 0.03).box(0x8a9094, -0.3, 0.6, 0.36, 0.025, 0.45, 0.03).box(0x9aa0a2, 0, 0.88, 0.342, 0.74, 0.012, 0.01).box(0xf4d86a, 0.12, 1.5, 0.345, 0.1, 0.1, 0.005).box(0xf4a6b6, 0.22, 1.35, 0.345, 0.09, 0.09, 0.005).solid(-0.38, 0.38, -0.4, 0.36, 2);
    { const k = G0(5.3, -4.0, 0); k.box(0x7a5538, 0, 0.44, 0, 2.0, 0.84, 0.72).box(0xe9e2d4, 0, 0.89, 0.04, 2.2, 0.06, 0.98).solid(-1.1, 1.1, -0.45, 0.53, 1.3); k.at(new T.CylinderGeometry(0.2, 0.1, 0.1, 18, 1, true), 0xd8c8a0, -0.5, 0.97, 0, 1, 1, 1); [[0, 0xc22f2f], [1.3, 0xe0a020], [2.6, 0x7aa83a], [3.9, 0xd87a20], [5.2, 0xc22f2f]].forEach((q) => k.dot(q[1], -0.5 + Math.cos(q[0]) * 0.08, 0.99, Math.sin(q[0]) * 0.08, 0.05)); [-0.5, 0.35].forEach((x) => k.cyl(0x2a2420, x, 0.33, 0.72, 0.015, 0.66).cyl(0x2a2420, x, 0.01, 0.72, 0.17, 0.02).cyl(0xb07a48, x, 0.67, 0.72, 0.17, 0.05).solid(x - 0.16, x + 0.16, 0.56, 0.88, 0.75)); }
    { const k = G0(5.5, 0.9, 0); k.box(0xc8b898, 0, 0.007, 0, 3.0, 0.014, 2.8).box(0x5a7a6a, 0, 0.012, 0, 2.7, 0.014, 2.5).box(0xe0d4b8, 0, 0.016, 0, 2.5, 0.014, 2.3); k.box(OAK, 0, 0.74, 0, 1.9, 0.05, 0.96).legs(DARK, 1.8, 0.86, 0.72, 0.07).solid(-0.95, 0.95, -0.48, 0.48, 1.1); k.box(0xf2ead8, 0, 0.768, 0, 0.42, 0.008, 0.98).cyl(0x8fb0a8, 0.1, 0.85, 0, 0.055, 0.16, 0.075); flowers(k, 0.1, 0.9, 0, [0xd8203c, 0xffffff, 0xff9ab4, 0xf4c84a], 16, 1.25);
      [-0.45, 0.5].forEach((x) => [-1, 1].forEach((s) => { const c = s * 0.82; k.box(OAK, x, 0.45, c, 0.44, 0.045, 0.42).box(0xb85a48, x, 0.485, c, 0.4, 0.035, 0.38); [-1, 1].forEach((a) => { [-1, 1].forEach((b) => k.box(DARK, x + a * 0.19, 0.22, c + b * 0.18, 0.04, 0.44, 0.04)); k.box(OAK, x + a * 0.19, 0.7, c + s * 0.2, 0.04, 0.54, 0.035); }); [0.62, 0.77, 0.92].forEach((y) => k.box(OAK, x, y, c + s * 0.2, 0.36, 0.07, 0.022)); k.cyl(0xfdfdfa, x, 0.775, s * 0.3, 0.12, 0.012).solid(x - 0.22, x + 0.22, c - 0.2, c + 0.22, 1); })); }
    { const k = G0(2.55, -1.2, PI / 2); k.box(0x7a5538, 0, 0.45, 0, 1.6, 0.8, 0.4).box(0x8a6242, 0, 0.87, 0, 1.66, 0.04, 0.44).solid(-0.82, 0.82, -0.25, 0.24, 1); [-0.4, 0.4].forEach((x) => k.box(0x8f6848, x, 0.46, 0.205, 0.72, 0.68, 0.015).dot(0xd8b04a, x + (x < 0 ? 0.28 : -0.28), 0.5, 0.225, 0.018)); [-0.5, -0.32].forEach((x) => k.cyl(0xf4ecd8, x, 0.96, 0, 0.05, 0.14, 0.06)); k.cyl(0x5a8a9a, 0.4, 1.0, 0, 0.06, 0.22, 0.05); }
    pot(G0(7.85, 3.35, 0), 0, 0, 1.2); solid(7.6, 8.1, 3.1, 3.6, 0, 1.8);

    // ---------- bedroom
    { const k = G1(-8.2, 0.7, PI / 2); k.box(TIMBER, 0, 0.17, 1.1, 1.96, 0.24, 2.14).box(TIMBER, 0, 0.6, 0.06, 2.0, 1.15, 0.09).box(0x7a5238, 0, 0.62, 0.115, 1.8, 0.85, 0.02).box(0xfdf8ee, 0, 0.4, 1.12, 1.84, 0.24, 2.0).solid(-1.0, 1.0, -0.1, 2.2, 0.75);
      k.at(new T.SphereGeometry(1, 20, 14), 0xfaf4ea, -0.45, 0.58, 0.42, 0.37, 0.09, 0.23).at(new T.SphereGeometry(1, 20, 14), 0xfaf4ea, 0.45, 0.58, 0.42, 0.37, 0.09, 0.23); [-1, 1].forEach((s) => { const x = s * 1.34; k.box(OAK, x, 0.26, 0.24, 0.46, 0.5, 0.4).box(0xb88a5c, x, 0.34, 0.445, 0.4, 0.2, 0.01).cyl(0xe8d8b8, x, 0.6, 0.2, 0.035, 0.2).lamp(new T.CylinderGeometry(0.08, 0.14, 0.18, 18), 0xffe2a8, x, 0.8, 0.2, 1, 1, 1).solid(x - 0.23, x + 0.23, 0, 0.44, 0.9); }); }
    { const hs = new T.Shape(); for (let i = 0; i <= 40; i++) { const p = G.heartAt(i / 40 * 2 * PI); if (i) hs.lineTo(p[0], p[1]); else hs.moveTo(p[0], p[1]); } const f = new T.ExtrudeGeometry(hs, { depth: 1, bevelEnabled: false }), k = G1(-4.6, 1.6, 0); k.at(f, 0xd87a8c, 0, 0.012, 0, 1.0, 1.0, 0.012, -PI / 2, 0, 0).at(f, 0xfbe0e2, 0, 0.018, 0, 0.72, 0.72, 0.012, -PI / 2, 0, 0); }
    { const k = G1(-3.6, ZL + 0.38, 0); k.box(0xf0e4d0, 0, 1.08, 0, 2.4, 2.14, 0.58).solid(-1.2, 1.2, -0.35, 0.32, 2.2); for (let i = 0; i < 4; i++) { k.box(0xfaf2e2, -0.9 + i * 0.6, 1.08, 0.295, 0.56, 2.0, 0.02).box(0xd8b04a, -0.9 + i * 0.6 + (i % 2 ? -0.22 : 0.22), 1.08, 0.315, 0.015, 0.2, 0.015); } }
    { const k = G1(-5.85, 4.95, PI); k.box(WHITE, 0, 0.22, 0, 2.2, 0.44, 0.5).box(0xd89aa4, 0, 0.48, 0, 2.15, 0.1, 0.48).solid(-1.1, 1.1, -0.3, 0.25, 0.6); }
    { const k = G1(-1.72, 2.6, -PI / 2); k.box(0xf0e4d0, 0, 0.74, 0, 1.1, 0.05, 0.44).legs(0xe0d2ba, 1.05, 0.42, 0.72, 0.05).at(new T.CylinderGeometry(0.33, 0.33, 0.02, 30), 0xc8d8de, 0, 1.3, -0.17, 1, 1, 1, PI / 2, 0, 0).solid(-0.55, 0.55, -0.25, 0.25, 1.4); k.cyl(0xe8a0b0, -0.35, 0.81, 0, 0.03, 0.09).cyl(0xa0c0d8, -0.26, 0.8, 0.04, 0.025, 0.07).cyl(0xd8b04a, 0.38, 0.79, 0, 0.05, 0.05); }
    pot(G1(-7.8, 4.85, 0), 0, 0, 0.9); solid(-8.1, -7.5, 4.6, 5.2, UP, UP + 1.8);
    // ---------- bathroom
    { const k = G1(-7.78, -4.7, PI / 2), B = 0xfafcfc; [[0, 0.3, -0.36, 1.8, 0.56, 0.08], [0, 0.3, 0.36, 1.8, 0.56, 0.08], [-0.86, 0.3, 0, 0.08, 0.56, 0.72], [0.86, 0.3, 0, 0.08, 0.56, 0.72], [0, 0.1, 0, 1.8, 0.14, 0.72]].forEach((b) => k.box(B, ...b)); k.box(0xa8dce6, 0, 0.42, 0, 1.64, 0.02, 0.64).cyl(0xc8d0d4, -0.7, 0.7, -0.36, 0.014, 0.22).solid(-0.9, 0.9, -0.4, 0.42, 0.7); }
    { const k = G1(-4.4, -6.48, 0), B = 0xfafcfc; k.box(0x7a5538, 0, 0.42, 0, 1.6, 0.8, 0.52).box(0xeef2f2, 0, 0.85, 0.01, 1.66, 0.05, 0.56).solid(-0.82, 0.82, -0.3, 0.3, 1.2); [-0.4, 0.4].forEach((x) => k.at(SPH, B, x, 0.88, 0.02, 0.22, 0.07, 0.17).at(SPH, 0xc8dade, x, 0.925, 0.02, 0.17, 0.03, 0.12).cyl(0xc8d0d4, x, 0.97, -0.17, 0.012, 0.16)); k.box(0x7a5538, 0, 1.55, -0.225, 1.5, 0.85, 0.03).box(0xc2d6dc, 0, 1.55, -0.205, 1.4, 0.75, 0.01);
      const q = G1(-6.7, -6.4, 0); q.ball(B, 0, 0.3, 0.12, 0.2, 0.18, 0.27).cyl(B, 0, 0.12, 0.08, 0.12, 0.24).box(B, 0, 0.62, -0.17, 0.4, 0.4, 0.17).box(B, 0, 0.45, 0.12, 0.36, 0.03, 0.46).solid(-0.22, 0.22, -0.3, 0.38, 0.9); const m = G1(-4.6, -4.4, 0); m.box(0x9ac0c4, 0, 0.012, 0, 1.3, 0.02, 0.8); const t = G1(-3.2, ZL - 0.1, PI); t.box(0xc8d0d4, 0, 1.2, 0.06, 0.8, 0.02, 0.02).box(0xe8a0a8, -0.15, 0.92, 0.075, 0.4, 0.55, 0.03).box(0x7ab0b8, 0.25, 0.98, 0.075, 0.24, 0.44, 0.03); }
    // ---------- landing
    { const k = G1(-1.08, -1.6, PI / 2); k.box(0x7a5538, 0, 0.75, 0, 0.8, 0.04, 0.26).legs(DARK, 0.8, 0.26, 0.73, 0.04).solid(-0.4, 0.4, -0.2, 0.15, 0.8); k.cyl(0x8fb0a8, 0, 0.86, 0, 0.05, 0.18, 0.06); flowers(k, 0, 0.92, 0, [0xf4c84a, 0xffffff], 11, 1.1); }
    pot(G1(1.95, -6.4, 0), 0, 0, 1.1); solid(1.7, 2.2, -6.7, -6.15, UP, UP + 1.8); G1(DOORX, -0.4, 0).box(0x3f6a62, 0, 0.008, 0, 0.8, 0.014, 6).box(0xd8c8a0, 0, 0.012, 0, 0.66, 0.014, 5.85);
    // ---------- Yoshi's studio: flowers and painting
    { const k = G1(6.75, 1.9, -PI / 2); [[-0.3, 0.12], [0.3, 0.12]].forEach((q) => k.box(OAK, q[0] * 0.8, 0.85, 0.1, 0.035, 1.75, 0.035, -0.12, 0, -Math.sign(q[0]) * 0.08)); k.box(OAK, 0, 0.8, -0.22, 0.035, 1.65, 0.035, 0.22).box(OAK, 0, 0.72, 0.16, 0.8, 0.04, 0.07).solid(-0.4, 0.4, -0.45, 0.25, 1.6); k.box(0xe8dcc6, 0, 1.12, 0.12, 0.78, 0.62, 0.02, -0.12); }
    { const k = G1(5.3, ZR + 0.42, 0); k.box(OAK, 0, 0.8, 0, 2.6, 0.05, 0.62).legs(DARK, 2.5, 0.56, 0.78, 0.06).solid(-1.3, 1.3, -0.35, 0.32, 1.1); [-1.05, -0.6, 0.15, 0.6, 1.05].forEach((x, i) => { k.cyl([0xb8694a, 0x8fb0a8, 0xe8e4da, 0xb8694a, 0x5a7a9a][i], x, 0.91, -0.08, 0.06, 0.17, 0.08); flowers(k, x, 0.96, -0.08, [[0xe8304f, 0xffffff], [0xf4c84a, 0xff9a3c], [0xc88ae0, 0xffffff], [0xff9ab4, 0xe8304f], [0xffffff, 0xf4c84a]][i], 10, 1.15); }); k.box(0xd8b890, -0.2, 0.835, 0.18, 0.4, 0.02, 0.24).box(0xc8ccd0, -0.2, 0.85, 0.18, 0.16, 0.008, 0.03, 0, 0.4); k.box(TIMBER, 0, 1.62, -0.24, 2.4, 0.035, 0.24); for (let i = 0; i < 9; i++) k.cyl([0xb8694a, 0x5a7a9a, 0xe8c84a, 0xd87a8c, 0x6a9a6a][i % 5], -1.05 + i * 0.26, 1.7, -0.24, 0.045, 0.13, 0.055); }
    { const k = G1(7.95, 3.2, -PI / 2); [0, 1, 2].forEach((i) => k.box([0xf0c8a0, 0xa8c8d8, 0xd8a8b8][i], -0.1 + i * 0.12, 0.45 - i * 0.05, 0.05 + i * 0.05, 0.7 - i * 0.1, 0.88 - i * 0.1, 0.025, -0.16)); }
    { const k = G1(5.2, 1.6, 0); k.box(0xe8d4b0, 0, 0.008, 0, 2.6, 0.014, 2.0).box(0xc8785a, 0, 0.012, 0, 2.3, 0.014, 1.7).box(0xf2e4c8, 0, 0.016, 0, 2.0, 0.014, 1.4); }
    // ---------- library
    shelf(G1(4.4, ZR - 0.1, PI), 2.0, 2.25); shelf(G1(6.7, ZR - 0.1, PI), 2.3, 2.25);
    { const k = G1(7.25, -4.2, -PI / 2); sofa(k, 0.8, 0x7a3f34, 0x8f4d40, 1); const q = G1(7.7, -5.2, 0); q.cyl(OAK, 0, 0.52, 0, 0.26, 0.04).cyl(DARK, 0, 0.26, 0, 0.03, 0.5).cyl(DARK, 0, 0.02, 0, 0.18, 0.03).cyl(0xe8d8b8, 0.02, 0.64, 0, 0.03, 0.22).lamp(new T.CylinderGeometry(0.09, 0.16, 0.2, 18), 0xffe2a8, 0.02, 0.84, 0, 1, 1, 1).solid(-0.25, 0.25, -0.25, 0.25, 0.9); }
    { const k = G1(5, -4.4, 0); k.box(0x4a3a5a, 0, 0.008, 0, 3.2, 0.014, 2.2).box(0xc8a868, 0, 0.012, 0, 2.95, 0.014, 1.95).box(0x5a4668, 0, 0.016, 0, 2.7, 0.014, 1.7); const q = G1(3.2, -6.2, 0); q.cyl(DARK, 0, 0.35, 0, 0.04, 0.7).cyl(DARK, 0, 0.02, 0, 0.22, 0.04).ball(0x3a7aa8, 0, 0.98, 0, 0.27).ball(0x6a9a4a, 0.05, 1.02, 0.03, 0.245, 0.24, 0.26).solid(-0.28, 0.28, -0.28, 0.28, 1.2); }

    // ---------- outside: roof
    const zc = (Z0 + Z1) / 2, hd = (Z1 - Z0) / 2, rise = 3.5, W = X1 - X0, prism = (pts, len) => { const s = new T.Shape(); pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]))); return new T.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); };
    wall.at(prism([[hd, H], [0, H + rise], [-hd, H]], W), PLASTER, X0, 0, zc, 1, 1, 1, 0, PI / 2, 0); wall.box(PLASTER, M, H - 0.02, zc, W, 0.08, hd * 2);
    const slab = (x, y, z, w, l, ry, rx) => roof.box(TILE, x, y, z, w, 0.18, l, rx, ry, 0, w / 3.0, l / 3.0), pitch = Math.atan2(rise, hd), hyp = Math.hypot(hd, rise), sl = hyp + 0.8, run = (s, x0, x1, a, b) => { const k = (a + b) / 2 / hyp; slab((x0 + x1) / 2, H + rise - rise * k + 0.13, zc + s * hd * k, x1 - x0, b - a, s > 0 ? 0 : PI, pitch); };
    run(1, X0 - 0.6, X1 + 0.6, 0, hyp); run(-1, X0 - 0.6, X1 + 0.6, 0, sl); run(1, X0 - 0.6, X0, hyp, sl); run(1, WX, X1 + 0.6, hyp, sl); roof.box(0x7e3626, M, H + rise + 0.18, zc, W + 1.25, 0.18, 0.32);
    [-1, 1].forEach((s) => [-1, 1].forEach((e) => { const L = sl, k = L / 2 / hyp; wall.box(WHITE, (s > 0 ? X1 : X0) + s * 0.57, H + rise - rise * k - 0.02, zc + e * hd * k, 0.07, 0.28, L, e * pitch, 0, 0); }));
    [[WX + 0.35, X1 + 0.6, 1], [X0 - 0.6, X1 + 0.6, -1]].forEach((q) => { const k = sl / hyp, y = H + rise - rise * k + 0.02, z = zc + q[2] * hd * k; wall.box(0xe8e4da, (q[0] + q[1]) / 2, y, z + q[2] * 0.04, q[1] - q[0], 0.12, 0.13); }); [X1 + 0.12, WX + 0.35].forEach((x) => wall.box(0xe8e4da, x, 3.1, x > 0 ? Z1 + 0.12 : Z1 + 0.1, 0.09, 5.7, 0.09)); // gutters and downpipes
    // the wing's own gable
    { const wx = (X0 + WX) / 2, ww = WX - X0, wr = 2.4, wp = Math.atan2(wr, ww / 2), wh = Math.hypot(ww / 2, wr), wl = wh + 0.55; wall.at(prism([[ww / 2, H], [0, H + wr], [-ww / 2, H]], WZ + 0.5), PLASTER, wx, 0, -0.5, 1, 1, 1);
      [1, -1].forEach((s) => { const k = wl / 2 / wh; roof.at(BOX, TILE, wx + s * ww / 2 * k, H + wr - wr * k + 0.12, 4.98, wl, 0.18, 2.5, 0, 0, -s * wp, wl / 3, 2.5 / 3); roof.at(BOX, TILE, wx + s * ww / 4, H + wr / 2 + 0.12, 1.9, wh, 0.18, 3.7, 0, 0, -s * wp, wh / 3, 3.7 / 3); wall.box(WHITE, wx + s * ww / 2 * k, H + wr - wr * k - 0.03, WZ + 0.62, wl, 0.26, 0.07, 0, 0, -s * wp); }); roof.box(0x7e3626, wx, H + wr + 0.17, 3.3, 0.3, 0.16, 5.9);
      const hs = new T.Shape(); for (let i = 0; i <= 40; i++) { const p = G.heartAt(i / 40 * 2 * PI); if (i) hs.lineTo(p[0], p[1]); else hs.moveTo(p[0], p[1]); } const g = new T.ExtrudeGeometry(hs, { depth: 1, bevelEnabled: false }); wall.at(g, WHITE, wx, 7.35, WZ - 0.02, 0.5, 0.5, 0.08); inRoom(glow, 4, () => glow.at(g, 0xffd79a, wx, 7.35, WZ, 0.39, 0.39, 0.09)); }
    // chimney up the left wall
    stone.box(STONE, X0 - 0.3, 3.2, 1, 0.66, 6.2, 1.8); stone.box(STONE, X0 - 0.22, 8.2, 1, 0.62, 5.4, 1.1); stone.box(0x9a8a74, X0 - 0.22, 10.95, 1, 0.82, 0.18, 1.3); [-0.27, 0.27].forEach((z) => wall.at(new T.CylinderGeometry(0.12, 0.15, 0.45, 12), 0xb0603f, X0 - 0.22, 11.25, 1 + z, 1, 1, 1)); solid(X0 - 0.65, X0, 0.08, 1.92, -0.5, 9);

    // windows from outside: frame, bars, sill, lintel, shutters, flowers
    const spot = (w, a, out) => { const q = wallAt[w]; return q[0] === 'x' ? [a, q[1] + q[2] * out] : [q[1] + q[2] * out, a]; }, turn = { front: 0, bay: 0, back: PI, right: PI / 2, left: -PI / 2 };
    WIN.forEach((q) => { const ry = turn[q[0]], ca = Math.cos(ry), sa = Math.sin(ry), c = spot(q[0], q[1], 0), w = q[2], h = q[3], y = q[4], B = (parts, hex, a, b, d, bw, bh, bd) => parts.box(hex, c[0] + a * ca + d * sa, y + b, c[1] - a * sa + d * ca, bw, bh, bd, 0, ry, 0), up = y > 3.4, room = roomOf(c[0] - sa, up ? 5 : 2, c[1] - ca);
      inRoom(glass, room, () => glass.at(PANE, 0xffffff, c[0] - 0.08 * sa, y, c[1] - 0.08 * ca, w, h, 1, 0, ry, 0)); [-1, 1].forEach((s) => { B(wall, WHITE, s * w / 2, 0, -0.06, 0.09, h + 0.09, 0.2); B(wall, WHITE, 0, s * h / 2, -0.06, w + 0.09, 0.09, 0.2); });
      const n = Math.max(2, Math.round(w / 0.75)); for (let i = 1; i < n; i++) B(wall, WHITE, -w / 2 + i * w / n, 0, -0.08, 0.045, h, 0.05); B(wall, WHITE, 0, h * 0.14, -0.08, w, 0.04, 0.05); B(stone, STONE, 0, -h / 2 - 0.09, 0.05, w + 0.3, 0.09, 0.22); B(stone, STONE, 0, h / 2 + 0.13, 0.02, w + 0.34, 0.17, 0.09);
      if (q[5]) [-1, 1].forEach((s) => { const a = s * (w / 2 + 0.32); B(wall, SHUT, a, 0, 0.04, 0.46, h + 0.06, 0.05); [-1, 1].forEach((e) => { B(wall, 0x4a7a70, a + e * 0.2, 0, 0.07, 0.06, h + 0.06, 0.03); B(wall, 0x4a7a70, a, e * h / 2, 0.07, 0.46, 0.07, 0.03); }); for (let k = -5; k <= 5; k++) B(wall, 0x35584f, a, k * h / 12, 0.07, 0.34, 0.035, 0.02); });
      if (q[6]) { B(wood, 0x8a5a3a, 0, -h / 2 - 0.27, 0.24, w + 0.1, 0.24, 0.28); for (let k = 0; k < Math.round(w * 9); k++) { const a = (r() - 0.5) * w, d = 0.16 + r() * 0.18, e = r() * 0.16, px = c[0] + a * ca + d * sa, pz = c[1] - a * sa + d * ca; wall.at(DOT, [0xe23a56, 0xf7a1b4, 0xffffff, 0xf4c84a][k % 4], px, y - h / 2 - 0.05 + e, pz, 0.06, 0.05, 0.06); wall.at(DOT, k % 2 ? 0x4a7a36 : 0x5f9444, px + 0.04 * ca, y - h / 2 - 0.14 + e * 0.6, pz - 0.04 * sa, 0.08, 0.05, 0.08); } } });

    // porch with the balcony on top of it
    { const p = PORCH, w = p.x1 - p.x0, xm = (p.x0 + p.x1) / 2, zm = (Z1 + p.z) / 2, d = p.z - Z1; wood.box(0xa07850, xm, p.y - 0.05, zm, w, 0.1, d); stone.box(STONE, xm, 0.18, zm, w - 0.1, 0.34, d - 0.1); [[0.35, 0.28], [0.7, 0.14]].forEach((s) => stone.box(STONE, DOORX, s[1] / 2, p.z + s[0] - 0.17, 2.2, s[1], 0.36));
      [p.x0 + 0.15, -1.45, 1.25, p.x1 - 0.15].forEach((x) => { wall.box(WHITE, x, 1.93, p.z - 0.14, 0.18, 3.0, 0.18); wall.box(WHITE, x, 0.6, p.z - 0.14, 0.28, 0.34, 0.28); wall.box(WHITE, x, 3.24, p.z - 0.14, 0.28, 0.12, 0.28); solid(x - 0.12, x + 0.12, p.z - 0.26, p.z - 0.02, -0.5, 3); });
      wall.box(WHITE, xm, 3.36, zm, w + 0.1, 0.2, d + 0.1); wood.box(0xa07850, xm, BALC - 0.03, zm, w, 0.06, d);
      const rail = (x0, z0, x1, z1, y) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.round(L / 0.14); for (let i = 0; i <= n; i++) wall.box(WHITE, x0 + (x1 - x0) * i / n, y + 0.47, z0 + (z1 - z0) * i / n, i % 8 && i < n ? 0.035 : 0.09, 0.9, i % 8 && i < n ? 0.035 : 0.09); wood.box(0x8a5a3a, (x0 + x1) / 2, y + 0.95, (z0 + z1) / 2, 0.1, 0.06, L + 0.1, 0, a, 0); solid(Math.min(x0, x1) - 0.05, Math.max(x0, x1) + 0.05, Math.min(z0, z1) - 0.05, Math.max(z0, z1) + 0.05, y - 0.5, y + 1); };
      rail(p.x0 + 0.06, Z1, p.x0 + 0.06, p.z - 0.06, BALC); rail(p.x1 - 0.06, Z1, p.x1 - 0.06, p.z - 0.06, BALC); rail(p.x0 + 0.06, p.z - 0.06, p.x1 - 0.06, p.z - 0.06, BALC); rail(1.25, p.z - 0.14, p.x1 - 0.15, p.z - 0.14, p.y); rail(p.x0 + 0.15, p.z - 0.14, -1.45, p.z - 0.14, p.y); rail(p.x1 - 0.1, Z1, p.x1 - 0.1, p.z - 0.1, p.y);
      for (let i = 0; i <= 26; i++) { const u = i / 26; inRoom(glow, 2, () => glow.at(DOT, 0xffe2a8, p.x0 + 0.1 + (w - 0.2) * u, 3.18 - 0.17 * Math.abs(Math.sin(u * PI * 3)), p.z + 0.03, 0.035, 0.045, 0.035)); }
      wood.box(0x8a5a3a, 2.2, p.y + 0.44, Z1 + 0.42, 1.7, 0.05, 0.46); for (let i = 0; i < 3; i++) wood.box(0x8a5a3a, 2.2, p.y + 0.62 + i * 0.14, Z1 + 0.17 - i * 0.02, 1.7, 0.09, 0.03); [-0.75, 0.75].forEach((x) => wood.box(0x6b4630, 2.2 + x, p.y + 0.22, Z1 + 0.42, 0.06, 0.44, 0.42)); solid(1.35, 3.05, Z1, Z1 + 0.66, 0, 1.3); // the bench
      [-0.95, 0.75].forEach((x) => { wall.box(0x24262a, x, 2.3, Z1 + 0.08, 0.08, 0.05, 0.14); wall.box(0x24262a, x, 2.42, Z1 + 0.15, 0.16, 0.03, 0.16); inRoom(glow, 2, () => glow.box(0xffe2a8, x, 2.27, Z1 + 0.15, 0.1, 0.24, 0.1)); });
      const bp = kit(-2.5, Z1 + 0.6, 0, BALC); for (let i = 0; i < 2; i++) { const x = i ? 5.0 : 0; wall.at(new T.CylinderGeometry(0.2, 0.15, 0.34, 16), 0xb8694a, -2.5 + x, BALC + 0.17, Z1 + 0.5, 1, 1, 1); for (let k = 0; k < 18; k++) wall.at(DOT, [0x4a7a36, 0x5f9444, 0xe23a56, 0xffffff][k % 4], -2.5 + x + Math.cos(k * 2.4) * 0.17, BALC + 0.4 + (k % 5) * 0.05, Z1 + 0.5 + Math.sin(k * 2.4) * 0.17, 0.08, 0.06, 0.08); solid(-2.7 + x, -2.3 + x, Z1 + 0.3, Z1 + 0.7, BALC - 0.4, BALC + 1); } }
    // the terrace behind the house: step
    stone.box(STONE, DOORX, 0.15, Z0 - 0.4, 2.0, 0.3, 0.6);

    // ---------- the three outside doors, each on its own hinge
    const doors = [], doorMat = mats.indoor(), paneMat = mats.glass;
    DOORS.forEach((q, i) => { const w = wallAt[q[0]], y0 = q[3] + 0.1, out = w[2], glassy = i > 0, hex = glassy ? WHITE : 0x9c2b2b, leaf = new P(), pane = new P(), hinge = new T.Group(), hgt = q[4] - y0; hinge.position.set(DOORX + 0.54, y0, w[1] - out * 0.1);
      const st = (x, y, a, b) => leaf.box(hex, x, y, 0, a, b, 0.06); st(-0.54, 0.4, 1.06, 0.8); st(-0.54, hgt - 0.12, 1.06, 0.2); [-1.0, -0.08].forEach((x) => st(x, hgt / 2, 0.15, hgt - 0.04)); if (!glassy) { st(-0.54, 0.95, 1.06, 0.5); [-0.78, -0.3].forEach((x) => [-1, 1].forEach((f) => leaf.box(0x842222, x, 0.62, f * 0.035, 0.34, 0.85, 0.02))); } leaf.box(hex, -0.54, 1.52, 0, 0.8, 0.045, 0.045); leaf.box(hex, -0.54, 1.45, 0, 0.045, 1.4, 0.045);
      [-1, 1].forEach((f) => leaf.at(SPH, 0xd8b04a, -0.98, 1.0, f * 0.07, 0.035, 0.035, 0.035)); if (!glassy) { for (let k = 0; k < 22; k++) { const a = k / 22 * 6.283; leaf.at(DOT, k % 5 === 0 ? 0xd8203c : k % 2 ? 0x3f7a36 : 0x5a9448, -0.54 + Math.cos(a) * 0.2, 1.52 + Math.sin(a) * 0.2, 0.07, 0.065, 0.065, 0.045); } }
      const rm = i === 2 ? 6 : 2; inRoom(pane, rm, () => pane.at(PANE, 0xffffff, -0.54, glassy ? 1.4 : 1.6, 0, 0.8, glassy ? 1.4 : 0.9, 1)); const lm = leaf.mesh(doorMat), pm = pane.mesh(paneMat, false); hinge.add(lm, pm); hinge.userData = { door: true, x: DOORX, z: w[1], y: y0, dir: out, a: 0 }; doors.push(hinge);
      [-1, 1].forEach((s) => wall.box(WHITE, DOORX + s * 0.62, y0 + hgt / 2, w[1] - out * 0.06, 0.1, hgt + 0.06, 0.3)); wall.box(WHITE, DOORX, q[4] + 0.05, w[1] - out * 0.06, 1.34, 0.1, 0.3); });

    // ---------- textures laid by position, so boards and stones are the same size everywhere
    const lay = (parts, k, swap) => { for (let i = 0; i < parts.p.length / 3; i++) { const nx = Math.abs(parts.n[i * 3]), ny = Math.abs(parts.n[i * 3 + 1]), nz = Math.abs(parts.n[i * 3 + 2]), x = parts.p[i * 3], y = parts.p[i * 3 + 1], z = parts.p[i * 3 + 2]; let u = nx > ny && nx > nz ? z : x, v = ny > nx && ny > nz ? z : y; if (swap && ny > nx && ny > nz) { const t = u; u = v; v = t; } parts.u[i * 2] = u * k; parts.u[i * 2 + 1] = v * k; } return parts; };
    const std = (o) => G.sunShadow(new T.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.92 }, o))), pt = plankTex(r);
    const out = { wall: lay(wall, 0.5).mesh(std({ map: plasterTex(r) })), stone: lay(stone, 0.5).mesh(std({ map: stoneTex(r) })), wood: lay(wood, 0.55, false).mesh(std({ map: pt, roughness: 0.75 })), roof: roof.mesh(std({ map: mats.tiles })),
      inn: inn.mesh(mats.indoor()), plank: lay(plank, 0.5, true).mesh(indoorMat(pt, { roughness: 0.5 })), tile: lay(tile, 0.8).mesh(indoorMat(tileTex(r), { roughness: 0.35 })), glow: glow.mesh(glowMat(), false), glass: glass.mesh(paneMat, false) };
    [out.wall, out.stone, out.roof].forEach((m) => m.layers.enable(2)); out.glass.renderOrder = 3; out.plank.castShadow = out.tile.castShadow = false;
    return { out: [out.wall, out.stone, out.wood, out.roof, out.glass], inside: [out.inn, out.plank, out.tile, out.glow], glow: out.glow, doors, glass: out.glass };
  }

  const Home = G.Home = {
    FL, UP, C1, C2, ROOMS, SOLID, ST, PORCH, BALC, DOORX, U, roomOf, build, indoorMat, glassMat, canvasTex, toHouse: { value: new T.Matrix4() },
    LAPTOP: [-5.2, FL + 0.925, -6.294], EASEL: [6.63, UP + 1.12, 1.9], CHIMNEY: [X0 - 0.22, 11.6, 1], BOUNDS: [X0, X1, Z0, WZ],
    // is this point indoors?
    within(l) { return l.y > -0.5 && l.y < C2 + 0.2 && l.x > X0 + 0.1 && l.x < X1 - 0.1 && l.z > Z0 + 0.1 && (l.z < Z1 - 0.08 || (l.x < WX - 0.1 && l.z < WZ - 0.1)); },
    // height of the floor for someone whose feet are at l.y; null in the garden
    floor(l) {
      const up = l.y > UP - 0.56, door = Math.abs(l.x - DOORX) < 0.6;
      if (this.within(l) || (door && l.z > Z0 - 0.02 && l.z < Z1 + 0.02)) { if (l.x > ST.x0 && l.x < ST.x1 && l.z > ST.z0 && l.z < ST.z1) return FL + (UP - FL) * clamp((ST.z1 - l.z) / (ST.z1 - ST.z0), 0, 1); return up ? UP : FL; }
      const p = PORCH; if (l.x > p.x0 && l.x < p.x1 && l.z > Z1 - 0.1 && l.z < p.z) return up ? BALC : p.y;
      if (Math.abs(l.x - DOORX) < 1.1) { if (l.z >= p.z && l.z < p.z + 0.36) return 0.28; if (l.z >= p.z && l.z < p.z + 0.71) return 0.18; if (l.z <= Z0 && l.z > Z0 - 0.7) return 0.3; }
      return null;
    },
    push(l, r) {
      for (let n = 0; n < 2; n++) for (let i = 0; i < SOLID.length; i++) { const b = SOLID[i]; if (l.y > b[5] - 0.05 || l.y + 1.6 < b[4]) continue; const cx = clamp(l.x, b[0], b[1]), cz = clamp(l.z, b[2], b[3]), dx = l.x - cx, dz = l.z - cz, d = Math.hypot(dx, dz); if (d >= r) continue;
        if (d > 1e-5) { l.x = cx + dx / d * r; l.z = cz + dz / d * r; } else { const e = [l.x - b[0], b[1] - l.x, l.z - b[2], b[3] - l.z], k = e.indexOf(Math.min(...e)); if (k === 0) l.x = b[0] - r; else if (k === 1) l.x = b[1] + r; else if (k === 2) l.z = b[2] - r; else l.z = b[3] + r; } }
    },
    // is this point inside the building, walls, roof and balcony included? (for the camera)
    blocks(l) { const y = l.y, z = l.z, x = l.x; if (x < X0 - 0.7 || x > X1 + 0.6) return false; if (x > PORCH.x0 && x < PORCH.x1 && z > Z1 && z < PORCH.z + 0.2 && y > 3.1 && y < 3.7) return true;
      return z > Z0 - 0.3 && (z < Z1 + 0.3 || (x < WX + 0.3 && z < WZ + 0.3)) && (y < H || y < H + 3.8 - Math.abs(z + 1.5) * 0.64 || (x < WX && y < H + 2.7 - Math.abs(x + 5.85) * 0.9)); }
  };
})();
