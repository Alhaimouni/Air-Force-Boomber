// On foot: getting out of the aircraft, walking about the map, going into the devhouse, and taking any aircraft parked at an airfield.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, PI = Math.PI;
  const R = 0.28, EYE = 1.64, JOG = 2, RUN = 7.6, STEP = 0.55; // metres, metres per second
  const GREEN = '#6dff8f';

  // ---------- the aircraft parked at each airport, on a flight line beside the take-off end of the runway
  // different ones every time the game loads. The home airport always has the An-225; elsewhere it turns up at about every second one
  const JETS = ['f16', 'f22', 'f35', 'su27', 'su57', 'mig29', 'rafale', 'typhoon', 'j20', 'a10', 'sr71'], HEAVY = ['b2', 'b1', 'b52', 'tu160', 'beluga', 'a320'], lines = {};
  G.flightLine = function (i) {
    if (lines[i]) return lines[i]; const mix = (a) => { a = a.slice(); for (let k = a.length - 1; k > 0; k--) { const q = Math.floor(Math.random() * (k + 1)); [a[k], a[q]] = [a[q], a[k]]; } return a; };
    const jets = mix(JETS).slice(0, 5 + Math.floor(Math.random() * 2)), heavy = mix(HEAVY), ids = mix(jets), an = i === 0 || Math.random() < 0.5; let room = 330 - ids.reduce((a, id) => a + G.aircraftById(id).span + 9, 0); const big = [];
    (an ? ['an225'] : []).concat(heavy).forEach((id) => { const w = G.aircraftById(id).span + 9; if (big.length < (an ? 2 : 3) && w < room) { big.push(id); room -= w; } });
    let z = 1690; const out = ids.concat(mix(big)).map((id) => { const s = G.aircraftById(id), w = s.span + 9; z -= w; return { id, x: 230, z: z + w / 2 }; });
    out.z0 = z - 4; return (lines[i] = out);
  };
  // One baked copy of each type is shared by every place it stands, so a row of aircraft costs little memory and few draw calls.
  const baked = {}, hulls = {};
  G.hullOf = (e) => hulls[e.spec.id];
  function bake(id, livery, fine) {
    const k = id + '|' + (id === 'a320' ? livery : 0) + (fine ? '|fine' : ''); if (baked[k]) return baked[k];
    const m = G.buildAircraft(G.aircraftById(id), { livery, noCockpit: true, detail: !!fine, parked: true }), ud = m.userData, parts = []; m.position.set(0, 0, 0); m.quaternion.identity(); (ud.flames || []).concat(ud.driver || []).forEach((f) => { f.visible = false; });
    const core = G.Board.BIG[id] ? ud.core : null; if (core) { G.flattenModel(m, [core]); G.flattenModel(core, []); } else G.flattenModel(m, []); m.updateMatrixWorld(true); // the fuselage of a big one is kept apart: it gives way to the cabin when you are on board
    const walk = (o) => { if (!o.visible) return; if (o.isMesh || o.isPoints || o.isLine) parts.push(o); o.children.forEach(walk); }; walk(m);
    parts.core = new Set(); if (core) core.traverse((o) => parts.core.add(o)); hulls[id] = ud.hull; return (baked[k] = parts);
  }
  G.parkAircraft = function (world, id, x, y, z, yaw, livery, carrier) {
    const spec = G.aircraftById(id), g = new T.Group(), rough = pieces(bake(id, livery)); g.add(rough); g.userData.coreParts = rough.userData.core;
    g.position.set(x, y + spec.gearH, z); g.rotation.y = yaw; world.scene.add(g);
    const e = { spec, model: g, x, z, y, yaw, livery, carrier: !!carrier, out: false, rough, fine: null }; (world.parked || (world.parked = [])).push(e); return e;
  };
  function pieces(L) {
    const g = new T.Group(), core = g.userData.core = []; L.forEach((o) => {
      let c; if (o.isInstancedMesh) { c = new T.InstancedMesh(o.geometry, o.material, o.count); c.instanceMatrix = o.instanceMatrix; c.instanceColor = o.instanceColor; } else c = new o.constructor(o.geometry, o.material);
      c.castShadow = o.castShadow; c.receiveShadow = o.receiveShadow; c.layers.mask = o.layers.mask; c.renderOrder = o.renderOrder; c.matrixAutoUpdate = false; c.matrix.copy(o.matrixWorld); g.add(c); if (L.core.has(o)) core.push(c);
    });
    return g;
  }
  // Someone on foot sees a parked aircraft from arm's length: the ones close by change to the complete exterior (real wheels, bays, nozzles,
  // markings). It is built the first time it is needed, one type at a time, the nearest first.
  let rest = 0;
  function closeUp(L, cam) {
    if (G.Board.on || !g) return; const walk = g.state === 'walk'; let best = null, bd = 1e9;
    for (let i = 0; i < L.length; i++) { const e = L[i]; if (e.out) continue; const d = Math.hypot(cam.x - e.x, cam.y - e.y, cam.z - e.z) - e.spec.span * 0.5, on = walk && d < (e.fine && e.fine.visible ? 70 : 55);
      if (e.fine) { if (e.fine.visible !== on) { e.fine.visible = on; e.rough.visible = !on; e.model.userData.coreParts = (on ? e.fine : e.rough).userData.core; } } else if (on && d < bd) { bd = d; best = e; } }
    if (!best || performance.now() < rest) return; best.fine = pieces(bake(best.spec.id, best.livery, true)); best.fine.visible = false; best.model.add(best.fine); rest = performance.now() + 700;
  }
  G.cullParked = function (world, cam, lod) {
    G.Car.cull(cam, lod);
    const L = world.parked; if (!L) return; closeUp(L, cam);
    for (let i = 0; i < L.length; i++) { const e = L[i], dx = cam.x - e.x, dy = cam.y - e.y, dz = cam.z - e.z, lim = Math.max(e.spec.span, 14) * 420 * lod; e.model.visible = !e.out && dx * dx + dy * dy + dz * dz < lim * lim; }
  };

  // ---------- state
  let g, api, man = null, house, first = false, vy = 0, ground = true, step = 0, speed = 0, face = 0, near = null, inside = false, wasIn = false, greeted = false, left = [], camD = 4;
  const pos = new V3(), _a = new V3(), _b = new V3(), _l = new V3(), _c = new V3(), _e = new T.Euler(0, 0, 0, 'YXZ');
  const yawOf = (q) => _e.setFromQuaternion(q, 'YXZ').y;
  const fuse = (s) => clamp(s.span * 0.045, 0.75, 2.8);
  // how far a point is from the body of a standing aircraft; leaves the nearest point of its centre line in _b
  function toBody(p, x, z, yaw, s) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), t = clamp((p.x - x) * fx + (p.z - z) * fz, -s.length * 0.42, s.length * 0.44); _b.set(x + fx * t, 0, z + fz * t); return Math.hypot(p.x - _b.x, p.z - _b.z);
  }
  const each = (fn) => { (g.world.parked || []).forEach((e) => { if (!e.out) fn(e); }); left.forEach(fn); };

  function floorAt(x, z, y) {
    if (house) { _l.set(x, y, z); house.local(_l, _l); if (_l.x * _l.x + _l.z * _l.z < 2025) return house.y0 + house.floor(_l); }
    return G.Car.ground(x, z, y - 0.4); // land, pavements and the raised decks of the highways
  }
  // try to stand at x, z; walls, aircraft and buildings push back, water and cliffs do not let through
  function move(x, z) {
    const w = g.world; _a.set(x, pos.y, z);
    for (let n = 0; n < 2; n++) w.forNear(_a.x, _a.z, 2, (b) => {
      if (!b.alive || (b.shield && b.name === G.DEVHOUSE.name) || pos.y > b.h - 0.3) return; const dx = _a.x - b.x, dz = _a.z - b.z, ex = b.hw + R - Math.abs(dx), ez = b.hd + R - Math.abs(dz); if (ex <= 0 || ez <= 0) return;
      if (ex < ez) _a.x = b.x + (dx < 0 ? -1 : 1) * (b.hw + R); else _a.z = b.z + (dz < 0 ? -1 : 1) * (b.hd + R);
    });
    each((e) => { if (Math.abs(_a.x - e.x) > 60 || Math.abs(_a.z - e.z) > 60 || Math.abs(pos.y - e.y) > 4) return; const r = fuse(e.spec) + R, d = toBody(_a, e.x, e.z, e.yaw, e.spec); if (d < r && d > 1e-4) { _a.x = _b.x + (_a.x - _b.x) / d * r; _a.z = _b.z + (_a.z - _b.z) / d * r; } });
    if (house && Math.hypot(_a.x - G.DEVHOUSE.x, _a.z - G.DEVHOUSE.z) < 60) { const y = _a.y; house.local(_a, _l); house.push(_l, R); _a.copy(_l).applyMatrix4(house.root.matrixWorld); _a.y = y; }
    G.Car.push(_a, R, pos.y);
    const f = floorAt(_a.x, _a.z, pos.y);
    if (f - pos.y > STEP || (ground && pos.y - f > 2.5) || (w.surfaceAt(_a.x, _a.z) === 'water' && f < w.groundHeight(_a.x, _a.z) + 0.3)) return false;
    pos.x = _a.x; pos.z = _a.z; return true;
  }

  const W = G.Walk = {
    pos,
    init(game, a) { g = game; api = a; house = g.world.devhouse; man = G.Person('pilot'); man.root.visible = false; g.scene.add(man.root); G.Board.init(g, api, W, man, floorAt); G.Car.init(game, a); },
    face(a) { face = a; speed = 0; }, setFirst(v) { first = v; },
    // forget everyone and everything left standing about: a new flight begins, or it is back to the hangar
    reset() { if (!man) return; G.Board.reset(); G.Car.reset(); man.root.visible = false; left.forEach((e) => { if (e.model !== g.model) g.scene.remove(e.model); }); left = []; (g.world.parked || []).forEach((e) => { e.out = false; }); near = null; inside = false; },
    get left() { return left; }, get person() { return man; }, get near() { return near; }, get inside() { return inside || G.Board.inside; }, get first() { return first; },
    // stand somewhere, facing `f`, seen or not; v: walking speed, for the legs (used by js/car.js)
    place(x, z, f, show, v, dt) { pos.x = x; pos.z = z; pos.y = floorAt(x, z, pos.y); face = f; speed = 0; vy = 0; ground = true; near = null; man.update(dt || 0.001, { v: v || 0 }); man.root.position.copy(pos); man.root.rotation.y = f; man.root.visible = show; },
    // why the player cannot get out just now; '' if they can
    why() { const f = g.flight; return g.mode !== 'free' ? 'You can only get out in Free flight' : g.spec.rocket ? 'There is no ladder on the rocket' : !f.onGround ? 'Land first, then you can get out' : f.V > 1.5 ? 'Stop the aircraft first' : ''; },
    leave() {
      const no = W.why(), f = g.flight, s = g.spec; if (no) { api.msg(no, 'bad'); return false; }
      f.vel.set(0, 0, 0); f.w.set(0, 0, 0); f.V = 0; f.throttle = 0; f.ab = 0; f.rpm = 0.03; g.missiles.forEach((m) => g.scene.remove(m.mesh)); g.missiles.length = 0; g.flakBursts.length = 0; g.locked = false;
      const yaw = yawOf(f.q), side = fuse(s) + 1.5, cz = -s.cam.cockpit[2];
      left.push({ own: true, spec: s, model: g.model, flight: f, ammo: g.ammo, weaponIdx: g.weaponIdx, flares: g.flares, cat: g.cat, x: f.pos.x, z: f.pos.z, y: f.pos.y - s.gearH, yaw });
      pos.set(f.pos.x - Math.sin(yaw) * cz - Math.cos(yaw) * side, f.pos.y, f.pos.z - Math.cos(yaw) * cz + Math.sin(yaw) * side); pos.y = floorAt(pos.x, pos.z, 0);
      g.state = 'walk'; g.view = 0; g.camYaw = yaw - 0.5; g.camPitch = -0.12; g.zoom = 1; g.impact = null; face = yaw + PI; vy = 0; ground = true; speed = 0; first = false; wasIn = false; greeted = false; camD = 4; near = null; man.root.visible = true; move(pos.x, pos.z);
      document.getElementById('help').classList.add('hidden'); G.audio.silence(); G.audio.clunk(); api.fade(); api.msg('On foot. W A S D to walk, Shift to run, E to get into an aircraft or the car'); G.Board.leave(left[left.length - 1]);
      return true;
    },
    // into the seat of e. model: the complete aircraft, when it is already there; cabin: they walked up to the seat
    take(e, model, cabin) {
      const sortie = g.sortie; api.fade(); G.audio.clunk(); near = null; man.root.visible = false;
      if (e.own) {
        left.splice(left.indexOf(e), 1); g.model = e.model; g.spec = e.spec; g.flight = e.flight; g.ammo = e.ammo; g.weaponIdx = e.weaponIdx; g.flares = e.flares; g.cat = e.cat; g.catFired = false; G.audio.setAircraft(e.spec); g.state = 'fly'; g.gearPrev = g.flight.gear; g.flapPrev = g.flight.flaps; g.samGrace = 25;
      } else {
        const ap = e.carrier ? G.AIRPORTS.length : G.AIRPORTS.reduce((b, a, i) => (Math.hypot(a.x - e.x, a.z - e.z) < Math.hypot(G.AIRPORTS[b].x - e.x, G.AIRPORTS[b].z - e.z) ? i : b), 0);
        g.model = null; e.out = true; e.model.visible = false; api.fly(e.spec, ap, e.livery, model);
        if (!e.carrier) { // one parked nose-in at a gate is towed back until nothing is near it, and turned round first
          const nose = Math.sin(e.yaw) < -0.5; let x = nose ? e.x - 38 : e.x; if (nose) for (let i = 0; i < 24 && g.world.collide(_a.set(x, 3, e.z), e.spec.span * 0.5 + 6); i++) x -= 10; const yaw = nose ? e.yaw + PI : e.yaw; g.flight.reset(new V3(x, e.y + e.spec.gearH, e.z), yaw, 0); g.camFwd.set(-Math.sin(yaw), 0, -Math.cos(yaw));
        }
      }
      g.sortie = sortie; first = false; g.view = cabin ? 1 : 0; g.camYaw = 0; g.camPitch = 0; g.zoom = 1;
      api.msg(e.spec.name + (e.own ? ' — welcome back aboard' : e.carrier ? ' — on the catapult. Full throttle to launch' : ' — yours. Taxi to the runway and take off')); return true;
    },
    press(code) {
      if (G.Board.press(code) || G.Car.press(code)) return;
      if (code === 'KeyE' || code === 'Enter') { if (near) { const e = near; near = null; first = false; G.Board.enter(e); } else if (!inside) api.msg('Walk up to a parked aircraft or the car first'); }
      else if (code === 'KeyV') { first = !first; } else if (code === 'Space') W.jump();
      else if (code === 'Home') { g.camYaw = face + PI; g.camPitch = -0.12; }
    },
    jump() { if (ground && !G.Board.on && !G.Car.on) { vy = 4.7; ground = false; } },

    update(dt, keys, J) {
      if (G.Board.update(dt, keys, J)) { near = null; if (G.Board.inside) man.root.visible = !(first || G.Board.tall < 2.35); speed = 0; vy = 0; ground = true; return; }
      if (g.state !== 'walk') return;
      if (G.Car.update(dt, keys, J)) return;
      const k = keys, side = clamp((k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + J.roll, -1, 1), fwd = clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) - J.pitch, -1, 1), run = k.ShiftLeft || k.ShiftRight || J.thr > 0.4;
      g.camYaw += ((k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0)) * 2.1 * dt - J.lookX * 2.4 * dt; g.camPitch = clamp(g.camPitch - J.lookY * 1.6 * dt, -1.35, 1.35);
      const m = Math.min(1, Math.hypot(side, fwd)), top = inside ? (run ? 3.4 : 2.2) : run ? RUN : JOG, a = g.camYaw, sx = -Math.sin(a) * fwd + Math.cos(a) * side, sz = -Math.cos(a) * fwd - Math.sin(a) * side, want = m > 0.05 ? m * top : 0;
      speed += (want - speed) * (1 - Math.exp(-(want > speed ? 6 : 11) * dt));
      const x0 = pos.x, z0 = pos.z, face0 = face;
      if (want) { const to = Math.atan2(sx, sz); face += Math.atan2(Math.sin(to - face), Math.cos(to - face)) * (1 - Math.exp(-11 * dt)); }
      if (speed > 0.05) { const h = want ? Math.atan2(sx, sz) : face, n = Math.ceil(speed * dt / 0.12); for (let i = 0; i < n; i++) { const d = speed * dt / n, dx = Math.sin(h) * d, dz = Math.cos(h) * d; if (!move(pos.x + dx, pos.z + dz) && !move(pos.x + dx, pos.z)) move(pos.x, pos.z + dz); } } // slide along whatever is in the way
      const f = floorAt(pos.x, pos.z, pos.y);
      if (ground) { if (pos.y - f > STEP) ground = false; else pos.y += (f - pos.y) * (1 - Math.exp(-18 * dt)); }
      if (!ground) { vy -= 9.81 * dt; pos.y += vy * dt; if (pos.y <= f) { pos.y = f; vy = 0; ground = true; if (G.audio.step) G.audio.step(1.6); } }
      const v = Math.hypot(pos.x - x0, pos.z - z0) / Math.max(dt, 1e-4), rel = Math.atan2(Math.sin(g.camYaw + PI - face), Math.cos(g.camYaw + PI - face));
      man.update(dt, { v: v < 0.1 ? 0 : v, turn: (face - face0) / Math.max(dt, 1e-4), air: !ground, look: Math.abs(rel) < 1.9 ? [rel, g.camPitch * 0.7] : null });
      const st = Math.floor(man.ph * 2); if (st !== step) { step = st; if (ground && v > 0.4) G.audio.step(clamp(0.45 + v * 0.1, 0.5, 1.2)); }
      // the house: its door, and whether this is indoors
      house.local(pos, _l); const by = Math.hypot(_l.x, _l.z) < 80; if (by) house.swing(dt, _l); else if (house.doorA) house.swing(dt, null); inside = by && house.within(_l);
      if (inside && !wasIn) { if (!greeted) { greeted = true; api.msg('Welcome home', 'big'); } } wasIn = inside;
      // the aircraft within reach
      near = null; let bd = 1e9; if (!inside) each((e) => { if (Math.abs(e.x - pos.x) > 70 || Math.abs(e.z - pos.z) > 70 || Math.abs(e.y - pos.y) > 5) return; const d = toBody(pos, e.x, e.z, e.yaw, e.spec) - fuse(e.spec); if (d < 4.4 && d < bd) { bd = d; near = e; } });
      man.root.position.copy(pos); man.root.rotation.y = face; man.root.visible = !(first || inside);
    },

    // over the shoulder outside, through the eyes indoors
    camera(cam, dt) {
      if (G.Car.camera(cam, dt)) return;
      const p = g.camPitch, a = g.camYaw, aboard = G.Board.inside, tight = aboard && G.Board.tall < 2.35, own = first || inside || tight; _c.set(-Math.sin(a) * Math.cos(p), Math.sin(p), -Math.cos(a) * Math.cos(p)); cam.up.set(0, 1, 0);
      if (own) { cam.position.set(pos.x, pos.y + G.Board.eye(), pos.z); if (aboard) G.Board.head(cam.position); camD = 1; cam.near = 0.05; cam.fov = clamp(68 * Math.sqrt(g.zoom), 30, 85); }
      else {
        const D = aboard ? clamp(3 * g.zoom, 1.2, 8) : clamp((G.Board.seq ? 7 : 4.2) * g.zoom, 1.8, 16), w = g.world; let d = D; _a.set(pos.x, pos.y + 1.55, pos.z);
        for (let t = 0.5; t <= D; t += 0.35) { _b.copy(_a).addScaledVector(_c, -t); let hit; if (aboard) hit = !G.Board.clear(_b); else { const h = w.collide(_b, 0.3); hit = h && !h.shield; } if (!aboard && !hit && Math.hypot(_b.x - G.DEVHOUSE.x, _b.z - G.DEVHOUSE.z) < 20) hit = house.blocks(house.local(_b, _l)); if (hit) { d = Math.max(0.5, t - 0.5); break; } }
        camD = d < camD ? d : camD + (d - camD) * (1 - Math.exp(-5 * dt)); cam.position.copy(_a).addScaledVector(_c, -camD);
        const gh = floorAt(cam.position.x, cam.position.z, 1e3) + 0.25; if (!aboard && cam.position.y < gh) cam.position.y = gh; cam.near = 0.15; cam.fov = 60;
      }
      cam.lookAt(_a.copy(cam.position).add(own ? _c : _b.set(pos.x, pos.y + 1.55, pos.z).sub(cam.position)));
    },

    prompt(x, key, text) {
      x.save(); x.font = '600 17px "Segoe UI", system-ui, sans-serif'; x.textBaseline = 'middle'; const kw = Math.max(30, x.measureText(key).width + 18), w = kw + 14 + x.measureText(text).width + 34, X = g.W / 2 - w / 2, Y = g.H * 0.78;
      x.fillStyle = 'rgba(10,14,18,0.78)'; x.fillRect(X, Y - 23, w, 46); x.fillStyle = '#e8edf2'; x.fillRect(X + 12, Y - 14, kw, 28); x.fillStyle = '#0b0d10'; x.textAlign = 'center'; x.fillText(key, X + 12 + kw / 2, Y + 1); x.fillStyle = '#e8edf2'; x.textAlign = 'left'; x.fillText(text, X + 26 + kw, Y + 1); x.restore();
    },
    // a map of the surroundings, 350 m to the edge, turned the way you look; and what E would do
    hud(x) {
      x.clearRect(0, 0, g.W, g.H); { const p = G.Board.prompt(); if (p) W.prompt(x, 'E', p); } if (house.family && !G.Board.on) house.family.hud(x, g.W, g.H); if (inside || G.Board.inside) return; const w = g.world, mr = 92, cx = 112, cy = g.H - 112, M = G.Car.on ? 800 : 350, q = mr / M, D = G.DEVHOUSE;
      x.save(); x.beginPath(); x.arc(cx, cy, mr, 0, 6.283); x.clip(); x.fillStyle = '#33452c'; x.fillRect(cx - mr, cy - mr, mr * 2, mr * 2); x.translate(cx, cy); x.rotate(g.camYaw); const X = (v) => (v - pos.x) * q, Z = (v) => (v - pos.z) * q;
      x.fillStyle = '#6d747b'; w.paved.forEach((p) => { if (p[1] > pos.x - M * 1.5 && p[0] < pos.x + M * 1.5 && p[3] > pos.z - M * 1.5 && p[2] < pos.z + M * 1.5) x.fillRect(X(p[0]), Z(p[2]), (p[1] - p[0]) * q, (p[3] - p[2]) * q); });
      G.Car.map(x, X, Z, q, M);
      x.fillStyle = '#c8b48c'; w.forNear(pos.x, pos.z, M * 1.1, (b) => { if (b.alive && !b.shield) x.fillRect(X(b.x - b.hw), Z(b.z - b.hd), b.hw * 2 * q, b.hd * 2 * q); });
      each((e) => { if (Math.hypot(e.x - pos.x, e.z - pos.z) > M * 1.2) return; const r = clamp(e.spec.length * q * 0.5, 3.5, 12); x.save(); x.translate(X(e.x), Z(e.z)); x.rotate(-e.yaw); x.fillStyle = e.own ? GREEN : '#ffffff'; x.beginPath(); x.moveTo(0, -r); x.lineTo(r * 0.8, r * 0.6); x.lineTo(0, r * 0.25); x.lineTo(-r * 0.8, r * 0.6); x.fill(); x.restore(); });
      if (!G.Car.on) { const c = G.Car.pos; x.save(); x.translate(X(c.x), Z(c.z)); x.rotate(-G.Car.yaw); x.fillStyle = '#ffd24a'; x.fillRect(-3, -5, 6, 10); x.restore(); }
      { let hx = X(D.x), hz = Z(D.z); const d = Math.hypot(hx, hz); if (d < 3000 * q) { if (d > mr - 9) { hx *= (mr - 9) / d; hz *= (mr - 9) / d; } x.save(); x.translate(hx, hz); x.rotate(-g.camYaw); x.fillStyle = '#ff5a7a'; x.beginPath(); x.moveTo(0, 7); x.bezierCurveTo(-12, -3, -5, -11, 0, -4); x.bezierCurveTo(5, -11, 12, -3, 0, 7); x.fill(); x.restore(); } }
      x.restore(); x.strokeStyle = GREEN; x.lineWidth = 1.6; x.beginPath(); x.arc(cx, cy, mr, 0, 6.283); x.stroke(); x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(cx, cy - 7); x.lineTo(cx - 5, cy + 5); x.lineTo(cx + 5, cy + 5); x.fill();
      if (!G.Car.hud(x) && near) W.prompt(x, 'E', (near.own ? 'Get back into the ' : 'Board the ') + near.spec.name);
    }
  };
})();
