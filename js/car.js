// The grey 1998 Renault Laguna in front of the devhouse, and driving it: getting in
// and out on foot, the engine, gearbox and tyres, the cameras, lights, sound and dashboard. Nothing in the game can damage it.
// js/walk.js hands over to G.Car at the top of its update, camera and press while someone is in the car.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, PI = Math.PI;
  const { WHEELS, WR, SEAT, HUB, TILT } = G.Laguna, BASE = 2.67, EYE = [0.36, 1.17, -0.2];
  const canvasTex = (w, h, paint) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };

  // ---------- state
  const GR = [3.36, 1.86, 1.32, 1.03, 0.82], FINAL = 3.87, MASS = 1300, GRAV = 9.81, TOP = 6100; // a 1.8 litre 16-valve, 120 hp
  const torque = (n) => (n < 900 ? 90 + n * 0.03 : n < 3750 ? 117 + (n - 900) * 0.0168 : n < 5750 ? 165 - (n - 3750) * 0.0095 : 146 - (n - 5750) * 0.12);
  let g = null, api = null, world = null, house = null, M = null, spot = null, box = null, lane = null, decks = null, beam = null, halos = null;
  let mode = '', t = 0, near = false, first = false, doorA = 0, doorTo = 0, path = null, lights = 0, horn = 0, told = false;
  const pos = new V3(), vel = new V3(); let yaw = 0, rate = 0, steer = 0, turn = 0, gear = 1, rpm = 0, shift = 0, slip = 0, along = 0, across = 0, pitch = 0, roll = 0, slope = 0, vy = 0, air = false, bPitch = 0, bRoll = 0, hub = 0, braking = false, gas = 0, hand = false, thump = 0, stuck = 0, dust = 0, puffT = 0, seenYaw = 0, seenPitch = 0, idleT = 0, lookY = 0, lookP = 0, camD = 6, camS = 0;
  const _a = new V3(), _b = new V3(), _c = new V3(), _l = new V3(), _u = new V3(), _q = new T.Quaternion(), _m = new T.Matrix4();
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (dt, k) => 1 - Math.exp(-k * dt);
  // from the car's own coordinates (x to the left, z ahead) to the world, on the level
  const at = (x, z, out) => out.set(pos.x + Math.cos(yaw) * x + Math.sin(yaw) * z, pos.y, pos.z - Math.sin(yaw) * x + Math.cos(yaw) * z);

  // ---------- the ground a wheel meets
  // The highways are drawn as a deck above the land (World._roads). Their surface, with a slope down to the land at the sides
  function deckMap() {
    decks = new Map(); const CT = G.CITIES, AP = G.AIRPORTS, blocked = (p) => CT.some((c) => Math.abs(p.x - c.x) < c.r + 300 && Math.abs(p.z - c.z) < c.r + 300 && G.cityDn(c, p.x, p.z) < 1.03) || AP.some((a) => Math.abs(p.x - a.x) < 820 && Math.abs(p.z - a.z) < 2000);
    (world.roadPaths || []).forEach((P) => { let was = null; P.forEach((p) => { const q = blocked(p) ? null : { x: p.x, z: p.z, y: Math.max(p.y, G.SEA + 5) + (Math.abs(p.y) < 0.02 ? 0.45 : 1.6) };
      if (q && was) { const s = [was, q]; for (let i = Math.floor((Math.min(was.x, q.x) - 20) / 200); i <= Math.floor((Math.max(was.x, q.x) + 20) / 200); i++) for (let j = Math.floor((Math.min(was.z, q.z) - 20) / 200); j <= Math.floor((Math.max(was.z, q.z) + 20) / 200); j++) { const k = i + ',' + j; if (!decks.has(k)) decks.set(k, []); decks.get(k).push(s); } } was = q; }); });
  }
  let onDeck = 0; // how far the last point asked about was up on a highway: 1 on the road, 0 off it
  // y: how high the one asking stands; a deck well above that is a bridge to pass under
  function ground(x, z, y0) {
    const top = (y0 === undefined ? 1e9 : y0) + 0.9;
    const h = world.groundHeight(x, z) + (world.kerbAt(x, z) || 0.07); onDeck = 0; if (!decks) deckMap();
    const L = decks.get(Math.floor(x / 200) + ',' + Math.floor(z / 200)); let y = h;
    if (L) for (let i = 0; i < L.length; i++) { const a = L[i][0], b = L[i][1], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), u = ((x - a.x) * dx + (z - a.z) * dz) / l, w = Math.abs((x - a.x) * dz - (z - a.z) * dx) / l, k = clamp(1 - Math.max(w - 13, -u, u - l, 0) / 6, 0, 1); if (k <= 0) continue; const r = h + (a.y + (b.y - a.y) * clamp(u / l, 0, 1) - h) * k; if (r > top) continue; if (r > y || !onDeck) { y = Math.max(y, r); onDeck = Math.max(onDeck, k); } }
    return y;
  }
  function floor(x, z, y) { if (house) { _l.set(x, house.y0, z); house.local(_l, _l); if (_l.x * _l.x + _l.z * _l.z < 2500) { const f = house.floor(_l); if (f > 0) return house.y0 + f; } } return ground(x, z, y === undefined ? pos.y : y); }
  const onLane = (x, z) => { if (lane) for (let i = 1; i < lane.length; i++) { const a = lane[i - 1], b = lane[i], dx = b.x - a.x, dz = b.z - a.z, k = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - a.x - dx * k, z - a.z - dz * k) < 2.8) return true; } return false; };
  // grip, drag of the surface, and what flies up behind the wheels
  function surface(x, z) { ground(x, z, pos.y); if (onDeck > 0.9) return 0; const s = world.surfaceAt(x, z); return s === 'water' ? (onDeck > 0 ? 0 : 3) : s === 'paved' ? 0 : onLane(x, z) ? 1 : 2; }
  const GRIP = [0.95, 0.72, 0.55, 0.3];

  // a gravel lane from the garden gate to the airport road
  function makeLane(gate, dir) {
    const pts = [[gate.x - dir.x * 1.5, gate.z - dir.z * 1.5], [gate.x + dir.x * 5, gate.z + dir.z * 5], [Math.min(-54, gate.x + dir.x * 14), gate.z + dir.z * 6 - 4], [-53, gate.z - 28], [-53, 1290], [-53, 1200]].map((p) => new V3(p[0], 0, p[1]));
    lane = new T.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(70); const p = [], u = [], ix = []; let run = 0;
    lane.forEach((q, i) => { const a = lane[Math.max(0, i - 1)], b = lane[Math.min(lane.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = (b.z - a.z) / l, nz = -(b.x - a.x) / l; if (i) run += Math.hypot(q.x - lane[i - 1].x, q.z - lane[i - 1].z);
      [-1, 1].forEach((s) => { const x = q.x + nx * 2.3 * s, z = q.z + nz * 2.3 * s; p.push(x, world.groundHeight(x, z) + 0.06, z); u.push(s < 0 ? 0 : 1, run / 4.6); }); if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); geo.setIndex(ix); geo.computeVertexNormals();
    const r = G.rng(77), tex = canvasTex(256, 256, (c) => { c.fillStyle = '#a08f72'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 6000; i++) { const v = 105 + r() * 90; c.fillStyle = `rgb(${v | 0},${v * 0.9 | 0},${v * 0.73 | 0})`; c.fillRect(r() * 256, r() * 256, 2, 2); } c.fillStyle = 'rgba(70,84,40,0.55)'; for (let i = 0; i < 900; i++) c.fillRect(128 + (r() + r() - 1) * 34, r() * 256, 2, 4); [70, 186].forEach((x) => { const e = c.createLinearGradient(x - 22, 0, x + 22, 0); e.addColorStop(0, 'rgba(70,58,42,0)'); e.addColorStop(0.5, 'rgba(70,58,42,0.45)'); e.addColorStop(1, 'rgba(70,58,42,0)'); c.fillStyle = e; c.fillRect(x - 22, 0, 44, 256); }); });
    tex.wrapT = T.RepeatWrapping; const m = new T.Mesh(geo, G.sunShadow(new T.MeshStandardMaterial({ map: tex, roughness: 1, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))); m.receiveShadow = true; world.scene.add(m);
  }

  // ---------- the light of the headlamps: a patch laid over the ground ahead, and halos on the lamps
  const BX = 11, BZ = 18;
  function makeLights() {
    const p = new Float32Array(BX * BZ * 3), c = new Float32Array(BX * BZ * 3), ix = []; for (let j = 0; j < BZ - 1; j++) for (let i = 0; i < BX - 1; i++) { const a = j * BX + i; ix.push(a, a + 1, a + BX, a + 1, a + BX + 1, a + BX); }
    for (let j = 0; j < BZ; j++) for (let i = 0; i < BX; i++) { const u = i / (BX - 1) * 2 - 1, v = j / (BZ - 1), lob = Math.exp(-Math.pow((Math.abs(u) - 0.24) / 0.3, 2)) * (1 - u * u), e = lob * G.smoothstep(0, 0.12, v) * Math.pow(1 - v, 1.7), k = (j * BX + i) * 3; c[k] = e; c[k + 1] = e * 0.9; c[k + 2] = e * 0.7; }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(p, 3)); geo.setAttribute('color', new T.BufferAttribute(c, 3)); geo.setIndex(ix);
    beam = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); beam.frustumCulled = false; beam.visible = false; world.scene.add(beam);
    const tex = canvasTex(64, 64, (x) => { const q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.15, 'rgba(255,255,255,0.5)'); q.addColorStop(0.5, 'rgba(255,255,255,0.1)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); });
    halos = [[0.52, 0.652, 2.13, 1], [-0.52, 0.652, 2.13, 1], [0.6, 0.76, -2.2, -1], [-0.6, 0.76, -2.2, -1]].map((q) => { const s = new T.Sprite(new T.SpriteMaterial({ map: tex, color: q[3] > 0 ? 0xfff0cc : 0xff1a0c, blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); s.position.set(q[0], q[1], q[2]); s.userData.d = q[3]; s.userData.p = s.position.clone(); s.visible = false; M.body.add(s); return s; });
  }
  function lamps(dt, cam) {
    const night = G.WX.u.value[G.WX.S0].y, driving = mode === 'drive', on = lights === 1 || (lights === 0 && driving && night > 0.25), k = on ? 0.25 + 0.75 * night : 0;
    M.front.material.emissiveIntensity = on ? 2.5 : 0; M.rear.material.emissiveIntensity = (on ? 0.5 : 0) + (driving && braking ? 2.2 : 0);
    M.car.updateMatrixWorld(true); const c = cam && _a.copy(cam).applyMatrix4(_mi.copy(M.car.matrixWorld).invert());
    halos.forEach((s) => { const f = s.userData.d > 0, e = f ? (on ? 0.35 + 0.65 * night : 0) : (on ? 0.25 : 0) + (driving && braking ? 0.6 : 0), a = c ? clamp((c.z * s.userData.d - 2.2) / Math.max(4, Math.abs(c.x) * 1.2), 0, 1) : 0; s.visible = e * a > 0.02 && !(first && driving); s.material.opacity = e * a; s.scale.setScalar(f ? 1.15 : 0.7); if (c && s.visible) s.position.copy(c).sub(s.userData.p).normalize().multiplyScalar(f ? 0.95 : 0.6).add(s.userData.p); }); // held toward the eye, so that the bodywork does not cut through the glow
    beam.visible = on && night > 0.02; if (!beam.visible) return;
    beam.material.color.setScalar(0.55 * night); const P = beam.geometry.attributes.position; beam.position.set(pos.x, pos.y, pos.z); // sinks into nothing in daylight
    for (let j = 0; j < BZ; j++) { const d = 2.4 + Math.pow(j / (BZ - 1), 1.7) * 80, w = 1.3 + d * 0.3; for (let i = 0; i < BX; i++) { at((i / (BX - 1) * 2 - 1) * w, d, _b); P.setXYZ(j * BX + i, _b.x - pos.x, floor(_b.x, _b.z, pos.y + Math.max(0, slope) * d + 1) + 0.05 - pos.y, _b.z - pos.z); } } P.needsUpdate = true;
  }
  const _mi = new T.Matrix4();

  // ---------- sound: four cylinders, induction noise, tyres on the road, a squeal, a two-tone horn
  let snd = null;
  function sound(dt, on) {
    const A = G.audio, c = A.ctx; if (!c) return; if (!snd) { if (!on) return;
      const out = c.createGain(), lp = c.createBiquadFilter(); out.gain.value = 0; lp.type = 'lowpass'; lp.connect(out); out.connect(A.master); const osc = (type, v) => { const o = c.createOscillator(), q = c.createGain(); o.type = type; q.gain.value = v; o.connect(q); q.connect(lp); o.start(); return o; };
      const noise = (buf, type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = buf; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; s.connect(b); b.connect(v); v.connect(A.master); s.start(); return { b, v }; };
      const hv = c.createGain(); hv.gain.value = 0; hv.connect(A.master); [415, 523].forEach((f) => { const o = c.createOscillator(), b = c.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; b.type = 'bandpass'; b.frequency.value = 1100; b.Q.value = 0.8; o.connect(b); b.connect(hv); o.start(); });
      snd = { out, lp, o: [osc('sawtooth', 0.5), osc('square', 0.22), osc('triangle', 0.6)], road: noise(A.brown, 'lowpass', 300, 0.6), sq: noise(A.white, 'bandpass', 1250, 7), ind: noise(A.white, 'bandpass', 500, 1.2), hv }; }
    const now = c.currentTime, set = (p, v, k) => p.setTargetAtTime(v, now, k || 0.05), f = rpm / 60 * 2, v = Math.hypot(vel.x, vel.z), q = first ? 0.7 : 1;
    set(snd.o[0].frequency, f); set(snd.o[1].frequency, f * 0.5); set(snd.o[2].frequency, f * 0.502); set(snd.lp.frequency, (first ? 260 : 420) + rpm * (0.12 + 0.28 * Math.abs(gas))); set(snd.out.gain, on ? (0.05 + 0.05 * Math.abs(gas) + 0.05 * rpm / TOP) * q : 0, on ? 0.05 : 0.12);
    set(snd.ind.b.frequency, 300 + rpm * 0.2); set(snd.ind.v.gain, on ? 0.012 * Math.abs(gas) * rpm / TOP * 2 : 0); set(snd.road.b.frequency, 160 + v * 16); set(snd.road.v.gain, on && !air ? clamp(v / 45, 0, 1) * 0.3 * q : 0); set(snd.sq.v.gain, on && !air && surfNow === 0 ? clamp((slip - 0.12) * 0.5, 0, 0.16) : 0, 0.04); set(snd.hv.gain, horn > 0 ? 0.11 : 0, 0.01);
  }

  // ---------- driving
  let surfNow = 0, sat = 0;
  function wheelsY() { return [WHEELS[0], WHEELS[1], WHEELS[2], WHEELS[3]].map((w) => { at(w[0], w[1], _b); return floor(_b.x, _b.z, pos.y + slope * w[1] + 0.2); }); }
  // walls, aircraft, the house, its plants and hedge push the car out and take the speed that ran into them
  function bump() {
    let bx = 0, bz = 0, bd = 0, arm = 0;
    for (let n = -1; n <= 1; n++) {
      const off = n * 1.38, R = 0.87; at(0, off, _a); const x0 = _a.x, z0 = _a.z; _a.y = pos.y;
      world.forNear(x0, z0, 2, (b) => { if (!b.alive || (b.shield && b.name === G.DEVHOUSE.name) || pos.y > b.h - 0.4) return; const cx = clamp(_a.x, b.x - b.hw, b.x + b.hw), cz = clamp(_a.z, b.z - b.hd, b.z + b.hd), dx = _a.x - cx, dz = _a.z - cz, d = Math.hypot(dx, dz); if (d >= R) return;
        if (d > 1e-5) { _a.x = cx + dx / d * R; _a.z = cz + dz / d * R; } else { const ex = b.hw - Math.abs(_a.x - b.x), ez = b.hd - Math.abs(_a.z - b.z); if (ex < ez) _a.x = b.x + Math.sign(_a.x - b.x || 1) * (b.hw + R); else _a.z = b.z + Math.sign(_a.z - b.z || 1) * (b.hd + R); } });
      const plane = (e) => { if (e.out || Math.abs(_a.x - e.x) > 60 || Math.abs(_a.z - e.z) > 60 || Math.abs(pos.y - e.y) > 4) return; const s = e.spec, r = clamp(s.span * 0.045, 0.75, 2.8) + R, fx = -Math.sin(e.yaw), fz = -Math.cos(e.yaw), k = clamp((_a.x - e.x) * fx + (_a.z - e.z) * fz, -s.length * 0.42, s.length * 0.44), px = e.x + fx * k, pz = e.z + fz * k, d = Math.hypot(_a.x - px, _a.z - pz); if (d < r && d > 1e-4) { _a.x = px + (_a.x - px) / d * r; _a.z = pz + (_a.z - pz) / d * r; } };
      (world.parked || []).forEach(plane); G.Walk.left.forEach(plane);
      if (house && Math.hypot(x0 - G.DEVHOUSE.x, z0 - G.DEVHOUSE.z) < G.DEVHOUSE.R + 15) { _l.set(_a.x, house.y0 + 0.2, _a.z); house.local(_l, _l); house.push(_l, R); _l.applyMatrix4(house.root.matrixWorld); _a.x = _l.x; _a.z = _l.z; }
      const dx = _a.x - x0, dz = _a.z - z0, d = Math.hypot(dx, dz); if (d > bd) { bd = d; bx = dx; bz = dz; arm = off; }
    }
    if (bd < 1e-4) return; pos.x += bx; pos.z += bz; const nx = bx / bd, nz = bz / bd, vn = vel.x * nx + vel.z * nz; if (vn >= 0) return;
    const hit = -vn; vel.x -= nx * vn * 1.18; vel.z -= nz * vn * 1.18; vel.x *= 0.96; vel.z *= 0.96; rate += clamp(arm * (Math.sin(yaw) * nz - Math.cos(yaw) * nx) * -hit * 0.12, -1.6, 1.6);
    if (hit > 1.5 && thump <= 0) { thump = 0.3; const A = G.audio, k = clamp(hit / 14, 0.1, 1); if (A.ctx) { A._burst(A.ctx.currentTime, 0.25, 260, 1.1 * k); A._burst(A.ctx.currentTime, 0.18, 2400, 0.5 * k, A.white, 2); } G.fx.shake = Math.max(G.fx.shake, k * 0.6); bPitch += k * 0.05; }
  }
  function step(h, want, side, park) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw); let vf = vel.x * fx + vel.z * fz, vl = vel.x * fz - vel.z * fx; // vl: sliding to the left
    const wet = clamp((g.weather.view.rain || 0) / 60, 0, 1), mu = GRIP[surfNow] * (1 - 0.28 * wet), v = Math.abs(vf);
    // the wheel turns less the faster it goes, just past what the tyres can hold
    const most = Math.min(0.6, Math.atan(BASE * mu * GRAV * 1.12 / Math.max(vf * vf, 1))), to = side * Math.max(most, 0.02); steer += clamp(to - steer, -h * (side ? 1.5 : 2.6), h * (side ? 1.5 : 2.6));
    let a = 0; braking = false;
    if (!air) {
      if (want && Math.abs(vf) > 0.6 && Math.sign(want) !== Math.sign(vf)) { braking = true; gas = 0; a -= Math.sign(vf) * mu * GRAV * 0.92 * Math.abs(want); }
      else { gas = want; if (gear > 0 && want < 0) gear = -1; else if (gear < 0 && want > 0) gear = 1;
        const ratio = (gear < 0 ? 3.4 : GR[gear - 1]) * FINAL, n = v / WR * ratio * 9.549, slipN = Math.max(n, gas ? 1300 + 1500 * Math.abs(gas) * clamp(1 - v / 6, 0, 1) : 850); rpm += (Math.min(slipN, TOP + 150) - rpm) * ease(h, 14);
        if (shift > 0) shift -= h; else if (gear > 0) { if (rpm > (Math.abs(gas) > 0.7 ? 5700 : 3300) && gear < 5 && n > 2500) { gear++; shift = 0.22; } else if (gear > 1 && n < (Math.abs(gas) > 0.7 ? 2900 : 1500)) { gear--; shift = 0.12; } }
        if (gas && n < TOP && shift <= 0) a += Math.sign(gas) * Math.min(torque(rpm) * Math.abs(gas) * ratio * 0.88 / WR / MASS, mu * GRAV * 0.6); else if (!gas && v > 0.3) a -= Math.sign(vf) * (0.35 + 0.012 * v); }
      if (braking) { rpm += (Math.max(850, v / WR * (gear < 0 ? 3.4 : GR[gear - 1]) * FINAL * 9.549) - rpm) * ease(h, 8); if (gear > 1 && v < 4) gear = 1; }
      if (park) a -= Math.sign(vf) * mu * GRAV * 0.5;
      a -= Math.sign(vf) * (0.12 + (surfNow === 2 ? 0.55 + v * 0.055 : surfNow === 1 ? 0.25 : surfNow === 3 ? 6 : 0)) + 0.384 / MASS * vf * v * 1.0;
      const vf0 = vf; vf += a * h; if ((braking || park || !want) && Math.sign(vf) !== Math.sign(vf0) && Math.abs(vf0) < 1) vf = 0; // stops, and does not roll back
      if (want || Math.abs(vf) > 0.4) vf -= GRAV * slope * h * (onDeck > 0.9 ? 0.35 : 0.98); // some mountain highways are steeper than any real car could climb: it is let up them
      let rt = vf * Math.tan(steer) / BASE; const cap = mu * GRAV * 1.04 / Math.max(v, 1); rt = park && v > 4 ? clamp(rt * 2.1, -1.9, 1.9) : clamp(rt, -cap, cap); rate += (rt - rate) * ease(h, park ? 5 : 11);
      const grip = (park && v > 3 ? 0.38 : 1) * mu * GRAV * h, was = vl; vl -= clamp(vl, -grip, grip); across = v * rate; slip = Math.max(Math.abs(was) / 9, park && v > 3 ? 0.5 : 0, Math.abs(across) > mu * GRAV * 0.97 ? 0.3 : 0, braking && Math.abs(want) > 0.9 && v > 7 ? 0.26 : 0);
    } else { slip = 0; rpm += ((gas ? 5200 : 900) - rpm) * ease(h, 3); gas = want; }
    along = a; vel.x = fx * vf + fz * vl; vel.z = fz * vf - fx * vl; yaw += rate * h; hub += vf * h / WR;
    const x0 = pos.x, z0 = pos.z, y0 = floor(x0, z0); pos.x += vel.x * h; pos.z += vel.z * h; if (!air) pos.y += clamp(slope * vf * h, -1, 1); const y1 = floor(pos.x, pos.z), d = Math.hypot(pos.x - x0, pos.z - z0);
    if (surface(pos.x, pos.z) === 3 || (y1 - pos.y > 0.9 && y1 - y0 > 0.35 + d * 1.1)) { pos.x = x0; pos.z = z0; vel.multiplyScalar(-0.25); rate = 0; if (stuck <= 0) { stuck = 2.5; api.msg(world.surfaceAt(x0 + fx * 3, z0 + fz * 3) === 'water' ? 'The car will not go into the water' : 'Too steep for the car', 'bad'); } }
    bump();
  }
  // height, slope and lean on the ground, or a fall if it drops away
  function settle(dt) {
    const y = wheelsY(), mid = (y[0] + y[1] + y[2] + y[3]) / 4, up = (y[0] + y[1] - y[2] - y[3]) / 2 / BASE, tilt = (y[0] + y[2] - y[1] - y[3]) / 2 / 1.51, vf = vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw);
    if (!air && pos.y - mid > 0.4) { air = true; vy = clamp(slope * vf, -8, 8); }
    if (air) { vy -= GRAV * dt; pos.y += vy * dt; if (pos.y <= mid) { pos.y = mid; air = false; if (vy < -2.5) { const k = clamp(-vy / 10, 0.15, 1), A = G.audio; if (A.ctx) A._burst(A.ctx.currentTime, 0.3, 220, k); G.fx.shake = Math.max(G.fx.shake, k * 0.5); bPitch += 0.04 * k; } vy = 0; } }
    else { pos.y += (mid - pos.y) * ease(dt, 16); slope += (up - slope) * ease(dt, 14); }
    if (!air) { pitch += (-Math.atan(up) - pitch) * ease(dt, 12); roll += (Math.atan(tilt) - roll) * ease(dt, 12); }
    bPitch += (clamp(-along * 0.0055, -0.035, 0.05) - bPitch) * ease(dt, 7); bRoll += (clamp(across * 0.0075, -0.07, 0.07) - bRoll) * ease(dt, 7);
  }

  // ---------- putting the picture together
  function drawDriver(dt) {
    const p = M.man, seated = sat > 0.98, held = clamp(-turn, -1.1, 1.1); // the hands go so far round with the wheel, then let it slide
    M.grips.forEach((e) => {
      const s = e.s, q = e.q; q.visible = seated; p.bones[s > 0 ? 'handL' : 'handR'].children.forEach((m) => { m.visible = !seated; }); if (!seated) { p.hand(s, null); p.foot(s, null); return; }
      const a = held + (s > 0 ? 0.25 : PI - 0.25), c = Math.cos(a), n = Math.sin(a); q.position.set(c * 0.185, n * 0.185, 0); q.quaternion.setFromRotationMatrix(_m.makeBasis(_a.set(-s * c, -s * n, 0), _b.set(-s * n, s * c, 0), _c.set(0, 0, -1)));
      _b.copy(e.wrist).applyQuaternion(q.quaternion).add(q.position).applyAxisAngle(_u.set(1, 0, 0), TILT); p.hand(s, _b.set(_b.x + HUB[0] - SEAT[0], _b.y + HUB[1] - SEAT[1], _b.z + HUB[2] - SEAT[2]));
      p.foot(s, _b.set(s > 0 ? 0.13 : braking ? 0.0 : -0.1, 0.46, 0.6 + (s < 0 ? 0.05 * Math.abs(gas) : 0)));
    });
    p.update(dt || 0.001, { act: sat > 0.02 ? 'drive' : null, snap: seated, look: mode === 'drive' ? [clamp(steer * 0.9, -0.6, 0.6), -0.05] : [0, -0.25] });
  }
  function draw(dt) {
    const c = M.car; c.position.copy(pos); c.rotation.set(pitch, yaw, roll); M.body.rotation.set(bPitch, 0, bRoll); M.body.position.y = 0;
    turn += (steer * 9 - turn) * ease(dt || 1, 20); M.sw.rotation.z = -turn; M.wheels.forEach((w) => { w.pivot.rotation.y = w.front ? steer : 0; w.hub.rotation.x = hub % (2 * PI); });
    doorA += (doorTo - doorA) * ease(dt || 1, 5.5); if (doorTo === 0 && doorA > 0 && doorA < 0.04) { doorA = 0; if (dt) G.audio.clunk(); } M.door.rotation.y = -doorA * 1.12;
    const kmh = Math.hypot(vel.x, vel.z) * 3.6, dial = (n, v, m) => { n.rotation.z = (225 - 270 * clamp(v / m, 0, 1)) * PI / 180; }; dial(M.nV, kmh, 220); dial(M.nR, mode === 'drive' ? rpm / 1000 : 0, 7);
    M.man.head.visible = !(first && mode === 'drive'); M.glass.opacity = first && mode === 'drive' ? 0.03 : 0.4; if (M.man.root.visible) drawDriver(dt);
  }
  // smoke from sliding tyres, dust off the grass and gravel
  function dirt(dt) {
    const v = Math.hypot(vel.x, vel.z); if (air || (dust -= dt) > 0) return; const f = G.fx.smoke;
    if (surfNow === 0 && slip > 0.28 && v > 4) { dust = 0.035; [2, 3].forEach((i) => { at(WHEELS[i][0], WHEELS[i][1], _b); f.spawn(_b.x, _b.y + 0.15, _b.z, vel.x * 0.15, 0.6, vel.z * 0.15, 1.1, 0.5, 2.6, 0.85, 0.85, 0.87, 0.28, 1, 0); }); }
    else if (surfNow > 0 && v > 6 && !(g.weather.view.rain > 5)) { dust = clamp(0.9 / v, 0.04, 0.12); at(Math.random() < 0.5 ? 0.75 : -0.75, -1.4, _b); f.spawn(_b.x, _b.y + 0.15, _b.z, vel.x * 0.12, 0.8, vel.z * 0.12, 1.6, 0.6, 3.6, 0.62, 0.54, 0.4, clamp(v / 90, 0.06, 0.26), 0.8, 0); }
  }
  function solidBox(on) { // what bombs and aircraft run into
    if (box) { box.alive = false; world.grid.forEach((a) => { const i = a.indexOf(box); if (i >= 0) a.splice(i, 1); }); box = null; }
    if (on) { const s = Math.abs(Math.sin(yaw)), c = Math.abs(Math.cos(yaw)); box = world.addShielded({ x: pos.x, z: pos.z, hw: 2.2 * s + 0.85 * c, hd: 2.2 * c + 0.85 * s, h: pos.y + 1.45, name: G.DEVHOUSE.name, car: true }); }
  }
  function rest() { vel.set(0, 0, 0); rate = 0; steer = 0; along = across = slip = gas = 0; braking = false; air = false; vy = 0; gear = 1; rpm = 0; horn = 0; }

  // ---------- on foot beside it
  const local = (p) => { const dx = p.x - pos.x, dz = p.z - pos.z; return [dx * Math.cos(yaw) - dz * Math.sin(yaw), dx * Math.sin(yaw) + dz * Math.cos(yaw)]; };
  const gap = (p) => { const l = local(p); return Math.hypot(Math.max(0, Math.abs(l[0]) - 0.88), Math.max(0, Math.abs(l[1]) - 2.25)); };
  const DOOR = [1.5, -0.35];
  function getIn() {
    const w = G.Walk.pos, l = local(w), R = 1.35, P = [[l[0], l[1]]]; near = false; // round the back or the front, whichever is shorter, to the driver's door
    if (l[0] < 0.88) { const e = l[1] > 0.6 ? 2.75 : -2.75; if (Math.abs(l[1]) < 2.4) P.push([Math.min(l[0], -R), e]); P.push([R, e]); }
    P.push(DOOR); path = P; mode = 'walk'; t = 0; rest(); solidBox(false);
  }
  function getOut() { if (Math.hypot(vel.x, vel.z) > 1.2) { api.msg('Stop the car first', 'bad'); return; } rest(); mode = 'out'; t = 0; doorTo = 1; G.audio.clunk(); }
  function leaveSeat() {
    M.man.root.visible = false; mode = ''; let sd = 1; const clear = (s) => { at(s * DOOR[0], DOOR[1], _b); _b.y = pos.y + 1; const h = world.collide(_b, 0.35); if ((h && h !== box) || surface(_b.x, _b.z) === 3) return false; const y = floor(_b.x, _b.z); return Math.abs(y - pos.y) < 1; }; if (!clear(1) && clear(-1)) sd = -1;
    at(sd * DOOR[0], DOOR[1], _b); G.Walk.place(_b.x, _b.z, yaw + sd * PI / 2, true, 0); doorTo = 0; solidBox(true); g.camYaw = yaw + PI; g.camPitch = -0.12;
  }

  const C = G.Car = {
    get on() { return mode !== ''; }, get driving() { return mode === 'drive'; }, get fp() { return mode === 'drive' && first; }, get near() { return near; }, pos, ground, get yaw() { return yaw; }, get speed() { return Math.hypot(vel.x, vel.z); }, get gear() { return gear; }, get slip() { return slip; }, get model() { return M; },
    // called by the house once it stands. at: x, z and turn in the house's coordinates
    home(h, at_, env) {
      house = h; world = h.world; M = G.Laguna.build(env); world.scene.add(M.car); _a.set(at_[0], 0, at_[1]).applyMatrix4(h.root.matrixWorld); spot = { x: _a.x, z: _a.z, yaw: G.DEVHOUSE.ry + at_[2] };
      const dir = new V3(Math.sin(G.DEVHOUSE.ry), 0, Math.cos(G.DEVHOUSE.ry)); makeLane(h.gate || h.root.position.clone().addScaledVector(dir, 26), dir); makeLights(); C.reset();
    },
    // back in its place in front of the house
    reset() { if (!M) return; mode = ''; near = false; rest(); pos.set(spot.x, floor(spot.x, spot.z, 1e9), spot.z); yaw = spot.yaw; pitch = roll = bPitch = bRoll = slope = 0; doorTo = doorA = 0; lights = 0; first = false; M.man.root.visible = false; beam.visible = false; solidBox(true); draw(0); halos.forEach((s) => { s.visible = false; }); M.front.material.emissiveIntensity = M.rear.material.emissiveIntensity = 0; sound(0, false); },
    init(game, a) { g = game; api = a; },
    cull(cam, lod) { if (!M) return; const lim = 900 * clamp(lod, 0.5, 4); M.car.visible = mode !== '' || pos.distanceToSquared(cam) < lim * lim; },
    // keep someone of radius r on foot out of the bodywork
    push(p, r, y) { if (!M || mode || Math.abs(y - pos.y) > 1.3) return; const l = local(p), cx = clamp(l[0], -0.88, 0.88), cz = clamp(l[1], -2.25, 2.25); let dx = l[0] - cx, dz = l[1] - cz, d = Math.hypot(dx, dz); if (d >= r) return; if (d < 1e-5) { l[0] = Math.sign(l[0] || 1) * (0.88 + r); } else { l[0] = cx + dx / d * r; l[1] = cz + dz / d * r; } at(l[0], l[1], _c); p.x = _c.x; p.z = _c.z; },
    silence() { sound(0, false); },
    // stand the car somewhere else, facing `y`
    put(x, z, y) { yaw = y; pos.set(x, floor(x, z, 1e9), z); rest(); slope = 0; if (!mode) solidBox(true); },
    press(code) {
      if (!mode) { if ((code === 'KeyE' || code === 'Enter') && near) { getIn(); return true; } return false; }
      if (mode === 'drive') {
        if (code === 'KeyE' || code === 'Enter') getOut(); else if (code === 'KeyV') { first = !first; lookY = lookP = 0; } else if (code === 'KeyF') horn = 0.5;
        else if (code === 'KeyL') { const lit = lights === 1 || (lights === 0 && G.WX.u.value[G.WX.S0].y > 0.25); lights = lit ? -1 : 1; api.msg('Headlights ' + (lit ? 'off' : 'on')); } else if (code === 'Home') { lookY = lookP = 0; idleT = 9; }
      }
      return true;
    },
    // once a frame. true: someone is in the car, so there is nobody on foot to move
    update(dt, k, J) {
      if (!M) return false; thump -= dt; stuck -= dt;
      if (!mode) { near = !G.Walk.inside && Math.abs(G.Walk.pos.y - pos.y) < 1.5 && gap(G.Walk.pos) < 1.5; draw(dt); lamps(dt, g.camera && g.camera.position); sound(dt, false); return false; }
      t += dt; let on = false;
      if (mode === 'walk') { // to the door, open it, sit down, pull it shut
        const w = G.Walk.pos, l = local(w), q = path[1] || path[0], dx = q[0] - l[0], dz = q[1] - l[1], d = Math.hypot(dx, dz), v = Math.min(d / Math.max(dt, 1e-3), 3.2); if (path.length === 2 && d < 1.6) doorTo = 1;
        if (d < 0.05 || t > 6) { path.shift(); if (path.length < 2) { mode = 'in'; t = 0; doorTo = 1; } } else { at(l[0] + dx / d * v * dt, l[1] + dz / d * v * dt, _b); G.Walk.place(_b.x, _b.z, yaw + Math.atan2(dx, dz), true, v, dt); }
      } else if (mode === 'in') {
        const s = G.smoothstep(0.35, 1.25, t); if (t < 0.35) { at(DOOR[0], DOOR[1], _b); G.Walk.place(_b.x, _b.z, yaw + PI / 2 * G.smoothstep(0, 0.35, t), true, 0, dt); } else { G.Walk.place(pos.x, pos.z, yaw, false, 0, dt); M.man.root.visible = true; sit(s); }
        if (t > 1.25) doorTo = 0; if (t > 1.8) { mode = 'drive'; rpm = 1500; gear = 1; idleT = 9; lookY = lookP = 0; if (G.audio.ctx) { const A = G.audio, n = A.ctx.currentTime; for (let i = 0; i < 5; i++) A._burst(n + i * 0.075, 0.07, 700, 0.12); } if (!told) { told = true; api.msg('W A S D to drive, Space handbrake, V to look from inside, L lights, F horn, E to get out'); } else api.msg('Renault Laguna, 1998'); }
      } else if (mode === 'out') {
        sit(1 - G.smoothstep(0.35, 1.2, t)); if (t > 1.25) { leaveSeat(); draw(dt); lamps(dt, g.camera && g.camera.position); sound(dt, false); return false; }
      } else {
        on = true; const side = clamp((k.KeyA || k.ArrowLeft ? 1 : 0) - (k.KeyD || k.ArrowRight ? 1 : 0) - J.roll, -1, 1), want = clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + J.thr - J.pitch, -1, 1); hand = !!(k.Space || J.held.Space || J.held.KeyB); horn = k.KeyF || J.held.KeyF ? 0.12 : horn - dt;
        surfNow = surface(pos.x, pos.z); const n = Math.max(1, Math.ceil(dt * 90)); for (let i = 0; i < n; i++) step(dt / n, Math.abs(want) < 0.06 ? 0 : want, side, hand); if (hand) braking = braking || C.speed > 0.5; settle(dt); dirt(dt); G.Walk.place(pos.x, pos.z, yaw, false, 0, dt);
      }
      if (mode !== 'drive') { surfNow = 0; settle(dt); } G.Walk.pos.y = mode === 'walk' ? G.Walk.pos.y : pos.y; draw(dt); lamps(dt, g.camera && g.camera.position); sound(dt, on); return true;
    },
    // behind the car, swinging round after it; or from the driver's seat
    camera(cam, dt) {
      if (!mode) return false; const J = G.pad, moved = Math.abs(wrap(g.camYaw - seenYaw)) + Math.abs(g.camPitch - seenPitch); let dy = wrap(g.camYaw - seenYaw), dp = g.camPitch - seenPitch; if (seenYaw === 1e9) dy = dp = 0; const pad = Math.abs(J.lookX) + Math.abs(J.lookY) > 0.05; dy -= J.lookX * 2.4 * dt; dp -= J.lookY * 1.6 * dt;
      if (mode === 'drive' && first) {
        lookY = clamp(lookY + dy, -2.5, 2.5); lookP = clamp(lookP + dp, -0.9, 0.7); M.car.updateMatrixWorld(true); cam.position.set(...EYE).applyMatrix4(M.body.matrixWorld); _q.setFromRotationMatrix(M.body.matrixWorld); cam.up.set(0, 1, 0).applyQuaternion(_q); const a = lookY + steer * 0.25;
        _c.set(Math.sin(a) * Math.cos(lookP - 0.05), Math.sin(lookP - 0.05), Math.cos(a) * Math.cos(lookP - 0.05)).applyQuaternion(_q); cam.near = 0.05; cam.fov = clamp(68 * Math.sqrt(g.zoom), 30, 85); cam.lookAt(_a.copy(cam.position).add(_c)); g.camYaw = yaw + PI; g.camPitch = 0; camS = 0;
      } else {
        idleT = moved > 1e-4 || pad ? 0 : idleT + dt; g.camYaw += -J.lookX * 2.4 * dt; g.camPitch = clamp(g.camPitch - J.lookY * 1.6 * dt, -1.3, 0.5);
        const v = C.speed, back = vel.x * Math.sin(yaw) + vel.z * Math.cos(yaw) < -1.5; if (mode === 'drive' && idleT > 1.2 && v > 1) { const k = ease(dt, clamp(v / 4, 0.6, 3)); g.camYaw += wrap(yaw + (back ? 0 : PI) - g.camYaw) * k; g.camPitch += (-0.17 - g.camPitch) * k * 0.6; }
        const p = g.camPitch, a = g.camYaw, D = clamp((mode === 'drive' ? 5.6 + v * 0.035 : 5) * g.zoom, 3, 22); _c.set(-Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)); cam.up.set(0, 1, 0); _a.set(pos.x, pos.y + 1.25, pos.z); let d = D;
        for (let s = 2.4; s <= D; s += 0.4) { _b.copy(_a).addScaledVector(_c, -s); const h = world.collide(_b, 0.3); let hit = h && !h.shield; if (!hit && house && Math.hypot(_b.x - G.DEVHOUSE.x, _b.z - G.DEVHOUSE.z) < 22) hit = house.blocks(house.local(_b, _l)); if (hit) { d = Math.max(2.2, s - 0.5); break; } }
        camD = d < camD ? d : camD + (d - camD) * ease(dt, 4); cam.position.copy(_a).addScaledVector(_c, -camD); const gh = floor(cam.position.x, cam.position.z, pos.y + Math.max(0, -slope) * camD + 1) + 0.35; if (cam.position.y < gh) cam.position.y = gh; cam.near = 0.15; cam.fov = 60 + clamp(v - 15, 0, 40) * 0.25; cam.lookAt(_a);
      }
      seenYaw = g.camYaw; seenPitch = g.camPitch; return true;
    },
    // the highways, for the small map; X, Z turn metres into pixels, q pixels to a metre, M metres to the edge
    map(x, X, Z, q, M) {
      if (!decks) deckMap(); x.strokeStyle = '#6d747b'; x.lineWidth = Math.max(2, 26 * q); x.beginPath(); const c = G.Walk.pos;
      for (let i = Math.floor((c.x - M) / 200); i <= Math.floor((c.x + M) / 200); i++) for (let j = Math.floor((c.z - M) / 200); j <= Math.floor((c.z + M) / 200); j++) (decks.get(i + ',' + j) || []).forEach((e) => { x.moveTo(X(e[0].x), Z(e[0].z)); x.lineTo(X(e[1].x), Z(e[1].z)); });
      if (lane) { x.stroke(); x.strokeStyle = '#a08f72'; x.lineWidth = Math.max(1.5, 5 * q); x.beginPath(); lane.forEach((p, i) => (i ? x.lineTo(X(p.x), Z(p.z)) : x.moveTo(X(p.x), Z(p.z)))); } x.stroke();
    },
    // speed, gear and revs; and on foot, what E would do
    hud(x) {
      if (!mode) { if (near) G.Walk.prompt(x, 'E', 'Drive the Renault Laguna'); return near; }
      if (mode !== 'drive') return true; const X = g.W - 128, Y = g.H - 112, kmh = Math.round(C.speed * 3.6); x.save();
      if (!first) { x.fillStyle = 'rgba(10,14,18,0.6)'; x.beginPath(); x.arc(X, Y, 92, 0, 6.283); x.fill(); x.lineWidth = 7; x.strokeStyle = 'rgba(232,237,242,0.18)'; x.beginPath(); x.arc(X, Y, 80, 2.356, 7.069); x.stroke(); x.strokeStyle = rpm > 5700 ? '#ff5a3c' : '#e8edf2'; x.beginPath(); x.arc(X, Y, 80, 2.356, 2.356 + 4.713 * clamp(rpm / 7000, 0.01, 1)); x.stroke();
        x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 46px "Segoe UI", system-ui, sans-serif'; x.fillText(kmh, X, Y - 8); x.font = '600 15px "Segoe UI", system-ui, sans-serif'; x.fillStyle = '#b9c3cc'; x.fillText('km/h', X, Y + 24); x.fillStyle = hand ? '#ff5a3c' : '#ffffff'; x.font = '700 20px "Segoe UI", system-ui, sans-serif'; x.fillText(hand ? 'P' : gear < 0 ? 'R' : kmh < 1 && !gas ? 'N' : gear, X, Y + 58); }
      x.restore(); if (kmh < 1 && !gas) G.Walk.prompt(x, 'E', 'Get out of the car'); return true;
    }
  };
  // k: 0 standing by the open door with the back to the seat .. 1 in it, legs swung in
  function sit(k) { sat = k; const m = M.man.root, e = 1 - G.smoothstep(0.1, 0.85, k); m.position.set(SEAT[0] + e * (DOOR[0] - SEAT[0]), SEAT[1] * (1 - e), SEAT[2] + e * (DOOR[1] - SEAT[2])); m.rotation.y = PI / 2 * (1 - G.smoothstep(0.4, 1, k)); }
})();
