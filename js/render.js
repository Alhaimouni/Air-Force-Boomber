// Rendering layers on top of three.js: an HDR frame with bloom and film tone mapping, and one large sun-shadow map that
// covers the whole neighbourhood (the regular shadow map only covers the aircraft itself).
(function () {
  'use strict';
  const T = THREE;

  // ---------- city-wide sun shadow
  const FAR = G.farU = { tFar: { value: null }, mFar: { value: new T.Matrix4() }, uFarOn: { value: 0 }, uFarPx: { value: 1 / 2048 } };
  const FAR_PARS = `varying vec3 vFsw; uniform sampler2D tFar; uniform mat4 mFar; uniform float uFarOn; uniform float uFarPx;
    float sunFar(){
      if (uFarOn < 0.5) return 1.0;
      vec3 q = (mFar * vec4(vFsw, 1.0)).xyz; vec2 e = abs(q.xy - 0.5) * 2.0; float edge = 1.0 - smoothstep(0.86, 1.0, max(e.x, e.y));
      if (edge <= 0.0 || q.z >= 1.0) return 1.0;
      float z = q.z - 0.00035, s = 0.0;
      s += step(z, texture2D(tFar, q.xy + uFarPx * vec2(-0.4, -1.1)).r); s += step(z, texture2D(tFar, q.xy + uFarPx * vec2(1.1, -0.4)).r);
      s += step(z, texture2D(tFar, q.xy + uFarPx * vec2(0.4, 1.1)).r); s += step(z, texture2D(tFar, q.xy + uFarPx * vec2(-1.1, 0.4)).r);
      s += step(z, texture2D(tFar, q.xy).r);
      return mix(1.0, s * 0.2, edge);
    }`;
  // make a standard material receive that shadow; wraps whatever shader patch the material already has
  G.sunShadow = function (mat) {
    const prev = mat.onBeforeCompile, key = prev ? prev.toString() : '';
    mat.onBeforeCompile = function (sh, r) {
      if (prev) prev.call(this, sh, r);
      Object.assign(sh.uniforms, FAR);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFsw;').replace('#include <project_vertex>', '#include <project_vertex>\nvFsw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FAR_PARS)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n{ float fsh = sunFar(); reflectedLight.directDiffuse *= fsh; reflectedLight.directSpecular *= fsh; }');
    };
    mat.customProgramCacheKey = () => 'far|' + key;
    return mat;
  };

  class FarShadow {
    constructor(renderer, scene) {
      this.r = renderer; this.scene = scene; this.half = 1500; this.size = Math.min(3072, renderer.capabilities.maxTextureSize);
      const dt = new T.DepthTexture(this.size, this.size, T.UnsignedIntType); dt.format = T.DepthFormat; dt.minFilter = dt.magFilter = T.NearestFilter;
      this.rt = new T.WebGLRenderTarget(this.size, this.size, { depthTexture: dt, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
      const h = this.half; this.cam = new T.OrthographicCamera(-h, h, h, -h, 100, 6000); this.cam.layers.set(2);
      this.mat = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false });
      FAR.tFar.value = dt; FAR.uFarPx.value = 1 / this.size; this.c = new T.Vector3(1e9, 0, 0); this.t = 0; this.bias = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    }
    // re-drawn only when the view has moved on, or something in the city has changed
    update(dt, cam, fwd, on, dirty) {
      FAR.uFarOn.value = on && cam.y < 9000 ? 1 : 0; if (!FAR.uFarOn.value) { this.c.x = 1e9; return false; }
      this.t -= dt; const x = cam.x + fwd.x * 800, z = cam.z + fwd.z * 800;
      if (!((Math.hypot(x - this.c.x, z - this.c.z) > 330) || (dirty && this.t <= 0))) return false;
      this.t = 0.12; this.c.set(x, 0, z);
      const c = this.cam, R = this.r, S = this.scene; c.position.copy(this.c).addScaledVector(G.SUN, 3000); c.up.set(0, 1, 0); c.lookAt(this.c); c.updateMatrixWorld(); c.updateProjectionMatrix();
      FAR.mFar.value.multiplyMatrices(this.bias, c.projectionMatrix).multiply(c.matrixWorldInverse.copy(c.matrixWorld).invert());
      const o = S.overrideMaterial, e = S.environment, rt = R.getRenderTarget(), au = R.shadowMap.autoUpdate, on0 = FAR.uFarOn.value;
      S.overrideMaterial = this.mat; R.shadowMap.autoUpdate = false; FAR.tFar.value = null; FAR.uFarOn.value = 0;
      R.setRenderTarget(this.rt); R.render(S, c); R.setRenderTarget(rt);
      S.overrideMaterial = o; S.environment = e; R.shadowMap.autoUpdate = au; FAR.tFar.value = this.rt.depthTexture; FAR.uFarOn.value = on0;
      return true;
    }
  }
  G.FarShadow = FarShadow;

  // ---------- HDR frame, bloom, tone mapping, shock-wave refraction
  const QVS = 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const tri = new T.BufferGeometry(); tri.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const qmat = (fs, u, add) => new T.ShaderMaterial({ uniforms: u, vertexShader: QVS, fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false, blending: add ? T.AdditiveBlending : T.NoBlending, transparent: !!add });
  const LV = 5;
  class Post {
    constructor(renderer, scene, samples) {
      this.r = renderer; this.scene = scene; this.samples = samples; this.ok = !!(renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
      if (!this.ok) return;
      const o = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false };
      this.rt = new T.WebGLRenderTarget(4, 4, Object.assign({}, o, { depthBuffer: true, samples })); this.mips = []; for (let i = 0; i < LV; i++) this.mips.push(new T.WebGLRenderTarget(4, 4, o));
      this.quad = new T.Mesh(tri, null); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.Camera();
      this.first = qmat(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        vec3 g(vec2 o){ vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(40.0)); float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.9, 2.6, l); return c / (1.0 + l * 0.25); }
        void main(){ vec3 c = (g(vec2(-1.0)) + g(vec2(1.0, -1.0)) + g(vec2(-1.0, 1.0)) + g(vec2(1.0))) * 0.25; if (!(c.r + c.g + c.b < 1e4)) c = vec3(0.0); gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, px: { value: new T.Vector2() } });
      this.down = qmat(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        void main(){ vec3 c = texture2D(t, vUv).rgb * 0.2; for (int i = 0; i < 4; i++) { vec2 d = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0); c += texture2D(t, vUv + d * px * 1.5).rgb * 0.2; } gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, px: { value: new T.Vector2() } });
      this.up = qmat(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0; c += (texture2D(t, vUv + vec2(px.x, 0.0)).rgb + texture2D(t, vUv - vec2(px.x, 0.0)).rgb + texture2D(t, vUv + vec2(0.0, px.y)).rgb + texture2D(t, vUv - vec2(0.0, px.y)).rgb) * 2.0;
          c += texture2D(t, vUv + px).rgb + texture2D(t, vUv - px).rgb + texture2D(t, vUv + vec2(px.x, -px.y)).rgb + texture2D(t, vUv + vec2(-px.x, px.y)).rgb; gl_FragColor = vec4(c / 16.0, 1.0); }`, { t: { value: null }, px: { value: new T.Vector2() } }, true);
      this.fin = qmat(`uniform sampler2D t; uniform sampler2D b; uniform vec4 shock[2]; uniform float asp; uniform float seed; varying vec2 vUv;
        void main(){ vec2 uv = vUv;
          for (int i = 0; i < 2; i++) if (shock[i].w > 0.0) { vec2 d = (vUv - shock[i].xy) * vec2(asp, 1.0); float l = length(d), w = 0.018 + shock[i].z * 0.09, k = (l - shock[i].z) / w; if (abs(k) < 1.0) uv -= d / max(l, 1e-4) / vec2(asp, 1.0) * sin(k * 3.1416) * (1.0 - abs(k)) * 0.0085 * shock[i].w; }
          vec3 c = texture2D(t, uv).rgb + texture2D(b, uv).rgb * 0.3;
          vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * 0.34;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          vec3 o = gl_FragColor.rgb; o = mix(o, o * o * (3.0 - 2.0 * o), 0.16);
          o += (fract(sin(dot(gl_FragCoord.xy + seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012; gl_FragColor = vec4(o, 1.0); }`, { t: { value: this.rt.texture }, b: { value: this.mips[0].texture }, shock: { value: [new T.Vector4(), new T.Vector4()] }, asp: { value: 1 }, seed: { value: 0 } });
      this.fin.toneMapped = true;
      // The cockpit is drawn over the finished outside view with a fresh depth buffer. Resolving a multisampled target throws its
      // samples away, so the second pass starts by putting the first one back.
      this.back = new T.Mesh(tri, qmat('uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor = texture2D(t, vUv); }', { t: { value: this.rt.texture } })); this.back.frustumCulled = false; this.back.renderOrder = -1000; this.back.layers.set(1); scene.add(this.back);
      this.sz = new T.Vector2(); this.v = new T.Vector3();
    }
    size() {
      const s = this.r.getDrawingBufferSize(this.sz); if (this.rt.width === s.x && this.rt.height === s.y) return;
      this.rt.setSize(s.x, s.y); let w = s.x, h = s.y; this.mips.forEach((m) => { w = Math.max(2, w >> 1); h = Math.max(2, h >> 1); m.setSize(w, h); });
    }
    pass(mat, src, dst) { const R = this.r; mat.uniforms.t.value = src.texture; if (mat.uniforms.px) mat.uniforms.px.value.set(1 / src.width, 1 / src.height); this.quad.material = mat; R.setRenderTarget(dst); R.render(this.qs, this.qc); }
    render(camera, cockpit, shocks) {
      const R = this.r, M = this.mips, S = this.scene; this.size();
      R.setRenderTarget(this.rt); this.back.visible = false; R.render(S, camera);
      const au = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false;
      if (cockpit) { this.back.visible = true; camera.layers.set(1); R.render(S, camera); camera.layers.set(0); }
      const ac = R.autoClear; R.autoClear = false;
      this.pass(this.first, this.rt, M[0]); for (let i = 1; i < LV; i++) this.pass(this.down, M[i - 1], M[i]);
      for (let i = LV - 1; i > 0; i--) this.pass(this.up, M[i], M[i - 1]);
      const U = this.fin.uniforms; U.asp.value = camera.aspect; U.seed.value = (U.seed.value + 7.3) % 97;
      for (let i = 0; i < 2; i++) { const s = shocks && shocks[i], u = U.shock.value[i]; u.w = 0; if (!s) continue; const d = this.v.copy(s.p).distanceTo(camera.position); this.v.copy(s.p).project(camera); if (this.v.z > 1) continue;
        u.set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5, s.r / Math.max(d, 1) / Math.tan(camera.fov * 0.008727) * 0.5, s.k); }
      this.pass(this.fin, this.rt, null); R.autoClear = ac; R.shadowMap.autoUpdate = au;
    }
  }
  G.Post = Post;
})();
