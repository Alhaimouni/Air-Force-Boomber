// Joysticks and gamepads (browser Gamepad API): reads every connected device, applies its bindings, and runs the setup panel.
// Several devices can be used together (stick + throttle + pedals): each has its own saved bindings and their inputs are added up.
(function () {
  'use strict';
  const clamp = G.clamp, $ = (id) => document.getElementById(id), KEY = 'airboomber.pad';
  const AXES = [['pitch', 'Pitch (pull back = nose up)'], ['roll', 'Roll'], ['yaw', 'Rudder'], ['thr', 'Throttle lever']];
  // id, label, the keyboard key it stands for ('' = analogue, read by the flight loop)
  const ACTIONS = [['bomb', 'Release bomb', 'Space'], ['weapon', 'Switch weapon', 'KeyX'], ['flares', 'Flares', 'KeyC'], ['gear', 'Landing gear', 'KeyG'], ['flaps', 'Flaps', 'KeyF'], ['brake', 'Brakes / air brake', 'KeyB'],
    ['view', 'Cockpit / external view', 'KeyV'], ['centre', 'Recentre view', 'Home'], ['map', 'Map range', 'KeyN'], ['lights', 'All lights on / off', 'KeyL'], ['pause', 'Pause', 'KeyP'], ['exit', 'Get out / get in', 'Enter'], ['thrUp', 'Throttle up', ''], ['thrDn', 'Throttle down', ''], ['rudL', 'Rudder left', ''], ['rudR', 'Rudder right', '']];

  let saved = {};
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') saved = s; } catch (e) { /* no save */ }
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* ignore */ } };

  const isStd = (gp) => gp.mapping === 'standard';
  const cleanName = (id) => id.replace(/\s*\((?:STANDARD GAMEPAD|Vendor:).*$/i, '').replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '').trim() || 'Joystick';
  function defaults(gp) {
    if (isStd(gp)) return { axes: { pitch: { a: 1 }, roll: { a: 0 } }, btn: { bomb: 0, brake: 1, weapon: 2, flares: 3, rudL: 4, rudR: 5, thrDn: 6, thrUp: 7, exit: 8, pause: 9, centre: 11, gear: 12, flaps: 13, view: 14, map: 15 } };
    // Browsers either number axes by their fixed HID usage (twist 5, slider 6, long list) or pack them together (twist 2, lever 3).
    // With the fixed numbering some levers sit on axis 2 instead of 6; `alt` is used while the first choice has never reported.
    const wide = gp.axes.length >= 7, yaw = { a: wide ? 5 : 2 }, thr = wide ? { a: 6, alt: 2 } : { a: 3 };
    if (/pedal|rudder/i.test(gp.id)) return { axes: { yaw }, btn: {} };
    if (/throttle|quadrant/i.test(gp.id)) return { axes: { thr: { a: 2 } }, btn: {} };
    return { axes: { pitch: { a: 1 }, roll: { a: 0 }, yaw, thr }, btn: { bomb: 0, flares: 1, weapon: 2, view: 3, gear: 4, flaps: 5, brake: 6, map: 7, centre: 8, pause: 9 } };
  }
  const profile = (gp) => { const p = saved[gp.id]; return p && p.axes && p.btn ? p : defaults(gp); };
  function edit(gp, fn) { const p = JSON.parse(JSON.stringify(profile(gp))); fn(p); saved[gp.id] = p; persist(); }

  const curve = (v, dead) => { const m = clamp((Math.abs(v) - dead) / (0.97 - dead), 0, 1); return Math.sign(v) * m * (0.6 + 0.4 * m * m); }; // finer control near the centre, full travel at the stop
  // an eight-way hat reported as one axis: -1 is up, then clockwise in steps of 2/7; anything else means centred
  function hat(v) { const k = Math.round((v + 1) * 3.5); if (v === undefined || k < 0 || k > 7 || Math.abs(-1 + k * 2 / 7 - v) > 0.03) return null; const a = k * Math.PI / 4; return { x: Math.round(Math.sin(a)), y: -Math.round(Math.cos(a)) }; }

  const state = {}; // per device: which axes have reported, been centred, and which buttons were down
  const P = G.pad = { pitch: 0, roll: 0, yaw: 0, thr: 0, lever: null, lookX: 0, lookY: 0, held: {}, used: false, list: [] };
  let lastMode = '', base = {}, listen = null, sel = '';

  const axisOf = (gp, st, b) => (b ? (b.alt !== undefined && !st.live[b.a] && st.live[b.alt] ? b.alt : b.a) : -1);
  const down = (gp, i) => { const b = gp.buttons[i]; return !!b && (b.pressed || b.value > 0.5); };

  P.connected = () => P.list.map((gp) => cleanName(gp.id));
  // forget where the throttle levers stand, so a lever only takes over once it is moved
  P.releaseLever = () => { base = {}; };

  // Read every device. mode: 'fly', 'menu' or 'off'. Calls press(code) for buttons that act like a key and menu(what) for menu moves.
  P.poll = function (mode, press, menu) {
    let raw = []; try { raw = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { /* blocked by the page's permissions */ }
    P.list = Array.prototype.filter.call(raw, (gp) => gp && gp.connected && (gp.axes.length || gp.buttons.length));
    P.pitch = P.roll = P.yaw = P.thr = P.lookX = P.lookY = 0; P.lever = null; P.held = {};
    const entered = mode !== lastMode; lastMode = mode; if (entered && mode === 'fly') base = {};
    const fire = [], open = !$('padSetup').classList.contains('hidden');
    P.list.forEach((gp) => {
      const st = state[gp.index] && state[gp.index].id === gp.id ? state[gp.index] : (state[gp.index] = { id: gp.id, live: [], centred: [], was: gp.buttons.map((b, i) => down(gp, i)), block: {}, hx: 0, hy: 0 });
      gp.axes.forEach((v, i) => { if (v !== 0) st.live[i] = true; if (Math.abs(v) < 0.3) st.centred[i] = true; });
      const p = profile(gp), dead = isStd(gp) ? 0.12 : 0.05, taken = [];
      ['pitch', 'roll', 'yaw'].forEach((k) => {
        const i = axisOf(gp, st, p.axes[k]); if (i < 0) return; taken.push(i);
        if (st.centred[i]) P[k] += curve(gp.axes[i] || 0, dead) * (p.axes[k].inv ? -1 : 1); // an axis that never comes to centre is not a stick
      });
      const ti = axisOf(gp, st, p.axes.thr);
      if (ti >= 0) {
        taken.push(ti); const id = gp.index + ':' + ti, v = (gp.axes[ti] || 0) * (p.axes.thr.inv ? -1 : 1);
        if (base[id] === undefined) base[id] = v; else if (base[id] === true || Math.abs(v - base[id]) > 0.04) { base[id] = true; P.lever = clamp((0.97 - v) / 1.94, 0, 1); }
      }
      // look around: right thumbstick, or the hat on a flight stick
      let hx = 0, hy = 0;
      if (isStd(gp)) { if (taken.indexOf(2) < 0) P.lookX += curve(gp.axes[2] || 0, dead); if (taken.indexOf(3) < 0) P.lookY += curve(gp.axes[3] || 0, dead); hx = (down(gp, 15) ? 1 : 0) - (down(gp, 14) ? 1 : 0); hy = (down(gp, 13) ? 1 : 0) - (down(gp, 12) ? 1 : 0); }
      else { const h = hat(gp.axes[9]); if (h) { hx = h.x; hy = h.y; P.lookX += hx; P.lookY += hy; } }
      const val = (k) => { const b = gp.buttons[p.btn[k]]; return b ? Math.max(b.value || 0, b.pressed ? 1 : 0) : 0; };
      P.thr += val('thrUp') - val('thrDn'); P.yaw += (val('rudR') > 0.5 ? 1 : 0) - (val('rudL') > 0.5 ? 1 : 0);
      gp.buttons.forEach((b, i) => { if (!down(gp, i)) st.block[i] = false; else if (entered) st.block[i] = true; }); // the press that started the flight must not also drop a bomb
      ACTIONS.forEach((a) => { const i = p.btn[a[0]]; if (i === undefined || !down(gp, i)) return; if (mode === 'fly' && a[2] && !st.block[i]) P.held[a[2]] = true; if (mode === 'fly' && a[2] && !st.was[i]) fire.push(() => press(a[2])); });
      if (mode === 'menu') {
        const hit = (i) => i !== undefined && down(gp, i) && !st.was[i];
        if (hit(isStd(gp) ? 0 : p.btn.bomb) || hit(p.btn.pause)) fire.push(() => menu('ok')); else if (isStd(gp) && hit(1)) fire.push(() => menu('back'));
        if (hx && hx !== st.hx) fire.push(() => menu(hx > 0 ? 'right' : 'left')); if (hy && hy !== st.hy) fire.push(() => menu(hy > 0 ? 'down' : 'up'));
      }
      st.hx = hx; st.hy = hy;
      if (listen && gp.id === listen.id) hear(gp, st);
      st.was = gp.buttons.map((b, i) => down(gp, i));
      if (P.pitch || P.roll || P.lever !== null) P.used = true;
    });
    ['pitch', 'roll', 'yaw', 'thr', 'lookX', 'lookY'].forEach((k) => { P[k] = clamp(P[k], -1, 1); });
    if (open) drawPanel(); else listen = null;
    if (!open && fire.length) fire[0](); // one action per frame: the first may change what the next would mean
    if (!open && fire.length > 1 && mode === 'fly') fire.slice(1).forEach((f) => f());
  };

  // ---------- setup panel
  // waiting for the player to move an axis or press a button
  function hear(gp, st) {
    if (listen.kind === 'btn') {
      const i = gp.buttons.findIndex((b, j) => down(gp, j) && !st.was[j]); if (i < 0) return;
      const k = listen.k; edit(gp, (p) => { Object.keys(p.btn).forEach((o) => { if (p.btn[o] === i) delete p.btn[o]; }); p.btn[k] = i; }); listen = null; return;
    }
    if (!listen.from) { listen.from = gp.axes.slice(); listen.prev = gp.axes.slice(); return; }
    // browsers report 0 until a device first sends data, so a jump away from exactly 0 is the resting position, not a movement
    gp.axes.forEach((v, i) => { if (listen.prev[i] === 0 && Math.abs(v) > 0.4) listen.from[i] = v; }); listen.prev = gp.axes.slice();
    let i = -1, m = 0.5; gp.axes.forEach((v, j) => { const d = Math.abs(v - listen.from[j]); if (d > m && Math.abs(v) <= 1.05 && Math.abs(listen.from[j]) <= 1.05) { m = d; i = j; } });
    if (i < 0) return;
    const k = listen.k; edit(gp, (p) => { Object.keys(p.axes).forEach((o) => { if (o !== k && p.axes[o] && (p.axes[o].a === i || p.axes[o].alt === i)) delete p.axes[o]; }); p.axes[k] = { a: i, inv: !!(p.axes[k] && p.axes[k].inv) }; }); listen = null;
  }
  const cur = () => P.list.find((gp) => gp.id === sel) || P.list[0];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const rows = {};
  function build() {
    const add = (kind, k, label) => {
      const r = el('div', 'row padRow'), set = el('button', '', ''), clr = el('button', 'padClr', '×'); r.append(el('label', '', label));
      const o = rows[k] = { kind, set }; clr.setAttribute('aria-label', 'Clear ' + label); set.setAttribute('aria-label', 'Assign ' + label);
      if (kind === 'axis') {
        o.bar = el('i', 'padBar'); o.dot = el('b'); o.bar.append(o.dot); const il = el('label', 'padInv'); o.inv = el('input'); o.inv.type = 'checkbox'; il.append(o.inv, ' Invert'); r.append(o.bar, il);
        o.inv.onchange = () => { const gp = cur(); if (gp) edit(gp, (p) => { if (p.axes[k]) p.axes[k].inv = o.inv.checked; }); };
      }
      set.onclick = () => { const gp = cur(); if (gp) listen = listen && listen.k === k ? null : { id: gp.id, kind, k }; set.blur(); };
      clr.onclick = () => { const gp = cur(); listen = null; if (gp) edit(gp, (p) => { delete p[kind === 'axis' ? 'axes' : 'btn'][k]; }); };
      r.append(set, clr); $(kind === 'axis' ? 'padAxes' : 'padBtns').append(r);
    };
    AXES.forEach((a) => add('axis', a[0], a[1])); ACTIONS.forEach((a) => add('btn', a[0], a[1]));
    $('padDev').onchange = (e) => { sel = e.target.value; listen = null; };
    $('padReset').onclick = () => { const gp = cur(); listen = null; if (gp) { delete saved[gp.id]; persist(); } };
    $('padClose').onclick = () => { listen = null; $('padSetup').classList.add('hidden'); };
  }
  let devKey = null;
  function drawPanel() {
    const gp = cur(), key = P.list.map((q) => q.id).join('|');
    if (key !== devKey) { devKey = key; $('padDev').textContent = ''; P.list.forEach((q) => { const o = el('option', '', cleanName(q.id)); o.value = q.id; $('padDev').append(o); }); }
    $('padNone').classList.toggle('hidden', !!gp); $('padBody').classList.toggle('hidden', !gp); if (!gp) return;
    $('padDev').value = gp.id; const p = profile(gp), st = state[gp.index];
    Object.keys(rows).forEach((k) => {
      const o = rows[k], on = listen && listen.k === k;
      if (o.kind === 'axis') {
        const b = p.axes[k], i = axisOf(gp, st, b), v = i < 0 ? 0 : clamp((gp.axes[i] || 0) * (b.inv ? -1 : 1), -1, 1);
        o.dot.style.left = (k === 'thr' ? 50 - v * 50 : 50 + v * 50) + '%'; o.bar.style.opacity = i < 0 ? 0.3 : 1; o.inv.checked = !!(b && b.inv); o.inv.disabled = !b;
        o.set.textContent = on ? 'Move it…' : i < 0 ? 'Not set' : 'Axis ' + (i + 1);
      } else { const i = p.btn[k]; o.set.textContent = on ? 'Press it…' : i === undefined ? 'Not set' : 'Button ' + (i + 1); o.set.classList.toggle('lit', i !== undefined && down(gp, i)); }
      o.set.classList.toggle('wait', !!on);
    });
  }
  P.openSetup = () => { $('padSetup').classList.remove('hidden'); };
  P.setupOpen = () => !$('padSetup').classList.contains('hidden');
  build();
})();
