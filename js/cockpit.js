// First-person cockpits: a panel laid out for each type, live displays, consoles with real knobs and switches, the pilot's own body and hands.
// The interior sits at the pilot's eye and is drawn in its own pass on top of the world (layer 1), so nothing outside can ever cut through it,
// and it is closed all the way round below the sills.
(function () {
  'use strict';
  const T = THREE, K = G.AF, V3 = T.Vector3, { at, box, limb, both } = K, clamp = G.clamp;

  // ---------- which cockpit each type has. Displays: [tile, x, y, width, height, round?] in metres on the panel face.
  // tiles: 0 attitude, 1 engines and systems, 2 navigation, 3 stores/status
  const FIGHTER = {
    f16: { side: 1, bubble: 1, hud: 1, face: 'us', scr: [[1, -0.215, -0.005, 0.185, 0.185], [2, 0.215, -0.005, 0.185, 0.185], [0, 0, -0.075, 0.15, 0.15]], icp: 1 },
    f22: { side: 1, bubble: 1, hud: 1, face: 'us', scr: [[1, -0.22, 0.02, 0.16, 0.16], [0, 0, 0.0, 0.22, 0.22], [2, 0.22, 0.02, 0.16, 0.16]], icp: 0 },
    f35: { side: 1, bow: 1, face: 'black', scr: [[1, -0.24, 0.0, 0.16, 0.24], [0, -0.08, 0.0, 0.16, 0.24], [2, 0.08, 0.0, 0.16, 0.24], [3, 0.24, 0.0, 0.16, 0.24]], wide: 1 },
    su27: { hud: 1, bow: 1, face: 'ru', scr: [[0, 0, 0.0, 0.16, 0.16, 1], [4, -0.17, 0.045, 0.115, 0.115, 1], [5, -0.17, -0.08, 0.115, 0.115, 1], [6, 0.02, -0.15, 0.1, 0.1, 1], [2, 0.21, 0.02, 0.17, 0.17]] },
    su57: { hud: 1, bow: 1, face: 'us', scr: [[1, -0.18, 0.0, 0.25, 0.2], [2, 0.18, 0.0, 0.25, 0.2], [0, 0, -0.16, 0.1, 0.1]] },
    a10: { hud: 1, bow: 1, face: 'us', scr: [[3, -0.24, -0.02, 0.15, 0.15], [2, 0.24, -0.02, 0.15, 0.15], [0, 0, 0.05, 0.13, 0.13, 1], [4, -0.075, -0.09, 0.095, 0.095, 1], [5, 0.05, -0.09, 0.095, 0.095, 1]] },
    mig29: { hud: 1, bow: 1, face: 'ru', scr: [[0, 0.0, 0.02, 0.15, 0.15, 1], [4, -0.16, 0.05, 0.11, 0.11, 1], [5, -0.16, -0.07, 0.11, 0.11, 1], [7, 0.0, -0.12, 0.1, 0.1, 1], [2, 0.21, 0.03, 0.16, 0.16]] },
    rafale: { side: 1, hud: 1, bow: 1, face: 'black', scr: [[1, -0.25, -0.02, 0.15, 0.15], [2, 0, 0.015, 0.24, 0.24], [3, 0.25, -0.02, 0.15, 0.15], [0, 0, -0.16, 0.085, 0.085]] },
    typhoon: { hud: 1, bow: 1, face: 'us', scr: [[1, -0.215, 0, 0.18, 0.18], [0, 0, -0.03, 0.18, 0.18], [2, 0.215, 0, 0.18, 0.18]] },
    j20: { hud: 1, bubble: 1, face: 'black', scr: [[0, -0.165, 0.01, 0.165, 0.23], [2, 0, 0.01, 0.165, 0.23], [1, 0.165, 0.01, 0.165, 0.23]], wide: 1 },
    sr71: { bow: 1, face: 'us', scr: [[0, 0, 0.05, 0.14, 0.14, 1], [4, -0.14, 0.06, 0.11, 0.11, 1], [5, 0.14, 0.06, 0.11, 0.11, 1], [6, -0.24, -0.05, 0.1, 0.1, 1], [7, 0.24, -0.05, 0.1, 0.1, 1], [2, 0, -0.1, 0.13, 0.13]] }
  };
  const HEAVY = {
    a320: { face: 'bus', pil: [[0, -0.13, 0, 0.2, 0.2], [2, 0.1, 0, 0.2, 0.2]], mid: [[1, 0, 0.07, 0.2, 0.2], [3, 0, -0.14, 0.2, 0.2]], levers: 2 },
    beluga: { face: 'bus', pil: [[0, -0.13, 0, 0.2, 0.2], [2, 0.1, 0, 0.2, 0.2]], mid: [[1, 0, 0.07, 0.2, 0.2], [3, 0, -0.14, 0.2, 0.2]], levers: 2 },
    an225: { face: 'ru', pil: [[0, 0, 0.03, 0.16, 0.16, 1], [4, -0.17, 0.05, 0.13, 0.13, 1], [5, 0.17, 0.05, 0.13, 0.13, 1], [6, -0.17, -0.1, 0.13, 0.13, 1], [7, 0.17, -0.1, 0.13, 0.13, 1]], mid: [[1, 0, 0.05, 0.24, 0.24]], levers: 6 },
    b52: { face: 'us', pil: [[0, 0, 0.03, 0.16, 0.16, 1], [4, -0.16, 0.05, 0.12, 0.12, 1], [5, 0.16, 0.05, 0.12, 0.12, 1], [7, 0, -0.12, 0.12, 0.12, 1]], mid: [[1, -0.13, 0.03, 0.22, 0.22], [2, 0.13, 0.03, 0.22, 0.22]], levers: 8 },
    b1: { face: 'us', pil: [[0, 0, 0.02, 0.18, 0.18], [4, -0.17, 0.04, 0.12, 0.12, 1], [5, 0.17, 0.04, 0.12, 0.12, 1]], mid: [[1, 0, 0.05, 0.22, 0.22], [2, 0, -0.17, 0.18, 0.18]], levers: 4 },
    tu160: { face: 'ru', pil: [[0, 0, 0.03, 0.17, 0.17, 1], [4, -0.17, 0.05, 0.13, 0.13, 1], [5, 0.17, 0.05, 0.13, 0.13, 1], [7, 0, -0.13, 0.12, 0.12, 1]], mid: [[1, 0, 0.04, 0.24, 0.24]], levers: 4 },
    b2: { face: 'black', pil: [[0, -0.12, 0.02, 0.2, 0.2], [2, 0.1, 0.02, 0.2, 0.2], [3, -0.01, -0.17, 0.14, 0.14]], mid: [[1, 0, 0.03, 0.22, 0.22]], levers: 4 }
  };

  // ---------- live displays: one canvas, eight tiles (four 512 px screens, four 256 px dials), redrawn ten times a second
  const TILE = [[0, 0, 512], [512, 0, 512], [0, 512, 512], [512, 512, 512], [1024, 0, 256], [1024, 256, 256], [1024, 512, 256], [1024, 768, 256]], CW = 1280, CH = 1024;
  G.panelCanvas = document.createElement('canvas'); G.panelCanvas.width = CW; G.panelCanvas.height = CH;
  let panelTex = null;
  G.panelTexture = function () { if (!panelTex) { panelTex = new T.CanvasTexture(G.panelCanvas); panelTex.colorSpace = T.SRGBColorSpace; panelTex.anisotropy = 4; } return panelTex; };
  const GRN = '#7dffa0', CY = '#67d9ff', AM = '#ffb13a', RD = '#ff5040', WH = '#e9eef2', DIM = '#6d8b9c';
  const F = (px, b) => (b ? 'bold ' : '') + px + 'px "DejaVu Sans Mono", Consolas, monospace';

  function attitude(x, f, e, ball) {
    const k = 6.6; x.save(); if (ball) { x.beginPath(); x.arc(256, 256, 236, 0, 7); x.clip(); } x.translate(256, 256); x.rotate(e.z); x.translate(0, e.x * 57.3 * k);
    let g = x.createLinearGradient(0, -420, 0, 0); g.addColorStop(0, ball ? '#5b87a8' : '#1453a8'); g.addColorStop(1, ball ? '#a8c4d4' : '#3f8fe0'); x.fillStyle = g; x.fillRect(-700, -1400, 1400, 1400);
    g = x.createLinearGradient(0, 0, 0, 420); g.addColorStop(0, ball ? '#6b4a2a' : '#8a5a2c'); g.addColorStop(1, ball ? '#2b1c10' : '#4d3018'); x.fillStyle = g; x.fillRect(-700, 0, 1400, 1400);
    x.strokeStyle = x.fillStyle = '#ffffff'; x.lineWidth = 3; x.beginPath(); x.moveTo(-700, 0); x.lineTo(700, 0); x.stroke(); x.font = F(20, 1); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 2.5;
    for (let p = -85; p <= 85; p += 5) { if (!p) continue; const y = -p * k, w = p % 10 ? 26 : 62; x.beginPath(); x.moveTo(-w, y); x.lineTo(w, y); x.stroke(); if (!(p % 10)) { x.fillText(String(Math.abs(p)), -w - 22, y); x.fillText(String(Math.abs(p)), w + 22, y); } }
    x.restore();
    // bank scale and pointer
    x.save(); x.translate(256, 256); x.strokeStyle = '#ffffff'; x.lineWidth = 3; [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60].forEach((d) => { const a = (d - 90) / 57.3, l = d % 30 ? 10 : 20; x.beginPath(); x.moveTo(Math.cos(a) * 196, Math.sin(a) * 196); x.lineTo(Math.cos(a) * (196 + l), Math.sin(a) * (196 + l)); x.stroke(); }); x.rotate(e.z); x.fillStyle = '#ffd23a'; x.beginPath(); x.moveTo(0, -194); x.lineTo(-11, -174); x.lineTo(11, -174); x.fill(); x.restore();
    x.strokeStyle = '#111'; x.lineWidth = 12; const sym = () => { x.beginPath(); x.moveTo(140, 256); x.lineTo(216, 256); x.lineTo(216, 274); x.moveTo(372, 256); x.lineTo(296, 256); x.lineTo(296, 274); x.stroke(); }; sym(); x.strokeStyle = '#ffd23a'; x.lineWidth = 6; sym(); x.fillStyle = '#ffd23a'; x.fillRect(251, 251, 10, 10);
  }
  function tape(x, bx, w, v, step, px, right, lab) { // moving speed or altitude scale
    x.save(); x.beginPath(); x.rect(bx, 74, w, 364); x.clip(); x.fillStyle = 'rgba(24,30,38,0.72)'; x.fillRect(bx, 74, w, 364); x.strokeStyle = x.fillStyle = WH; x.lineWidth = 2; x.font = F(19, 1); x.textBaseline = 'middle'; x.textAlign = right ? 'left' : 'right';
    const n0 = Math.floor((v - 182 / px * step) / step); for (let i = n0; i < n0 + 364 / px + 2; i++) { const y = 256 - (i * step - v) / step * px; if (i < 0) continue; const ex = right ? bx : bx + w, d = right ? 1 : -1; x.beginPath(); x.moveTo(ex, y); x.lineTo(ex + d * (i % 2 ? 7 : 13), y); x.stroke(); if (i % 2 === 0) x.fillText(String(i * step), ex + d * 17, y); } x.restore();
    x.fillStyle = '#04070a'; x.strokeStyle = WH; x.lineWidth = 2; x.fillRect(bx - 2, 234, w + 4, 44); x.strokeRect(bx - 2, 234, w + 4, 44); x.fillStyle = GRN; x.font = F(26, 1); x.textAlign = 'center'; x.fillText(String(Math.round(v)), bx + w / 2, 257); x.fillStyle = CY; x.font = F(15); x.fillText(lab, bx + w / 2, 60);
  }
  function rose(x, cx, cy, r, hdg) { x.save(); x.translate(cx, cy); x.strokeStyle = x.fillStyle = WH; x.lineWidth = 2; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(r > 150 ? 21 : 17, 1); x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); for (let d = 0; d < 360; d += 5) { const a = (d - hdg - 90) / 57.2958, l = d % 10 ? 7 : 13; x.beginPath(); x.moveTo(Math.cos(a) * r, Math.sin(a) * r); x.lineTo(Math.cos(a) * (r - l), Math.sin(a) * (r - l)); x.stroke(); if (d % 30 === 0) { x.save(); x.translate(Math.cos(a) * (r - 30), Math.sin(a) * (r - 30)); x.rotate(a + Math.PI / 2); x.fillText(d % 90 ? String(d / 10) : 'NESW'[d / 90], 0, 0); x.restore(); } } x.restore(); }
  // a round instrument, 256 px: v0..v1 swept from 225 degrees clockwise over 270
  function dial(x, lab, v, v1, step, div, opt) {
    opt = opt || {}; const ang = (q) => (135 + 270 * clamp(q / v1, 0, 1)) / 57.2958; x.fillStyle = '#0b0c0e'; x.fillRect(0, 0, 256, 256); const g = x.createRadialGradient(128, 90, 10, 128, 128, 128); g.addColorStop(0, '#1b1e21'); g.addColorStop(1, '#070809'); x.fillStyle = g; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill();
    if (opt.red) { x.strokeStyle = '#d8382c'; x.lineWidth = 8; x.beginPath(); x.arc(128, 128, 112, ang(opt.red), ang(v1)); x.stroke(); }
    x.strokeStyle = x.fillStyle = '#f0f0ea'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = F(22, 1); for (let q = 0; q <= v1 + 1e-6; q += step / 5) { const a = ang(q), M = Math.abs(q / step - Math.round(q / step)) < 0.01; x.lineWidth = M ? 4 : 2; x.beginPath(); x.moveTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116); x.lineTo(128 + Math.cos(a) * (M ? 98 : 107), 128 + Math.sin(a) * (M ? 98 : 107)); x.stroke(); if (M) x.fillText(String(Math.round(q / div * 10) / 10), 128 + Math.cos(a) * 78, 128 + Math.sin(a) * 78); }
    x.font = F(15, 1); x.fillText(lab, 128, 168); if (opt.txt) { x.fillStyle = '#000'; x.fillRect(84, 184, 88, 28); x.strokeStyle = '#666'; x.lineWidth = 1; x.strokeRect(84, 184, 88, 28); x.fillStyle = '#f0f0ea'; x.font = F(20, 1); x.fillText(opt.txt, 128, 199); }
    needle(x, ang(v));
  }
  function needle(x, a) { x.save(); x.translate(128, 128); x.rotate(a); x.shadowColor = 'rgba(0,0,0,0.8)'; x.shadowBlur = 6; x.shadowOffsetY = 3; x.fillStyle = '#f6f6f0'; x.beginPath(); x.moveTo(-24, -4); x.lineTo(84, -2.6); x.lineTo(98, 0); x.lineTo(84, 2.6); x.lineTo(-24, 4); x.fill(); x.shadowBlur = 0; x.fillStyle = '#16181a'; x.beginPath(); x.arc(0, 0, 13, 0, 7); x.fill(); x.restore(); }

  G.drawPanel = function (g) {
    const c = G.panelCanvas, x = c.getContext('2d'), f = g.flight, e = f.euler(), s = g.spec || {}, L = FIGHTER[s.id] || HEAVY[s.id], used = new Set((L ? (L.scr || L.pil.concat(L.mid)) : [[0], [1]]).map((q) => q[0])), bus = s.id === 'a320' || s.id === 'beluga';
    const kt = f.ias * G.KTS, ft = f.pos.y * G.FT, hdg = ((-e.y * 57.2958) % 360 + 360) % 360, w = g.currentWeapon ? g.currentWeapon() : null, hot = f.brakeTemp > 520;
    const T0 = (i, fn) => { if (!used.has(i)) return; const t = TILE[i]; x.save(); x.beginPath(); x.rect(t[0], t[1], t[2], t[2]); x.clip(); x.translate(t[0], t[1]); fn(); x.restore(); };
    const ball = L && (L.scr || L.pil).some((q) => q[0] === 0 && q[5]);
    T0(0, () => { x.fillStyle = '#04070a'; x.fillRect(0, 0, 512, 512); attitude(x, f, e, ball); if (ball) return;
      tape(x, 8, 82, kt, 10, 36, false, 'KT'); tape(x, 412, 92, ft, 100, 34, true, 'FT'); x.textBaseline = 'middle';
      x.fillStyle = 'rgba(4,7,10,0.78)'; x.fillRect(0, 456, 512, 56); x.font = F(22, 1); x.textAlign = 'left'; x.fillStyle = GRN; x.fillText('M ' + f.mach.toFixed(2), 14, 486); x.fillStyle = f.nz > 7 ? AM : GRN; x.fillText(f.nz.toFixed(1) + ' G', 170, 486); x.fillStyle = f.stalled ? RD : GRN; x.fillText('AOA ' + (f.alpha * 57.3).toFixed(0) + '°', 290, 486); x.textAlign = 'right'; x.fillStyle = WH; x.fillText(String(Math.round(hdg)).padStart(3, '0') + '°', 500, 486);
      const vs = clamp(f.vel.y * 196.85 / 6000, -1, 1); x.fillStyle = GRN; x.fillRect(402, 256, 7, -vs * 170); });
    T0(1, () => { // engines and systems
      x.fillStyle = '#04070a'; x.fillRect(0, 0, 512, 512); x.textBaseline = 'middle'; x.font = F(22, 1); x.textAlign = 'left'; x.fillStyle = CY; x.fillText(bus ? 'ENGINE / WARNING' : 'ENGINES', 16, 26); x.fillStyle = f.ab > 0.3 ? AM : DIM; x.textAlign = 'right'; x.fillText(f.ab > 0.3 ? 'A/B' : s.thrustAB ? 'DRY' : '', 496, 26);
      const gauge = (cx, cy, r, v, lab, txt, col) => { x.lineWidth = 9; x.strokeStyle = '#26323a'; x.beginPath(); x.arc(cx, cy, r, 2.36, 7.07); x.stroke(); x.strokeStyle = col; x.beginPath(); x.arc(cx, cy, r, 2.36, 2.36 + 4.71 * clamp(v, 0.002, 1)); x.stroke(); const a = 2.36 + 4.71 * clamp(v, 0, 1); x.lineWidth = 4; x.strokeStyle = WH; x.beginPath(); x.moveTo(cx, cy); x.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); x.stroke(); x.fillStyle = WH; x.textAlign = 'center'; x.font = F(26, 1); x.fillText(txt, cx + r * 0.32, cy + r * 0.5); x.fillStyle = DIM; x.font = F(17, 1); x.fillText(lab, cx, cy + r + 14); };
      gauge(130, 128, 72, f.rpm, 'RPM %', (f.rpm * 100).toFixed(0), f.rpm > 0.97 ? AM : GRN); const egt = 320 + f.rpm * 420 + f.ab * 180; gauge(382, 128, 72, egt / 1000, 'EGT °C', egt.toFixed(0), egt > 860 ? AM : GRN);
      const bar = (k, v, y, col, t) => { x.textAlign = 'left'; x.font = F(19, 1); x.fillStyle = DIM; x.fillText(k, 18, y); x.strokeStyle = '#3f6070'; x.lineWidth = 2; x.strokeRect(100, y - 12, 300, 22); x.fillStyle = col; x.fillRect(103, y - 9, 294 * clamp(v, 0, 1), 16); x.fillStyle = WH; x.fillText(t, 414, y); };
      bar('THR', f.throttle, 252, f.ab > 0.3 ? AM : GRN, Math.round(f.throttle * 100) + '%'); bar('FLAP', f.flaps, 288, f.flapOver ? RD : GRN, Math.round(f.flaps * 100) + '%'); bar('BRK', f.brake, 324, AM, Math.round(f.brake * 100) + '%');
      x.fillStyle = DIM; x.fillText('GEAR', 18, 376); const lk = f.gear >= 0.999, up = f.gear <= 0.001; [[150, -0.06], [210, 0.05], [270, 0]].forEach((q) => { x.strokeStyle = '#3f6070'; x.lineWidth = 2; x.beginPath(); x.arc(q[0], 376, 17, 0, 7); x.stroke(); if (!up) { x.globalAlpha = lk ? 1 : 0.35 + 0.65 * G.smoothstep(0.14 + q[1], 0.9 + q[1], f.gear); x.fillStyle = lk ? GRN : f.gearOver ? RD : AM; x.beginPath(); x.arc(q[0], 376, 13, 0, 7); x.fill(); x.globalAlpha = 1; } });
      x.fillStyle = lk ? GRN : up ? DIM : AM; x.fillText(lk ? 'DOWN' : up ? 'UP' : 'TRANSIT', 310, 376); x.fillStyle = '#12202a'; x.fillRect(14, 412, 484, 82); x.strokeStyle = '#2b4452'; x.strokeRect(14, 412, 484, 82); x.fillStyle = hot ? RD : f.brake > 0.05 ? AM : GRN; x.fillText(hot || (f.onGround && f.brake > 0.05) ? 'WHEEL BRAKE ' + Math.round(f.brakeTemp / 10) * 10 + '°C' : f.brake > 0.05 ? 'SPEED BRAKE ' + Math.round(f.brake * 100) + '%' : f.stalled ? 'STALL' : 'SYSTEMS NORMAL', 28, 436); x.fillStyle = w ? AM : DIM; x.fillText(w ? w.def.short + ' x' + w.count : 'NO STORES', 28, 470); });
    T0(2, () => { // moving map, heading up
      x.fillStyle = '#030a0d'; x.fillRect(0, 0, 512, 512); const R = 12000, cx = 256, cy = 300, k = 200 / R, sn = Math.sin(hdg / 57.2958), cs = Math.cos(hdg / 57.2958), P = (wx, wz) => { const dx = wx - f.pos.x, dn = -(wz - f.pos.z); return [cx + (dx * cs - dn * sn) * k, cy - (dx * sn + dn * cs) * k]; };
      x.strokeStyle = 'rgba(80,150,150,0.35)'; x.lineWidth = 2; [0.5, 1].forEach((q) => { x.beginPath(); x.arc(cx, cy, 200 * q, 0, 7); x.stroke(); }); x.save(); x.beginPath(); x.arc(cx, cy, 252, 0, 7); x.clip();
      (G.CITIES || []).forEach((ct) => { const p = P(ct.x, ct.z); x.fillStyle = 'rgba(70,120,150,0.4)'; x.beginPath(); x.arc(p[0], p[1], Math.max(8, (ct.r || 1200) * k), 0, 7); x.fill(); x.fillStyle = CY; x.font = F(15, 1); x.textAlign = 'center'; x.fillText((ct.name || '').toUpperCase(), p[0], p[1]); });
      (G.AIRPORTS || []).forEach((a) => { const p = P(a.x, a.z - 1700), q = P(a.x, a.z + 1700); x.strokeStyle = '#ff7af0'; x.lineWidth = 5; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); }); x.restore();
      rose(x, cx, cy, 226, hdg); x.fillStyle = '#ffd23a'; x.beginPath(); x.moveTo(cx, cy - 16); x.lineTo(cx - 13, cy + 14); x.lineTo(cx, cy + 6); x.lineTo(cx + 13, cy + 14); x.fill();
      x.fillStyle = '#04070a'; x.fillRect(206, 6, 100, 36); x.strokeStyle = WH; x.strokeRect(206, 6, 100, 36); x.fillStyle = GRN; x.font = F(24, 1); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(Math.round(hdg)).padStart(3, '0') + '°', 256, 25); x.fillStyle = CY; x.font = F(17, 1); x.textAlign = 'left'; x.fillText('GS ' + Math.round(Math.hypot(f.vel.x || 0, f.vel.z || 0) * G.KTS), 12, 24); x.textAlign = 'right'; x.fillText('12 KM', 500, 24); });
    T0(3, () => { // stores / status: the aircraft from above
      x.fillStyle = '#04070a'; x.fillRect(0, 0, 512, 512); x.font = F(22, 1); x.textBaseline = 'middle'; x.textAlign = 'left'; x.fillStyle = CY; x.fillText(bus ? 'WHEEL / STATUS' : 'STORES', 16, 26); x.strokeStyle = GRN; x.lineWidth = 3; x.beginPath(); [[256, 70], [276, 150], [282, 210], [430, 290], [430, 316], [284, 306], [276, 380], [326, 416], [326, 432], [256, 422]].forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); [[186, 432], [186, 416], [236, 380], [228, 306], [82, 316], [82, 290], [230, 210], [236, 150]].forEach((q) => x.lineTo(q[0], q[1])); x.closePath(); x.stroke();
      const mx = g.ammo && g.ammo[0] ? g.ammo[0].max : w ? w.count : 1, fr = w ? w.count / Math.max(1, w.max || mx) : 0; if (!bus) [-140, -100, -60, 60, 100, 140].forEach((d, i) => { const on = i / 6 < fr; x.fillStyle = on ? GRN : '#1c2c34'; x.fillRect(256 + d - 8, 322, 16, 34); });
      x.font = F(21, 1); x.fillStyle = w ? AM : DIM; x.fillText(w ? w.def.short + '  x' + w.count : 'NO STORES', 16, 470); x.textAlign = 'right'; x.fillStyle = GRN; x.fillText('MACH ' + f.mach.toFixed(2), 496, 470); x.fillText('G ' + f.nz.toFixed(1), 496, 440); });
    T0(4, () => dial(x, 'KNOTS', kt, 800, 100, 1, { txt: 'M' + f.mach.toFixed(2) })); T0(5, () => { dial(x, 'ALT ×1000 FT', ft % 10000, 10000, 1000, 1000, { txt: String(Math.round(ft / 10) * 10) }); });
    T0(6, () => dial(x, 'RPM %', f.rpm * 100, 110, 10, 1, { red: 101, txt: Math.round(f.rpm * 100) + '' }));
    T0(7, () => { x.fillStyle = '#0b0c0e'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#101316'; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill(); x.strokeStyle = x.fillStyle = '#f0f0ea'; x.font = F(20, 1); x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = -6; i <= 6; i++) { const a = Math.PI + i * 0.42; x.lineWidth = i % 2 ? 2 : 4; x.beginPath(); x.moveTo(128 + Math.cos(a) * 116, 128 + Math.sin(a) * 116); x.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102); x.stroke(); if (i % 2 === 0) x.fillText(String(Math.abs(i)), 128 + Math.cos(a) * 82, 128 + Math.sin(a) * 82); } x.font = F(14, 1); x.fillText('VERT SPEED', 140, 96); x.fillText('×1000 FT/MIN', 140, 160); needle(x, Math.PI + clamp(f.vel.y * 0.19685, -6, 6) * 0.42); });
    G.panelTexture().needsUpdate = true;
  };

  // ---------- printed surfaces: instrument panels, consoles, cloth
  const cache = {};
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const tex = (c, srgb) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; return t; };
  const FACE = { us: ['#3a3f44', '#2c3034', '#dfe4e8'], black: ['#25282c', '#1b1e21', '#cfd6dc'], ru: ['#4a7f84', '#386468', '#f1f4f2'], bus: ['#5d6d7b', '#465462', '#eef2f5'] };
  const WORDS = ['MASTER', 'FUEL', 'ENG 1', 'ENG 2', 'HYD', 'OXY', 'LIGHTS', 'NAV', 'COMM', 'TEST', 'PITOT', 'APU', 'BLEED', 'ANTI ICE', 'IFF', 'RADAR', 'TRIM', 'ECM', 'CHAFF', 'AUTO', 'BATT', 'GEN', 'PUMP', 'EMER', 'ILS', 'TACAN', 'UHF', 'VHF', 'ALT', 'HOLD'];
  // blocks of switches, knobs, guarded switches, lit buttons and small meters, on screwed-down sub-panels; also records where the knobs and
  // toggles go so that real ones can be stood on them
  function blocks(style, W, H, bw, bh, seed) {
    const key = 'b' + style + W + H + bw + bh + seed; if (cache[key]) return cache[key];
    const c = canvas(W, H), b = canvas(W, H), x = c.getContext('2d'), y = b.getContext('2d'), r = G.rng(seed), C = FACE[style], items = [];
    x.fillStyle = C[1]; x.fillRect(0, 0, W, H); y.fillStyle = '#606060'; y.fillRect(0, 0, W, H);
    for (let py = 4; py + bh * 0.5 < H; py += bh) for (let px = 4; px + bw * 0.5 < W; px += bw) {
      const w = Math.min(bw, W - px) - 6, h = Math.min(bh, H - py) - 6, kind = r.int(0, 4); x.fillStyle = C[0]; x.fillRect(px, py, w, h); y.fillStyle = '#909090'; y.fillRect(px, py, w, h); x.strokeStyle = 'rgba(0,0,0,0.55)'; x.lineWidth = 2; x.strokeRect(px + 1, py + 1, w - 2, h - 2); x.strokeStyle = 'rgba(255,255,255,0.12)'; x.strokeRect(px + 3, py + 3, w - 6, h - 6);
      [[8, 8], [w - 8, 8], [8, h - 8], [w - 8, h - 8]].forEach((q) => { x.fillStyle = '#8b9198'; x.beginPath(); x.arc(px + q[0], py + q[1], 4, 0, 7); x.fill(); x.strokeStyle = '#33383d'; x.lineWidth = 1.5; const a = r() * 3; x.beginPath(); x.moveTo(px + q[0] - Math.cos(a) * 3, py + q[1] - Math.sin(a) * 3); x.lineTo(px + q[0] + Math.cos(a) * 3, py + q[1] + Math.sin(a) * 3); x.stroke(); y.fillStyle = '#b0b0b0'; y.beginPath(); y.arc(px + q[0], py + q[1], 4, 0, 7); y.fill(); });
      x.fillStyle = C[2]; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 12px Arial, sans-serif'; x.fillText(WORDS[r.int(0, WORDS.length - 1)], px + w / 2, py + 12);
      const n = Math.max(1, Math.floor(w / 44)), rows = Math.max(1, Math.floor((h - 22) / 46));
      for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
        const cx = px + (i + 0.5) * w / n, cy = py + 24 + (j + 0.5) * (h - 28) / rows; x.font = '9px Arial, sans-serif'; x.fillStyle = C[2]; x.fillText(WORDS[r.int(0, WORDS.length - 1)], cx, cy - 19);
        if (kind === 0 || kind === 3) { x.fillStyle = 'rgba(0,0,0,0.35)'; x.beginPath(); x.arc(cx, cy + 2, 14, 0, 7); x.fill(); x.strokeStyle = C[2]; x.lineWidth = 1; for (let q = 0; q < 7; q++) { const a = 2.4 + q * 0.75; x.beginPath(); x.moveTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13); x.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17); x.stroke(); } items.push([cx / W, cy / H, 0, r() * 5]); }
        else if (kind === 1) { x.fillStyle = '#15181b'; x.beginPath(); x.arc(cx, cy, 8, 0, 7); x.fill(); x.fillStyle = '#9aa0a6'; x.beginPath(); x.arc(cx, cy, 6, 0, 7); x.fill(); items.push([cx / W, cy / H, 1, r.chance(0.6) ? 0.45 : -0.45]); }
        else if (kind === 2) { const lit = r.chance(0.35); x.fillStyle = '#0c0e10'; x.fillRect(cx - 17, cy - 11, 34, 24); x.fillStyle = lit ? (r.chance(0.6) ? '#59d67f' : '#e8a53a') : '#2a2f34'; x.fillRect(cx - 15, cy - 9, 30, 20); x.fillStyle = lit ? '#10240f' : '#9aa4ac'; x.font = 'bold 9px Arial, sans-serif'; x.fillText(r.chance(0.5) ? 'ON' : 'AUTO', cx, cy + 2); y.fillStyle = '#c8c8c8'; y.fillRect(cx - 15, cy - 9, 30, 20); }
        else { x.fillStyle = '#0a0b0c'; x.beginPath(); x.arc(cx, cy + 1, 16, 0, 7); x.fill(); x.strokeStyle = '#888f96'; x.lineWidth = 2; x.stroke(); x.strokeStyle = '#e8ecef'; x.lineWidth = 1; for (let q = 0; q < 9; q++) { const a = 2.36 + q * 0.59; x.beginPath(); x.moveTo(cx + Math.cos(a) * 11, cy + 1 + Math.sin(a) * 11); x.lineTo(cx + Math.cos(a) * 15, cy + 1 + Math.sin(a) * 15); x.stroke(); } const a = 2.36 + r() * 4.7; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy + 1); x.lineTo(cx + Math.cos(a) * 11, cy + 1 + Math.sin(a) * 11); x.stroke(); }
      }
    }
    // hand wear: scuffs along the edges and a little dust
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${r.chance(0.5) ? '255,255,255' : '0,0,0'},${0.02 + r() * 0.05})`; x.fillRect(r() * W, r() * H, 2 + r() * 26, 1 + r() * 2); }
    return (cache[key] = { map: tex(c, true), bump: tex(b), items });
  }
  function grain(kind) { // fine surface relief for cloth and textured plastic
    if (cache[kind]) return cache[kind]; const c = canvas(256, 256), x = c.getContext('2d'), im = x.createImageData(256, 256), r = G.rng(9);
    for (let i = 0; i < 65536; i++) { const px = i & 255, py = i >> 8, v = kind === 'cloth' ? 110 + ((px >> 1) + (py >> 1) & 1 ? 46 : 0) + r() * 50 : 120 + r() * 90; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); return (cache[kind] = tex(c));
  }
  function card() { // the card on the kneeboard: a printed flight plan with pencil notes
    if (cache.card) return cache.card; const cv = canvas(224, 310), x = cv.getContext('2d'), r = G.rng(77); x.fillStyle = '#ece8da'; x.fillRect(0, 0, 224, 310); x.fillStyle = '#23303c'; x.fillRect(10, 10, 204, 20); x.fillStyle = '#ece8da'; x.font = 'bold 12px Arial, sans-serif'; x.fillText('MISSION CARD', 16, 24); x.fillStyle = x.strokeStyle = '#2b2f33'; x.lineWidth = 1;
    [['WPT', 'HDG', 'ALT', 'TIME']].concat([...Array(9)].map((q, i) => [i + 1, String(r.int(1, 359)).padStart(3, '0'), r.int(4, 38) + '0', '+' + r.int(10, 59)])).forEach((q, j) => { x.font = (j ? '' : 'bold ') + '11px Arial, sans-serif'; q.forEach((t, i) => x.fillText(t, 16 + i * 50, 48 + j * 17)); x.beginPath(); x.moveTo(10, 53 + j * 17); x.lineTo(214, 53 + j * 17); x.stroke(); }); [60, 110, 160].forEach((q) => { x.beginPath(); x.moveTo(q, 36); x.lineTo(q, 206); x.stroke(); });
    ['BINGO', 'TWR', 'GND', 'DIVERT'].forEach((t, i) => { x.fillText(t + '  ' + (r.int(118, 340) + '.' + r.int(0, 9) + '5'), 16, 228 + i * 17); }); x.strokeStyle = 'rgba(40,50,110,0.75)'; x.lineWidth = 1.4; for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(130, 226 + i * 18); for (let q = 0; q < 14; q++) x.lineTo(130 + q * 5.6, 226 + i * 18 + (r() - 0.5) * 9); x.stroke(); } return (cache.card = tex(cv, true));
  }
  function rbox(w, h, d, r, mat) { // box with rounded edges
    r = Math.min(r, w * 0.34, h * 0.34, d * 0.49); const key = 'r' + [w, h, d, r].map((v) => v.toFixed(4)).join(); let g = cache[key];
    if (!g) { const a = w / 2 - r, b = h / 2 - r, q = r * 0.999, sh = new T.Shape(); sh.moveTo(-a, -b - q + 0); sh.lineTo(a, -b - q); sh.absarc(a, -b, q, -Math.PI / 2, 0); sh.lineTo(a + q, b); sh.absarc(a, b, q, 0, Math.PI / 2); sh.lineTo(-a, b + q); sh.absarc(-a, b, q, Math.PI / 2, Math.PI); sh.lineTo(-a - q, -b); sh.absarc(-a, -b, q, Math.PI, Math.PI * 1.5);
      const bv = Math.min(r * 0.6, d * 0.4, 0.014); g = new T.ExtrudeGeometry(sh, { depth: Math.max(0.0005, d - 2 * bv), bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: 3, curveSegments: 5 }); g.translate(0, 0, -d / 2 + bv); cache[key] = g; }
    return new T.Mesh(g, mat);
  }

  // ---------- canopy glass seen from the inside
  const GVS = `#include <common>
    varying vec3 vN; varying vec3 vV; varying vec3 vP;
    void main(){ vP = position; vec4 mv = modelViewMatrix*vec4(position,1.0); vV = -mv.xyz; vN = normalMatrix*normal; gl_Position = projectionMatrix*mv;
    }`;
  const GFS = `#include <common>
    uniform vec3 tint; uniform vec3 sunV; uniform float haze; uniform vec3 wet; varying vec3 vN; varying vec3 vV; varying vec3 vP;
    float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    // hair-fine polishing scratches: short arcs that only show where the sun catches them
    float scr(vec2 p){ vec2 c = floor(p), q = fract(p) - 0.5; float a = hsh(c) * 6.28, l = dot(q, vec2(cos(a), sin(a))), d = abs(dot(q, vec2(-sin(a), cos(a))) + l * l * (hsh(c + 3.1) - 0.5)); return (1.0 - smoothstep(0.0, 0.012, d)) * step(abs(l), 0.32) * step(0.55, hsh(c + 7.7)); }
    // rain on the glass: beads that sit still when slow and run back in streaks as the airflow picks up
    float beads(vec2 p, float n){ p.y *= mix(1.0, 0.3, wet.z); p.y -= wet.y * wet.z * (1.5 + 2.0 * hsh(vec2(floor(p.x), 3.0))) * 6.0; vec2 c = floor(p); float h = hsh(c + n), t = fract(h * 9.0 + wet.y * mix(0.25, 1.2, h)); vec2 q = fract(p) - 0.5 - (vec2(hsh(c + 1.3), hsh(c + 4.1)) - 0.5) * 0.6;
      float r = 0.07 + 0.13 * hsh(c + 8.8); return step(h, wet.x * 0.75) * (smoothstep(r, r * 0.6, length(q)) * (0.35 + 0.65 * smoothstep(-r, r, q.x + q.y))) * (1.0 - t); }
    void main(){
      vec3 n = normalize(vN), v = normalize(vV); if (dot(n, v) < 0.0) n = -n;
      float f = pow(1.0 - dot(n, v), 3.0), sd = max(dot(-v, sunV), 0.0);
      float glint = pow(max(dot(reflect(-v, n), sunV), 0.0), 90.0), glare = pow(sd, 14.0); vec4 key = uWx[${G.WX.S0 + 4}]; vec3 amb = uWx[${G.WX.S0 + 3}].rgb; float see = key.w * min(1.0, dot(key.rgb, vec3(0.4))); glint *= see; glare *= see; // no glare when a cloud hides the sun
      float s = (scr(vP.xz * 23.0) + scr(vP.zy * 31.0 + 4.0)) * pow(sd, 5.0) * see;
      vec3 c = mix(tint * amb, mix(vec3(0.86, 0.93, 1.0) * amb, key.rgb, glare), clamp(f * 0.7 + glare * 0.5, 0.0, 1.0)) + key.rgb * (glint * 1.4 + s * 0.4);
      float a = haze + f * 0.3 + glare * 0.1 + glint * 0.6 + s * 0.35;
      if (wet.x > 0.01) { vec2 q = abs(vP.x) > 0.3 ? vec2(vP.y, vP.z) : vec2(vP.x, vP.z - vP.y); float b = beads(q * 34.0, 0.0) + beads(q * 61.0 + 9.0, 5.0) * 0.7; c = mix(c, vec3(0.62, 0.68, 0.74) * amb, min(1.0, b)); a += b * 0.32 + wet.x * 0.03; }
      gl_FragColor = vec4(c, clamp(a, 0.0, 0.85)); }`;
  const insideGlass = (tint, haze) => new T.ShaderMaterial({ uniforms: { tint: { value: tint.clone().lerp(new T.Color(0x9fc6e6), 0.5) }, sunV: { value: new V3(0, 1, 0) }, haze: { value: haze }, wet: G.WX.glass, uWx: G.WX.u }, vertexShader: GVS, fragmentShader: GFS, transparent: true, depthWrite: false, side: T.DoubleSide });

  // ---------- building one
  K.addCockpit = function (model, s) {
    const c = new T.Group(), ud = model.userData, P = ud.cp = {}, e = s.cam.cockpit, heavy = !!HEAVY[s.id], L = FIGHTER[s.id] || HEAVY[s.id] || FIGHTER.f16, civ = !!s.civil; c.position.set(e[0], e[1], e[2]);
    const mk = (col, r, mt, bump) => { const m = new T.MeshStandardMaterial({ color: col, roughness: r, metalness: mt || 0, envMapIntensity: 0.6 }); if (bump) { m.bumpMap = grain(bump); m.bumpScale = bump === 'cloth' ? 0.0016 : 0.0007; } return m; };
    const col = FACE[L.face], frame = heavy ? mk(0x3c4248, 0.6, 0.1, 'grain') : mk((ud.baseColor || new T.Color(0x6a7078)).clone().multiplyScalar(0.42), 0.55, 0.2);
    const dark = mk(0x17191c, 0.85, 0, 'grain'), rubber = mk(0x101113, 0.95, 0, 'grain'), mid = mk(new T.Color(col[1]).multiplyScalar(0.9), 0.75, 0, 'grain'), grey = mk(new T.Color(col[0]), 0.7, 0, 'grain'), trim = mk(0x8f969d, 0.35, 0.8), hood = mk(0x2a2d31, 1, 0, 'cloth'),
      suit = mk(civ ? 0xdfe3e8 : 0x4e5a3c, 0.95, 0, 'cloth'), legM = civ ? mk(0x1d2330, 0.9, 0, 'cloth') : suit, vest = mk(civ ? 0xdfe3e8 : 0x3a4430, 0.95, 0, 'cloth'), glove = mk(civ ? 0xc08f6f : 0x59624a, civ ? 0.6 : 0.85, 0, civ ? null : 'grain'), palm = civ ? glove : mk(0x33372c, 0.8, 0, 'grain'), strap = mk(civ ? 0x2b3036 : 0x7f8574, 0.9, 0, 'cloth'), yel = mk(0xd9b41e, 0.55), boot = mk(0x131416, 0.55, 0, 'grain'), paper = mk(0xe9e6da, 0.95), red = mk(0xb3261e, 0.5), seatM = mk(civ ? 0x2f4460 : 0x4b5145, 0.95, 0, 'cloth'), fleece = mk(0x8d8468, 1, 0, 'cloth');
    const soft = (r, fab, env) => { const m = new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: r, metalness: 0, envMapIntensity: env || 0.6, side: T.DoubleSide }); m.userData.fab = fab; return m; }, tint = (col2, r, fab) => { const m = soft(r, fab); m.color.set(col2); return m; };
    const handM = soft(civ ? 0.52 : 0.8, civ ? 'skin' : 'leather'), clothM = soft(0.95, 'cloth'), sleeveM = tint(civ ? 0xe4e7ea : 0x656a50, 0.95, 'cloth'), gripM = soft(0.62, 'leather'), bootM = soft(0.5, 'leather'), nailM = mk(0xdcae98, 0.28), RH = 0.0185;
    P.light = heavy ? { half: 1.75, mid: new V3(-e[0], -0.2, 0), sky: new V3(0, 0.55, -1).normalize(), dim: 2.3 } : { half: 1.12, mid: new V3(0, -0.3, -0.2), sky: new V3(0, 1, -0.12).normalize(), dim: 1.7 };
    const screen = new T.MeshBasicMaterial({ map: G.panelTexture(), fog: false, toneMapped: false }), glassy = new T.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 0.9, depthWrite: false });
    const put = (o, x, y, z, rx, rz, par) => { o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; (par || c).add(o); return o; };
    const V = (a) => new V3(a[0], a[1], a[2]), lm = (a, b, r, mat, r2, par) => { const o = limb(V(a), V(b), r, mat, r2, 18); (par || c).add(o); return o; }, joint = (p, r, mat, par) => put(new T.Mesh(new T.SphereGeometry(r, 16, 12), mat), p[0], p[1], p[2], 0, 0, par);
    const wedge = (b, W, H, mat2) => { const m = new T.MeshStandardMaterial({ map: b.map, bumpMap: b.bump, bumpScale: 0.002, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.6 }); return m; };
    const gm = P.glass = insideGlass(K.glass.color, heavy ? 0.02 : 0.03);
    // real knobs and toggle switches standing on a printed block panel; the panel lies in the group's XY plane, w x h metres
    const knobG = cache.knob || (cache.knob = (() => { const g = new T.CylinderGeometry(0.0062, 0.0074, 0.011, 14); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.0055); return g; })()), togG = cache.tog || (cache.tog = (() => { const g = new T.CylinderGeometry(0.0026, 0.0014, 0.017, 8); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.0085); return g; })()), capG = cache.cap || (cache.cap = (() => { const g = new T.BoxGeometry(0.0016, 0.0115, 0.0022); g.translate(0, 0.0006, 0.0118); return g; })()), markM = mk(0xf2f4f6, 0.7);
    const board = (style, w, h, seed, px, holes) => { // px: canvas pixels per metre; holes: [x, y, w, h] areas covered by a display, where no knob may stand
      const g = new T.Group(), W = Math.round(w * px), H = Math.round(h * px), b = blocks(style, W, H, 128 + seed % 3 * 26, 92, seed), m = new T.Mesh(new T.PlaneGeometry(w, h), wedge(b)); g.add(m);
      const open = (q) => !(holes || []).some((r) => Math.abs((q[0] - 0.5) * w - r[0]) < r[2] / 2 + 0.008 && Math.abs((0.5 - q[1]) * h - r[1]) < r[3] / 2 + 0.008), k = b.items.filter((q) => q[2] === 0 && open(q)), t = b.items.filter((q) => q[2] === 1 && open(q)), M4 = new T.Matrix4(), E = new T.Euler(), Q = new T.Quaternion(), one = new V3(1, 1, 1);
      const inst = (geo, mat, list, rot) => { if (!list.length) return; const im = new T.InstancedMesh(geo, mat, list.length); im.frustumCulled = false; list.forEach((q, i) => im.setMatrixAt(i, M4.compose(new V3((q[0] - 0.5) * w, (0.5 - q[1]) * h, 0), Q.setFromEuler(rot(q, E)), one))); g.add(im); };
      inst(knobG, dark, k, (q, E2) => E2.set(0, 0, q[3])); inst(capG, markM, k, (q, E2) => E2.set(0, 0, q[3])); inst(togG, trim, t, (q, E2) => E2.set(q[3], 0, 0)); return g; };
    // one live display with its bezel, push-buttons and cover glass
    const display = (par, q, z) => {
      const t = TILE[q[0]], w = q[3], h = q[4], round = q[5], g = round ? new T.CircleGeometry(w / 2, 40) : new T.PlaneGeometry(w, h), u = g.attributes.uv, asp = w / h, su = Math.min(1, asp), off = (1 - su) / 2, sv = Math.min(1, 1 / asp), ov = (1 - sv) / 2;
      for (let i = 0; i < u.count; i++) u.setXY(i, (t[0] + (off + u.getX(i) * su) * t[2]) / CW, 1 - (t[1] + (1 - ov - u.getY(i) * sv) * t[2]) / CH);
      const o = new T.Group(); o.position.set(q[1], q[2], z || 0); par.add(o);
      if (round) { const rim = new T.Mesh(new T.TorusGeometry(w / 2 + 0.003, 0.0055, 10, 44), dark); o.add(at(rim, 0, 0, 0.004)); for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; const sc = new T.Mesh(new T.CylinderGeometry(0.003, 0.003, 0.002, 8), trim); sc.rotation.x = Math.PI / 2; o.add(at(sc, Math.cos(a) * (w / 2 + 0.013), Math.sin(a) * (w / 2 + 0.013), 0.001)); } }
      else if (!L.wide) {
        const bz = 0.017; [[0, h / 2 + bz / 2, w + bz * 2, bz], [0, -h / 2 - bz / 2, w + bz * 2, bz], [-w / 2 - bz / 2, 0, bz, h], [w / 2 + bz / 2, 0, bz, h]].forEach((r) => o.add(at(rbox(r[2], r[3], 0.016, 0.003, dark), r[0], r[1], 0.004)));
        const bt = cache.btn || (cache.btn = new T.BoxGeometry(0.011, 0.0075, 0.006)), im = new T.InstancedMesh(bt, grey, 20), M4 = new T.Matrix4(); im.frustumCulled = false; for (let i = 0; i < 20; i++) { const d = (i % 5 - 2) * 0.2, sd = i / 5 | 0; M4.makeTranslation(sd < 2 ? d * w : (sd === 2 ? -1 : 1) * (w / 2 + bz / 2), sd < 2 ? (sd ? -1 : 1) * (h / 2 + bz / 2) : d * h, 0.0135); im.setMatrixAt(i, M4); } o.add(im);
      }
      o.add(at(new T.Mesh(g, screen), 0, 0, 0.0035)); const gl = new T.Mesh(g, glassy); gl.renderOrder = 1; o.add(at(gl, 0, 0, 0.0055));
    };
    // a hand on a grip: `on` is the part that moves, the grip stands along +Y of `rot` at `pos`; sd +1 is the right hand. The arm is solved from
    // the shoulder to the wrist, and the glove or skin is drawn to leave the wrist along it. opt.co: the other pilot, whose arms do not move
    const arm = (sd, on, pos, rot, o, opt) => {
      opt = opt || {}; o = Object.assign({ r: RH, civ: civ ? 1 : 0 }, o); const h = new T.Group(), w = K.handWrist(o.r), base = new V3(opt.co || 0, 0, 0); h.position.set(pos[0], pos[1], pos[2]); h.rotation.set(rot[0], rot[1], rot[2]); on.add(h);
      const S = new V3(base.x + sd * 0.185, -0.335, 0.2), pole = new V3(sd * (opt.out || 0.5), -1, 0.2), W = new V3(sd * w[0], w[1], w[2]); h.updateMatrix(); const pt = W.clone().applyMatrix4(h.matrix), cw = pt.clone(), turn = h.quaternion.clone();
      for (let q = on; q && q !== c; q = q.parent) { q.updateMatrix(); cw.applyMatrix4(q.matrix); turn.premultiply(q.quaternion); }
      const E = K.elbow(S, cw, pole, new V3()), fd = E.clone().sub(cw).normalize().applyQuaternion(turn.invert()); fd.x *= sd; fd.z = Math.max(fd.z, 0.45); fd.normalize();
      const m = new T.Group(); m.scale.x = sd; m.add(new T.Mesh(K.handGeo(o, fd.toArray()), handM)); if (civ) m.add(K.nails(o, nailM)); h.add(m);
      const up = new T.Group(), fore = new T.Group(); up.add(new T.Mesh(K.sleeve(K.ARM.LU, 0.076, 0.06, 0.055, 0, sd, 1.3), sleeveM)); const fl = K.ARM.LF - (opt.turn ? 0.037 : civ ? 0.055 : 0.05); fore.add(new T.Mesh(K.sleeve(fl, 0.055, 0.05, civ ? 0.0385 : 0.0395, 1, sd * 2.3, 1), sleeveM));
      if (sd < 0 && !opt.co && !opt.turn && civ) { const wt = new T.Group(); wt.position.y = K.ARM.LF - 0.018; const bd = new T.Mesh(new T.CylinderGeometry(0.0335, 0.0335, 0.018, 28, 1, true), boot); bd.material.side = T.DoubleSide; wt.add(bd); const dl = new T.Mesh(new T.CylinderGeometry(0.0155, 0.0165, 0.007, 28), trim); dl.rotation.z = Math.PI / 2; wt.add(at(dl, -0.036, 0, 0)); const df = new T.Mesh(new T.CircleGeometry(0.0135, 28), paper); df.rotation.y = -Math.PI / 2; wt.add(at(df, -0.0397, 0, 0)); wt.add(at(box(0.0006, 0.009, 0.0012, dark), -0.04, 0.004, 0)); wt.add(at(box(0.0006, 0.0012, 0.007, dark), -0.04, 0, 0.003)); fore.add(wt); }
      c.add(up, fore); const A = opt.turn ? { sd, on: h, pt: W, sh: S, pole, up, fore } : { sd, on, pt, sh: S, pole, up, fore }; if (opt.co) K.poseArms([A], c); else (P.arms = P.arms || []).push(A); return h; };
    // the pilot's own body: flight suit or uniform in one piece, boots, harness
    const body = (z, par, me) => {
      const p = par || c; put(new T.Mesh(K.bodyGeo(civ), clothM), 0, 0, z, 0, 0, p); [-1, 1].forEach((sd) => { const bt = put(new T.Mesh(K.bootGeo(), bootM), sd * 0.175, -0.955, z - 0.94, 0.12, 0, p); bt.rotation.y = -sd * 0.1; });
      if (!civ) { put(rbox(0.3, 0.27, 0.05, 0.022, vest), 0, -0.47, z - 0.095, 0, 0, p); put(rbox(0.09, 0.12, 0.035, 0.012, vest), -0.09, -0.52, z - 0.135, 0, 0, p); put(rbox(0.09, 0.09, 0.04, 0.012, vest), 0.09, -0.54, z - 0.135, 0, 0, p); const hose = new T.CatmullRomCurve3([[0.05, -0.33, z - 0.13], [0.12, -0.46, z - 0.18], [0.2, -0.6, z - 0.12], [0.27, -0.72, z]].map(V)); p.add(new T.Mesh(new T.TubeGeometry(hose, 40, 0.0155, 10), mk(0x5b5f58, 0.8, 0, 'grain'))); }
      else put(rbox(0.036, 0.3, 0.007, 0.003, legM), 0, -0.5, z - 0.108, 0.02, 0, p); // tie
      [-1, 1].forEach((sd) => put(rbox(0.044, 0.44, 0.008, 0.003, strap), sd * 0.088, -0.5, z - (civ ? 0.108 : 0.128), 0, sd * 0.05, p));
      put(rbox(0.07, 0.055, 0.02, 0.008, trim), 0, -0.66, z - 0.137, 0, 0, p); put(new T.Mesh(new T.TorusGeometry(0.014, 0.004, 6, 18), red), 0, -0.66, z - 0.124, 0, 0, p);
      if (me && !civ) { const kb = new T.Group(); put(kb, 0.137, -0.594, z - 0.3, 0.25, 0, p); kb.rotation.z = -0.08; put(rbox(0.13, 0.009, 0.18, 0.004, dark), 0, 0, 0, 0, 0, kb); put(box(0.03, 0.006, 0.012, trim), 0, 0.008, -0.08, 0, 0, kb); const pg = new T.Mesh(new T.PlaneGeometry(0.112, 0.155), new T.MeshStandardMaterial({ map: card(), roughness: 0.95, envMapIntensity: 0.6 })); pg.rotation.x = -Math.PI / 2; kb.add(at(pg, 0, 0.0052, 0.006)); [-0.055, 0.055].forEach((q) => { const st = new T.Mesh(new T.TorusGeometry(0.0725, 0.004, 6, 28), vest); st.scale.set(1, 1, 3); kb.add(at(st, -0.012, -0.075, q)); }); } // kneeboard strapped to the thigh
    };
    const grip = (par, y) => { // moulded control grip with trigger, trim hat and buttons
      const g = new T.Group(); put(g, 0, y, 0, 0, 0, par); g.add(new T.Mesh(K.gripGeo(), gripM)); put(rbox(0.008, 0.024, 0.011, 0.003, dark), 0, 0.036, -0.0235, 0.25, 0, g); put(new T.Mesh(new T.CylinderGeometry(0.0062, 0.0075, 0.007, 14), trim), -0.007, 0.0925, 0.003, 0.1, 0, g); put(new T.Mesh(new T.SphereGeometry(0.0052, 10, 8), dark), -0.007, 0.0975, 0.003, 0, 0, g);
      put(new T.Mesh(new T.CylinderGeometry(0.0055, 0.0055, 0.006, 14), red), 0.011, 0.091, -0.004, -0.1, -0.35, g); put(new T.Mesh(new T.CylinderGeometry(0.0045, 0.0045, 0.006, 12), grey), -0.0195, 0.074, 0.006, 0, 1.4, g); put(new T.Mesh(new T.CylinderGeometry(0.0045, 0.0045, 0.006, 12), trim), 0.004, 0.082, 0.0205, 1.2, 0, g); };

    if (heavy) {
      const cx = -e[0], hw = 1.25, xl = cx - hw, xr = cx + hw, wall = mk(L.face === 'bus' ? 0x8c99a5 : L.face === 'ru' ? 0x6f9290 : 0x5a6067, 0.85, 0, 'grain'), wallD = mk(0x33383d, 0.9, 0, 'cloth'), ceil = mk(L.face === 'bus' ? 0xb4bcc4 : 0x6d747b, 0.9, 0, 'cloth');
      put(box(hw * 2 + 0.1, 0.05, 2.5, wallD), cx, -1.07, -0.1); put(box(hw * 2 + 0.1, 0.05, 1.95, ceil), cx, 0.63, 0.12); put(rbox(hw * 2 + 0.1, 0.2, 0.14, 0.03, wall), cx, 0.54, -0.82);                    // floor, ceiling, windshield header
      put(box(hw * 2 + 0.1, 0.84, 0.06, wallD), cx, -0.67, -1.2); put(box(hw * 2 + 0.1, 1.75, 0.06, wall), cx, -0.22, 1.08);                                                                                 // nose and rear bulkheads
      put(rbox(0.72, 1.5, 0.04, 0.015, mid), cx, -0.32, 1.04); put(rbox(0.05, 0.05, 0.05, 0.012, trim), cx + 0.28, -0.3, 1.0); { const q = board(L.face, 0.75, 1.1, 41, 1050); q.rotation.y = Math.PI; put(q, cx - 0.82, 0.02, 1.045); const q2 = board(L.face, 0.75, 1.1, 42, 1050); q2.rotation.y = Math.PI; put(q2, cx + 0.82, 0.02, 1.045); }   // door, circuit-breaker walls
      [xl, xr].forEach((x, i) => {
        const sd = i ? 1 : -1; put(box(0.05, 0.82, 2.4, wall), x, -0.67, -0.1); put(box(0.05, 0.92, 0.95, wall), x, 0.17, 0.62); put(box(0.05, 0.22, 1.0, wall), x, 0.53, -0.33); put(rbox(0.11, 0.05, 1.32, 0.018, wall), x - sd * 0.02, -0.27, -0.48); // side walls, window sill
        put(rbox(0.08, 0.74, 0.09, 0.02, frame), x, 0.08, 0.14); put(rbox(0.07, 0.74, 0.07, 0.018, frame), x, 0.08, -0.45); const sg = new T.Mesh(new T.PlaneGeometry(1.25, 0.7), gm); sg.rotation.y = Math.PI / 2; put(sg, x, 0.08, -0.48);
        put(rbox(0.24, 0.42, 1.5, 0.03, grey), x - sd * 0.14, -0.86, -0.1); const cb = board(L.face, 0.21, 1.1, 21 + i, 1050); cb.rotation.set(-Math.PI / 2, 0, 0); put(cb, x - sd * 0.14, -0.648, -0.2); cb.rotation.x = -Math.PI / 2; });                                       // side consoles
      [xl + 0.03, cx, xr - 0.03].forEach((x) => put(rbox(0.065, 0.94, 0.07, 0.02, frame), x, 0.09, -0.985, 0.45)); [cx - hw / 2, cx + hw / 2].forEach((x) => { put(new T.Mesh(new T.PlaneGeometry(hw - 0.1, 0.8), gm), x, 0.08, -0.985, 0.45); lm([x + 0.28, -0.235, -0.985], [x - 0.12, -0.225, -1.09], 0.007, dark); }); // posts, panes, wipers
      put(rbox(hw * 2, 0.07, 0.6, 0.032, hood), cx, -0.272, -0.9); put(rbox(hw * 2 - 0.02, 0.05, 0.05, 0.02, hood), cx, -0.31, -0.62);                                                                  // glareshield
      { const f = board(L.face, 0.66, 0.062, 57, 1500); put(f, cx, -0.31, -0.592); }                                                                                                              // autopilot panel on the coaming
      put(box(hw * 2 - 0.06, 0.56, 0.3, mid), cx, -0.6, -0.84); const face = new T.Group(); put(face, 0, -0.52, -0.682, -0.1); const bk = board(L.face, hw * 2 - 0.1, 0.4, 63, 1000, [[-cx, -0.01, 0.56, 0.4], [cx, -0.01, 0.56, 0.4], [0, 0, L.mid.length > 1 && L.mid[0][1] ? 0.54 : 0.3, 0.4]]); face.add(at(bk, cx, 0, 0));
      [0, cx * 2].forEach((x) => { const g = new T.Group(); g.add(at(rbox(0.56, 0.4, 0.008, 0.003, grey), 0, -0.01, 0.004)); L.pil.forEach((q) => display(g, q, 0.009)); face.add(at(g, x, 0, 0)); }); { const g = new T.Group(), w2 = L.mid.length > 1 && L.mid[0][1] ? 0.54 : 0.3; g.add(at(rbox(w2, 0.4, 0.008, 0.003, grey), 0, 0, 0.006)); L.mid.filter((q) => q[2] > -0.12).forEach((q) => display(g, q, 0.011)); face.add(at(g, cx, 0, 0)); }
      P.gearH = put(rbox(0.016, 0.016, 0.09, 0.005, trim), cx + 0.215, -0.5, -0.63); const kn = new T.Mesh(new T.CylinderGeometry(0.024, 0.024, 0.022, 20), rubber); kn.rotation.z = Math.PI / 2; P.gearH.add(at(kn, 0, 0, 0.045)); put(box(0.02, 0.13, 0.006, dark), cx + 0.215, -0.46, -0.668);
      put(rbox(0.75, 0.07, 0.95, 0.02, mid), cx, 0.585, -0.25); { const o = board(L.face, 0.68, 0.9, 71, 1050); o.rotation.x = Math.PI / 2; put(o, cx, 0.548, -0.25); o.rotation.x = Math.PI / 2; } // overhead panel
      put(rbox(0.46, 0.42, 1.12, 0.02, mid), cx, -0.7, -0.12); { const o = board(L.face, 0.42, 1.0, 83, 1050); put(o, cx, -0.4885, -0.1, -Math.PI / 2); } if (L.mid.length > 1 && !L.mid[0][1]) { const g = new T.Group(); display(g, [L.mid[1][0], 0, 0, 0.19, 0.19], 0); put(rbox(0.26, 0.03, 0.26, 0.01, mid), cx, -0.478, -0.52, 0.5); put(g, cx, -0.46, -0.515, -Math.PI / 2 + 0.5); }
      const nT = L.levers, gap = Math.min(0.055, 0.24 / nT); P.levers = []; put(rbox(0.3, 0.05, 0.2, 0.022, dark), cx, -0.48, -0.2);
      for (let i = 0; i < nT; i++) { const lv = new T.Group(); put(lv, cx + (i - (nT - 1) / 2) * gap, -0.5, -0.2); put(rbox(0.012, 0.14, 0.024, 0.004, trim), 0, 0.07, 0, 0, 0, lv); { const kb = new T.Mesh(new T.CylinderGeometry(0.0235, 0.0235, gap * 0.88, 24), L.face === 'bus' ? dark : paper); kb.rotation.z = Math.PI / 2; lv.add(at(kb, 0, 0.15, 0)); }; P.levers.push(lv); }
      const small = (x, m) => { const g = new T.Group(); put(g, x, -0.5, 0.05); put(rbox(0.014, 0.1, 0.02, 0.004, trim), 0, 0.05, 0, 0, 0, g); put(rbox(0.05, 0.03, 0.032, 0.008, m), 0, 0.11, 0, 0, 0, g); return g; }; P.flapL = small(cx + 0.16, paper); P.brkL = small(cx - 0.16, dark);
      [0, cx * 2].forEach((x) => { put(rbox(0.5, 0.86, 0.13, 0.05, seatM), x, -0.42, 0.38, 0.08); put(rbox(0.3, 0.2, 0.11, 0.045, seatM), x, 0.12, 0.4); put(rbox(0.52, 0.13, 0.52, 0.05, seatM), x, -0.88, 0.1); [-1, 1].forEach((q) => { put(rbox(0.07, 0.05, 0.36, 0.022, dark), x + q * 0.29, -0.66, 0.2); put(box(0.03, 0.3, 0.05, trim), x + q * 0.29, -0.8, 0.34); }); });
      body(0.2, null, true);
      const co = new T.Group(); put(co, cx * 2, 0, 0); body(0.2, co); { const hd = put(new T.Mesh(K.headGeo(), soft(0.6, 'skin')), 0, -0.07, 0.17, 0.06, 0, co); hd.rotation.y = 0.12; const band = new T.Mesh(new T.TorusGeometry(0.103, 0.007, 10, 32, Math.PI), dark); band.scale.set(0.95, 1.42, 1.6); put(band, 0, 0.0, 0.006, 0, 0, hd); [-1, 1].forEach((sd) => { const mf = new T.Mesh(new T.CylinderGeometry(0.033, 0.037, 0.026, 24), dark); mf.rotation.z = -sd * Math.PI / 2; hd.add(at(mf, sd * 0.094, 0.004, 0.012)); const rg = new T.Mesh(new T.TorusGeometry(0.03, 0.009, 10, 24), rubber); rg.rotation.y = Math.PI / 2; hd.add(at(rg, sd * 0.083, 0.004, 0.012)); }); lm([-0.095, -0.012, -0.005], [-0.034, -0.062, -0.1], 0.0028, dark, 0.0028, hd); const mc = new T.Mesh(new T.SphereGeometry(0.0085, 12, 10), rubber); hd.add(at(mc, -0.03, -0.064, -0.106)); } // head and headset
      // controls: Airbus side-stick, yokes for the big transports, a stick for the others; the right hand rests on the thrust levers
      const yoke = s.id === 'b52' || s.id === 'an225', ss = L.face === 'bus', base = ss ? [-0.46, -0.6, -0.3] : [0, -0.98, -0.5], stick = P.stick = new T.Group(); put(stick, base[0], base[1], base[2]); let gx = 0, gy, gz = 0;
      if (ss) { put(rbox(0.22, 0.05, 0.5, 0.02, mid), -0.5, -0.632, -0.25); put(new T.Mesh(new T.CylinderGeometry(0.03, 0.045, 0.05, 18), rubber), 0, 0.012, 0, 0, 0, stick); gy = 0.11; grip(stick, gy); }
      else if (yoke) { lm([0, 0, 0], [0, 0.47, 0.06], 0.026, dark, 0.024, stick); const wh = P.wheel = new T.Group(); put(wh, 0, 0.5, 0.06, 0, 0, stick); put(rbox(0.13, 0.07, 0.05, 0.02, dark), 0, 0, 0, 0, 0, wh); [-1, 1].forEach((sd) => { lm([sd * 0.05, 0, 0], [sd * 0.16, -0.012, 0], 0.014, dark, 0.014, wh); lm([sd * 0.16, -0.015, 0], [sd * 0.172, 0.11, 0], 0.0165, rubber, 0.0165, wh); joint([sd * 0.172, 0.112, 0], 0.017, rubber, wh); }); put(new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.012, 20), trim), 0, 0, 0.026, Math.PI / 2, 0, wh); gx = -0.168; gy = 0.545; gz = 0.06; }
      else { lm([0, 0, 0], [0, 0.4, 0], 0.017, trim, 0.015, stick); put(new T.Mesh(new T.CylinderGeometry(0.03, 0.06, 0.09, 18), rubber), 0, 0.04, 0, 0, 0, stick); gy = 0.46; grip(stick, gy); }
      if (P.wheel) P.turn = arm(-1, P.wheel, [gx, gy - 0.5, 0], [0, 0, 0], { r: 0.0175, short: 1 }, { turn: 1 }); else arm(-1, stick, [gx, gy, gz], [0, 0, 0], { stick: 1, trig: 1 });
      const hold = Math.min(nT, Math.max(2, Math.floor(0.12 / gap))); P.thrP = [cx - (nT > hold ? (nT - hold) / 2 * gap : 0) + 0.004, -0.5, -0.2, 0.15]; const th = P.thr = new T.Group(); put(th, P.thrP[0], -0.35, -0.2); P.thrZ = -0.2; P.thrRange = 0;
      arm(1, th, [0, 0, 0], [0, 0, Math.PI / 2 - 0.12], { r: 0.024 }, { out: 0.7 });
      { const x2 = cx * 2; if (ss) { put(rbox(0.22, 0.05, 0.5, 0.02, mid), x2 + 0.5, -0.632, -0.25); const s2 = new T.Group(); put(s2, x2 + 0.46, -0.6, -0.3); put(new T.Mesh(new T.CylinderGeometry(0.03, 0.045, 0.05, 18), rubber), 0, 0.012, 0, 0, 0, s2); grip(s2, 0.11); arm(1, s2, [0, 0.11, 0], [0, 0, 0], { stick: 1, trig: 1 }, { co: x2 }); } else arm(1, c, [x2 + 0.15, -0.668, -0.25], [0.3, 0, Math.PI / 2], { r: 0.066 }, { co: x2 }); arm(-1, c, [x2 - 0.15, -0.668, -0.25], [0.3, 0, -Math.PI / 2], { r: 0.066 }, { co: x2 }); } // the other pilot rests a hand on the knee
    } else {
      put(box(1.06, 0.04, 1.75, dark), 0, -1.03, -0.2); put(box(1.06, 0.8, 0.04, mid), 0, -0.63, -1.1); put(box(1.06, 0.86, 0.05, mid), 0, -0.6, 0.66); put(rbox(0.98, 0.06, 0.32, 0.02, frame), 0, -0.21, 0.54);     // floor, bulkheads, rear deck
      [-1, 1].forEach((sd) => {
        put(box(0.04, 0.8, 1.8, mid), sd * 0.52, -0.65, -0.2); put(rbox(0.085, 0.055, 1.86, 0.02, frame), sd * 0.497, -0.278, -0.2); put(rbox(0.026, 0.022, 1.8, 0.008, rubber), sd * 0.462, -0.252, -0.2);             // side wall, canopy rail and seal
        [-0.75, -0.35, 0.05, 0.42].forEach((z) => put(rbox(0.025, 0.24, 0.04, 0.008, grey), sd * 0.495, -0.44, z)); lm([sd * 0.488, -0.37, -0.95], [sd * 0.488, -0.37, 0.55], 0.009, rubber); lm([sd * 0.488, -0.395, -0.95], [sd * 0.488, -0.395, 0.55], 0.007, trim);   // frames, wiring and pipe runs
        put(rbox(0.225, 0.44, 1.34, 0.015, mid), sd * 0.39, -0.805, 0.0); const cb = board(L.face, 0.205, 1.28, sd > 0 ? 11 : 12, 1250); put(cb, sd * 0.39, -0.583, 0.0, -Math.PI / 2);                                                          // console
        put(rbox(0.15, 0.4, 0.05, 0.012, mid), sd * 0.425, -0.49, -0.66); put(board(L.face, 0.13, 0.36, sd > 0 ? 13 : 14, 1300), sd * 0.425, -0.49, -0.632);                                                                           // auxiliary panel
        put(rbox(0.11, 0.13, 0.025, 0.01, trim), sd * 0.175, -0.92, -1.03, -0.3); lm([sd * 0.175, -0.86, -1.04], [sd * 0.175, -0.7, -1.08], 0.012, trim); lm([sd * 0.19, -0.1, 0.46], [sd * 0.19, 0.42, 0.52], 0.016, trim); });   // rudder pedals, seat rails
      // glareshield: a cloth-covered hood, rounded down at the sides
      { const sh = new T.Shape(); sh.moveTo(-0.475, -0.36); sh.bezierCurveTo(-0.46, -0.29, -0.4, -0.272, -0.3, -0.262); sh.bezierCurveTo(-0.15, -0.25, 0.15, -0.25, 0.3, -0.262); sh.bezierCurveTo(0.4, -0.272, 0.46, -0.29, 0.475, -0.36); sh.lineTo(0.455, -0.36); sh.bezierCurveTo(0.43, -0.31, 0.36, -0.297, 0.3, -0.292); sh.lineTo(-0.3, -0.292); sh.bezierCurveTo(-0.36, -0.297, -0.43, -0.31, -0.455, -0.36); sh.closePath(); const g = new T.ExtrudeGeometry(sh, { depth: 0.54, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 14 }); put(new T.Mesh(g, hood), 0, 0, -1.08); }
      put(rbox(0.8, 0.46, 0.3, 0.015, mid), 0, -0.525, -0.782); const face = new T.Group(); put(face, 0, -0.475, -0.62, -0.1); face.add(at(board(L.face, 0.74, 0.4, 5, 1300, L.scr.map((q) => [q[1], q[2], q[3] + 0.034, q[4] + 0.034]).concat(L.icp ? [[0, 0.13, 0.16, 0.12]] : [])), 0, 0, -0.002)); if (L.wide) face.add(at(rbox(L.scr.length * L.scr[0][3] + 0.03, L.scr[0][4] + 0.03, 0.012, 0.005, dark), L.scr.reduce((a, q) => a + q[1], 0) / L.scr.length, L.scr[0][2], -0.0035)); L.scr.forEach((q) => display(face, q, 0));
      put(rbox(0.19, 0.36, 0.34, 0.015, mid), 0, -0.86, -0.66); put(board(L.face, 0.17, 0.26, 15, 1300), 0, -0.82, -0.487);                                                                                                                                         // pedestal
      if (L.icp) { put(rbox(0.15, 0.1, 0.05, 0.01, dark), 0, -0.352, -0.565, -0.35); const kb = board('black', 0.13, 0.08, 31, 1300); put(kb, 0, -0.347, -0.538, -0.35); }                                                                                      // up-front controls
      P.gearH = put(rbox(0.012, 0.012, 0.08, 0.004, trim), -0.437, -0.42, -0.6); { const k = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.018, 20), red); k.rotation.z = Math.PI / 2; P.gearH.add(at(k, 0, 0, 0.045)); }
      // ejection seat, firing handle, harness
      put(rbox(0.46, 0.9, 0.12, 0.03, seatM), 0, -0.45, 0.38, 0.1); put(rbox(0.3, 0.26, 0.13, 0.04, dark), 0, 0.1, 0.42); put(rbox(0.22, 0.17, 0.05, 0.022, fleece), 0, 0.06, 0.345); put(rbox(0.44, 0.12, 0.5, 0.045, fleece), 0, -0.88, 0.1); [-1, 1].forEach((sd) => put(rbox(0.045, 0.34, 0.5, 0.015, seatM), sd * 0.245, -0.8, 0.14)); put(new T.Mesh(new T.TorusGeometry(0.045, 0.0085, 10, 24), yel), 0, -0.745, -0.2, -0.5); for (let i = 0; i < 4; i++) put(new T.Mesh(new T.TorusGeometry(0.045, 0.0088, 10, 6, 0.4), dark), 0, -0.745, -0.2, -0.5, i * Math.PI / 2);
      body(0.2, null, true);
      if (L.hud) { // head-up display: projector, lens and two raked combiner glasses in a slim frame
        put(rbox(0.17, 0.06, 0.24, 0.015, dark), 0, -0.262, -0.72); const ln = new T.Mesh(new T.CylinderGeometry(0.058, 0.062, 0.014, 32), rubber); put(ln, 0, -0.23, -0.7); put(new T.Mesh(new T.CircleGeometry(0.052, 32), new T.MeshPhysicalMaterial({ color: 0x0a2a18, roughness: 0.02, metalness: 0.4, envMapIntensity: 1.4 })), 0, -0.222, -0.7, -Math.PI / 2);
        const hg = new T.Group(); put(hg, 0, -0.228, -0.69, 0.42); P.hud = [[-0.1, 0], [0.1, 0], [0.1, 0.31], [-0.1, 0.31]].map((q) => new V3(q[0], -0.228 + q[1] * Math.cos(0.42), -0.69 + q[1] * Math.sin(0.42))); [-1, 1].forEach((sd) => { hg.add(at(rbox(0.005, 0.2, 0.011, 0.002, dark), sd * 0.1035, 0.1, 0)); hg.add(at(rbox(0.005, 0.1, 0.055, 0.002, dark), sd * 0.1035, 0.04, -0.028)); }); const cm = new T.MeshPhysicalMaterial({ color: 0x9fe8c0, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.035, envMapIntensity: 0.16, depthWrite: false, side: T.DoubleSide }), rs = new T.Shape(); rs.moveTo(-0.101, 0); rs.lineTo(0.101, 0); rs.lineTo(0.101, 0.28); rs.quadraticCurveTo(0.101, 0.31, 0.071, 0.31); rs.lineTo(-0.071, 0.31); rs.quadraticCurveTo(-0.101, 0.31, -0.101, 0.28); hg.add(new T.Mesh(new T.ShapeGeometry(rs), cm)); const g2 = new T.Mesh(new T.ShapeGeometry(rs), cm); g2.scale.y = 0.62; hg.add(at(g2, 0, 0, -0.055)); { const N = 14, pt = [0.2, 0.22, 0.24, 0.26].map((q) => new V3(-0.101, q, 0)); for (let i = 0; i <= N; i++) { const a = Math.PI - i / N * Math.PI / 2; pt.push(new V3(-0.071 + Math.cos(a) * 0.03, 0.28 + Math.sin(a) * 0.03, 0)); } for (let i = 0; i <= N; i++) { const a = Math.PI / 2 - i / N * Math.PI / 2; pt.push(new V3(0.071 + Math.cos(a) * 0.03, 0.28 + Math.sin(a) * 0.03, 0)); } [0.26, 0.24, 0.22, 0.2].forEach((q) => pt.push(new V3(0.101, q, 0))); hg.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pt), 60, 0.0011, 6), dark)); } }
      else if (s.id !== 'f35') { const cp = new T.Mesh(new T.SphereGeometry(0.03, 20, 14), dark); put(cp, 0, -0.225, -0.7); }
      // stick (side-stick or centre stick) with the right hand, throttle with the left
      const side = !!L.side, sb = side ? [0.385, -0.58, -0.27] : [0, -0.99, -0.36], gy = side ? 0.115 : 0.44, stick = P.stick = new T.Group(); put(stick, sb[0], sb[1], sb[2]); put(new T.Mesh(new T.CylinderGeometry(0.026, side ? 0.04 : 0.065, side ? 0.035 : 0.1, 20), rubber), 0, side ? 0.014 : 0.045, 0, 0, 0, stick); lm([0, 0, 0], [0, gy - 0.05, 0], side ? 0.017 : 0.0155, side ? rubber : trim, 0.015, stick); grip(stick, gy);
      arm(1, stick, [0, gy, 0], [0, 0, 0], { stick: 1, trig: 1 }, { out: side ? 0.35 : 0.8 });
      // throttle: a bar grip leaning inboard on an arm that slides along the console; the palm lies over it
      const tb = [-0.385, -0.478, -0.12], th = P.thr = new T.Group(), ta = [0, 0, -1.02]; put(th, tb[0], tb[1], tb[2]); P.thrZ = -0.12; P.thrRange = 0.17; put(rbox(0.05, 0.012, 0.42, 0.004, dark), tb[0], -0.578, -0.2);
      { const gg = new T.Group(); put(gg, 0, 0, 0); gg.rotation.set(ta[0], ta[1], ta[2]); th.add(gg); const br = new T.Mesh(new T.CapsuleGeometry(0.0225, 0.072, 8, 24), rubber); gg.add(at(br, 0, -0.012, 0)); gg.add(at(rbox(0.036, 0.03, 0.04, 0.009, rubber), -0.002, 0.038, 0.002)); [[-0.006, 0.0555, 0.008, red], [0.009, 0.0555, 0.004, trim], [0.002, 0.0555, -0.011, grey]].forEach((q) => gg.add(at(new T.Mesh(new T.SphereGeometry(0.0052, 12, 8), q[3]), q[0], q[1], q[2]))); lm([-0.044, -0.03, 0], [-0.03, -0.1, 0], 0.012, trim, 0.013, th); }
      arm(-1, th, [0, 0, 0], ta, { r: 0.0228 }, { out: 0.4 });
      // canopy: windscreen bow with mirrors, rear hoop, glass
      const hoop = (z, w, sx, sy) => { const N = 48, D = 0.045, pos = [], idx = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI, cs = Math.cos(a), sn = Math.sin(a); [[1, -D / 2], [1, D / 2], [1 - w / sx, D / 2 * 0.8], [1 - w / sx, -D / 2 * 0.8]].forEach((q) => pos.push(cs * sx * q[0], sn * sy * (q[0] < 1 ? 1 - w / sy : 1), q[1])); } for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + (j + 1) % 4; idx.push(a, b, a + 4, b, b + 4, a + 4); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const n = g.toNonIndexed(); n.computeVertexNormals(); const fm = frame.clone(); fm.side = T.DoubleSide; put(new T.Mesh(n, fm), 0, -0.275, z); };
      if (L.bow) { hoop(-0.8, 0.026, 0.49, 0.6); [-1, 0, 1].forEach((i) => { const a = Math.PI / 2 + i * 0.5, g = new T.Group(); g.add(rbox(0.1, 0.042, 0.018, 0.008, dark)); g.add(at(new T.Mesh(new T.PlaneGeometry(0.088, 0.032), mk(0xc4d0da, 0.03, 1)), 0, 0, 0.0095)); g.children[1].material.envMapIntensity = 1.2; put(g, Math.cos(a) * 0.435, -0.275 + Math.sin(a) * 0.548, -0.775); g.rotation.z = a - Math.PI / 2; g.rotation.x = 0.12; }); }
      hoop(0.62, 0.034, 0.49, 0.6);
      const glass = new T.Mesh(new T.SphereGeometry(1, 40, 24, 0, Math.PI * 2, 0, Math.PI / 2), gm); glass.scale.set(0.5, 0.66, 1.62); put(glass, 0, -0.275, -0.12);
      put(rbox(0.022, 0.05, 0.05, 0.008, trim), 0.462, -0.335, 0.12); put(rbox(0.018, 0.018, 0.12, 0.006, yel), 0.444, -0.335, 0.07);                                                         // canopy jettison handle
    }
    c.traverse((o) => { o.layers.set(1); if (!o.isMesh) return; o.castShadow = false; const m = o.material; if (!m.transparent) o.layers.enable(3); if (m.isMeshStandardMaterial && !m.transparent) G.cabinLight(m); else if (!m.isShaderMaterial) G.nearDepth(m);
      // drawn nearest first: hands and body, coaming, panels, then the walls behind them
      if (!m.transparent) o.renderOrder = m.vertexColors ? -4 : m === hood ? -3 : m.map ? -2 : 0; });
    c.visible = false; model.add(c); ud.cockpit = c;

    // first-person exterior: the real nose ahead of the panel and the spine behind the seat, closed where the interior takes over, so the
    // airframe is still there when you look around
    const fp = new T.Group(), zF = heavy ? -1e9 : e[2] - 1.09, zA = e[2] + (heavy ? 1.2 : 0.7), plain = K.paint(0xeef0f2, 0.36);
    model.updateMatrixWorld(true);
    (ud.core ? ud.core.children.slice() : []).forEach((ch) => {
      if (!ch.isMesh || ch.userData.fpHide) return;
      if (ch.userData.loft) [[zF, -1], [zA, 1]].forEach((q) => { const p = K.clip(ch, q[0] - ch.position.z, q[1]); if (!p) return; if (p.userData.unit) p.material = plain; p.castShadow = true; fp.add(p); });
      else { const bb = new T.Box3().setFromObject(ch); if (bb.max.z < zF || bb.min.z > zA) fp.add(ch.clone()); }
    });
    fp.visible = false; model.add(fp); ud.fp = fp;
  };
})();
