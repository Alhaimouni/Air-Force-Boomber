// Procedural aircraft: paint schemes, fittings, animation. The airframe kit is in airframe.js, the types in fleet.js, the interiors in cockpit.js.
// Nose points to -Z, up +Y, right wing +X. Units: metres.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, V3 = T.Vector3, YA = new V3(0, 1, 0), sstep = G.smoothstep;
  const K = G.AF, M = K.M, { std, box, cyl, blob, fus, at, both, limb } = K, builders = K.builders;

  // ---------- paint: colours, camouflage patterns, finishes and canopy tints
  G.PAINTS = [
    { id: 'factory', name: 'Factory finish' },
    { id: 'ghost', name: 'Air-superiority grey', pat: 'blotch', cols: ['#8c959e', '#6c7680', '#a7b0b8'] },
    { id: 'desert', name: 'Desert camouflage', pat: 'blotch', cols: ['#c4a878', '#8c6842', '#dccca2'] },
    { id: 'woodland', name: 'Woodland camouflage', pat: 'blotch', cols: ['#55633c', '#2c3824', '#7d6c49', '#1c2019'] },
    { id: 'jungle', name: 'Jungle tiger stripes', pat: 'stripes', cols: ['#5a6b3a', '#1d2418', '#7b7a46'] },
    { id: 'arctic', name: 'Arctic splinter', pat: 'splinter', cols: ['#e6ebf0', '#a9b4c0', '#6c7d90'] },
    { id: 'aggressor', name: 'Aggressor blue splinter', pat: 'splinter', cols: ['#5f82ad', '#2b4874', '#abc1d9'] },
    { id: 'digital', name: 'Digital grey', pat: 'digital', cols: ['#7f8c84', '#515d57', '#a6b0a8', '#333b38'] },
    { id: 'digidesert', name: 'Digital desert', pat: 'digital', cols: ['#c9b388', '#9a7a52', '#e0d3b0', '#6d5a40'] },
    { id: 'tiger', name: 'Tiger meet', pat: 'stripes', cols: ['#e09a1c', '#15120e'] },
    { id: 'navy', name: 'Naval grey-blue', pat: 'solid', cols: ['#5f6f7f'] },
    { id: 'night', name: 'Night black', pat: 'solid', cols: ['#1d1f23'] },
    { id: 'white', name: 'Anti-flash white', pat: 'solid', cols: ['#e8ebee'] },
    { id: 'custom', name: 'Custom colours…' }
  ];
  G.PATTERNS = [['solid', 'Solid colour'], ['blotch', 'Blotches'], ['splinter', 'Splinter'], ['digital', 'Digital'], ['stripes', 'Tiger stripes']];
  G.FINISHES = [['std', 'Standard', null], ['matte', 'Matte', [0.1, 0.9]], ['satin', 'Satin', [0.45, 0.45]], ['gloss', 'Gloss', [0.6, 0.18]], ['metal', 'Polished metal', [1.0, 0.22]]];
  G.GLASSES = [['def', 'Standard for this aircraft'], ['smoke', 'Smoke', 0x1a2a33, 0.5, 0.9], ['gold', 'Gold', 0x7a5c1e, 0.55, 1.0], ['clear', 'Clear', 0xcfe4f0, 0.14, 0.2], ['blue', 'Blue', 0x1c3d6b, 0.5, 0.9], ['amber', 'Amber', 0x8a4a18, 0.5, 0.9], ['mirror', 'Mirror', 0xd5dde4, 0.9, 1.0]];
  G.LIVERIES = ['Blue', 'Red', 'Orange', 'Green', 'Purple'];
  const glassCache = {};
  function glassMat(id) {
    if (glassCache[id]) return glassCache[id];
    const d = G.GLASSES.find((q) => q[0] === id) || G.GLASSES[1];
    const mt = new T.MeshPhysicalMaterial({ color: d[2], metalness: d[4], roughness: 0.05, transparent: true, opacity: d[3], clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.7 });
    mt.userData.noPaint = true;
    // glass turns mirror-like at glancing angles
    mt.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = mix(diffuseColor.a, 0.97, pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 2.2));\n#include <opaque_fragment>'); };
    return (glassCache[id] = mt);
  }
  const defGlass = (spec) => (['f16', 'f22', 'f35', 'su57', 'j20'].indexOf(spec.id) >= 0 ? 'gold' : 'smoke');
  function resolvePaint(spec, p) {
    if (!p || spec.rocket || spec.civil) return null;
    const sc = G.PAINTS.find((q) => q.id === p.scheme) || G.PAINTS[0];
    let pat = sc.pat, cols = sc.cols;
    if (sc.id === 'custom') { pat = p.pat || 'solid'; cols = [p.c1 || '#7c858e', p.c2 || '#3f4a55']; }
    const fd = G.FINISHES.find((q) => q[0] === p.finish), fin = fd ? fd[2] : null;
    if (!cols && !fin) return null;
    return { pat, hex: cols, cols: cols && cols.map((q) => new T.Color(q)), fin, key: pat + (cols || []).join('') };
  }
  // aircraft skin, 1024 px a tile: panels of slightly different tone, butt joints, fasteners, access hatches and streaks of dirt along the airflow
  let skinC = null;
  function skinTile() {
    if (skinC) return skinC;
    const S = 1024, mk = (f) => { const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = f; x.fillRect(0, 0, S, S); return x; }, C = mk('#f4f4f4'), H = mk('#a0a0a0'), R = mk('#8c8c8c'), r = G.rng(21), rows = [0, 150, 330, 470, 640, 800, 930], P = [];
    rows.forEach((y, i) => { const y1 = i < rows.length - 1 ? rows[i + 1] : S; let x = r() * 90; const x0 = x; while (x < x0 + S - 60) { let w = 110 + r() * 190; if (x + w > x0 + S - 90) w = x0 + S - x; P.push([x, y, w, y1 - y]); x += w; } });
    const wrap = (X, fn) => [0, -S].forEach((d) => { X.save(); X.translate(d, 0); fn(X); X.restore(); });
    P.forEach((p) => { const v = 243 + r() * 12 | 0, q = 128 + r() * 26 | 0; wrap(C, (x) => { x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(p[0], p[1], p[2], p[3]); }); wrap(R, (x) => { x.fillStyle = `rgb(${q},${q},${q})`; x.fillRect(p[0], p[1], p[2], p[3]); }); });
    // stains run with the airflow, which is down the tile
    for (let i = 0; i < 90; i++) { const x0 = r() * S, y0 = r() * S, l = 60 + r() * 260, w = 2 + r() * 9; [0, -S].forEach((d) => { const g = C.createLinearGradient(0, y0 + d, 0, y0 + d + l); g.addColorStop(0, `rgba(40,34,28,${0.05 + r() * 0.09})`); g.addColorStop(1, 'rgba(40,34,28,0)'); C.fillStyle = g; C.fillRect(x0, y0 + d, w, l); }); }
    P.forEach((p) => {
      wrap(C, (x) => { x.strokeStyle = 'rgba(20,22,25,0.34)'; x.lineWidth = 1.5; x.strokeRect(p[0], p[1], p[2], p[3]); x.fillStyle = 'rgba(20,22,25,0.24)'; for (let i = 7; i < p[2]; i += 11) { x.fillRect(p[0] + i, p[1] + 5, 1.7, 1.7); x.fillRect(p[0] + i, p[1] + p[3] - 7, 1.7, 1.7); } for (let i = 7; i < p[3]; i += 11) { x.fillRect(p[0] + 5, p[1] + i, 1.7, 1.7); x.fillRect(p[0] + p[2] - 7, p[1] + i, 1.7, 1.7); } });
      wrap(H, (x) => { x.strokeStyle = '#303030'; x.lineWidth = 2.6; x.strokeRect(p[0], p[1], p[2], p[3]); }); wrap(R, (x) => { x.strokeStyle = '#d8d8d8'; x.lineWidth = 3; x.strokeRect(p[0], p[1], p[2], p[3]); });
      if (r.chance(0.4)) { const w = 26 + r() * 40, h = 20 + r() * 30, hx = p[0] + 18 + r() * Math.max(1, p[2] - w - 36), hy = p[1] + 18 + r() * Math.max(1, p[3] - h - 36); wrap(C, (x) => { x.strokeStyle = 'rgba(20,22,25,0.42)'; x.lineWidth = 1.4; x.beginPath(); x.roundRect(hx, hy, w, h, 6); x.stroke(); x.fillStyle = 'rgba(20,22,25,0.35)'; [[4, 4], [w - 6, 4], [4, h - 6], [w - 6, h - 6]].forEach((q) => x.fillRect(hx + q[0], hy + q[1], 2, 2)); }); wrap(H, (x) => { x.strokeStyle = '#484848'; x.lineWidth = 2; x.beginPath(); x.roundRect(hx, hy, w, h, 6); x.stroke(); }); }
    });
    return (skinC = { c: C.canvas, h: H.canvas, r: R.canvas });
  }
  const skinTex = {};
  function skinMap(which, rep) {
    const key = which + rep; if (skinTex[key]) return skinTex[key];
    const t = new T.CanvasTexture(skinTile()[which]); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); if (which === 'c') t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return (skinTex[key] = t);
  }
  // broad weathering that never repeats with the tile: faded patches and grime streaks in real metres along the skin
  function weather(mat) {
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSk;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvSk = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vSk; float wH(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); } float wN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wH(i), wH(i + vec2(1.0, 0.0)), f.x), mix(wH(i + vec2(0.0, 1.0)), wH(i + vec2(1.0, 1.0)), f.x), f.y); }
        float wA; float wB;`).replace('#include <map_fragment>', `#include <map_fragment>
        wA = wN(vSk * 0.43) * 0.6 + wN(vSk * 1.7 + 9.0) * 0.4; wB = wN(vec2(vSk.x * 7.0, vSk.y * 0.8)) * wN(vec2(vSk.x * 19.0 + 3.0, vSk.y * 1.6));
        diffuseColor.rgb *= 0.9 + wA * 0.2; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.69, 0.65), smoothstep(0.35, 0.8, wB) * 0.55);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (wA - 0.5) * 0.16, 0.05, 1.0);');
    };
    mat.customProgramCacheKey = () => 'skin1'; return mat;
  }
  // tileable camouflage; asp > 1 squeezes the pattern along v so it stays round on a long fuselage
  function camo(x, paint, W, H, sc, asp) {
    let hsh = 7; for (let i = 0; i < paint.key.length; i++) hsh = (hsh * 31 + paint.key.charCodeAt(i)) >>> 0;
    const cols = paint.hex, r = G.rng(hsh), VH = H * asp, nc = cols.length - 1;
    x.fillStyle = cols[0]; x.fillRect(0, 0, W, H);
    x.save(); x.scale(1, 1 / asp);
    const wrap = (fn) => { for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { x.save(); x.translate(dx * W, dy * VH); fn(); x.restore(); } };
    const n = Math.max(4, Math.round(W * VH / (sc * sc) * 0.6));
    if (paint.pat === 'blotch') {
      for (let i = 0; i < n; i++) {
        const cx = r() * W, cy = r() * VH, parts = [];
        for (let k = 0; k < 6; k++) parts.push([cx + (r() - 0.5) * sc * 1.6, cy + (r() - 0.5) * sc * 1.6, sc * (0.28 + r() * 0.45)]);
        x.fillStyle = cols[1 + i % nc];
        wrap(() => { x.beginPath(); parts.forEach((p) => { x.moveTo(p[0] + p[2], p[1]); x.arc(p[0], p[1], p[2], 0, 6.2832); }); x.fill(); });
      }
    } else if (paint.pat === 'splinter') {
      for (let i = 0; i < n; i++) {
        const cx = r() * W, cy = r() * VH, nv = r.int(3, 5), a0 = r() * 6.28, pts = [];
        for (let k = 0; k < nv; k++) { const a = a0 + (k + r() * 0.6) * 6.2832 / nv, rad = sc * (0.5 + r() * 1.2); pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); }
        x.fillStyle = cols[1 + i % nc];
        wrap(() => { x.beginPath(); pts.forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill(); });
      }
    } else if (paint.pat === 'digital') {
      const cell = Math.max(8, Math.round(sc / 7));
      for (let i = 0; i < n * 2; i++) {
        const cx = Math.round(r() * W / cell) * cell, cy = Math.round(r() * VH / cell) * cell, sq = [];
        for (let k = 0; k < 30; k++) sq.push([cx + r.int(-5, 5) * cell, cy + r.int(-4, 4) * cell, cell * r.int(1, 2), cell * r.int(1, 2)]);
        x.fillStyle = cols[1 + i % nc];
        wrap(() => sq.forEach((q) => x.fillRect(q[0], q[1], q[2], q[3])));
      }
    } else if (paint.pat === 'stripes') {
      const nb = Math.max(3, Math.round(VH / (sc * 0.8)));
      for (let i = 0; i < nb; i++) {
        const y0 = (i + 0.5) * VH / nb, A1 = sc * (0.2 + r() * 0.3), p1 = r.int(1, 3), ph = r() * 6.28, q1 = r.int(2, 5), ph2 = r() * 6.28, th = sc * (0.2 + r() * 0.22);
        x.fillStyle = cols[1 + i % nc];
        const top = [], bot = [];
        for (let px = 0; px <= W; px += 12) {
          const u = px / W * 6.2832, yc = y0 + A1 * Math.sin(u * p1 + ph) + A1 * 0.4 * Math.sin(u * (p1 + 2) + ph2), tk = th * Math.max(0, 0.3 + Math.sin(u * q1 + ph2));
          top.push([px, yc - tk]); bot.push([px, yc + tk]);
        }
        for (let dy = -1; dy <= 1; dy++) { x.save(); x.translate(0, dy * VH); x.beginPath(); top.forEach((p, k) => (k ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); bot.reverse().forEach((p) => x.lineTo(p[0], p[1])); bot.reverse(); x.closePath(); x.fill(); x.restore(); }
      }
    }
    x.restore();
  }
  const texCache = new Map();
  function paintTex(paint, rep) {
    const key = paint.key + rep; let t = texCache.get(key); if (t) return t;
    const c = document.createElement('canvas'); c.width = c.height = 2048; const x = c.getContext('2d'), k = 2; // two skin tiles a side
    camo(x, paint, 2048, 2048, 300, 1); x.globalCompositeOperation = 'multiply'; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) x.drawImage(skinTile().c, i * 1024, j * 1024); x.globalCompositeOperation = 'source-over';
    t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.repeat.set(rep / k, rep / k); texCache.set(key, t);
    if (texCache.size > 6) { const k0 = texCache.keys().next().value; texCache.get(k0).dispose(); texCache.delete(k0); }
    return t;
  }

  // ---------- shared detail: paint and panel lines, navigation lights, pilot, pitot, external stores
  G.navMats = {
    red: new T.MeshBasicMaterial({ color: 0xff2a1a, fog: true, toneMapped: false }), green: new T.MeshBasicMaterial({ color: 0x22ff55, fog: true, toneMapped: false }),
    white: new T.MeshBasicMaterial({ color: 0xffffff, fog: true, toneMapped: false }), beacon: new T.MeshBasicMaterial({ color: 0xff3020, fog: true, toneMapped: false })
  };
  function decorate(m, spec, opt, info) {
    const detail = !opt || opt.detail || !opt.noCockpit, lights = detail || (opt && opt.lights), big = spec.span > 22;
    const ud = m.userData, paint = resolvePaint(spec, opt && opt.paint), local = new Map(), rep = big ? 1 / 9 : 1 / 5, smoothOnes = spec.id === 'a320' || spec.id === 'an225' || spec.id === 'beluga';
    const lum = (c) => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
    const c0 = ud.core && ud.core.children[0], prim = c0 && c0.material && c0.material.color ? c0.material.color : new T.Color(0x808080), Lp = Math.max(0.01, lum(prim));
    ud.baseColor = paint && paint.cols ? paint.cols[0].clone() : prim.clone();
    m.traverse((o) => {
      if (!o.isMesh) return; const bm = o.material;
      if (!bm.isMeshStandardMaterial || bm.map || bm.transparent || bm.userData.noPaint) return;
      const metric = o.geometry.userData.k === 'm', key = bm.uuid + metric; let mat = local.get(key);
      if (!mat) {
        mat = bm.clone(); mat.userData = { noPaint: true };
        if (paint && paint.fin) { mat.metalness = paint.fin[0]; mat.roughness = paint.fin[1]; }
        if (metric && !spec.rocket) { mat.map = skinMap('c', rep); mat.bumpMap = skinMap('h', rep); mat.bumpScale = smoothOnes ? 0.003 : 0.008; if (detail) { mat.roughnessMap = skinMap('r', rep); mat.roughness = Math.min(1, mat.roughness * 1.8); } weather(mat); }
        if (paint && paint.cols) {
          const r = clamp(lum(bm.color) / Lp, 0.5, 1.3);
          if (paint.pat === 'solid' || !metric) mat.color.copy(paint.cols[0]).multiplyScalar(r);
          else { mat.color.setScalar(Math.min(1, r)); mat.map = paintTex(paint, rep); }
        }
        local.set(key, mat);
      }
      o.material = mat;
    });
    if (spec.rocket || !lights) return;
    // everything below is bolted to the finished skin: its height is measured, not guessed. The player's own aircraft has its real lights (lights.js)
    m.updateMatrixWorld(true); const cv = (o) => o.userData.fpHide; if (!detail) { const k = clamp(spec.span / 12, 0.8, 2.4), lg = new T.SphereGeometry(0.055 * k, 12, 8);
    if (ud.tipAt) { const t = ud.tipAt, r = new T.Mesh(lg, G.navMats.green), l = new T.Mesh(lg, G.navMats.red); r.scale.z = l.scale.z = 1.8; r.position.set(t.x, t.y + 0.01, t.z); l.position.set(-t.x, t.y + 0.01, t.z); m.add(r, l); }
    { let hit = null; for (let y = -1.2; y < 4; y += 0.08) { const z = K.behind(ud.core || m, 0, y); if (z != null && z > 0 && (!hit || z > hit[1] + 0.01)) hit = [y, z, y]; else if (hit && z != null && z > hit[1] - 0.01) hit[2] = y; } if (hit) m.add(at(new T.Mesh(lg, G.navMats.white), 0, (hit[0] + hit[2]) / 2, hit[1] - 0.01)); }
    { const y = K.under(m, 0, 0); if (y != null) m.add(at(new T.Mesh(lg, G.navMats.beacon), 0, y, 0)); const zt = big ? -spec.length * 0.05 : 1.2, yt = K.over(m, 0, zt, cv); if (yt != null) m.add(at(new T.Mesh(lg, G.navMats.beacon), 0, yt, zt)); }
      return; }
    const blade = (z, h, c, up) => { const y = up ? K.over(m, 0, z, cv) : K.under(m, 0, z); if (y == null) return; const f = K.fin([[0, -0.06], [c * 0.55, h], [c, h], [c * 1.05, -0.06]], c * 0.12, M.seal); f.position.set(0, y, z); if (!up) f.scale.y = -1; m.add(f); };
    if (!big) { // fighters: pilot and seat, blade antennas, bombs on wing pylons
      const e = spec.cam.cockpit, core = ud.core || m, hp = (o, x, y, z) => { o.userData.fpHide = true; o.position.set(e[0] + (x || 0), e[1] + (y || 0), e[2] + (z || 0)); (body ? body : core).add(o); return o; }, wrap = (o) => { const g = new T.Group(); g.add(o); return g; };
      let body = ud.driver = new T.Group(); body.userData.fpHide = true; core.add(body); // the one in the seat, kept apart so that the seat can be empty
      const helm = std(0xc9ccd0, 0.05, 0.35), suit = std(0x4c553d, 0, 0.95), vis = new T.MeshStandardMaterial({ color: 0x14100a, metalness: 0.85, roughness: 0.08 }); vis.userData.noPaint = true;
      const h = blob(0.13, 0.145, 0.155, helm); hp(h, 0, -0.03, 0.12); const v = new T.Mesh(new T.SphereGeometry(0.136, 20, 12, 0, 6.2832, 0.95, 0.85), vis); v.scale.set(1, 1.05, 1.16); hp(v, 0, -0.03, 0.112);
      hp(blob(0.05, 0.06, 0.07, M.dark), 0, -0.115, 0.0); hp(wrap(limb(new V3(0, 0, 0), new V3(0.08, -0.26, 0.06), 0.018, M.dark)), 0.01, -0.14, -0.03); hp(blob(0.2, 0.26, 0.15, suit), 0, -0.42, 0.16); hp(blob(0.24, 0.09, 0.11, suit), 0, -0.27, 0.17); [-1, 1].forEach((sd) => { hp(wrap(limb(new V3(sd * 0.2, -0.27, 0.15), new V3(sd * 0.27, -0.5, -0.02), 0.055, suit))); hp(wrap(limb(new V3(sd * 0.27, -0.5, -0.02), new V3(sd * 0.2, -0.52, -0.28), 0.045, suit))); });
      body = null; hp(box(0.4, 0.72, 0.1, M.seal), 0, -0.26, 0.37); hp(box(0.28, 0.24, 0.13, M.dark), 0, 0.05, 0.36); hp(box(0.03, 0.8, 0.05, M.strut), -0.17, -0.22, 0.44); hp(box(0.03, 0.8, 0.05, M.strut), 0.17, -0.22, 0.44); hp(blob(0.36, 0.16, 0.42, M.cabin), 0, -0.4, -0.8);
      if (spec.id !== 'f35') { hp(box(0.14, 0.09, 0.1, M.dark), 0, -0.24, -0.66); const cg = new T.Mesh(new T.PlaneGeometry(0.17, 0.19), K.glass); hp(cg, 0, -0.12, -0.68).rotation.x = -0.4; }
      blade(big ? 0 : 0.4, 0.26, 0.36, true); blade(-spec.length * 0.06, 0.2, 0.3, false);
      const first = spec.weapons[0], py = info && info.pylons;
      if (first && py) {
        const w = G.WEAPONS[first.type]; ud.stores = []; const list = [];
        py.forEach((q) => { // the wing over this station: longest unbroken stretch of skin, coarse steps first, then the ends refined
          const on = (z) => K.under(m, q[0], z) != null; let lo = 0, hi = 0, st = null; for (let z = -6; z < 8; z += 0.4) { if (!on(z)) { st = null; continue; } if (st == null) st = z; if (z - st > hi - lo) { lo = st; hi = z; } } if (hi === lo) return;
          for (let d = 0.2; d > 0.04; d /= 2) { if (on(lo - d)) lo -= d; if (on(hi + d)) hi += d; } const z = lo + (hi - lo) * 0.46, y = K.under(m, q[0], z); [1, -1].forEach((sd) => list.push([sd * q[0], y, z, Math.min(1.7, (hi - lo) * 0.62)])); });
        const grey = K.paint(0x767d84); grey.userData.noPaint = true;
        list.forEach((q) => { const c = q[3], pf = K.fin([[-c * 0.5, 0.09], [-c * 0.34, -0.26], [c * 0.42, -0.26], [c * 0.5, 0.09]], 0.11, grey); pf.position.set(q[0], q[1], q[2]); m.add(pf); const b = G.buildBomb(w); b.position.set(q[0], q[1] - 0.25 - w.r, q[2]); m.add(b); ud.stores.push(b); });
      }
    } else [-0.2, 0.05, 0.25].forEach((t) => blade(spec.length * t, 0.42, 0.55, true)); // heavies: antennas along the spine
  }

  // ---------- animation: move every hinged part to match the flight state
  // st: { gear, flaps, brake, pitch, roll, yaw, alpha, onGround, V, rpm, ab, throttle, steer, decel, bump, brakeTemp, gearTarget, flapsTarget }
  const REST = { gear: 1, flaps: 0, brake: 0, pitch: 0, roll: 0, yaw: 0, alpha: 0, onGround: true, V: 0, rpm: 0, ab: 0, throttle: 0, steer: 0, decel: 0, bump: 0, brakeTemp: 15, gearTarget: 1, flapsTarget: 0, nz: 0 };
  function surfAngle(s, st, A) {
    const sd = s.side, mx = s.max;
    switch (s.kind) {
      case 'flap': return st.flaps * mx;
      case 'flaperon': return clamp(st.flaps * mx * 0.8 - st.roll * sd * 0.3, -0.5, 0.7);
      case 'ail': return -st.roll * sd * mx;
      case 'ailbU': return -st.roll * sd * mx - st.brake * 0.75;
      case 'ailbL': return -st.roll * sd * mx + st.brake * 0.75;
      case 'splitU': return -(st.brake * 0.8 + clamp(st.yaw * sd, 0, 1) * 0.5);
      case 'splitL': return st.brake * 0.8 + clamp(st.yaw * sd, 0, 1) * 0.5;
      case 'elevon': return clamp(-st.pitch * mx - st.roll * sd * 0.25 + st.flaps * 0.1, -0.6, 0.6);
      case 'elev': return -st.pitch * mx - st.roll * sd * mx * 0.3;
      case 'elevTE': return -st.pitch * mx;
      case 'canard': return clamp(st.pitch * mx - st.alpha * 0.7, -0.5, 0.5) * (1 - A.gb) - A.gb * 0.9;
      case 'rud': return st.yaw * sd * mx;
      case 'rudb': return st.yaw * sd * mx + st.brake * 0.45;
      case 'lef': case 'slat': return A.lef * mx;
      case 'spoiler': return A.sp * mx;
      case 'spoilr': return Math.max(A.sp, clamp(st.roll * sd, 0, 1) * 0.6) * mx;
      case 'brake': return st.brake * mx;
      case 'sweep': return st.sweep || 0;
    }
    return 0;
  }
  // where a surface settles for a given state, without the easing of the live animation
  G.surfAngle = (s, st) => surfAngle(s, st, { lef: clamp(Math.max(st.flaps, (st.alpha - 0.05) / 0.22), 0, 1), sp: st.brake, gb: st.onGround ? st.brake : 0 });
  G.poseAircraft = function (m, st, dt) {
    st = st || REST;
    const ud = m.userData, A = ud.anim || (ud.anim = { ext: st.onGround ? 0 : 1, extV: 0, gk: st.onGround ? 1 : 0, dip: 0, spin: 0, spinW: 0, lef: 0, sp: 0, gb: 0, dy: 0 });
    const k = (r) => (dt ? Math.min(1, dt * r) : 1);
    A.lef += (clamp(Math.max(st.flaps, (st.alpha - 0.05) / 0.22), 0, 1) - A.lef) * k(3);
    A.sp += (Math.max(st.brake, st.onGround && st.throttle < 0.15 && st.V > 18 ? 1 : 0) - A.sp) * k(4);
    A.gb += ((st.onGround ? st.brake : 0) - A.gb) * k(4);
    if (ud.surf) for (let i = 0; i < ud.surf.length; i++) { const s = ud.surf[i]; s.pivot.quaternion.setFromAxisAngle(s.axis, surfAngle(s, st, A) * s.sgn); }
    K.flameT.value = (K.flameT.value + dt) % 1000; if (ud.abMat) ud.abMat.emissiveIntensity = 0.12 * st.rpm + 5 * st.ab;
    if (ud.nozzles) { const q = 1 - 0.2 * sstep(0.15, 0.85, st.rpm) + 0.22 * st.ab; ud.nozzles.forEach((n) => n.scale.set(q, q, 1)); }
    A.dy = 0;
    if (ud.legs) {
      const gr = st.gear, d = ud.oleoD;
      ud.gear.visible = gr > 0.03;
      // oleo struts: a damped spring that droops in the air, takes the load on the ground and soaks up the touchdown
      const tgt = st.onGround ? clamp((st.nz || 0) * 0.9 - 0.15, 0, 0.75) : 1, h = Math.min(dt, 0.033);
      if (st.bump) A.extV -= st.bump * 2.2;
      A.extV += ((tgt - A.ext) * 110 - A.extV * 12) * h; A.ext = clamp(A.ext + A.extV * h, -1.3, 1);
      A.gk += ((st.onGround ? 1 : 0) - A.gk) * k(3);
      A.dip += ((st.onGround ? clamp(st.decel * 0.0032, -0.012, 0.028) : 0) - A.dip) * k(5);
      A.dy = A.ext * d * A.gk;
      if (st.onGround) A.spinW = st.V; else A.spinW *= Math.exp(-0.3 * dt);
      A.spin += A.spinW * dt;
      for (let i = 0; i < ud.legs.length; i++) {
        const l = ud.legs[i], dn = sstep(0.14 + l.phase, 0.9 + l.phase, gr), ang = (1 - dn) * 1.55, sh = sstep(0.03, 0.3, gr);
        if (l.fold === 'fwd') l.piv.rotation.x = ang; else if (l.fold === 'aft') l.piv.rotation.x = -ang; else l.piv.rotation.z = -Math.sign(l.x) * ang;
        l.piv.scale.setScalar(0.45 + 0.55 * sh); l.piv.position.y = (1 - sh) * l.r * 0.7;
        const da = sstep(0.0, 0.16, gr) * 1.45; l.doors.forEach((q) => { q.o.rotation.z = q.sd * da; });
        l.low.position.y = -A.ext * d + (l.nose ? A.dip * ud.gearArm : 0);
        l.steer.rotation.y = l.nose && st.onGround ? -st.steer * 0.6 : 0;
        const wa = -A.spin / l.r; l.wheels.forEach((w) => { w.rotation.x = wa; });
      }
      ud.brakeMat.emissiveIntensity = clamp((st.brakeTemp - 260) / 420, 0, 1) * 3;
    }
    const P = ud.cp;
    if (P && ud.cockpit && ud.cockpit.visible) {
      if (P.stick) { P.stick.rotation.x = st.pitch * 0.17; P.stick.rotation.z = -st.roll * (P.wheel ? 0.02 : 0.17); }
      if (P.wheel) { P.wheel.rotation.z = -st.roll * 0.62; P.turn.rotation.z = st.roll * 0.34; } // the hand slips round the horn rather than bending the wrist
      if (P.thr && !P.levers) P.thr.position.z = P.thrZ - st.throttle * P.thrRange;
      if (P.levers) P.levers.forEach((lv) => { lv.rotation.x = 0.5 - st.throttle * 1.0; });
      if (P.gearH) P.gearH.position.y += ((st.gearTarget ? -0.5 : -0.42) + (P.levers ? 0 : 0.03) - P.gearH.position.y) * k(8);
      if (P.flapL) P.flapL.rotation.x = -0.4 + st.flapsTarget * 0.8;
      if (P.brkL) P.brkL.rotation.x = -0.4 + st.brake * 0.8;
      if (P.levers && P.thr) { const a = P.levers[0].rotation.x; P.thr.position.set(P.thrP[0], P.thrP[1] + Math.cos(a) * P.thrP[3], P.thrP[2] + Math.sin(a) * P.thrP[3]); P.thr.rotation.x = a * 0.35; } // the hand stays on the knobs
      if (P.arms) K.poseArms(P.arms, ud.cockpit);
    }
    return A;
  };

  // Swing wings: hang everything outboard of the glove (panel, flaps, insignia, tip light) on a pivot at each wing root.
  // info.swing: { x, z: the pivot, out: parts that reach further out than this belong to the wing, min, max, zero: leading-edge sweep in degrees (zero = as modelled) }
  function swingWings(m, w) {
    const ud = m.userData, bb = new T.Box3(); m.updateMatrixWorld(true); ud.swing = w;
    const parts = m.children.filter((c) => c !== ud.core && c !== ud.gear).map((c) => { bb.setFromObject(c); return [c, bb.max.x > w.out && bb.min.x > 0 ? 1 : bb.min.x < -w.out && bb.max.x < 0 ? -1 : 0]; });
    [1, -1].forEach((side) => {
      const pv = new T.Group(); pv.position.set(side * w.x, 0, w.z); m.add(pv);
      parts.forEach((q) => { if (q[1] === side) { q[0].position.sub(pv.position); pv.add(q[0]); } });
      ud.surf.forEach((s) => { for (let o = s.pivot; o; o = o.parent) if (o === pv) { s.inSwing = true; break; } });
      ud.surf.push({ kind: 'sweep', max: 1, pivot: pv, axis: YA, sgn: -side, side });
    });
  }

  // Merge everything that never moves, piece by piece: wheels, the sliding and turning parts of each leg, stores, interior, airframe.
  function bake(m) {
    if (K.noBake) return; // (kept apart when checking that every piece touches its neighbours)
    const ud = m.userData, F = G.flattenModel, P = ud.cp;
    (ud.legs || []).forEach((l) => { l.wheels.forEach((w) => F(w, [])); F(l.low, l.wheels); F(l.steer, [l.low]); }); (ud.stores || []).forEach((b) => F(b, [])); (ud.nozzles || []).forEach((n) => F(n, []));
    if (P) { const mv = [P.stick, P.thr, P.gearH, P.flapL, P.brkL].concat(P.levers || [], (P.arms || []).map((a) => a.up), (P.arms || []).map((a) => a.fore)).filter(Boolean); if (P.wheel) { F(P.turn, []); F(P.wheel, [P.turn]); } mv.forEach((o) => F(o, [P.wheel])); F(ud.cockpit, mv); }
    if (ud.swing) ud.surf.filter((q) => q.kind === 'sweep').forEach((q) => F(q.pivot, ud.surf.filter((s) => s.inSwing).map((s) => s.pivot)));
    if (ud.fp) F(ud.fp, []); if (ud.core) { [ud.lid, ud.driver].forEach((o) => { if (o) F(o, []); }); F(ud.core, [ud.lid, ud.driver]); }
    F(m, [ud.core, ud.gear, ud.cockpit, ud.fp].concat(ud.flames || [], ud.nozzles || [], ud.stores || [], (ud.surf || []).map((q) => q.pivot)));
  }
  G.buildAircraft = function (spec, opt) {
    opt = opt || {};
    const pt = opt.paint || {};
    K.full = !opt.noCockpit || !!opt.detail;
    K.glass = glassMat(pt.glass && pt.glass !== 'def' && G.GLASSES.some((q) => q[0] === pt.glass) ? pt.glass : defGlass(spec));
    if (spec.id === 'a320' && pt.livery != null && opt.livery == null) opt = Object.assign({}, opt, { livery: pt.livery });
    K.id = spec.id; const info = builders[spec.id](spec, opt), m = info.m, nav = Object.values(G.navMats), ud = m.userData;
    { const h = ud.core && ud.core.children.find((o) => o.userData.loft); if (h) ud.hull = h.userData.loft.rows; }
    if (info.gear) K.gear(m, spec, info.gear); if (ud.gear) m.remove(ud.gear);
    if (ud.tipAft) ud.tips = [1, -1].map((sd) => [ud.tipAft.x * sd, ud.tipAft.y, ud.tipAft.z]); else ud.tips = [];
    if (!ud.gear) decorate(m, spec, opt, info); else { decorate(m, spec, opt, info); m.add(ud.gear); const paintDoor = new Map(); ud.gear.traverse((o) => { if (o.isMesh && !o.material.userData.noPaint) { if (!paintDoor.has(o.material)) { const q = o.material.clone(); q.userData = { noPaint: true }; if (!spec.civil) q.color.copy(ud.baseColor); paintDoor.set(o.material, q); } o.material = paintDoor.get(o.material); } }); }
    m.traverse((o) => { if (o.isMesh) o.castShadow = o.material.blending !== T.AdditiveBlending && !o.userData.noCast && nav.indexOf(o.material) < 0; });
    if (!opt.noCockpit && !spec.rocket) K.addCockpit(m, spec);
    if (K.full) { if (info.swing) swingWings(m, info.swing); G.poseAircraft(m, REST, 0); G.Lights.mount(m, spec); bake(m); }
    return m;
  };

  // Bake a model's static parts into one mesh per material. An aircraft built from fifty little meshes costs fifty draw
  // calls and fifty matrix updates a frame; baked, it costs a handful. Anything under `keep` (parts that move or are
  // switched on and off) is left alone.
  const HIDDEN = new T.MeshBasicMaterial({ visible: false });
  G.flattenModel = function (root, keep) {
    root.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(root.matrixWorld).invert(), kept = new Set(), groups = new Map(), gone = [];
    (keep || []).forEach((o) => { if (o) o.traverse((c) => kept.add(c)); });
    const m4 = new T.Matrix4(), n3 = new T.Matrix3(), v = new T.Vector3();
    root.traverse((o) => {
      if (o === root || !o.isMesh || o.isInstancedMesh || kept.has(o) || Array.isArray(o.material) || !o.geometry.attributes.position || !o.geometry.attributes.normal) return;
      for (let q = o; q && q !== root; q = q.parent) if (!q.visible) return;
      const names = Object.keys(o.geometry.attributes).sort().join(','), k = o.material.uuid + '|' + o.castShadow + '|' + o.receiveShadow + '|' + o.renderOrder + '|' + o.layers.mask + '|' + names;
      let e = groups.get(k); if (!e) groups.set(k, e = { src: o, parts: [], n: 0 });
      e.parts.push(o); gone.push(o);
    });
    groups.forEach((e) => {
      if (e.parts.length < 2) { gone.splice(gone.indexOf(e.parts[0]), 1); return; }
      const geos = e.parts.map((o) => (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry)); let total = 0; geos.forEach((gg) => { total += gg.attributes.position.count; });
      const out = new T.BufferGeometry();
      Object.keys(geos[0].attributes).forEach((nm) => {
        const a0 = geos[0].attributes[nm], sz = a0.itemSize, arr = new a0.array.constructor(total * sz); let off = 0;
        geos.forEach((gg, gi) => {
          const a = gg.attributes[nm], o = e.parts[gi], n = a.count; m4.multiplyMatrices(inv, o.matrixWorld); const flip = m4.determinant() < 0;
          if (nm === 'normal') n3.getNormalMatrix(m4);
          for (let i = 0; i < n; i++) {
            const src = flip && i % 3 ? i + (i % 3 === 1 ? 1 : -1) : i, d = (off + i) * sz; // mirrored parts need their winding reversed
            if (nm === 'position') { v.fromBufferAttribute(a, src).applyMatrix4(m4); arr[d] = v.x; arr[d + 1] = v.y; arr[d + 2] = v.z; }
            else if (nm === 'normal') { v.fromBufferAttribute(a, src).applyMatrix3(n3).normalize(); arr[d] = v.x; arr[d + 1] = v.y; arr[d + 2] = v.z; }
            else for (let c = 0; c < sz; c++) arr[d + c] = a.array[src * sz + c];
          }
          off += n;
        });
        out.setAttribute(nm, new T.BufferAttribute(arr, sz, a0.normalized));
      });
      const mesh = new T.Mesh(out, e.src.material); mesh.castShadow = e.src.castShadow; mesh.receiveShadow = e.src.receiveShadow; mesh.renderOrder = e.src.renderOrder; mesh.layers.mask = e.src.layers.mask;
      mesh.matrixAutoUpdate = false; root.add(mesh);
    });
    // a merged mesh that still parents live parts keeps its node but draws nothing
    gone.forEach((o) => { if (o.children.length) { o.material = HIDDEN; return; } let p = o.parent; p.remove(o); while (p && p !== root && !p.children.length && !kept.has(p) && !p.isMesh) { const pp = p.parent; if (pp) pp.remove(p); p = pp; } });
    return root;
  };

  // a hot-air balloon: an envelope of coloured gores, a wicker basket on ropes and a burner. Origin at the envelope's centre.
  G.buildBalloon = function (cols, R) {
    const g = new T.Group(), k = R / 13, mats = cols.map((c) => new T.MeshStandardMaterial({ color: c, roughness: 0.7, metalness: 0, side: T.DoubleSide }));
    const prof = [[2.3, -21], [4.2, -18], [7.6, -13], [10.8, -7], [12.6, -1], [13, 4], [12, 8.5], [9.4, 11.6], [5.2, 13.4], [0.02, 14]].map((q) => new T.Vector2(q[0] * k, q[1] * k)), N = 16;
    for (let i = 0; i < N; i++) g.add(new T.Mesh(new T.LatheGeometry(prof, 2, i / N * Math.PI * 2, Math.PI * 2 / N), mats[i % mats.length]));
    const wicker = std(0x8a5a2b, 0.0, 0.9), dk = std(0x2a2d31, 0.4, 0.6), by = -27.5 * k;
    g.add(at(box(2.6 * k, 1.7 * k, 2.6 * k, wicker), 0, by, 0)); g.add(at(box(2.8 * k, 0.2 * k, 2.8 * k, dk), 0, by + 0.9 * k, 0));
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach((q) => g.add(limb(new V3(q[0] * 1.25 * k, by + 0.9 * k, q[1] * 1.25 * k), new V3(q[0] * 1.9 * k, -21 * k, q[1] * 1.9 * k), 0.05 * k, dk)));
    g.add(at(box(0.9 * k, 0.5 * k, 0.9 * k, dk), 0, -23.2 * k, 0));
    const fl = new T.Mesh(new T.ConeGeometry(0.55 * k, 2.6 * k, 8), new T.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, fog: false })); fl.position.y = -21.6 * k;
    G.flattenModel(g, []); g.add(fl); g.userData.flame = fl; g.userData.R = R;
    return g;
  };

  G.buildBomb = function (w) {
    const g = new T.Group();
    const mat = std(w.color, 0.4, 0.6);
    const L = w.len, r = w.r, S = K.full ? 20 : 10; mat.userData.noPaint = true; const yel = std(0xd2a92a, 0.1, 0.5); yel.userData.noPaint = true;
    g.add(fus([[-L * 0.5, 0], [-L * 0.47, r * 0.22], [-L * 0.4, r * 0.58], [-L * 0.3, r * 0.88], [-L * 0.18, r], [L * 0.14, r], [L * 0.3, r * 0.78], [L * 0.42, r * 0.46], [L * 0.5, r * 0.4], [L * 0.5, 0]], 1, 1, mat, S)); g.add(fus([[-L * 0.27, r * 0.95], [-L * 0.24, r * 0.985]], 1, 1, yel, S));
    for (let i = 0; i < 2; i++) { const f = box(0.018, r * 2.5, L * 0.17, mat); f.position.z = L * 0.41; f.rotation.z = Math.PI / 4 + i * Math.PI / 2; g.add(f); }
    [-0.09, 0.09].forEach((z) => g.add(at(box(0.04, 0.09, 0.05, M.strut), 0, r, L * z)));
    return g;
  };

  G.buildSubmarine = function () {
    const g = new T.Group(), hull = std(0x1e2226, 0.3, 0.6), dk = std(0x15181b, 0.3, 0.7);
    g.add(fus([[-55, 0], [-53, 2.6], [-46, 4.8], [-30, 5.5], [25, 5.5], [42, 3.6], [55, 0.6]], 1, 1, hull, 20));
    g.add(at(box(3.2, 9, 16, dk), 0, 8.5, -22)); g.add(at(box(2.4, 1.2, 12, dk), 0, 13.2, -22));
    g.add(at(box(11, 0.5, 4, dk), 0, 10, -24));
    [0, 1, 2].forEach((i) => g.add(at(new T.Mesh(new T.CylinderGeometry(0.18, 0.18, 6 + i * 2, 6), dk), 0, 15 + i, -26 + i * 3)));
    g.add(at(box(16, 0.6, 5, dk), 0, 0, 48)); g.add(at(box(0.6, 14, 5, dk), 0, 0, 48));
    const prop = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 0.5, 7), std(0x8a7440, 0.9, 0.3)); prop.rotation.x = Math.PI / 2; prop.position.z = 56; g.add(prop);
    g.add(at(box(9.5, 0.3, 70, dk), 0, 5.3, 0));
    return g;
  };

  G.buildMissile = function () {
    const g = new T.Group();
    const mat = std(0xdfe3e6, 0.5, 0.4);
    g.add(fus([[-2.6, 0], [-2.0, 0.16], [2.4, 0.16], [2.6, 0.1]], 1, 1, mat, 10));
    for (let i = 0; i < 2; i++) { const f = box(0.03, 1.0, 0.7, mat); f.position.z = 2.1; f.rotation.z = i * Math.PI / 2; g.add(f); }
    return g;
  };
})();
