// On foot: getting out of the aircraft, walking about the map, going into the devhouse, and taking any aircraft parked at an airfield.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, PI = Math.PI;
  const R = 0.28, EYE = 1.64, JOG = 4.2, RUN = 10.5, STEP = 0.55; // metres, metres per second
  const GREEN = '#6dff8f';

  // ---------- the aircraft parked at each airport, on a flight line beside the take-off end of the runway
  const LINE = [['f16', 'f22', 'su27', 'rafale', 'a10', 'sr71', 'b2', 'beluga'], ['j20', 'su57', 'f35', 'sr71', 'b2'], ['f35', 'typhoon', 'mig29', 'su57', 'f16', 'b1'], ['typhoon', 'f35', 'a10', 'f22', 'b52'], ['f16', 'f22', 'rafale', 'sr71', 'an225'], ['mig29', 'su27', 'rafale', 'j20', 'tu160'], ['f16', 'j20', 'su57', 'typhoon', 'beluga']];
  G.flightLine = function (i) {
    let z = 1690; const out = (LINE[i] || LINE[0]).map((id) => { const s = G.aircraftById(id), w = s.span + 9; z -= w; return { id, x: 230, z: z + w / 2 }; });
    out.z0 = z - 4; return out;
  };
  // One baked copy of each type is shared by every place it stands, so a row of aircraft costs little memory and few draw calls.
  const baked = {};
  function bake(id, livery) {
    const k = id + '|' + (id === 'a320' ? livery : 0); if (baked[k]) return baked[k];
    const m = G.buildAircraft(G.aircraftById(id), { livery, noCockpit: true }), ud = m.userData, parts = []; m.position.set(0, 0, 0); m.quaternion.identity(); (ud.flames || []).forEach((f) => { f.visible = false; });
    G.flattenModel(m, []); m.updateMatrixWorld(true);
    const walk = (o) => { if (!o.visible) return; if (o.isMesh || o.isPoints || o.isLine) parts.push(o); o.children.forEach(walk); }; walk(m);
    return (baked[k] = parts);
  }
  G.parkAircraft = function (world, id, x, y, z, yaw, livery, carrier) {
    const spec = G.aircraftById(id), g = new T.Group();
    bake(id, livery).forEach((o) => {
      let c; if (o.isInstancedMesh) { c = new T.InstancedMesh(o.geometry, o.material, o.count); c.instanceMatrix = o.instanceMatrix; c.instanceColor = o.instanceColor; } else c = new o.constructor(o.geometry, o.material);
      c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.layers.mask = o.layers.mask; c.renderOrder = o.renderOrder; c.matrixAutoUpdate = false; c.matrix.copy(o.matrixWorld); g.add(c);
    });
    g.position.set(x, y + spec.gearH, z); g.rotation.y = yaw; world.scene.add(g);
    const e = { spec, model: g, x, z, y, yaw, livery, carrier: !!carrier, out: false }; (world.parked || (world.parked = [])).push(e); return e;
  };
  G.cullParked = function (world, cam, lod) {
    const L = world.parked; if (!L) return;
    for (let i = 0; i < L.length; i++) { const e = L[i], dx = cam.x - e.x, dy = cam.y - e.y, dz = cam.z - e.z, lim = Math.max(e.spec.span, 14) * 420 * lod; e.model.visible = !e.out && dx * dx + dy * dy + dz * dz < lim * lim; }
  };

  // ---------- the pilot: flight suit, harness, boots and sunglasses, with joints at hips, knees, shoulders and elbows; faces +z
  function pilot() {
    const P = G.Parts, SPH = new T.SphereGeometry(1, 14, 10), SUIT = 0x59633f, DARK = 0x3c432c, SKIN = 0xd9a47c, BOOT = 0x1f1a17, HAIR = 0x241812, mat = G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
    const root = new T.Group(), joint = (par, x, y, z, fill) => { const j = new T.Group(), p = new P(); j.position.set(x, y, z); fill(p); j.add(p.mesh(mat)); par.add(j); return j; };
    const body = joint(root, 0, 0.93, 0, (m) => {
      m.at(new T.LatheGeometry([[0, -0.1], [0.15, -0.09], [0.165, 0.02], [0.15, 0.14], [0.175, 0.34], [0.19, 0.46], [0.15, 0.54], [0.07, 0.59], [0, 0.6]].map((p) => new T.Vector2(p[0], p[1])), 20), SUIT, 0, 0, 0, 1, 1, 0.66);
      m.at(new T.CylinderGeometry(0.163, 0.166, 0.05, 20), DARK, 0, 0.06, 0, 1, 1, 0.68); m.box(0xb8a878, 0, 0.06, 0.115, 0.05, 0.04, 0.015);
      [-1, 1].forEach((s) => { m.box(DARK, s * 0.09, 0.32, 0.108, 0.035, 0.36, 0.02, -0.06, 0, 0); m.box(DARK, s * 0.09, 0.32, -0.112, 0.035, 0.36, 0.02, 0.06, 0, 0); m.box(0x49522f, s * 0.085, 0.36, 0.125, 0.085, 0.1, 0.02); });
      m.box(0xd8b04a, -0.085, 0.43, 0.13, 0.06, 0.02, 0.012); m.box(0xc22f3f, 0.085, 0.45, 0.128, 0.05, 0.035, 0.012);
      m.limb(SKIN, [0, 0.56, 0], [0, 0.68, 0], 0.054, 0.05); m.at(SPH, SKIN, 0, 0.76, 0, 0.088, 0.118, 0.1); m.at(SPH, SKIN, 0, 0.75, 0.1, 0.014, 0.02, 0.018); [-1, 1].forEach((s) => m.at(SPH, SKIN, s * 0.088, 0.76, 0, 0.014, 0.028, 0.018));
      m.at(SPH, HAIR, 0, 0.805, -0.018, 0.098, 0.095, 0.105); m.at(SPH, HAIR, 0, 0.86, 0.035, 0.075, 0.035, 0.06);
      [-1, 1].forEach((s) => { m.at(SPH, 0x101214, s * 0.036, 0.775, 0.086, 0.032, 0.024, 0.014); m.box(0x9a8a50, s * 0.078, 0.782, 0.04, 0.006, 0.006, 0.1); }); m.box(0x9a8a50, 0, 0.785, 0.099, 0.03, 0.006, 0.006); m.box(0x8a4a40, 0, 0.715, 0.092, 0.04, 0.007, 0.01);
    });
    const arm = (s) => { const up = joint(body, s * 0.2, 0.47, 0, (m) => { m.limb(SUIT, [0, 0, 0], [s * 0.03, -0.28, 0], 0.063, 0.05); m.box(0x2f5a8a, s * 0.057, -0.09, 0, 0.012, 0.07, 0.07); }); const lo = joint(up, s * 0.03, -0.28, 0, (m) => { m.limb(SUIT, [0, 0, 0], [0, -0.22, 0], 0.05, 0.038); m.at(SPH, SKIN, 0, -0.29, 0, 0.034, 0.06, 0.042); }); return [up, lo]; };
    const leg = (s) => { const up = joint(root, s * 0.095, 0.9, 0, (m) => { m.limb(SUIT, [0, 0, 0], [0, -0.42, 0], 0.09, 0.066); m.box(0x49522f, s * 0.07, -0.24, 0.01, 0.03, 0.14, 0.1); }); const lo = joint(up, 0, -0.42, 0, (m) => { m.limb(SUIT, [0, 0, 0], [0, -0.26, 0], 0.066, 0.056); m.limb(BOOT, [0, -0.27, 0], [0, -0.4, 0], 0.062, 0.058); m.at(SPH, BOOT, 0, -0.43, 0.05, 0.054, 0.05, 0.135); }); return [up, lo]; };
    const A = [arm(-1), arm(1)], L = [leg(-1), leg(1)];
    return { root, pose(ph, k, air) { // ph: where in the stride, k: 0 standing .. 1 running
      const w = Math.min(1, k * 2.2), s = Math.sin(ph), sw = (0.42 + 0.45 * k) * w;
      [s, -s].forEach((q, i) => { L[i][0].rotation.x = air ? (i ? -0.7 : 0.2) : -q * sw; L[i][1].rotation.x = air ? 0.8 : Math.max(0, (i ? -1 : 1) * Math.cos(ph)) * -0 + Math.max(0, Math.cos(ph + (i ? PI : 0))) * (0.5 + 1.0 * k) * w + 0.04; A[i][0].rotation.x = q * sw * 0.9; A[i][0].rotation.z = (i ? 1 : -1) * (0.06 + (air ? 0.5 : 0)); A[i][1].rotation.x = -(0.12 + 1.1 * k * w); });
      body.rotation.x = 0.16 * k * w; root.children[0].position.y = 0.93 + Math.abs(Math.cos(ph)) * 0.035 * w;
    } };
  }

  // ---------- state
  let g, api, man = null, house, first = false, vy = 0, ground = true, stride = 0, speed = 0, face = 0, near = null, inside = false, wasIn = false, greeted = false, stepT = 0, left = [], camD = 4;
  const pos = new V3(), _a = new V3(), _b = new V3(), _l = new V3(), _c = new V3(), _e = new T.Euler(0, 0, 0, 'YXZ');
  const yawOf = (q) => _e.setFromQuaternion(q, 'YXZ').y;
  const fuse = (s) => clamp(s.span * 0.045, 0.75, 2.8);
  // how far a point is from the body of a standing aircraft; leaves the nearest point of its centre line in _b
  function toBody(p, x, z, yaw, s) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), t = clamp((p.x - x) * fx + (p.z - z) * fz, -s.length * 0.42, s.length * 0.44); _b.set(x + fx * t, 0, z + fz * t); return Math.hypot(p.x - _b.x, p.z - _b.z);
  }
  const each = (fn) => { (g.world.parked || []).forEach((e) => { if (!e.out) fn(e); }); left.forEach(fn); };

  function floorAt(x, z, y) {
    if (house) { _l.set(x, y, z); house.local(_l, _l); if (_l.x * _l.x + _l.z * _l.z < 900) return house.y0 + house.floor(_l); }
    return g.world.groundHeight(x, z) + (g.world.kerbAt(x, z) || 0.07);
  }
  // try to stand at x, z; walls, aircraft and buildings push back, water and cliffs do not let through
  function move(x, z) {
    const w = g.world; _a.set(x, pos.y, z);
    for (let n = 0; n < 2; n++) w.forNear(_a.x, _a.z, 2, (b) => {
      if (!b.alive || (b.shield && b.name === G.DEVHOUSE.name) || pos.y > b.h - 0.3) return; const dx = _a.x - b.x, dz = _a.z - b.z, ex = b.hw + R - Math.abs(dx), ez = b.hd + R - Math.abs(dz); if (ex <= 0 || ez <= 0) return;
      if (ex < ez) _a.x = b.x + (dx < 0 ? -1 : 1) * (b.hw + R); else _a.z = b.z + (dz < 0 ? -1 : 1) * (b.hd + R);
    });
    each((e) => { if (Math.abs(_a.x - e.x) > 60 || Math.abs(_a.z - e.z) > 60 || Math.abs(pos.y - e.y) > 4) return; const r = fuse(e.spec) + R, d = toBody(_a, e.x, e.z, e.yaw, e.spec); if (d < r && d > 1e-4) { _a.x = _b.x + (_a.x - _b.x) / d * r; _a.z = _b.z + (_a.z - _b.z) / d * r; } });
    if (house && Math.hypot(_a.x - G.DEVHOUSE.x, _a.z - G.DEVHOUSE.z) < 45) { const y = _a.y; house.local(_a, _l); house.push(_l, R); _a.copy(_l).applyMatrix4(house.root.matrixWorld); _a.y = y; }
    const f = floorAt(_a.x, _a.z, pos.y);
    if (f - pos.y > STEP || (ground && pos.y - f > 2.5) || w.surfaceAt(_a.x, _a.z) === 'water') return false;
    pos.x = _a.x; pos.z = _a.z; return true;
  }

  const W = G.Walk = {
    pos,
    init(game, a) { g = game; api = a; house = g.world.devhouse; man = pilot(); man.root.visible = false; g.scene.add(man.root); },
    // forget everyone and everything left standing about: a new flight begins, or it is back to the hangar
    reset() { if (!man) return; man.root.visible = false; left.forEach((e) => { if (e.model !== g.model) g.scene.remove(e.model); }); left = []; (g.world.parked || []).forEach((e) => { e.out = false; }); near = null; inside = false; },
    get left() { return left; }, get near() { return near; }, get inside() { return inside; }, get first() { return first; },
    // why the player cannot get out just now; '' if they can
    why() { const f = g.flight; return g.mode !== 'free' ? 'You can only get out in Free flight' : g.spec.rocket ? 'There is no ladder on the rocket' : !f.onGround ? 'Land first, then you can get out' : f.V > 1.5 ? 'Stop the aircraft first' : ''; },
    leave() {
      const no = W.why(), f = g.flight, s = g.spec; if (no) { api.msg(no, 'bad'); return false; }
      f.vel.set(0, 0, 0); f.w.set(0, 0, 0); f.V = 0; f.throttle = 0; f.ab = 0; f.rpm = 0.03; g.missiles.forEach((m) => g.scene.remove(m.mesh)); g.missiles.length = 0; g.flakBursts.length = 0; g.locked = false;
      const yaw = yawOf(f.q), side = fuse(s) + 1.5, cz = -s.cam.cockpit[2];
      left.push({ own: true, spec: s, model: g.model, flight: f, ammo: g.ammo, weaponIdx: g.weaponIdx, flares: g.flares, cat: g.cat, x: f.pos.x, z: f.pos.z, y: f.pos.y - s.gearH, yaw });
      pos.set(f.pos.x - Math.sin(yaw) * cz - Math.cos(yaw) * side, f.pos.y, f.pos.z - Math.cos(yaw) * cz + Math.sin(yaw) * side); pos.y = floorAt(pos.x, pos.z, 0);
      g.state = 'walk'; g.view = 0; g.camYaw = yaw - 0.5; g.camPitch = -0.12; g.zoom = 1; g.impact = null; face = yaw + PI; vy = 0; ground = true; speed = 0; first = false; wasIn = false; greeted = false; camD = 4; near = null; man.root.visible = true; move(pos.x, pos.z);
      document.getElementById('help').classList.add('hidden'); G.audio.silence(); G.audio.clunk(); api.fade(); api.msg('On foot. W A S D to walk, Shift to run, E to get into an aircraft');
      return true;
    },
    board(e) {
      const sortie = g.sortie; api.fade(); G.audio.clunk(); near = null; man.root.visible = false;
      if (e.own) {
        left.splice(left.indexOf(e), 1); g.model = e.model; g.spec = e.spec; g.flight = e.flight; g.ammo = e.ammo; g.weaponIdx = e.weaponIdx; g.flares = e.flares; g.cat = e.cat; g.catFired = false; G.audio.setAircraft(e.spec); g.state = 'fly'; g.gearPrev = g.flight.gear; g.flapPrev = g.flight.flaps; g.samGrace = 25;
      } else {
        const ap = e.carrier ? G.AIRPORTS.length : G.AIRPORTS.reduce((b, a, i) => (Math.hypot(a.x - e.x, a.z - e.z) < Math.hypot(G.AIRPORTS[b].x - e.x, G.AIRPORTS[b].z - e.z) ? i : b), 0);
        g.model = null; e.out = true; e.model.visible = false; api.fly(e.spec, ap, e.livery);
        if (!e.carrier) { // one parked nose-in at a gate is towed back until nothing is near it, and turned round first
          const nose = Math.sin(e.yaw) < -0.5; let x = nose ? e.x - 38 : e.x; if (nose) for (let i = 0; i < 24 && g.world.collide(_a.set(x, 3, e.z), e.spec.span * 0.5 + 6); i++) x -= 10; const yaw = nose ? e.yaw + PI : e.yaw; g.flight.reset(new V3(x, e.y + e.spec.gearH, e.z), yaw, 0); g.camFwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        }
      }
      g.sortie = sortie; g.view = 0; g.camYaw = 0; g.camPitch = 0; g.zoom = 1;
      api.msg(e.spec.name + (e.own ? ' — welcome back aboard' : e.carrier ? ' — on the catapult. Full throttle to launch' : ' — yours. Taxi to the runway and take off')); return true;
    },
    press(code) {
      if (code === 'KeyE' || code === 'Enter') { if (near) W.board(near); else if (!inside) api.msg('Walk up to a parked aircraft first'); }
      else if (code === 'KeyV') { first = !first; } else if (code === 'Space') W.jump();
      else if (code === 'Home') { g.camYaw = face + PI; g.camPitch = -0.12; }
    },
    jump() { if (ground) { vy = 4.7; ground = false; } },

    update(dt, keys, J) {
      const k = keys, side = clamp((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + J.roll, -1, 1), fwd = clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - J.pitch, -1, 1), run = k.ShiftLeft || k.ShiftRight || J.thr > 0.4;
      g.camYaw += ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) * 2.1 * dt - J.lookX * 2.4 * dt; g.camPitch = clamp(g.camPitch - J.lookY * 1.6 * dt, -1.35, 1.35);
      const m = Math.min(1, Math.hypot(side, fwd)), top = inside ? (run ? 3.4 : 2.2) : run ? RUN : JOG, a = g.camYaw, sx = -Math.sin(a) * fwd + Math.cos(a) * side, sz = -Math.cos(a) * fwd - Math.sin(a) * side, want = m > 0.05 ? m * top : 0;
      speed += (want - speed) * (1 - Math.exp(-(want > speed ? 6 : 11) * dt));
      const x0 = pos.x, z0 = pos.z;
      if (want) { const to = Math.atan2(sx, sz); face += Math.atan2(Math.sin(to - face), Math.cos(to - face)) * (1 - Math.exp(-11 * dt)); }
      if (speed > 0.05) { const h = want ? Math.atan2(sx, sz) : face, n = Math.ceil(speed * dt / 0.12); for (let i = 0; i < n; i++) { const d = speed * dt / n, dx = Math.sin(h) * d, dz = Math.cos(h) * d; if (!move(pos.x + dx, pos.z + dz) && !move(pos.x + dx, pos.z)) move(pos.x, pos.z + dz); } } // slide along whatever is in the way
      const f = floorAt(pos.x, pos.z, pos.y);
      if (ground) { if (pos.y - f > STEP) ground = false; else pos.y += (f - pos.y) * (1 - Math.exp(-18 * dt)); }
      if (!ground) { vy -= 9.81 * dt; pos.y += vy * dt; if (pos.y <= f) { pos.y = f; vy = 0; ground = true; if (G.audio.step) G.audio.step(1.6); } }
      const v = Math.hypot(pos.x - x0, pos.z - z0) / Math.max(dt, 1e-4), kk = clamp((v - 1) / (RUN - 1), 0, 1); stride += v * dt * (v > 6 ? 1.75 : 2.5); man.pose(stride, v < 0.15 ? 0 : 0.35 + 0.65 * kk, !ground);
      if (ground && v > 0.5 && (stepT += v * dt * (v > 6 ? 1.75 : 2.5)) > PI) { stepT -= PI; G.audio.step(0.7 + kk * 0.6); }
      // the house: its door, and whether this is indoors
      house.local(pos, _l); const by = Math.hypot(_l.x, _l.z) < 60; if (by) house.swing(dt, _l); else if (house.doorA) house.swing(dt, null); inside = by && house.within(_l);
      if (inside && !wasIn) { if (!greeted) { greeted = true; api.msg('Welcome home', 'big'); } } wasIn = inside;
      // the aircraft within reach
      near = null; let bd = 1e9; if (!inside) each((e) => { if (Math.abs(e.x - pos.x) > 70 || Math.abs(e.z - pos.z) > 70 || Math.abs(e.y - pos.y) > 5) return; const d = toBody(pos, e.x, e.z, e.yaw, e.spec) - fuse(e.spec); if (d < 4.4 && d < bd) { bd = d; near = e; } });
      man.root.position.copy(pos); man.root.rotation.y = face; man.root.visible = !(first || inside);
    },

    // over the shoulder outside, through the eyes indoors
    camera(cam, dt) {
      const p = g.camPitch, a = g.camYaw, own = first || inside; _c.set(-Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)); cam.up.set(0, 1, 0);
      if (own) { cam.position.set(pos.x, pos.y + EYE, pos.z); camD = 1; cam.near = 0.05; cam.fov = clamp(68 * Math.sqrt(g.zoom), 30, 85); }
      else {
        const D = clamp(4.2 * g.zoom, 1.8, 16), w = g.world; let d = D; _a.set(pos.x, pos.y + 1.55, pos.z);
        for (let t = 0.5; t <= D; t += 0.35) { _b.copy(_a).addScaledVector(_c, -t); const h = w.collide(_b, 0.3); let hit = h && !h.shield; if (!hit && Math.hypot(_b.x - G.DEVHOUSE.x, _b.z - G.DEVHOUSE.z) < 14) hit = house.blocks(house.local(_b, _l)); if (hit) { d = Math.max(0.5, t - 0.5); break; } }
        camD = d < camD ? d : camD + (d - camD) * (1 - Math.exp(-5 * dt)); cam.position.copy(_a).addScaledVector(_c, -camD);
        const gh = floorAt(cam.position.x, cam.position.z, 1e3) + 0.25; if (cam.position.y < gh) cam.position.y = gh; cam.near = 0.15; cam.fov = 60;
      }
      cam.lookAt(_a.copy(cam.position).add(own ? _c : _b.set(pos.x, pos.y + 1.55, pos.z).sub(cam.position)));
    },

    prompt(x, key, text) {
      x.save(); x.font = '600 17px "Segoe UI", system-ui, sans-serif'; x.textBaseline = 'middle'; const kw = Math.max(30, x.measureText(key).width + 18), w = kw + 14 + x.measureText(text).width + 34, X = g.W / 2 - w / 2, Y = g.H * 0.78;
      x.fillStyle = 'rgba(10,14,18,0.78)'; x.fillRect(X, Y - 23, w, 46); x.fillStyle = '#e8edf2'; x.fillRect(X + 12, Y - 14, kw, 28); x.fillStyle = '#0b0d10'; x.textAlign = 'center'; x.fillText(key, X + 12 + kw / 2, Y + 1); x.fillStyle = '#e8edf2'; x.textAlign = 'left'; x.fillText(text, X + 26 + kw, Y + 1); x.restore();
    },
    // a map of the surroundings, 350 m to the edge, turned the way you look; and what E would do
    hud(x) {
      x.clearRect(0, 0, g.W, g.H); if (inside) return; const w = g.world, mr = 92, cx = 112, cy = g.H - 112, M = 350, q = mr / M, D = G.DEVHOUSE;
      x.save(); x.beginPath(); x.arc(cx, cy, mr, 0, 6.283); x.clip(); x.fillStyle = '#33452c'; x.fillRect(cx - mr, cy - mr, mr * 2, mr * 2); x.translate(cx, cy); x.rotate(g.camYaw); const X = (v) => (v - pos.x) * q, Z = (v) => (v - pos.z) * q;
      x.fillStyle = '#6d747b'; w.paved.forEach((p) => { if (p[1] > pos.x - M * 1.5 && p[0] < pos.x + M * 1.5 && p[3] > pos.z - M * 1.5 && p[2] < pos.z + M * 1.5) x.fillRect(X(p[0]), Z(p[2]), (p[1] - p[0]) * q, (p[3] - p[2]) * q); });
      x.fillStyle = '#c8b48c'; w.forNear(pos.x, pos.z, M * 1.1, (b) => { if (b.alive && !b.shield) x.fillRect(X(b.x - b.hw), Z(b.z - b.hd), b.hw * 2 * q, b.hd * 2 * q); });
      each((e) => { if (Math.hypot(e.x - pos.x, e.z - pos.z) > M * 1.2) return; const r = clamp(e.spec.length * q * 0.5, 3.5, 12); x.save(); x.translate(X(e.x), Z(e.z)); x.rotate(-e.yaw); x.fillStyle = e.own ? GREEN : '#ffffff'; x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.8, r * 0.6); x.lineTo(0, r * 0.25); x.lineTo(-r * 0.8, r * 0.6); x.fill(); x.restore(); });
      { let hx = X(D.x), hz = Z(D.z); const d = Math.hypot(hx, hz); if (d < 3000 * q) { if (d > mr - 9) { hx *= (mr - 9) / d; hz *= (mr - 9) / d; } x.save(); x.translate(hx, hz); x.rotate(-g.camYaw); x.fillStyle = '#ff5a7a'; x.beginPath(); x.moveTo(0, 7); x.bezierCurveTo(-12, -3, -5, -11, 0, -4); x.bezierCurveTo(5, -11, 12, -3, 0, 7); x.fill(); x.restore(); } }
      x.restore(); x.strokeStyle = GREEN; x.lineWidth = 1.6; x.beginPath(); x.arc(cx, cy, mr, 0, 6.283); x.stroke(); x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(cx, cy - 7); x.lineTo(cx - 5, cy + 5); x.lineTo(cx + 5, cy + 5); x.fill();
      if (near) W.prompt(x, 'E', (near.own ? 'Get back into the ' : 'Fly the ') + near.spec.name);
    }
  };
})();
