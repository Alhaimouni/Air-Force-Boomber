// 2D HUD overlay: pitch ladder, flight path marker, tapes, minimap, warnings, impact pipper, cockpit panel.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp;
  const _v = new T.Vector3(), _d = new T.Vector3();
  const GREEN = '#6dff8f', RED = '#ff4b3a', AMBER = '#ffc341', MISSILE = 'MISSILE  —  BREAK / FLARES [C]';

  function proj(g, v, out) {
    _v.copy(v).applyMatrix4(g.camera.matrixWorldInverse);
    if (_v.z > -0.5) return false;
    _v.applyMatrix4(g.camera.projectionMatrix);
    out[0] = (_v.x * 0.5 + 0.5) * g.W; out[1] = (-_v.y * 0.5 + 0.5) * g.H;
    return true;
  }
  function projDir(g, yaw, p, out) {
    const cp = Math.cos(p);
    _d.set(-Math.sin(yaw) * cp, Math.sin(p), -Math.cos(yaw) * cp).multiplyScalar(5000).add(g.camera.position);
    return proj(g, _d, out);
  }
  const A = [0, 0], B = [0, 0], P = [0, 0];

  // the symbols a pilot sees on the head-up display glass: speed, height, heading and stores round the flight path
  function glassData(g, x, q, ppr) {
    const f = g.flight, cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4, fs = clamp(ppr * 0.0215, 11, 26), k = ppr, F = (m) => { x.font = 'bold ' + (fs * (m || 1)).toFixed(1) + 'px Consolas, monospace'; }, w = g.currentWeapon();
    const y0 = cy - 0.035 * k, L = cx - 0.092 * k, R = cx + 0.092 * k, ln = fs * 1.2; x.lineWidth = Math.max(1.1, fs * 0.09); x.textAlign = 'center';
    F(1.12); x.strokeRect(L - 0.044 * k, y0 - fs * 0.8, 0.078 * k, fs * 1.6); x.fillText(String(Math.round(f.ias * G.KTS)), L - 0.005 * k, y0 + 1); x.strokeRect(R - 0.043 * k, y0 - fs * 0.8, 0.088 * k, fs * 1.6); x.fillText(String(Math.round(f.pos.y * G.FT / 10) * 10), R + 0.001 * k, y0 + 1);
    F(0.9); x.textAlign = 'left'; ['M ' + f.mach.toFixed(2), 'G ' + f.nz.toFixed(1), 'α ' + (f.alpha * 57.3).toFixed(0)].forEach((t, i) => x.fillText(t, L - 0.044 * k, y0 + ln * (i + 1.5))); x.textAlign = 'right';
    ['R ' + Math.round(Math.max(0, f.agl) * G.FT), (f.vel.y >= 0 ? '+' : '') + Math.round(f.vel.y * 196.85 / 10) * 10, w ? w.def.short + ' ' + w.count : ''].forEach((t, i) => x.fillText(t, R + 0.045 * k, y0 + ln * (i + 1.5)));
    const e = f.euler(), hdg = ((-e.y * 57.2958) % 360 + 360) % 360, ty = cy - 0.128 * k, tw = 0.07 * k; x.textAlign = 'center'; F(0.85);
    for (let d = Math.ceil((hdg - 14) / 5) * 5; d <= hdg + 14; d += 5) { const px = cx + (d - hdg) / 14 * tw, dd = ((d % 360) + 360) % 360; x.beginPath(); x.moveTo(px, ty); x.lineTo(px, ty + (d % 10 ? 0.4 : 0.7) * fs); x.stroke(); if (!(d % 10)) x.fillText(String(dd / 10).padStart(2, '0'), px, ty - fs * 0.6); }
    x.beginPath(); x.moveTo(cx, ty + fs * 0.8); x.lineTo(cx - fs * 0.35, ty + fs * 1.4); x.lineTo(cx + fs * 0.35, ty + fs * 1.4); x.closePath(); x.stroke();
    if (f.gear > 0.02 || f.flaps > 0.02) { x.fillText((f.gear > 0.99 ? 'GEAR ' : f.gear > 0.02 ? 'GEAR.. ' : '') + (f.flaps > 0.02 ? 'FLAP ' + Math.round(f.flaps * 100) : ''), cx, cy + 0.125 * k); }
  }
  // the game's own overlay: speed, height and heading (cockpit view only)
  function tapes(g, x, W, H, f, yaw) {
    // speed / altitude boxes
    const cy = H * 0.5, lx = W * 0.5 - Math.min(330, W * 0.3), rx = W * 0.5 + Math.min(330, W * 0.3);
    const boxed = (bx, by, txt, align) => {
      x.font = 'bold 20px Consolas, monospace'; const w = 86;
      x.strokeRect(align === 'r' ? bx : bx - w, by - 15, w, 30); x.textAlign = 'center'; x.fillText(txt, align === 'r' ? bx + w / 2 : bx - w / 2, by + 1);
      x.font = '13px Consolas, monospace';
    };
    const rk = !!g.spec.rocket, hiAlt = f.pos.y > 30000;
    boxed(lx, cy, String(Math.round(rk ? f.V : f.ias * G.KTS)), 'l');
    x.textAlign = 'right';
    x.fillText(rk ? 'M/S' : 'KIAS', lx, cy - 26);
    x.fillText('M ' + f.mach.toFixed(2), lx, cy + 28);
    x.fillText('G ' + f.nz.toFixed(1), lx, cy + 46);
    x.fillText('AOA ' + (f.alpha * 57.3).toFixed(0) + '°', lx, cy + 64);
    boxed(rx, cy, hiAlt ? (f.pos.y / 1000).toFixed(1) : String(Math.round(f.pos.y * G.FT / 10) * 10), 'r');
    x.textAlign = 'left';
    x.fillText(hiAlt ? 'ALT KM' : 'ALT FT', rx, cy - 26);
    x.fillText(hiAlt ? 'R ' + (Math.max(0, f.agl) / 1000).toFixed(1) + ' KM' : 'R ' + Math.round(Math.max(0, f.agl) * G.FT), rx, cy + 28);
    x.fillText('VS ' + Math.round(f.vel.y * 196.85 / 10) * 10, rx, cy + 46);

    // heading tape
    const hdg = ((-yaw * 57.2958) % 360 + 360) % 360, ty = 46, tw = Math.min(260, W * 0.25);
    x.save(); x.beginPath(); x.rect(W / 2 - tw, ty - 26, tw * 2, 44); x.clip();
    const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    for (let d = Math.floor((hdg - 50) / 10) * 10; d <= hdg + 50; d += 10) {
      const px = W / 2 + (d - hdg) * (tw / 45), dd = ((d % 360) + 360) % 360;
      x.beginPath(); x.moveTo(px, ty + 4); x.lineTo(px, ty + 14); x.stroke();
      x.textAlign = 'center'; x.fillText(names[dd] || String(dd / 10).padStart(2, '0'), px, ty - 8);
    }
    x.restore();
    x.beginPath(); x.moveTo(W / 2, ty + 16); x.lineTo(W / 2 - 6, ty + 26); x.lineTo(W / 2 + 6, ty + 26); x.closePath(); x.stroke();
    x.textAlign = 'center'; x.fillText(String(Math.round(hdg)).padStart(3, '0') + '°', W / 2, ty + 38);
  }
  // the aircraft's controls and stores, bottom right: gear, flaps, brakes, throttle, weapon, flares, fuel, hull (both views)
  function systems(g, x, W, H, f) {
    const bx = W - 250, by = H - 150, spec = g.spec;
    x.textAlign = 'left'; x.font = '14px Consolas, monospace';
    const hasAB = spec.thrustAB > 0, thr = Math.round((hasAB ? Math.min(f.throttle / 0.9, 1) : f.throttle) * 100);
    x.strokeRect(bx, by, 14, 110); x.fillRect(bx + 2, by + 108 - 106 * f.throttle, 10, 106 * f.throttle);
    if (f.ab > 0.05) { x.fillStyle = AMBER; x.fillRect(bx + 2, by + 2, 10, 106 * 0.1 * f.ab); x.fillStyle = GREEN; }
    let ly = by + 6; const line = (t, c) => { x.fillStyle = c || GREEN; x.fillText(t, bx + 26, ly); ly += 19; };
    line('THR ' + thr + '%' + (f.ab > 0.5 ? '  AB' : ''), f.ab > 0.5 ? AMBER : GREEN);
    if (!spec.rocket) { // systems: gear lights, flap position, speed brake / wheel brakes
      const sx = bx, sy = by - 66, st = G.smoothstep, blinkS = (performance.now() % 400) < 240;
      x.font = '12px Consolas, monospace'; x.lineWidth = 1.4;
      x.fillStyle = GREEN; x.fillText('GEAR', sx, sy + 14);
      [[sx + 76, sy + 2, -0.06], [sx + 62, sy + 20, 0.05], [sx + 90, sy + 20, 0]].forEach((q) => {
        const dn = st(0.14 + q[2], 0.9 + q[2], f.gear), locked = f.gear >= 0.999, up = f.gear <= 0.001;
        x.strokeStyle = up ? 'rgba(109,255,143,0.45)' : locked ? GREEN : AMBER; x.strokeRect(q[0] - 6, q[1] - 6, 12, 12);
        if (locked) { x.fillStyle = GREEN; x.fillRect(q[0] - 4, q[1] - 4, 8, 8); }
        else if (!up) { x.fillStyle = f.gearOver && blinkS ? RED : AMBER; x.fillRect(q[0] - 4, q[1] - 4 + 8 * (1 - dn), 8, 8 * dn); }
      });
      x.fillStyle = f.gearOver ? RED : f.gear >= 0.999 ? GREEN : f.gear <= 0.001 ? GREEN : AMBER;
      x.fillText(f.gear >= 0.999 ? 'DOWN' : f.gear <= 0.001 ? 'UP' : (f.gearTarget ? 'EXTEND' : 'RETRACT'), sx, sy + 28);
      // flap gauge: track with three detents and a moving pointer
      const fx0 = sx + 122, fy0 = sy - 2, fh = 32, fc = f.flapOver ? RED : Math.abs(f.flaps - f.flapsTarget) > 1e-4 ? AMBER : GREEN;
      x.strokeStyle = GREEN; x.beginPath(); x.moveTo(fx0, fy0); x.lineTo(fx0, fy0 + fh); [0, 0.5, 1].forEach((d) => { x.moveTo(fx0, fy0 + d * fh); x.lineTo(fx0 + (d === f.flapsTarget ? 9 : 5), fy0 + d * fh); }); x.stroke();
      x.fillStyle = fc; x.beginPath(); x.moveTo(fx0 - 2, fy0 + f.flaps * fh); x.lineTo(fx0 - 10, fy0 + f.flaps * fh - 5); x.lineTo(fx0 - 10, fy0 + f.flaps * fh + 5); x.closePath(); x.fill();
      x.fillText('FLAP', fx0 + 14, fy0 + 6); x.fillText(f.flaps < 0.02 ? 'UP' : Math.round(f.flaps * (spec.maxG > 5 ? 25 : 40)) + '°' + (f.flapsTarget >= 1 ? ' FULL' : f.flapsTarget > 0 ? ' T/O' : ''), fx0 + 14, fy0 + 22);
      // brake bar: speed brake in the air, wheel brakes with disc temperature on the ground
      const hotC = f.brakeTemp > 520 ? RED : f.brakeTemp > 320 ? AMBER : GREEN;
      x.strokeStyle = GREEN; x.strokeRect(sx, sy + 40, 60, 9);
      x.fillStyle = f.onGround ? hotC : AMBER; x.fillRect(sx + 1.5, sy + 41.5, 57 * f.brake, 6);
      x.fillStyle = f.brake > 0.05 ? (f.onGround ? hotC : AMBER) : GREEN;
      x.fillText(f.onGround ? 'WHL BRK ' + (f.brakeTemp > 60 ? Math.round(f.brakeTemp / 10) * 10 + '°C' : '') : 'SPD BRK' + (f.brake > 0.05 ? ' ' + Math.round(f.brake * 100) + '%' : ''), sx + 68, sy + 45);
      if (!f.onGround && f.brakeTemp > 120) { x.fillStyle = hotC; x.fillText('BRK ' + Math.round(f.brakeTemp / 10) * 10 + '°C', sx + 150, sy + 45); }
      x.font = '14px Consolas, monospace'; x.lineWidth = 1.6; x.strokeStyle = GREEN;
    }
    const w = g.currentWeapon();
    line(w ? w.def.short + '  × ' + w.count : (spec.rocket ? 'G ' + f.nz.toFixed(1) + '  LOCAL g ' + f.gLocal.toFixed(1) : spec.civil ? 'CIVIL — NO WEAPONS' : 'NO WEAPONS'), w && w.count === 0 ? RED : GREEN);
    if (spec.flares) line('FLARES ' + g.flares);
    if (f.fuel !== undefined) line('FUEL ' + Math.round(f.fuel * 100) + '%', f.fuel < 0.15 ? RED : GREEN);
    line('HULL ' + Math.max(0, Math.round(f.health)) + '%', f.health < 50 ? RED : GREEN);
    x.fillStyle = GREEN;

  }
  function mapOverlay(g, x, H, f, yaw) {
    // minimap (heading-up)
    const mr = 88, mcx = 108, mcy = H - 108, wd = g.world;
    x.save(); x.shadowBlur = 0;
    x.beginPath(); x.arc(mcx, mcy, mr, 0, 6.283); x.clip();
    x.fillStyle = '#102a42'; x.fillRect(mcx - mr, mcy - mr, mr * 2, mr * 2);
    x.translate(mcx, mcy); x.rotate(yaw);
    const range = g.mapRange, ppm = mr / range, s = ppm / wd.mapScale, fs = wd.mapFarSpan * ppm;
    x.drawImage(wd.mapFar, (-wd.mapFarSpan / 2 - f.pos.x) * ppm, (-wd.mapFarSpan / 2 - f.pos.z) * ppm, fs, fs); // the other countries
    x.globalAlpha = 0.9;
    x.drawImage(wd.mapCanvas, -wd.mx(f.pos.x) * s, -wd.mz(f.pos.z) * s, wd.mapCanvas.width * s, wd.mapCanvas.height * s);
    x.globalAlpha = 1;
    const wx = g.weather; // weather radar: green, amber and red by how hard it rains
    if (wx && wx.active) wx.cells.forEach((c) => { const px = (c.x - f.pos.x) * ppm, pz = (c.z - f.pos.z) * ppm, R = c.R * ppm; if (Math.hypot(px, pz) > mr * 1.5 + R) return;
      (c.k === 1 ? [[0.95, '60,200,90', 0.42], [0.45, '235,205,60', 0.3]] : [[1, '60,200,90', 0.45], [0.72, '245,200,50', 0.55], [0.42, '240,60,45', 0.65]]).forEach((q) => { x.fillStyle = 'rgba(' + q[1] + ',' + (q[2] * c.fade).toFixed(2) + ')'; x.beginPath(); x.arc(px, pz, R * q[0], 0, 6.283); x.fill(); }); });
    const dot = (wx, wz, c, r) => { x.fillStyle = c; x.beginPath(); x.arc((wx - f.pos.x) * ppm, (wz - f.pos.z) * ppm, r, 0, 6.283); x.fill(); };
    if (range < 100000) G.AIRPORTS.forEach((a) => { x.fillStyle = '#e8edf2'; x.fillRect((a.x - f.pos.x) * ppm - 1.5, (a.z - 1800 - f.pos.z) * ppm, 3, Math.max(4, 3600 * ppm)); });
    wd.sams.forEach((sm) => { if (sm.alive && Math.abs(sm.x - f.pos.x) < range && Math.abs(sm.z - f.pos.z) < range) dot(sm.x, sm.z, '#ff3b30', 3.2); });
    if (g.mission && g.mission.phase === 'attack') g.mission.targets.forEach((t) => { if (t.alive) { x.strokeStyle = '#ffffff'; x.lineWidth = 1.2; x.beginPath(); x.arc((t.x - f.pos.x) * ppm, (t.z - f.pos.z) * ppm, 6, 0, 6.283); x.stroke(); } });
    const rtbP = g.mission && g.mission.phase === 'rtb' ? g.mission.rtb : g.landNav ? g.landNav.rtb : null;
    if (rtbP) { x.strokeStyle = '#6dff8f'; x.lineWidth = 2; x.beginPath(); x.arc((rtbP.x - f.pos.x) * ppm, (rtbP.z - f.pos.z) * ppm, 8, 0, 6.283); x.stroke(); }
    if (range >= 30000 && range < 100000) { x.fillStyle = '#e8edf2'; x.font = '10px Consolas, monospace'; x.textAlign = 'center'; G.CITIES.forEach((ct) => { if (ct.town) return; x.save(); x.translate((ct.x - f.pos.x) * ppm, (ct.z - f.pos.z) * ppm); x.rotate(-yaw); x.fillText(ct.name, 0, -8); x.restore(); }); }
    g.traffic.forEach((t) => { if (t.model.visible) dot(t.model.position.x, t.model.position.z, '#ffffff', 2); });
    { const D = G.DEVHOUSE, hx = (D.x - f.pos.x) * ppm, hy = (D.z - f.pos.z) * ppm; if (Math.hypot(hx, hy) < mr) { x.save(); x.translate(hx, hy); x.rotate(-yaw); x.fillStyle = '#ff5a7a'; x.beginPath(); x.moveTo(0, 5); x.bezierCurveTo(-9, -2, -4, -8, 0, -3); x.bezierCurveTo(4, -8, 9, -2, 0, 5); x.fill(); x.restore(); } } // home
    g.missiles.forEach((m) => dot(m.pos.x, m.pos.z, '#ffe04a', 2.5));
    (g.balloons || []).forEach((b) => { if (b.alive) dot(b.m.position.x, b.m.position.z, '#ffd24a', 2.4); });
    (g.subs || []).forEach((s) => { if (s.alive && s.depth < 0.6) dot(s.m.position.x, s.m.position.z, s.friendly ? '#4ad8ff' : '#ff8a3a', 2.6); });
    x.fillStyle = '#e8edf2'; x.fillRect((G.CARRIER.x - f.pos.x) * ppm - 2, (G.CARRIER.z - 166 - f.pos.z) * ppm, 4, Math.max(6, 332 * ppm));
    if (g.impact) dot(g.impact.x, g.impact.z, AMBER, 2);
    x.restore();
    x.strokeStyle = GREEN; x.beginPath(); x.arc(mcx, mcy, mr, 0, 6.283); x.stroke();
    x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(mcx, mcy - 7); x.lineTo(mcx - 5, mcy + 5); x.lineTo(mcx + 5, mcy + 5); x.closePath(); x.fill();
    x.fillStyle = GREEN; x.textAlign = 'center'; x.fillText((range / 1000) + ' km', mcx, mcy + mr + 12);
    // bearing to city / runway
    const brg = (tx, tz, label, yy) => {
      const b = (Math.atan2(tx - f.pos.x, -(tz - f.pos.z)) * 57.2958 + 360) % 360, d = Math.hypot(tx - f.pos.x, tz - f.pos.z);
      x.textAlign = 'left'; x.fillText(label + ' ' + String(Math.round(b)).padStart(3, '0') + '° ' + (d / 1000).toFixed(1) + 'km', mcx + mr + 14, yy);
    };
    let nap = G.AIRPORTS[0], nd = 1e12; G.AIRPORTS.concat([{ name: 'Carrier', x: G.CARRIER.x, z: G.CARRIER.z - 1700 }]).forEach((a) => { const d = Math.hypot(a.x - f.pos.x, a.z - f.pos.z); if (d < nd) { nd = d; nap = a; } });
    let nct = G.CITIES[0], ncd = 1e12; G.CITIES.forEach((ct) => { if (ct.town) return; const d = Math.hypot(ct.x - f.pos.x, ct.z - f.pos.z); if (d < ncd) { ncd = d; nct = ct; } });
    brg(nct.x, nct.z, nct.name.toUpperCase(), H - 60); brg(nap.x, nap.z + 1700, 'RWY  ' + nap.name.toUpperCase(), H - 42);
    if (wx && wx.active && f.pos.y < 20000) {
      const a = wx.air, vis = a.sigma > 0 ? 3.912 / a.sigma : 1e9, k = a.cloud > 0.2 ? 'IN CLOUD' : a.rain > 30 ? 'HEAVY RAIN' : a.rain > 1 ? 'RAIN' : '';
      x.fillText('WIND ' + wx.windText(wx.wind).toUpperCase() + (k ? '  ·  ' + k : '') + (vis < 9500 ? '  ·  VIS ' + (vis < 1000 ? Math.round(vis / 50) * 50 + ' M' : (vis / 1000).toFixed(1) + ' KM') : ''), mcx + mr + 14, H - 24);
    }
  }
  // where a bomb released now will hit, with the seconds it takes to fall
  function pipper(x, px, py, t) {
    x.beginPath(); x.arc(px, py, 12, 0, 6.283); x.stroke(); x.fillRect(px - 1.5, py - 1.5, 3, 3);
    x.textAlign = 'left'; x.fillText(t.toFixed(1) + 's', px + 17, py);
  }
  // the same from outside the aircraft: when that point is out of the picture, an arrow at the edge shows which way it lies
  function outsideAim(g, x, W, H) {
    if (!g.impact || !(g.ammoCount() > 0)) return;
    x.strokeStyle = x.fillStyle = AMBER; x.lineWidth = 2;
    if (proj(g, g.impact, A) && A[0] > 20 && A[0] < W - 20 && A[1] > 20 && A[1] < H - 20) pipper(x, A[0], A[1], g.impactT);
    else {
      _d.copy(g.impact).applyMatrix4(g.camera.matrixWorldInverse); const dx = _d.x, dy = -_d.y, k = Math.min((W / 2 - 40) / Math.max(1e-6, Math.abs(dx)), (H / 2 - 40) / Math.max(1e-6, Math.abs(dy)));
      const px = W / 2 + dx * k, py = H / 2 + dy * k;
      x.save(); x.translate(px, py); x.rotate(Math.atan2(dy, dx)); x.beginPath(); x.moveTo(-8, -10); x.lineTo(8, 0); x.lineTo(-8, 10); x.stroke(); x.restore();
      x.textAlign = px > W - 90 ? 'right' : 'left'; x.fillText(g.impactT.toFixed(1) + 's', px + (px > W - 90 ? -17 : 17), py);
    }
    x.strokeStyle = x.fillStyle = GREEN; x.lineWidth = 1.6;
  }
  // incoming missiles: an arrow towards each one, with its distance
  function missileArrows(g, x, W, H) {
    g.missiles.forEach((m) => {
      _d.copy(m.pos).applyMatrix4(g.camera.matrixWorldInverse);
      const a = Math.atan2(_d.x, -_d.y === 0 ? 1e-6 : _d.y), r = Math.min(W, H) * 0.3;
      const ang = Math.atan2(-_d.y, _d.x); // screen angle
      const px = W / 2 + Math.cos(ang) * r, py = H / 2 + Math.sin(ang) * r;
      x.save(); x.translate(px, py); x.rotate(ang); x.fillStyle = RED;
      x.beginPath(); x.moveTo(14, 0); x.lineTo(-8, -8); x.lineTo(-8, 8); x.closePath(); x.fill(); x.restore();
      x.fillStyle = RED; x.textAlign = 'center'; x.fillText((m.dist / 1000).toFixed(1) + ' km', px, py + 22); x.fillStyle = GREEN;
    });
  }
  const GQ = [[0, 0], [0, 0], [0, 0], [0, 0]];
  function glassQuad(g, cp) { const ck = g.model.userData.cockpit; g.model.updateMatrix(); ck.updateWorldMatrix(true, false); for (let i = 0; i < 4; i++) { _v.copy(cp.hud[i]).applyMatrix4(ck.matrixWorld).applyMatrix4(g.camera.matrixWorldInverse); if (_v.z > -0.05) return false; _v.applyMatrix4(g.camera.projectionMatrix); GQ[i][0] = (_v.x * 0.5 + 0.5) * g.W; GQ[i][1] = (-_v.y * 0.5 + 0.5) * g.H; } return true; }

  G.drawHUD = function (g) {
    const x = g.hctx, W = g.W, H = g.H, f = g.flight, e = f.euler();
    const pitch = e.x, yaw = e.y, roll = e.z;
    x.clearRect(0, 0, W, H);
    x.lineWidth = 1.6; x.strokeStyle = GREEN; x.fillStyle = GREEN; x.font = '13px Consolas, monospace'; x.textBaseline = 'middle';
    // (the dark halo that keeps the symbology readable over bright ground is a single CSS drop-shadow on the canvas,
    // set in game.js: one GPU pass a frame instead of a blurred shadow behind each of several hundred strokes)
    // From outside the aircraft the picture stays clean: the map, the aircraft's controls, the bomb aim point and incoming missiles.
    // Flight lines, speed, height and target markers are read in the cockpit view (V).
    if (g.view !== 1) {
      systems(g, x, W, H, f); x.font = '13px Consolas, monospace'; mapOverlay(g, x, H, f, yaw); outsideAim(g, x, W, H);
      if (!g.missiles.length) return;
      if (performance.now() % 500 < 300) { x.textAlign = 'center'; x.font = 'bold 22px Consolas, monospace'; x.fillStyle = RED; x.fillText(MISSILE, W / 2, H * 0.26); x.font = '13px Consolas, monospace'; }
      missileArrows(g, x, W, H); return;
    }
    const pd = pitch * 57.3;
    // From the pilot's seat the flight symbols are on the head-up display glass, and the rest is read off the panel. The F-35 has no such
    // glass: its helmet shows the symbols everywhere, so it keeps the overlay, as does anyone who turns it on with J.
    const cpt = g.view === 1 && g.model && g.model.userData.cp, real = !!cpt && !g.fullHud && g.spec.id !== 'f35', glass = real && cpt.hud && glassQuad(g, cpt);
    if (glass) { x.save(); x.beginPath(); GQ.forEach((q, i) => (i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]))); x.closePath(); x.clip(); }
    const sym = !real || glass, inner10 = glass ? 0.03 : 0.05, outer10 = glass ? 0.062 : 0.13;

    // pitch ladder (world-conformal)
    if (sym) for (let p = -80; p <= 80; p += 10) {
      if (Math.abs(p - pd) > 26) continue;
      const pr = p / 57.3, inner = p === 0 ? 0.035 : inner10, outer = p === 0 ? 0.42 : outer10;
      x.setLineDash(p < 0 ? [7, 5] : []);
      for (let s = -1; s <= 1; s += 2) {
        if (projDir(g, yaw + s * inner, pr, A) && projDir(g, yaw + s * outer, pr, B)) {
          x.beginPath(); x.moveTo(A[0], A[1]); x.lineTo(B[0], B[1]); x.stroke();
          if (p !== 0) { x.textAlign = s < 0 ? 'left' : 'right'; x.fillText(String(Math.abs(p)), B[0] - s * 4 + (s < 0 ? -26 : 26), B[1]); }
        }
      }
    }
    x.setLineDash([]);
    // boresight
    _d.set(0, 0, -1).applyQuaternion(f.q).multiplyScalar(5000).add(g.camera.position);
    if (sym && proj(g, _d, A)) { x.beginPath(); x.moveTo(A[0] - 14, A[1]); x.lineTo(A[0] - 5, A[1]); x.lineTo(A[0], A[1] + 5); x.lineTo(A[0] + 5, A[1]); x.lineTo(A[0] + 14, A[1]); x.stroke(); }
    // flight path marker
    let fpm = false;
    if (sym && f.V > 15) {
      _d.copy(f.vel).normalize().multiplyScalar(5000).add(g.camera.position);
      if (proj(g, _d, P)) {
        fpm = true;
        x.beginPath(); x.arc(P[0], P[1], 7, 0, 6.283); x.moveTo(P[0] - 7, P[1]); x.lineTo(P[0] - 20, P[1]); x.moveTo(P[0] + 7, P[1]); x.lineTo(P[0] + 20, P[1]); x.moveTo(P[0], P[1] - 7); x.lineTo(P[0], P[1] - 15); x.stroke();
      }
    }
    if (glass) { glassData(g, x, GQ, g.H / 2 / Math.tan(g.camera.fov * 0.008727)); x.restore(); x.lineWidth = 1.6; x.font = '13px Consolas, monospace'; }
    // bomb impact pipper
    if (g.impact && g.ammoCount() > 0 && proj(g, g.impact, A)) {
      x.strokeStyle = AMBER; x.fillStyle = AMBER;
      if (fpm) { x.beginPath(); x.moveTo(P[0], P[1] + 8); x.lineTo(A[0], A[1] - 12); x.stroke(); }
      pipper(x, A[0], A[1], g.impactT);
      x.strokeStyle = GREEN; x.fillStyle = GREEN;
    }

    // Moon marker for the rocket
    if (g.spec.rocket && proj(g, G.MOON.pos, A)) {
      x.strokeStyle = AMBER; x.fillStyle = AMBER; x.beginPath(); x.moveTo(A[0], A[1] - 14); x.lineTo(A[0] + 14, A[1]); x.lineTo(A[0], A[1] + 14); x.lineTo(A[0] - 14, A[1]); x.closePath(); x.stroke();
      x.textAlign = 'center'; x.fillText('MOON ' + Math.max(0, f.moonDist / 1000).toFixed(f.moonDist < 20000 ? 1 : 0) + ' km', A[0], A[1] + 28);
      x.strokeStyle = GREEN; x.fillStyle = GREEN;
    }
    if (!real) { tapes(g, x, W, H, f, yaw); systems(g, x, W, H, f); }

    const spec = g.spec;
    // warnings
    x.textAlign = 'center'; x.font = 'bold 22px Consolas, monospace';
    let wy = H * 0.26; const blink = (performance.now() % 500) < 300;
    const warnTxt = (t, c) => { x.fillStyle = c; x.fillText(t, W / 2, wy); wy += 28; };
    if (g.missiles.length && blink) warnTxt(MISSILE, RED);
    else if (g.locked && !g.missiles.length) { x.font = 'bold 15px Consolas, monospace'; warnTxt('RADAR LOCK', AMBER); x.font = 'bold 22px Consolas, monospace'; }
    if (f.stalled && blink) warnTxt('STALL', RED);
    if (g.windshear && blink) warnTxt('WINDSHEAR', RED);
    if (g.pullUp && blink) warnTxt('PULL UP', RED);
    else if (g.gearWarn && blink) warnTxt('LANDING GEAR  [G]', RED);
    if (!spec.rocket) {
      x.font = 'bold 15px Consolas, monospace';
      if (f.gearOver) warnTxt('GEAR OVERSPEED — LIMIT ' + f.vle + ' KT', AMBER);
      if (f.flapOver) warnTxt('FLAP OVERSPEED — LIMIT ' + f.vfe + ' KT', AMBER);
      if (f.onGround && f.brakeTemp > 520) warnTxt('HOT BRAKES', AMBER);
      x.font = 'bold 22px Consolas, monospace';
    }
    if (g.audioTransonic > 0.25) { x.font = 'bold 15px Consolas, monospace'; warnTxt('TRANSONIC BUFFET', AMBER); }
    if (f.onGround && f.V < 3 && f.throttle < 0.05 && g.time < 12 && g.spec.rocket) { x.font = '15px Consolas, monospace'; warnTxt('Hold SHIFT to ignite · W/S pitch · A/D yaw · Q/E roll · Z cuts the engines', GREEN); }
    else if (f.onGround && f.V < 3 && f.throttle < 0.05 && g.time < 12) { x.font = '15px Consolas, monospace'; warnTxt('Hold SHIFT for throttle · pull back [S / ↓] at rotation speed · H = help', GREEN); }
    x.fillStyle = GREEN; x.font = '13px Consolas, monospace';

    missileArrows(g, x, W, H);

    // mission target markers and steering cue
    const ms = g.mission || g.landNav;
    if (ms && (g.landNav || g.assistLevel() >= 1) && (ms.phase === 'attack' || ms.phase === 'rtb')) {
      const pts = ms.phase === 'attack' ? ms.targets.filter((t) => t.alive).map((t) => ({ x: t.x, y: 10, z: t.z, n: 'SAM' })) : [{ x: ms.rtb.x, y: 2, z: ms.rtb.z + 1700, n: 'LAND ' + ms.rtb.name.toUpperCase() }];
      let best = null, bd = 1e12; x.font = '12px Consolas, monospace';
      pts.forEach((t) => {
        const d = Math.hypot(t.x - f.pos.x, t.z - f.pos.z); if (d < bd) { bd = d; best = t; }
        _d.set(t.x, t.y, t.z);
        if (proj(g, _d, A) && A[0] > 0 && A[0] < W && A[1] > 0 && A[1] < H) {
          const c = ms.phase === 'attack' ? RED : GREEN, s = 11; x.strokeStyle = c; x.fillStyle = c; x.lineWidth = 1.8;
          x.beginPath(); x.moveTo(A[0] - s, A[1] - s + 5); x.lineTo(A[0] - s, A[1] - s); x.lineTo(A[0] - s + 5, A[1] - s); x.moveTo(A[0] + s - 5, A[1] - s); x.lineTo(A[0] + s, A[1] - s); x.lineTo(A[0] + s, A[1] - s + 5);
          x.moveTo(A[0] + s, A[1] + s - 5); x.lineTo(A[0] + s, A[1] + s); x.lineTo(A[0] + s - 5, A[1] + s); x.moveTo(A[0] - s + 5, A[1] + s); x.lineTo(A[0] - s, A[1] + s); x.lineTo(A[0] - s, A[1] + s - 5); x.stroke();
          x.textAlign = 'center'; x.fillText(t.n + ' ' + (d / 1000).toFixed(1) + 'km', A[0], A[1] - s - 8);
        }
      });
      if (best) { // arrow toward the nearest objective when it is off-screen
        _d.set(best.x, best.y, best.z); const on = proj(g, _d, A) && A[0] > 40 && A[0] < W - 40 && A[1] > 40 && A[1] < H - 40;
        if (!on) {
          _d.set(best.x, best.y, best.z).applyMatrix4(g.camera.matrixWorldInverse); const ang = Math.atan2(-_d.y, _d.x), rr = Math.min(W, H) * 0.36, px = W / 2 + Math.cos(ang) * rr, py = H / 2 + Math.sin(ang) * rr, c = ms.phase === 'attack' ? RED : GREEN;
          x.save(); x.translate(px, py); x.rotate(ang); x.strokeStyle = c; x.lineWidth = 2.4; x.beginPath(); x.moveTo(-10, -9); x.lineTo(8, 0); x.lineTo(-10, 9); x.stroke(); x.restore();
          x.fillStyle = c; x.textAlign = 'center'; x.fillText(best.n + ' ' + (bd / 1000).toFixed(1) + 'km', px, py + 24);
        }
        if (ms.phase === 'attack' && g.impact && Math.hypot(g.impact.x - best.x, g.impact.z - best.z) < 55 && (performance.now() % 300) < 190) { x.fillStyle = AMBER; x.font = 'bold 20px Consolas, monospace'; x.textAlign = 'center'; x.fillText('RELEASE', W / 2, H * 0.62); }
      }
      x.strokeStyle = GREEN; x.fillStyle = GREEN; x.lineWidth = 1.6; x.font = '13px Consolas, monospace';
    }
    if (!real) mapOverlay(g, x, H, f, yaw);
    x.shadowBlur = 0;
  };
})();
