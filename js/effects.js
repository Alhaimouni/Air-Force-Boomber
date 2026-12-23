// Particles (smoke / fire), blast effects, shock rings, scorch marks, clouds.
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp;

  // Four smoke puffs in one texture: red = density, green/blue = the slope of its surface (for sunlight), alpha = a finer
  // turbulence that decides which parts of a fireball are still burning and how the puff frays apart as it ages.
  function puffAtlas() {
    const S = 128, W = S * 2, d = new Uint8Array(W * W * 4), H = new Float32Array(S * S);
    for (let q = 0; q < 4; q++) {
      const ox = (q % 2) * S, oy = (q >> 1) * S, sd = q * 37.7 + 11;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1, w = (G.fbm(u * 1.6 + sd, v * 1.6 + 5, 3) - 0.5) * 0.7, r = Math.hypot(u + w * 0.5, v - w * 0.5);
        const n = G.fbm(u * 2.6 + sd + w, v * 2.6 + sd - w, 5), b = 1 - Math.abs(G.fbm(u * 3.4 + sd, v * 3.4 - sd, 4) * 2 - 1), e = clamp((1 - Math.hypot(u, v)) * 5, 0, 1);
        const h = clamp((1.02 - r) * 1.15 + (n - 0.5) * 1.1 + (b - 0.6) * 0.35, 0, 1) * e; H[y * S + x] = h;
        const k = ((oy + y) * W + ox + x) * 4; d[k] = h * 255; d[k + 3] = clamp((n - 0.5) * 2.1 + 0.5 + (b - 0.7) * 0.4, 0, 1) * 255;
      }
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const at = (i, j) => H[clamp(j, 0, S - 1) * S + clamp(i, 0, S - 1)], k = ((oy + y) * W + ox + x) * 4;
        d[k + 1] = clamp(127 + (at(x - 2, y) - at(x + 2, y)) * 420, 0, 255); d[k + 2] = clamp(127 + (at(x, y - 2) - at(x, y + 2)) * 420, 0, 255);
      }
    }
    const t = new T.DataTexture(d, W, W, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  const _tv = new T.Vector3(); let FLOOR = 0; // surface level under the action: 0 on land, lower over the sea
  const VS = `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec4 iP; attribute vec4 iC; attribute vec4 iM; uniform float ground;
    varying vec2 vQ; varying vec2 vT; varying vec4 vC; varying vec3 vM; varying vec2 vRot; varying float vY; varying float vD; varying vec3 vWx; varying float vSh; varying vec3 vFc; uniform float cloud; uniform vec3 fogC;
    void main(){ // iM: spin, seed, heat, wear
      float a = iM.x, ca = cos(a), sa = sin(a); vQ = position.xy; vRot = vec2(ca, sa); float c = floor(iM.y * 4.0);
      vT = vec2(position.x * 0.48 + 0.5 + mod(c, 2.0), position.y * 0.48 + 0.5 + floor(c * 0.5)) * 0.5;
      vC = iC; vM = vec3(iM.z, iM.w, iP.w); vec4 mv = viewMatrix * vec4(iP.xyz, 1.0); vec2 o = vec2(position.x * ca - position.y * sa, position.x * sa + position.y * ca) * iP.w * 0.5;
      mv.xy += o; vY = iP.y + o.y * viewMatrix[1][1] - ground; vD = -mv.z; gl_Position = projectionMatrix * mv;
      vFc = hazeAt(fogC, iP.xyz - cameraPosition); vWx = vec3(0.0); vSh = 1.0; if (uWx[0].x > 0.5) { if (cloud < 0.5) vSh = 0.15 + 0.85 * wxShade(iP.xyz); /* smoke under a storm cloud is out of the sun */ vec3 wd = iP.xyz - cameraPosition; vWx = wxPath(cameraPosition, wd, cloud > 0.5 ? uWx[0].y : 1.0); }
      if (cloud > 0.5) vC.a *= 1.0 - uWx[0].y * smoothstep(0.9, 0.985, vWx.y); // from inside thick weather a cloud beyond it is gone, not a pale outline
      if (cloud > 0.5) { float q = length(iP.xyz - cameraPosition) * uWx[${G.WX.S0 + 3}].w; vC.a *= exp(-min(q * q, 30.0)); if (vC.a < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); } // from within a cloud the others are out of sight
      if (cloud > 0.5 && iP.w > 1500.0) { vC.a *= smoothstep(0.3, 0.8, vD / iP.w); if (vC.a < 0.01 || vWx.y > 0.975) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // storm clouds thin out as you enter them: the haze takes over
        for (int i = 0; i < 6; i++) { if (float(i) >= uWx[0].x) break; vec4 A = uWx[1 + i * 3]; float fl = uWx[3 + i * 3].w; if (fl > 0.0) { vec2 q = (iP.xz - A.xy) / A.z; vC.rgb += vec3(0.3, 0.34, 0.44) * fl * max(0.0, 1.0 - dot(q, q) * 0.8); } } }
      #include <logdepthbuf_vertex>
    }`;
  const FS = `#include <common>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D map; uniform vec3 sunV; uniform vec3 upV; uniform float fogD; uniform float cloud;
    varying vec2 vQ; varying vec2 vT; varying vec4 vC; varying vec3 vM; varying vec2 vRot; varying float vY; varying float vD; varying vec3 vWx; varying float vSh; varying vec3 vFc;
    vec3 ramp(float t){ // colour of burning gas by temperature: dull red, orange, yellow, white
      return vec3(3.4, 0.55, 0.06) * smoothstep(0.1, 0.5, t) + vec3(3.4, 1.9, 0.32) * smoothstep(0.42, 0.85, t) + vec3(5.0, 4.4, 3.0) * smoothstep(0.95, 1.75, t); }
    void main(){
      #include <logdepthbuf_fragment>
      vec4 t = texture2D(map, vT); float wear = vM.y, heat = vM.x;
      float dens = smoothstep(wear * 0.6, wear * 0.6 + 0.5 + wear * 0.2, t.r + (t.a - 0.5) * wear * 0.7);
      float a = vC.a * dens * smoothstep(0.4, 4.0, vD) * smoothstep(-0.04, 0.16, vY / max(vM.z, 1.0));
      if (a < 0.003) discard;
      vec2 s = (t.gb - 0.5) * 2.0 + vQ * 0.55; s = vec2(s.x * vRot.x - s.y * vRot.y, s.x * vRot.y + s.y * vRot.x);
      vec3 n = normalize(vec3(s, 0.75)); float l = dot(n, sunV), w = clamp(l * 0.6 + 0.4, 0.0, 1.0), sky = 0.5 + 0.5 * dot(n, upV);
      vec3 sl = uWx[${G.WX.S0 + 4}].rgb, lit = sl * vec3(1.25, 1.14, 0.98) * w * w * 1.15 + uWx[${G.WX.S0 + 3}].rgb * mix(vec3(0.17, 0.17, 0.18), vec3(0.34, 0.42, 0.55), sky) * mix(1.0, 1.25, cloud);
      lit += sl * vec3(1.0, 0.9, 0.7) * pow(max(-sunV.z, 0.0), 3.0) * (1.0 - dens) * 0.6;   // thin edges light up against the sun
      lit *= vSh;
      if (heat < -0.1 && heat > -0.5) lit = max(lit, vFc * vSh); // vapour scatters the light around it, so it is never darker than the haze
      vec3 c = vC.rgb * lit * mix(1.0, 0.72 + 0.4 * t.a, 1.0 - cloud); float ff = 1.0 - exp(-vD * vD * fogD * fogD); c = mix(c, vFc, ff); if (vWx.y > 0.0) c = wxMix(c, vFc, vWx, 1.0); c *= a;
      if (heat > 0.02) { float q = heat * (0.3 + 1.05 * t.a) * (0.55 + 0.6 * t.r); c = c * (1.0 - smoothstep(0.1, 0.6, q) * 0.8) + ramp(q) * a * (1.0 - vWx.y); }
      else if (heat < -0.5) { float core = max(0.0, 1.0 - length(vQ)); c = vC.rgb * vC.a * (1.0 - vWx.y) * (core * core * 9.0 + core * 0.5); a = 0.0; }
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`;

  const lin = (v) => (v > 0 ? Math.pow(v, 2.2) : 0);
  // particle pools hold the simulation; one Sprites mesh draws all of them together, far to near
  class Particles {
    constructor(n, kind) {
      this.n = n; this.next = 0; this.kind = kind; this.alive = 0; const F = (k) => new Float32Array(n * k);
      this.pos = F(3); this.vel = F(3); this.size = F(1); this.life = F(1); this.max = F(1); this.s0 = F(1); this.s1 = F(1); this.base = F(4); this.drag = F(1); this.grav = F(1);
      this.al = F(1); this.ht = F(1); this.h0 = F(1); this.cool = F(1); this.rot = F(1); this.spin = F(1); this.sd = F(1); this.wr = F(1);
    }
    spawn(x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a, drag, grav, heat, cool) {
      const i = this.next, j = i * 3, q = i * 4; this.next = (i + 1) % this.n; this.live = true;
      this.pos[j] = x; this.pos[j + 1] = y; this.pos[j + 2] = z; this.vel[j] = vx; this.vel[j + 1] = vy; this.vel[j + 2] = vz;
      this.life[i] = this.max[i] = life; this.s0[i] = s0; this.s1[i] = s1;
      this.base[q] = lin(r); this.base[q + 1] = lin(g); this.base[q + 2] = lin(b); this.base[q + 3] = a;
      this.drag[i] = drag || 0; this.grav[i] = grav || 0; this.h0[i] = heat || 0; this.cool[i] = cool || 0; this.rot[i] = Math.random() * 6.283; this.spin[i] = (Math.random() - 0.5) * 0.7; this.sd[i] = Math.random() * 0.999;
      if (this.kind === 1 && !heat) { if (s0 < 3 && s1 < 3) this.h0[i] = -1; else { this.h0[i] = 0.7 + 0.6 * b; this.cool[i] = 1.6 / Math.max(0.3, life); } } // small = spark, large = flame
      // a puff is often drawn before its first update: without these it would show for one frame at the size and strength of whatever used the slot before
      const h = this.h0[i]; this.size[i] = s0; this.ht[i] = h; this.wr[i] = 0; this.al[i] = this.kind === 2 ? 0 : this.kind === 1 || h > 0 ? a : a * 0.25;
    }
    update(dt) {
      if (!this.live) return; const p = this.pos, v = this.vel, kd = this.kind; let alive = 0;
      for (let i = 0; i < this.n; i++) {
        if (this.life[i] <= 0) continue; this.life[i] -= dt; if (this.life[i] <= 0) continue; alive++;
        const age = this.max[i] - this.life[i], k = age / this.max[i], d = Math.exp(-this.drag[i] * dt), j = i * 3, A = this.base[i * 4 + 3];
        v[j] *= d; v[j + 1] = v[j + 1] * d - this.grav[i] * dt; v[j + 2] *= d; p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
        if (p[j + 1] < FLOOR + 0.3 && this.grav[i] > 0) { p[j + 1] = FLOOR + 0.3; v[j + 1] = 0; v[j] *= 0.5; v[j + 2] *= 0.5; }
        this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * Math.sqrt(k); this.rot[i] += this.spin[i] * dt * (1 - k);
        const h = this.h0[i]; this.ht[i] = h > 0 ? h * Math.exp(-this.cool[i] * age) : h;
        if (h === -1) { this.al[i] = A * (1 - k * k); this.wr[i] = 0; } else if (kd === 1) { this.al[i] = A * Math.min(1, (1 - k) * 2.5); this.wr[i] = k; }
        else if (kd === 2) { this.al[i] = A * Math.min(1, k * 12) * Math.min(1, (1 - k) * 3.5); this.wr[i] = Math.max(0, k - 0.6); }
        else { this.al[i] = A * Math.min(1, h > 0 ? 1 : age * 9 + 0.25) * Math.min(1, (1 - k) * 1.7); this.wr[i] = k * 0.95; }
      }
      this.alive = alive; if (!alive) this.live = false;
    }
  }

  const quadGeo = (n) => {
    const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    ['iP', 'iC', 'iM'].forEach((k) => g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage))); g.instanceCount = 0; return g;
  };
  const BK = 2048, cnt = new Uint32Array(BK + 1);
  const bucket = (d2) => { const b = BK - 1 - Math.floor(Math.log2(d2 + 1) * 58); return b < 0 ? 0 : b >= BK ? BK - 1 : b; }; // far first
  class Sprites {
    constructor(scene, tex, pools, order) {
      this.pools = pools; this.n = pools.reduce((a, p) => a + p.n, 0); this.geo = quadGeo(this.n); this.key = new Uint16Array(this.n); this.ref = new Uint32Array(this.n);
      this.mat = G.spriteMat(tex, 0); this.mesh = new T.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false; scene.add(this.mesh);
    }
    draw(cam) {
      let m = 0; cnt.fill(0); const K = this.key, Rf = this.ref, A = this.geo.attributes, P = A.iP.array, C = A.iC.array, M = A.iM.array;
      this.pools.forEach((o, oi) => { if (!o.alive) return; const p = o.pos; for (let i = 0; i < o.n; i++) if (o.life[i] > 0) { const dx = p[i * 3] - cam.x, dy = p[i * 3 + 1] - cam.y, dz = p[i * 3 + 2] - cam.z, b = bucket(dx * dx + dy * dy + dz * dz); K[m] = b; Rf[m++] = i * 4 + oi; cnt[b + 1]++; } });
      this.mesh.visible = m > 0; this.geo.instanceCount = m; if (!m) return; for (let b = 0; b < BK; b++) cnt[b + 1] += cnt[b];
      for (let j = 0; j < m; j++) {
        const o = this.pools[Rf[j] & 3], i = Rf[j] >> 2, q = cnt[K[j]]++ * 4; P[q] = o.pos[i * 3]; P[q + 1] = o.pos[i * 3 + 1]; P[q + 2] = o.pos[i * 3 + 2]; P[q + 3] = o.size[i];
        C[q] = o.base[i * 4]; C[q + 1] = o.base[i * 4 + 1]; C[q + 2] = o.base[i * 4 + 2]; C[q + 3] = o.al[i]; M[q] = o.rot[i]; M[q + 1] = o.sd[i]; M[q + 2] = o.ht[i]; M[q + 3] = o.wr[i];
      }
      [A.iP, A.iC, A.iM].forEach((a) => { a.clearUpdateRanges(); a.addUpdateRange(0, m * 4); a.needsUpdate = true; });
    }
  }
  const SG = { value: 0 }, SU = { sunV: { value: new T.Vector3(0, 1, 0) }, upV: { value: new T.Vector3(0, 1, 0) }, fogC: { value: new T.Color(0xa9c3dc) }, fogD: { value: 0 }, uWx: G.WX.u };
  G.spriteMat = (tex, cloud) => new T.ShaderMaterial({ uniforms: Object.assign({ map: { value: tex }, cloud: { value: cloud }, ground: cloud ? { value: -1e6 } : SG }, SU), vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });

  function chunkGeo() { // a broken lump rather than a neat cube
    const g = new T.BoxGeometry(1, 1, 1, 2, 2, 2).toNonIndexed(), p = g.attributes.position, h = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x * (0.6 + 0.6 * h(x, y, z)), y * (0.6 + 0.6 * h(y, z, x)), z * (0.6 + 0.6 * h(z, x, y))); }
    g.computeVertexNormals(); return g;
  }

  // rigid debris chunks: ballistic flight, ground bounce with energy loss, spin, then settle
  class Debris {
    constructor(scene, n) {
      this.n = n; this.next = 0; this.alive = 0;
      this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.r = new Float32Array(n * 3); this.w = new Float32Array(n * 3);
      this.s = new Float32Array(n * 3); this.life = new Float32Array(n);
      const mat = new T.MeshStandardMaterial({ roughness: 0.95, metalness: 0.05 });
      this.mesh = new T.InstancedMesh(chunkGeo(), mat, n);
      this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = false;
      const c = new T.Color(), d = new T.Object3D(); d.scale.set(0, 0, 0); d.updateMatrix();
      for (let i = 0; i < n; i++) { const g = 0.25 + Math.random() * 0.3; this.mesh.setColorAt(i, c.setRGB(g, g * 0.97, g * 0.92)); this.mesh.setMatrixAt(i, d.matrix); }
      this.d = d; this.mesh.visible = false; scene.add(this.mesh);
    }
    spawn(x, y, z, vx, vy, vz, size) {
      const i = this.next, j = i * 3; this.next = (i + 1) % this.n;
      this.p[j] = x; this.p[j + 1] = y; this.p[j + 2] = z; this.v[j] = vx; this.v[j + 1] = vy; this.v[j + 2] = vz;
      this.r[j] = Math.random() * 6; this.r[j + 1] = Math.random() * 6; this.r[j + 2] = Math.random() * 6;
      this.w[j] = (Math.random() - 0.5) * 9; this.w[j + 1] = (Math.random() - 0.5) * 9; this.w[j + 2] = (Math.random() - 0.5) * 9;
      this.s[j] = size * (0.5 + Math.random()); this.s[j + 1] = size * (0.3 + Math.random() * 0.6); this.s[j + 2] = size * (0.5 + Math.random());
      this.life[i] = 16 + Math.random() * 10;
    }
    update(dt) {
      if (!this.alive && !this._dirty) { let any = false; for (let i = 0; i < this.n; i++) if (this.life[i] > 0) { any = true; break; } if (!any) { this.mesh.visible = false; return; } }
      const p = this.p, v = this.v, r = this.r, w = this.w, s = this.s, d = this.d; let alive = 0;
      for (let i = 0; i < this.n; i++) {
        if (this.life[i] <= 0) continue;
        const j = i * 3; this.life[i] -= dt;
        if (this.life[i] <= 0) { d.scale.set(0, 0, 0); d.updateMatrix(); this.mesh.setMatrixAt(i, d.matrix); continue; }
        alive++;
        const rest = s[j + 1] * 0.5 + 0.3, moving = Math.abs(v[j]) + Math.abs(v[j + 1]) + Math.abs(v[j + 2]) > 0.4 || p[j + 1] > rest + 0.05;
        if (moving) {
          v[j + 1] -= 9.81 * dt; const dr = Math.exp(-0.08 * dt); v[j] *= dr; v[j + 2] *= dr;
          p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
          r[j] += w[j] * dt; r[j + 1] += w[j + 1] * dt; r[j + 2] += w[j + 2] * dt;
          if (p[j + 1] < rest) { // impact: lose energy, keep some bounce
            p[j + 1] = rest;
            if (v[j + 1] < -2) { v[j + 1] = -v[j + 1] * 0.28; v[j] *= 0.6; v[j + 2] *= 0.6; w[j] *= 0.5; w[j + 1] *= 0.5; w[j + 2] *= 0.5; }
            else { v[j + 1] = 0; v[j] *= 0.8; v[j + 2] *= 0.8; w[j] *= 0.7; w[j + 1] *= 0.7; w[j + 2] *= 0.7; }
          }
        }
        const k = Math.min(1, this.life[i] / 2);
        d.position.set(p[j], p[j + 1], p[j + 2]); d.rotation.set(r[j], r[j + 1], r[j + 2]); d.scale.set(s[j] * k, s[j + 1] * k, s[j + 2] * k); d.updateMatrix();
        this.mesh.setMatrixAt(i, d.matrix);
      }
      this.alive = alive; this.mesh.visible = alive > 0; this.mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // an open cone along z, narrow end forward, that fades out at both ends (the fourth colour channel is opacity)
  function coneMesh() {
    const N = 48, M = 14, P = [], C = [], I = [];
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const v = j / M, a = i / N * 6.2832, r = 0.2 + 0.8 * Math.pow(v, 0.7); P.push(Math.cos(a) * r, Math.sin(a) * r, v); C.push(1, 1, 1, 0.34 * G.smoothstep(0, 0.5, v) * (1 - G.smoothstep(0.6, 1, v)) * (0.85 + 0.15 * Math.sin(a * 3) * Math.sin(a * 5 + 1))); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i; I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 4)); g.setIndex(I);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); m.renderOrder = 5; m.visible = false; return m;
  }

  class FX {
    constructor(scene) {
      this.scene = scene;
      const tex = puffAtlas();
      this.smoke = new Particles(6000, 0); this.fire = new Particles(3000, 1); this.mush = new Particles(3500, 2);
      this.sprites = new Sprites(scene, tex, [this.smoke, this.fire, this.mush], 5);
      this.emitters = []; this.rings = []; this.balls = []; this.decals = []; this.streaks = []; this.shocks = []; this.shake = 0; this.flash = 0;
      this.ballGeo = new T.SphereGeometry(1, 24, 16);
      this.ringGeo = new T.RingGeometry(0.9, 1, 64); this.ringGeo.rotateX(-Math.PI / 2);
      this.decalGeo = new T.PlaneGeometry(2, 2); this.decalGeo.rotateX(-Math.PI / 2);
      { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), im = x.createImageData(128, 128);
        for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const u = i / 64 - 1, v = j / 64 - 1, an = Math.atan2(v, u), r = Math.hypot(u, v) * (0.8 + 0.55 * G.fbm(Math.cos(an) * 3 + 9, Math.sin(an) * 3 + 9, 4)) + (G.fbm(u * 6 + 20, v * 6 + 20, 3) - 0.5) * 0.35, k = (j * 128 + i) * 4; im.data[k] = 14; im.data[k + 1] = 12; im.data[k + 2] = 10; im.data[k + 3] = 235 * (1 - G.smoothstep(0.25, 0.92, r)); }
        x.putImageData(im, 0, 0); const dt = new T.CanvasTexture(c); dt.colorSpace = T.SRGBColorSpace;
        this.decalMat = new T.MeshStandardMaterial({ map: dt, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4 }); }
      this.lights = [];
      for (let i = 0; i < 2; i++) { const l = new T.PointLight(0xff9a48, 0, 0, 1.6); scene.add(l); this.lights.push(l); }
      this.chunks = new Debris(scene, 900); this.glass = new G.Glass(scene, 14000); this.wreck = new G.Wreck(scene); this.camPos = new T.Vector3(); this.px = 0.001;
      this._clouds(tex); this.cone = coneMesh(); scene.add(this.cone);
      this.wind = new T.Vector3(5, 0, 2);
    }

    // cumulus: flat-based heaps of puffs, lit by the sun
    _clouds(tex) {
      const r = G.rng(77), D = [];
      for (let i = 0; i < 230; i++) {
        const cx = r.range(-75000, 50000), cz = r.range(-75000, 45000), cy = r.range(1900, 4200), n = r.int(9, 18), sp = r.range(420, 1150), el = r.range(0.5, 1);
        for (let k = 0; k < n; k++) {
          const a = r() * 6.283, q = Math.sqrt(r()), hgt = r() * (1 - q * q), sz = r.range(420, 820) * (1.15 - 0.5 * q) * (0.6 + sp / 1800), sh = 0.86 + hgt * 0.14;
          D.push([cx + Math.cos(a) * q * sp, cy + hgt * sp * 0.62 + sz * 0.16, cz + Math.sin(a) * q * sp * el, sz, sh, sh, sh, 0.62 + 0.3 * (1 - q), r() * 6.283, r() * 0.999, 0, 0.12 + 0.3 * q]);
        }
      }
      this.cl0 = D; this.cl = D.slice(); const g = quadGeo(D.length + G.WX.MAX * G.WX.PUFFS); this.cloudMat = G.spriteMat(tex, 1); const m = this.cloudMesh = new T.Mesh(g, this.cloudMat); g.instanceCount = D.length; m.frustumCulled = false; m.renderOrder = 4; this.scene.add(m); this.clT = 0; this._sortClouds(new T.Vector3());
    }
    _sortClouds(cam) {
      const W = G.game.weather, D = this.cl; // storm clouds join the same batch and move with their storm
      if (W && (W.version !== this.clV || W.active)) { this.clV = W.version; D.length = 0; for (let i = 0; i < this.cl0.length; i++) D.push(this.cl0[i]);
        W.cells.forEach((c) => { if (!c.puffs) return; const dx = cam.x - c.x, dz = cam.z - c.z, l = Math.hypot(dx, dz) || 1, back = c.k === 2 && l > c.R * 1.6 && cam.y < c.top - 1500; // seen from the side and not too near, the far half of a storm is hidden behind the near half
          c.puffs.forEach((p) => back && p[1] < c.top - 2200 && (p[0] * dx + p[2] * dz) / l < -0.1 * c.R && Math.abs(p[0] * dz - p[2] * dx) / l < 0.72 * c.R || D.push([c.x + p[0], p[1], c.z + p[2], p[3], p[4], p[5], p[6], p[7] * c.fade, p[8], p[9], 0, p[10], 0])); }); }
      this.cloudMesh.geometry.instanceCount = D.length; D.forEach((c) => { c[12] = (c[0] - cam.x) * (c[0] - cam.x) + (c[1] - cam.y) * (c[1] - cam.y) + (c[2] - cam.z) * (c[2] - cam.z); }); D.sort((a, b) => b[12] - a[12]);
      const A = this.cloudMesh.geometry.attributes, P = A.iP.array, C = A.iC.array, M = A.iM.array;
      for (let i = 0; i < D.length; i++) for (let k = 0; k < 4; k++) { P[i * 4 + k] = D[i][k]; C[i * 4 + k] = D[i][4 + k]; M[i * 4 + k] = D[i][8 + k]; }
      A.iP.needsUpdate = A.iC.needsUpdate = A.iM.needsUpdate = true;
    }

    setView(h, cam, fog, floor) {
      FLOOR = SG.value = floor;
      this.px = 2 * Math.tan(cam.fov * Math.PI / 360) / h; SU.sunV.value.copy(G.SUN).transformDirection(cam.matrixWorldInverse); SU.upV.value.set(0, 1, 0).transformDirection(cam.matrixWorldInverse); SU.fogC.value.copy(G.Sky.U.uFogA.value); SU.fogD.value = fog.density;
      this.sprites.draw(cam.position);
    }

    // burning gas that cools into smoke: heat 1.5 = white-hot, 1 = yellow-orange, 0.5 = red; cool = how fast it goes out
    boil(x, y, z, vx, vy, vz, life, s0, s1, heat, cool, g, a, drag, grav) { this.smoke.spawn(x, y, z, vx, vy, vz, life, s0, s1, g, g * 0.95, g * 0.9, a, drag, grav, heat, cool); }
    // something burning thrown out on a ballistic arc, drawing a line of smoke behind it
    streak(p, v, size, life, heat, g) { if (this.streaks.length < 70) this.streaks.push({ x: p.x, y: p.y, z: p.z, vx: v[0], vy: v[1], vz: v[2], s: size, t: 0, life, h: heat, g: g || 0.12, a: 0 }); }
    shock(p, maxR, k) { this.shocks.push({ p: new T.Vector3(p.x, p.y, p.z), r: 2, max: maxR, k0: k, k }); if (this.shocks.length > 2) this.shocks.shift(); }
    trail(x, y, z, size, alpha, life, vx, vy, vz) { this.smoke.spawn(x, y, z, vx || 0, vy || 0, vz || 0, life, size, size * 4, 1, 1, 1, alpha, 0.3, 0, -0.3); } // heat -0.3 marks white vapour
    // the veil of vapour round an aircraft close to the speed of sound: one smooth cone fixed to the airframe. k: 0 (none) to 1
    vapour(model, spec, k) {
      const c = this.cone; c.visible = k > 0.02; if (!c.visible) return; if (c.parent !== model) model.add(c);
      const a = G.Sky.amb, h = SU.fogC.value; c.position.z = spec.length * 0.02; c.scale.set(spec.span * 0.46, spec.span * 0.4, spec.length * 0.3); c.rotation.z = Math.random() * 6.283;
      c.material.opacity = k * (0.85 + Math.random() * 0.15); c.material.color.setRGB(Math.max(0.85 * a[0], h.r), Math.max(0.88 * a[1], h.g), Math.max(0.92 * a[2], h.b));
    }
    darkTrail(x, y, z, size) { this.boil(x, y, z, 0, 2, 0, 4, size, size * 5, 0.9, 5, 0.1, 0.7, 0.2, -1); }
    flame(x, y, z, size, vx, vy, vz) { this.fire.spawn(x, y, z, vx || 0, vy || 0, vz || 0, 0.5, size, size * 2, 1, 0.6, 0.2, 0.9, 1, 0); }

    addEmitter(e) {
      if (!e.mush && G.devGuard(e.x, e.z)) return; // nothing keeps burning at the devhouse
      e.t = 0; e.acc = 0; this.emitters.push(e);
      if (this.emitters.length > 80) { const i = this.emitters.findIndex((x) => !x.mush); if (i >= 0) this.emitters.splice(i, 1); }
    }

    ring(p, maxR, speed, color, opacity) {
      const m = new T.Mesh(this.ringGeo, new T.MeshBasicMaterial({ color: color || 0xffffff, transparent: true, opacity: opacity || 0.5, depthWrite: false, side: T.DoubleSide }));
      m.position.set(p.x, Math.max(p.y, 1), p.z); this.scene.add(m); this.rings.push({ m, r: 2, maxR, speed, o: opacity || 0.5 });
    }
    decal(p, r) {
      if (G.devGuard(p.x, p.z, r * 0.8)) return; // nor is its garden scorched
      const m = new T.Mesh(this.decalGeo, this.decalMat); m.position.set(p.x, (G.game.world ? G.game.world.groundHeight(p.x, p.z) : 0) + 0.45, p.z); m.rotation.y = Math.random() * 6.28; m.scale.set(r, 1, r); m.matrixAutoUpdate = false; m.updateMatrix(); this.scene.add(m);
      this.decals.push(m); if (this.decals.length > 160) this.scene.remove(this.decals.shift());
    }
    light(p, intensity, dur) {
      const l = this.lights[0].userData.t > this.lights[1].userData.t ? this.lights[1] : this.lights[0];
      l.position.set(p.x, p.y + 20, p.z); l.intensity = intensity; l.userData.t = dur; l.userData.d = dur; l.userData.i = intensity;
    }

    // conventional blast; R = damage radius. o.n: outward normal of the wall it went off against; o.air: nothing around it
    explosion(p, R, camPos, o) {
      o = o || {}; const s = R / 50, rs = Math.sqrt(s), f = this.fire, sm = this.smoke, rnd = Math.random, q = clamp(this.quality || 1, 0.4, 1.4), N = (n) => Math.max(3, Math.round(n * q)), n = o.n, y = Math.max(p.y, 1);
      const low = !o.air && p.y < 25 * rs, dir = (sp, e0) => { const a = rnd() * 6.283, e = e0 + rnd() * (1.45 - e0), c = Math.cos(e); let x = Math.cos(a) * c, yy = Math.sin(e), z = Math.sin(a) * c; if (o.air || (n && !n.y)) yy = yy * 2 - 1; if (n) { const d = x * n.x + yy * n.y + z * n.z; if (d < 0) { x -= 2 * d * n.x; yy -= 2 * d * n.y; z -= 2 * d * n.z; } x += n.x * 0.55; yy += n.y * 0.55; z += n.z * 0.55; } return [x * sp, yy * sp, z * sp]; };
      // the flash: a tenth of a second of white light
      f.spawn(p.x, y + 2 * s, p.z, 0, 0, 0, 0.13, 30 * s, 62 * s, 1, 1, 1, 1, 0, 0, 2.6, 2);
      for (let i = 0; i < N(26); i++) { const v = dir((22 + rnd() * 58) * rs, 0.05); this.boil(p.x, y, p.z, v[0], v[1], v[2], 2.4 + rnd() * 2.6, 7 * s, (24 + rnd() * 18) * s, 1.7 + rnd() * 0.5, 1.5 + rnd() * 1.1, 0.16 + rnd() * 0.08, 0.95, 3.1, -1.6); } // fireball
      for (let i = 0; i < N(20); i++) { const v = dir((8 + rnd() * 20) * rs, 0.3); this.boil(p.x + v[0] * 0.2, y + rnd() * 6 * s, p.z + v[2] * 0.2, v[0], Math.abs(v[1]) + 8 * rs, v[2], 6 + rnd() * 6, 10 * s, (42 + rnd() * 26) * s, 1.15 + rnd() * 0.4, 1.0 + rnd() * 0.7, 0.2 + rnd() * 0.1, 0.88, 0.95, -0.9); } // rolls upward, goes out, leaves the smoke column
      for (let i = 0; i < N(12); i++) { const v = dir((34 + rnd() * 50) * rs, 0.15); this.streak({ x: p.x, y, z: p.z }, v, (1.3 + rnd() * 1.6) * rs, 1.3 + rnd() * 1.5, rnd() < 0.5 ? 1.1 : 0.35, 0.3); }
      for (let i = 0; i < N(60); i++) { const v = dir((25 + rnd() * 95) * rs, 0); f.spawn(p.x, y, p.z, v[0], v[1], v[2], 0.6 + rnd() * 1.7, (0.5 + rnd() * 0.6) * rs, 0.25 * rs, 1, 0.62, 0.22, 1, 0.9, 14); }
      if (low) { // the ground: a skirt of dust racing out, and earth thrown up in the middle
        for (let i = 0; i < N(30); i++) { const a = rnd() * 6.283, sp = (26 + rnd() * 30) * rs; sm.spawn(p.x + Math.cos(a) * 4 * s, 1 + rnd() * 3, p.z + Math.sin(a) * 4 * s, Math.cos(a) * sp, 1 + rnd() * 5, Math.sin(a) * sp, 5 + rnd() * 6, 8 * s, (34 + rnd() * 26) * s, 0.62, 0.57, 0.49, 0.62, 1.25, -0.15); }
        for (let i = 0; i < N(16); i++) { const a = rnd() * 6.283, sp = rnd() * 16 * rs; sm.spawn(p.x, 1, p.z, Math.cos(a) * sp, (24 + rnd() * 44) * rs, Math.sin(a) * sp, 2.6 + rnd() * 2.2, 5 * s, 22 * s, 0.4, 0.34, 0.27, 0.9, 0.9, 13); }
        this.decal(p, R * 0.5); this.addEmitter({ x: p.x, y: 2, z: p.z, size: 4 + 5 * s, life: 18 + 12 * s, fire: 6 + 4 * s });
      }
      if (n) for (let i = 0; i < N(22); i++) { const v = dir((10 + rnd() * 26) * rs, 0); sm.spawn(p.x, y, p.z, v[0], v[1], v[2], 5 + rnd() * 6, 7 * s, (30 + rnd() * 20) * s, 0.72, 0.7, 0.66, 0.6, 1.5, 0.9); } // pulverised concrete off the wall
      if (!o.air) for (let i = 0; i < Math.round((8 + 8 * s) * q); i++) { const v = dir((10 + rnd() * 30) * rs, 0.1); this.chunks.spawn(p.x, y + 1, p.z, v[0], v[1], v[2], (0.5 + rnd() * rnd() * 1.8) * rs); }
      this.shock(p, R * 5, clamp(s, 0.5, 1.4)); this.light(p, 9000 * s * s, 0.75);
      const d = camPos ? camPos.distanceTo(p) : 1000;
      this.shake = Math.max(this.shake, clamp(s * 130 / (d + 30), 0, 1.3));
    }

    // Aviation fuel going up with the momentum of the aircraft still in it. dir/V: line of flight; k: size of the fuel load
    fuelBlast(p, dx, dy, dz, V, k, ground) {
      const rnd = Math.random, q = clamp(this.quality || 1, 0.4, 1.4), N = (n) => Math.max(4, Math.round(n * q)), f = this.fire, rk = Math.sqrt(k);
      f.spawn(p.x, p.y + 2, p.z, 0, 0, 0, 0.12, 20 * k, 46 * k, 1, 1, 1, 1, 0, 0, 2.6, 2);
      for (let i = 0; i < N(64); i++) { // the burning cloud, drawn out along the way it was going
        const a = rnd() * 6.283, e = rnd() * 3.14 - 1.57, sp = (8 + rnd() * 34) * rk, fw = V * (0.04 + rnd() * rnd() * 0.75); let vy = Math.sin(e) * sp + dy * fw; if (ground) vy = Math.abs(vy) * 0.7 + rnd() * 16 * rk;
        this.boil(p.x, p.y + 1, p.z, Math.cos(a) * Math.cos(e) * sp + dx * fw, vy, Math.sin(a) * Math.cos(e) * sp + dz * fw, 3.5 + rnd() * 5, 4 * k, (13 + rnd() * 17) * k, 0.84 + rnd() * 0.5, 0.7 + rnd() * 0.9, 0.17 + rnd() * 0.1, 0.95, 1.7, -2.2);
      }
      for (let i = 0; i < N(18); i++) { const a = rnd() * 6.283, sp = rnd() * 9 * rk; this.boil(p.x + Math.cos(a) * 5 * k, p.y + 2 + rnd() * 5, p.z + Math.sin(a) * 5 * k, Math.cos(a) * sp + dx * V * 0.05, 9 + rnd() * 13 * rk, Math.sin(a) * sp + dz * V * 0.05, 9 + rnd() * 9, 7 * k, (34 + rnd() * 24) * k, 0.8 + rnd() * 0.3, 0.8 + rnd() * 0.6, 0.15 + rnd() * 0.1, 0.9, 0.55, -0.8); }
      for (let i = 0; i < N(14); i++) { const a = rnd() * 6.283, sp = 12 + rnd() * 40, fw = V * rnd() * 0.6; this.streak(p, [Math.cos(a) * sp + dx * fw, (ground ? 12 : -8) + rnd() * 42 + (ground ? 0 : dy * fw), Math.sin(a) * sp + dz * fw], (0.9 + rnd() * 1.3) * rk, 1.6 + rnd() * 2, 1.15, 0.08); }
      for (let i = 0; i < N(80); i++) { const a = rnd() * 6.283, e = rnd() * 3.14 - 1.57, sp = 20 + rnd() * 80, fw = V * rnd() * 0.6; f.spawn(p.x, p.y + 1, p.z, Math.cos(a) * Math.cos(e) * sp + dx * fw, Math.sin(e) * sp * (ground ? 0.5 : 1) + (ground ? 25 : 0) + dy * fw * (ground ? 0 : 1), Math.sin(a) * Math.cos(e) * sp + dz * fw, 0.8 + rnd() * 2, 0.5 + rnd() * 0.5, 0.25, 1, 0.6, 0.2, 1, 0.7, 13); }
      this.light(p, 3200 * k * k, 1.2);
    }
    // the player's aircraft (or any other) destroyed in the open: over land, over water or in mid-air
    aircraftBlast(p, vel, span, where, camPos) {
      const V = Math.hypot(vel.x, vel.y, vel.z) || 1, dx = vel.x / V, dy = vel.y / V, dz = vel.z / V, k = clamp(Math.sqrt(span / 11), 0.8, 2.4), rnd = Math.random, d = camPos ? camPos.distanceTo(p) : 300;
      if (where === 'water') { this.splash(p, 3.2 * k, vel); this.fuelBlast(p, dx, 0, dz, V, k * 0.62, true); this.addEmitter({ x: p.x, y: p.y + 1, z: p.z, size: 7 * k, life: 30, fire: 26 }); }
      else if (where === 'ground') {
        this.fuelBlast(p, dx, 0, dz, V, k, true); this.dirt(p, vel, 4.2 * k); this.decal(p, 20 * k); this.decal({ x: p.x + dx * 24 * k, y: 0, z: p.z + dz * 24 * k }, 13 * k);
        for (let i = 0; i < 6; i++) { const t = (i + 0.3) * V * 0.055; this.addEmitter({ x: p.x + dx * t + (rnd() - 0.5) * 8 * k, y: p.y + 0.5, z: p.z + dz * t + (rnd() - 0.5) * 8 * k, size: (i ? 2.5 : 7) * k, life: (i ? 40 : 90) + rnd() * 20, fire: (i ? 25 : 70) }); }
      } else this.fuelBlast(p, dx, dy, dz, V, k * 0.85, false);
      this.shock(p, 260 * k, 1); this.shake = Math.max(this.shake, clamp(150 * k / (d + 30), 0.3, 1.5)); this.flash = Math.max(this.flash, clamp(26 * k / (d + 40), 0, 0.35));
    }
    // earth torn up and thrown forward by something hitting the ground
    dirt(p, v, s) {
      const n = Math.round(clamp(7 * s, 6, 34) * clamp(this.quality || 1, 0.4, 1.2)), rnd = Math.random;
      for (let i = 0; i < n; i++) { const a = rnd() * 6.283, sp = (3 + rnd() * 9) * Math.sqrt(s), fw = rnd() * 0.3; this.smoke.spawn(p.x, p.y + 0.5, p.z, Math.cos(a) * sp + v.x * fw, (3 + rnd() * 11) * Math.sqrt(s), Math.sin(a) * sp + v.z * fw, 2.5 + rnd() * 4, 1.8 * s, (6 + rnd() * 5) * s, 0.5, 0.44, 0.35, 0.72, 1.1, 2.4); }
      for (let i = 0; i < n * 0.4; i++) { const a = rnd() * 6.283, sp = 4 + rnd() * 14; this.chunks.spawn(p.x, p.y + 1, p.z, Math.cos(a) * sp + v.x * rnd() * 0.3, 6 + rnd() * 16, Math.sin(a) * sp + v.z * rnd() * 0.3, 0.3 + rnd() * 0.5); }
    }
    splash(p, s, v) { // white water: a column, a ring of spray, and foam left on the surface
      const rnd = Math.random, n = Math.round(24 * clamp(this.quality || 1, 0.4, 1.3)), y = G.SEA + 0.5, vx = v ? v.x * 0.1 : 0, vz = v ? v.z * 0.1 : 0;
      for (let i = 0; i < n; i++) { const a = rnd() * 6.283, sp = rnd() * 5 * Math.sqrt(s); this.smoke.spawn(p.x, y, p.z, Math.cos(a) * sp + vx, (10 + rnd() * 21) * Math.sqrt(s), Math.sin(a) * sp + vz, 2.6 + rnd() * 2, 1.6 * s, 7 * s, 0.93, 0.96, 1, 0.85, 0.5, 11); }
      for (let i = 0; i < n; i++) { const a = rnd() * 6.283, sp = (9 + rnd() * 9) * Math.sqrt(s); this.smoke.spawn(p.x, y + 0.5, p.z, Math.cos(a) * sp + vx, 3 + rnd() * 5, Math.sin(a) * sp + vz, 3 + rnd() * 4, 1.6 * s, 9 * s, 0.9, 0.95, 0.98, 0.6, 1.3, 1.5); }
    }

    megaBlast(p, R, camPos) {
      const y = Math.max(p.y, 30), f = this.fire, mu = this.mush, rnd = Math.random;
      const ball = new T.Mesh(this.ballGeo, new T.MeshBasicMaterial({ color: 0xfff1c9, transparent: true, opacity: 1, fog: false, depthWrite: false }));
      ball.position.set(p.x, y, p.z); this.scene.add(ball); this.balls.push({ m: ball, t: 0, R: R * 0.24 });
      this.ring(p, R * 4, 450, 0xffffff, 0.5); this.ring({ x: p.x, y: 3, z: p.z }, R * 1.8, 160, 0xcbb89a, 0.6);
      for (let i = 0; i < 150; i++) { // base surge: dust rolling outward along the ground, stays for minutes
        const a = rnd() * 6.283, sp = 40 + rnd() * 230, g = 0.5 + rnd() * 0.14;
        mu.spawn(p.x, 8 + rnd() * 30, p.z, Math.cos(a) * sp, 2 + rnd() * 8, Math.sin(a) * sp, 70 + rnd() * 60, 120, 480, g, g * 0.93, g * 0.84, 0.6, 0.3, 0);
      }
      for (let i = 0; i < 90; i++) {
        const a = rnd() * 6.283, e = rnd() * 1.5, sp = 60 + rnd() * 120;
        f.spawn(p.x, y, p.z, Math.cos(a) * Math.cos(e) * sp, Math.sin(e) * sp, Math.sin(a) * Math.cos(e) * sp, 3 + rnd() * 4, 120, 420, 1, 0.75, 0.4, 0.9, 0.7, -6);
      }
      this.addEmitter({ x: p.x, y: 10, z: p.z, size: 150, life: 300, mush: 1, R });
      this.decal(p, R * 0.5);
      this.light(p, 4e7, 6);
      const d = camPos ? camPos.distanceTo(p) : 5000;
      this.flash = Math.max(this.flash, clamp(4000 / (d + 500), 0.25, 1) * 1.4);
      this.pendingShake = { t: d / 450, a: clamp(9000 / (d + 500), 0.3, 2.5) };
    }

    // An aircraft flying into a building. Unlike a bomb this is a fuel fire with momentum: the fireball bursts back out
    // of the entry wound and rolls up the facade, a jet of flame and wreckage is punched out of the far side along the
    // line of flight, pulverised concrete and glass rain down, and the floors it hit go on burning under black smoke.
    planeImpact(p, vel, span, mass, camPos, far) {
      const V = Math.hypot(vel.x, vel.y, vel.z) || 1, dx = vel.x / V, dy = vel.y / V, dz = vel.z / V, f = this.fire, sm = this.smoke, rnd = Math.random;
      const s = clamp(span / 12, 0.8, 3.2), k = clamp(Math.sqrt(mass / 12000), 0.8, 5), y = Math.max(p.y, 2), wx = -dz, wz = dx, half = span * 0.42, q = this.quality || 1, rs = Math.sqrt(s);
      const N = (n) => Math.max(4, Math.round(n * Math.min(1.3, q) * Math.min(1.7, 0.7 + k * 0.25))), ex = far || { x: p.x + dx * 24, y, z: p.z + dz * 24 };
      f.spawn(p.x - dx * 4, y, p.z - dz * 4, 0, 0, 0, 0.13, 18 * s, 42 * s, 1, 1, 1, 1, 0, 0, 2.6, 2);
      for (let i = 0; i < N(66); i++) { // fuel fireball blowing back out of the hole and climbing the wall
        const o = (rnd() - 0.5) * 2 * half, back = (12 + rnd() * 46) * rs;
        this.boil(p.x + wx * o - dx * 3, y + (rnd() - 0.5) * 5, p.z + wz * o - dz * 3, -dx * back + (rnd() - 0.5) * 24, 2 + rnd() * 24, -dz * back + (rnd() - 0.5) * 24, 3.5 + rnd() * 5, 4 * s, (12 + rnd() * 15) * s, 0.82 + rnd() * 0.5, 0.75 + rnd() * 0.9, 0.17 + rnd() * 0.1, 0.95, 1.5, -2.6);
      }
      for (let i = 0; i < N(34); i++) { // the same fuel punched through and bursting out of the far side
        const sp = V * (0.1 + rnd() * 0.42), o = (rnd() - 0.5) * 1.4 * half;
        this.boil(ex.x + wx * o, ex.y + (rnd() - 0.5) * 5, ex.z + wz * o, dx * sp + (rnd() - 0.5) * 30, dy * sp + 3 + rnd() * 16, dz * sp + (rnd() - 0.5) * 30, 3.5 + rnd() * 4.5, 4 * s, (12 + rnd() * 15) * s, 0.82 + rnd() * 0.5, 0.8 + rnd() * 0.9, 0.17 + rnd() * 0.1, 0.93, 1.7, -2);
      }
      for (let i = 0; i < N(20); i++) { // thick black fuel smoke boiling up the face
        const o = (rnd() - 0.5) * 2 * half; this.boil(p.x + wx * o - dx * 5, y + rnd() * 8, p.z + wz * o - dz * 5, -dx * rnd() * 10 + (rnd() - 0.5) * 8, 9 + rnd() * 13, -dz * rnd() * 10 + (rnd() - 0.5) * 8, 10 + rnd() * 9, 8 * s, 40 * s, 0.7, 1.1, 0.15 + rnd() * 0.09, 0.9, 0.45, -0.8);
      }
      for (let i = 0; i < N(26); i++) { // pulverised concrete and plaster: a pale cloud thrown out and sinking
        const a = rnd() * 6.283, sp = 10 + rnd() * 30, g = 0.68 + rnd() * 0.16; sm.spawn(p.x - dx * 4, y + (rnd() - 0.5) * 6, p.z - dz * 4, Math.cos(a) * sp - dx * 14, (rnd() - 0.5) * 14, Math.sin(a) * sp - dz * 14, 6 + rnd() * 6, 7 * s, 40 * s, g, g * 0.97, g * 0.92, 0.6, 1.1, 1.3);
      }
      for (let i = 0; i < N(14); i++) { const a = rnd() * 6.283, sp = 8 + rnd() * 26, fr = i % 2, fw = fr ? V * (0.15 + rnd() * 0.35) : -V * 0.05 - rnd() * 16; this.streak(fr ? ex : p, [Math.cos(a) * sp + dx * fw, 4 + rnd() * 30, Math.sin(a) * sp + dz * fw], (1 + rnd() * 1.4) * rs, 1.8 + rnd() * 2.4, 1.15, 0.1); }
      for (let i = 0; i < N(80); i++) { const a = rnd() * 6.283, sp = 12 + rnd() * 60, fw = i % 2 ? V * rnd() * 0.4 : -20 * rnd(), c = i % 2 ? ex : p; f.spawn(c.x, y, c.z, Math.cos(a) * sp + dx * fw, 4 + rnd() * 45, Math.sin(a) * sp + dz * fw, 1.2 + rnd() * 2.6, 0.6 + rnd() * 0.6, 0.3, 1, 0.6, 0.22, 1, 0.5, 14); }
      for (let i = 0; i < Math.round(12 + 5 * s); i++) this.chunks.spawn(p.x + wx * (rnd() - 0.5) * 2 * half - dx * 3, y + (rnd() - 0.5) * 4, p.z + wz * (rnd() - 0.5) * 2 * half - dz * 3, -dx * rnd() * 14 + (rnd() - 0.5) * 9, rnd() * 7, -dz * rnd() * 14 + (rnd() - 0.5) * 9, (0.6 + rnd() * 1.6) * rs);
      for (let i = 0; i < Math.round(10 + 5 * s); i++) { const sp = V * (0.1 + rnd() * 0.35); this.chunks.spawn(ex.x + dx * 2, ex.y, ex.z + dz * 2, dx * sp + (rnd() - 0.5) * 18, dy * sp + rnd() * 14, dz * sp + (rnd() - 0.5) * 18, (0.5 + rnd() * 1.2) * rs); }
      // the fire that stays: the floors that were hit, fed by the fuel, with flames licking out along the wing line
      const E = (x, yy, z, size, life, fire) => this.addEmitter({ x, y: yy, z, size, life, fire, vx: -dx * 3, vz: -dz * 3 });
      E(p.x - dx * 2, y, p.z - dz * 2, 6 + 3.4 * s, 150, 110); E(p.x + wx * half * 0.6 - dx * 2, y + 2, p.z + wz * half * 0.6 - dz * 2, 4 + 2 * s, 110, 75); E(p.x - wx * half * 0.6 - dx * 2, y - 2, p.z - wz * half * 0.6 - dz * 2, 4 + 2 * s, 110, 75);
      this.addEmitter({ x: ex.x + dx * 2, y: ex.y + 1, z: ex.z + dz * 2, size: 5 + 2.6 * s, life: 120, fire: 85, vx: dx * 3, vz: dz * 3 });
      if (y > 14) this.addEmitter({ x: p.x - dx * 12, y: 2, z: p.z - dz * 12, size: 4 + 2 * s, life: 70, fire: 40 }); // burning wreckage in the street below
      this.shock(p, 300, 1.2); this.light({ x: p.x - dx * 14, y: y - 10, z: p.z - dz * 14 }, 2400 * Math.min(s * s, 3), 1.5);
      const d = camPos ? camPos.distanceTo(p) : 500;
      this.shake = Math.max(this.shake, clamp(s * k * 90 / (d + 30), 0.3, 1.6)); this.flash = Math.max(this.flash, clamp(40 * s / (d + 40), 0, 0.4));
    }

    // throw n chunks outward from a point
    debris(x, y, z, n, speed, size) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, sp = speed * (0.3 + Math.random());
        this.chunks.spawn(x, Math.max(y, 1), z, Math.cos(a) * sp, speed * (Math.random() * 1.1 - 0.15), Math.sin(a) * sp, size);
      }
    }
    // a pancaking building hits the ground: dust rolls outward along the streets
    collapseEnd(b) {
      const n = Math.round(clamp(12 + b.top * 0.2, 12, 54) * clamp(this.quality || 1, 0.4, 1.2)), sp = 14 + Math.sqrt(b.top) * 2.9, sz = 12 + b.hw * 0.6;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283 + Math.random() * 0.3, g = 0.5 + Math.random() * 0.14;
        this.smoke.spawn(b.x + Math.cos(a) * b.hw, 3 + Math.random() * 8, b.z + Math.sin(a) * b.hd, Math.cos(a) * sp, 2 + Math.random() * 4, Math.sin(a) * sp, 11 + Math.random() * 11, sz, sz * 3.6, g + 0.1, g * 0.96 + 0.1, g * 0.9 + 0.09, 0.8, 0.5, -0.25);
      }
      this.debris(b.x, 4, b.z, Math.round(clamp(b.top * 0.06, 3, 14)), 10 + Math.sqrt(b.top), clamp(b.hw * 0.1, 1, 3));
      const d = this.camPos.distanceTo(_tv.set(b.x, 0, b.z));
      this.shake = Math.max(this.shake, clamp(b.top * 0.9 / (d + 60), 0, 0.8));
      if (b.top > 50 && G.audio) G.audio.explosion(d, clamp(b.top / 220, 0.3, 1.3));
    }
    // a toppled tower slams down along (dx,dz)
    toppleImpact(px, pz, dx, dz, len, wid) {
      for (let s = 0; s < len; s += 16) {
        const x = px + dx * s, z = pz + dz * s, g = 0.48 + Math.random() * 0.16;
        for (let k = -1; k <= 1; k += 2) this.smoke.spawn(x, 4, z, -dz * k * 20 + dx * 5, 4 + Math.random() * 6, dx * k * 20 + dz * 5, 9 + Math.random() * 7, 16 + wid * 0.5, 60 + wid * 1.5, g, g * 0.95, g * 0.86, 0.62, 0.6, -0.2);
        if (s % 32 === 0) this.debris(x, 5, z, 4, 16, clamp(wid * 0.1, 1.2, 3.5));
      }
      const d = this.camPos.distanceTo(_tv.set(px + dx * len * 0.5, 0, pz + dz * len * 0.5));
      this.shake = Math.max(this.shake, clamp(len * 2.2 / (d + 60), 0, 1.4));
      if (G.audio) G.audio.explosion(d, clamp(len / 150, 0.6, 1.8));
    }
    // anti-aircraft shell burst
    flak(p) {
      const r = Math.random; this.fire.spawn(p.x, p.y, p.z, 0, 0, 0, 0.12, 10, 24, 1, 1, 1, 1, 0, 0, 2.4, 3);
      for (let i = 0; i < 11; i++) this.boil(p.x, p.y, p.z, (r() - 0.5) * 60, (r() - 0.5) * 60, (r() - 0.5) * 60, 5 + r() * 4, 4, 22 + r() * 10, 1.3, 5, 0.1, 0.85, 2.6, 0);
      for (let i = 0; i < 14; i++) this.fire.spawn(p.x, p.y, p.z, (r() - 0.5) * 160, (r() - 0.5) * 160, (r() - 0.5) * 160, 0.4 + r() * 0.5, 0.6, 0.3, 1, 0.7, 0.3, 1, 1, 10);
    }
    collapseStart(b) {
      const r = Math.random; // floors letting go: dust jets out of the windows all the way up
      for (let i = 0; i < 26; i++) { const a = r() * 6.283, g = 0.6 + r() * 0.14, c = Math.cos(a), sn = Math.sin(a), hh = i < 12 ? 3 : r() * b.top * 0.8; this.smoke.spawn(b.x + c * b.hw, hh, b.z + sn * b.hd, c * 24, 1 + r() * 3, sn * 24, 6 + r() * 5, 6, 20 + b.hw * 1.1, g, g * 0.97, g * 0.91, 0.75, 1.3, 0.4); }
    }
    collapseDust(b, k) {
      const r = Math.random, top = b.top * (1 - k * k), n = Math.round(3 * clamp(this.quality || 1, 0.4, 1.3));
      for (let i = 0; i < n; i++) { const a = r() * 6.283, g = 0.55 + r() * 0.16, c = Math.cos(a), sn = Math.sin(a), sp = 9 + r() * 14 * (0.4 + k); // boiling out at the foot, thinner higher up
        this.smoke.spawn(b.x + c * b.hw * 1.1, i ? r() * Math.min(top, 26) : r() * top, b.z + sn * b.hd * 1.1, c * sp, 4 + r() * 9, sn * sp, 7 + r() * 7, 9 + b.hw * 0.2, 26 + b.hw * 1.2, g, g * 0.96, g * 0.89, 0.8, 0.7, -0.35); }
      if (r() < 0.4) this.boil(b.x + (r() - 0.5) * b.hw * 2, r() * Math.min(top, 60), b.z + b.hd * (r() < 0.5 ? 1 : -1), 0, 5, 0, 2.5, 3, 14, 1.1, 1.2, 0.1, 0.8, 0.5, -1);
    }

    update(dt, camPos) {
      const w = this.wind; if (camPos) this.camPos.copy(camPos);
      const budget = (this.emitters.length > 40 ? 0.5 : 1) * (this.quality || 1);
      for (let i = this.emitters.length - 1; i >= 0; i--) {
        const e = this.emitters[i]; e.t += dt;
        if (e.t > e.life) { this.emitters.splice(i, 1); continue; }
        const fade = 1 - e.t / e.life;
        if (e.mush) { // mushroom cloud: stem, rolling cap and collar, sustained for minutes
          const mu = this.mush, topY = e.R * 2.1, capY = Math.min(e.t * 70, topY), grown = capY / topY, late = e.t > e.life - 60 ? Math.max(0, (e.life - e.t) / 60) : 1;
          e.acc += dt * (e.t < 45 ? 26 : 13) * late;
          while (e.acc > 1) {
            e.acc--;
            const a = Math.random() * 6.283, g = 0.3 + Math.random() * 0.16, pick = Math.random();
            if (pick < 0.34) { // stem
              const rr = 60 + Math.random() * 90, yy = Math.random() * capY;
              mu.spawn(e.x + Math.cos(a) * rr, yy, e.z + Math.sin(a) * rr, Math.cos(a) * 3 + w.x * 0.15, 16 + Math.random() * 10, Math.sin(a) * 3 + w.z * 0.15, 34 + Math.random() * 14, 170, 330, g, g * 0.93, g * 0.86, 0.85, 0.12, 0);
            } else if (pick < 0.86) { // cap
              const rr = Math.sqrt(Math.random()) * e.R * (0.18 + 0.3 * grown), lift = (1 - rr / (e.R * 0.5)) * 220 * grown, br = g + 0.3;
              mu.spawn(e.x + Math.cos(a) * rr, capY + lift + (Math.random() - 0.5) * 140, e.z + Math.sin(a) * rr, Math.cos(a) * 16 + w.x * 0.15, 5 + Math.random() * 6, Math.sin(a) * 16 + w.z * 0.15, 42 + Math.random() * 18, 300, 640, br, br * 0.95, br * 0.88, 0.9, 0.14, 0);
            } else { // collar under the cap
              const rr = e.R * (0.22 + 0.12 * Math.random()) * grown;
              mu.spawn(e.x + Math.cos(a) * rr, capY * 0.72 + (Math.random() - 0.5) * 80, e.z + Math.sin(a) * rr, Math.cos(a) * 10, -3, Math.sin(a) * 10, 30 + Math.random() * 12, 200, 420, g + 0.18, g + 0.14, g + 0.08, 0.7, 0.15, 0);
            }
            if (e.t < 14 && Math.random() < 0.5) this.fire.spawn(e.x + Math.cos(a) * 70, capY * (0.5 + Math.random() * 0.5), e.z + Math.sin(a) * 70, 0, 55, 0, 2.8, 170, 340, 1, 0.55, 0.2, 0.7 * (1 - e.t / 14), 0.3, 0);
          }
          continue;
        }
        const far = camPos ? Math.hypot(camPos.x - e.x, camPos.z - e.z) > 9000 : false, burning = e.t < e.fire, R = Math.random, s = e.size, ox = e.vx || 0, oz = e.vz || 0;
        e.acc += dt * (far ? 1.4 : 6) * budget;
        while (e.acc > 1) { // one puff in three carries the smoke; the others are flame that cools into it
          e.acc--; const fl = burning && R() < 0.62, h = Math.min(1, fade * 3);
          if (fl) this.boil(e.x + (R() - 0.5) * s * 1.1, e.y + R() * s * 0.2, e.z + (R() - 0.5) * s * 1.1, ox + w.x * 0.3 + (R() - 0.5) * 2, 5 + R() * 5 + s * 0.35, oz + w.z * 0.3 + (R() - 0.5) * 2, 1.6 + R() * 1.4, s * 0.55, s * 1.5, 1.25 + R() * 0.35, 1.5, 0.08, 0.85 * h, 0.3, -1.5);
          else { const g = 0.17 + R() * 0.12; this.boil(e.x + (R() - 0.5) * s, e.y + s * 0.4 + R() * 3, e.z + (R() - 0.5) * s, ox + w.x + (R() - 0.5) * 3, 8 + R() * 6, oz + w.z + (R() - 0.5) * 3, 10 + R() * 8, s * 0.8, s * 5.4, burning ? 0.5 : 0, 2.2, g, 0.7 * h, 0.06, 0); }
        }
      }
      for (let i = this.streaks.length - 1; i >= 0; i--) {
        const k = this.streaks[i]; k.t += dt; if (k.t > k.life || k.y < FLOOR) { this.streaks.splice(i, 1); continue; }
        const d = Math.exp(-0.35 * dt); k.vx *= d; k.vz *= d; k.vy = k.vy * d - 11 * dt; const n = Math.max(1, Math.min(4, Math.round(Math.hypot(k.vx, k.vy, k.vz) * dt / (k.s * 0.9)))), f = 1 - k.t / k.life;
        for (let j = 0; j < n; j++) { const u = j / n * dt; this.boil(k.x + k.vx * u, k.y + k.vy * u, k.z + k.vz * u, k.vx * 0.06, k.vy * 0.06 + 0.6, k.vz * 0.06, 1.1 + Math.random() * 1.5, k.s * (0.5 + 0.5 * f), k.s * (1.6 + 1.6 * f), k.h * f, 3, k.g, 0.8 * (0.35 + 0.65 * f), 0.8, 0); }
        k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
      }
      for (let i = this.shocks.length - 1; i >= 0; i--) { const k = this.shocks[i]; k.r += 340 * dt; k.k = k.k0 * (1 - k.r / k.max); if (k.r >= k.max) this.shocks.splice(i, 1); }
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i]; r.r += r.speed * dt; r.m.scale.set(r.r, 1, r.r); r.m.material.opacity = r.o * (1 - r.r / r.maxR);
        if (r.r >= r.maxR) { this.scene.remove(r.m); r.m.material.dispose(); this.rings.splice(i, 1); }
      }
      for (let i = this.balls.length - 1; i >= 0; i--) {
        const b = this.balls[i]; b.t += dt;
        const k = b.t / (b.dur || 9), s = b.R * (0.25 + 0.75 * Math.min(1, Math.sqrt(b.t / (b.grow || 1.5))));
        b.m.scale.setScalar(s); b.m.position.y += dt * (b.rise || 28) * Math.min(1, b.t / (b.dur ? 0.3 : 2));
        b.m.material.opacity = clamp(1.2 - k * 1.2, 0, 1); b.m.material.color.setRGB(1, 0.95 - k * 0.55, 0.8 - k * 0.7);
        if (k >= 1) { this.scene.remove(b.m); b.m.material.dispose(); this.balls.splice(i, 1); }
      }
      this.lights.forEach((l) => { if (l.userData.t > 0) { l.userData.t -= dt; l.intensity = l.userData.i * Math.max(0, l.userData.t / l.userData.d); } else l.intensity = 0; });
      if (this.pendingShake) { this.pendingShake.t -= dt; if (this.pendingShake.t <= 0) { this.shake = Math.max(this.shake, this.pendingShake.a); this.pendingShake = null; } }
      this.shake *= Math.exp(-2.2 * dt); this.flash *= Math.exp(-1.7 * dt);
      this.smoke.update(dt); this.mush.update(dt); this.fire.update(dt); this.chunks.update(dt); this.glass.update(dt, this.px); if (G.game.world) this.wreck.update(dt, G.game.world, this);
      if ((this.clT -= dt) <= 0) { this.clT = 1.5; this._sortClouds(this.camPos); }
    }
  }
  G.FX = FX;
})();
