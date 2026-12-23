// Story mode: runs the chapters in storydata.js. Quest steps, checkpoints, saved progress, side quests, the Core, and the
// story's own markers on the head-up display. Game mode code in game.js hands over through G.Story.init(api).
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, $ = (id) => document.getElementById(id), C = G.Cinema, film = C.film, radio = C.radio, music = C.music, D = G.STORY, CH = D.chapters;
  const KEY = 'airboomber.story.v1';
  // done: {chapter: {stars, time}}, cp: checkpoint inside a chapter, side: progress of the side quests
  let sv = { v: 1, open: 0, sel: 0, done: {}, cp: null, side: {}, music: true };
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) sv = Object.assign(sv, s); } catch (e) { /* no story save */ }
  const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
  if (!isObj(sv.done)) sv.done = {}; if (!isObj(sv.side)) sv.side = {}; sv.open = clamp(sv.open | 0, 0, CH.length - 1); sv.sel = clamp(sv.sel | 0, 0, sv.open);
  if (!isObj(sv.cp) || !CH[sv.cp.ch] || !CH[sv.cp.ch].steps[sv.cp.i] || !['x', 'y', 'z', 'h'].every((k) => isFinite(sv.cp[k]))) sv.cp = null;
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch (e) { /* storage is full or blocked */ } };
  music.on = sv.music !== false;
  let g, api, S = null; // S: the chapter being flown
  const _a = new V3(), _b = new V3(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ');
  const hyp = Math.hypot, near = (p, r) => hyp(g.flight.pos.x - p[0], g.flight.pos.z - p[1]) < r;

  // ---------- things built for the story: gates, light columns, relay masts and the Core
  const glow = (hex, k, o) => { const m = new T.MeshBasicMaterial(Object.assign({ color: hex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }, o)); m.color.multiplyScalar(k || 1); return m; };
  const props = [];
  const put = (m) => { g.scene.add(m); props.push(m); return m; }, drop = (m) => { const i = props.indexOf(m); if (i >= 0) props.splice(i, 1); g.scene.remove(m); m.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); };
  function gateMesh(p, dir) {
    const o = new T.Group(); o.add(new T.Mesh(new T.TorusGeometry(130, 3.2, 8, 48), glow(0x39ff8a, 1.6, { opacity: 0.85 }))); o.add(new T.Mesh(new T.TorusGeometry(118, 1, 6, 48), glow(0xffffff, 1, { opacity: 0.5 })));
    o.position.set(p[0], p[1], p[2]); o.lookAt(p[0] + dir[0], p[1] + dir[1], p[2] + dir[2]); return put(o);
  }
  function column(x, z, hex, r, h) { const m = new T.Mesh(new T.CylinderGeometry(r, r, h || 2600, 20, 1, true), glow(hex, 1, { opacity: 0.17, side: T.DoubleSide })); m.position.set(x, g.world.groundHeight(x, z) + (h || 2600) / 2, z); return put(m); }
  const std = (c, m, r) => new T.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
  function dish(R, mat) { const p = []; for (let i = 0; i <= 8; i++) p.push(new T.Vector2(R * i / 8, R * 0.32 * (i / 8) * (i / 8))); const m = new T.Mesh(new T.LatheGeometry(p, 28), mat); m.material.side = T.DoubleSide; return m; }
  function mast(x, z) {
    const o = new T.Group(), st = std(0x8d9298, 0.5, 0.5), dk = std(0x30353b, 0.4, 0.6), red = std(0xb5382c, 0.1, 0.6);
    const box = (w, h, d, m, px, py, pz) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(px, py, pz); o.add(q); return q; };
    box(26, 6, 18, dk, 0, 3, 0); for (let i = 0; i < 6; i++) { const w = 7 - i * 0.8; [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach((s) => box(0.7, 14, 0.7, i % 2 ? st : red, s[0] * w / 2, 13 + i * 14, s[1] * w / 2)); box(w, 0.6, w, st, 0, 20 + i * 14, 0); }
    [0, 1, 2].forEach((i) => { const d = dish(7 - i, st.clone()); d.position.set(0, 38 + i * 22, 0); d.rotation.set(1.35, i * 2.1, 0, 'YXZ'); d.translateY(2); o.add(d); });
    const l = new T.Mesh(new T.SphereGeometry(1.5, 10, 8), glow(0xff3020, 5)); l.position.y = 100; o.add(l); o.position.set(x, g.world.groundHeight(x, z), z); o.traverse((m) => { m.castShadow = m.isMesh && !m.material.transparent; }); return put(o);
  }
  let core = null;
  function buildCore() {
    if (core) return core; const o = new T.Group(), k = D.core, gy = g.world.groundHeight(k.x, k.z), dk = std(0x24282e, 0.65, 0.4), md = std(0x565d66, 0.6, 0.45), pale = std(0x9ba1a6, 0.3, 0.6);
    const cyl = (r0, r1, h, n, m, y, p) => { const q = new T.Mesh(new T.CylinderGeometry(r1, r0, h, n), m); q.position.y = y + h / 2; (p || o).add(q); return q; };
    const pad = new T.Mesh(new T.CircleGeometry(330, 48), std(0x5d5a55, 0, 0.95)); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.6; pad.receiveShadow = true; o.add(pad);
    cyl(78, 62, 16, 12, pale, 0); cyl(56, 34, 30, 12, md, 16); cyl(26, 11, 118, 8, dk, 46); cyl(17, 17, 5, 16, md, 110); cyl(24, 15, 8, 16, md, 160);
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, f = new T.Mesh(new T.BoxGeometry(5, 86, 26), md); f.position.set(Math.sin(a) * 44, 40, Math.cos(a) * 44); f.rotation.set(-0.42, a, 0, 'YXZ'); o.add(f); const w = new T.Mesh(new T.BoxGeometry(1.2, 60, 1.2), glow(0xff5a2a, 3)); w.position.set(Math.sin(a) * 58, 40, Math.cos(a) * 58); w.rotation.set(-0.42, a, 0, 'YXZ'); o.add(w); }
    const eye = new T.Mesh(new T.SphereGeometry(15, 28, 20), glow(0xffa050, 5, { opacity: 1, blending: T.NormalBlending })); eye.position.y = 188; o.add(eye);
    const halo = new T.Mesh(new T.SphereGeometry(30, 24, 16), glow(0xff6a20, 1, { opacity: 0.25 })); halo.position.y = 188; o.add(halo);
    const rings = [0, 1, 2].map((i) => { const r = new T.Mesh(new T.TorusGeometry(30 + i * 9, 1.8, 8, 56), md); r.position.y = 188; o.add(r); return r; });
    const beam = new T.Mesh(new T.CylinderGeometry(5, 5, 9000, 12, 1, true), glow(0xff7a30, 1.5, { opacity: 0.4, side: T.DoubleSide })); beam.position.y = 4690; o.add(beam);
    const shield = new T.Group(); const sg = new T.IcosahedronGeometry(290, 4); shield.add(new T.Mesh(sg, glow(0xff5a2a, 0.8, { opacity: 0.1, side: T.DoubleSide }))); shield.add(new T.Mesh(new T.IcosahedronGeometry(291, 4), glow(0xffa060, 1.4, { opacity: 0.22, wireframe: true }))); o.add(shield);
    o.position.set(k.x, gy, k.z);
    const gens = [0, 1, 2].map((i) => {
      const a = 0.5 + i * 2.094, x = k.x + Math.sin(a) * 760, z = k.z + Math.cos(a) * 760, y = g.world.groundHeight(x, z), q = new T.Group();
      cyl(20, 16, 10, 8, pale, 0, q); cyl(11, 8, 26, 8, md, 10, q); [0, 1, 2, 3].forEach((n) => { const b = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, 20, 10), dk); b.position.set(Math.cos(n * 1.571) * 17, 10, Math.sin(n * 1.571) * 17); q.add(b); });
      const orb = new T.Mesh(new T.SphereGeometry(7, 18, 14), glow(0xff8a3a, 4, { opacity: 1, blending: T.NormalBlending })); orb.position.y = 42; q.add(orb); q.position.set(x, y, z); g.scene.add(q); q.traverse((m) => { m.castShadow = m.isMesh && !m.material.transparent; });
      const A = new V3(x, y + 42, z), B = new V3(k.x, gy + 188, k.z), L = A.distanceTo(B), bm = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, L, 8, 1, true), glow(0xff8a3a, 2.4, { opacity: 0.6 })); bm.position.copy(A).lerp(B, 0.5); bm.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize()); g.scene.add(bm);
      return { x, y: y + 20, z, alive: true, q, bm, orb };
    });
    o.traverse((m) => { m.castShadow = m.isMesh && !m.material.transparent; }); g.scene.add(o);
    return (core = { o, gens, eye, halo, rings, beam, shield, hp: 4, alive: true, up: true, gy, t: 0 });
  }
  function clearCore() { if (!core) return; g.scene.remove(core.o); core.gens.forEach((q) => { g.scene.remove(q.q); g.scene.remove(q.bm); }); [core.o].concat(core.gens.map((q) => q.q), core.gens.map((q) => q.bm)).forEach((r) => r.traverse((m) => { if (m.geometry) m.geometry.dispose(); })); core = null; }
  function animCore(dt) {
    if (!core) return; const c = core; c.t += dt; c.rings.forEach((r, i) => { r.rotation.x += dt * (0.5 + i * 0.3); r.rotation.y += dt * (0.9 - i * 0.25); });
    const p = 1 + Math.sin(c.t * 3) * 0.12; c.halo.scale.setScalar(p); c.shield.rotation.y += dt * 0.05; const n = c.gens.filter((q) => q.alive).length;
    c.shield.visible = c.up && (n === 3 || Math.random() < 0.55 + n * 0.17); c.gens.forEach((q) => { q.bm.visible = q.alive && c.alive; q.bm.material.opacity = 0.45 + Math.random() * 0.25; }); c.beam.material.opacity = 0.3 + Math.random() * 0.12;
  }

  // ---------- starting, checkpoints, ending
  const Story = G.Story = {
    get save() { return sv; }, get cur() { return S; },
    init(game, a) { g = game; api = a; C.build(); buildUI(); },
    names: () => CH.map((c) => c.name),
    // start the chosen chapter: from its checkpoint when there is one, otherwise from the opening film
    start(fresh) {
      const n = sv.sel, c = CH[n]; if (fresh && sv.cp && sv.cp.ch === n) { sv.cp = null; persist(); } const cp = sv.cp && sv.cp.ch === n ? sv.cp : null;
      g.forceSpec = G.aircraftById(c.plane); const air = !!cp || !!c.air; if (!air) g.forceAp = c.from; if (c.toward) g.forceCity = G.CITIES.find((q) => q.name === c.toward);
      api.startFlight(air, true); G.Sky.hours = c.time; G.Sky.rate = 1 / 300; G.Sky.ff = 0; G.Sky.lutEl = 99; $('help').classList.add('hidden'); g.helpHidden = true;
      g.diff = api.diffFor(c.level); g.diff.cool *= 1.5; const f = g.flight; this.quietField(c.from);
      S = { n, c, i: cp ? cp.i : 0, t: cp ? cp.t || 0 : 0, alerts: cp ? cp.al || 0 : 0, bombs: cp ? cp.b || 0 : 0, hull: cp ? cp.hu || 100 : 100, soft: null, meter: 0, wing: null, v: null, props: [], reload: 0, seen: -1, said: 0 };
      if (c.relays) c.relays.forEach((q) => mast(q[0], q[1]));
      if (n === CH.length - 1 || n === 5) buildCore();
      if (n === CH.length - 1) this.coreSites();
      if (cp) { f.reset(new V3(cp.x, Math.max(cp.y, g.world.groundHeight(cp.x, cp.z) + (c.steps[S.i].under ? 220 : 650)), cp.z), cp.h, c.plane === 'a320' ? 170 : 220); if (n === CH.length - 1) for (let i = 0; i < c.steps.length; i++) if (i < S.i && c.steps[i].type === 'gens') core.gens.forEach((q) => { q.alive = false; q.orb.visible = false; }), core.up = false; }
      else if (c.air) f.reset(new V3(c.air[0], Math.max(c.air[1], g.world.groundHeight(c.air[0], c.air[2]) + 220), c.air[2]), c.air[3], 220);
      _e.setFromQuaternion(f.q, 'YXZ'); g.camFwd.set(-Math.sin(_e.y), 0, -Math.cos(_e.y)); g.gearPrev = f.gear; g.flapPrev = f.flaps; g.flapSet = f.flapsTarget; f.health = 100;
      if (cp) { api.setWeather(c.weather); this.step(); api.msg('Checkpoint: ' + c.steps[S.i].text, 'big'); }
      else { S.wx = true; this.film(c.intro, () => this.step()); api.setWeather(c.weather); }
    },
    coreSites() {
      const w = g.world, k = D.core; if (w.sams.filter((s) => s.alive && s.city === 'LANTERN').length >= 3) return;
      [[-0.55, 1900], [1.55, 1900], [3.6, 1900]].forEach((q) => { const x = k.x + Math.sin(q[0]) * q[1], z = k.z + Math.cos(q[0]) * q[1]; if (!w.sams.some((s) => s.alive && s.city === 'LANTERN' && hyp(s.x - x, s.z - z) < 200) && w.surfaceAt(x, z) !== 'water') G.addSam(w, { name: 'LANTERN', x: k.x, z: k.z }, x, z); });
    },
    film(shots, done, opt) {
      if (g.state !== 'fly' && g.state !== 'cine') return; g.missiles.forEach((m) => g.scene.remove(m.mesh)); g.missiles.length = 0; g.flakBursts.length = 0; g.locked = false; g.vig = 0;
      if (!(opt && opt.quick)) { if (document.pointerLockElement) document.exitPointerLock(); radio.clear(); G.audio.silence(); }
      g.state = 'cine'; g.hctx.clearRect(0, 0, g.W, g.H); film.play(g, shots, () => { g.state = 'fly'; g.samGrace = Math.max(g.samGrace, 6); if (done) done(); }, opt);
    },
    // begin the current step
    step() {
      const s = S.s = S.c.steps[S.i], f = g.flight; S.p = 0; S.st = 0; S.midN = 0; S.meter = 0; S.air = false; this.clearProps(); g.landNav = null; g.hotCity = null; S.mark = null; S.targets = null; S.shots = 0;
      if (s.film && !s._run) { s._run = true; this.film(s.film, () => { this.step(); s._run = false; }); return; } s._run = false;
      radio.say(s.radio); music.play(s.music || (music.mood || 'calm')); if (s.wing) S.wingId = s.wing;
      const w = g.world;
      if (s.type === 'gates') s.pts.forEach((p, i) => { const a = i ? s.pts[i - 1] : [f.pos.x, f.pos.y, f.pos.z], b = s.pts[i + 1] || p, l = hyp(b[0] - a[0], b[2] - a[2]) || 1; S.props.push(gateMesh(p, [(b[0] - a[0]) / l, 0, (b[2] - a[2]) / l])); });
      if (s.type === 'reach' || s.type === 'photo') s.pts.forEach((p) => S.props.push(column(p[0], p[2], s.type === 'photo' ? 0xffc341 : 0x39ff8a, s.type === 'photo' ? 26 : 60)));
      if (s.type === 'destroy') { const ct = G.CITIES.find((q) => q.name === s.city), all = api.ensureSites(ct, s.n); S.targets = all.sort((a, b) => hyp(a.x - f.pos.x, a.z - f.pos.z) - hyp(b.x - f.pos.x, b.z - f.pos.z)).slice(0, s.n); S.left = S.targets.length; S.targets.forEach((t) => { t.cool = 6 + Math.random() * 10; }); g.hotCity = s.city; g.landNav = { phase: 'attack', targets: S.targets }; }
      if (s.type === 'gens') { buildCore(); S.targets = core.gens; S.left = core.gens.filter((q) => q.alive).length; g.hotCity = 'LANTERN'; g.landNav = { phase: 'attack', targets: S.targets }; }
      if (s.type === 'core') { buildCore(); core.up = false; g.hotCity = 'LANTERN'; S.targets = [{ x: D.core.x, z: D.core.z, get alive() { return !!core && core.alive; } }]; g.landNav = { phase: 'attack', targets: S.targets }; }
      if (s.type === 'sub') { const q = S.sub = g.subs[1]; q.alive = true; q.t = 70; q.m.rotation.set(0, 0, 0); }
      if (s.type === 'chase') { S.v = S.v || this.strake(); }
      if (s.type === 'land') this.landMark();
      this.show();
    },
    next() {
      const s = S.s, f = g.flight; radio.say(s.done); if (s.type === 'chase') this.dropStrake(); this.clearProps(); G.audio.cash();
      if (++S.i >= S.c.steps.length) return this.finish();
      _e.setFromQuaternion(f.q, 'YXZ'); sv.cp = { ch: S.n, i: S.i, x: Math.round(f.pos.x), y: Math.round(f.pos.y), z: Math.round(f.pos.z), h: +_e.y.toFixed(2), t: Math.round(S.t), al: S.alerts, b: S.bombs, hu: Math.round(S.hull) }; persist(); f.health = Math.min(100, f.health + 50); api.msg('Checkpoint saved', '');
      const go = () => this.step();
      if (s.then === 'rook' && S.wing) { const p = S.wing.position.toArray(), v = [-Math.sin(_e.y), -Math.cos(_e.y)], end = [p[0] + v[0] * 420, p[1] - 60, p[2] + v[1] * 420], W = S.wingId; S.wing.visible = false; S.wingId = null; this.film([{ d: 5.5, fin: 0.25, music: 'sad', cam: ['on', 'r', [-26, 6, -30], [-18, 12, 34], 44], act: [{ key: 'r', id: W, from: p, to: end, bank: 0, bank1: 0.9, smoke: true }], ev: [[1, 'boom', [p[0] + v[0] * 80, p[1] - 10, p[2] + v[1] * 80], 30, 1]], say: [['ROOK', 'I am hit. Engine is gone. Kestrel, finish it for me.']] }], go); radio.q.shift(); radio.say(s.done.slice(1)); return; }
      go();
    },
    finish() {
      const n = S.n, c = S.c; radio.clear(); g.landNav = null; g.hotCity = null; if (S.wing) S.wing.visible = false; const f = g.flight; S.t0 = S.t;
      const ok = c.bonus.map((b) => (b[0] === 'time' ? S.t <= b[1] : b[0] === 'hull' ? S.hull >= b[1] : b[0] === 'alerts' ? S.alerts <= b[1] : b[0] === 'bombs' ? S.bombs <= b[1] : b[0] === 'soft' ? S.soft !== null && S.soft <= b[1] : false)), stars = 1 + ok.filter(Boolean).length;
      const old = sv.done[n], first = !old; sv.done[n] = { stars: Math.max(stars, old ? old.stars : 0), time: Math.min(Math.round(S.t), old ? old.time : 1e9) }; sv.cp = null; const last = n === CH.length - 1;
      if (!last) { sv.open = Math.max(sv.open, n + 1); sv.sel = n + 1; } persist();
      const pay = Math.round(c.reward * (first ? 1 : 0.25) * (0.7 + 0.15 * stars)); let prize = ''; if (first && c.prize && !api.owned(c.prize)) { api.own(c.prize); prize = ' Strake\'s aircraft, the ' + G.aircraftById(c.prize).name + ', is now in your hangar.'; }
      this.film(c.outro, () => {
        api.earn(pay, 'Chapter ' + (n + 1) + ' complete'); const m = Math.floor(S.t0 / 60), txt = c.bonus.map((b, i) => (ok[i] ? '✓ ' : '✗ ') + b[2]).join('.  ') + '.  Time ' + m + ':' + String(Math.floor(S.t0 % 60)).padStart(2, '0') + '. Reward ' + G.money(pay) + '.' + prize;
        this.clear(); music.play('hero'); api.endRound(last ? 'The Lantern War is over' : 'Chapter ' + (n + 1) + ' complete', txt, last ? 'Fly it again' : 'Next chapter: ' + CH[n + 1].name);
        $('sumStars').innerHTML = [0, 1, 2].map((i) => `<i class="${i < stars ? '' : 'no'}" style="animation-delay:${0.3 + i * 0.35}s">★</i>`).join(''); $('sumStars').classList.remove('hidden');
        for (let i = 0; i < stars; i++) setTimeout(() => G.audio.beep(880 + i * 220, 0.25, 0.1, 'triangle'), 400 + i * 350);
      });
    },
    // the aircraft was lost: called when the wreck summary is prepared
    failed() { radio.clear(); music.play('sad'); g.landNav = null; },
    clearProps() { if (S) { S.props.forEach(drop); S.props = []; } },
    // take everything of the story out of the world
    clear() {
      if (!g) return; film.stop(); radio.clear(); music.play(null); g.hotCity = null; g.forceSpec = null; $('sumStars').classList.add('hidden'); if (S) { this.clearProps(); this.dropStrake(); if (S.wing) g.scene.remove(S.wing); } while (props.length) drop(props[0]); clearCore(); S = null;
    },

    // ---------- the objective box
    show() {
      if (!S || !S.s) return; const s = S.s, L = ['CHAPTER ' + (S.n + 1) + ' · ' + S.c.name.toUpperCase()]; S.shown = Math.floor(S.t);
      S.c.steps.forEach((q, i) => {
        if (i < S.i) L.push('<span class="ok">✓ ' + q.text + '</span>'); else if (i > S.i) L.push('<span class="dim">○ ' + q.text + '</span>');
        else {
          let x = ''; if (q.type === 'gates' || q.type === 'reach' || q.type === 'photo') x = q.pts.length > 1 ? ' ' + S.p + ' / ' + q.pts.length : ''; else if (q.type === 'destroy' || q.type === 'gens') x = ' ' + (S.targets.length - S.left) + ' / ' + S.targets.length; else if (q.type === 'evade') x = ' ' + Math.max(0, Math.ceil(q.secs - S.st)) + ' s'; else if (q.type === 'chase') x = ' ' + Math.floor(S.p / q.secs * 100) + '%'; else if (q.type === 'core') x = ' ' + Math.round((core ? Math.max(0, core.hp) : 0) / 4 * 100) + '% left';
          L.push('<span class="now">▶ ' + q.text + x + '</span>'); if (q.under) L.push('<div class="meter"><i style="width:' + Math.round(S.meter * 100) + '%;background:' + (S.meter > 0.6 ? '#ff4b3a' : S.meter > 0.25 ? '#ffc341' : '#6dff8f') + '"></i></div>'); if (q.type === 'chase') L.push('<div class="meter"><i style="width:' + Math.min(100, S.p / q.secs * 100).toFixed(0) + '%"></i></div>'); if (q.hint) L.push('<span class="hint">' + q.hint + '</span>');
        }
      });
      const b = S.c.bonus.map((q) => { const bad = q[0] === 'time' ? S.t > q[1] : q[0] === 'hull' ? S.hull < q[1] : q[0] === 'alerts' ? S.alerts > q[1] : q[0] === 'bombs' ? S.bombs > q[1] : false; return '<span class="' + (bad ? 'dim' : 'tm') + '">' + (bad ? '✗' : '★') + ' ' + q[2] + '</span>'; });
      api.setObjective(L.concat(b));
    },
    // the sky is closed: no airliners in the way at the fields the story uses
    quietField(i) { const a = G.AIRPORTS[i]; if (a) g.traffic.forEach((t) => { if (t.kind === 'ap' && t.ap === a) { t.phase = 'wait'; t.wait = 400; t.model.visible = false; } }); },
    landMark() {
      S.s.at.forEach((q) => this.quietField(q));
      const f = g.flight; let b = null, bd = 1e12; S.s.at.forEach((q) => { const cv = q === 'cv', a = cv ? G.CARRIER : G.AIRPORTS[q], d = hyp(a.x - f.pos.x, a.z - f.pos.z) * (q === S.s.at[0] ? 0.6 : 1); if (d < bd) { bd = d; b = { x: a.x, z: cv ? a.z + 70 - 1700 : a.z, name: cv ? 'Carrier' : a.name }; } });
      g.landNav = { phase: 'rtb', rtb: b };
    },

    // ---------- every frame of flight
    update(dt) {
      this.side(dt); if (!S || g.state !== 'fly' || !S.s) return;
      const s = S.s, f = g.flight, w = g.world; S.t += dt; S.st += dt; if (f.health < S.hp - 5) g.samGrace = Math.max(g.samGrace, 10); S.hp = f.health; S.hull = Math.min(S.hull, f.health); // after a hit there is a moment to breathe
      if (g.hotCity && S.targets && s.type === 'destroy') w.sams.forEach((q) => { if (q.city === g.hotCity && S.targets.indexOf(q) < 0) q.cool = 60; }); // only the marked batteries fire
      if (!f.onGround) S.air = true;
      this.wingman(dt); animCore(dt); S.props.forEach((m, i) => { if (m.type === 'Group' && s.type === 'gates') { m.visible = i >= S.p; m.rotateZ(dt * 0.4); const k = i === S.p ? 1 + Math.sin(S.st * 5) * 0.03 : 0.8; m.scale.setScalar(k); } });
      if (core && core.alive && near([core.o.position.x, core.o.position.z], f.pos.y < core.gy + 60 ? 78 : 30) && f.pos.y < core.gy + 215) f.crash('Flew into the Core');
      // stealth: the radar slowly makes you out when you climb above the hills
      if (s.under && s.type !== 'evade') { const up = f.agl > s.under; if (S.st > 6) S.meter = clamp(S.meter + (up ? 0.16 + (f.agl - s.under) / 2500 : -0.12) * dt, 0, 1);
        if (S.meter >= 1) { S.meter = 0.5; S.alerts++; api.msg('Radar has you — get low', 'bad'); const q = this.site('Brackhollow'); if (q) api.launchMissile(q); if (S.alerts === 1) radio.say([['HADDAD', 'They see you! Get down between the hills.']]); } }
      if (g.ammo.length > 1 && (S.targets || s.type === 'sub') && !g.ammoCount()) { const i = g.ammo.findIndex((q) => q.count > 0 && !q.def.nuke); if (i >= 0) { g.weaponIdx = i; api.msg('Selected ' + g.ammo[i].def.name); } } // the rack is empty: take the next one
      if (g.ammo.length && (S.targets || s.type === 'sub') && g.ammo.every((a) => a.count <= 0)) { S.reload += dt; if (S.reload > 7) { S.reload = 0; g.ammo.forEach((a) => { a.count = a.max; }); api.msg('Bombs reloaded', ''); } }
      let ok = false;
      if (s.type === 'takeoff') ok = !f.onGround && f.agl > 90;
      else if (s.type === 'gates' || s.type === 'reach' || s.type === 'photo') {
        const p = s.pts[S.p], d3 = hyp(f.pos.x - p[0], f.pos.z - p[2], s.type === 'gates' ? f.pos.y - p[1] : 0); S.mark = { x: p[0], y: s.type === 'gates' ? p[1] : Math.max(p[1], w.groundHeight(p[0], p[2]) + 60), z: p[2], n: s.type === 'photo' ? 'CAMERA' : s.type === 'gates' ? 'GATE ' + (S.p + 1) : 'WAYPOINT', c: s.type === 'photo' ? '#ffc341' : '#6dff8f' };
        if (d3 < s.r && (s.type !== 'photo' || f.agl < 700)) { if (s.type === 'photo') S.shoot = true; else G.audio.beep(990, 0.18, 0.12, 'triangle'); if (S.props[S.p]) S.props[S.p].visible = false; this.mid(); S.p++; ok = S.p >= s.pts.length; if (!ok) this.show(); }
      } else if (s.type === 'evade') {
        if (S.st > 1.2 + S.shots * 11 && S.st < s.secs - 6 && !g.missiles.length) { S.shots++; const q = this.site(s.site); if (q) api.launchMissile(q); } ok = S.st > s.secs && !g.missiles.length;
      } else if (s.type === 'destroy' || s.type === 'gens') {
        const n = S.targets.filter((t) => t.alive).length; if (n < S.left) { const hit = S.last || S.targets.find((t) => !t.alive); S.left = n; if (n) { this.mid(); this.show(); api.msg(n + (n === 1 ? ' target left' : ' targets left'), 'big'); } else ok = true; if (!n && s.kill) { this.killCam(hit); return; } }
      } else if (s.type === 'core') ok = !core.alive;
      else if (s.type === 'sub') {
        const q = S.sub, d = hyp(q.m.position.x - f.pos.x, q.m.position.z - f.pos.z); if (q.alive) { if (!S.p) { q.t = 70; if (d < 5200) { S.p = 1; q.t = 86; this.mid(); } } const ld = g.impact && d < 6000 ? q.a + 7 / q.R * g.impactT : q.a; S.mark = { x: q.cx + Math.cos(ld) * q.R, y: G.SEA + 4, z: q.cz + Math.sin(ld) * q.R, // where it will be when a bomb released now comes down
 n: q.depth > 0.6 ? 'SUBMARINE, UNDER WATER' : 'SUBMARINE', c: '#ff8a3a', drop: q.depth <= 0.6 }; } else { this.killCam(q.m.position); return; }
      } else if (s.type === 'chase') ok = this.chase(dt);
      else if (s.type === 'land') {
        if (f.onGround && f.V < 3 && S.air) { const cv = w.onDeck(f.pos.x, f.pos.z), at = cv ? 'cv' : G.AIRPORTS.findIndex((a) => Math.abs(f.pos.x - a.x) < 700 && Math.abs(f.pos.z - a.z) < 1950); if (s.at.indexOf(at) >= 0) ok = true; else if (!S.wrong || S.t - S.wrong > 12) { S.wrong = S.t; api.msg('Wrong place. Land at the marker', 'bad'); } }
      }
      if (ok) { this.next(); return; }
      if (Math.floor(S.t) !== S.shown || (s.under && Math.abs(S.meter - (S.mShown || 0)) > 0.04)) { S.mShown = S.meter; this.show(); }
    },
    mid() { const m = S.s.mid; if (m && S.midN < m.length) radio.say([m[S.midN++]]); if (S.s.type === 'destroy' && m && S.left === 1 && S.midN < m.length) radio.say(m.slice(S.midN)), S.midN = m.length; },
    site(city) { const p = g.flight.pos; let b = null, bd = 1e12; g.world.sams.forEach((s) => { if (s.city !== city) return; const d = hyp(s.x - p.x, s.z - p.z); if (d < bd) { bd = d; b = s; } }); return b; },
    // the last hit of a step, seen from nearby in slow motion; the aircraft waits where it was
    killCam(p) {
      const y = Math.max(g.world.groundHeight(p.x, p.z), G.SEA) + 12, c = [p.x, y, p.z], a = Math.atan2(g.flight.pos.x - p.x, g.flight.pos.z - p.z) + 0.5;
      this.film([{ d: 1.5, slow: 0.4, cut: true, cam: ['orbit', c, 330, 95, a, a + 0.22, 48] }], () => this.next(), { quick: true });
    },
    // a story target within reach of a blast? returns true when something was hit
    blast(p, R, def) {
      if (!S) return false; let hit = false; const sub = S.s && S.s.type === 'sub', near = Math.max(48, R * 0.75); // a near miss is good enough here
      if (S.s && S.s.type === 'destroy') S.targets.forEach((t) => { if (t.alive && hyp(t.x - p.x, t.z - p.z) < near) { g.world.forNear(t.x, t.z, 40, (b) => { if (b.sam === t && b.alive) { g.world.destroy(b, 0, null); hit = true; } }); } });
      if (core && core.alive) {
        core.gens.forEach((q) => { if (q.alive && hyp(q.x - p.x, q.z - p.z) < Math.max(62, R * 0.85)) { q.alive = false; hit = true; q.orb.visible = false; const v = new V3(q.x, q.y, q.z); G.fx.explosion(v, 90, g.camera.position, {}); G.audio.explosion(g.camera.position.distanceTo(v), 2); G.fx.addEmitter({ x: q.x, y: q.y - 8, z: q.z, size: 11, life: 200, fire: 120 }); api.msg('Power station destroyed', 'big'); } });
        if (hyp(p.x - D.core.x, p.z - D.core.z) < 60 + R * 0.7) { hit = true; if (core.up) api.msg('The shield holds. Cut the power stations first', 'bad'); else { core.hp -= def.nuke ? 9 : clamp(def.power, 0.8, 3); this.mid(); G.fx.shake = Math.max(G.fx.shake, 0.5); if (core.hp <= 0) core.alive = false; else { api.msg('Direct hit on the Core', 'big'); G.fx.addEmitter({ x: p.x, y: core.gy + 20, z: p.z, size: 10, life: 90, fire: 60 }); this.show(); } } }
      }
      return hit || (sub && !S.sub.alive);
    },
    dropShield() { if (core) core.up = false; },
    burnCore(k) { if (!core) return; const x = D.core.x, z = D.core.z, y = core.gy; const q = [[40, 20, 30], [-35, 60, 20], [10, 130, -10], [0, 40, 0]][k], v = new V3(x + q[0], y + q[1], z + q[2]); G.fx.explosion(v, k === 3 ? 260 : 90, g.camera.position, {}); G.audio.explosion(300, 2 + k); core.alive = false; core.beam.visible = false; core.gens.forEach((m) => { m.bm.visible = false; });
      if (k === 3) { core.o.visible = false; G.fx.megaBlast(v, 520, g.camera.position); G.audio.megaBlast(900); core.gens.forEach((m) => { m.orb.visible = false; }); for (let i = 0; i < 5; i++) G.fx.addEmitter({ x: x + (Math.random() - 0.5) * 120, y: y + 6, z: z + (Math.random() - 0.5) * 120, size: 14, life: 200, fire: 150 }); } },

    // ---------- other aircraft: Rook on the wing, and Strake ahead
    wingman(dt) {
      const f = g.flight, sp = g.spec; if (!S.wingId) return;
      if (!S.wing) { if (f.agl < 160 || S.st < 3) return; S.wing = G.buildAircraft(G.aircraftById(S.wingId), { noCockpit: true, lights: true }); if (S.wing.userData.gear) S.wing.userData.gear.visible = false; (S.wing.userData.flames || []).forEach((q) => { q.visible = false; }); g.scene.add(S.wing); S.wo = new V3(90, 50, 900); S.wq = f.q.clone(); S.wing.visible = true; }
      const away = f.agl < 110 || f.gear > 0.5, W = 16 + sp.span, k = Math.sin(S.t * 0.31) * 5; _a.set(away ? 160 : W + k, away ? 190 : 4 + Math.sin(S.t * 0.47) * 2.5, away ? 260 : 14 + sp.length * 0.4 + k); S.wo.lerp(_a, 1 - Math.exp(-0.55 * dt)); S.wq.slerp(f.q, 1 - Math.exp(-2.6 * dt));
      _e.setFromQuaternion(S.wq, 'YXZ'); _e.z *= 0.45; _q.setFromEuler(_e); S.wing.position.copy(S.wo).applyQuaternion(_q).add(f.pos); const gh = g.world.groundHeight(S.wing.position.x, S.wing.position.z) + 40; if (S.wing.position.y < gh) S.wing.position.y = gh; S.wing.quaternion.copy(S.wq);
      S.wing.visible = hyp(S.wing.position.x - g.camera.position.x, S.wing.position.y - g.camera.position.y, S.wing.position.z - g.camera.position.z) > 14;
    },
    PATH: [[-37000, 36000], [-41500, 35200], [-46500, 27500], [-43500, 23800], [-37500, 26500], [-34500, 33500], [-36500, 39500], [-41500, 38600]],
    strake() {
      const m = G.buildAircraft(G.aircraftById('su57'), { noCockpit: true, lights: true, paint: { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' } }), f = g.flight; if (m.userData.gear) m.userData.gear.visible = false; g.scene.add(m);
      _a.set(0, 0, -1).applyQuaternion(f.q); _a.y = 0; _a.normalize(); return { m, pos: f.pos.clone().addScaledVector(_a, 1100).setY(Math.max(f.pos.y, g.world.groundHeight(f.pos.x, f.pos.z) + 500)), h: Math.atan2(-_a.x, -_a.z), i: 0, bank: 0, sp: 230, w: 0 };
    },
    dropStrake() { if (S && S.v) { g.scene.remove(S.v.m); S.v = null; } },
    chase(dt) {
      const v = S.v, f = g.flight, s = S.s, P = this.PATH[v.i % this.PATH.length], dx = P[0] - v.pos.x, dz = P[1] - v.pos.z; if (hyp(dx, dz) < 1100) v.i++;
      let e = Math.atan2(-dx, -dz) - v.h; e = Math.atan2(Math.sin(e), Math.cos(e)); const d = v.pos.distanceTo(f.pos), want = clamp(e * 0.8 + Math.sin(S.t * 0.55) * 0.09, -0.24, 0.24); v.w += (want - v.w) * Math.min(1, dt * 1.6); v.h += v.w * dt;
      v.sp += (clamp(d < 500 ? 285 : d > 2200 ? 165 : 285 - (d - 500) * 0.07, 165, 285) - v.sp) * Math.min(1, dt * 0.6); // he waits for you a little, and runs when you are on top of him
      const y = Math.max(g.world.groundHeight(v.pos.x, v.pos.z), g.world.groundHeight(v.pos.x - Math.sin(v.h) * 900, v.pos.z - Math.cos(v.h) * 900)) + 620 + Math.sin(S.t * 0.23) * 240; const vy = clamp((y - v.pos.y) * 0.25, -60, 60);
      v.pos.x -= Math.sin(v.h) * v.sp * dt; v.pos.z -= Math.cos(v.h) * v.sp * dt; v.pos.y += vy * dt; v.bank += (Math.atan(v.w * v.sp / 9.81) - v.bank) * Math.min(1, dt * 2.5);
      _e.set(Math.atan2(vy, v.sp), v.h, v.bank, 'YXZ'); v.m.position.copy(v.pos); v.m.quaternion.setFromEuler(_e); const ab = v.sp > 240; (v.m.userData.flames || []).forEach((q) => { q.visible = ab; q.scale.set(1, 1, 0.8 + Math.random() * 0.3); });
      if (Math.abs(v.w) > 0.12) (v.m.userData.tips || []).forEach((q) => { _b.set(q[0], q[1], q[2]).applyQuaternion(v.m.quaternion).add(v.pos); G.fx.trail(_b.x, _b.y, _b.z, 1, 0.35, 1.6); });
      _a.copy(v.pos).sub(f.pos).normalize(); _b.set(0, 0, -1).applyQuaternion(f.q); const on = d < s.dist && _a.dot(_b) > 0.72; if (on) S.p += dt; S.mark = { x: v.pos.x, y: v.pos.y, z: v.pos.z, n: on ? 'READING CODES' : 'STRAKE', c: on ? '#6dff8f' : '#ff4b3a' };
      if (on && Math.random() < dt * 5) G.audio.beep(1800 + Math.random() * 900, 0.03, 0.025, 'square'); if (S.midN < (s.mid || []).length && S.p > s.secs * (S.midN + 1) / 3) this.mid();
      if (d < 26) { G.fx.explosion(v.pos, 30, g.camera.position, { air: true }); f.crash('Collision with Strake'); }
      return S.p >= s.secs;
    },
    onEvent(ev) { if (S && ev.type === 'touchdown') S.soft = ev.sink; if (S && ev.type === 'bomb') { S.bombs++; } },

    // ---------- marker on the head-up display
    hud(x) {
      const m = S && S.mark; if (!m || g.landNav) return;
      const W = g.W, H = g.H, cam = g.camera, f = g.flight, d = hyp(m.x - f.pos.x, m.y - f.pos.y, m.z - f.pos.z), lab = m.n + ' ' + (d / 1000).toFixed(1) + 'km';
      if (g.view === 1) { // the outside view has no markers in the picture, only the ring on the map
        _a.set(m.x, m.y, m.z).applyMatrix4(cam.matrixWorldInverse); const front = _a.z < -0.5, ang = Math.atan2(-_a.y, _a.x); _a.applyMatrix4(cam.projectionMatrix); const px = (_a.x * 0.5 + 0.5) * W, py = (-_a.y * 0.5 + 0.5) * H;
        x.strokeStyle = x.fillStyle = m.c; x.lineWidth = 2; x.textAlign = 'center'; x.font = '12px Consolas, monospace';
        if (front && px > 40 && px < W - 40 && py > 40 && py < H - 40) { const s = 12 + Math.sin(performance.now() * 0.006) * 2; x.beginPath(); x.moveTo(px, py - s); x.lineTo(px + s, py); x.lineTo(px, py + s); x.lineTo(px - s, py); x.closePath(); x.stroke(); x.fillText(lab, px, py - s - 9); }
        else { const r = Math.min(W, H) * 0.36, ax = W / 2 + Math.cos(ang) * r, ay = H / 2 + Math.sin(ang) * r; x.save(); x.translate(ax, ay); x.rotate(ang); x.beginPath(); x.moveTo(-10, -9); x.lineTo(8, 0); x.lineTo(-10, 9); x.stroke(); x.restore(); x.fillText(lab, ax, ay + 24); }
        if (m.drop && g.impact && hyp(g.impact.x - m.x, g.impact.z - m.z) < 60 && performance.now() % 300 < 190) { x.fillStyle = '#ffc341'; x.font = 'bold 20px Consolas, monospace'; x.fillText('RELEASE', W / 2, H * 0.62); }
      }
      if (g.view === 1 && !g.fullHud && g.spec.id !== 'f35') return; // the bare cockpit view has no map to put a ring on
      const R = g.mapRange, k = 88 / R, yaw = f.euler().y; let mx = (m.x - f.pos.x) * k, mz = (m.z - f.pos.z) * k; const c = Math.cos(yaw), s = Math.sin(yaw), rx = mx * c - mz * s, rz = mx * s + mz * c, l = hyp(rx, rz), q = l > 82 ? 82 / l : 1; x.strokeStyle = m.c; x.beginPath(); x.arc(108 + rx * q, H - 108 + rz * q, 6, 0, 6.283); x.stroke();
    },
    // straight after the picture is drawn: the recon camera takes a real photograph of it
    afterRender() {
      if (!S || !S.shoot) return; S.shoot = false; const old = $('storyPhoto'); if (old) old.remove(); const d = C.el('div', 'storyPhoto', '<canvas width="600" height="340"></canvas><div>RELAY ' + S.p + ' · CONFIRMED</div>'), c = d.querySelector('canvas').getContext('2d'), s = g.renderer.domElement, h = Math.min(s.height, s.width * 340 / 600), w = h * 600 / 340;
      try { c.drawImage(s, (s.width - w) / 2, (s.height - h) / 2, w, h, 0, 0, 600, 340); } catch (e) { /* no picture */ } c.strokeStyle = '#fff'; c.lineWidth = 2; c.strokeRect(210, 100, 180, 140); G.fx.flash = 0.8; G.audio.pop(); setTimeout(() => d.remove(), 5300);
    },
    // every frame of a film
    cine(dt) { animCore(dt); film.tick(dt); },
    get slow() { return film.on ? film.slow : 1; }, get focus() { return film.focus; },
    skip(all) { film.skip(all); },
    // every frame, whatever the game is doing
    tick(dt) { if (g.state === 'fly') radio.tick(dt); music.tick(g.state === 'cine' ? 1 : g.state === 'fly' && S ? 0.42 : g.state === 'dead' && S ? 0.5 : g.state === 'pause' && !$('summary').classList.contains('hidden') ? 0.7 : 0); },

    // ---------- side quests: watched in every mode
    side(dt) {
      if (g.state !== 'fly') return; const f = g.flight, p = f.pos, fly = !f.onGround;
      if (f.mach > 1 && !g.spec.rocket) this.job('boom', 1);
      if (fly && g.time > 20 && f.V > 50 && f.agl < 150 && near([G.DEVHOUSE.x, G.DEVHOUSE.z], 260)) this.job('home', 1);
      if (fly && !g.spec.rocket) { if (p.y > 14000) this.job('high', 1); if (f.agl < 60 && f.ias * G.KTS > 300) this.job('low', dt, true); }
      if (g.spec.rocket && p.y > 100000 && f.moonDist > 0) this.job('space', 1);
      const a = g.weather.air; if (fly && a && a.kind === 'storm' && a.cloud > 0.3) this.job('storm', dt, true);
      if (f.onGround && f.V < 2 && g.hasFlown) { const i = G.AIRPORTS.findIndex((q) => Math.abs(p.x - q.x) < 600 && Math.abs(p.z - q.z) < 1900); if (i >= 0) this.once('airports', i); else if (g.world.onDeck(p.x, p.z)) this.job('carrier', 1); }
      if (fly && g.balloons) for (let i = 0; i < g.balloons.length; i++) { const b = g.balloons[i]; if (b.alive && Math.abs(b.m.position.x - p.x) < 130 && b.m.position.distanceTo(p) < 130) this.once('balloons', i); }
    },
    once(id, i) { const L = this._seen || (this._seen = {}), k = id + i; const st = sv.side[id] || { n: 0, l: [] }; if (st.done || L[k] || (st.l || []).indexOf(i) >= 0) return; L[k] = 1; st.l = (st.l || []).concat(i); sv.side[id] = st; this.job(id, 1); },
    job(id, n, quiet) {
      const q = D.side.find((s) => s[0] === id), st = sv.side[id] || (sv.side[id] = { n: 0 }); if (!q || st.done) return; const was = Math.floor(st.n); st.n += n;
      if (st.n >= q[2]) { st.done = true; persist(); api.earn(q[3], 'Side quest done: ' + q[1]); } else if (!quiet || Math.floor(st.n / 5) !== Math.floor(was / 5)) { persist(); if (!quiet) api.msg('Side quest: ' + q[1] + ' ' + Math.floor(st.n) + ' / ' + q[2], ''); }
    },

    // ---------- hangar menu
    menu() {
      $('storyList').innerHTML = CH.map((c, i) => { const d = sv.done[i], lock = i > sv.open; return `<button data-i="${i}" class="${i === sv.sel ? 'on' : ''}"${lock ? ' disabled' : ''}><i>${i + 1}</i>${lock ? 'Locked' : c.name}<em>${d ? '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars) : sv.cp && sv.cp.ch === i ? 'in progress' : ''}</em></button>`; }).join('');
      $('storyList').querySelectorAll('button').forEach((b) => { b.onclick = () => { sv.sel = +b.dataset.i; persist(); api.modeUI(); }; });
      const tot = Object.values(sv.done).reduce((n, d) => n + d.stars, 0); $('storyTag').textContent = Object.keys(sv.done).length ? tot + ' / ' + CH.length * 3 + ' ★' : 'New';
      const cp = sv.cp && sv.cp.ch === sv.sel; $('storyFrom').parentNode.classList.toggle('hidden', !cp); if (!cp) $('storyFrom').value = 'cp'; $('storyMusic').checked = music.on;
      return CH[sv.sel];
    },
    brief() { const c = CH[sv.sel], cp = sv.cp && sv.cp.ch === sv.sel; return c.about + ' You fly the ' + G.aircraftById(c.plane).name + ', lent by the squadron.' + (cp ? ' Checkpoint: ' + c.steps[sv.cp.i].text + '.' : ''); },
    label() { const cp = sv.cp && sv.cp.ch === sv.sel && $('storyFrom').value === 'cp'; return (cp ? 'Continue' : 'Play') + ' chapter ' + (sv.sel + 1); },
    log() {
      const row = (done, name, note, right) => `<div class="quest${done ? ' done' : ''}"><i>${done ? '✓' : '○'}</i><b>${name}</b><em>${right}</em><small>${note}</small></div>`;
      $('qMain').innerHTML = CH.map((c, i) => { const d = sv.done[i], lock = i > sv.open; return row(!!d, (i + 1) + '. ' + (lock ? 'Locked' : c.name), lock ? 'Finish the chapter before it.' : c.bonus.map((b) => b[2]).join('. ') + '.', d ? '★'.repeat(d.stars) + '☆'.repeat(3 - d.stars) : lock ? '' : G.money(c.reward)); }).join('');
      $('qSide').innerHTML = D.side.map((q) => { const s = sv.side[q[0]] || { n: 0 }; return row(!!s.done, q[1], q[4], s.done ? 'Done' : (q[2] > 1 ? Math.floor(s.n) + ' / ' + q[2] + ' · ' : '') + G.money(q[3])); }).join('');
      $('quests').classList.remove('hidden');
    }
  };

  function buildUI() {
    C.el('div', 'quests', '<div class="box wide"><h2>Quest log</h2><h3>The Lantern War</h3><div id="qMain"></div><h3>Side quests, open in every mode</h3><div id="qSide"></div><button id="qClose" class="primary">Close</button><button id="qReset">Erase story progress</button></div>').className = 'overlay hidden';
    $('quests').style.zIndex = 13; const st = document.createElement('div'); st.id = 'sumStars'; st.className = 'hidden'; $('sumTitle').after(st);
    const rs = $('qReset'); $('qClose').onclick = () => { $('quests').classList.add('hidden'); rs.textContent = 'Erase story progress'; rs._sure = false; };
    rs.onclick = () => { if (!rs._sure) { rs._sure = true; rs.textContent = 'Press again to erase all chapters and side quests'; return; } rs._sure = false; rs.textContent = 'Erase story progress'; sv = { v: 1, open: 0, sel: 0, done: {}, cp: null, side: {}, music: sv.music }; Story._seen = {}; persist(); Story.log(); if (g.state === 'hangar') api.modeUI(); };
    $('btnQuests').onclick = $('btnQuests2').onclick = () => Story.log(); $('storyFrom').onchange = () => api.modeUI(); $('storyMusic').onchange = (e) => { sv.music = music.on = e.target.checked; persist(); };
  }
})();
