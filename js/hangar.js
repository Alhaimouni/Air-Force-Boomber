// The hangar: a hall sized to the aircraft (steel frame, painted floor that mirrors the aircraft, open doors onto the apron),
// and the wing test: every control surface can be moved with sliders, keys, a joystick or by dragging it with the mouse.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, V3 = T.Vector3, $ = (id) => document.getElementById(id), YA = new V3(0, 1, 0);
  const DEG = 180 / Math.PI;

  // ---------- textures
  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  const once = (fn) => { let v; return () => v || (v = fn()); };
  // ribbed sheet, one rib a tile. The ribs are drawn as shading
  const sheetTex = once(() => canvasTex(64, 4, (x) => { for (let i = 0; i < 64; i++) { const k = i / 64, v = k < 0.36 ? 238 : k < 0.5 ? 178 : k < 0.86 ? 222 : 255; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, 0, 1, 4); } }, true));
  // trowelled concrete: grey in the red channel (colour), polish in the green one (how clearly it mirrors)
  const concrete = once(() => {
    const t = canvasTex(256, 256, (x) => {
      const im = x.createImageData(256, 256), wrap = (i, j, s, o, sd) => { const u = i / 256, v = j / 256, f = (a, b) => G.fbm(a * s + sd, b * s + sd, o); return (f(u, v) * (1 - u) + f(u + 1, v) * u) * (1 - v) + (f(u, v + 1) * (1 - u) + f(u + 1, v + 1) * u) * v; };
      for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const k = (j * 256 + i) * 4, a = wrap(j, i, 5, 4, 60), b = wrap(j, i, 3, 3, 90); im.data[k] = 128 + (a - 0.5) * 120 + (Math.random() - 0.5) * 9; im.data[k + 1] = clamp(200 + (b - 0.5) * 330, 60, 255); im.data[k + 2] = 0; im.data[k + 3] = 255; }
      x.putImageData(im, 0, 0);
    }, true); t.colorSpace = T.NoColorSpace; return t;
  });
  // the view through the doors: sky, far hills, the airfield's trees and buildings
  const outside = once(() => canvasTex(2048, 512, (x, w, h) => {
    const r = G.rng(11), hz = 400, s = x.createLinearGradient(0, 0, 0, hz); s.addColorStop(0, '#4f8ed0'); s.addColorStop(0.55, '#9cc4e8'); s.addColorStop(1, '#e4eef4'); x.fillStyle = s; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const cx = r() * w, cy = 60 + r() * 230, cw = 60 + r() * 150; for (let k = 0; k < 16; k++) { const px = cx + (r() - 0.5) * cw * 1.7, py = cy + (r() - 0.7) * cw * 0.2, rr = cw * (0.1 + r() * 0.17), q = x.createRadialGradient(px, py, 0, px, py, rr); q.addColorStop(0, 'rgba(255,255,255,0.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(px - rr, py - rr, rr * 2, rr * 2); } }
    const ridge = (col, y0, amp, f, sd) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w; i += 6) x.lineTo(i, y0 - G.fbm(i * f + sd, sd, 4) * amp); x.lineTo(w, h); x.fill(); };
    ridge('#a9bfd0', hz + 4, 84, 0.004, 3); ridge('#8aa69f', hz + 6, 46, 0.009, 17);
    for (let i = 0; i < 15; i++) { const bx = r() * w, bw = 40 + r() * 90, bh = 10 + r() * 18; x.fillStyle = ['#c9d0d5', '#aeb8bf', '#d9dcd8', '#93a0aa'][i % 4]; x.fillRect(bx, hz - bh + 4, bw, bh + 6); x.fillStyle = 'rgba(40,55,70,0.35)'; x.fillRect(bx + 4, hz - bh * 0.55, bw - 8, 3); }
    [620, 1390].forEach((tx) => { x.fillStyle = '#d5dadd'; x.fillRect(tx, hz - 66, 11, 72); x.fillStyle = '#33424f'; x.fillRect(tx - 7, hz - 80, 25, 14); x.fillStyle = '#e8ebec'; x.fillRect(tx - 9, hz - 84, 29, 4); });
    ridge('#55703f', hz + 9, 20, 0.05, 29); x.fillStyle = '#8b9b6c'; x.fillRect(0, hz + 6, w, h);
  }));
  const signTex = once(() => canvasTex(1024, 256, (x) => {
    x.fillStyle = '#e9edf0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 118px "Segoe UI", system-ui, sans-serif'; try { x.letterSpacing = '22px'; } catch (e) { /* older browsers */ } x.fillText('AIR BOOMBER', 523, 152);
    x.strokeStyle = '#ffb020'; x.lineWidth = 9; x.beginPath(); x.moveTo(110, 56); x.lineTo(450, 56); x.lineTo(512, 24); x.lineTo(574, 56); x.lineTo(914, 56); x.stroke();
  }));
  const bannerTex = (i) => canvasTex(128, 384, (x) => {
    const c = [['#17365f', '#e9edf0'], ['#7c2320', '#f0dfae'], ['#24482f', '#e9edf0']][i % 3]; x.fillStyle = c[0]; x.fillRect(0, 0, 128, 384); x.fillStyle = c[1]; x.fillRect(0, 300, 128, 10); x.fillRect(0, 318, 128, 4);
    x.save(); x.translate(64, 140); x.beginPath(); // an aircraft in plan view, nose up
    [[0, -84], [7, -58], [9, -20], [50, 22], [50, 36], [10, 26], [8, 52], [24, 68], [24, 78], [0, 70], [-24, 78], [-24, 68], [-8, 52], [-10, 26], [-50, 36], [-50, 22], [-9, -20], [-7, -58]].forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.fill(); x.restore();
    x.font = '700 40px "Segoe UI", sans-serif'; x.textAlign = 'center'; x.fillText(String(i + 1).padStart(2, '0'), 64, 362);
  });
  // painted floor: slabs, lead-in line, parking bay, walkway along the walls. Drawn in metres with the door at the top
  function floorTex(D) {
    const N = 2048;
    return canvasTex(N, N, (x) => {
      const hw = D.hw, hl = D.hl, r = G.rng(5); x.setTransform(N / (2 * hw), 0, 0, N / (2 * hl), N / 2, N / 2);
      x.fillStyle = '#8f9498'; x.fillRect(-hw, -hl, 2 * hw, 2 * hl);
      const sl = D.slab; for (let i = -Math.ceil(hw / sl); i < hw / sl; i++) for (let j = -Math.ceil(hl / sl); j < hl / sl; j++) { x.fillStyle = r() < 0.5 ? `rgba(0,0,0,${r() * 0.05})` : `rgba(255,255,255,${r() * 0.05})`; x.fillRect(i * sl, j * sl, sl, sl); }
      x.fillStyle = 'rgba(30,33,36,0.55)'; const jw = Math.max(0.04, hw / 700); for (let a = -Math.floor(hw / sl) * sl; a < hw; a += sl) x.fillRect(a - jw / 2, -hl, jw, 2 * hl); for (let a = -Math.floor(hl / sl) * sl; a < hl; a += sl) x.fillRect(-hw, a - jw / 2, 2 * hw, jw);
      // walkway: green, edged in yellow, down both sides and across the back
      const wk = 5, lw = 0.16; x.fillStyle = '#4c6a59'; x.fillRect(-hw, -hl, wk, 2 * hl); x.fillRect(hw - wk, -hl, wk, 2 * hl); x.fillRect(-hw, hl - wk, 2 * hw, wk);
      x.strokeStyle = '#e8b51e'; x.lineWidth = lw; x.beginPath(); x.moveTo(-hw + wk, -hl); x.lineTo(-hw + wk, hl - wk); x.lineTo(hw - wk, hl - wk); x.lineTo(hw - wk, -hl); x.stroke();
      // hatched keep-clear strip behind the doors
      x.save(); x.beginPath(); x.rect(-D.dw / 2, -hl, D.dw, 1.6); x.clip(); x.fillStyle = '#e8b51e'; x.fillRect(-hw, -hl, 2 * hw, 2); x.fillStyle = '#26282a'; for (let a = -hw; a < hw + 3; a += 1.8) { x.beginPath(); x.moveTo(a, -hl); x.lineTo(a + 0.9, -hl); x.lineTo(a - 0.7, -hl + 1.6); x.lineTo(a - 1.6, -hl + 1.6); x.fill(); } x.restore();
      if (D.tall) { x.strokeStyle = '#e8b51e'; x.lineWidth = 0.5; [14, 24].forEach((q) => { x.beginPath(); x.arc(0, 0, q, 0, 7); x.stroke(); }); } else {
        const bw = hw * 0.74, bl = hl * 0.74; x.strokeStyle = '#eceeef'; x.lineWidth = 0.18; x.setLineDash([2.4, 1.2]); x.strokeRect(-bw, -bl, 2 * bw, 2 * bl); x.setLineDash([]);
        x.fillStyle = '#1c1e20'; x.fillRect(-0.26, -hl, 0.52, hl * 1.55); x.fillStyle = '#f2bd1d'; x.fillRect(-0.13, -hl, 0.26, hl * 1.55); x.fillRect(-2.2, hl * 0.55 - 0.15, 4.4, 0.3);
        // tyre marks along the lead-in line
        for (let i = 0; i < 22; i++) { const px = (r() < 0.5 ? -1 : 1) * D.tr + (r() - 0.5) * 1.6; x.strokeStyle = `rgba(20,20,22,${0.03 + r() * 0.06})`; x.lineWidth = 0.22 + r() * 0.15; x.beginPath(); x.moveTo(px, -hl); x.quadraticCurveTo(px + (r() - 0.5) * 2, -hl * 0.4, px + (r() - 0.5), hl * (0.1 + r() * 0.3)); x.stroke(); }
      }
      x.fillStyle = 'rgba(236,238,239,0.85)'; x.textAlign = 'center'; x.textBaseline = 'middle'; const fs = D.hw * 0.2; x.font = `700 ${fs}px "Segoe UI", sans-serif`; x.save(); x.translate(-hw * 0.52, -hl * 0.86); x.rotate(Math.PI); x.fillText(D.no, 0, 0); x.restore();
      // oil stains, then corners that the light does not reach
      for (let i = 0; i < 26; i++) { const px = (r() - 0.5) * hw * 1.4, py = (r() - 0.5) * hl * 1.4, rr = 0.2 + r() * r() * 1.6, q = x.createRadialGradient(px, py, 0, px, py, rr); q.addColorStop(0, `rgba(25,22,18,${0.08 + r() * 0.14})`); q.addColorStop(1, 'rgba(25,22,18,0)'); x.fillStyle = q; x.fillRect(px - rr, py - rr, 2 * rr, 2 * rr); }
      const e = 6, dark = (x0, y0, x1, y1, a, b, w, h) => { const q = x.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, 'rgba(10,12,16,0.5)'); q.addColorStop(1, 'rgba(10,12,16,0)'); x.fillStyle = q; x.fillRect(a, b, w, h); };
      dark(-hw, 0, -hw + e, 0, -hw, -hl, e, 2 * hl); dark(hw, 0, hw - e, 0, hw - e, -hl, e, 2 * hl); dark(0, hl, 0, hl - e, -hw, hl - e, 2 * hw, e);
      const q = x.createLinearGradient(0, -hl, 0, -hl * 0.35); q.addColorStop(0, 'rgba(255,240,214,0.42)'); q.addColorStop(1, 'rgba(255,240,214,0)'); x.fillStyle = q; x.beginPath(); x.moveTo(-D.dw / 2, -hl); x.lineTo(D.dw / 2, -hl); x.lineTo(D.dw * 0.42, -hl * 0.35); x.lineTo(-D.dw * 0.42, -hl * 0.35); x.fill(); // daylight from the doors
    });
  }

  // ---------- the hall. x: across, z: -hl at the doors (the nose points there) to +hl at the back wall
  const SIZES = {
    s: { hw: 30, hl: 36, h: 13, bay: 9, slab: 6, tr: 1.6, no: '01' }, m: { hw: 48, hl: 56, h: 20, bay: 14, slab: 8, tr: 3, no: '02' },
    l: { hw: 78, hl: 88, h: 36, bay: 22, slab: 11, tr: 4.4, no: '03' }, r: { hw: 86, hl: 86, h: 86, bay: 24.5, slab: 12, tr: 5, no: '04', tall: true }
  };
  const sizeOf = (s) => (s.rocket ? 'r' : Math.max(s.span, s.length) < 26 ? 's' : Math.max(s.span, s.length) < 48 ? 'm' : 'l');
  const st = (color, rough, metal, o) => new T.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: metal || 0 }, o));
  const mats = once(() => ({
    steel: st(0x59636d, 0.55, 0.5), steelD: st(0x2b3036, 0.6, 0.4), wall: st(0xc3cacf, 0.62, 0.25, { map: sheetTex() }), dado: st(0x31475c, 0.6, 0.1), roof: st(0x7f8890, 0.75, 0.25, { side: T.DoubleSide }),
    yellow: st(0xe0a81a, 0.45, 0.1), red: st(0xa8261f, 0.38, 0.2), blue: st(0x27517f, 0.45, 0.2), white: st(0xdfe3e5, 0.5, 0.05), rubber: st(0x17181a, 0.9), wood: st(0x9a7549, 0.85), orange: st(0xe2571a, 0.55), chrome: st(0xb9bec3, 0.28, 0.9), olive: st(0x515a3d, 0.7),
    lamp: new T.MeshBasicMaterial({ color: new T.Color(3.4, 3.25, 2.95) }), day: new T.MeshBasicMaterial({ color: new T.Color(1.25, 1.42, 1.6) }), office: new T.MeshBasicMaterial({ color: new T.Color(1.3, 1.02, 0.66) })
  }));
  function buildHall(key) {
    const D = Object.assign({}, SIZES[key]), { hw, hl, h, bay } = D, M = mats(), g = new T.Group(), fix = new T.Group(), roof = new T.Group(); D.dw = hw * 1.62; D.dh = h * 0.84; D.g = g; D.roof = roof;
    const add = (o, x, y, z, to) => { o.position.set(x, y, z); (to || fix).add(o); return o; };
    const box = (w, hh, d, m, x, y, z, to) => add(new T.Mesh(new T.BoxGeometry(w, hh, d), m), x, y, z, to);
    const cyl = (r, len, m, x, y, z, ax, to, r2) => { const c = new T.CylinderGeometry(r2 === undefined ? r : r2, r, len, 16); if (ax === 'x') c.rotateZ(Math.PI / 2); if (ax === 'z') c.rotateX(Math.PI / 2); return add(new T.Mesh(c, m), x, y, z, to); };
    const bar = (a, b, w, m, to) => { const d = new V3().subVectors(b, a), L = d.length(), o = new T.Mesh(new T.BoxGeometry(w, L, w), m); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(YA, d.normalize()); (to || fix).add(o); };
    const k = Math.sqrt(h / 13), rise = hw * 0.16, ry = (x) => h + rise * (1 - Math.abs(x) / hw); // structure thickness, roof line
    // sheet walls with metre-scaled ribs; the front one is the frame round the doors. Walls, roof and floor are cut into smaller panels:
    // triangles as big as the hall that reach behind the camera lose precision and leave broken pixels, which then spoil the reflection map
    const sheet = (w, hh, x, y, z, ang, m) => { const p = new T.PlaneGeometry(w, hh, Math.ceil(w / 9), 3), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / (0.6 * k), uv.getY(i)); const o = new T.Mesh(p, m || M.wall); o.rotation.y = ang; add(o, x, y, z); };
    sheet(2 * hl, h, -hw, h / 2, 0, Math.PI / 2); sheet(2 * hl, h, hw, h / 2, 0, -Math.PI / 2); sheet(2 * hw, h, 0, h / 2, hl, Math.PI);
    const jamb = hw - D.dw / 2; [-1, 1].forEach((s) => sheet(jamb, h, s * (hw - jamb / 2), h / 2, -hl, 0)); sheet(D.dw, h - D.dh, 0, (h + D.dh) / 2, -hl, 0);
    [-hl, hl].forEach((z) => { const s = new T.Shape(); s.moveTo(-hw, h); s.lineTo(hw, h); s.lineTo(0, h + rise); s.closePath(); add(new T.Mesh(new T.ShapeGeometry(s), M.roof), 0, 0, z, roof); });
    const dd = 2.4 * k; box(0.1, dd, 2 * hl, M.dado, -hw + 0.06, dd / 2, 0); box(0.1, dd, 2 * hl, M.dado, hw - 0.06, dd / 2, 0); box(2 * hw, dd, 0.1, M.dado, 0, dd / 2, hl - 0.06);
    [-1, 1].forEach((s) => box(0.12, 0.14 * k, 2 * hl, M.yellow, s * (hw - 0.07), dd, 0)); box(2 * hw, 0.14 * k, 0.12, M.yellow, 0, dd, hl - 0.07);
    // doors, rolled back to the sides on their rails
    [-1, 1].forEach((s) => { for (let i = 0; i < 3; i++) { const lw = jamb * 0.9, x = s * (D.dw / 2 + lw / 2 - 0.5 - i * 0.35), z = -hl + 0.7 + i * 0.55; box(lw, D.dh, 0.22, i % 2 ? M.white : M.wall, x, D.dh / 2, z); for (let y = 1; y < 5; y++) box(lw, 0.14 * k, 0.3, M.steel, x, D.dh * y / 5, z); box(0.3, D.dh, 0.34, M.yellow, x - s * lw / 2, D.dh / 2, z); } });
    box(2 * hw, 0.5 * k, 2.1, M.steelD, 0, D.dh + 0.25 * k, -hl + 1.2);
    // portal frames: columns, then a truss under the roof; purlins run the length of the hall
    const nb = Math.round(2 * hl / bay), bz = 2 * hl / nb; D.lampAt = [];
    for (let i = 0; i <= nb; i++) {
      const z = clamp(-hl + i * bz, -hl + 0.5 * k, hl - 0.5 * k), c = 0.42 * k, seg = Math.max(8, Math.round(2 * hw / (6 * k)) * 2);
      [-1, 1].forEach((s) => { box(c * 0.22, h, c * 1.5, M.steel, s * (hw - c * 1.9), h / 2, z); box(c * 0.22, h, c * 1.5, M.steel, s * (hw - 0.15), h / 2, z); box(c * 1.8, h, c * 0.2, M.steel, s * (hw - c), h / 2, z); box(c * 2.5, 0.5, c * 2.1, M.steelD, s * (hw - c), 0.25, z); });
      const lo = h - 0.7 * k; bar(new V3(-hw, h, z), new V3(0, h + rise, z), 0.34 * k, M.steel, roof); bar(new V3(hw, h, z), new V3(0, h + rise, z), 0.34 * k, M.steel, roof); bar(new V3(-hw, lo, z), new V3(hw, lo, z), 0.28 * k, M.steel, roof);
      for (let j = 0; j < seg; j++) { const x0 = -hw + 2 * hw * j / seg, x1 = -hw + 2 * hw * (j + 1) / seg; bar(j % 2 ? new V3(x0, ry(x0), z) : new V3(x0, lo, z), j % 2 ? new V3(x1, lo, z) : new V3(x1, ry(x1), z), 0.14 * k, M.steel, roof); }
    }
    const pl = Math.hypot(hw, rise), pa = Math.atan2(rise, hw);
    [-1, 1].forEach((s) => { const p = new T.PlaneGeometry(2 * hl, pl, 24, 8), uv = p.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * hl / (0.6 * k), uv.getY(i)); p.rotateX(Math.PI / 2); p.rotateY(Math.PI / 2); const o = new T.Mesh(p, M.roof); o.rotation.z = -s * pa; add(o, s * hw / 2, h + rise / 2 + 0.2, 0, roof);
      for (let j = 1; j < 6; j++) { const x = s * hw * j / 6; box(0.12 * k, 0.24 * k, 2 * hl, M.steelD, x, ry(x) - 0.05, 0, roof); }
      for (let i = 0; i < nb; i++) { const x = s * hw * 0.42, o = box(hw * 0.2, 0.06, bz * 0.62, M.day, x, ry(x) + 0.02, -hl + (i + 0.5) * bz, roof); o.rotation.z = -s * pa; } }); // roof lights
    // lamps hung in rows between the frames
    const nx = D.tall ? 5 : 4; for (let i = 0; i < nb; i++) for (let j = 0; j < nx; j++) { const x = hw * (-0.78 + 1.56 * j / (nx - 1)), z = -hl + (i + 0.5) * bz, y = h - 0.9 * k; box(0.75 * k, 0.16 * k, bz * 0.44, M.steelD, x, y, z, roof); box(0.55 * k, 0.05, bz * 0.42, M.lamp, x, y - 0.1 * k, z, roof); [-1, 1].forEach((s) => box(0.05 * k, ry(x) - y, 0.05 * k, M.steelD, x, (ry(x) + y) / 2, z + s * bz * 0.18, roof)); }
    // high windows down both sides
    for (let i = 0; i < nb; i++) [-1, 1].forEach((s) => { const z = -hl + (i + 0.5) * bz, w = bz * 0.72, wh = h * 0.13, y = h * 0.78; box(0.06, wh, w, M.day, s * (hw - 0.05), y, z); for (let j = 0; j <= 4; j++) box(0.16, wh + 0.2, 0.1 * k, M.steelD, s * (hw - 0.1), y, z - w / 2 + w * j / 4); [-1, 0, 1].forEach((q) => box(0.18, 0.12 * k, w + 0.2, M.steelD, s * (hw - 0.1), y + q * wh / 2, z)); });
    // back wall: name, banners, offices behind glass, doors
    const decal = (tex, w, hh, x, y, z, ang, clear) => { const o = new T.Mesh(new T.PlaneGeometry(w, hh), st(0xffffff, 0.6, 0, { map: tex, transparent: !!clear })); o.rotation.y = ang; add(o, x, y, z, g); return o; };
    box(hw * 0.86, hw * 0.24, 0.12, M.dado, 0, h * 0.74, hl - 0.2); decal(signTex(), hw * 0.8, hw * 0.2, 0, h * 0.74, hl - 0.28, Math.PI, true);
    if (!D.bt) D.bt = [0, 1, 2].map(bannerTex); [-0.72, -0.56, 0.56, 0.72].forEach((q, i) => decal(D.bt[i % 3], h * 0.13, h * 0.39, hw * q, h * 0.68, hl - 0.15, Math.PI));
    const ow = hw * 0.62; box(ow, 0.3, 3.6, M.steelD, -hw * 0.28, 3.3, hl - 1.9); box(ow, 2.9, 0.12, M.white, -hw * 0.28, 4.9, hl - 3.4); box(ow, 0.16, 3.6, M.steelD, -hw * 0.28, 6.4, hl - 1.9); const nw = Math.floor(ow / 2.6);
    for (let i = 0; i < nw; i++) { const x = -hw * 0.28 - ow / 2 + ow * (i + 0.5) / nw; box(ow / nw - 0.35, 1.5, 0.08, i % 4 === 2 ? M.dado : M.office, x, 5.15, hl - 3.48); box(0.08, 3.2, 0.08, M.steel, x, 1.6, hl - 3.3); } for (let i = 0; i < 2; i++) box(ow, 0.05, 0.05, M.yellow, -hw * 0.28, 3.95 - i * 0.35, hl - 3.62);
    // equipment along the walls. Each piece is built at the origin facing +z, then set against a wall
    const put = (fn, x, z, ang) => { const p = new T.Group(); fn((w, hh, d, m, px, py, pz) => box(w, hh, d, m, px, py, pz, p), (r, len, m, px, py, pz, ax, r2) => cyl(r, len, m, px, py, pz, ax, p, r2)); p.position.set(x, 0, z); p.rotation.y = ang; fix.add(p); };
    const chest = (m) => (b, c) => { b(1.5, 1.15, 0.7, m, 0, 0.75, 0); for (let i = 0; i < 5; i++) { b(1.38, 0.19, 0.03, m, 0, 0.32 + i * 0.215, 0.36); b(1.1, 0.03, 0.05, M.chrome, 0, 0.37 + i * 0.215, 0.38); } b(1.54, 0.05, 0.74, M.steelD, 0, 1.35, 0); [-1, 1].forEach((s) => [-1, 1].forEach((q) => c(0.09, 0.07, M.rubber, s * 0.62, 0.09, q * 0.26, 'x'))); };
    const bench = (b) => { b(3, 0.08, 0.9, M.wood, 0, 0.95, 0); [-1.4, 1.4].forEach((x) => b(0.08, 0.92, 0.8, M.steel, x, 0.46, 0)); b(3, 0.05, 0.8, M.steel, 0, 0.25, 0); b(3, 1.1, 0.05, M.blue, 0, 1.75, -0.42); for (let i = 0; i < 9; i++) b(0.06, 0.3 + (i % 3) * 0.14, 0.04, i % 2 ? M.chrome : M.red, -1.2 + i * 0.3, 1.8, -0.37); b(0.35, 0.28, 0.3, M.blue, 0.9, 1.13, 0.1); b(0.5, 0.22, 0.4, M.red, -0.7, 1.1, 0); };
    const shelf = (b, c) => { [-1.5, 0, 1.5].forEach((x) => [-0.4, 0.4].forEach((z) => b(0.07, 3, 0.07, M.blue, x, 1.5, z))); for (let i = 0; i < 4; i++) { const y = 0.2 + i * 0.85; b(3.1, 0.06, 0.9, M.orange, 0, y, 0); for (let j = 0; j < 4; j++) if ((i * 3 + j) % 5) b(0.55, 0.35 + ((i + j) % 3) * 0.12, 0.6, [M.wood, M.olive, M.white, M.wood][(i + j) % 4], -1.12 + j * 0.75, y + 0.22 + ((i + j) % 3) * 0.06, 0); } c(0.01, 0.01, M.blue, 0, 0.1, 0); };
    const tyres = (b, c) => { for (let i = 0; i < 6; i++) { c(0.42, 0.28, M.rubber, -1 + i * 0.4, 0.48, 0, 'x'); c(0.2, 0.3, M.chrome, -1 + i * 0.4, 0.48, 0, 'x'); } b(2.6, 0.08, 0.1, M.yellow, 0, 0.1, 0.36); b(2.6, 0.08, 0.1, M.yellow, 0, 0.1, -0.36); };
    const power = (b, c) => { b(2.4, 1.15, 1.3, M.yellow, 0, 0.95, 0); b(0.9, 0.5, 0.04, M.steelD, 0.55, 1.1, 0.66); b(0.6, 0.35, 0.04, M.white, -0.6, 1.2, 0.66); b(2.42, 0.12, 1.32, M.steelD, 0, 0.45, 0); [-0.8, 0.8].forEach((x) => [-0.6, 0.6].forEach((z) => c(0.27, 0.18, M.rubber, x, 0.27, z, 'z'))); c(0.05, 1.1, M.steel, -1.7, 0.4, 0, 'x'); c(0.06, 0.5, M.steelD, 0.9, 1.75, -0.4); };
    const tug = (b, c) => { b(3.2, 0.7, 1.7, M.yellow, 0, 0.72, 0); b(1.1, 0.45, 1.6, M.yellow, 1.0, 1.25, 0); b(0.6, 0.16, 1.2, M.rubber, -0.5, 1.15, 0); b(0.16, 0.6, 1.2, M.rubber, -0.85, 1.4, 0); b(0.3, 0.35, 1.72, M.steelD, 1.62, 0.6, 0); c(0.2, 0.04, M.steelD, 0.25, 1.5, 0.35, 'x'); [-1, 1].forEach((x) => [-0.8, 0.8].forEach((z) => { c(0.42, 0.32, M.rubber, x, 0.42, z, 'z'); c(0.2, 0.34, M.white, x, 0.42, z, 'z'); })); c(0.08, 0.14, M.orange, -0.1, 1.55, -0.6); };
    const stairs = (b) => { const n = 9; for (let i = 0; i < n; i++) b(0.3, 0.05, 1.1, M.steel, -1.3 + i * 0.28, 0.3 + i * 0.28, 0); b(1.1, 0.07, 1.1, M.steel, 1.75, 2.65, 0); [-0.55, 0.55].forEach((z) => { b(0.07, 2.65, 0.07, M.yellow, 2.2, 1.32, z); b(0.07, 2.65, 0.07, M.yellow, 1.25, 1.32, z); b(0.05, 1, 0.05, M.yellow, 2.2, 3.1, z); b(0.05, 1, 0.05, M.yellow, 1.25, 3.1, z); b(1.0, 0.05, 0.05, M.yellow, 1.72, 3.6, z); b(2.4, 0.07, 0.07, M.yellow, 0.1, 0.12, z); }); };
    const engine = (b, c) => { c(0.62, 2.2, M.chrome, 0, 1.25, 0, 'x'); c(0.68, 0.35, M.steel, 1.15, 1.25, 0, 'x'); c(0.55, 1.0, M.steelD, -1.5, 1.25, 0, 'x', 0.44); c(0.5, 0.04, M.rubber, 1.34, 1.25, 0, 'x'); [-0.7, 0, 0.6].forEach((x) => c(0.65, 0.06, M.steelD, x, 1.25, 0, 'x')); [-0.9, 0.9].forEach((x) => { b(0.1, 1.0, 1.3, M.yellow, x, 0.5, 0); }); b(2.4, 0.1, 0.1, M.yellow, 0, 0.2, 0.6); b(2.4, 0.1, 0.1, M.yellow, 0, 0.2, -0.6); };
    const crates = (b) => { b(1.4, 1.1, 1.2, M.wood, -0.8, 0.6, 0); b(1.2, 0.9, 1.1, M.olive, 0.7, 0.5, 0); b(1.0, 0.8, 0.9, M.wood, -0.7, 1.56, 0.05); };
    const drums = (b, c) => { [[-0.7, 0], [0, 0.1], [0.7, -0.05], [-0.35, -0.6], [0.35, -0.6]].forEach((p, i) => { const m = [M.blue, M.blue, M.red, M.olive, M.blue][i]; c(0.3, 0.88, m, p[0], 0.46, p[1]); c(0.31, 0.04, m, p[0], 0.6, p[1]); c(0.31, 0.04, m, p[0], 0.32, p[1]); }); };
    const fire = (b, c) => { c(0.11, 0.6, M.red, 0, 1.0, 0); c(0.05, 0.14, M.steelD, 0, 1.36, 0); b(0.55, 0.55, 0.03, M.red, 0, 2.1, -0.15); };
    const kit = [chest(M.red), power, shelf, tyres, bench, tug, crates, engine, drums, chest(M.blue), stairs, shelf], off = hw - (key === 's' ? 2.1 : 2.8); let ki = 0;
    for (let i = 0; i < nb; i++) [-1, 1].forEach((s) => { const z = -hl + (i + 0.5) * bz, n = Math.max(1, Math.floor(bz / 7)); if (i === 0) { put(fire, s * (hw - 1.1), z, -s * Math.PI / 2); return; } for (let j = 0; j < n; j++) put(kit[ki++ % kit.length], s * off, z + (j - (n - 1) / 2) * 6.2, -s * Math.PI / 2); });
    [[0.3, chest(M.red)], [0.42, bench], [0.86, crates]].forEach((q) => put(q[1], hw * q[0], hl - 1.6, Math.PI));
    G.flattenModel(fix, []); G.flattenModel(roof, []); g.add(fix, roof);
    // outside: apron and the view
    const ap = new T.Mesh(new T.PlaneGeometry(900, 300), new T.MeshBasicMaterial({ color: new T.Color(0.5, 0.5, 0.49) })); ap.rotation.x = -Math.PI / 2; ap.position.set(0, -0.03, -hl - 150); g.add(ap);
    const ln = new T.Mesh(new T.PlaneGeometry(0.5, 300), new T.MeshBasicMaterial({ color: new T.Color(1.25, 0.85, 0.12) })); ln.rotation.x = -Math.PI / 2; ln.position.set(0, 0.02, -hl - 150); g.add(ln);
    const sky = new T.Mesh(new T.PlaneGeometry(900, 225), new T.MeshBasicMaterial({ map: outside(), color: new T.Color(1.45, 1.45, 1.45) })); sky.position.set(0, 225 / 2 - 225 * (512 - 408) / 512, -hl - 300); g.add(sky);
    // floor
    const fm = st(0xffffff, 0.6, 0, { map: floorTex(D) }); D.u = { tRef: { value: null }, mRef: { value: new T.Matrix4() }, uRef: { value: 0 }, tDet: { value: concrete() }, uSc: { value: new T.Vector2(2 * hw / 9, 2 * hl / 9) } };
    fm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, D.u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 mRef; varying vec4 vRef; varying vec2 vPl;').replace('#include <project_vertex>', '#include <project_vertex>\nvRef = mRef * modelMatrix * vec4(transformed, 1.0); vPl = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tRef; uniform sampler2D tDet; uniform float uRef; uniform vec2 uSc; varying vec4 vRef; varying vec2 vPl;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nvec2 fd = texture2D(tDet, vPl * uSc).rg; fd = mix(fd, texture2D(tDet, vPl.yx * uSc * 0.23).rg, 0.45); diffuseColor.rgb *= 0.62 + fd.r * 0.76;')
        .replace('#include <opaque_fragment>', `if (uRef > 0.5) { vec2 q = vRef.xy / vRef.w; vec3 rf = vec3(0.0);
          for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0) * 0.0022; rf += min(textureLod(tRef, q + o, 1.2).rgb, vec3(3.0)); }
          float nv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0); outgoingLight = mix(outgoingLight, rf * 0.25, (0.08 + 0.56 * pow(1.0 - nv, 3.0)) * (0.35 + 0.65 * smoothstep(0.25, 0.85, fd.g))); }
          #include <opaque_fragment>`);
    };
    fm.customProgramCacheKey = () => 'hangarFloor'; fm.envMapIntensity = 0.5;
    const fl = D.floor = new T.Mesh(new T.PlaneGeometry(2 * hw, 2 * hl, 16, 16), fm); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; g.add(fl);
    g.traverse((o) => { o.matrixAutoUpdate = false; o.updateMatrix(); }); g.matrixAutoUpdate = true;
    return D;
  }

  class Hangar {
    constructor(renderer, pm) {
      this.r = renderer; this.pm = pm; this.halls = {}; this.hall = null; this.reflect = true; this.slow = 0; this.avg = 0;
      const s = this.scene = new T.Scene(); s.background = new T.Color(0x0d1014); this.cam = new T.PerspectiveCamera(42, 1, 0.3, 1300); this.vcam = new T.PerspectiveCamera();
      s.add(this.hemi = new T.HemisphereLight(0xe8efff, 0x8b8a86, 0.55));
      const k = this.key = new T.DirectionalLight(0xfff3e0, 1.9); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -0.0005; k.shadow.radius = 5; s.add(k, k.target);
      const d = this.door = new T.DirectionalLight(0xdcebff, 1.15); d.position.set(-0.25, 0.4, -1); s.add(d);
      const f = this.fill = new T.DirectionalLight(0xffe6c4, 0.45); f.position.set(0.6, 0.5, 1); s.add(f);
      // soft contact shadow, and cones that mark the wingtips
      const bt = canvasTex(256, 256, (x) => { x.translate(128, 128); const blob = (sx, sy, a) => { x.save(); x.scale(sx, sy); const q = x.createRadialGradient(0, 0, 0, 0, 0, 128); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(0.45, `rgba(0,0,0,${a * 0.6})`); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(-128, -128, 256, 256); x.restore(); }; blob(0.32, 1, 0.75); blob(1, 0.42, 0.5); });
      this.blob = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, toneMapped: false })); this.blob.rotation.x = -Math.PI / 2; this.blob.position.y = 0.012; s.add(this.blob);
      const M = mats(), c = new T.Group(), cone = (y, h, r0, r1, m) => { const o = new T.Mesh(new T.CylinderGeometry(r1, r0, h, 16), m); o.position.y = y; c.add(o); }; c.add(new T.Mesh(new T.BoxGeometry(0.44, 0.05, 0.44), M.rubber)); cone(0.2, 0.32, 0.17, 0.115, M.orange); cone(0.43, 0.14, 0.115, 0.083, M.white); cone(0.6, 0.2, 0.083, 0.035, M.orange);
      G.flattenModel(c, []); c.traverse((o) => { if (o.isMesh) o.castShadow = true; }); this.cones = [0, 1, 2, 3].map(() => { const o = c.clone(); s.add(o); return o; });
    }
    // bring in the hall that fits this aircraft
    fit(spec) {
      const key = sizeOf(spec), s = this.scene; let H = this.halls[key];
      const size = Math.max(spec.span, spec.length), k = this.key;
      if (H !== this.hall || !H) {
        if (this.hall) s.remove(this.hall.g); if (!H) H = this.halls[key] = buildHall(key); s.add(H.g); this.hall = H;
        if (!H.env) { // what the metal and glass mirror: this hall, seen from a little above the floor
          const hid = this.cones.concat([this.blob, this.model].filter(Boolean)); hid.forEach((o) => { o.visible = false; }); H.roof.visible = true; s.environment = null; H.g.position.y = -H.h * 0.22; H.g.updateMatrixWorld(true);
          const it = this.hemi.intensity; this.hemi.intensity = 1.6; H.env = this.pm.fromScene(s, 0.02, 0.5, 1300).texture; this.hemi.intensity = it; H.g.position.y = 0; H.g.updateMatrixWorld(true); hid.forEach((o) => { o.visible = true; });
        }
        s.environment = H.env;
      }
      const e = size * (spec.rocket ? 0.95 : 0.72), kc = k.shadow.camera, y0 = spec.rocket ? 30 : 0; k.position.set(e * 0.45, y0 + e * 1.7, -e * 0.6); k.target.position.set(0, y0, 0); kc.left = kc.bottom = -e; kc.right = kc.top = e; kc.near = 1; kc.far = e * 4; kc.updateProjectionMatrix();
      this.blob.scale.set(spec.rocket ? 20 : spec.span * 1.05, spec.rocket ? 20 : spec.length * 1.08, 1); const cs = clamp(size / 22, 1, 2);
      this.cones.forEach((c, i) => { c.scale.setScalar(cs); if (spec.rocket) c.position.set(Math.cos(i * 1.571 + 0.78) * 12, 0, Math.sin(i * 1.571 + 0.78) * 12); else if (i < 2) c.position.set((i ? 1 : -1) * (spec.span / 2 + 0.8 * cs), 0, spec.length * 0.12); else c.position.set(i === 2 ? 0 : 0, 0, i === 2 ? -spec.length / 2 - 1.6 * cs : spec.length / 2 + 1.6 * cs); });
    }
    setModel(m) { if (this.model) this.scene.remove(this.model); this.model = m; this.scene.add(m); }
    // aim: target point, yaw, pitch and distance; the camera stays inside the walls. Above the trusses the roof is lifted off
    look(t, ang, pitch, d) {
      const H = this.hall, c = this.cam, ux = Math.sin(ang) * Math.cos(pitch), uy = Math.sin(pitch), uz = Math.cos(ang) * Math.cos(pitch), mg = H.hw > 40 ? 6 : 4.6;
      const lim = (p, u, w) => (Math.abs(u) < 1e-4 ? 1e9 : ((u > 0 ? w : -w) - p) / u); d = Math.max(2, Math.min(d, lim(t.x, ux, H.hw - mg), lim(t.z, uz, H.hl - mg)));
      c.position.set(t.x + ux * d, Math.max(0.35, t.y + uy * d), t.z + uz * d); c.lookAt(t); c.updateMatrixWorld(); H.roof.visible = c.position.y < H.h - 1.1 * Math.sqrt(H.h / 13);
    }
    render(post, dt) {
      const R = this.r, H = this.hall, s = this.scene, c = this.cam, u = H.u, au = R.shadowMap.autoUpdate;
      if (dt < 0.4) this.avg += (dt - this.avg) * 0.04; if (this.avg > 1 / 26 && dt < 0.4) { this.slow += dt; if (this.slow > 2.5) this.reflect = false; } else this.slow = 0; // a slow machine gives up the mirror floor
      const on = !!post && this.reflect; u.uRef.value = on ? 1 : 0;
      if (on) {
        const sz = R.getDrawingBufferSize(new T.Vector2()), w = Math.max(2, sz.x >> 1), h = Math.max(2, sz.y >> 1);
        if (!this.rt) this.rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); else if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
        const v = this.vcam, d = c.getWorldDirection(new V3()); v.position.set(c.position.x, -c.position.y, c.position.z); v.up.set(0, Math.abs(d.y) > 0.99 ? 0 : 1, Math.abs(d.y) > 0.99 ? 1 : 0); v.lookAt(c.position.x + d.x, -c.position.y - d.y, c.position.z + d.z); v.projectionMatrix.copy(c.projectionMatrix); v.projectionMatrixInverse.copy(c.projectionMatrixInverse); v.near = c.near; v.far = c.far; v.updateMatrixWorld();
        u.mRef.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
        const rf = H.roof.visible; H.roof.visible = true; H.floor.visible = this.blob.visible = false; u.tRef.value = null; R.setRenderTarget(this.rt); R.render(s, v); R.setRenderTarget(null); H.floor.visible = this.blob.visible = true; H.roof.visible = rf; u.tRef.value = this.rt.texture; R.shadowMap.autoUpdate = false;
      }
      if (post) { const ps = post.scene; post.scene = s; post.render(c, false, null); post.scene = ps; } else { R.setRenderTarget(null); R.render(s, c); }
      R.shadowMap.autoUpdate = au;
    }
  }
  G.Hangar = Hangar;

  // ---------- wing test
  const NAMES = { flap: 'Flap', flaperon: 'Flaperon', ail: 'Aileron', ailbU: 'Aileron and air brake', ailbL: 'Aileron and air brake', splitU: 'Split rudder', splitL: 'Split rudder', elevon: 'Elevon', elev: 'Tailplane', elevTE: 'Elevator', canard: 'Canard', rud: 'Rudder', rudb: 'Rudder', lef: 'Leading-edge flap', slat: 'Slat', spoiler: 'Spoiler', spoilr: 'Spoiler', brake: 'Air brake', sweep: 'Swing wing' };
  const CTRL = { flap: 'flaps', flaperon: 'flaps', lef: 'flaps', slat: 'flaps', ail: 'roll', ailbU: 'roll', ailbL: 'roll', elev: 'pitch', elevTE: 'pitch', canard: 'pitch', elevon: 'pitch', rud: 'yaw', rudb: 'yaw', splitU: 'brake', splitL: 'brake', spoiler: 'brake', spoilr: 'brake', brake: 'brake', sweep: 'sweep' };
  // name, lowest value, speed in full travels a second, the two ends of the slider
  const DEF = { sweep: ['Wing sweep', 0, 0.16, 'Spread', 'Swept'], flaps: ['Flaps', 0, 0.45, 'Up', 'Full'], roll: ['Ailerons (roll)', -1, 1.9, 'Left', 'Right'], pitch: ['Elevators (pitch)', -1, 1.9, 'Nose down', 'Nose up'], yaw: ['Rudder (yaw)', -1, 1.9, 'Left', 'Right'], brake: ['Air brakes', 0, 1.1, 'Closed', 'Open'] };
  const KEYS = ['sweep', 'flaps', 'roll', 'pitch', 'yaw', 'brake'], ray = new T.Raycaster(), p2 = new T.Vector2(), va = new V3(), vb = new V3(), qa = new T.Quaternion();
  const glow = new T.MeshBasicMaterial({ color: 0x3dff86, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false });

  class WingTest {
    constructor(hangar) {
      this.h = hangar; this.open = false; this.v = {}; this.set = {}; this.hot = []; this.hotKey = null; this.auto = -1; this.drag = null; this.sound = false; this.zero(true);
      this.onView = null; const rows = this.rows = {};
      KEYS.forEach((k) => {
        const d = DEF[k], r = document.createElement('div'); r.className = 'wtRow';
        r.innerHTML = `<label for="wt_${k}"><b>${d[0]}</b><em></em></label><input type="range" id="wt_${k}" min="${d[1] * 100}" max="100" step="1" value="0"><div class="ends"><span>${d[3]}</span><span>${d[4]}</span></div>`;
        const o = rows[k] = { el: r, inp: r.querySelector('input'), out: r.querySelector('em') };
        o.inp.oninput = () => { this.auto = -1; this.set[k] = +o.inp.value / 100; this.note(); }; o.inp.onpointerenter = () => this.light(k); o.inp.onpointerleave = () => this.light(null); $('wtRows').append(r);
      });
      $('wtAuto').onclick = () => { this.auto = 0; this.zero(); G.audio.init(); this.view('all'); }; $('wtZero').onclick = () => { this.auto = -1; this.zero(); this.note(); };
      document.querySelectorAll('#wtViews button').forEach((b) => { b.onclick = () => this.view(b.dataset.v); });
    }
    zero(now) { KEYS.forEach((k) => { this.set[k] = k === 'sweep' ? this.sw0 || 0 : 0; if (now) this.v[k] = this.set[k]; }); }
    view(v) { document.querySelectorAll('#wtViews button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); if (this.onView) this.onView(v); }
    // the aircraft was changed or repainted
    model(m, spec, same) {
      this.light(null); this.drag = null; this.m = m; this.surf = m.userData.surf || []; this.swing = m.userData.swing || null; if (!same) this.auto = -1;
      this.sw0 = this.swing ? (this.swing.zero - this.swing.min) / (this.swing.max - this.swing.min) : 0; if (!same) this.zero(true);
      const out = this.surf.filter((s) => s.kind === 'elevon'), by = {}; out.forEach((s) => { (by[s.side] || (by[s.side] = [])).push(s); }); this.outer = new Set(); // on a delta the outer elevons are the ones to grab for roll
      Object.values(by).forEach((l) => { if (l.length > 1) this.outer.add(l.reduce((a, b) => (Math.abs(b.pivot.position.x) > Math.abs(a.pivot.position.x) ? b : a))); });
      this.has = {}; KEYS.forEach((k) => { this.has[k] = this.moved(k); this.rows[k].el.classList.toggle('hidden', !this.has[k].length); });
      this.rows.flaps.el.querySelector('b').textContent = this.surf.some((s) => s.kind === 'slat' || s.kind === 'lef') ? 'Flaps and slats' : 'Flaps';
      this.rows.brake.el.querySelector('b').textContent = this.surf.some((s) => /^spoil/.test(s.kind)) ? 'Spoilers / air brakes' : 'Air brakes';
      this.count = this.surf.length; this.pose(0); this.note();
    }
    state(v) { const w = this.swing; return { flaps: v.flaps, brake: v.brake, pitch: v.pitch, roll: v.roll, yaw: v.yaw, alpha: 0, onGround: true, sweep: w ? (w.min + (w.max - w.min) * v.sweep - w.zero) / DEG : 0 }; }
    moved(k) { const z = {}; KEYS.forEach((q) => { z[q] = 0; }); const a = this.state(z); z[k] = 1; const b = this.state(z); return this.surf.filter((s) => Math.abs(G.surfAngle(s, a) - G.surfAngle(s, b)) > 0.02); }
    ctrlOf(s) { return this.outer.has(s) ? 'roll' : CTRL[s.kind]; }
    locked() { return !!this.swing && this.v.sweep > this.sw0 + 0.12; }
    note(t) { $('wtNote').textContent = t || (this.locked() ? 'Flaps are locked while the wings are swept back.' : 'Drag any part of the wing or tail to move it.'); }
    toggle(on) {
      if (on === this.open) return; this.open = on; $('hangar').classList.toggle('testing', on); $('wingTest').classList.toggle('hidden', !on); $('modePanel').classList.toggle('hidden', on); $('btnTest').textContent = on ? 'Close wing test' : 'Test and move the wings';
      this.light(null); this.drag = null; this.auto = -1; this.tip(null); this.ev = null; document.body.classList.remove('grab'); this.zero(!on); if (on) { G.audio.init(); this.note(); } this.hum(false); this.view('all');
    }
    hum(on) { if (on !== this.sound) { this.sound = on; G.audio.hydraulics(on); } }
    // tint everything a control moves
    light(k, only) {
      const key = only ? only.pivot.uuid : k; if (key === this.hotKey) return; this.hotKey = key; this.hot.forEach((o) => o.parent && o.parent.remove(o)); this.hot = []; if (!k || !this.has) return;
      const own = new Set(this.surf.map((s) => s.pivot)); (only ? [only] : this.has[k]).forEach((s) => { const list = [], walk = (o) => { if (o.isMesh && o.material.visible !== false) list.push(o); o.children.forEach((c) => { if (!own.has(c) || s.kind === 'sweep') walk(c); }); }; walk(s.pivot);
        list.forEach((o) => { const g = new T.Mesh(o.geometry, glow); g.renderOrder = 5; g.raycast = () => {}; o.add(g); if (!o.matrixAutoUpdate) o.updateMatrixWorld(true); this.hot.push(g); }); });
    }
    tip(e, s) { const t = $('wtTip'); if (!e || !s) { t.classList.add('hidden'); return; } const two = this.surf.some((q) => q.kind === s.kind && q.side !== s.side), a = Math.round(Math.abs(this.angle(s)) * DEG); t.textContent = (two ? (s.side > 0 ? 'Right ' : 'Left ') + NAMES[s.kind].toLowerCase() : NAMES[s.kind]) + '  ' + (s.kind === 'sweep' ? this.sweepDeg() : a) + '°'; t.style.left = e.clientX + 18 + 'px'; t.style.top = e.clientY + 14 + 'px'; t.classList.remove('hidden'); }
    angle(s) { return G.surfAngle(s, this.state(this.v)); }
    sweepDeg() { const w = this.swing; return Math.round(w.min + (w.max - w.min) * this.v.sweep); }
    // the surface under the mouse
    pick(e) {
      if (!this.m) return null; p2.set(e.clientX / window.innerWidth * 2 - 1, 1 - e.clientY / window.innerHeight * 2); ray.setFromCamera(p2, this.h.cam);
      const by = new Map(this.surf.map((s) => [s.pivot, s])), hit = ray.intersectObjects(this.surf.filter((s) => !(s.inSwing)).map((s) => s.pivot), true)[0]; if (!hit) return null;
      let o = hit.object; while (o && !by.has(o)) o = o.parent; return o ? { s: by.get(o), p: hit.point } : null;
    }
    down(e) {
      if (!this.open) return false; const h = this.pick(e); if (!h) return false; const k = this.ctrlOf(h.s); this.auto = -1; this.set[k] = this.v[k];
      this.drag = { s: h.s, k, loc: h.s.pivot.worldToLocal(h.p.clone()) }; this.light(k); return true;
    }
    // how the grabbed point moves on the screen when its control moves, so the surface follows the mouse whatever the view
    move(e) {
      if (!this.open) return false; const d = this.drag; this.ev = e;
      if (!d) { this.hover = true; return false; }
      const s = d.s, k = d.k, W = window.innerWidth / 2, H = window.innerHeight / 2, at = (c, out) => { const v = Object.assign({}, this.v); v[k] = c; const q = s.pivot.quaternion.clone(); s.pivot.quaternion.copy(qa.setFromAxisAngle(s.axis, G.surfAngle(s, this.state(v)) * s.sgn)); s.pivot.updateMatrixWorld(true); out.copy(d.loc).applyMatrix4(s.pivot.matrixWorld).project(this.h.cam); out.x *= W; out.y *= -H; s.pivot.quaternion.copy(q); s.pivot.updateMatrixWorld(true); };
      const c = this.set[k], e0 = c > 0.9 ? -0.1 : 0.1; at(c, va); at(c + e0, vb); const dx = (vb.x - va.x) / e0, dy = (vb.y - va.y) / e0, L = Math.max(dx * dx + dy * dy, 900);
      this.set[k] = clamp(c + clamp((e.movementX * dx + e.movementY * dy) / L, -0.25, 0.25), DEF[k][1], 1); this.note(k === 'flaps' && this.locked() ? 'Bring the wings forward to use the flaps.' : ''); return true;
    }
    up() { this.drag = null; }
    key(code) {
      if (code === 'Escape') { this.toggle(false); return true; } if (code === 'KeyF') { this.auto = -1; this.set.flaps = this.set.flaps >= 0.99 ? 0 : this.set.flaps >= 0.49 ? 1 : 0.5; return true; } return code === 'Enter';
    }
    // full test: each control in turn to both ends and back
    sequence(dt) {
      const list = KEYS.filter((k) => this.has[k].length), T1 = 4.6, i = Math.floor(this.auto / T1), t = this.auto - i * T1; this.auto += dt; this.zero();
      if (i >= list.length) { this.auto = -1; this.light(null); this.note('Test finished: everything is back in neutral.'); return; }
      const k = list[i], two = DEF[k][1] < 0; this.set[k] = two ? (t < 1.3 ? 1 : t < 3 ? -1 : 0) : t < 2.7 ? 1 : 0; if (k === 'sweep') { this.set.sweep = t < 1.6 ? 1 : t < 3.6 ? 0 : this.sw0; this.fast = true; }
      this.light(k); this.note('Testing ' + (i + 1) + ' of ' + list.length + ': ' + this.rows[k].el.querySelector('b').textContent.toLowerCase());
    }
    pose(dt) { const s = this.state(this.v); this.st = Object.assign(this.st || { gear: 1, V: 0, rpm: 0, ab: 0, throttle: 0, decel: 0, bump: 0, brakeTemp: 15, gearTarget: 1, flapsTarget: 0, nz: 0.2 }, s, { steer: s.yaw }); G.poseAircraft(this.m, this.st, dt); }
    update(dt, keys, pad) {
      if (!this.m) return; this.fast = false; if (this.auto >= 0) this.sequence(dt);
      const kx = this.open ? { roll: (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + pad.roll, pitch: (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0) + pad.pitch, yaw: (keys.KeyE ? 1 : 0) - (keys.KeyQ ? 1 : 0) + pad.yaw, brake: keys.KeyB ? 1 : 0, sweep: 0, flaps: 0 } : {}; let mv = false;
      KEYS.forEach((k) => {
        let to = clamp(this.set[k] + (kx[k] || 0), DEF[k][1], 1); if (k === 'flaps' && this.swing && (this.locked() || this.set.sweep > this.sw0 + 0.12)) to = 0; if (k === 'sweep' && this.v.flaps > 0.02 && to > this.sw0 + 0.1) to = Math.min(to, Math.max(this.v.sweep, this.sw0 + 0.1)); // flaps first, then sweep
        const r = DEF[k][2] * dt * (this.drag && this.drag.k === k ? 6 : 1) * (this.fast ? 4 : 1), d = clamp(to - this.v[k], -r, r); if (Math.abs(d) > 1e-4) mv = true; this.v[k] += d;
        const o = this.rows[k]; if (!this.open || !this.has[k].length) return; if (document.activeElement !== o.inp || kx[k] || this.auto >= 0 || this.drag) o.inp.value = Math.round((kx[k] ? this.v[k] : this.set[k]) * 100);
        const tx = k === 'sweep' ? this.sweepDeg() + '°' : Math.round(Math.max(...this.has[k].map((s) => Math.abs(this.only(s, k)))) * DEG) + '°'; if (o.txt !== tx) o.out.textContent = o.txt = tx;
      });
      if (!mv && this.wasLocked !== this.locked() && this.auto < 0) this.note(); if (!mv) this.wasLocked = this.locked();
      this.pose(dt); this.hum(this.open && mv);
      if (this.open && this.ev) { if (this.drag) this.tip(this.ev, this.drag.s); else if (this.hover) { this.hover = false; const h = this.ev.target === $('hud') ? this.pick(this.ev) : null; document.body.classList.toggle('grab', !!h); this.tip(h && this.ev, h && h.s); if (this.ev.target === $('hud') && this.auto < 0) this.light(h ? this.ctrlOf(h.s) : null); } }
    }
    only(s, k) { const z = {}; KEYS.forEach((q) => { z[q] = q === 'sweep' ? this.v.sweep : 0; }); z[k] = this.v[k]; return G.surfAngle(s, this.state(z)); } // the part of the deflection that comes from one control
  }
  G.WingTest = WingTest;
})();
