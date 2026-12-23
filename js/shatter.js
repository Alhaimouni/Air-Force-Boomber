// Things that break: glass shards falling from facades, and aircraft coming apart in the air or on impact.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, G0 = 9.81;

  // ---------- glass. Every shard's whole flight is a closed-form function of time evaluated on the GPU, so thousands of them
  // cost nothing on the CPU after the moment they break loose. Each one tumbles, catches the sun, and settles on the ground.
  const DRAG = 0.55;
  class Glass {
    constructor(scene, n) {
      this.n = n; this.next = 0; this.until = 0; this.now = 0; this.lo = n; this.hi = -1;
      const g = this.geo = new T.InstancedBufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([-0.5, -0.42, 0, 0.55, -0.5, 0, 0.4, 0.5, 0, -0.5, -0.42, 0, 0.4, 0.5, 0, -0.34, 0.3, 0], 3));
      const at = (nm, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(nm, a); return a; };
      this.O = at('iO', 4); this.V = at('iV', 4); this.S = at('iS', 4); this.C = at('iC', 3); this.O.array.fill(-1e6); g.instanceCount = n;
      this.mat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, side: T.DoubleSide, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: { now: { value: 0 }, px: { value: 0.001 }, sun: { value: G.SUN }, uWx: G.WX.u },
        vertexShader: `#include <common>
          #include <logdepthbuf_pars_vertex>
          attribute vec4 iO; attribute vec4 iV; attribute vec4 iS; attribute vec3 iC; uniform float now; uniform float px;
          varying vec3 vN; varying vec3 vW; varying vec3 vCol; varying float vA;
          void main(){
            float t = now - iO.w, tl = iV.w, life = iS.w; vCol = iC; vA = 0.0; vN = vec3(0.0, 1.0, 0.0); vW = vec3(0.0);
            if (t < 0.0 || t > life || iS.x <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
            float tf = min(t, tl), e = (1.0 - exp(-${DRAG.toFixed(2)} * tf)) / ${DRAG.toFixed(2)};
            vec3 p = iO.xyz + iV.xyz * e; p.y -= ${(G0 / DRAG).toFixed(4)} * (tf - e);
            float sd = iS.y; p.xz += vec2(sin(tf * 2.3 + sd * 40.0), cos(tf * 1.9 + sd * 23.0)) * min(tf, 1.5) * 0.35;
            float landed = step(tl, t); p.y = max(p.y, iS.z + 0.06 + sd * 0.05);
            vec3 ax = normalize(vec3(sin(sd * 91.0), cos(sd * 57.0), sin(sd * 33.0 + 1.0))); float a = sd * 50.0 + tf * (5.0 + 9.0 * fract(sd * 17.0));
            if (landed > 0.5) { ax = vec3(1.0, 0.0, 0.0); a = 1.5708 + (fract(sd * 71.0) - 0.5) * 0.35; }
            float s = max(iS.x, length(p - cameraPosition) * px * 1.5);
            vec3 q = position * s * vec3(1.0, 0.6 + 0.8 * fract(sd * 13.0), 1.0), nn = vec3(0.0, 0.0, 1.0); float sa = sin(a), ca = cos(a);
            if (landed > 0.5) { float yw = sd * 60.0; q.xy = mat2(cos(yw), sin(yw), -sin(yw), cos(yw)) * q.xy; }
            q = q * ca + cross(ax, q) * sa + ax * dot(ax, q) * (1.0 - ca); vN = nn * ca + cross(ax, nn) * sa + ax * dot(ax, nn) * (1.0 - ca);
            vW = p + q; vA = min(1.0, (life - t) * 0.5); vec4 mv = viewMatrix * vec4(vW, 1.0); gl_Position = projectionMatrix * mv;
            #include <logdepthbuf_vertex>
          }`,
        fragmentShader: `#include <common>
          #include <logdepthbuf_pars_fragment>
          uniform vec3 sun; varying vec3 vN; varying vec3 vW; varying vec3 vCol; varying float vA;
          void main(){
            #include <logdepthbuf_fragment>
            vec3 v = normalize(vW - cameraPosition), n = normalize(vN); if (dot(n, v) > 0.0) n = -n;
            vec3 r = reflect(v, n); float f = 0.12 + 0.88 * pow(1.0 - abs(dot(n, v)), 4.0);
            vec3 lk = uWx[${G.WX.S0 + 4}].rgb, sky = uWx[${G.WX.S0 + 3}].rgb * (r.y > 0.0 ? mix(vec3(0.55, 0.7, 0.88), vec3(0.12, 0.27, 0.6), pow(r.y, 0.5)) : vec3(0.1, 0.1, 0.095));
            float gl = pow(max(dot(r, sun), 0.0), 220.0);
            vec3 c = sky * (0.2 + f) + (vCol * 0.5 + vec3(0.05, 0.09, 0.09)) * 0.7 * uWx[${G.WX.S0 + 3}].rgb + lk * vec3(1.0, 0.93, 0.8) * gl * 16.0;
            float a = clamp(0.38 + f * 0.6 + gl, 0.0, 1.0) * vA;
            gl_FragColor = vec4(c * a, a);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`
      });
      this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; scene.add(this.mesh);
    }
    // gy: height of the ground below; delay: seconds before it lets go
    spawn(x, y, z, vx, vy, vz, size, gy, col, delay, life) {
      const i = this.next; this.next = (i + 1) % this.n; const O = this.O.array, V = this.V.array, S = this.S.array, C = this.C.array;
      let a = 0, b = 60; const h = y - gy, k = DRAG; // time of landing, by bisection
      for (let j = 0; j < 14; j++) { const t = (a + b) / 2, e = (1 - Math.exp(-k * t)) / k; if (h + vy * e - G0 / k * (t - e) > 0) a = t; else b = t; }
      const t0 = this.now + (delay || 0), L = b + (life || 9) * (0.6 + Math.random() * 0.8);
      O[i * 4] = x; O[i * 4 + 1] = y; O[i * 4 + 2] = z; O[i * 4 + 3] = t0; V[i * 4] = vx; V[i * 4 + 1] = vy; V[i * 4 + 2] = vz; V[i * 4 + 3] = b;
      S[i * 4] = size; S[i * 4 + 1] = Math.random(); S[i * 4 + 2] = gy; S[i * 4 + 3] = L; C[i * 3] = col[0]; C[i * 3 + 1] = col[1]; C[i * 3 + 2] = col[2];
      if (t0 + L > this.until) this.until = t0 + L; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i;
    }
    update(dt, px) {
      this.now += dt; this.mesh.visible = this.now < this.until; this.mat.uniforms.now.value = this.now; this.mat.uniforms.px.value = px;
      if (this.hi >= 0) { [this.O, this.V, this.S, this.C].forEach((a) => { a.clearUpdateRanges(); a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize); a.needsUpdate = true; }); this.lo = this.n; this.hi = -1; }
      if (this.now > 3000 && !this.mesh.visible) { this.now = 0; this.until = 0; this.O.array.fill(-1e6); this.lo = 0; this.hi = this.n - 1; } // keep the clock small enough for float precision
    }
  }
  G.Glass = Glass;

  // ---------- wreckage: cut the aircraft's own model into pieces and let them fly
  const _m = new T.Matrix4(), _n = new T.Matrix3(), _v = new T.Vector3(), _w = new T.Vector3(), _q = new T.Quaternion();
  const REG = 8; // outer/inner left, outer/inner right, nose, centre, tail, fin
  function cut(model, span, len) {
    model.updateMatrixWorld(true); const inv = new T.Matrix4().copy(model.matrixWorld).invert(), bins = new Map(), ck = model.userData.cockpit, fp = model.userData.fp, fl = new Set(model.userData.flames || []);
    const bb = [1e9, -1e9]; model.traverse((o) => { if (o.isMesh && o.geometry.attributes.position && !fl.has(o)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; if (o.parent === model) { bb[0] = Math.min(bb[0], b.min.z); bb[1] = Math.max(bb[1], b.max.z); } } });
    const zc = bb[1] > bb[0] ? (bb[0] + bb[1]) / 2 : 0;
    const walk = (o) => {
      if (o === ck || o === fp || fl.has(o) || (!o.visible && o !== model && o !== model.userData.core)) return;
      const mt = o.material;
      if (o.isMesh && mt && !Array.isArray(mt) && mt.visible && mt.blending !== T.AdditiveBlending && (o.layers.mask & 9) && o.geometry.attributes.position && o.geometry.attributes.normal && !o.isInstancedMesh) {
        const geo = o.geometry, ix = geo.index, A = geo.attributes, cnt = ix ? ix.count : A.position.count, names = Object.keys(A).filter((k) => A[k].isBufferAttribute); _m.multiplyMatrices(inv, o.matrixWorld); _n.getNormalMatrix(_m);
        const key0 = mt.uuid + '|' + names.sort().join();
        for (let i = 0; i + 2 < cnt; i += 3) {
          const id = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); _w.set(0, 0, 0); const P = [];
          for (let k = 0; k < 3; k++) { _v.fromBufferAttribute(A.position, id[k]).applyMatrix4(_m); P.push(_v.x, _v.y, _v.z); _w.addScaledVector(_v, 1 / 3); }
          const ax = Math.abs(_w.x) / span, z = (_w.z - zc) / len, r = ax > 0.33 ? (_w.x < 0 ? 0 : 2) : ax > 0.13 ? (_w.x < 0 ? 1 : 3) : z < -0.2 ? 4 : z < 0.14 ? 5 : _w.y > len * 0.1 ? 7 : 6;
          const k2 = r + '|' + key0; let e = bins.get(k2); if (!e) { e = { r, mt, names, a: {}, sz: {}, nm: {} }; names.forEach((q) => { e.a[q] = []; e.sz[q] = A[q].itemSize; }); bins.set(k2, e); }
          for (let k = 0; k < 3; k++) names.forEach((q) => { if (q === 'position') e.a[q].push(P[k * 3], P[k * 3 + 1], P[k * 3 + 2]); else if (q === 'normal') { _v.fromBufferAttribute(A.normal, id[k]).applyMatrix3(_n).normalize(); e.a[q].push(_v.x, _v.y, _v.z); }
            else { const a = A[q]; e.a[q].push(a.getX(id[k])); if (a.itemSize > 1) e.a[q].push(a.getY(id[k])); if (a.itemSize > 2) e.a[q].push(a.getZ(id[k])); if (a.itemSize > 3) e.a[q].push(a.getW(id[k])); } });
        }
      }
      o.children.forEach(walk);
    };
    walk(model);
    const out = [];
    for (let r = 0; r < REG; r++) {
      const es = [...bins.values()].filter((e) => e.r === r); let n = 0, x = 0, y = 0, z = 0; es.forEach((e) => { const p = e.a.position; for (let i = 0; i < p.length; i += 3) { x += p[i]; y += p[i + 1]; z += p[i + 2]; n++; } }); if (n < 12) continue;
      x /= n; y /= n; z /= n; const g = new T.Group(); let rad = 0;
      es.forEach((e) => { const p = e.a.position; for (let i = 0; i < p.length; i += 3) { p[i] -= x; p[i + 1] -= y; p[i + 2] -= z; rad = Math.max(rad, Math.hypot(p[i], p[i + 1], p[i + 2])); }
        const geo = new T.BufferGeometry(); e.names.forEach((q) => geo.setAttribute(q, new T.Float32BufferAttribute(e.a[q], e.sz[q]))); const m = new T.Mesh(geo, e.mt); m.castShadow = true; m.receiveShadow = true; g.add(m); });
      out.push({ g, off: new T.Vector3(x, y, z), rad, r });
    }
    return out;
  }

  class Wreck {
    constructor(scene) { this.scene = scene; this.parts = []; }
    clear() { this.parts.forEach((p) => this._drop(p)); this.parts.length = 0; }
    _drop(p) { this.scene.remove(p.g); p.g.children.forEach((m) => m.geometry.dispose()); }
    // keep: share of the flight speed the pieces carry on with; burst: how hard they are thrown apart; up: extra lift
    spawn(model, span, len, vel, keep, burst, up) {
      let ps; try { ps = cut(model, span, Math.max(len, 4)); } catch (e) { return null; }
      while (this.parts.length > 24) this._drop(this.parts.shift());
      let main = null;
      ps.forEach((p) => {
        p.pos = p.off.clone().applyQuaternion(model.quaternion).add(model.position); p.q = model.quaternion.clone(); _v.copy(p.pos).sub(model.position).normalize();
        const k = keep * (0.75 + Math.random() * 0.4); p.v = new T.Vector3(vel.x * k, vel.y * k, vel.z * k).addScaledVector(_v, burst * (0.5 + Math.random() * 0.7)); p.v.x += (Math.random() - 0.5) * burst * 0.7; p.v.z += (Math.random() - 0.5) * burst * 0.7; p.v.y += (up || 0) * (0.4 + Math.random());
        const s = 5.5 / Math.sqrt(Math.max(1, p.rad * 0.35)); p.w = new T.Vector3((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s); p.t = 0; p.rest = false; p.fire = 0.55 + Math.random() * 0.45; p.acc = 0; p.hits = 0;
        p.g.position.copy(p.pos); p.g.quaternion.copy(p.q); this.scene.add(p.g); this.parts.push(p); if (p.r === 5) main = p;
      });
      return main || ps[0] || null;
    }
    update(dt, world, fx) {
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i]; p.t += dt; if (p.t > 95 || p.pos.y < -30) { this._drop(p); this.parts.splice(i, 1); continue; }
        if (!p.rest) {
          p.v.y -= G0 * dt; p.v.multiplyScalar(Math.exp(-(p.r < 4 ? 0.24 : 0.12) * dt)); p.pos.addScaledVector(p.v, dt);
          const w = p.w.length(); if (w > 1e-3) { _q.setFromAxisAngle(_v.copy(p.w).multiplyScalar(1 / w), w * dt); p.q.premultiply(_q); }
          const gh = world.groundHeight(p.pos.x, p.pos.z), fl = gh + Math.min(p.rad * 0.3, 1.6);
          if (p.pos.y < fl) {
            const wet = world.surfaceAt(p.pos.x, p.pos.z) === 'water', vy = -p.v.y;
            if (wet) { fx.splash(p.pos, clamp(p.rad * 0.35, 1, 5)); p.pos.y = -100; }
            else { p.pos.y = fl; if (vy > 6 && p.hits < 3) fx.dirt(p.pos, p.v, clamp(p.rad * 0.25, 0.8, 4) * Math.min(1.5, vy / 25)); p.hits++; p.v.y = vy > 5 ? vy * 0.24 : 0; const fr = Math.exp(-(vy > 5 ? 0.5 : 2.6 * dt)); p.v.x *= fr; p.v.z *= fr; p.w.multiplyScalar(vy > 5 ? 0.6 : Math.exp(-3 * dt));
              if (p.v.lengthSq() < 1.2) { p.rest = true; fx.addEmitter({ x: p.pos.x, y: p.pos.y, z: p.pos.z, size: clamp(p.rad * 0.55, 1.2, 7), life: 35 + Math.random() * 30, fire: 25 * p.fire }); } }
          } else if (!p.wall && p.t > 0.25) { const b = world.collide(p.pos, 0.5); if (b) { p.wall = true; const s = clamp(p.rad * 1.1, 3, 12); if (Math.abs(p.v.x) + Math.abs(p.v.z) > 25) { world.addHit(p.pos, s * 1.5, 0.4, s * 0.3); world.shatter(p.pos, s * 1.5, 0.4); } p.v.x *= -0.12; p.v.z *= -0.12; fx.dirt(p.pos, p.v, 1); } }
          const s = clamp(p.rad * 0.28, 1.7, 4) * (0.5 + 0.5 * p.fire); p.acc += dt * Math.min(75, 14 + p.v.length() / (s * 1.3)) * Math.min(1, fx.quality || 1);
          const nn = Math.floor(p.acc); for (let j = 0; j < nn; j++) { p.acc--; const k = (j + Math.random() * 0.6) / nn, h = (p.t < 9 ? 1 : 0.4) * (Math.random() < 0.55 ? 1 : 0.35); fx.boil(p.pos.x - p.v.x * dt * k, p.pos.y - p.v.y * dt * k, p.pos.z - p.v.z * dt * k, p.v.x * 0.14, p.v.y * 0.1 + 2, p.v.z * 0.14, 2.6 + Math.random() * 2.2, s, s * 4.2, 1.0 * h, 6, 0.2, 0.62, 1, -0.6); }
        }
        p.g.position.copy(p.pos); p.g.quaternion.copy(p.q);
      }
    }
  }
  G.Wreck = Wreck;
})();
