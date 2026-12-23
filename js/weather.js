// Weather: up to six separate patches ("cells") of rain, thunderstorm or fog, each covering only part of the map.
//  - looks: every surface already goes through the fog step of its shader, so that is where a cell absorbs light. The path of
//    the view ray through each cell is worked out exactly, so rain curtains, fog banks and cloud interiors need no extra
//    geometry, can be flown through, and cost next to nothing when the sky is clear. That sum is done once a frame for a coarse
//    grid of points filling the view (80 x 45 directions, 24 distances); surfaces then only look the answer up
//  - air: wind that grows with height, turbulence, and in storms an updraft beside a microburst that spreads out at the ground
//  - numbers: visibility follows the rain rate (Atlas), fog is set by its visibility (Koschmieder), drops fall at 9 m/s
(function () {
  'use strict';
  const T = THREE, clamp = G.clamp, smoothstep = G.smoothstep, MAX = 6;

  // ---------- shader side
  // U[0]: number of cells, how deep the camera is inside a cloud, output exponent, haze density. Then three per cell:
  // centre x, z, radius, kind | absorption below, absorption in cloud, cloud base (or fog top), cloud top | shade, brightness below, at the top, lightning
  const NU = 4 + MAX * 3, NA = NU + 5, U = Array.from({ length: NA }, () => new T.Vector4()), WU = { value: U }, SC = T.ShaderChunk;
  // three rows that turn a direction from the eye into a place on the screen; then five numbers for the time of day (see js/sky.js)
  U[0].z = 1;
  const GX = 80, GY = 45, GZ = 24, COLS = 8, D0 = 40, D1 = 160000, fl = (v) => v.toFixed(1); // the grid of points, packed as a sheet of 8 x 3 tiles, one per distance; fog has a second such sheet above the first
  const grid = new T.WebGLRenderTarget(GX * COLS, GY * GZ / COLS * 2, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
  const WT = { value: [grid.texture] }; // in a list, because three.js copies a bare texture for each material
  SC.common += `
    uniform vec4 uWx[${NA}]; uniform sampler2D uWxT[1]; float gWx = 1.0; vec4 gWv; bool gWd = false; bool wxNF = false;
    // the colour of distant haze: warm towards a low sun, blue away from it
    vec3 hazeAt(vec3 c, vec3 d){ vec4 a = uWx[${NU + 1}], b = uWx[${NU + 2}]; float k = (d.x * a.w + d.z * b.w) / max(length(d), 1e-3); return max(c + a.rgb * k + b.rgb * k * k, 0.0); }
    // how much sunlight reaches a point: dark under storm clouds, untouched above them
    float wxShade(vec3 p){
      float s = 1.0; int n = int(uWx[0].x);
      for (int i = 0; i < ${MAX}; i++) { if (i >= n) break; vec4 A = uWx[1 + i * 3], B = uWx[2 + i * 3], C = uWx[3 + i * 3]; vec2 q = (p.xz - A.xy) / A.z; float r2 = dot(q, q); if (r2 > 1.7) continue;
        float k = (1.0 - smoothstep(0.5, 1.3, sqrt(r2))) * (1.0 - smoothstep(B.z, B.w + 1.0, p.y)); s = s * (1.0 - C.x * k) + C.w * k * 0.35; }
      return s; }
    // weather between the eye (ro) and a point d away. x: brightness, y: how much it hides, z: distance to the middle of it.
    // ck scales the absorption of cloud, for sprites that are themselves the cloud. The cells come nearest first (see frame), and each
    // one only counts for as much as the ones in front of it let through: a storm far behind must not colour the rain you are in
    vec3 wxPath(vec3 ro, vec3 d, float ck){
      int n = int(uWx[0].x); if (n == 0) return vec3(0.0); float L = length(d), thr = 1.0, lum = 0.0, mid = 0.0;
      for (int i = 0; i < ${MAX}; i++) { if (i >= n) break; vec4 A = uWx[1 + i * 3], B = uWx[2 + i * 3], C = uWx[3 + i * 3]; if (wxNF && A.w > 2.5) continue;
        float rr = A.w < 2.5 ? A.z * 0.84 : A.z; vec2 o = (ro.xz - A.xy) / rr, v = d.xz / rr; float a = max(dot(v, v), 1e-9), b = dot(o, v), c = dot(o, o) - 1.0, q = b * b - a * c; if (q <= 0.0 && A.w > 2.5) continue;
        q = sqrt(max(q, 0.0)); float t0 = max((-b - q) / a, 0.0), t1 = min((-b + q) / a, 1.0); if (t1 <= t0 && B.y <= 0.0) continue;
        float dy = abs(d.y) < 0.01 ? 0.01 : d.y, tb = (B.z - ro.y) / dy; vec2 w = ro.xz + d.xz * clamp(tb, t0, max(t0, t1));
        float wob = sin(w.x * 0.0023 + 2.0 * sin(w.y * 0.0011)) * sin(w.y * 0.0019 + 1.3 * sin(w.x * 0.0013)) + 0.4 * sin(w.x * 0.0071 + w.y * 0.0053);
        tb = (B.z + wob * (A.w > 2.5 ? 0.12 * min(B.z, 220.0) : 90.0) - ro.y) / dy; float tt = (mix(B.z, B.w, mix(0.82, 1.0, uWx[0].y)) - ro.y) / dy; // where the ray crosses the base and the top
        // density falls off as 1 - r^2 from the middle, which integrates exactly along the ray
        #define WXI(x, y) max(0.0, -(c * ((y) - (x)) + b * ((y) * (y) - (x) * (x)) + a * ((y) * (y) * (y) - (x) * (x) * (x)) / 3.0))
        float l0 = d.y > 0.0 ? t0 : max(t0, tb), l1 = d.y > 0.0 ? min(t1, tb) : t1, low = 0.0, cld = 0.0;
        if (l1 > l0) { low = B.x * L * WXI(l0, l1); if (A.w < 2.5) { vec2 m = ro.xz + d.xz * (l0 + l1) * 0.5; low *= 0.85 + 0.5 * sin(m.x * 0.0021 + m.y * 0.0013) * sin(m.y * 0.0027 - m.x * 0.0009); }
          else { vec2 e = (w - A.xy) / A.z; low *= mix(1.0, smoothstep(0.02, 0.45, 1.0 - dot(e, e) + wob * 0.22), smoothstep(0.0, 120.0, ro.y - B.z)); } } // a fog bank has a ragged edge

        // seen from outside, the haze of a cloud stays hidden within its heap of sprites; it fills the whole cell once the eye is inside
        float c0 = t0, c1 = t1; if (B.y > 0.0) { float rc = mix(0.55, 1.0, uWx[0].y) / 0.84, rs = 1.0 / (rc * rc); a *= rs; b *= rs; c = (c + 1.0) * rs - 1.0; q = b * b - a * c; if (q <= 0.0) { c0 = c1 = 0.0; } else { q = sqrt(q); c0 = max((-b - q) / a, 0.0); c1 = min((-b + q) / a, 1.0); } }
        if (B.y > 0.0 && c1 > c0) { if (d.y > 0.0) { c0 = max(c0, tb); c1 = min(c1, tt); } else { c0 = max(c0, tt); c1 = min(c1, tb); } if (c1 > c0) cld = B.y * L * WXI(c0, c1) * ck; }
        float up = clamp((ro.y + d.y * (c0 + min(c1, c0 + 400.0 / L)) * 0.5 - B.z) / max(B.w - B.z, 1.0), 0.0, 1.0);
        float tau = low + cld; if (tau < 1e-5) continue; float hid = thr * (1.0 - exp(-tau)); thr *= exp(-tau);
        lum += hid * (low * (C.y + C.w * 0.3) + cld * (mix(C.y * 0.75, C.z, up * up) + C.w * 0.5)) / tau; mid += hid * (low * l0 + cld * c0) / tau; }
      float hide = 1.0 - thr; if (hide < 1e-4) return vec3(0.0); return vec3(lum / hide, hide, mid / hide * L); }
    // the same answer from the grid, for a point d away from the eye: brightness x hiding, hiding, distance (km) x hiding, sunlight reaching the point
    vec4 wxGet(vec3 d){
      float L = length(d), t = clamp(log2(L / ${fl(D0)}) * ${((GZ - 1) / Math.log2(D1 / D0)).toFixed(5)}, 0.0, ${fl(GZ - 1)}), i = min(floor(t), ${fl(GZ - 2)});
      vec2 q = clamp(vec2(dot(uWx[${NU - 3}].xyz, d), dot(uWx[${NU - 2}].xyz, d)) / max(dot(uWx[${NU - 1}].xyz, d), 1e-4) * 0.5 + 0.5, 0.0, 1.0) * vec2(${fl(GX - 1)}, ${fl(GY - 1)}) + 0.5;
      #define WXT(k) texture2D(uWxT[0], (q + vec2(mod(k, ${fl(COLS)}), floor((k) / ${fl(COLS)})) * vec2(${fl(GX)}, ${fl(GY)})) / vec2(${fl(GX * COLS)}, ${fl(GY * GZ / COLS * 2)}))
      vec4 r = mix(WXT(i), WXT(i + 1.0), t - i); r.xyz *= min(1.0, L / ${fl(D0)});
      if (uWx[${NU - 1}].w > 0.5) { vec4 f = mix(WXT(i + ${fl(GZ)}), WXT(i + ${fl(GZ + 1)}), t - i); if (f.x > 1e-6) { // fog lies in a thin flat layer, so how much of the ray is inside it is worked out here, exactly
        float y0 = cameraPosition.y, y1 = y0 + d.y, top = f.y / f.x, k = clamp((top - min(y0, y1)) / max(abs(d.y), 0.05), 0.0, 1.0), a = (1.0 - exp(-f.x * 0.01 * L * k)) * (1.0 - r.y);
        r.x += f.z / f.x * a; r.y += a; r.z += (y0 > top ? (1.0 - k) * L * 0.001 : 0.0) * a; } }
      return r; }
    // fog for the grid: mean absorption (x 100) over the part of the ray below its top, that x height of the top, that x brightness
    vec4 wxFog(vec3 ro, vec3 d){
      vec4 o = vec4(0.0); int n = int(uWx[0].x);
      for (int i = 0; i < ${MAX}; i++) { if (i >= n) break; vec4 A = uWx[1 + i * 3], B = uWx[2 + i * 3], C = uWx[3 + i * 3]; if (A.w < 2.5) continue;
        vec2 p = (ro.xz - A.xy) / A.z, v = d.xz / A.z; float a = max(dot(v, v), 1e-9), b = dot(p, v), c = dot(p, p) - 1.0, q = b * b - a * c; if (q <= 0.0) continue; q = sqrt(q);
        float dy = abs(d.y) < 0.01 ? 0.01 : d.y, t0 = max((-b - q) / a, 0.0), t1 = min((-b + q) / a, 1.0), tb = clamp((B.z - ro.y) / dy, 0.0, 1.0); vec2 w = ro.xz + d.xz * clamp(tb, t0, max(t0, t1));
        float wob = sin(w.x * 0.0023 + 2.0 * sin(w.y * 0.0011)) * sin(w.y * 0.0019 + 1.3 * sin(w.x * 0.0013)) + 0.4 * sin(w.x * 0.0071 + w.y * 0.0053), top = B.z + wob * 0.12 * min(B.z, 220.0);
        tb = clamp((top - ro.y) / dy, 0.0, 1.0); float s0 = d.y > 0.0 ? 0.0 : tb, s1 = d.y > 0.0 ? tb : 1.0, l0 = max(t0, s0), l1 = min(t1, s1); vec2 g = p + v * (d.y > 0.0 ? s1 : s0), e = (w - A.xy) / A.z;
        float m = s1 - s0 < 0.003 ? max(0.0, 1.0 - dot(g, g)) : l1 > l0 ? WXI(l0, l1) / (s1 - s0) : 0.0;
        m *= B.x * 100.0 * mix(1.0, smoothstep(0.02, 0.45, 1.0 - dot(e, e) + wob * 0.22), smoothstep(0.0, 120.0, ro.y - B.z)); o += vec4(m, m * top, m * (C.y + C.w * 0.3), 0.0); }
      return o; }
    vec3 wxSee(vec4 r){ return r.y > 0.002 ? vec3(r.x / r.y, r.y, r.z / r.y * 1000.0) : vec3(0.0); }
    vec3 wxMix(vec3 c, vec3 haze, vec3 w, float ex){ vec3 g = mix(haze, vec3(dot(haze, vec3(0.3, 0.5, 0.2))), 0.72) * pow(max(w.x, 0.0), ex); float k = w.z * uWx[0].w; return mix(c, mix(g, haze, 1.0 - exp(-k * k)), w.y); }
  `;
  SC.fog_pars_vertex = SC.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogW;');
  SC.fog_vertex = SC.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFogW = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;');
  SC.fog_pars_fragment = SC.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogW;');
  SC.fog_fragment = SC.fog_fragment.replace('#ifdef USE_FOG', '#ifdef USE_FOG\n\tvec3 hazeC = hazeAt(fogColor, vFogW);').replace('gl_FragColor.rgb, fogColor, fogFactor', 'gl_FragColor.rgb, hazeC, fogFactor').replace(/#endif\s*$/, '\n\tif (uWx[0].x > 0.5) { if (!gWd) gWv = wxGet(vFogW); vec3 wxp = wxSee(gWv); if (wxp.y > 0.0) gl_FragColor.rgb = wxMix(gl_FragColor.rgb, hazeC, wxp, uWx[0].z); }\n#endif');
  SC.envmap_physical_pars_fragment = SC.envmap_physical_pars_fragment.replace(/\* envMapIntensity/g, `* envMapIntensity * uWx[${NU}].x`); // reflections follow the light level
  SC.lights_fragment_end += `
    #ifdef USE_FOG
      if (uWx[0].x > 0.5) { gWv = wxGet(vFogW); gWd = true; gWx = gWv.w; reflectedLight.directDiffuse *= gWx; reflectedLight.directSpecular *= gWx * gWx; float wa = 0.38 + 0.62 * gWx; reflectedLight.indirectDiffuse *= wa; reflectedLight.indirectSpecular *= wa; }
    #endif`;
  Object.keys(T.ShaderLib).forEach((k) => { const u = T.ShaderLib[k].uniforms; if (u && u.fogColor) { u.uWx = WU; u.uWxT = WT; } });
  T.UniformsLib.fog.uWx = WU; T.UniformsLib.fog.uWxT = WT;

  // fills the grid: one small draw, before the frame
  const fillMat = new T.ShaderMaterial({ depthTest: false, depthWrite: false, fog: false, uniforms: { uWx: WU, eye: { value: new T.Vector3() }, vx: { value: new T.Vector3() }, vy: { value: new T.Vector3() }, vz: { value: new T.Vector3() } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `#include <common>
      uniform vec3 eye; uniform vec3 vx; uniform vec3 vy; uniform vec3 vz;
      void main(){ vec2 g = floor(gl_FragCoord.xy), k = floor(g / vec2(${fl(GX)}, ${fl(GY)})), q = (g - k * vec2(${fl(GX)}, ${fl(GY)})) / vec2(${fl(GX - 1)}, ${fl(GY - 1)}) * 2.0 - 1.0;
        vec3 d = normalize(vz + vx * q.x + vy * q.y) * ${fl(D0)} * exp2((k.x + k.y * ${fl(COLS)}) * ${(Math.log2(D1 / D0) / (GZ - 1)).toFixed(6)}); if (g.y >= ${fl(GY * GZ / COLS)}) { d = d * exp2(${(-Math.log2(D1 / D0) / (GZ - 1) * GZ).toFixed(6)}); gl_FragColor = uWx[${NU - 1}].w > 0.5 ? wxFog(eye, d) : vec4(0.0); return; }
        wxNF = true; vec3 w = wxPath(eye, d, 1.0);
        gl_FragColor = vec4(w.x * w.y, w.y, w.z * w.y * 0.001, wxShade(eye + d)); }` });
  const fillScene = new T.Scene(), fillCam = new T.Camera(), fillGeo = new T.BufferGeometry(); fillGeo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  { const m = new T.Mesh(fillGeo, fillMat); m.frustumCulled = false; fillScene.add(m); }
  function fillGrid(R, camera, fog) {
    camera.updateMatrixWorld(); const e = camera.matrixWorld.elements, P = camera.projectionMatrix.elements, u = fillMat.uniforms, n = NU - 3;
    u.eye.value.setFromMatrixPosition(camera.matrixWorld); u.vx.value.set(e[0], e[1], e[2]).multiplyScalar(1 / P[0]); u.vy.value.set(e[4], e[5], e[6]).multiplyScalar(1 / P[5]); u.vz.value.set(-e[8], -e[9], -e[10]);
    U[n].set(e[0] * P[0], e[1] * P[0], e[2] * P[0], 0); U[n + 1].set(e[4] * P[5], e[5] * P[5], e[6] * P[5], 0); U[n + 2].set(-e[8], -e[9], -e[10], fog ? 1 : 0);
    grid.scissorTest = !fog; grid.scissor.set(0, 0, GX * COLS, GY * GZ / COLS); const t = R.getRenderTarget(); R.setRenderTarget(grid); R.render(fillScene, fillCam); R.setRenderTarget(t);
  }

  // ---------- rain that streaks past the camera: one draw call, moved entirely by the GPU
  const BOX = 34, DROPS = 3600;
  function rainMesh() {
    const g = new T.InstancedBufferGeometry(), r = G.rng(404), s = new Float32Array(DROPS * 4); for (let i = 0; i < s.length; i++) s[i] = r();
    g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('seed', new T.InstancedBufferAttribute(s, 4)); g.instanceCount = 0;
    const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, uniforms: { off: { value: new T.Vector3() }, streak: { value: new T.Vector3(0, -0.2, 0) }, px: { value: 0.001 }, col: { value: new T.Vector4(1, 1, 1, 0.3) } },
      vertexShader: `#include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec4 seed; uniform vec3 off; uniform vec3 streak; uniform float px; varying float vA; varying vec2 vQ;
        void main(){ vec3 p = mod(seed.xyz * ${BOX.toFixed(1)} + off, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)}; float d = length(p), w = mix(0.0014, 0.0030, seed.w), wp = max(w, px * d * 0.75);
          vec3 s = cross(streak, p); s /= max(length(s), 1e-4); vec3 q = p + streak * (position.y - 0.5) * (0.7 + 0.5 * seed.w) + s * position.x * wp; vQ = position.xy;
          vA = min(1.0, w / wp * 1.6) * smoothstep(0.8, 2.6, d) * smoothstep(${(BOX / 2).toFixed(1)}, ${(BOX / 3).toFixed(1)}, d); gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + q, 1.0);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader: `#include <common>
        #include <logdepthbuf_pars_fragment>
        uniform vec4 col; varying float vA; varying vec2 vQ;
        void main(){
          #include <logdepthbuf_fragment>
          gl_FragColor = vec4(col.rgb, col.a * vA * (1.0 - vQ.x * vQ.x) * smoothstep(0.0, 0.25, vQ.y) * smoothstep(1.0, 0.6, vQ.y));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; return m;
  }

  // ---------- lightning: a jagged channel with branches, rebuilt for every strike
  const SEG = 170;
  function boltMesh() {
    const g = new T.BufferGeometry(), idx = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(SEG * 12), 3).setUsage(T.DynamicDrawUsage)); for (let i = 0; i < SEG; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); g.setIndex(idx);
    const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: 0xffffff, fog: false, side: T.DoubleSide, transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; return m;
  }

  const KINDS = { rain: 1, storm: 2, fog: 3 }, NAMES = { rain: 'Rain', storm: 'Thunderstorm', fog: 'Fog' };
  const MODES = [['random', 'Random'], ['clear', 'Clear skies'], ['rain', 'Rain showers'], ['storm', 'Thunderstorms'], ['fog', 'Fog']];
  const compass = (dx, dz) => ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round((Math.atan2(dx, -dz) * 57.2958 + 360) / 45) % 8];
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(6.2832 * Math.random());

  class Weather {
    constructor(scene, world) {
      this.world = world; this.cells = []; this.order = []; this.amb = new T.Vector3(); this.wind = new T.Vector3(); this.mean = new T.Vector3(); this.gust = new T.Vector3(); this.roll = 0; this.n1 = [0, 0, 0, 0]; this.n2 = [0, 0, 0, 0];
      this.rain = rainMesh(); this.bolt = boltMesh(); scene.add(this.rain, this.bolt); this.off = new T.Vector3(); this.cam = new T.Vector3(); this.camV = new T.Vector3(); this.now = 0; this.shearF = 0; this.tail = 0; this.strikes = []; this.version = 0; this.rate = 0; this.view = { rain: 0, cloud: 0, sigma: 0, kind: '' };
      this.air = { rain: 0, cloud: 0, sigma: 0, kind: '' };
    }
    get active() { return this.cells.length > 0; }

    // choose the weather for a flight. at: the place the player will be flying round; dir: which way they are heading
    setup(mode, at, dir) {
      const r = G.rng((Math.random() * 4294967296) >>> 0); this.r = r; this.cells = []; this.strikes.length = 0; this.bolt.visible = false; this.mode = mode; this.shearF = 0; this.n1.fill(0); this.n2.fill(0); this.gust.set(0, 0, 0); this.roll = 0;
      let kinds = [];
      if (mode === 'random') { if (!r.chance(0.3)) { if (r.chance(0.35)) { for (let i = r.int(1, 3); i > 0; i--) kinds.push('fog'); for (let i = r.int(0, 2); i > 0; i--) kinds.push('rain'); } else for (let i = r.int(2, 5); i > 0; i--) kinds.push(r.chance(0.5) ? 'storm' : 'rain'); } } else if (mode !== 'clear') for (let i = 0; i < 4; i++) kinds.push(mode);
      const foggy = kinds.indexOf('fog') >= 0, stormy = kinds.indexOf('storm') >= 0, sp = !kinds.length ? 0 : foggy ? r.range(0.5, 2) : stormy ? r.range(4, 8) : r.range(3, 6), wa = r.range(-1, 1); // fog only forms in nearly still air
      this.amb.set(Math.cos(wa) * sp, 0, Math.sin(wa) * sp); // mostly from the west
      if (mode === 'random') for (let i = kinds.length - 1; i > 0; i--) { const j = r.int(0, i), k = kinds[i]; kinds[i] = kinds[j]; kinds[j] = k; }
      kinds.forEach((k, i) => {
        const c = this._make(k); let a = Math.atan2(dir.z, dir.x) + r.range(-0.45, 0.45), d = 0;
        if (i === 0 && mode !== 'random') d = k === 'storm' ? c.R * 1.45 : k === 'rain' ? c.R * 0.45 : c.R * 0.2; // a chosen kind is there to be met straight away
        else if (i === 0 && r.chance(0.7)) { d = r.range(9000, 24000); a += r.range(-0.8, 0.8); }
        if (d) this._put(c, at.x + Math.cos(a) * d, at.z + Math.sin(a) * d); else if (!this._place(c)) return;
        c.age = r.range(120, c.life * 0.5); this.cells.push(c); // already going when the flight starts
      });
      this.version++; this.update(0, null); return this;
    }
    _make(kind) {
      const r = this.r, c = { kind, k: KINDS[kind], flash: 0, next: r.range(2, 8), t: r.range(0, 200), life: r.range(1100, 2400), age: 0, fade: 1, burst: 0 };
      if (kind === 'storm') { c.R = r.range(5600, 8600); c.mm = r.range(55, 110); c.base = r.range(1000, 1400); c.top = r.range(9500, 11500); c.sc = 0.02; c.shade = 0.88; }
      else if (kind === 'rain') { c.R = r.range(6500, 11500); c.mm = r.range(4, 18); c.base = r.range(900, 1300); c.top = c.base + r.range(1500, 2400); c.sc = 0.012; c.shade = 0.66; }
      else { c.R = r.range(4200, 8000); c.mm = 0; c.vis = r.range(220, 800); c.depth = r.range(110, 260); c.sc = 0; c.shade = 0.3; }
      c.sig = kind === 'fog' ? 3.912 / c.vis : 3.37e-4 * Math.pow(c.mm, 0.63); // absorption per metre: visibility = 3.912 / absorption
      return c;
    }
    _put(c, x, z) { c.x = x; c.z = z; if (c.k === 3) { c.base = Math.max(this.world.groundHeight(x, z), G.SEA) + c.depth; c.top = c.base + 1; } else c.puffs = this._puffs(c); }
    _place(c) { // rain and fog are rare over desert, and fog settles on low ground
      const r = this.r;
      for (let i = 0; i < 40; i++) { const x = r.range(-68000, 42000), z = r.range(-58000, 58000); if (r() < G.desertF(x, z) * 0.75 || (c.k === 3 && this.world.groundHeight(x, z) > 140)) continue;
        if (this.cells.some((o) => o !== c && Math.hypot(o.x - x, o.z - z) < (o.R + c.R) * 1.05)) continue; this._put(c, x, z); return true; }
      return false;
    }
    // cloud heaps drawn by the game's cloud sprites, placed relative to the middle of the cell
    _puffs(c) {
      const r = this.r, P = [], R = c.R, H = c.top - c.base, wl = this.amb.length() || 1, wx = this.amb.x / wl, wz = this.amb.z / wl;
      const add = (rad, y, sz, sh, al, wear, sx) => { const a = r() * 6.283; P.push([Math.cos(a) * rad + wx * (sx || 0), y, Math.sin(a) * rad + wz * (sx || 0), sz, sh * 0.96, sh * 0.98, sh * 1.03, al, r() * 6.283, r() * 0.999, wear]); };
      if (c.k === 2) {
        for (let i = 0; i < 26; i++) add(Math.sqrt(r()) * R * 0.98, c.base + r.range(250, 700), r.range(2600, 3800), r.range(0.2, 0.3), 0.95, 0.15);
        for (let i = 0; i < 64; i++) { const h = Math.pow((i + r()) / 64, 0.9); add(R * (0.86 - 0.42 * Math.sin(h * 2.2) + r.range(-0.08, 0.08)), c.base + 900 + h * (H - 1900), r.range(2700, 4300), 0.32 + 0.72 * smoothstep(0, 0.55, h), 0.95, 0.12, h * R * 0.12); }
        for (let i = 0; i < 40; i++) { const q = Math.sqrt(r()); add(q * R * 1.45, c.top - 500 + r.range(-250, 350) * (1 - q), r.range(2600, 4200) * (1.1 - 0.35 * q), 1.02, 0.8 - 0.4 * q, 0.2 + 0.3 * q, R * 0.4); } // the anvil, blown downwind
      } else for (let i = 0; i < 74; i++) { const q = Math.sqrt(r()), h = r(); add(q * R * 1.05, c.base + 350 + h * (H - 500) * (1 - q * 0.5), r.range(2400, 3900), 0.36 + 0.6 * h, 0.9 - 0.3 * q, 0.2 + 0.2 * q); }
      return P;
    }

    // what the weather is like at one point
    at(x, y, z, o) {
      o.rain = o.cloud = o.under = o.sigma = 0; o.kind = ''; let best = 0;
      for (let i = 0; i < this.cells.length; i++) { const c = this.cells[i], d2 = ((x - c.x) * (x - c.x) + (z - c.z) * (z - c.z)) / (c.R * c.R), q = 1 - d2; if (q <= 0) continue; const k = q * c.fade; let s = 0;
        if (y < c.base) { const kr = c.k < 3 ? Math.max(0, 1 - d2 / 0.7) * c.fade : k; s = c.sig * kr; if (c.k < 3) { o.rain = Math.max(o.rain, c.mm * kr); o.under = Math.max(o.under, clamp(k * 3, 0, 1)); } } else if (y < c.top && c.sc) { s = c.sc * k; o.cloud = Math.max(o.cloud, clamp(k * 4, 0, 1)); }
        o.sigma += s; if (s > best) { best = s; o.kind = c.kind; } }
      return o;
    }
    // the steady wind at a point, before turbulence. agl: height above the ground
    flow(x, y, z, agl, o) {
      const p = Math.min(1.8, Math.pow(Math.max(agl, 3) / 10, 0.14)); o.set(this.amb.x * p, 0, this.amb.z * p); let sg = this.amb.length() * 0.11 * p * (1 - 0.7 * smoothstep(300, 1500, agl)); // wind is slowed by the ground
      const wl = this.amb.length() || 1, wx = this.amb.x / wl, wz = this.amb.z / wl;
      for (let i = 0; i < this.cells.length; i++) {
        const c = this.cells[i]; if (c.k === 3) continue; const dx = x - c.x, dz = z - c.z, d2 = dx * dx + dz * dz, R2 = c.R * c.R; if (d2 > R2 * 2.6) continue;
        const q = Math.max(0, 1 - d2 / R2) * c.fade; if (c.k === 1) { sg += 0.9 * q; o.y -= 0.8 * q * smoothstep(0, 400, agl); continue; }
        // microburst (Oseguera and Bowles): rain-cooled air falls, then rushes outwards along the ground
        const bx = dx - wx * c.R * 0.3, bz = dz - wz * c.R * 0.3, rr = bx * bx + bz * bz, Rb = c.R * 0.24, e = Math.exp(-rr / (Rb * Rb)), zs = 220, ep = 35, lam = 13 / (zs - ep) * c.burst * c.fade * (1 - smoothstep(c.base + 1200, c.base + 3500, y)), h = Math.max(agl, 0);
        const f = lam * (rr > 1 ? Rb * Rb / (2 * rr) * (1 - e) : 0.5) * (Math.exp(-h / zs) - Math.exp(-h / ep)); o.x += bx * f; o.z += bz * f; o.y -= lam * e * (ep * (Math.exp(-h / ep) - 1) - zs * (Math.exp(-h / zs) - 1));
        const ux = dx + wx * c.R * 0.32, uz = dz + wz * c.R * 0.32, Ru = c.R * 0.3; o.y += 17 * c.fade * Math.exp(-(ux * ux + uz * uz) / (Ru * Ru)) * smoothstep(400, 3500, y) * (1 - smoothstep(c.top * 0.75, c.top, y)); // warm air feeding the storm
        sg += c.fade * (y > c.top + 500 ? 0.5 : 7 * q + 1.1 * Math.max(0, 1 - d2 / (R2 * 2.6)));
      }
      this.sigma = sg; return o;
    }

    update(dt, f) {
      this.now += dt; let moved = false;
      for (let i = 0; i < this.cells.length; i++) {
        const c = this.cells[i]; c.age += dt; c.t += dt; c.fade = smoothstep(0, 120, c.age) * (1 - smoothstep(c.life - 150, c.life, c.age));
        if (c.age > c.life) { const n = this._make(c.kind); if (this._place(n)) { this.cells[i] = n; n.fade = 0; } else c.age = 0; moved = true; continue; } // storms die out and new ones build elsewhere
        if (c.k < 3) { c.x += this.amb.x * 1.5 * dt; c.z += this.amb.z * 1.5 * dt; }
        c.flash = c.flash > 0.004 ? c.flash * Math.exp(-9 * dt) : 0;
        if (c.k === 2) { c.burst = 0.45 + 0.55 * Math.pow(Math.sin(c.t * 0.021), 2); if (dt && (c.next -= dt) <= 0) { c.next = 1.5 + Math.random() * 8 / Math.max(0.3, c.fade); if (c.fade > 0.3) this._strike(c, f); } }
      }
      if (moved) this.version++;
      for (let i = this.strikes.length - 1; i >= 0; i--) { // several return strokes down the same channel
        const s = this.strikes[i]; s.t += dt; let b = 0; s.st.forEach((q) => { if (s.t >= q[0]) b = Math.max(b, q[1] * Math.exp(-(s.t - q[0]) * 26)); if (s.t >= q[0] && !q[2]) { q[2] = true; s.c.flash = Math.max(s.c.flash, q[1] * (s.ground ? 1.2 : 0.9)); } });
        if (s.ground) { this.bolt.visible = b > 0.02; this.bolt.material.color.setRGB(9 * b, 10 * b, 13 * b); this.bolt.material.opacity = Math.min(1, b * 3) * s.k; }
        if (s.t > 0.6) { if (s.ground) this.bolt.visible = false; this.strikes.splice(i, 1); }
      }
      if (G.fx) { if (this.active) G.fx.wind.set(this.amb.x * 1.3, 0, this.amb.z * 1.3); else G.fx.wind.set(5, 0, 2); } // smoke drifts with it
      if (!f) return;
      if (!this.active || f.pos.y > 20000) { this.wind.set(0, 0, 0); f.wind.set(0, 0, 0); f.gustRoll = 0; f.wet = 0; this.air.rain = this.air.cloud = this.air.sigma = 0; this.shearF = 0; return; }
      const agl = Math.max(0, f.agl), m = this.flow(f.pos.x, f.pos.y, f.pos.z, agl, this.mean), V = Math.max(f.V, 12), sg = this.sigma * (f.onGround ? 0.35 : 1);
      // turbulence: random gusts whose size depends on height (Dryden), met sooner the faster you fly
      const L = clamp(agl, 60, 530), k = Math.min(1, V / L * dt), k2 = Math.min(1, V / L * 3 * dt), n1 = this.n1, n2 = this.n2;
      for (let i = 0; i < 4; i++) { n1[i] += -n1[i] * k + Math.sqrt(2 * k) * gauss(); n2[i] += (n1[i] - n2[i]) * k2; }
      this.gust.set(n2[0], n2[1] * (f.onGround ? 0 : 1), n2[2]).multiplyScalar(sg * 1.15); this.wind.copy(m).add(this.gust);
      if (f.onGround) this.wind.y = 0;
      f.wind.copy(this.wind); f.gustRoll = n2[3] * sg * 0.05 * clamp(14 / (f.spec.span || 14), 0.2, 1); this.at(f.pos.x, f.pos.y, f.pos.z, this.air); f.wet = clamp(this.air.rain / 6, 0, 1);
      // windshear (F-factor): how fast the changing wind is eating the aircraft's energy
      const hv = Math.hypot(f.vel.x, f.vel.z); if (hv > 25 && dt > 0) { const tail = (m.x * f.vel.x + m.z * f.vel.z) / hv, F = (tail - this.tail) / dt / 9.81 - m.y / hv; this.tail = tail; this.shearF += (clamp(F, -1, 1) - this.shearF) * Math.min(1, dt / 1.2); } else this.shearF = 0;
    }

    _strike(c, f) {
      const ground = Math.random() < 0.4 && !this.strikes.some((s) => s.ground), a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * c.R * 0.6, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, st = []; let t = 0;
      for (let i = 0, n = 2 + Math.floor(Math.random() * 3); i < n; i++) { st.push([t, i ? 0.35 + Math.random() * 0.5 : 1]); t += 0.05 + Math.random() * 0.07; }
      const cam = this.cam, dist = Math.hypot(x - cam.x, z - cam.z, Math.min(0, c.base - cam.y)); this.strikes.push({ c, t: 0, st, ground, k: 1 / (1 + c.sig * Math.min(dist, c.R) * 0.04) });
      if (ground) this._channel(x, c.base + 300, z, dist);
      G.audio.thunder(dist, ground); if (G.fx && dist < 6000) G.fx.flash = Math.max(G.fx.flash, 0.4 * (1 - dist / 6000));
      if (f && this.onHit && !f.onGround && !f.crashed && f.pos.y > c.base * 0.5 && f.pos.y < c.top && Math.hypot(f.pos.x - c.x, f.pos.z - c.z) < c.R * 0.6 && Math.random() < 0.05) this.onHit();
    }
    _channel(x, y, z, dist) {
      const P = this.bolt.geometry.attributes.position, A = P.array, cam = this.cam; let n = 0; const gy = this.world.groundHeight(x, z), H = y - gy;
      const run = (x0, y0, z0, dx, dy, dz, seg, wid, main) => { let px = x0, py = y0, pz = z0, ox = 0, oz = 0; const j = H * 0.028;
        for (let i = 1; i <= seg && n < SEG; i++) { const t = i / seg; ox += (Math.random() - 0.5) * j * 2; oz += (Math.random() - 0.5) * j * 2; const qx = x0 + dx * t + ox, qy = y0 + dy * t, qz = z0 + dz * t + oz;
          let sx = (qy - py) * (pz - cam.z) - (qz - pz) * (py - cam.y), sy = (qz - pz) * (px - cam.x) - (qx - px) * (pz - cam.z), sz = (qx - px) * (py - cam.y) - (qy - py) * (px - cam.x); const l = wid * (1 - t * 0.6 * (main ? 0.3 : 1)) / (Math.hypot(sx, sy, sz) || 1); sx *= l; sy *= l; sz *= l;
          A.set([px - sx, py - sy, pz - sz, px + sx, py + sy, pz + sz, qx + sx, qy + sy, qz + sz, qx - sx, qy - sy, qz - sz], n++ * 12);
          if (main && i < seg * 0.8 && Math.random() < 0.13) { const h = H * (0.12 + Math.random() * 0.2), a = Math.random() * 6.283; run(qx, qy, qz, Math.cos(a) * h * 0.9, -h, Math.sin(a) * h * 0.9, 12, wid * 0.45, false); }
          px = qx; py = qy; pz = qz; } };
      const w = Math.max(2.5, dist * 0.0017); run(x, y, z, (Math.random() - 0.5) * H * 0.4, -H, (Math.random() - 0.5) * H * 0.4, 56, w, true);
      A.fill(0, n * 12); P.needsUpdate = true;
    }

    // call once the camera has its final place for the frame
    frame(dt, camera, pxA, density, post, quality) {
      const p = camera.position, n = this.cells.length, on = p.y < 60000, V = this.view; if (dt > 0) this.camV.copy(p).sub(this.cam).multiplyScalar(1 / dt); const jump = this.camV.lengthSq() > 9e6; this.cam.copy(p);
      const bright = 1 / Math.max(0.05, Math.min(1, G.Sky.level * 1.4)); // a flash is as strong by night as by day, so against a dark sky it lights up far more
      this.at(p.x, p.y, p.z, V); U[0].set(n, Math.max(V.cloud, V.under), post ? 1 : 0.4545, density);
      const near = this.order; near.length = 0; for (let i = 0; i < n; i++) { const c = this.cells[i]; c.pw = (c.x - p.x) * (c.x - p.x) + (c.z - p.z) * (c.z - p.z) - c.R * c.R; near.push(c); } near.sort((a, b) => a.pw - b.pw); // for circles that do not overlap this is the order any line of sight meets them in
      for (let i = 0; i < n; i++) { const c = near[i], k = c.fade; U[1 + i * 3].set(c.x, c.z, c.R, c.k); U[2 + i * 3].set(c.sig * k * (c.k < 3 ? 1.25 : 1.4), c.sc * k, c.base, c.top);
        U[3 + i * 3].set(c.shade * k, c.k === 3 ? 0.95 + 0.4 * smoothstep(c.base - 60, c.base + 200, p.y) : c.k === 2 ? 0.3 : 0.5, c.k === 2 ? 1.25 : 1.15, c.flash * bright); }
      if (n) fillGrid(G.game.renderer, camera, this.cells.some((c) => c.k === 3));
      const m = this.rain, rk = on && !jump ? clamp(Math.sqrt(V.rain / 60), 0, 1) : 0; m.visible = rk > 0.04;
      if (m.visible) { // drops fall at 9 m/s in the moving air; what you see is their motion past the camera while the eye's shutter is open
        const u = m.material.uniforms, a = this.amb, vx = a.x * 1.3 - this.camV.x, vy = -9 - this.camV.y, vz = a.z * 1.3 - this.camV.z, o = u.off.value, v = Math.hypot(vx, vy, vz), ex = Math.min(0.02, 2.8 / v);
        ['x', 'y', 'z'].forEach((q, i) => { const e = o[q] + [vx, vy, vz][i] * dt; o[q] = e - Math.floor(e / BOX) * BOX; }); u.streak.value.set(vx, vy, vz).multiplyScalar(ex); u.px.value = pxA; const la = G.Sky.amb; u.col.value.set(0.5 * la[0], 0.55 * la[1], 0.6 * la[2], 0.2 + 0.14 * rk); m.geometry.instanceCount = Math.floor(DROPS * rk * clamp(quality, 0.4, 1));
      }
      G.WX.glass.value.set(clamp(V.rain / 25, 0, 1), this.now % 1000, clamp(this.camV.length() / 80, 0, 1));
    }
    off_() { U[0].x = 0; this.rain.visible = this.bolt.visible = false; }

    // one line about the weather nearest to a place
    report(at) {
      if (!this.cells.length) return 'Clear skies, no wind';
      let b = null, bd = 1e12; this.cells.forEach((c) => { const d = Math.hypot(c.x - at.x, c.z - at.z) - c.R; if (d < bd) { bd = d; b = c; } });
      return NAMES[b.kind] + (bd < 0 ? ' here' : ' ' + Math.max(1, Math.round(bd / 1000)) + ' km to the ' + compass(b.x - at.x, b.z - at.z)) + ' · wind ' + this.windText();
    }
    windText(w) { w = w || this.amb; const s = Math.hypot(w.x, w.z); return s < 0.5 ? 'calm' : String(Math.round((Math.atan2(-w.x, w.z) * 57.2958 + 360) % 360 / 10) * 10 || 360).padStart(3, '0') + '° ' + Math.round(s * G.KTS) + ' kt'; }
  }
  G.WX = { u: WU, t: WT, S0: NU, sky: U.slice(NU), glass: { value: new T.Vector3() }, MODES, MAX, Weather, PUFFS: 135 };
})();
