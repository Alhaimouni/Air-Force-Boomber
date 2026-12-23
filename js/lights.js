// The lights on the player's aircraft: position lights, anti-collision lights, landing lamps, formation strips, logo and wing lights.
//  - every lamp is found by casting a ray at the finished skin, and hangs on the part it touches (a rudder, a swing wing), so it moves with it
//  - lenses are one mesh and halos one set of points for each part; what the lamps throw on the skin is worked out in the skin's own shader,
//    and only while a lamp is lit in the dark
// Traffic keeps its simple marker lights (models.js).
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, K = G.AF, clamp = G.clamp, S0 = G.WX.S0;
  const NAV = 0, STROBE = 1, BEACON = 2, GEAR = 3, LAND = 4, FORM = 5, LOGO = 6, MAXL = 12;
  const RED = [1, 0.03, 0.015], GREEN = [0.02, 1, 0.16], WHITE = [1, 0.96, 0.88], WARM = [1, 0.9, 0.7], STRIP = [0.42, 1, 0.3];

  // What each type carries. Lengths in metres, model axes (nose at -z).
  // tail: height at which the white rear light sits, or 'fin' for the trailing edge of the fin; top/belly: z of the red beacons; tipS/finS/tailS: white strobes;
  // strips: glowing formation strips [z, y, length] on the body sides, fin: how far down the fin, tip: on the wing tips; dbl: strobes flash twice
  const TYPES = {
    f16: { tail: 0.62, finS: true, intake: [-2.6, -0.55], white: [-1.2, 0.2], floods: [0.75, 0.9, 4.2] },
    a320: { tail: 1.2, top: -3, belly: -1, tipS: true, tailS: true, dbl: true, logo: [2.6, 15.6], scan: [-0.3, -6.6], land: [[2.75, -2.4]] },
    beluga: { tail: 2.4, top: -8, belly: -4, tipS: true, tailS: true, dbl: true, logo: [3.6, 27.6], scan: [-0.6, -11.5], land: [[3.6, -5.4]] },
    su27: { tail: 'fin' },
    mig29: { tail: 'fin' },
    a10: { tail: 0, tipS: true, tailS: true, strips: [[-6.0, 0.05, 1.0], [5.6, 0.25, 0.9]], fin: 0.5, tip: true },
    f35: { tail: 'fin', finS: true, strips: [[-5.9, 0.0, 0.8], [-1.6, 0.35, 0.7]], fin: 0.45, tip: true },
    f22: { tail: 'fin', finS: true, strips: [[-7.0, 0.1, 0.9], [-2.2, 0.4, 0.9]], fin: 0.45, tip: true },
    su57: { tail: 'fin', top: 0.5, belly: 0 },
    rafale: { tail: 'fin', finS: true, strips: [[-5.6, 0.0, 0.8], [1.6, 0.4, 0.9]], fin: 0.42, tip: true },
    typhoon: { tail: 'fin', finS: true, belly: 0, strips: [[-6.1, 0.1, 0.9], [2.0, 0.4, 0.9]], fin: 0.42, tip: true },
    j20: { tail: 'fin', finS: true, strips: [[-7.9, 0.1, 0.9], [-1.0, 0.4, 0.9]], fin: 0.4, tip: true },
    b52: { tail: 0.8, top: -3, belly: 2 },
    b1: { tail: 0.7, finS: true, top: -5, belly: -6 },
    tu160: { tail: 'aft', top: -6, belly: -8, land: [[0.9, -19.5]] },
    b2: { tail: 'aft', top: 1, belly: 1 },
    sr71: { tail: 'aft', top: 1.5, belly: -2 },
    an225: { tail: 2.6, top: -7, belly: -9, land: [[1.5, -39.4]], scan: [0.8, -20] }
  };

  // ---------- shared numbers and materials: only one detailed aircraft is ever on show
  const U = { uLv: { value: new Float32Array(8) }, uNt: { value: 0 }, uDay: { value: 1 }, uLn: { value: 0 }, uLo: { value: new V3() }, uLp: { value: Array.from({ length: MAXL }, () => new V3()) }, uLc: { value: Array.from({ length: MAXL }, () => new V3()) }, uLa: { value: Array.from({ length: MAXL }, () => new T.Vector4()) }, px: { value: 1 }, foc: { value: 900 } };
  const lensMat = new T.ShaderMaterial({ side: T.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uLv: U.uLv, uNt: U.uNt, uDay: U.uDay },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 col; attribute vec3 base; attribute float grp; uniform float uLv[8]; uniform float uNt; uniform float uDay; varying vec3 vC;
      void main(){ int g = int(grp + 0.5); vC = base * uDay + col * uLv[g] * (g == ${FORM} ? mix(0.12, 0.6, uNt) : mix(1.2, 5.0, uNt)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vC; void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(vC, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  // the halo round a lamp. aim: where it points and how wide it shines (cosine of the half angle; -2 = all round)
  const glowMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending, uniforms: { uLv: U.uLv, uNt: U.uNt, px: U.px, foc: U.foc, uWx: G.WX.u, uWxT: G.WX.t },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 col; attribute float grp; attribute vec4 aim; attribute float size; uniform float uLv[8]; uniform float uNt; uniform float px; uniform float foc; varying vec3 vC; varying float vK;
      void main(){ vK = int(grp + 0.5) == ${FORM} ? 0.0 : 1.5; vec4 mv = modelViewMatrix * vec4(position, 1.0); float d = length(mv.xyz), on = uLv[int(grp + 0.5)];
        if (aim.w > -1.5) { float c = dot(normalize(normalMatrix * aim.xyz), -mv.xyz / d); on *= smoothstep(aim.w - 0.18, aim.w + 0.18, c); if (int(grp + 0.5) == ${GEAR} || int(grp + 0.5) == ${LAND}) on *= 0.25 + 1.6 * pow(max(c, 0.0), 24.0); }
        float s = foc * size / d, w = clamp(s, 2.0 * px, 220.0 * px), f = min(1.0, pow(s / w, 0.6) * 2.0); if (uWx[0].x > 0.5) f *= 1.0 - wxGet(mat3(modelMatrix) * position + modelMatrix[3].xyz - cameraPosition).y;
        vC = col * on * f * mix(0.35, 2.2, uNt); mv.xyz *= 1.0 - min(0.5, size * 0.45 / d); gl_PointSize = w; gl_Position = projectionMatrix * mv; if (on * f < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vC; varying float vK; void main(){
        #include <logdepthbuf_fragment>
        vec2 q = gl_PointCoord - 0.5; float r = dot(q, q) * 4.0; if (r > 1.0) discard; float e = 1.0 - r; gl_FragColor = vec4(vC * e * e * e * (0.13 + vK * exp(-r * 38.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });

  // lamps shining on the skin round them
  function lit(mat) {
    if (mat.userData.lit) return; mat.userData.lit = true; const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    mat.onBeforeCompile = function (sh, r) {
      if (before) before.call(this, sh, r); ['uLn', 'uLo', 'uLp', 'uLc', 'uLa'].forEach((k) => { sh.uniforms[k] = U[k]; });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLw; uniform vec3 uLo;').replace('#include <project_vertex>', '#include <project_vertex>\nvLw = (modelMatrix * vec4(transformed, 1.0)).xyz - uLo;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLw; uniform int uLn; uniform vec3 uLp[${MAXL}]; uniform vec3 uLc[${MAXL}]; uniform vec4 uLa[${MAXL}];`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (uLn > 0) { vec3 nW = inverseTransformDirection(normal, viewMatrix), sp = vec3(0.0); for (int i = 0; i < ${MAXL}; i++) { if (i >= uLn) break; vec3 q = uLp[i] - vLw; float d2 = dot(q, q); sp += uLc[i] * smoothstep(uLa[i].w - 0.25, uLa[i].w + 0.25, dot(uLa[i].xyz, -q) / sqrt(d2 + 0.0001)) * max(0.0, dot(nW, q)) / ((d2 + 0.02) * sqrt(d2 + 0.02)); } totalEmissiveRadiance += diffuseColor.rgb * min(sp, vec3(6.0)); }`);
    };
    mat.customProgramCacheKey = () => key + '|lit'; mat.needsUpdate = true;
  }

  // ---------- fitting the lamps to a finished model
  const RC = new T.Raycaster(), _m = new T.Matrix4(), _n = new T.Matrix3(), _v = new V3(), _w = new V3();
  function mount(m, spec) {
    const ty = TYPES[spec.id], ud = m.userData; if (!ty) return; m.updateMatrixWorld(true);
    const solid = [], pivots = new Set((ud.surf || []).map((s) => s.pivot)), off = [ud.cockpit, ud.fp, ud.gear].concat(ud.stores || [], ud.flames || []).filter(Boolean);
    (function walk(o) { if (off.indexOf(o) >= 0) return; if (o.isMesh && o.visible && !o.material.transparent) solid.push(o); o.children.forEach(walk); })(m);
    const hostOf = (o) => { while (o && o !== m && !pivots.has(o)) o = o.parent; return o || m; }, hosts = new Map();
    const H = (h) => { let e = hosts.get(h); if (!e) hosts.set(h, e = { inv: new T.Matrix4().copy(h.matrixWorld).invert(), p: [], c: [], b: [], g: [], gp: [], gc: [], gg: [], ga: [], gs: [] }); return e; };
    const cast = (o, d, list) => { RC.set(o, d); RC.near = 0; RC.far = 500; const h = RC.intersectObjects(list || solid, false)[0]; if (!h) return null; const n = h.face.normal.clone().applyMatrix3(_n.getNormalMatrix(h.object.matrixWorld)).normalize(); if (n.dot(d) > 0) n.negate(); return { p: h.point.clone(), n, host: hostOf(h.object) }; };
    const ray = (x, y, z, dx, dy, dz, list) => cast(new V3(x, y, z), new V3(dx, dy, dz), list);
    const over = (x, z) => ray(x, 90, z, 0, -1, 0), under = (x, z) => ray(x, -90, z, 0, 1, 0), side = (sd, y, z) => ray(sd * 90, y, z, -sd, 0, 0), behind = (x, y) => ray(x, y, 200, 0, 0, -1);
    const tri = (e, a, col, base, grp) => { _v.copy(a).applyMatrix4(e.inv); e.p.push(_v.x, _v.y, _v.z); e.c.push(col[0], col[1], col[2]); e.b.push(base[0], base[1], base[2]); e.g.push(grp); };
    const k = clamp(spec.span / 12, 0.85, 2.2), ball = new T.SphereGeometry(1, 10, 6).toNonIndexed().attributes.position, spill = ud.lampSpill = [];
    const glow = (h, p, col, grp, aim, size) => { const e = H(h); _v.copy(p).applyMatrix4(e.inv); e.gp.push(_v.x, _v.y, _v.z); e.gc.push(col[0], col[1], col[2]); e.gg.push(grp); const a = _w.set(aim[0], aim[1], aim[2]).transformDirection(e.inv); e.ga.push(a.x, a.y, a.z, aim[3]); e.gs.push(size); };
    // one lamp: a lens on the skin, its halo and the light it throws. pow: strength on the skin, out: how far the light source stands off
    const lamp = (hit, col, grp, o) => {
      if (!hit) { console.error('light: nothing there', spec.id, grp); return; } o = o || {}; const r = (o.r || 0.045) * k, e = H(hit.host), base = col === RED || col === GREEN ? col.map((c) => 0.05 + c * 0.16) : [0.4, 0.41, 0.42];
      if (!o.noLens) for (let i = 0; i < ball.count; i++) { _w.set(ball.getX(i) * r, ball.getY(i) * r * 0.8, ball.getZ(i) * r * (o.long || 1)).add(hit.p); tri(e, _w, col, base, grp); }
      const c = hit.p.clone().addScaledVector(hit.n, r * 0.6); if (!o.noGlow) glow(hit.host, c, col, grp, o.aim || [0, 0, 1, -2], (o.size || 1.0) * k);
      if (o.pow) spill.push({ host: hit.host, p: hit.p.clone().addScaledVector(hit.n, o.out || 0.16 * k).applyMatrix4(e.inv), c: new V3(col[0], col[1], col[2]).multiplyScalar(o.pow * k), a: o.beam ? new V3(o.beam[0], o.beam[1], o.beam[2]).transformDirection(e.inv) : null, w: o.beam ? o.beam[3] : -2, grp });
    };
    // a glowing strip that follows the skin between two points, seen from direction d
    const strip = (a, b, d, w) => {
      const N = 6, q = []; for (let i = 0; i <= N; i++) { const h = cast(a.clone().lerp(b, i / N).addScaledVector(d, -60), d); if (!h) { console.error('light: strip misses', spec.id, a.toArray(), i); return; } q.push(h); }
      const host = q[N >> 1].host, e = H(host), al = q[N].p.clone().sub(q[0].p).normalize(), L = q.map((h) => { const u = al.clone().cross(h.n).normalize().multiplyScalar(w / 2), c = h.p.clone().addScaledVector(h.n, 0.012); return [c.clone().sub(u), c.clone().add(u)]; });
      for (let i = 0; i < N; i++) [L[i][0], L[i][1], L[i + 1][0], L[i][1], L[i + 1][1], L[i + 1][0]].forEach((p) => tri(e, p, STRIP, [0.38, 0.42, 0.3], FORM));
      for (let i = 1; i < N; i += 2) glow(host, q[i].p.clone().addScaledVector(q[i].n, 0.03), STRIP.map((c) => c * 0.35), FORM, [q[i].n.x, q[i].n.y, q[i].n.z, 0.1], a.distanceTo(b) * 0.9);
    };

    const tip = ud.tipAt, sds = [1, -1];
    // position lights: red on the left, green on the right, each shining from dead ahead to just behind the wing
    sds.forEach((sd) => {
      const h = over(sd * (tip.x - 0.12), tip.z) || over(sd * (tip.x - 0.3), tip.z), host = h ? h.host : m, col = sd > 0 ? GREEN : RED, at = { p: new V3(sd * tip.x, h ? Math.max(tip.y, h.p.y) : tip.y, tip.z), n: new V3(sd * 0.5, 0.86, 0).normalize(), host };
      lamp(at, col, NAV, { r: 0.05, long: 1.8, pow: 0.07, out: 0.14 * k, aim: [sd * 0.82, 0, -0.57, 0.42] });
      if (ty.tipS) lamp({ p: at.p.clone().add(new V3(0, 0, 0.32 * k)), n: at.n, host }, WHITE, STROBE, { r: 0.04, size: 1.7, pow: 0.5, out: 0.2 * k });
      if (ty.intake) lamp(side(sd, ty.intake[1], ty.intake[0]), col, NAV, { r: 0.04, size: 0.8, pow: 0.03, aim: [sd, 0, -0.2, 0.2] });
    });
    // the top of the fin (or of the right-hand one)
    let top = null; solid.forEach((o) => { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (_v.z < 0 || _v.x < -0.2) continue; if (!top || _v.y > top.y + 0.02) top = { y: _v.y, x0: _v.x, x1: _v.x, z0: _v.z, z1: _v.z }; else if (_v.y > top.y - 0.03) { top.x0 = Math.min(top.x0, _v.x); top.x1 = Math.max(top.x1, _v.x); top.z0 = Math.min(top.z0, _v.z); top.z1 = Math.max(top.z1, _v.z); } } });
    const fx = (top.x0 + top.x1) / 2, twin = fx > 0.4, fins = twin ? sds : [1];
    if (ty.finS) fins.forEach((sd) => { const h = over(sd * fx, (top.z0 + top.z1) / 2); lamp(h, WHITE, STROBE, { r: 0.05, size: 1.7, pow: 0.35, out: 0.2 }); });
    // the white light at the back
    let rear = null;
    if (ty.tail === 'fin') { for (let y = top.y - 0.12; y > top.y - 0.9 && !rear; y -= 0.08) for (let i = 0; i < 9 && !rear; i++) { const h = behind(fx - i * 0.06, y); if (h && h.p.z > top.z1 - 1.2) rear = h; } }
    else if (ty.tail === 'aft') { for (let y = -1.2; y < 4; y += 0.08) { const h = behind(0, y); if (h && h.p.z > 0 && (!rear || h.p.z > rear.p.z + 0.01)) rear = h; } }
    else rear = behind(0, ty.tail);
    lamp(rear, WHITE, NAV, { r: 0.045, pow: 0.05, aim: [0, 0, 1, 0.34] }); if (ty.tailS) lamp({ p: rear.p.clone().add(new V3(0, -0.16 * k, -0.02)), n: rear.n, host: rear.host }, WHITE, STROBE, { r: 0.04, size: 1.6 });
    // red anti-collision beacons on the spine and the belly
    if (ty.top != null) lamp(over(0, ty.top), RED, BEACON, { r: 0.075, size: 1.9, pow: 0.4, out: 0.26 * k }); if (ty.belly != null) lamp(under(0, ty.belly), RED, BEACON, { r: 0.075, size: 1.9, pow: 0.4, out: 0.26 * k });
    // landing lamps: those in the wing roots or the nose, and those on the nose leg
    (ty.land || []).forEach((q) => sds.forEach((sd) => lamp(under(sd * q[0], q[1]), WARM, LAND, { r: 0.09, size: 2.4, aim: [0, -0.06, -1, 0.3] })));
    if (ud.gear && ud.lampMat) ud.gear.traverse((o) => { if (o.isMesh && o.material === ud.lampMat && !o.userData.lampSeen) { const P = o.geometry.attributes.position, done = []; for (let i = 0; i < P.count; i++) { _v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const e = done.find((q) => q.c.distanceTo(_v) < 0.6 * Math.max(0.12, ud.legs[0].r * 0.4)); if (e) { e.s.add(_v); e.n++; } else done.push({ c: _v.clone(), s: _v.clone(), n: 1 }); } done.forEach((q) => glow(m, q.s.multiplyScalar(1 / q.n), WARM, GEAR, [0, -0.05, -1, 0.3], 1.7 * k)); } });
    // formation lights
    const wS = 0.075 * Math.min(k, 1.3);
    (ty.strips || []).forEach((q) => sds.forEach((sd) => strip(new V3(sd * 2, q[1], q[0] - q[2] / 2), new V3(sd * 2, q[1], q[0] + q[2] / 2), new V3(-sd, 0, 0), wS)));
    if (ty.fin != null) { // find how long the fin is at that height
      const body = over(0, (top.z0 + top.z1) / 2 - 1), yb = twin ? (tip.y + 0.3) : Math.min(top.y - 1, body && body.p.y < top.y - 1 ? body.p.y : top.y * 0.4), y = top.y - (top.y - yb) * ty.fin; let a = null, b = null;
      for (let z = top.z1 + 0.6; z > top.z0 - 4; z -= 0.1) { const h = side(1, y, z); if (h && Math.abs(h.n.x) > 0.5 && h.p.x > fx - 1.6 && h.p.x < fx + 0.5) { if (b == null) b = z; a = z; } else if (b != null) break; }
      if (b != null) { const L = b - a, zc = a + L * 0.42, l = Math.min(1.1, L * 0.4); fins.forEach((sd) => { strip(new V3(sd * 2, y, zc - l / 2), new V3(sd * 2, y, zc + l / 2), new V3(-sd, 0, 0), wS); }); if (!twin) strip(new V3(-2, y, zc - l / 2), new V3(-2, y, zc + l / 2), new V3(1, 0, 0), wS); } else console.error('light: no fin', spec.id);
    }
    if (ty.tip) sds.forEach((sd) => { // on the wing tips, above and below
      let x = tip.x - 0.28, a = null, b = null; for (let z = tip.z - 3; z < tip.z + 3; z += 0.08) { const h = over(sd * x, z); if (h && Math.abs(h.p.y - tip.y) < 0.35) { if (a == null) a = z; b = z; } } if (a == null || b - a < 0.4) { console.error('light: no tip', spec.id); return; }
      const c = (a + b) / 2, l = Math.min(0.8, (b - a) * 0.6); [1, -1].forEach((u) => strip(new V3(sd * x, tip.y, c - l / 2), new V3(sd * x, tip.y, c + l / 2), new V3(0, -u, 0), wS)); });
    if (ty.white) { lamp(over(0, ty.white[1]), WHITE, FORM, { r: 0.05, long: 1.8, size: 0.7, pow: 0.05 }); lamp(under(0, ty.white[0]), WHITE, FORM, { r: 0.05, long: 1.8, size: 0.7, pow: 0.05 }); }
    if (ty.floods) sds.forEach((sd) => { const h = over(sd * ty.floods[0], ty.floods[2]); lamp(h, WHITE, FORM, { r: 0.035, size: 0.4, pow: 0.7, out: 0.2, beam: [-sd * 0.62, 0.78, 0.1, 0.5] }); });
    // logo lamps in the tailplane shining on the fin, and the lamps that show the crew the leading edge and the intakes
    if (ty.logo) sds.forEach((sd) => lamp(over(sd * ty.logo[0], ty.logo[1]), WARM, LOGO, { r: 0.05, size: 0.5, pow: 6, out: 0.3, beam: [-sd * 0.6, 0.8, 0, 0.45] }));
    if (ty.scan) sds.forEach((sd) => lamp(side(sd, ty.scan[0], ty.scan[1]), WARM, LOGO, { r: 0.05, size: 0.6, pow: 6, out: 0.4, beam: [sd * 0.62, 0, 0.78, 0.6], aim: [sd * 0.7, 0, 0.7, 0.2] }));

    hosts.forEach((e, h) => {
      const add = (o) => { o.raycast = () => {}; o.matrixAutoUpdate = false; h.add(o); };
      if (e.p.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(e.p, 3)); g.setAttribute('col', new T.Float32BufferAttribute(e.c, 3)); g.setAttribute('base', new T.Float32BufferAttribute(e.b, 3)); g.setAttribute('grp', new T.Float32BufferAttribute(e.g, 1)); add(new T.Mesh(g, lensMat)); }
      if (e.gp.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(e.gp, 3)); g.setAttribute('col', new T.Float32BufferAttribute(e.gc, 3)); g.setAttribute('grp', new T.Float32BufferAttribute(e.gg, 1)); g.setAttribute('aim', new T.Float32BufferAttribute(e.ga, 4)); g.setAttribute('size', new T.Float32BufferAttribute(e.gs, 1)); const p = new T.Points(g, glowMat); p.frustumCulled = false; p.renderOrder = 4; add(p); }
    });
    const shared = new Set(Object.values(K.M)); solid.forEach((o) => { const q = o.material; if (q.isMeshStandardMaterial && !shared.has(q)) lit(q); }); m.traverse((o) => { if (o.isMesh && o.material.userData.decal) lit(o.material); });
    ud.lamps = { dbl: !!ty.dbl, fixed: !!ty.land, fx: ty.strips || ty.white ? 'Formation lights' : ty.logo ? 'Logo and wing lights' : ty.scan ? 'Wing lights' : null, ac: !!(ty.tipS || ty.finS || ty.top != null) };
  }

  // ---------- once a frame. sw: the switches; night: 0 day to 1 night; day: level of daylight on a lens; gear: 0 up to 1 down
  const puff = (t, c, w) => Math.exp(-Math.pow((t - c) / w, 2));
  function frame(m, sw, t, night, day, gear, h, fov) {
    const ud = m.userData, L = ud.lamps; if (!L) return; const v = U.uLv.value, on = sw.on, s = t % 1.2;
    v[NAV] = on && sw.nav ? 1 : 0; v[STROBE] = on && sw.ac && (s < 0.07 || (L.dbl && s > 0.17 && s < 0.24)) ? 1 : 0; v[BEACON] = on && sw.ac ? puff((t + 0.6) % 1.1, 0.4, 0.11) : 0;
    v[LAND] = on && sw.land ? 1 : 0; v[GEAR] = v[LAND] && gear > 0.97 ? 1 : 0; v[FORM] = v[LOGO] = on && sw.fx ? 1 : 0;
    if (ud.lampMat) { const b = 1 + 3 * night; if (v[GEAR]) ud.lampMat.color.setRGB(b, 0.92 * b, 0.68 * b); else ud.lampMat.color.setHex(0x30343a); }
    U.uNt.value = night; U.uDay.value = day; U.px.value = Math.max(0.7, h / 1080); U.foc.value = h / (2 * Math.tan(fov * 0.008727));
    let n = 0; if (night > 0.02) { m.updateMatrixWorld(); const o = U.uLo.value.setFromMatrixPosition(m.matrixWorld); ud.lampSpill.forEach((q) => { const k = v[q.grp] * night; if (k < 0.01 || n >= MAXL) return; U.uLp.value[n].copy(q.p).applyMatrix4(q.host.matrixWorld).sub(o); const a = U.uLa.value[n]; if (q.a) _v.copy(q.a).transformDirection(q.host.matrixWorld); else _v.set(0, 0, 0); a.set(_v.x, _v.y, _v.z, q.w); U.uLc.value[n++].copy(q.c).multiplyScalar(k); }); } U.uLn.value = n;
  }

  // ---------- the switches: L is the master, 1 to 4 one kind each
  const SW = { Digit1: ['nav', 'Navigation lights'], Digit2: ['ac', 'Beacon and strobe lights'], Digit3: ['land', 'Landing lights'], Digit4: ['fx', ''] };
  const fresh = () => ({ on: true, nav: true, ac: true, land: true, fx: true });
  // returns what to tell the pilot, or null if the key is not a light switch
  function press(code, sw, m, gear) {
    const L = m.userData.lamps, q = SW[code]; if (code !== 'KeyL' && !q) return null; if (!L) return 'This one carries no lights';
    if (!q) { sw.on = !sw.on; if (sw.on && !sw.nav && !sw.ac && !sw.land && !sw.fx) Object.assign(sw, fresh()); return 'All lights ' + (sw.on ? 'on' : 'off'); }
    const name = q[1] || L.fx; if (!name) return 'This aircraft has no formation or logo lights'; if (q[0] === 'ac' && !L.ac) return 'This aircraft has no beacon or strobe lights';
    if (!sw.on) { sw.nav = sw.ac = sw.land = sw.fx = false; sw.on = true; } // from dark, only the one asked for comes on
    sw[q[0]] = !sw[q[0]]; return name + (sw[q[0]] ? ' on' : ' off') + (q[0] === 'land' && sw.land && !L.fixed && gear < 0.97 ? ': they shine once the gear is down' : '');
  }
  G.Lights = { mount, frame, press, fresh };
})();
