// The life of the two who live in the devhouse. Haimouni and Yoshi each decide for themselves what to do next, by the hour, the weather
// and what they did last; some things they do together. They walk there along the ways of the house and garden, and do it with
// the things it takes. Everything here is in the house's own coordinates (see home.js); nothing runs while nobody is near.
(function () {
  'use strict';
  const T = THREE, V3 = T.Vector3, PI = Math.PI, clamp = G.clamp, H = G.Home, FL = H.FL, UP = H.UP, GD = G.GARDEN;
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
  const E = PI / 2, W = -PI / 2, N = PI, S = 0; // the way someone faces: S is +z (the front), E is +x

  // ---------- the ways: places [x, z, upstairs] and which can be walked between
  const NODE = {
    porch: [-0.1, 5.2], step: [-0.1, 7.5], hallF: [-0.1, 2.95], hallM: [-0.1, 1.05], hallB: [-0.1, -4.4], back: [-0.1, -8.4], stair: [1.75, 2.75], top: [1.75, -3.15, 1],
    lr1: [-2.3, 1.05], lr2: [-3.0, -0.6], lr3: [-5.0, -0.55], lrL: [-5.15, 0.55], lrR: [-5.15, 1.45], lrArm: [-6.2, -0.55], piano: [-2.45, 2.05], dance: [-2.75, 0.55],
    st1: [-2.0, -4.4], st2: [-4.2, -4.5], desk: [-5.2, -4.7], bag: [-3.75, -4.75], models: [-6.1, -3.1],
    kB: [3.2, -5.2], kSink: [5.3, -5.55], kStove: [7.0, -5.55], kR: [7.3, -4.2], kF: [6.95, -2.45], kI: [5.3, -2.35], kL: [3.55, -2.6], diF: [3.2, 2.95], diL: [3.75, 0.9], diN: [3.95, -0.45], diS: [3.95, 2.35], e1: [5.05, -0.45], e2: [5.05, 2.35],
    up1: [-0.1, -3.4, 1], up0: [-0.1, -4.72, 1], up2: [-0.1, -0.1, 1], up3: [-0.1, 2.95, 1], balc: [-0.1, 4.9, 1], balcR: [0.9, 5.45, 1], balcL: [-0.9, 5.45, 1],
    br1: [-2.3, -0.1, 1], br2: [-5.2, -0.45, 1], brH: [-6.4, -0.85, 1], br3: [-5.0, 2.35, 1], brY: [-6.4, 2.35, 1], ward: [-3.6, -1.2, 1], vanity: [-2.5, 2.6, 1],
    ba1: [-2.2, -4.75, 1], sinkL: [-4.8, -5.75, 1], sinkR: [-4.0, -5.75, 1],
    ar1: [3.1, 2.95, 1], easel: [5.75, 1.9, 1], pots: [5.1, 0.05, 1], li1: [3.2, -4.7, 1], chair: [6.3, -4.2, 1], shelfA: [4.5, -2.1, 1], shelfB: [6.6, -2.1, 1],
    benchP: [1.9, 5.25], p1: [-0.7, 9.8], p2: [-1.2, 13], p3: [-1.4, 17.5], p4: [-0.5, 22], frL: [-3, 8.4], bedA1: [-6.9, 16.4], bedA2: [-8.2, 20.4], bedWL: [-6, 7.35], fL: [-9.9, 7.6], sL: [-10.4, 1], sL2: [-10.4, -7.5], bedB1: [-17.1, 3.6], bedB2: [-19, -1.0], veg1: [-19.3, -12.15], vegE: [-16.6, -12.15], veg2: [-15.8, -7.9], vegW: [-20.6, -7.9], frR: [3.2, 8.4], borR: [6, 5.95], fR: [9.9, 7.6], sR: [11.4, 1], bedD: [11.0, -3], sR2: [11.2, -7.2], bedC1: [17.6, 2.2], bedC2: [19.6, 7.2], swing: [13.7, 6.2], ter: [2.5, -8.7], terE: [6.4, -8.6], tW: [4.6, -10.4], tE: [8.2, -10.4], bench: [15.3, -11.5], benchN: [14.8, -9.0], pond: [16.6, -8.8]
  };
  const EDGE = 'porch step,porch hallF,hallF hallM,hallM hallB,hallB back,hallF stair,stair top,hallM lr1,lr1 lr2,lr2 lr3,lr3 lrL,lrL lrR,lr3 lrArm,lr1 piano,lr1 dance,lr2 dance,hallB st1,st1 st2,st2 desk,st2 bag,st2 models,desk models,hallB kB,kB kSink,kSink kStove,kStove kR,kR kF,kF kI,kI kL,kB kL,hallF diF,diF diL,diL diN,diL diS,diF diS,diN kL,diN e1,diS e2,e1 kI,' +
    'top up1,up1 up2,up2 up3,up3 balc,balc balcR,balc balcL,up2 br1,br1 br2,br2 brH,br1 br3,br2 br3,br3 brY,br1 ward,br1 vanity,br3 vanity,up1 up0,up0 ba1,ba1 sinkR,ba1 sinkL,sinkR sinkL,up3 ar1,ar1 easel,ar1 pots,easel pots,up0 li1,li1 chair,li1 shelfA,shelfA shelfB,chair shelfB,' +
    'porch benchP,step p1,p1 p2,p2 p3,p3 p4,p1 frL,frL bedWL,bedWL fL,frL bedA1,p2 bedA1,p3 bedA1,bedA1 bedA2,p4 bedA2,fL bedA1,fL sL,sL sL2,fL bedB1,sL bedB1,bedB1 bedB2,sL bedB2,sL2 bedB2,sL2 veg2,veg2 vegW,bedB2 vegW,veg2 vegE,vegE veg1,sL2 vegE,p1 frR,frR borR,borR fR,frR fR,fR sR,fR swing,sR swing,sR bedD,bedD sR2,sR sR2,sR bedC1,swing bedC2,bedC1 sR2,back ter,ter terE,ter tW,terE tW,terE tE,terE sR2,sR2 benchN,benchN bench,sR2 pond,pond benchN,benchN tE,pond bedC1';
  const WAY = {}; for (const k in NODE) WAY[k] = []; EDGE.split(',').forEach((e) => { const [a, b] = e.split(' '), d = Math.hypot(NODE[a][0] - NODE[b][0], NODE[a][1] - NODE[b][1]); WAY[a].push([b, d]); WAY[b].push([a, d]); });
  function route(from, to) { // shortest way
    const D = { [from]: 0 }, P = {}, done = {}; for (;;) { let u = null; for (const k in D) if (!done[k] && (u === null || D[k] < D[u])) u = k; if (u === null) return [to]; if (u === to) break; done[u] = 1; WAY[u].forEach((e) => { const d = D[u] + e[1]; if (D[e[0]] === undefined || d < D[e[0]]) { D[e[0]] = d; P[e[0]] = u; } }); }
    const out = []; for (let k = to; k; k = P[k]) out.unshift(k); return out;
  }

  // ---------- more poses, on top of those in people.js
  const A = G.PERSON_ACTS, A0 = 0.49, mix = (base, o) => Object.assign({}, base, o);
  A.read = (t, at, him) => mix(A.sit(t), { armL: [-0.55, 0.05, -(A0 - 0.02)], armR: [-0.55, -0.05, A0 - 0.02], foreL: [-1.25, 0.45, 0], foreR: [-1.25, -0.45, 0], handL: [0, 0.9, 0], handR: [0, -0.9, 0], head: [0.3 + 0.03 * Math.sin(t * 0.4), 0.06 * Math.sin(t * 0.5), 0] });
  A.eat = (t) => { const k = Math.pow(Math.max(0, Math.sin(t * 0.9)), 2); return mix(A.sit(t), { spine: [0.12, 0, 0], armR: [-0.55 - 0.15 * k, 0, A0 - 0.14], foreR: [-1.15 - 0.95 * k, 0.35, 0], handR: [0.1, 0.5, 0], armL: [-0.45, 0, -(A0 - 0.12)], foreL: [-1.05, -0.25, 0], head: [0.16 - 0.05 * k, 0.12 * Math.sin(t * 0.33), 0] }); };
  A.sip = (t) => { const k = Math.pow(Math.max(0, Math.sin(t * 0.55)), 6); return mix(A.sit(t), { armR: [-0.35 - 0.3 * k, 0, A0 - 0.14], foreR: [-1.2 - 0.85 * k, 0.4, 0], handR: [0, 0.4, 0], head: [-0.06 * k, 0.3 * Math.sin(t * 0.23), 0] }); };
  A.sitTalk = (t) => mix(A.sit(t), { armR: A.talk(t).armR, foreR: A.talk(t).foreR, head: [0.02, 0.12 * Math.sin(t * 0.7), 0.05 * Math.sin(t * 1.2)] });
  A.watch = (t) => mix(A.sit(t), { spine: [0.2, 0, 0], armL: [-0.5, 0, -(A0 - 0.16)], armR: [-0.5, 0, A0 - 0.16], foreL: [-0.9, -0.5, 0], foreR: [-0.9, 0.5, 0], head: [-0.05 + 0.03 * Math.sin(t), 0, 0.04 * Math.sin(t * 0.6)] });
  A.cook = (t) => ({ spine: [0.1, 0, 0], armR: [-0.7, 0, A0 - 0.12], foreR: [-0.85 + 0.08 * Math.sin(t * 4), 0.15 * Math.cos(t * 4), 0], armL: [-0.35, 0, -(A0 - 0.1)], foreL: [-0.95, -0.2, 0], head: [0.32, 0.1 * Math.sin(t * 0.5), 0] });
  A.wash = (t) => ({ spine: [0.16, 0, 0], armL: [-0.62, 0, -(A0 - 0.15)], armR: [-0.62, 0, A0 - 0.15], foreL: [-0.75 + 0.12 * Math.sin(t * 5), -0.35, 0], foreR: [-0.75 - 0.12 * Math.sin(t * 5), 0.35, 0], head: [0.34, 0, 0] });
  A.paint = (t) => ({ armR: [-0.95 + 0.14 * Math.sin(t * 1.3), 0.12 * Math.sin(t * 0.7), A0 - 0.1], foreR: [-0.55 + 0.12 * Math.sin(t * 2.1), 0.1, 0], handR: [-0.1, 0.6, 0], armL: [-0.2, 0, -(A0 - 0.08)], foreL: [-1.3, -0.45, 0], head: [0.08, 0.08 * Math.sin(t * 0.6), 0.08 * Math.sin(t * 0.21)] });
  A.trim = (t) => { const c = 0.5 + 0.5 * Math.sin(t * 5); return { spine: [0.12, 0.15 * Math.sin(t * 0.5), 0], armL: [-0.85, 0, -(A0 - 0.02 - 0.12 * c)], armR: [-0.85, 0, A0 - 0.02 - 0.12 * c], foreL: [-0.55, -0.25, 0], foreR: [-0.55, 0.25, 0], head: [0.12, 0.15 * Math.sin(t * 0.5), 0] }; };
  A.play = (t) => { const s = (a, b) => Math.sin(t * a) * Math.sin(t * b); return mix(A.type(t), { armL: [-0.5, 0, -(A0 - 0.02 - 0.1 * s(0.9, 0.7))], armR: [-0.5, 0, A0 - 0.02 - 0.1 * s(0.8, 1.1)], spine: [0.1 + 0.04 * Math.sin(t * 1.2), 0, 0.05 * Math.sin(t * 0.8)], head: [0.12 + 0.05 * Math.sin(t * 1.2), 0, 0] }); };
  A.game = (t, at) => { const o = A.type(t), k = Math.sin(t * 0.37) > 0.6 ? 1 : 0; return mix(o, { spine: [0.24 + 0.05 * Math.sin(t * 0.8), 0.05 * Math.sin(t * 0.9), 0.07 * Math.sin(t * 0.9)], head: [0.1 + 0.03 * Math.sin(t * 1.7), 0.04 * Math.sin(t * 1.1), 0.08 * Math.sin(t * 0.9)], armR: [-0.42 - 0.05 * Math.sin(t * 2.3), 0.12, A0 - 0.02 + 0.03 * Math.sin(t * 1.9)], foreL: [o.foreL[0] - 0.1 * k, o.foreL[1], 0] }); };
  A.sleep = (t) => ({ y: 0.96, lie: 1, spine: [0.01 * Math.sin(t), 0, 0], armL: [0.05, 0, -(A0 - 0.12)], armR: [0.05, 0, A0 - 0.12], foreL: [-0.12, 0, 0], foreR: [-0.12, 0, 0], head: [0.12, 0.35, 0], thighR: [-0.05, 0, 0], footL: [0.5, 0, 0], footR: [0.5, 0, 0] });
  A.hold = () => ({}); // hands are set by hand
  A.gaze = (t) => ({ head: [-0.2, 0.25 * Math.sin(t * 0.3), 0], armL: [-0.45, 0, -(A0 - 0.1)], armR: [-0.45, 0, A0 - 0.1], foreL: [-0.55, -0.3, 0], foreR: [-0.55, 0.3, 0], spine: [0.1, 0, 0] });

  // ---------- what they carry, drawn upright at the hand (or between the two)
  const BOX = new T.BoxGeometry(1, 1, 1);
  function props() {
    const P = G.Parts, mat = G.homeLit(G.sunShadow(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: T.DoubleSide }))), out = {}, mk = (name, both, fill) => { const p = new P(); fill(p); const m = p.mesh(mat); m.visible = false; m.userData = { both }; out[name] = m; };
    mk('can', 0, (p) => { p.at(new T.CylinderGeometry(0.1, 0.11, 0.2, 18, 1, false), 0x3f7a8a, 0, -0.2, 0.02, 1, 1, 1); p.at(new T.TorusGeometry(0.085, 0.012, 8, 16, PI), 0x35687a, 0, -0.105, 0.02, 1, 1, 1, 0, PI / 2, 0); p.limb(0x3f7a8a, [0, -0.26, 0.11], [0, -0.09, 0.34], 0.018, 0.012); p.at(new T.CylinderGeometry(0.045, 0.02, 0.05, 14), 0xb8c0c4, 0, -0.07, 0.36, 1, 1, 1, 0.95); });
    mk('trowel', 0, (p) => { p.limb(0x8a5a3a, [0, 0, -0.03], [0, -0.03, 0.07], 0.014, 0.012); p.box(0xa8b0b4, 0, -0.07, 0.15, 0.06, 0.008, 0.14, 0.5); });
    mk('basket', 0, (p) => { p.at(new T.CylinderGeometry(0.15, 0.11, 0.14, 18, 1, true), 0xb08048, 0, -0.27, 0, 1, 1, 1); p.at(new T.CylinderGeometry(0.11, 0.11, 0.01, 18), 0x9a6e3c, 0, -0.335, 0, 1, 1, 1); p.at(new T.TorusGeometry(0.14, 0.009, 6, 20, PI), 0x9a6e3c, 0, -0.2, 0, 1, 1.35, 1); for (let i = 0; i < 12; i++) { const a = i * 2.4, d = 0.028 * Math.sqrt(i); p.at(new T.SphereGeometry(1, 7, 5), [0xe8304f, 0xffffff, 0xff9ab4, 0xf4c84a][i % 4], Math.cos(a) * d, -0.19 + (i % 3) * 0.012, Math.sin(a) * d, 0.034, 0.028, 0.034); } });
    mk('book', 1, (p) => { [-1, 1].forEach((s) => { p.box(0x7a2f2a, s * 0.075, 0.03, 0.02, 0.155, 0.006, 0.215, 0, 0, s * 0.28); p.box(0xf6efdc, s * 0.073, 0.042, 0.02, 0.145, 0.014, 0.2, 0, 0, s * 0.28); }); });
    mk('cup', 0, (p) => { p.at(new T.CylinderGeometry(0.038, 0.032, 0.085, 16), 0xe8e4da, 0, 0.02, 0.03, 1, 1, 1); p.at(new T.CylinderGeometry(0.034, 0.034, 0.004, 16), 0x3a2014, 0, 0.056, 0.03, 1, 1, 1); });
    mk('fork', 0, (p) => p.box(0xc8d0d4, 0, 0.01, 0.07, 0.012, 0.006, 0.17)); mk('spoon', 0, (p) => p.limb(0xa87848, [0, 0.03, 0], [0, -0.13, 0.14], 0.009, 0.014));
    mk('brush', 0, (p) => { p.limb(0x8a5a3a, [0, -0.01, -0.06], [0, 0.03, 0.13], 0.006, 0.005); p.at(new T.SphereGeometry(1, 8, 6), 0xd8304a, 0, 0.034, 0.15, 0.009, 0.009, 0.022); });
    mk('shears', 1, (p) => { [-1, 1].forEach((s) => { p.limb(0x8a3a2a, [s * 0.09, 0, -0.02], [s * 0.012, 0.0, 0.16], 0.014, 0.012); p.box(0xb8c0c4, -s * 0.02, 0, 0.29, 0.035, 0.006, 0.26, 0, -s * 0.12); }); });
    return out;
  }
  const HOLD = { water: 'can', garden: 'trowel', pick: 'basket', read: 'book', sip: 'cup', eat: 'fork', cook: 'spoon', paint: 'brush', trim: 'shears' };

  // ---------- what there is to do. who: h, y or 2 (together); at: the place to walk to; spot: [x, height above floor, z, facing] once there
  // when(h, wet): how likely, by the hour and the weather; say: what the caption says
  const day = (h) => h > 7 && h < 18.6, eve = (h) => h >= 18.5 && h < 22.8, SEAT = 0.05;
  const Q = (o) => o, bedSpot = (b, a, k) => { const r = b[2] * k; return [b[0] + Math.sin(a) * r, b[1] + Math.cos(a) * r]; };
  const flower = (id, at, x, z, face) => ['water', 'garden', 'pick'].map((act) => Q({ id: act + id, who: act === 'water' ? 'hy' : act === 'garden' ? 'hy' : 'y', at, spot: [x, 0, z, face], act, t: [22, 45], out: 1, when: (h, wet) => (day(h) && !wet ? (act === 'water' ? (h < 11 || h > 16 ? 1.1 : 0.5) : 0.9) : 0), say: act === 'water' ? 'watering the flowers' : act === 'garden' ? 'planting flowers' : 'picking flowers for the house' }));
  const DO = [].concat(
    flower('A', 'bedA1', -7.7, 16.6, W), flower('A2', 'bedA2', -9.6, 20.0, -2.4), flower('B', 'bedB1', -17.7, 3.4, W), flower('C', 'bedC1', 18.2, 2.3, E), flower('W', 'bedWL', -5.9, 7.2, N), flower('R', 'borR', 6, 5.65, N), flower('D', 'bedD', 10.35, -3, W),
    [Q({ id: 'veg', who: 'hy', at: 'vegW', spot: [-20.6, 0, -8.15, N], act: 'garden', t: [25, 45], out: 1, when: (h, wet) => (day(h) && !wet ? 1 : 0), say: 'working in the kitchen garden' }),
      Q({ id: 'vegw', who: 'hy', at: 'veg1', spot: [-19.3, 0, -12.15, N], act: 'water', t: [20, 35], out: 1, when: (h, wet) => (day(h) && !wet ? 0.7 : 0), say: 'watering the vegetables' }),
      Q({ id: 'trimL', who: 'h', at: 'frL', spot: [-2.6, 0, 8.15, E], act: 'trim', t: [20, 35], out: 1, when: (h, wet) => (day(h) && !wet ? 0.8 : 0), say: 'trimming the heart bushes' }),
      Q({ id: 'game', who: 'h', at: 'desk', spot: [-5.2, SEAT - 0.02, -5.42, N], act: 'game', t: [45, 80], when: (h, wet) => (h > 8 && h < 23.5 ? (wet ? 3 : eve(h) ? 2.6 : 1.7) : 0), say: 'playing Air Boomber on his laptop' }),
      Q({ id: 'watch', who: 'y', at: 'bag', spot: [-3.62, -0.1, -5.62, -2.0], act: 'watch', t: [25, 45], when: (h, wet, f) => (f.h.doing && f.h.doing.id === 'game' && !f.h.moving ? 2.5 : 0), say: 'watching Haimouni play' }),
      Q({ id: 'models', who: 'h', at: 'models', spot: [-6.1, 0, -3.05, S], act: 'pick', prop: null, t: [12, 22], when: (h) => (h > 8 && h < 22 ? 0.5 : 0), say: 'dusting his model aircraft' }),
      Q({ id: 'readL', who: 'hy', at: 'lrArm', spot: [-6.62, SEAT - 0.08, -1.2, 0.35], act: 'read', t: [30, 50], when: (h, wet) => (h > 8 && h < 22.5 ? (wet ? 1.2 : 0.5) : 0), say: 'reading by the fire' }),
      Q({ id: 'readU', who: 'hy', at: 'chair', spot: [7.12, SEAT - 0.08, -4.2, W], act: 'read', t: [30, 55], when: (h, wet) => (h > 8 && h < 22.5 ? (wet ? 1.2 : 0.5) : 0), say: 'reading in the library' }),
      Q({ id: 'shelf', who: 'hy', at: 'shelfB', spot: [6.6, 0, -1.95, S], act: 'pick', prop: null, t: [8, 14], when: (h) => (h > 8 && h < 22 ? 0.3 : 0), say: 'choosing a book' }),
      Q({ id: 'piano', who: 'hy', at: 'piano', spot: [-2.35, SEAT - 0.03, 2.5, S], act: 'play', t: [25, 45], when: (h, wet) => (h > 9 && h < 22 ? 0.7 : 0), say: 'playing the piano' }),
      Q({ id: 'paint', who: 'y', at: 'easel', spot: [5.98, 0, 1.95, E], act: 'paint', t: [35, 60], when: (h, wet) => (h > 8 && h < 21 ? (wet ? 2 : 1.1) : 0), say: 'painting in her studio' }),
      Q({ id: 'pots', who: 'y', at: 'pots', spot: [5.1, 0, -0.08, N], act: 'pick', prop: null, t: [18, 30], when: (h) => (h > 8 && h < 21 ? 0.9 : 0), say: 'arranging flowers' }),
      Q({ id: 'tea', who: 'hy', at: 'kStove', spot: [7.0, 0, -5.72, N], act: 'cook', t: [12, 20], when: (h) => (h > 7 && h < 22 ? 0.4 : 0), say: 'making tea' }),
      Q({ id: 'dishes', who: 'hy', at: 'kSink', spot: [5.3, 0, -5.72, N], act: 'wash', t: [14, 24], when: (h) => ((h > 8.3 && h < 10) || (h > 13.8 && h < 15) || (h > 20 && h < 21.5) ? 1 : 0.1), say: 'washing up' }),
      Q({ id: 'coffee', who: 'h', at: 'benchP', spot: [1.85, SEAT - 0.02, 4.52, S], act: 'sip', t: [22, 36], when: (h, wet) => (h > 6.5 && h < 21 ? 0.7 : 0), say: 'having a coffee on the porch' }),
      Q({ id: 'balcony', who: 'hy', at: 'balcR', spot: [0.9, 0, 5.72, S], act: 'gaze', t: [16, 28], when: (h, wet) => (h > 7 && h < 22 && !wet ? 0.7 : 0), say: 'watching the planes from the balcony' }),
      Q({ id: 'pond', who: 'hy', at: 'pond', spot: [16.9, 0, -9.0, 2.45], act: 'gaze', t: [14, 22], out: 1, when: (h, wet) => (day(h) && !wet ? 0.4 : 0), say: 'looking at the lilies' }),
      Q({ id: 'face', who: 'h', at: 'sinkL', spot: [-4.8, 0, -5.98, N], act: 'wash', t: [8, 14], when: (h) => ((h > 6 && h < 7.6) || h > 22 ? 3 : 0), say: 'washing his face' }), Q({ id: 'faceY', who: 'y', at: 'sinkR', spot: [-4.0, 0, -5.98, N], act: 'wash', t: [8, 14], when: (h) => ((h > 6 && h < 7.6) || h > 22 ? 3 : 0), say: 'washing her face' }),
      // together
      Q({ id: 'meal', who: '2', t: [40, 55], say: 'having a meal together', h: { at: 'e1', spot: [5.05, SEAT - 0.01, 0.08, S], act: 'eat' }, y: { at: 'e2', spot: [5.05, SEAT + 0.02, 1.72, N], act: 'eat' }, when: () => 0 }),
      Q({ id: 'terrace', who: '2', t: [35, 55], out: 1, say: 'having tea on the terrace', h: { at: 'tW', spot: [5.38, SEAT - 0.03, -10.4, E], act: 'sip' }, y: { at: 'tE', spot: [7.42, SEAT, -10.4, W], act: 'sitTalk' }, when: (h, wet) => (h > 9 && h < 18.5 && !wet ? 0.7 : 0) }),
      Q({ id: 'swing', who: '2', t: [35, 60], out: 1, say: 'on the garden swing', swing: 1, h: { at: 'swing', spot: [14.5 - 0.36, 0.0, 4.5 + 0.17, -0.5], act: 'sit' }, y: { at: 'swing', spot: [14.5 + 0.36, 0.03, 4.5 + 0.23, -0.5], act: 'sitTalk' }, when: (h, wet) => (h > 9 && h < 20 && !wet ? 0.8 : 0) }),
      Q({ id: 'bench', who: '2', t: [30, 50], out: 1, say: 'sitting by the pond', h: { at: 'bench', spot: [14.3, SEAT - 0.03, -11.15, E], act: 'sitTalk' }, y: { at: 'bench', spot: [14.3, SEAT, -11.85, E], act: 'sit' }, when: (h, wet) => (h > 9 && h < 19 && !wet ? 0.6 : 0) }),
      Q({ id: 'sofa', who: '2', t: [40, 70], say: 'on the sofa by the fire', h: { at: 'lrL', spot: [-4.42, SEAT - 0.08, 0.52, W], act: 'sitTalk' }, y: { at: 'lrR', spot: [-4.42, SEAT - 0.05, 1.42, W], act: 'sip' }, when: (h, wet) => (eve(h) ? 2 : h > 9 && wet ? 1 : 0.15) }),
      Q({ id: 'dance', who: '2', t: [22, 36], say: 'dancing', pair: 'dance', h: { at: 'dance', spot: [-2.75, 0, 0.3, S], act: 'hold' }, y: { at: 'dance', spot: [-2.75, 0, 0.75, N], act: 'hold' }, when: (h) => (eve(h) ? 0.8 : h > 10 ? 0.12 : 0) }),
      Q({ id: 'stand', who: '2', t: [18, 30], out: 1, say: 'enjoying the garden together', pair: 'hands', h: { at: 'p1', spot: [-0.9, 0, 9.6, 0.1], act: 'hold' }, y: { at: 'p1', spot: [-0.28, 0, 9.55, 0.1], act: 'hold' }, when: (h, wet) => (day(h) && !wet ? 0.7 : 0) }),
      Q({ id: 'sleep', who: '2', t: [30, 40], say: 'asleep', h: { at: 'brH', spot: [-6.32, 0.53, 0.28, E], act: 'sleep' }, y: { at: 'brY', spot: [-6.42, 0.53, 1.14, E], act: 'sleep' }, when: () => 0 })
    ]);
  const byId = {}; DO.forEach((d) => { byId[d.id] = d; });
  const MEALS = [[7.4, 8.4, 'breakfast'], [12.7, 13.7, 'lunch'], [18.9, 19.9, 'dinner']];
  const HELLO = { h: ['Welcome! Make yourself at home', 'Nice flying out there', 'Any plane by the runway is yours to take'], y: ['Hello! Mind the roses', 'Come in, the kettle is on', 'Lovely day in the garden'] };

  class Being {
    constructor(fam, key, look, name) { this.f = fam; this.key = key; this.name = name; this.p = G.Person(look); this.pos = new V3(); this.yaw = 0; this.node = 'porch'; this.path = []; this.state = 'go'; this.doing = null; this.moving = false; this.k = 0; this.v = 0; this.left = 0; this.last = []; this.hello = 0; this.sayT = 0; this.words = ''; this.from = new V3(); this.wave = 0; fam.root.add(this.p.root); }
    part() { const d = this.doing; return d && d.who === '2' ? d[this.key] : d; }
    begin(d, now) { // go and do this; now: be there at once
      this.next = null; this.last.unshift(d.id); this.last.length = Math.min(this.last.length, 4); const s = d.who === '2' ? d[this.key] : d; this.left = rnd(d.t[0], d.t[1]); this.ready = false;
      if (now) { this.doing = d; this.node = s.at; this.state = 'at'; this.k = 1; this.path = []; this.pos.set(s.spot[0], this.level(s) + s.spot[1], s.spot[2]); this.yaw = s.spot[3]; this.arrive = 1; return; }
      const go = () => { this.doing = d; this.path = route(this.node, s.at); if (this.path[0] === this.node) this.path.shift(); this.state = 'go'; };
      if (this.state === 'at' && this.k > 0) { this.state = 'up'; this.after = go; } else go();
    }
    level(s) { return NODE[s.at][2] ? (NODE[s.at][1] > 4.1 ? H.BALC : UP) : this.f.house.floor({ x: s.spot[0], y: 0.4, z: s.spot[2] }); }
    update(dt, seen) {
      const f = this.f, p = this.p; let v = 0, turn = 0, act = null, look = null; const yaw0 = this.yaw;
      const face = (a, r) => { const d = wrap(a - this.yaw), s = d * (1 - Math.exp(-r * dt)); this.yaw += s; };
      this.moving = false;
      if (this.state === 'go') {
        const to = this.path.length ? NODE[this.path[0]] : null;
        if (!to) { this.state = 'sit'; this.k = 0; this.from.copy(this.pos); this.yawF = this.yaw; }
        else {
          this.moving = true; const dx = to[0] - this.pos.x, dz = to[1] - this.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz), hurry = f.wet && !H.within(this.pos) ? 3.1 : this.key === 'h' ? 1.3 : 1.22; let want = hurry * clamp(1.25 - Math.abs(wrap(a - this.yaw)) * 0.8, 0.12, 1);
          if (this.path.length === 1) want = Math.min(want, 0.35 + d * 1.4);
          // give way: to whoever stands just ahead, the player or the other of the two
          const ahead = (q) => q && Math.abs(q.y - this.pos.y) < 1.2 && ((q.x - this.pos.x) * Math.sin(this.yaw) + (q.z - this.pos.z) * Math.cos(this.yaw)) > 0 && Math.hypot(q.x - this.pos.x, q.z - this.pos.z) < 0.85, o = f.other(this);
          this.blocked = ahead(f.guest) || (o.moving && this.key === 'y' && ahead(o.pos)) ? (this.blocked || 0) + dt : 0; if (this.blocked > 0 && this.blocked < 4) want = 0;
          this.v += (want - this.v) * (1 - Math.exp(-6 * dt)); v = this.v; face(a, 7);
          const s = Math.min(d, v * dt); if (d > 1e-4) { this.pos.x += dx / d * s; this.pos.z += dz / d * s; } const fy = f.house.floor(this.pos); this.pos.y += (fy - this.pos.y) * (1 - Math.exp(-14 * dt));
          if (d < 0.12 || (this.path.length > 1 && d < 0.3)) { this.node = this.path.shift(); }
        }
      }
      const s = this.part();
      if (this.state === 'sit') { // the last step: turn round, sit or kneel down
        this.k = Math.min(1, this.k + dt / 1.1); const q = s.spot, e = this.k * this.k * (3 - 2 * this.k); this.pos.set(this.from.x + (q[0] - this.from.x) * e, this.from.y + (this.level(s) + q[1] - this.from.y) * e, this.from.z + (q[2] - this.from.z) * e); this.yaw = this.yawF + wrap(q[3] - this.yawF) * Math.min(1, e * 1.4); v = this.k < 0.7 ? 0.45 * Math.hypot(q[0] - this.from.x, q[2] - this.from.z) : 0; if (this.k > 0.45) act = s.act; if (this.k >= 1) { this.state = 'at'; this.arrive = 0; }
      } else if (this.state === 'up') { // and back to where the way begins
        this.k = Math.max(0, this.k - dt / 1.0); const q = s.spot, n = NODE[this.node], e = this.k * this.k * (3 - 2 * this.k), y0 = f.house.floor({ x: n[0], y: n[2] ? UP : 0.4, z: n[1] }); this.pos.set(n[0] + (q[0] - n[0]) * e, y0 + (this.level(s) + q[1] - y0) * e, n[1] + (q[2] - n[1]) * e); v = this.k > 0.3 ? 0 : 0.5; if (this.k <= 0) { this.doing = null; const go = this.after; this.after = null; if (go) go(); else this.state = 'idle'; }
      } else if (this.state === 'at') {
        const d = this.doing, two = d.who === '2', o = f.other(this), both = !two || (o.doing === d && o.state === 'at'); act = s.act; if (two && !both && act !== 'sleep') act = /sit|eat|sip/i.test(act) ? 'sit' : null; this.arrive += dt; if (both || (o.doing !== d && o.next !== d) || this.arrive > 75) this.left -= dt; // waits for the other, but not for ever
        if (!two) face(s.spot[3], 4);
        if (d.id === 'sleep') { if (f.hour > 6.3 && f.hour < 22) this.left = 0; else this.left = 5; }
        if (d.out && f.wet && d.id !== 'sleep') this.left = 0; if (d.id === 'watch' && (!o.doing || o.doing.id !== 'game')) this.left = Math.min(this.left, 2);
        if (d.swing && both) { const a = 0.13 * Math.sin(f.t * 1.75); f.swingTo = a; const q = s.spot; this.pos.x = q[0] - Math.sin(q[3]) * a * 1.6; this.pos.z = q[2] - Math.cos(q[3]) * a * 1.6; this.pos.y = this.level(s) + q[1] + (1 - Math.cos(a)) * 1.6; }
        if (d.pair === 'dance' && both) { const a = f.t * 0.55, sg = this.key === 'h' ? 1 : -1; this.pos.x = -2.75 - Math.sin(a) * 0.19 * sg + 0.12 * Math.sin(f.t * 0.7); this.pos.z = 0.55 - Math.cos(a) * 0.19 * sg + 0.1 * Math.sin(f.t * 0.5); this.yaw = a + (sg > 0 ? 0 : PI); v = 0.34; }
        if (this.left <= 0) f.decide(this);
      } else if (this.state === 'idle') { this.left -= dt; if (this.left <= 0) f.decide(this); }
      turn = wrap(this.yaw - yaw0) / Math.max(dt, 1e-3);
      // notice the player, and an aircraft passing low
      const g = f.guest, free = !act || /water|pick|gaze|hold|sit|sip|watch|talk/i.test(act); if (g && Math.abs(g.y - this.pos.y) < 1.5) { const dx = g.x - this.pos.x, dz = g.z - this.pos.z, d = Math.hypot(dx, dz), rel = wrap(Math.atan2(dx, dz) - this.yaw); if (d < 4.5 && free && Math.abs(rel) < 1.5) look = [rel, 0.02]; if (d < 5.5 && this.hello <= 0 && act !== 'sleep' && f.talkT <= 0) { this.hello = 90; f.talkT = 7; this.wave = free && !(act && /sit|sip|watch/i.test(act)) ? 2.6 : 0; this.words = pick(HELLO[this.key]); this.sayT = 5; } }
      this.hello -= dt; this.sayT -= dt;
      if (f.plane && !H.within(this.pos) && free) { const q = f.plane, dx = q.x - this.pos.x, dy = q.y - this.pos.y - 1.6, dz = q.z - this.pos.z, dh = Math.hypot(dx, dz), rel = wrap(Math.atan2(dx, dz) - this.yaw); if (Math.abs(rel) < 2) look = [rel, clamp(Math.atan2(dy, dh), -0.2, 0.6)]; if (this.wave <= 0 && this.flew <= 0 && !this.moving && !(act && /sit|sip/i.test(act))) { this.wave = 3.5; this.flew = 25; } } this.flew = (this.flew || 0) - dt;
      if (this.wave > 0) { this.wave -= dt; if (v < 0.2) act = 'wave'; }
      this.v = this.state === 'go' ? this.v : v;
      p.root.position.copy(this.pos); p.root.rotation.y = this.yaw; if (!seen) return;
      const pr = this.state === 'at' && s && this.doing.pair && f.other(this).doing === this.doing && f.other(this).state === 'at' ? this.doing.pair : null; this.join(pr);
      p.update(dt, { v, turn: clamp(turn, -3, 3), act, look }); this.carry(act, s);
    }
    // hand in hand, or holding each other to dance
    join(pr) {
      const o = this.f.other(this), sd = this.key === 'h' ? 1 : -1; const s = this.part(), id = this.state === 'at' && this.doing.id; if (id === 'game' || id === 'piano') { // hands on the keys, and on the stick
        const t = this.f.t, k = (a, b) => Math.max(0, Math.sin(t * a) * Math.sin(t * b)); this.joined = 1; if (id === 'game') { this.p.hand(1, _v.set(0.1 + 0.03 * Math.sin(t * 0.7), 0.79 + 0.012 * k(9, 1.3), 0.56)); this.p.hand(-1, _v.set(-0.33 + 0.02 * Math.sin(t * 1.9), 0.88, 0.5 + 0.02 * Math.sin(t * 2.3))); } else { this.p.hand(1, _v.set(0.26 + 0.14 * Math.sin(t * 0.9), 0.76 + 0.035 * k(8, 2.1), 0.5)); this.p.hand(-1, _v.set(-0.24 - 0.12 * Math.sin(t * 0.7), 0.76 + 0.035 * k(7, 1.7), 0.5)); } return; }
      if (!pr) { if (this.joined) { this.p.hand(1, null); this.p.hand(-1, null); this.joined = 0; } return; } this.joined = 1; const b = (x, y, z) => { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), dx = x - this.pos.x, dz = z - this.pos.z; return _v.set(dx * c - dz * s, y - this.pos.y, dx * s + dz * c); };
      if (pr === 'hands') { const mx = (this.pos.x + o.pos.x) / 2, mz = (this.pos.z + o.pos.z) / 2; this.p.hand(sd, b(mx - sd * 0.012, this.pos.y + 0.86, mz + 0.04)); return; }
      const a = Math.atan2(o.pos.x - this.pos.x, o.pos.z - this.pos.z), mx = (this.pos.x + o.pos.x) / 2, mz = (this.pos.z + o.pos.z) / 2, h = this.key === 'h', ax = Math.cos(a), az = -Math.sin(a); // to his left
      const q = h ? 1 : -1; this.p.hand(q, b(mx + ax * 0.42 * q, this.pos.y + 1.28, mz + az * 0.42 * q)); // the joined hands, out to one side
      if (h) this.p.hand(-1, b(o.pos.x - ax * 0.13 + Math.sin(a) * 0.07, this.pos.y + 1.1, o.pos.z - az * 0.13 + Math.cos(a) * 0.07)); else this.p.hand(1, b(o.pos.x - ax * -0.2 * -1 * -1, this.pos.y + 1.4, o.pos.z - az * -0.2 * -1 * -1));
    }
    carry(act, s) {
      const P = this.f.props[this.key], name = act && s && s.prop !== null && !(this.wave > 0) ? HOLD[act] : null; let w = this.state === 'at' || (this.state === 'sit' && this.k > 0.6); for (const k in P) P[k].visible = w && k === name; if (!w || !name) return; const m = P[name];
      this.p.where('handR', _v); if (m.userData.both) { this.p.where('handL', _w); _v.lerp(_w, 0.5); } const fw = m.userData.both ? 0.08 : 0.075; _w.set(0, 0, fw); m.position.copy(_v).add(_w); if (name === 'book') m.rotation.x = -0.75 + 0.0; if (name === 'can') { m.position.y -= 0.02; m.rotation.x = 0.32 + 0.1 * Math.sin(this.f.t * 1.2); } if (name === 'cup') m.position.y += 0.01; if (name === 'brush') m.rotation.x = -0.3; this.held = name;
    }
  }
  const _v = new V3(), _w = new V3(), _m = new T.Matrix4();

  G.Family = class {
    constructor(house) {
      this.house = house; this.root = new T.Group(); this.root.position.copy(house.root.position); this.root.rotation.copy(house.root.rotation); house.world.scene.add(this.root); this.t = 0; this.hour = 9; this.wet = false; this.guest = null; this.plane = null; this.talkT = 0; this.meal = -1; this.swingTo = 0; this.lastCam = new V3(); this.asleep = true; this.lights = new Float32Array(9);
      this.h = new Being(this, 'h', 'haimouni', 'Haimouni'); this.y_ = new Being(this, 'y', 'yoshi', 'Yoshi'); this.people = [this.h, this.y_]; const seen = {}; this.people.forEach((b) => b.p.root.traverse((o) => { if (o.material && !seen[o.material.uuid]) { seen[o.material.uuid] = 1; G.homeLit(o.material); } }));
      { const ball = new T.SphereGeometry(1, 12, 8), ghost = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); this.people.forEach((b) => { b.p.head.traverse((o) => { if (o.isMesh) o.castShadow = false; }); const m = new T.Mesh(ball, ghost); m.castShadow = true; m.scale.set(0.085, 0.13, 0.1); m.position.y = 0.01; b.p.head.add(m); if (b.key === 'y') { const q = new T.Mesh(ball, ghost); q.castShadow = true; q.scale.set(0.095, 0.17, 0.06); q.position.set(0, -0.1, -0.06); b.p.head.add(q); } }); } // the many thousand faces of a head throw their shadow as a plain ball
      this.props = { h: props(), y: props() }; this.people.forEach((b) => { for (const k in this.props[b.key]) b.p.root.add(this.props[b.key][k]); });
      const P = G.Parts, mat = H.indoorMat(), add = (fill, m) => { const p = new P(); fill(p); const q = p.mesh(m || mat); this.root.add(q); return q; }, col = new T.Color();
      // the quilt lies flat by day and over the two of them at night
      const quilt = (up) => { const g = new T.PlaneGeometry(2.0, 1.5, 30, 20), A = g.attributes.position, hump = (x, c) => 1 / (1 + Math.pow((x - c) / 0.31, 6)); g.rotateX(-PI / 2); for (let i = 0; i < A.count; i++) { const x = A.getX(i), z = A.getZ(i), edge = Math.max(0, Math.abs(x) - 0.9) * 2.6 + Math.max(0, z - 0.66) * 1.5; A.setY(i, 0.06 + (up ? Math.max(hump(x, -0.43), hump(x, 0.43)) * (0.17 + 0.15 * G.smoothstep(-0.72, -0.45, z) + 0.03 * G.smoothstep(0.4, 0.6, z)) : 0) + 0.008 * Math.sin(x * 21) * Math.sin(z * 17) - edge); } g.computeVertexNormals(); const p = new P(); p.add(g, new T.Matrix4().makeRotationY(PI / 2).setPosition(-6.86, UP + 0.52, 0.7), 0xc8788a); const m = p.mesh(mat); this.root.add(m); return m; };
      this.quilt = [quilt(false), quilt(true)]; this.sheet = add((p) => p.box(0xf8e4e4, -7.66, UP + 0.565, 0.7, 0.2, 0.05, 1.86));
      // his chair at the desk
      add((p) => { const x = -5.2, z = -5.42, y = FL; p.box(0x24262a, x, y + 0.45, z, 0.5, 0.08, 0.48); p.box(0x24262a, x, y + 0.84, z + 0.25, 0.46, 0.62, 0.08, 0.12); p.box(0xa82a2a, x, y + 0.84, z + 0.2, 0.12, 0.6, 0.02, 0.12); p.limb(0x8a9094, [x, y + 0.42, z], [x, y + 0.08, z], 0.03, 0.03); for (let i = 0; i < 5; i++) { const a = i * 1.257; p.limb(0x24262a, [x, y + 0.09, z], [x + Math.cos(a) * 0.28, y + 0.05, z + Math.sin(a) * 0.28], 0.02, 0.018); } });
      H.SOLID.push([-5.45, -4.95, -5.66, -5.1, 0.3, 1.3]);
      // meals on the table, shown while they eat
      this.food = add((p) => { [[5.05, 0.6], [5.05, 1.2]].forEach((q) => { const y = FL + 0.785; [[0xd8a24a, 0, 0], [0x6a9a3a, 0.05, 0.02], [0xb8482c, -0.04, 0.03], [0xe8d8a8, 0.0, -0.04]].forEach((c) => p.at(new T.SphereGeometry(1, 8, 6), c[0], q[0] + c[1], y + 0.012, q[1] + c[2], 0.04, 0.022, 0.035)); p.at(new T.CylinderGeometry(0.032, 0.026, 0.1, 14), 0xbfd8e0, q[0] + 0.2, y + 0.045, q[1], 1, 1, 1); }); p.at(new T.CylinderGeometry(0.12, 0.07, 0.08, 18), 0x5a8a9a, 5.4, FL + 0.81, 0.62, 1, 1, 1); for (let i = 0; i < 9; i++) p.at(new T.SphereGeometry(1, 7, 5), i % 3 ? 0x7ab84a : 0xd8402c, 5.4 + Math.cos(i * 2.4) * 0.06, FL + 0.86, 0.62 + Math.sin(i * 2.4) * 0.06, 0.035, 0.022, 0.035); }); this.food.visible = false;
      // the fire
      const fm = new T.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false }); this.flames = []; const fg = new T.LatheGeometry([[0, -0.17], [0.05, -0.13], [0.078, -0.06], [0.066, 0.02], [0.034, 0.1], [0.012, 0.16], [0, 0.2]].map((q) => new T.Vector2(q[0], q[1])), 10); for (let i = 0; i < 9; i++) { const f = new T.Mesh(fg, i % 3 ? fm : (this.fm2 || (this.fm2 = new T.MeshBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false })))); f.position.set(-7.98 + (i % 2) * 0.07, FL + 0.3, 1 + (i - 4) * 0.095); this.root.add(f); this.flames.push(f); }
      // water from the can
      const N = 26; this.drops = new T.InstancedMesh(new T.SphereGeometry(0.0055, 5, 4), new T.MeshStandardMaterial({ color: 0xcfe8f4, roughness: 0.1 }), N * 2); this.drops.frustumCulled = false; this.drops.count = 0; this.drops.castShadow = false; this.root.add(this.drops);
      // her canvas fills with a picture as she paints
      const c = document.createElement('canvas'); c.width = 256; c.height = 200; this.cv = c.getContext('2d'); this.cv.fillStyle = '#fbf8f0'; this.cv.fillRect(0, 0, 256, 200); this.cvT = new T.CanvasTexture(c); this.cvT.colorSpace = T.SRGBColorSpace; this.paintN = 0; const cm = new T.Mesh(new T.PlaneGeometry(0.76, 0.6), H.indoorMat(this.cvT)); cm.geometry.setAttribute('color', new T.BufferAttribute(new Float32Array(12).fill(1), 3)); cm.position.set(6.602, UP + 1.12, 1.9); cm.rotation.set(-0.12, -PI / 2, 0, 'YXZ'); this.root.add(cm);
      this.screen = G.LaptopGame ? new G.LaptopGame(this) : null; for (let i = 0; i < 110; i++) this.stroke();
      this.start();
    }
    other(b) { return b === this.h ? this.y_ : this.h; }
    y(i) { return this.people[i].pos.y; } // for the circles that stop the player
    // someone came near after a while: find the two in the middle of something that suits the hour
    start() { this.hour = G.Sky.hours % 24; const night = this.hour < 6.4 || this.hour > 22.9; this.people.forEach((b) => { b.doing = null; b.next = null; }); if (night) { this.people.forEach((b) => b.begin(byId.sleep, true)); return; } const m = MEALS.findIndex((q) => this.hour > q[0] && this.hour < q[1] - 0.3); if (m >= 0) { this.meal = m; this.people.forEach((b) => b.begin(byId.meal, true)); return; }
      this.people.forEach((b) => { b.begin(this.choose(b, true) || byId.readL, true); b.left *= rnd(0.5, 1); b.ready = true; }); }
    choose(b, first) {
      const o = this.other(b), busy = (d) => { const s = o.doing; if (!s) return false; const a = s.who === '2' ? s[o.key] : s; return a.at === d.at || Math.hypot(a.spot[0] - d.spot[0], a.spot[2] - d.spot[2]) < 1.2; }; let sum = 0; const L = [];
      DO.forEach((d) => { if (d.who === '2' ? first || b.last.indexOf(d.id) >= 0 || (o.doing && o.doing.who === '2') : d.who.indexOf(b.key) < 0 || busy(d) || b.last.indexOf(d.id) >= 0) return; let w = d.when(this.hour, this.wet, this); if (first && d.out) w *= 3; if (d.out && /water|garden|pick/.test(d.id)) w *= 0.45; if (w > 0) { sum += w; L.push([d, w]); } });
      let x = Math.random() * sum; for (const q of L) if ((x -= q[1]) <= 0) return q[0]; return L.length ? L[0][0] : null;
    }
    decide(b) {
      const o = this.other(b), h = this.hour, two = (d) => { b.begin(d); if (o.doing !== d) { if (o.state === 'at' && o.doing && o.doing.who !== '2') { o.next = d; o.left = Math.min(o.left, rnd(1, 6)); } else o.next = d; } };
      if (b.next) { const d = b.next; b.begin(d); return; }
      if (o.doing && o.doing.who === '2' && b.doing === o.doing && o.left > 0.5) o.left = 0.5;
      if (h > 22.9 || h < 6.2) { if (b.doing !== byId.sleep) two(byId.sleep); else b.left = 5; return; }
      const m = MEALS.findIndex((q) => h > q[0] && h < q[1]); if (m >= 0 && this.meal !== m) { this.meal = m; two(byId.meal); return; } if (m < 0) this.meal = -1;
      const d = this.choose(b); if (!d) { b.state = b.state === 'at' ? 'at' : 'idle'; b.left = 6; return; } if (d.who === '2') two(d); else b.begin(d);
    }
    stroke() { // one more touch on the canvas: sky, field, then flowers
      const c = this.cv, n = this.paintN++, r = Math.random; if (n > 420) { this.paintN = 0; c.fillStyle = '#fbf8f0'; c.fillRect(0, 0, 256, 200); return; } const x = r() * 256; c.globalAlpha = 0.75; let y;
      if (n < 90) { y = r() * 95; c.fillStyle = pick(['#a8d0ea', '#c4e0f0', '#f4d8c0', '#8ec0e4']); } else if (n < 180) { y = 90 + r() * 110; c.fillStyle = pick(['#6aa050', '#86b85e', '#4f8a44', '#a4c86a']); } else { y = 105 + r() * 90; c.fillStyle = pick(['#e8304f', '#ff9ab4', '#ffffff', '#f4c84a', '#a878d8']); }
      c.beginPath(); if (n < 180) c.ellipse(x, y, 20, 6, (r() - 0.5) * 0.5, 0, 7); else c.arc(x, y, 3 + r() * 5, 0, 7); c.fill(); c.globalAlpha = 1; this.cvT.needsUpdate = true;
    }
    update(dt, cam, dist) {
      this.t += dt; const K = G.Sky, near = dist < 700, k = clamp(this.house.world.lodK || 1, 0.75, 4), seen = dist < 150 * k; this.root.visible = seen; this.hour = K.hours % 24;
      const air = G.game && G.game.weather && G.game.weather.view; this.wet = !!(air && air.rain > 0.08);
      if (!near) { this.asleep = true; return; } if (this.asleep) { this.asleep = false; this.start(); }
      // the player on foot, or passing over in an aircraft
      this.guest = this.house.guest; _v.copy(cam); this.house.local(_v, _v); const sp = _v.distanceTo(this.lastCam) / Math.max(dt, 1e-3); this.lastCam.copy(_v); this.plane = !this.guest && sp > 25 && sp < 700 && dist < 420 ? (this.pl || (this.pl = new V3())).copy(_v) : null; this.talkT -= dt;
      this.swingTo = 0; this.people.forEach((b, i) => { b.update(dt, seen); const c = this.house.round[i]; c[0] = b.pos.x; c[1] = b.pos.z; c[2] = b.moving ? 0.22 : 0.27; });
      if (this.house.swingSeat) { const s = this.house.swingSeat; if (Math.abs(this.swingTo - (this.sw || 0)) > 1e-4) { this.sw = (this.sw || 0) + (this.swingTo - (this.sw || 0)) * (1 - Math.exp(-12 * dt)); s.rotation.x = this.sw; s.updateMatrix(); s.updateMatrixWorld(true); } }
      // lamps: on where someone is once it is dark, and out when they go to bed
      const dark = 1 - clamp(K.level * 1.6, 0, 1), on = H.U.uOn.value, L = this.lights; L.fill(0); const lit = (q, k) => { const r = H.roomOf(q.x, q.y + 0.6, q.z); if (H.within(q)) L[r] = Math.max(L[r], k); }; let sleeping = 0; this.people.forEach((b) => { if (b.doing === byId.sleep && b.state === 'at') sleeping++; else lit(b.pos, 1); }); if (this.guest) lit(this.guest, sleeping ? 0.6 : 1); if (sleeping < 2) { L[2] = Math.max(L[2], 0.8); L[6] = Math.max(L[6], 0.55); L[0] = Math.max(L[0], 0.7); } if (sleeping) L[4] = Math.min(L[4], 0.12);
      for (let i = 0; i < 9; i++) on[i] += (L[i] * (0.12 + 0.88 * dark) - on[i]) * (1 - Math.exp(-5 * dt)); if (!seen) return;
      const inBed = this.people.some((b) => b.doing === byId.sleep && (b.state === 'at' || (b.state === 'sit' && b.k > 0.6))); this.quilt[0].visible = !inBed; this.quilt[1].visible = inBed; this.food.visible = this.people.some((b) => b.doing === byId.meal && b.state === 'at');
      const fine = dist < 90; this.flames.forEach((f, i) => { f.visible = fine; if (fine) { const s = 0.75 + 0.35 * Math.sin(this.t * (7 + i) + i * 2) + 0.2 * Math.sin(this.t * 17 + i); f.scale.set(1, s, 1); f.position.y = FL + 0.15 + 0.17 * s; } }); H.U.uLampC.value[1].setScalar(1).multiplyScalar(1 + 0.1 * Math.sin(this.t * 9) + 0.07 * Math.sin(this.t * 23)).multiply(_w.set(1.5, 0.72, 0.26));
      // water
      let n = 0; if (fine) this.people.forEach((b) => { if (b.held !== 'can' || !this.props[b.key].can.visible) return; const m = this.props[b.key].can; b.p.root.updateMatrix(); m.updateMatrix(); _m.multiplyMatrices(b.p.root.matrix, m.matrix); for (let i = 0; i < 26; i++) { const u = (this.t * 1.9 + i / 26) % 1, a = i * 2.4; _v.set(Math.cos(a) * 0.028, -0.05, 0.38).applyMatrix4(_m); const T_ = u * 0.42, s = Math.sin(b.yaw), c = Math.cos(b.yaw); _v.x += s * T_ * 0.7 + Math.cos(a) * 0.12 * T_; _v.z += c * T_ * 0.7 + Math.sin(a) * 0.12 * T_; _v.y -= 4.9 * T_ * T_ * 1.1; if (_v.y < 0.25) _v.y = 0.25; _m2.makeTranslation(_v.x, _v.y, _v.z); this.drops.setMatrixAt(n++, _m2); } }); this.drops.count = n; if (n) this.drops.instanceMatrix.needsUpdate = true;
      const y = this.y_; if (y.doing && y.doing.id === 'paint' && y.state === 'at' && Math.random() < dt * 4) this.stroke();
      if (this.screen) this.screen.update(dt, dist, this.h.doing && this.h.doing.id === 'game' && this.h.state === 'at');
    }
    // a line at the foot of the screen for someone on foot: who is near, and what they are doing or saying
    hud(x, W_, H_) {
      const g = this.guest; if (!g) return; let b = null, bd = 5; this.people.forEach((p) => { const d = Math.hypot(p.pos.x - g.x, p.pos.z - g.z); if (Math.abs(p.pos.y - g.y) < 1.6 && d < bd) { bd = d; b = p; } }); if (!b) return; const talk = this.people.find((p) => p.sayT > 0) || null, d = b.doing;
      const line = talk ? talk.name + ': “' + talk.words + '”' : b.name + (d && b.state === 'at' ? (d.who === '2' ? ' and ' + this.other(b).name + ', ' : ' is ') + (d.id === 'meal' && this.meal >= 0 ? 'having ' + MEALS[this.meal][2] + ' together' : d.say) : ' is on the way'); x.save(); x.font = '500 17px "Segoe UI", system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(line).width + 34, Y = H_ * 0.88; x.fillStyle = 'rgba(10,14,18,0.66)'; x.fillRect(W_ / 2 - w / 2, Y - 18, w, 36); x.fillStyle = '#f4ecdc'; x.fillText(line, W_ / 2, Y + 1); x.restore();
    }
  };
  const _m2 = new T.Matrix4(); G.Family.NODE = NODE; G.Family.EDGE = EDGE; G.Family.DO = byId;
})();
