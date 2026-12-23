// Cinema: the film side of story mode. Camera shots, aircraft that act in them, letterbox bars, subtitles with animated
// speaker portraits, video effects (glitch, camera feed, flash, slow motion) and a small synthesised score.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, clamp = G.clamp, lerp = G.lerp, ease = (k) => k * k * (3 - 2 * k);
  const el = (tag, id, html, parent) => { const d = document.createElement(tag); if (id) d.id = id; if (html) d.innerHTML = html; (parent || document.body).appendChild(d); return d; };

  // ---------- the cast. look: how the portrait is drawn; tone: pitch of the radio blips
  const CAST = G.CAST = {
    NARR: { name: '', tone: 0 },
    HADDAD: { name: 'Commander Haddad', tone: 330, col: '#7fc4ff', skin: '#b98260', hair: '#2a1d18', look: 'cap' },
    ROOK: { name: 'Rook', tone: 250, col: '#8dffa6', helmet: '#d9dde0', visor: '#e08a2c', look: 'pilot' },
    OWEIS: { name: 'Dr. Oweis', tone: 290, col: '#ffd98a', skin: '#c99872', hair: '#6d6a66', look: 'doctor' },
    STRAKE: { name: 'Colonel Strake', tone: 130, col: '#ff6a58', helmet: '#1a1b1f', visor: '#c81e1e', look: 'pilot' }
  };

  // ---------- animated portrait, drawn at 128 x 128
  function portrait(c, who, t, talk) {
    const x = c.getContext('2d'), p = CAST[who], S = c.width / 128; if (!p || !p.look) return;
    x.setTransform(S, 0, 0, S, 0, 0); const bad = who === 'STRAKE';
    let g = x.createRadialGradient(64, 50, 8, 64, 64, 92); g.addColorStop(0, bad ? '#4a1512' : '#2b4a63'); g.addColorStop(1, '#070b10'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const jit = bad && Math.random() < 0.06 ? (Math.random() - 0.5) * 14 : 0, bob = Math.sin(t * 1.7) * 0.8 + (talk ? Math.sin(t * 9) * 0.7 : 0), open = talk ? 1.2 + Math.abs(Math.sin(t * 13) * Math.sin(t * 7.3)) * 5 : 0.6;
    x.save(); x.translate(jit, bob);
    const E = (cx, cy, rx, ry, f, a, b) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, a === undefined ? 0 : a, b === undefined ? 6.2832 : b); x.fillStyle = f; x.fill(); };
    const P = (f, pts) => { x.beginPath(); pts.forEach((q, i) => (i ? (q.length > 2 ? x.quadraticCurveTo(q[0], q[1], q[2], q[3]) : x.lineTo(q[0], q[1])) : x.moveTo(q[0], q[1]))); x.closePath(); x.fillStyle = f; x.fill(); };
    if (p.look === 'pilot') {
      P(bad ? '#23262b' : '#4b5a3c', [[8, 132], [14, 104, 44, 98], [84, 98], [114, 104, 120, 132]]); // flight suit
      P('#15181c', [[44, 98], [64, 112, 84, 98], [80, 112], [64, 122, 48, 112]]);
      P(bad ? '#30343a' : '#9aa07a', [[28, 132], [40, 100], [48, 98], [40, 132]]); P(bad ? '#30343a' : '#9aa07a', [[100, 132], [88, 100], [80, 98], [88, 132]]); // harness
      g = x.createLinearGradient(24, 10, 104, 100); g.addColorStop(0, p.helmet === '#1a1b1f' ? '#555a62' : '#ffffff'); g.addColorStop(0.45, p.helmet); g.addColorStop(1, '#0b0c0e');
      P(g, [[24, 66], [20, 12, 64, 10], [108, 12, 104, 66], [104, 92, 88, 100], [40, 100], [24, 92, 24, 66]]); // shell
      if (bad) { P('#c81e1e', [[60, 10], [68, 10], [70, 34], [58, 34]]); } else { P('#1f6fd0', [[34, 26], [46, 15], [52, 34], [36, 42]]); P('#1f6fd0', [[94, 26], [82, 15], [76, 34], [92, 42]]); }
      g = x.createLinearGradient(30, 34, 98, 70); g.addColorStop(0, '#0a0b0d'); g.addColorStop(0.3, p.visor); g.addColorStop(0.55, '#2a120a'); g.addColorStop(1, '#050506');
      P(g, [[30, 44], [64, 28, 98, 44], [100, 62, 90, 70], [64, 78, 38, 70], [28, 62, 30, 44]]); // visor
      x.globalAlpha = 0.5; P('#ffffff', [[37, 45], [50, 38, 60, 38], [50, 46, 40, 58]]); x.globalAlpha = 1;
      g = x.createLinearGradient(44, 70, 84, 104); g.addColorStop(0, '#4a4f54'); g.addColorStop(1, '#17191c'); P(g, [[44, 70], [64, 78, 84, 70], [84, 92, 74, 102], [54, 102], [44, 92, 44, 70]]); // mask
      E(64, 91, 8, 7, '#0c0d0f'); E(64, 91, 5, 4.4, talk ? '#5a6167' : '#2b2f33'); x.strokeStyle = '#24272b'; x.lineWidth = 7; x.beginPath(); x.moveTo(64, 100); x.quadraticCurveTo(70, 122, 98, 134); x.stroke();
    } else {
      const doc = p.look === 'doctor', sk = p.skin, dk = 'rgba(40,14,6,0.35)';
      P(doc ? '#dfe4e6' : '#22344c', [[6, 132], [14, 106, 46, 100], [82, 100], [114, 106, 122, 132]]); // coat or uniform
      if (doc) { P('#48627a', [[48, 100], [64, 126], [80, 100]]); P('#c3cace', [[46, 100], [56, 132], [34, 132]]); P('#c3cace', [[82, 100], [72, 132], [94, 132]]); }
      else { P('#e9edf0', [[52, 100], [64, 122], [76, 100]]); P('#11161d', [[60, 108], [68, 108], [70, 132], [58, 132]]); P('#d9b45a', [[16, 112], [36, 105], [37, 110], [17, 117]]); P('#d9b45a', [[112, 112], [92, 105], [91, 110], [111, 117]]); }
      P(sk, [[52, 82], [76, 82], [78, 104], [64, 114, 50, 104]]); P(dk, [[52, 88], [64, 100, 76, 88], [77, 100], [64, 108, 51, 100]]); // neck
      if (!doc) P(p.hair, [[36, 48], [30, 84, 44, 92], [84, 92], [98, 84, 92, 48]]);
      E(40, 62, 4.5, 8, sk); E(88, 62, 4.5, 8, sk);
      P(sk, [[41, 44], [64, 18, 87, 44], [90, 72, 78, 88], [64, 99, 50, 88], [38, 72, 41, 44]]); // face
      g = x.createLinearGradient(40, 0, 92, 0); g.addColorStop(0, 'rgba(255,225,190,0.25)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(30,8,0,0.45)'); P(g, [[41, 44], [64, 18, 87, 44], [90, 72, 78, 88], [64, 99, 50, 88], [38, 72, 41, 44]]);
      const blink = t % 3.7 < 0.13 ? 0.12 : 1;
      [53, 75].forEach((ex) => { E(ex, 58, 5.4, 3.3 * blink, '#f3efe9'); E(ex + Math.sin(t * 0.6) * 1.2, 58, 2.5, 2.8 * blink, '#2a1a12'); E(ex + 1 + Math.sin(t * 0.6) * 1.2, 57, 0.8, 0.8 * blink, '#ffffff'); x.strokeStyle = p.hair; x.lineWidth = 2.4; x.beginPath(); x.moveTo(ex - 7, 51.5); x.quadraticCurveTo(ex, 48, ex + 7, 51.5); x.stroke(); });
      x.strokeStyle = 'rgba(70,28,12,0.55)'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(65, 58); x.quadraticCurveTo(69, 71, 62, 72); x.stroke();
      E(64, 81, 8.5, open * 0.75 + 0.5, '#4c1512'); if (open > 2.4) { x.fillStyle = '#f1ebe4'; x.fillRect(58, 81 - open * 0.55, 12, 1.5); }
      x.strokeStyle = 'rgba(120,48,38,0.9)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(55, 80.5); x.quadraticCurveTo(64, 77.5 - open * 0.3, 73, 80.5); x.stroke();
      if (doc) { P(p.hair, [[39, 52], [34, 20, 64, 16], [94, 20, 89, 52], [86, 36, 74, 32], [54, 32], [42, 36, 39, 52]]); P('rgba(109,106,102,0.75)', [[42, 72], [46, 96, 64, 100], [82, 96, 86, 72], [80, 80, 75, 76], [64, 73, 53, 76], [48, 80, 42, 72]]); E(64, 81, 7.5, open * 0.7 + 0.5, '#4c1512');
        x.strokeStyle = '#1c1f22'; x.lineWidth = 2; [53, 75].forEach((ex) => { x.beginPath(); x.ellipse(ex, 58, 9, 7.5, 0, 0, 7); x.stroke(); }); x.beginPath(); x.moveTo(62, 57); x.lineTo(66, 57); x.stroke(); }
      else { P('#1a283b', [[33, 40], [30, 18, 64, 12], [98, 18, 95, 40]]); P('#0c1118', [[34, 38], [64, 30, 94, 38], [96, 46], [64, 38, 32, 46]]); E(64, 25, 5, 5, '#d9b45a'); x.strokeStyle = '#22272e'; x.lineWidth = 3; x.beginPath(); x.moveTo(90, 62); x.quadraticCurveTo(92, 82, 74, 86); x.stroke(); E(90, 61, 5, 8, '#15181c'); }
    }
    x.restore();
    // the picture arrives over a radio link: scan lines, a rolling bar, now and then a tear
    x.fillStyle = 'rgba(0,0,0,0.22)'; for (let y = 0; y < 128; y += 3) x.fillRect(0, y, 128, 1);
    const ry = (t * 40) % 170 - 30; g = x.createLinearGradient(0, ry, 0, ry + 26); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, ry, 128, 26);
    if (Math.random() < (bad ? 0.12 : 0.025)) { const y = Math.random() * 110, h = 4 + Math.random() * 14; x.drawImage(c, 0, y * S, 128 * S, h * S, (Math.random() - 0.5) * 22, y, 128, h); }
  }

  // ---------- music: chords, bass, arpeggio and drums, scheduled a little ahead of the clock
  const M = { // tempo, chords (root MIDI note, minor?), and how loud each part is
    calm: { bpm: 72, ch: [[57, 1], [53, 0], [60, 0], [55, 0]], pad: 0.05, arp: 0.045, bass: 0.05, drum: 0, step: 2 },
    tense: { bpm: 100, ch: [[50, 1], [50, 1], [46, 0], [45, 0]], pad: 0.045, arp: 0.018, bass: 0.1, drum: 0.25, step: 1 },
    action: { bpm: 138, ch: [[52, 1], [48, 0], [45, 1], [47, 0]], pad: 0.05, arp: 0.028, bass: 0.13, drum: 0.7, step: 1 },
    dark: { bpm: 60, ch: [[49, 1], [50, 1], [49, 1], [44, 0]], pad: 0.075, arp: 0.012, bass: 0.13, drum: 0.12, step: 4 },
    sad: { bpm: 62, ch: [[57, 1], [52, 1], [53, 0], [50, 1]], pad: 0.06, arp: 0.05, bass: 0.04, drum: 0, step: 2 },
    hero: { bpm: 96, ch: [[60, 0], [55, 0], [57, 1], [53, 0]], pad: 0.07, arp: 0.045, bass: 0.1, drum: 0.45, step: 1, lead: 0.05 }
  };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const music = {
    mood: null, bus: null, n: 0, at: 0, on: true, level: 1, fade: 0,
    play(m) { if (m === this.mood) return; this.mood = m; this.n = 0; this.at = 0; },
    // level: 0 silent .. 1 film; called every frame
    tick(level) {
      const A = G.audio, c = A.ctx; if (!c) return;
      if (!this.bus) { this.bus = c.createGain(); this.bus.gain.value = 0; this.bus.connect(A.master); }
      const v = this.on && this.mood ? level : 0; if (v !== this.fade) { this.fade = v; this.bus.gain.setTargetAtTime(v, c.currentTime, v ? 0.5 : 0.35); }
      if (!v) { this.at = 0; return; }
      const m = M[this.mood], beat = 30 / m.bpm; if (this.at < c.currentTime) this.at = c.currentTime + 0.05; // eighth notes
      while (this.at < c.currentTime + 0.3) { this.note(m, this.n++, this.at, beat); this.at += beat; }
    },
    osc(t, d, f, v, type, cut, att) {
      const c = G.audio.ctx, o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(); o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.value = cut;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + att); g.gain.setValueAtTime(v, t + Math.max(att, d * 0.55)); g.gain.linearRampToValueAtTime(0.0001, t + d); o.connect(l); l.connect(g); g.connect(this.bus); o.start(t); o.stop(t + d + 0.05);
    },
    hit(t, d, f, v, buf, type) { const c = G.audio.ctx, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = buf; l.type = type || 'lowpass'; l.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(l); l.connect(g); g.connect(this.bus); s.start(t, Math.random() * 2); s.stop(t + d); },
    note(m, n, t, b) {
      const bar = Math.floor(n / 8) % 4, i = n % 8, ch = m.ch[bar], r = ch[0], tri = [0, ch[1] ? 3 : 4, 7, 12], A = G.audio;
      if (i === 0) tri.slice(0, 3).forEach((q) => { [-0.06, 0.07].forEach((d) => this.osc(t, b * 8.6, hz(r + q + d), m.pad * 0.5, 'sawtooth', 700 + 500 * m.drum, b * 1.6)); });
      if (m.drum > 0.3 ? i % 2 === 0 || i === 3 : i % 4 === 0) this.osc(t, b * 1.5, hz(r - 24 + (i === 6 ? 7 : 0)), m.bass, 'sawtooth', 320, 0.015);
      if (n % m.step === 0) this.osc(t, b * 2.4, hz(r + 12 + tri[[0, 2, 3, 1, 2, 3, 2, 1][i]]), m.arp, 'triangle', 3800, 0.01);
      if (m.drum && (i === 0 || (m.drum > 0.4 && i === 4))) { const c = A.ctx, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); g.gain.setValueAtTime(0.5 * m.drum, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.32); }
      if (m.drum > 0.4 && (i === 2 || i === 6)) this.hit(t, 0.17, 1700, 0.16 * m.drum, A.white, 'bandpass');
      if (m.drum > 0.2) this.hit(t, 0.04, 7000, 0.05 * m.drum, A.white, 'highpass');
      if (m.lead && i % 2 === 0) this.osc(t, b * 2.2, hz(r + 12 + [7, 7, 12, 4][(i >> 1) % 4] - (ch[1] && (i >> 1) % 4 === 3 ? 1 : 0)), m.lead, 'sawtooth', 1500, 0.05);
    }
  };

  // ---------- page furniture
  const ui = {}; let built = false;
  function build() {
    if (built) return; built = true;
    ui.root = el('div', 'cine', '<div class="bar top"></div><div class="bar bot"></div><div id="cineFx"></div><div id="cineFade"></div><div id="cineCard"><small></small><h2></h2><p></p></div><div id="cineSub"><canvas width="192" height="192"></canvas><div><b></b><p></p></div></div><button id="cineSkip">Skip film (Esc)</button><span id="cineHint">Enter: next</span>');
    ui.fx = document.getElementById('cineFx'); ui.fade = document.getElementById('cineFade'); ui.card = document.getElementById('cineCard'); ui.sub = document.getElementById('cineSub'); ui.face = ui.sub.querySelector('canvas'); ui.name = ui.sub.querySelector('b'); ui.text = ui.sub.querySelector('p');
    document.getElementById('cineSkip').onclick = (e) => { e.target.blur(); film.skip(true); };
    ui.radio = el('div', 'radio', '<canvas width="168" height="168"></canvas><div><b></b><p></p></div>'); ui.rface = ui.radio.querySelector('canvas'); ui.rname = ui.radio.querySelector('b'); ui.rtext = ui.radio.querySelector('p');
  }
  const readTime = (s) => 1.3 + s.length * 0.052;
  function type(node, s, t) { const n = Math.min(s.length, Math.floor(t * 48)); if (node._n !== n || node._s !== s) { node._n = n; node._s = s; node.textContent = s.slice(0, n); return n < s.length && n % 3 === 1; } return false; }
  const blip = (who) => { const p = CAST[who]; if (p && p.tone) G.audio.beep(p.tone * (0.94 + Math.random() * 0.12), 0.035, 0.018, 'triangle'); };

  // ---------- radio: lines spoken while the player is flying
  const radio = {
    q: [], cur: null, t: 0,
    say(lines) { (lines || []).forEach((l) => this.q.push(l)); },
    clear() { this.q.length = 0; this.cur = null; if (built) ui.radio.classList.remove('on'); },
    tick(dt) {
      if (!built) return;
      if (!this.cur && this.q.length) { this.cur = this.q.shift(); this.t = 0; ui.rname.textContent = CAST[this.cur[0]].name; ui.rname.style.color = CAST[this.cur[0]].col; ui.radio.style.borderColor = CAST[this.cur[0]].col; ui.radio.classList.add('on'); if (G.audio.ctx) G.audio._burst(G.audio.ctx.currentTime, 0.07, 5000, 0.07, G.audio.white, 2); }
      if (!this.cur) return;
      this.t += dt; const [who, s] = this.cur; if (type(ui.rtext, s, this.t)) blip(who);
      portrait(ui.rface, who, this.t, this.t * 48 < s.length + 10);
      if (this.t > readTime(s) + 0.4) { this.cur = null; if (!this.q.length) ui.radio.classList.remove('on'); }
    }
  };

  // ---------- film: a list of shots, one after another
  const _p = new V3(), _l = new V3(), _q = new T.Quaternion(), _e = new T.Euler(0, 0, 0, 'YXZ'), _m = new T.Matrix4(), v3 = (a) => (typeof a === 'function' ? a() : a), at = (o, a, b, k) => o.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
  const film = {
    on: false, shots: [], i: 0, t: 0, actors: {}, focus: new V3(), slow: 1, shake: 0, glitch: 0, missiles: [],
    play(g, shots, done, opt) {
      build(); this.g = g; this.shots = shots.filter(Boolean); this.done = done; this.opt = opt || {}; this.i = -1; this.on = true; this.missiles.length = 0;
      document.body.classList.add('cine'); ui.root.classList.toggle('quick', !!this.opt.quick); ui.fade.style.opacity = this.opt.quick ? 0 : 1; this.next();
    },
    next() {
      this.i++; this.clearActors(this.shots[this.i] && this.shots[this.i].keep);
      const s = this.s = this.shots[this.i]; if (!s) return this.end();
      this.t = 0; this.line = -1; this.lineT = 1e9; this.ev = (s.ev || []).slice().sort((a, b) => a[0] - b[0]); this.lead = s.lead === undefined ? 0.5 : s.lead;
      this.dur = Math.max(s.d || 0, (s.say || []).reduce((n, l) => n + readTime(l[1]), this.lead + (s.say ? 0.5 : 0)));
      (s.act || []).forEach((a) => { if (!this.actors[a.key]) this.spawn(a); else Object.assign(this.actors[a.key], { a }); });
      ui.root.dataset.look = s.look || ''; if (s.look === 'glitch') this.glitch = 0.5; if (s.music) music.play(s.music);
      ui.sub.classList.remove('on'); ui.card.classList.toggle('on', !!s.card); ui.card.classList.toggle('mega', !!(s.card && s.card.mega));
      if (s.card) { ui.card.children[0].textContent = s.card.top || ''; ui.card.children[1].textContent = s.card.title || ''; ui.card.children[2]._n = -1; this.cardText = s.card.text || ''; }
      this.g.model.visible = !s.hideMe; this.pose(0);
    },
    spawn(a) {
      const spec = G.aircraftById(a.id), m = G.buildAircraft(spec, { noCockpit: true, lights: true, paint: a.paint || null }); m.visible = true; this.g.scene.add(m);
      if (m.userData.gear) m.userData.gear.visible = !!a.gear; (m.userData.flames || []).forEach((f) => { f.visible = !!a.ab; }); this.actors[a.key] = { m, a, spec, pos: new V3() };
    },
    clearActors(keep) { Object.keys(this.actors).forEach((k) => { if (keep) return; this.g.scene.remove(this.actors[k].m); delete this.actors[k]; }); this.missiles.forEach((q) => this.g.scene.remove(q.m)); this.missiles.length = 0; },
    // where everything stands, t seconds into the shot
    pose(dt) {
      const s = this.s, g = this.g, k = clamp(this.t / this.dur, 0, 1), cam = g.camera;
      Object.keys(this.actors).forEach((n) => {
        const o = this.actors[n], a = o.a, A = v3(a.from), B = v3(a.to), kk = a.ease ? ease(k) : k; at(_p, A, B, kk); _p.y += Math.sin(this.t * 0.9 + (a.ph || 0)) * (a.bob === undefined ? 0.6 : a.bob); o.pos.copy(_p); o.m.position.copy(_p);
        const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], h = Math.hypot(dx, dz); _e.set(Math.atan2(dy, h) + (a.pitch || 0), Math.atan2(-dx, -dz), (a.bank || 0) + (a.bank1 !== undefined ? (a.bank1 - (a.bank || 0)) * ease(k) : 0) + Math.sin(this.t * 0.7 + (a.ph || 0)) * 0.02, 'YXZ'); o.m.quaternion.setFromEuler(_e);
        if (a.ab) (o.m.userData.flames || []).forEach((f) => f.scale.set(1, 1, 0.85 + Math.random() * 0.3));
        if (a.trail && dt) (o.m.userData.tips || []).forEach((q) => { _l.set(q[0], q[1], q[2]).applyQuaternion(o.m.quaternion).add(_p); G.fx.trail(_l.x, _l.y, _l.z, 0.8, 0.35, 2.2); });
        if (a.smoke && dt) { _l.set(0, 0, o.spec.length * 0.4).applyQuaternion(o.m.quaternion).add(_p); G.fx.darkTrail(_l.x, _l.y, _l.z, 2.5); }
      });
      const c = s.cam, m = c[0], K = c[c.length - 1] === 'linear' ? k : ease(k); let fov = 50; cam.up.set(0, 1, 0);
      const who = (n) => (n === 'me' ? { pos: g.flight.pos, m: g.model } : this.actors[n]);
      if (m === 'pan') { at(cam.position, v3(c[1]), v3(c[2]), K); at(_l, v3(c[3]), v3(c[4] || c[3]), K); fov = lerp(c[5] || 50, c[6] || c[5] || 50, K); }
      else if (m === 'orbit') { const o = v3(c[1]), a = lerp(c[4], c[5], k); _l.set(o[0], o[1], o[2]); cam.position.set(o[0] + Math.sin(a) * c[2], o[1] + c[3], o[2] + Math.cos(a) * c[2]); fov = c[6] || 45; }
      else if (m === 'on') { const o = who(c[1]); at(_l, c[2], c[3] || c[2], K); _q.copy(o.m.quaternion); if (c[5]) { _e.setFromQuaternion(_q, 'YXZ'); _e.x = _e.z = 0; _q.setFromEuler(_e); } _l.applyQuaternion(_q); cam.position.copy(o.pos).add(_l); _l.copy(o.pos); fov = c[4] || 45; } // rides along beside an aircraft
      else if (m === 'track') { const o = who(c[1]), q = v3(c[2]); cam.position.set(q[0], q[1], q[2]); _l.copy(o.pos); fov = lerp(c[3] || 40, c[4] || c[3] || 40, K); } // a camera standing still, following
      const gh = g.world.groundHeight(cam.position.x, cam.position.z) + 1.4; if (cam.position.y < gh) cam.position.y = gh;
      const hand = 0.0025 * cam.position.distanceTo(_l) * (s.hand === undefined ? 0.4 : s.hand); _l.x += Math.sin(this.t * 1.3) * hand; _l.y += Math.sin(this.t * 1.9 + 1) * hand;
      const sh = (this.shake + G.fx.shake * 0.6) * Math.min(3, cam.position.distanceTo(_l) * 0.01 + 0.15); if (sh > 0.001) { cam.position.x += (Math.random() - 0.5) * sh; cam.position.y += (Math.random() - 0.5) * sh; }
      cam.lookAt(_l); if (s.roll) cam.rotateZ(s.roll * (1 - K)); cam.fov = fov; cam.near = 0.5; this.focus.copy(_l);
    },
    event(e) {
      const g = this.g, F = G.fx, P0 = e[1] === 'boom' || e[1] === 'missile' ? v3(e[2]) : null, p = P0 && { x: P0[0], y: P0[1], z: P0[2] };
      if (e[1] === 'boom') { F.explosion(new V3(p.x, p.y, p.z), e[3] || 60, g.camera.position, { air: !!e[4] }); G.audio.explosion(Math.min(600, g.camera.position.distanceTo(p)), (e[3] || 60) / 45); this.shake = Math.max(this.shake, 0.8); }
      else if (e[1] === 'flash') F.flash = e[2] || 1;
      else if (e[1] === 'glitch') { this.glitch = Math.max(this.glitch, e[2] && e[2] > 0 ? e[2] : 0.5); if (G.audio.ctx) G.audio._burst(G.audio.ctx.currentTime, 0.25, 6000, 0.2, G.audio.white, 3); }
      else if (e[1] === 'missile') { const q = v3(e[3]), m = G.buildMissile(); m.scale.setScalar(1.6); g.scene.add(m); this.missiles.push({ m, a: new V3(p.x, p.y, p.z), b: new V3(q[0], q[1], q[2]), t: 0, d: e[4] || 4, end: e[5] }); G.audio.whoosh(); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283; F.boil(p.x, p.y + 1, p.z, Math.cos(a) * 15, 3, Math.sin(a) * 15, 4, 3, 20, 0.9, 4, 0.75, 0.7, 1.2, -0.3); } }
      else if (e[1] === 'boomSound') G.audio.megaBlast(3000);
      else if (e[1] === 'call') e[2]();
    },
    tick(dt) {
      const s = this.s; if (!s) return; this.t += dt;
      while (this.ev.length && this.ev[0][0] <= this.t) this.event(this.ev.shift());
      for (let i = this.missiles.length - 1; i >= 0; i--) { const q = this.missiles[i]; q.t += dt; const k = q.t / q.d; if (k >= 1) { this.g.scene.remove(q.m); this.missiles.splice(i, 1); if (q.end) this.event([0, 'boom', [q.b.x, q.b.y, q.b.z], q.end, 1]); continue; }
        const kk = Math.pow(k, 1.5); q.m.position.lerpVectors(q.a, q.b, kk); q.m.position.y += Math.sin(kk * Math.PI) * q.a.distanceTo(q.b) * 0.16; _l.copy(q.b); _l.y += (1 - k) * 200; q.m.lookAt(_l); q.m.rotateY(Math.PI); const P = q.m.position; G.fx.trail(P.x, P.y, P.z, 3, 0.55, 5); G.fx.flame(P.x, P.y, P.z, 4); }
      this.pose(dt); this.shake *= Math.exp(-2.5 * dt); this.glitch = Math.max(0, this.glitch - dt);
      // picture: fades between shots, and the look of the lens
      const f = this.opt.quick ? 0 : Math.max(clamp(1 - this.t / (s.fin || (s.cut ? 0.001 : 0.6)), 0, 1), clamp((this.t - this.dur) / 0.35 + 1, 0, 1) * (this.shots[this.i + 1] && this.shots[this.i + 1].cut ? 0 : 1)); ui.fade.style.opacity = f.toFixed(2);
      const bad = this.glitch > 0 || (s.look === 'glitch' && Math.random() < 0.04); ui.root.classList.toggle('tear', bad); if (bad) { ui.fx.style.setProperty('--y', (Math.random() * 100).toFixed(0) + '%'); ui.fx.style.setProperty('--x', ((Math.random() - 0.5) * 40).toFixed(0) + 'px'); }
      if (s.card && type(ui.card.children[2], this.cardText, this.t - 0.9 < 0 ? 0 : this.t - 0.9)) G.audio.beep(1200, 0.015, 0.02, 'square');
      // subtitles
      const L = s.say;
      if (L && this.t > this.lead) {
        this.lineT += dt; if (this.line < 0 || (this.lineT > readTime(L[this.line][1]) && this.line < L.length - 1)) { this.line++; this.lineT = 0; const w = L[this.line][0], p = CAST[w]; ui.name.textContent = p.name; ui.name.style.color = p.col || '#fff'; ui.face.style.display = p.look ? '' : 'none'; ui.sub.classList.toggle('narr', w === 'NARR'); ui.sub.classList.add('on'); }
        const l = L[this.line]; if (type(ui.text, l[1], this.lineT)) blip(l[0]); if (CAST[l[0]].look) portrait(ui.face, l[0], this.t, this.lineT * 48 < l[1].length + 10);
      }
      this.slow = s.slow || 1; if (this.t >= this.dur) this.next();
    },
    skip(all) { if (!this.on || (this.opt.quick && this.t < 0.4)) return; if (all) { this.i = this.shots.length; } this.next(); },
    end() { this.stop(); const d = this.done; this.done = null; if (d) d(); },
    stop() { if (!built) return; this.on = false; this.s = null; this.slow = 1; if (this.g) { this.clearActors(); if (this.g.model) this.g.model.visible = true; } document.body.classList.remove('cine'); ui.root.classList.remove('tear'); ui.root.dataset.look = ''; ui.sub.classList.remove('on'); ui.card.classList.remove('on'); }
  };
  G.Cinema = { film, radio, music, portrait, build, el };
})();
