/* "How we invented the fan" - every movement is driven by one anime.js timeline.
   The timeline tweens the numbers in S (plus captions and colours); draw() turns S into SVG.
   To fit a voice-over, change the start times in T: everything in a scene moves with it. */
const { createTimeline, stagger } = anime;

// ---------- scene start times, in seconds ----------
const T = {
  title: 0, grab: 4.5, wave: 9, bravo: 13, tired: 17.5, motor: 23, auto: 28.5,
  weak: 35.5, plastic: 41.5, single: 48, cut: 54, full: 63, recap: 71, end: 80,
};
const FPS = 60;
const RX = 600, RY = 500, SQ = 0.62;          // rotor centre, and how far it is turned to the boy
const TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const rnd = (i, s = 1) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
const f = n => n.toFixed(2);

// ---------- animated state ----------
const S = {
  camS: 1.22, camX: 1000, camY: 500, shake: 0,
  bx: 1000, head: 0, heat: 1, sweat: 1, mouth: -0.6, open: 0, eye: 0.6, lx: -0.2, ly: 0.2, brow: 0.5, bliss: 0,
  ax: -160, ay: 520, cx: 165, cy: 520,
  px: 640, py: -300, pr: -30, pL: 250, pW: 178, grab: 0, pShow: 1, pa: -14, fan: 0, fanHz: 0,
  wind: 0, wx: 760, wy: 430, wlen: 420, wspread: 110, hair: 0, room: 0, gauge: 0, gaugeIn: 0,
  bat: 1, batIn: 0,
  my: -1000, on: 0, shell: 0, cage: 0, rpm: 0, flop: 0, rPaper: 0,
  rx: RX, ry: RY, rs: 1, rsq: SQ, snap: 0, slab: 0, glint: 0, dim: 0, dash: 0, gap: 0, hub: 0, split: 0,
  scX: 0, scY: 0, scO: 0, wipe: 0, merge: 0, finRpm: 0,
};
const P = [0, 1, 2, 3, 4].map(() => ({ m: 0 }));         // strip -> blade morph
const CARDS = [0, 1, 2, 3].map(() => ({ s: 0 })), PLUS = [0, 1, 2].map(() => ({ s: 0 }));

// ---------- static art ----------
const strokes = n => Array.from({ length: n }, (_, i) => i);
const cage = (r, inner) => {
  let s = '';
  for (const k of [1, 0.7, 0.42]) s += `<circle r="${r * k}" pathLength="1" class="cg"/>`;
  for (const i of strokes(18)) { const a = i / 18 * TAU, b = a + 0.22; s += `<path pathLength="1" class="cg" d="M${f(Math.cos(a) * inner)} ${f(Math.sin(a) * inner)}L${f(Math.cos(b) * r)} ${f(Math.sin(b) * r)}"/>`; }
  return s;
};
svg.innerHTML = `
<defs>
  <linearGradient id="gPl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7ff5df"/><stop offset=".5" stop-color="#2fe0c2"/><stop offset="1" stop-color="#14b39d"/></linearGradient>
  <linearGradient id="gBl" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#12a08d"/><stop offset=".42" stop-color="#2fe0c2"/><stop offset="1" stop-color="#9dfbe9"/></linearGradient>
  <linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb52e"/><stop offset="1" stop-color="#ffe9a3"/></linearGradient>
  <linearGradient id="gCu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb066"/><stop offset="1" stop-color="#d9672b"/></linearGradient>
  <clipPath id="cWin"><rect x="1532" y="242" width="286" height="366" rx="10"/></clipPath>
  <clipPath id="cShirt"><path id="shirtClip"/></clipPath>
  <clipPath id="cSlab"><rect x="-240" y="-75" width="480" height="150" rx="16"/></clipPath>
  <clipPath id="cWipe"><circle id="wipeC" cx="600" cy="500" r="0"/></clipPath>
</defs>
<rect id="wall" width="1920" height="1080" fill="#ef5a3c"/>
<g id="camA">
  <g id="rays" fill="#ffd36b"></g>
  <g id="window">
    <rect x="1518" y="228" width="314" height="394" rx="20" fill="#fff3df"/>
    <rect id="sky" x="1532" y="242" width="286" height="366" rx="10" fill="url(#gSky)"/>
    <rect id="sky2" x="1532" y="242" width="286" height="366" rx="10" fill="#8fd6ff" opacity="0"/>
    <g clip-path="url(#cWin)"><g id="sun"></g><path d="M1520 560q80-60 150-20t170-30v110h-330z" fill="#e88f2f" opacity=".55"/></g>
    <path d="M1675 242v366M1532 425h286" stroke="#fff3df" stroke-width="12"/>
    <rect x="1490" y="206" width="370" height="14" rx="7" fill="#3a2149"/>
    <path id="cur1" fill="#fff"/><path id="cur2" fill="#fff"/>
  </g>
  <g id="shimmer" fill="none" stroke="#ffd36b" stroke-width="9" stroke-linecap="round"></g>
  <g id="boy"></g>
  <rect x="-600" y="880" width="3200" height="700" fill="#3a2149"/>
  <rect x="-600" y="880" width="3200" height="16" fill="#5b3570"/>
  <g id="plant"></g>
  <g id="motor"></g>
</g>
<g id="hud"></g>
<rect id="dim" width="1920" height="1080" fill="#1c1238" opacity="0"/>
<g id="camB">
  <g id="cageB" fill="none" stroke="#c9d8f5" stroke-width="5" stroke-linecap="round">${cage(262, 40)}</g>
  <g id="ghosts"></g>
  <g id="rotor"></g>
  <g id="cageF" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round">${cage(262, 40)}</g>
  <g id="cageCap"><circle r="46" fill="#fff"/><circle r="30" fill="#ffe04a"/></g>
  <g id="front"></g>
  <g id="wind" fill="none" stroke="#fff" stroke-linecap="round"></g>
</g>
<g id="fx"></g>
<g id="recap" clip-path="url(#cWipe)"></g>`;
const $ = id => document.getElementById(id);
const cgs = [...document.querySelectorAll('.cg')];
cgs.forEach(e => e.setAttribute('stroke-dasharray', '1 1.1'));

// ---------- captions ----------
const cap = (txt, at, out, big) => {
  const d = document.createElement('div'); d.className = 'cap' + (big ? ' big' : '');
  d.innerHTML = txt.split(' ').map(w => w[0] === '*' ? `<span class="k">${w.slice(1)}</span>` : `<span>${w}</span>`).join(' ');
  caps.append(d);
  const w = [...d.children];
  tl.add(w, { opacity: [0, 1], duration: 220, ease: 'linear', delay: stagger(110) }, at * 1000)
    .add(w, { translateY: [70, 0], rotate: [6, 0], duration: 750, ease: 'outBack(1.8)', delay: stagger(110) }, at * 1000)
    .add(w, { opacity: 0, translateY: -40, duration: 260, ease: 'inQuad', delay: stagger(25) }, out * 1000 - 380);
};

// ---------- the timeline ----------
const tl = createTimeline({ autoplay: false, defaults: { ease: 'inOutQuad' } });
const to = (at, dur, props, ease = 'inOutQuad', target = S) => tl.add(target, { ...props, duration: dur * 1000, ease }, at * 1000);
const wall = (at, dur, c) => tl.add('#wall', { fill: c, duration: dur * 1000, ease: 'inOutSine' }, at * 1000);
let t;

// title: a hot day
t = T.title;
cap('كيف اخترعنا *المروحة؟', t + 0.5, T.grab, true);
to(t, 4.4, { camS: 1.3 }, 'inOutSine');
to(t + 0.6, 1.4, { head: -7 }, 'inOutSine'); to(t + 2.2, 1.4, { head: 5 }, 'inOutSine');

// grab a sheet of paper
t = T.grab;
cap('امسك *ورقة', t + 0.2, T.wave);
to(t, 0.8, { camS: 1.18, camX: 940 }, 'inOutCubic');
to(t + 0.3, 0.5, { eye: 1, lx: -0.8, ly: -0.9, head: -6, brow: 0, mouth: 0 }, 'outQuad');
to(t + 0.3, 0.75, { px: 560, py: 60, pr: 24 }, 'inOutSine');
to(t + 1.05, 0.75, { px: 740, py: 270, pr: -30 }, 'inOutSine');
to(t + 1.8, 0.7, { px: 690, py: 590, pr: -4 }, 'inOutSine');
to(t + 1.3, 0.3, { lx: -1, ly: 0 });
to(t + 1.7, 0.75, { ax: -305, ay: 145 }, 'outBack(1.6)');
to(t + 2.38, 0.16, { grab: 1 }, 'outQuad');
to(t + 2.5, 0.35, { ay: 175 }, 'outQuad'); to(t + 2.85, 0.6, { ay: 135 }, 'outElastic(1,.5)');
to(t + 2.6, 0.5, { mouth: 0.6, head: 3 }, 'outBack(2)');

// wave it
t = T.wave;
cap('*حرّكها', t + 0.1, T.bravo);
to(t - 0.2, 0.5, { gaugeIn: 1 }, 'outBack(1.4)');
to(t, 0.5, { fan: 24, fanHz: 2.1 }, 'outQuad');
to(t + 0.4, 0.8, { wind: 0.38, hair: 0.4 }); to(t + 0.5, 0.6, { gauge: 1 }, 'outBack(2)');
to(t + 0.6, 1.2, { heat: 0.55, sweat: 0.2, mouth: 0.85, head: 6 }); to(t + 1, 0.3, { bliss: 1 });

// congratulations
t = T.bravo;
cap('*مبروك! اخترعت مروحة', t + 0.05, T.tired);
to(t, 0.25, { bliss: 0, eye: 1.15 }); to(t, 0.4, { mouth: 1, open: 1, head: -4, lx: -0.1, ly: 0 }, 'outBack(2)');
to(t, 0.4, { fanHz: 0, fan: 0, wind: 0, hair: 0.05 }, 'outQuad'); to(t, 0.4, { gauge: 0 });
to(t + 0.05, 0.6, { ax: -285, ay: 20, cx: 275, cy: 20, pa: 4 }, 'outBack(2)');
for (let i = 0; i < 4; i++) { to(t + 0.7 + i * 0.6, 0.3, { ay: 60, cy: 60 }, 'inOutSine'); to(t + 1 + i * 0.6, 0.3, { ay: 20, cy: 20 }, 'inOutSine'); }
to(t, 0.5, { camS: 1.08, camX: 960, camY: 520 }, 'outBack(1.5)');

// the arm gets tired
t = T.tired;
cap('بس إيدك *بتتعب', t + 0.4, T.motor);
to(t, 0.5, { cx: 165, cy: 520, ax: -305, ay: 140, pa: -14, open: 0, mouth: 0.4 }, 'inOutCubic');
to(t, 1, { camS: 1.18, camX: 930, camY: 500 }, 'inOutCubic');
to(t + 0.3, 0.3, { fan: 24, fanHz: 2.4, wind: 0.36, hair: 0.36, gauge: 1 }, 'outQuad');
to(t + 0.3, 0.5, { batIn: 1 }, 'outBack(2)'); to(t + 0.8, 2.7, { bat: 0.08 }, 'linear');
to(t + 1.4, 2, { fanHz: 0.7, fan: 14, wind: 0.08, hair: 0.05 }, 'inOutSine'); to(t + 2.4, 0.5, { gauge: 0 });
to(t + 1.2, 1.6, { mouth: -0.8, brow: 1, eye: 0.6, heat: 1, sweat: 1, head: 8 });
to(t + 2.3, 1.4, { ay: 285, ax: -270, pa: -52 }, 'inOutSine');
to(t + 3.7, 0.5, { fan: 0, fanHz: 0, wind: 0, hair: 0 }); to(t + 3.7, 0.6, { ay: 330, pa: -70, head: 12 }, 'outBounce');
to(t + 5, 0.3, { batIn: 0 }, 'inBack(2)'); to(t + 5, 0.4, { gaugeIn: 0 }, 'inBack(1.5)'); to(T.auto + 1.8, 0.5, { gaugeIn: 1 }, 'outBack(1.4)');

// bring a motor
t = T.motor;
cap('جيب *محرّك', t + 0.5, T.auto);
to(t, 1.1, { camS: 1, camX: 960, camY: 540, bx: 1330 }, 'inOutCubic');
to(t + 0.1, 0.8, { head: 0, ax: -290, ay: 190, pa: -14, brow: 0, eye: 1 });
to(t + 1, 0.5, { my: 0 }, 'inQuad');
to(t + 1.5, 0.01, { shake: 1 }); to(t + 1.51, 0.6, { shake: 0 }, 'outQuad');
to(t + 1.5, 0.12, { eye: 1.25, mouth: -0.1, open: 0.6, lx: -1, ly: 0.1 }, 'outQuad'); to(t + 2.3, 0.4, { eye: 1, open: 0, mouth: 0.5 });
to(t + 1, 3.4, { sweat: 0.6 });
to(t + 2.7, 0.3, { on: 1 }); to(t + 2.7, 1, { rpm: 1.3 }, 'inQuad');
to(t + 3.1, 1, { camS: 1.45, camX: 700, camY: 545 }, 'inOutCubic');
to(t + 4.6, 0.7, { rpm: 0, on: 0 }, 'outQuad');

// paper on the motor
t = T.auto;
cap('حط عليه الورقة ولفّها', t + 0.1, t + 3.2);
to(t - 0.3, 0.9, { camS: 1, camX: 960, camY: 540 }, 'inOutCubic');
to(t + 0.5, 0.01, { px: 0, py: 0, pr: 0 });               // free paper is relative to the hand until it lands
to(t + 0.6, 1, { grab: 0 }, 'inOutCubic');
to(t + 0.6, 1, { px: RX, py: RY + 220, pr: 0, pL: 440, pW: 170 * SQ }, 'inOutCubic');
to(t + 1.6, 0.01, { pShow: 0, rPaper: 1 });
to(t + 1.6, 0.01, { shake: 0.35 }); to(t + 1.62, 0.4, { shake: 0 });
to(t + 1.2, 0.6, { ax: -160, ay: 520 });
to(t + 2.1, 0.3, { on: 1 }); to(t + 2.1, 1.6, { rpm: 1.5 }, 'inQuad');
to(t + 2.6, 0.01, { wx: 700, wy: 470, wlen: 760, wspread: 170 });
to(t + 2.9, 1.2, { wind: 0.42, hair: 0.42, room: 0.25 }); to(t + 3.1, 0.6, { gauge: 1 }, 'outBack(2)');
cap('صارت تلف *لحالها!', t + 3.3, T.weak);
wall(t + 2.6, 2.2, '#b9447c');
to(t + 3, 1, { heat: 0.4, sweat: 0, mouth: 0.95, open: 0.5, head: 5 });

// paper is weak
t = T.weak;
cap('بس الورقة *ضعيفة', t + 0.1, T.plastic);
to(t, 1.2, { camS: 1.18, camX: 860, camY: 500 }, 'inOutCubic');
to(t, 2.4, { flop: 1 }, 'inQuad'); to(t, 2.4, { rpm: 1.9 }, 'inQuad');
to(t + 0.2, 0.8, { mouth: -0.2, open: 0, brow: 0.6, eye: 1.05, head: 0 }); to(t + 0.8, 1.4, { wind: 0.18, hair: 0.2 });
const TEAR = t + 2.4;
to(TEAR, 0.01, { rPaper: 0, shake: 0.6 }); to(TEAR + 0.02, 0.5, { shake: 0 });
to(TEAR, 0.4, { wind: 0, hair: 0, room: 0, gauge: 0 }, 'outQuad');
to(TEAR, 0.12, { eye: 1.3, open: 1, mouth: -0.3, ly: -0.5 }, 'outQuad');
to(TEAR + 0.4, 1.2, { rpm: 0, on: 0 }, 'outQuad'); to(TEAR + 1, 0.9, { ly: 0.8 });
to(TEAR + 1.3, 0.8, { eye: 0.65, open: 0, mouth: -0.8, head: 10, heat: 0.9, sweat: 0.7 });
wall(TEAR + 0.6, 1.4, '#d64a55');

// swap it for plastic
t = T.plastic;
cap('بدّلها بقطعة *بلاستيك', t + 0.1, t + 3.5);
to(t, 0.9, { camS: 1, camX: 960, camY: 540 }, 'inOutCubic');
to(t + 0.3, 0.01, { flop: 0, rs: 1.7, rsq: 1, rx: 760, ry: -300, slab: 1 });
to(t + 0.4, 0.8, { ry: 520, rs: 1.55 }, 'outBack(1.4)');
to(t + 0.5, 0.5, { eye: 1.1, lx: -1, ly: 0, head: -3, mouth: 0.3, brow: 0 });
to(t + 1.3, 0.9, { glint: 1 }, 'inOutSine');
to(t + 2.2, 0.55, { rx: RX, ry: RY, rs: 1, rsq: SQ }, 'inCubic');
to(t + 2.75, 0.01, { shake: 0.8 }); to(t + 2.77, 0.5, { shake: 0 });
to(t + 3.1, 0.3, { on: 1 }); to(t + 3.1, 1.6, { rpm: 1.7 }, 'inQuad');
cap('هيك صارت *أقوى!', t + 3.6, T.single);
to(t + 3.6, 0.8, { mouth: 1, open: 0.6, sweat: 0.3 }); wall(t + 2.8, 2, '#7a48b4');

// one piece moves little air
t = T.single;
cap('بس قطعة وحدة ما بتحرّك الهوا *منيح', t + 0.1, T.cut);
to(t - 1, 0.01, { wlen: 430, wspread: 210 });
to(t - 0.9, 1.2, { wind: 0.4, hair: 0.12, room: 0.05 }); to(t - 0.2, 0.6, { gauge: 2 }, 'outBack(2)');
to(t + 0.6, 0.9, { mouth: -0.35, open: 0, eye: 0.55, head: 9, brow: 0.2, sweat: 0.8, heat: 0.8 });
to(t + 2.2, 0.3, { lx: 0.6 }); to(t + 3.2, 0.3, { lx: -1 });
to(t + 2, 0.7, { cx: 215, cy: 190 }, 'outBack(1.5)'); to(t + 4.4, 0.6, { cx: 165, cy: 520 });
to(t + 4.4, 1.2, { rpm: 0, on: 0 }, 'outQuad'); to(t + 4.4, 1, { wind: 0, hair: 0, room: 0, gauge: 0 });

// cut it into blades
t = T.cut;
cap('نقسمها *4 *أو *5 *شفرات', t + 0.2, T.full);
to(t - 0.3, 0.5, { gaugeIn: 0 }, 'inBack(1.5)');
to(t - 0.1, 0.8, { dim: 0.82, rx: 960, ry: 610, rs: 1.75, rsq: 1, snap: 1 }, 'inOutCubic');
to(t + 0.9, 0.7, { dash: 1 }, 'inOutQuad');
to(t + 1.4, 0.01, { scX: -144, scY: 150 }); to(t + 1.4, 0.2, { scO: 1 });
for (let i = 0; i < 4; i++) {
  if (i) to(t + 1.6 + i * 0.55 - 0.17, 0.17, { scX: -144 + i * 96, scY: 150 }, 'inOutQuad');
  to(t + 1.6 + i * 0.55, 0.36, { scY: -80 }, 'inOutSine');
}
to(t + 3.7, 0.2, { scO: 0 }); to(t + 3.7, 0.01, { split: 1, dash: 0 });
to(t + 3.7, 0.6, { gap: 1 }, 'outBack(2.5)');
P.forEach((p, i) => to(t + 4.5 + Math.abs(i - 2) * 0.13, 1, { m: 1 }, 'inOutBack(1.1)', p));
to(t + 5.2, 0.6, { hub: 1 }, 'outBack(2.5)');
to(t + 5.8, 1, { rpm: 0.8 }, 'inQuad'); to(t + 6.9, 0.7, { rpm: 0.25 }, 'outQuad');
to(t + 7.4, 0.8, { rx: RX, ry: RY, rs: 1, rsq: SQ, dim: 0 }, 'inOutCubic');
to(t + 7.4, 0.5, { eye: 1.05, mouth: 0.5, head: -3, brow: 0, lx: -1 });
to(t + 8.2, 0.01, { shake: 0.4 }); to(t + 8.22, 0.4, { shake: 0 });

// the complete fan
t = T.full;
cap('وهيك صارت *مروحة *كاملة!', t + 0.3, T.recap);
to(t - 0.2, 0.7, { shell: 1 }, 'outQuint'); to(t + 0.1, 1, { cage: 1 }, 'inOutQuad');
to(t + 0.4, 0.5, { gaugeIn: 1 }, 'outBack(1.4)');
to(t + 1.2, 0.2, { on: 1 }); to(t + 1.2, 1.8, { rpm: 3.3 }, 'inOutQuad');
to(t + 1.3, 0.01, { wlen: 1250, wspread: 235, wx: 690, wy: 480 });
to(t + 1.5, 1.4, { wind: 1, hair: 1, room: 1 }, 'inQuad'); to(t + 1.6, 1.3, { gauge: 5 }, 'inOutQuad');
wall(t + 1.4, 2, '#1f6fd6'); tl.add('#sky2', { opacity: 1, duration: 2000 }, (t + 1.4) * 1000);
to(t + 1.6, 1, { heat: 0, sweat: 0, mouth: 1, open: 0.9, head: 7 }); to(t + 2.6, 0.3, { bliss: 1 });
to(t + 3.2, 0.8, { cx: 290, cy: 40, ax: -240, ay: 520 }, 'outBack(1.6)');
to(t + 3, 4.5, { camS: 1.06 }, 'inOutSine');

// recap
t = T.recap;
to(t, 0.9, { wipe: 1 }, 'inOutCubic');
cap('ورقة، محرّك، بلاستيك، شفرات', t + 0.7, t + 4.6);
CARDS.forEach((c, i) => to(t + 0.9 + i * 0.7, 0.7, { s: 1 }, 'outBack(1.8)', c));
PLUS.forEach((c, i) => to(t + 1.45 + i * 0.7, 0.4, { s: 1 }, 'outBack(2.5)', c));
to(t + 4.4, 0.8, { merge: 1 }, 'inOutBack(1.2)'); to(t + 4.8, 1.4, { finRpm: 2.6 }, 'inQuad');
cap('وهيك اخترعنا *المروحة!', t + 5, T.end + 5, true);
to(T.end - 0.05, 0.05, { shake: 0 });

// ---------- pre-integrate speeds so any frame can be drawn on its own ----------
const N = Math.round(T.end * FPS), I = { rot: [], wind: [], fan: [], fin: [] };
{
  let a = 0, w = 0, h = 0, z = 0; const resets = [T.auto + 1.6, T.plastic + 0.3].map(v => Math.round(v * FPS));  // new part on the shaft starts straight
  for (let i = 0; i <= N; i++) {
    tl.seek(i / FPS * 1000);
    if (resets.includes(i)) a = 0;
    a += S.rpm * 360 / FPS; w += (0.35 + S.wind * 0.75) / FPS; h += S.fanHz / FPS; z += S.finRpm * 360 / FPS;
    I.rot[i] = a; I.wind[i] = w; I.fan[i] = h; I.fin[i] = z;
  }
}
const cutA = I.rot[Math.round((T.cut - 0.1) * FPS)], snapOff = Math.round(cutA / 180) * 180 - cutA;
const tearA = I.rot[Math.round(TEAR * FPS)];

// ---------- drawing helpers ----------
function ribbon(x, y, th, k, L, W) {                       // a bent strip; th = 0 points up
  const n = 14, l = [], r = [], mid = [], ds = L / n; let a = th;
  for (let i = 0; i <= n; i++) {
    const nx = Math.cos(a), ny = Math.sin(a);
    l.push(`${f(x - nx * W / 2)} ${f(y - ny * W / 2)}`); r.push(`${f(x + nx * W / 2)} ${f(y + ny * W / 2)}`); mid.push([x, y, nx, ny]);
    x += Math.sin(a) * ds; y -= Math.cos(a) * ds; a += k / n;
  }
  let rules = '';
  for (let i = 2; i < n; i += 2) { const [u, v, nx, ny] = mid[i]; rules += `M${f(u - nx * W * .36)} ${f(v - ny * W * .36)}L${f(u + nx * W * .36)} ${f(v + ny * W * .36)}`; }
  return `<path d="M${l.join('L')}L${r.reverse().join('L')}Z" fill="#fff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="${rules}" stroke="#a9c4ea" stroke-width="5" stroke-linecap="round" fill="none"/>`;
}
const STRIP = [-48, 75, -48, 25, -48, -25, -48, -75, -16, -75, 16, -75, 48, -75, 48, -50, 48, -25, 48, 0, 48, 25, 48, 50, 48, 75];
const BLADE = [-18, 98, -30, 40, -84, 5, -80, -45, -76, -98, -20, -112, 30, -104, 66, -97, 74, -50, 62, 0, 50, 45, 26, 65, 18, 98];
const shape = m => { const p = STRIP.map((v, i) => f(lerp(v, BLADE[i], m))); return `M${p[0]} ${p[1]}C${p.slice(2).join(' ')}Z`; };
const piece = (i, m, gap) => {
  const a = rad((i - 2) * 72), sx = (i - 2) * (96 + gap * 26), k = clamp(m, 0, 1.15);
  return `<g transform="translate(${f(lerp(sx, Math.sin(a) * 132, k))} ${f(lerp(0, -Math.cos(a) * 132, k))}) rotate(${f((i - 2) * 72 * k)})"><path d="${shape(k)}" fill="url(#gPl)" opacity="${m < .4 ? 1 : 0}"/><path d="${shape(k)}" fill="url(#gBl)" opacity="${f(clamp(m * 3))}"/></g>`;
};
const bladesFull = [0, 1, 2, 3, 4].map(i => piece(i, 1, 0)).join('') + '<circle r="44" fill="#fff"/><circle r="18" fill="#ffe04a"/>';
const slabArt = g => `<rect x="-240" y="-75" width="480" height="150" rx="16" fill="url(#gPl)"/><g clip-path="url(#cSlab)"><path d="M-240 52h480v40h-480z" fill="#0f9c89" opacity=".45"/><path d="M${f(-420 + g * 760)} 90l70-180h70l-70 180z" fill="#fff" opacity="${g > 0 && g < 1 ? .75 : 0}"/></g><circle r="20" fill="#e8ecf7"/><circle r="8" fill="#23264a"/>`;
function rotorArt(t) {
  if (S.rPaper > .5) {
    const k = -(S.rpm * .22) - S.flop * (1.5 + .9 * Math.sin(t * 31)), k2 = -(S.rpm * .22) - S.flop * (1.5 + .9 * Math.sin(t * 27 + 2));
    return ribbon(0, 0, 0, k, 220, 170) + ribbon(0, 0, Math.PI, k2, 220, 170) + '<circle r="16" fill="#e8ecf7"/><circle r="7" fill="#23264a"/>';
  }
  if (S.slab < .5) return '';
  if (S.split < .5) return slabArt(S.glint);
  return P.map((p, i) => piece(i, p.m, S.gap)).join('') + `<g transform="scale(${f(Math.max(0, S.hub))})"><circle r="44" fill="#fff"/><circle r="18" fill="#ffe04a"/></g>`;
}
function arm(sx, sy, hx, hy, side) {                       // two-bone arm
  const L = 168, dx = hx - sx, dy = hy - sy, d = Math.min(Math.hypot(dx, dy), L * 2 - 2), b = Math.atan2(dy, dx), c = Math.acos(d / 2 / L);
  const e = b + side * c, ex = sx + Math.cos(e) * L, ey = sy + Math.sin(e) * L, wx = sx + Math.cos(b) * d, wy = sy + Math.sin(b) * d;
  const qx = lerp(sx, ex, .72), qy = lerp(sy, ey, .72);
  return { x: wx, y: wy, svg: `<path d="M${f(sx)} ${f(sy)}L${f(ex)} ${f(ey)}L${f(wx)} ${f(wy)}" stroke="#e2a178" stroke-width="54" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M${f(sx)} ${f(sy)}L${f(qx)} ${f(qy)}" stroke="#fff4e4" stroke-width="82" stroke-linecap="round"/><path d="M${f(lerp(sx, ex, .5))} ${f(lerp(sy, ey, .5))}L${f(lerp(sx, ex, .56))} ${f(lerp(sy, ey, .56))}" stroke="#2b5fc4" stroke-width="82"/>` };
}
const LOCKS = [[-112, -78, -62, 74], [-86, -112, -40, 86], [-48, -134, -18, 92], [-4, -142, 4, 96], [42, -134, 24, 92], [84, -110, 46, 84], [112, -74, 70, 70]];

function boy(t, fr) {
  const gust = S.hair * (0.82 + .18 * Math.sin(t * 9)), fl = (i, s = 1) => S.hair * Math.sin(t * (13 + i * 1.7) + i * 2.1) * 9 * s;
  const bob = Math.sin(t * 2.1) * 4;
  const A = arm(-128, 245, S.ax, S.ay, 1), C = arm(128, 245, S.cx, S.cy, -1);
  // hair
  let locks = '';
  LOCKS.forEach(([x, y, a, L], i) => {
    const an = rad(a + gust * (72 - i * 4)) + fl(i) / 60, l = L * (1 + gust * .35), tx = x + Math.sin(an) * l, ty = y - Math.cos(an) * l * .92, b = rad(a), w = 40;
    const x1 = x - Math.cos(b) * w, y1 = y - Math.sin(b) * w + 22, x2 = x + Math.cos(b) * w, y2 = y + Math.sin(b) * w + 22;
    const bx = x + Math.sin(b) * l * .55, by = y - Math.cos(b) * l * .55;
    locks += `<path d="M${f(x1)} ${f(y1)}Q${f(bx - 22)} ${f(by)} ${f(tx)} ${f(ty)}Q${f(bx + 34)} ${f(by + 10)} ${f(x2)} ${f(y2)}Z"/>`;
  });
  let fringe = '';
  [[-92, -72, 50], [-50, -82, 54], [-4, -86, 52], [44, -82, 46]].forEach(([x, y, l], i) => {
    const a = rad(196 - gust * 92) + fl(i, .8) / 60, tx = x + Math.sin(a) * l * (1 + gust * .3), ty = y - Math.cos(a) * l * .8;
    fringe += `<path d="M${x - 34} ${y - 30}Q${f(x - 26)} ${f(y + 14)} ${f(tx)} ${f(ty)}Q${f(x + 24)} ${f(y + 6)} ${x + 36} ${y - 32}Z"/>`;
  });
  // face
  const blink = (t % 3.1) > 2.96 ? .1 : 1, e = clamp(S.eye, 0, 1.3) * blink, bl = S.bliss > .5;
  const eye = x => bl ? `<path d="M${x - 26} 4q26-34 52 0" stroke="#2e1c2b" stroke-width="10" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="${x}" cy="-4" rx="27" ry="${f(33 * e)}" fill="#fff"/><ellipse cx="${f(x + S.lx * 11)}" cy="${f(-4 + S.ly * 12 * Math.min(1, e))}" rx="14" ry="${f(Math.min(16, 31 * e))}" fill="#2e1c2b"/><circle cx="${f(x + S.lx * 11 - 5)}" cy="${f(-10 + S.ly * 12 * Math.min(1, e))}" r="${e > .4 ? 5 : 0}" fill="#fff"/>`;
  const by = -56 - (S.eye - 1) * 26 - (bl ? 8 : 0), br = S.brow * 13;
  const brow = `<path d="M-108 ${f(by + br)}Q-84 ${f(by - 12)} -56 ${f(by - br)}M-6 ${f(by - br)}Q20 ${f(by - 12)} 46 ${f(by + br)}" stroke="#2e1c2b" stroke-width="12" fill="none" stroke-linecap="round"/>`;
  const mw = 40 + Math.max(0, S.mouth) * 12, my = 70 - S.mouth * 8, mc = my + S.mouth * 34, o = S.open;
  const mouth = o > .06
    ? `<path d="M${f(-32 - mw)} ${f(my)}Q-32 ${f(my + S.mouth * 10 - (S.mouth < 0 ? 26 * o : 0))} ${f(-32 + mw)} ${f(my)}Q${f(-32 + mw * .8)} ${f(mc + 40 * o)} -32 ${f(mc + 42 * o)}Q${f(-32 - mw * .8)} ${f(mc + 40 * o)} ${f(-32 - mw)} ${f(my)}Z" fill="#7a1f35" stroke="#7a1f35" stroke-width="8" stroke-linejoin="round"/><ellipse cx="-32" cy="${f(mc + 24 * o)}" rx="${f(mw * .5)}" ry="${f(11 * o)}" fill="#ff7d88"/>`
    : `<path d="M${f(-32 - mw)} ${f(my)}Q-32 ${f(my + S.mouth * 46)} ${f(-32 + mw)} ${f(my)}" stroke="#7a1f35" stroke-width="11" fill="none" stroke-linecap="round"/>`;
  let sweat = '';
  [[-126, -40, 0], [84, -50, .4], [-122, 10, .7], [104, 10, .15]].forEach(([x, y, o2], i) => {
    const p = (t * .42 + o2) % 1, op = clamp((S.sweat * 4 - i)) * Math.min(1, p * 6, (1 - p) * 4);
    if (op > .01) sweat += `<path transform="translate(${x} ${f(y + p * p * 120)}) scale(${f(.8 + p * .4)})" d="M0-20C10-4 14 2 14 9A14 14 0 0 1-14 9C-14 2-10-4 0-20Z" fill="#8fe3ff" opacity="${f(op)}"/>`;
  });
  const shirt = 'M-62 170C-150 184-176 220-182 300L-196 620H196L182 300C176 220 150 184 62 170C40 206-40 206-62 170Z';
  $('shirtClip').setAttribute('d', shirt);
  // paper in hand
  const ph = I.fan[fr] * TAU, swing = S.fan * Math.sin(ph), bend = -Math.cos(ph) * S.fan / 24 * .75;
  let paper = '';
  const wx = S.bx + A.x, wy = 455 + A.y, relPhase = t > T.auto + .4;  // see "relative to the hand" above
  if (S.pShow > .5) {
    const g = S.grab, fx = relPhase && g > .999 ? wx : S.px, fy = relPhase && g > .999 ? wy : S.py;
    const x = lerp(fx, wx, g), y = lerp(fy, wy + 26, g), r = lerp(S.pr, S.pa + swing, g);
    const flut = (1 - g) * (relPhase ? 0 : .55 * Math.sin(t * 4.2));
    paper = ribbon(x - S.bx, y - 455, rad(r), bend * g + flut + (g ? .1 : 0), S.pL, S.pW);
  }
  const hand = (h, fing) => `<circle cx="${f(h.x)}" cy="${f(h.y)}" r="37" fill="#f0b48b"/>` + (fing ? `<path d="M${f(h.x - 22)} ${f(h.y - 14)}h40M${f(h.x - 24)} ${f(h.y + 3)}h42M${f(h.x - 20)} ${f(h.y + 19)}h36" stroke="#d6936a" stroke-width="6" stroke-linecap="round"/>` : '');
  $('boy').setAttribute('transform', `translate(${f(S.bx)} 455)`);
  $('boy').innerHTML = `
    ${C.svg}${hand(C)}
    <path d="M-44 100h88v90q-44 46-88 0z" fill="#d6936a"/>
    <path d="${shirt}" fill="#fff4e4"/><g clip-path="url(#cShirt)"><path d="M-220 285h440M-220 365h440" stroke="#2b5fc4" stroke-width="32"/></g>
    <g transform="translate(0 ${f(bob)}) rotate(${f(S.head + S.hair * 1.5 * Math.sin(t * 3))} 0 120)">
      <g fill="#2e1c2b"><path d="M-138-20C-150-150-70-168 6-166C100-164 160-104 146 30Q138 78 112 84L60-60H-120Z"/>${locks}</g>
      <circle cx="122" cy="20" r="31" fill="#e2a178"/><path d="M116 10q18 4 10 24" stroke="#c98560" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M-132-30C-132-120-60-132-6-132C70-132 124-100 124-14C124 80 66 138-14 138C-92 138-132 74-132-30Z" fill="#f0b48b"/>
      <path d="M-132-30C-132-120-60-132-6-132C70-132 124-100 124-14C124 80 66 138-14 138C-92 138-132 74-132-30Z" fill="#ee4b2e" opacity="${f(S.heat * .24)}"/>
      <g fill="#ff6a5c" opacity="${f(.3 + S.heat * .3)}"><ellipse cx="-104" cy="44" rx="20" ry="16"/><ellipse cx="50" cy="44" rx="26" ry="17"/></g>
      ${eye(-80)}${eye(20)}
      <path d="M-42 14q-22 22 4 28" stroke="#d08a62" stroke-width="9" fill="none" stroke-linecap="round"/>
      ${mouth}<g fill="#2e1c2b"><path d="M-134-58C-128-140-60-150-6-150C70-150 126-110 126-34L104-30Q92-84 40-94Q-40-104-96-84Q-122-74-134-58Z"/>${fringe}</g>${brow}${sweat}
    </g>
    ${A.svg}${relPhase && S.grab < .999 ? '' : paper}${hand(A, S.grab > .5)}`;
  return relPhase && S.grab < .999 ? `<g transform="translate(${f(S.bx)} 455)">${paper}</g>` : '';
}

function motor(t) {
  const j = S.on * Math.sin(t * 90) * 1.6, sh = S.shell, spin = I.rot[Math.min(N, Math.round(t * FPS))] / 360;
  let coil = ''; for (let i = 0; i < 9; i++) coil += `<path d="M${-226 + i * 14} -52q9 52 0 104" stroke="#a8481a" stroke-width="3" fill="none"/>`;
  const s = (spin * 3) % 1, thread = `<path d="M-60 ${f(-9 + s * 18)}h60" stroke="#8e98b8" stroke-width="4"/>`;
    $('motor').setAttribute('transform', `translate(${RX} ${f(RY + S.my)})`);
  $('motor').innerHTML = `
    <ellipse cx="-160" cy="384" rx="190" ry="12" fill="#241331"/>
    <path d="M-290 362C-420 362-420 420-560 412S-900 400-1300 420" stroke="#1b1630" stroke-width="14" fill="none"/>
    <path d="M-290 362C-420 362-420 420-560 412S-900 400-1300 420" stroke="#ffe04a" stroke-width="7" stroke-dasharray="26 60" stroke-dashoffset="${f(t * 420)}" fill="none" opacity="${f(S.on)}"/>
    <g opacity="${f(clamp(1 - sh * sh))}"><path d="M-196 60h72l14 276h-100z" fill="#3b4070"/><path d="M-196 60h26l-8 276h-32z" fill="#4c5288"/>
    <rect x="-300" y="330" width="280" height="50" rx="20" fill="#4c5288"/><rect x="-300" y="362" width="280" height="18" rx="9" fill="#2d315c"/>
    <circle cx="-70" cy="350" r="10" fill="${S.on > .5 ? '#7dff8a' : '#ff5a5a'}"/></g>
    <g transform="translate(0 ${f(j)})">
      <rect x="-64" y="-10" width="66" height="20" rx="4" fill="#dfe5f5"/>${thread}
      <g opacity="${f(clamp(1 - sh * sh))}">
      <rect x="-292" y="-46" width="36" height="92" rx="14" fill="#8e98b8"/>
      <rect x="-268" y="-84" width="190" height="168" rx="26" fill="#23264a"/><rect x="-268" y="-84" width="190" height="42" rx="21" fill="#363b6b"/>
      <rect x="-234" y="-54" width="122" height="108" rx="16" fill="url(#gCu)"/>${coil}
      <rect x="-234" y="-54" width="122" height="108" rx="16" fill="#fff07a" opacity="${f(S.on * (.22 + .12 * Math.sin(t * 24)))}"/>
      <rect x="-90" y="-58" width="26" height="116" rx="10" fill="#b9c2dc"/></g>
      ${sh > 0.01 ? `<g transform="translate(-160 0) scale(${f(sh)})">
        <path d="M-34 60h68l16 282h-100z" fill="#e6ecfb"/><path d="M-34 60h22l-8 282h-30z" fill="#fff"/>
        <path d="M-160 384q0-54 60-54h210q60 0 60 54z" fill="#fff"/><path d="M-160 384q2-18 8-24h314q6 6 8 24z" fill="#2fe0c2"/>
        <circle cx="0" cy="348" r="9" fill="#2fe0c2"/><circle cx="34" cy="348" r="9" fill="#c4cfe8"/><circle cx="-34" cy="348" r="9" fill="#c4cfe8"/>
        <path d="M102-92C10-110-150-90-150 0S10 110 102 92Z" fill="#fff"/><path d="M102 30H-144C-130 100 20 108 102 92Z" fill="#d3def5"/><rect x="86" y="-94" width="20" height="188" rx="10" fill="#2fe0c2"/>
      </g>` : ''}
    </g>`;
}

function wind(t, fr) {
  const n = 18, pulse = S.fan > 1 ? .55 + .45 * Math.abs(Math.cos(I.fan[fr] * TAU)) : 1; let s = '';
  if (S.wind > .01) for (let i = 0; i < n; i++) {
    const op = clamp(S.wind * n * 1.1 - ((i * 7) % n)) * pulse; if (op <= .01) continue;
    const raw = I.wind[fr] * (1 + rnd(i, 3) * .35) + rnd(i), p = raw % 1, cyc = Math.floor(raw);
    const y0 = S.wy + (rnd(i + cyc * 31, 2) - .5) * 2 * S.wspread, len = .2 + rnd(i, 5) * .16, pts = [];
    for (let k = 0; k <= 16; k++) {
      const u = clamp(p * (1 + len) - len + len * k / 16), x = S.wx + u * S.wlen;
      pts.push(`${f(x)} ${f(y0 + Math.sin(u * 7 + i * 1.9) * (14 + 16 * u) + (S.wspread > 200 && S.wind < .6 ? u * u * (y0 - S.wy) * 1.1 : 0))}`);
    }
    s += `<path d="M${pts.join('L')}" stroke-width="${f(6 + rnd(i, 7) * 6)}" opacity="${f(op * .8 * Math.min(1, p * 5, (1 - p) * 4))}"/>`;
  }
  $('wind').innerHTML = s;
}

function fx(t) {
  let s = '';
  const d = t - T.bravo - .05;                              // confetti
  if (d > 0 && d < 4.4) for (let i = 0; i < 130; i++) {
    const side = i % 2 ? 1 : -1, vx = -side * (300 + rnd(i) * 1500), vy = -(900 + rnd(i, 2) * 1500), q = 1.7, e = (1 - Math.exp(-q * d)) / q;
    const x = 960 + side * 1000 + vx * e + Math.sin(d * 5 + i) * 18, y = 1060 + vy * e + 300 * d * Math.min(d, 1.6) * .62;
    s += `<rect x="-11" y="-7" width="22" height="14" rx="3" fill="${['#ffe04a', '#2fe0c2', '#fff', '#3f7bff', '#ff8fb0'][i % 5]}" transform="translate(${f(x)} ${f(y)}) rotate(${f(i * 40 + d * 260 * (rnd(i, 4) - .3))}) scale(1 ${f(Math.cos(d * 9 + i))})" opacity="${f(clamp((4.3 - d) * 2))}"/>`;
  }
  $('fx').innerHTML = s;
  let q = '';
  const h = t - TEAR;                                       // torn paper
  if (h >= 0 && h < 3.2) {
    for (const k of [0, 1]) {
      const a = rad(tearA + k * 180), e = (1 - Math.exp(-2 * h)) / 2, dx = k ? 330 : -260, x = RX + dx * e * 2.2 + Math.sin(h * 4 + k) * 40 * Math.min(1, h), y = RY - 560 * e + 300 * h * h;
      q += `<g transform="translate(${f(x)} ${f(y)}) scale(${f(lerp(SQ, 1, clamp(h * 2)))} 1)">${ribbon(0, 0, a + h * (k ? 3.2 : -2.6), -1.5 + Math.sin(h * 7 + k) * .7, 215, 165)}</g>`;
    }
    for (let i = 0; i < 16; i++) { const a = rnd(i) * TAU, v = 300 + rnd(i, 2) * 700, e = (1 - Math.exp(-2.4 * h)) / 2.4; q += `<path d="M-16-10L12-14L18 8L-8 14Z" fill="#fff" transform="translate(${f(RX + Math.cos(a) * v * e)} ${f(RY + Math.sin(a) * v * e + 260 * h * h)}) rotate(${f(h * 400 * (rnd(i, 3) - .5) + i * 50)})"/>`; }
  }
  for (const [at, x, y, c] of [[T.motor + 1.5, RX - 160, 880, '#ffd9a0'], [T.auto + 1.6, RX, RY, '#fff'], [T.plastic + 2.75, RX, RY, '#fff'], [T.cut + 8.2, RX, RY, '#ffe04a']]) {
    const u = (t - at) / .45; if (u < 0 || u > 1) continue;  // impact lines
    const e = 1 - (1 - u) ** 3, fl = y === 880;
    for (let i = 0; i < 12; i++) { const a = fl ? Math.PI + (i + .5) / 12 * Math.PI : i / 12 * TAU, r0 = (fl ? 170 : 210) + e * 110, r1 = r0 + 60 * (1 - u); q += `<path d="M${f(x + Math.cos(a) * r0)} ${f(y + Math.sin(a) * r0 * (fl ? .5 : 1))}L${f(x + Math.cos(a) * r1)} ${f(y + Math.sin(a) * r1 * (fl ? .5 : 1))}" stroke="${c}" stroke-width="11" stroke-linecap="round" opacity="${f(1 - u * u)}"/>`; }
  }
  return q;
}

function room(t) {
  let s = ''; const w = S.room;
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * .05, b = a + .2; s += `<path d="M1600 330L${f(1600 + Math.cos(a) * 2600)} ${f(330 + Math.sin(a) * 2600)}L${f(1600 + Math.cos(b) * 2600)} ${f(330 + Math.sin(b) * 2600)}Z"/>`; }
  $('rays').innerHTML = s; $('rays').setAttribute('opacity', f(.05 + S.heat * .12));
  s = '<circle cx="1604" cy="330" r="46" fill="#fff6cf"/>';
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * .3, r = 72 + Math.sin(t * 3 + i * 3) * 6; s += `<path d="M${f(1604 + Math.cos(a) * 60)} ${f(330 + Math.sin(a) * 60)}L${f(1604 + Math.cos(a) * r)} ${f(330 + Math.sin(a) * r)}" stroke="#fff6cf" stroke-width="9" stroke-linecap="round"/>`; }
  $('sun').innerHTML = s;
  const cur = (x, wd, k) => { const b = w * (120 + 26 * Math.sin(t * 5 + k)) + Math.sin(t * 1.3 + k) * 5, m = w * (50 + 22 * Math.sin(t * 7 + k + 1)), y = 650 - w * 46; return `M${x} 214H${x + wd}C${f(x + wd + m * .3)} 380 ${f(x + wd + m)} 480 ${f(x + wd + 8 + b)} ${f(y)}Q${f(x + wd / 2 + b)} ${f(y + 16 + 8 * Math.sin(t * 6))} ${f(x - 8 + b)} ${f(y + 6)}C${f(x + m)} 480 ${f(x + m * .3)} 380 ${x} 214Z`; };
  $('cur1').setAttribute('d', cur(1500, 74, 0)); $('cur2').setAttribute('d', cur(1776, 74, 2));
  s = '';
  for (let i = 0; i < 7; i++) { const x = 90 + i * 265, p = (t * .22 + rnd(i)) % 1, y = 860 - p * 420; let d = ''; for (let k = 0; k <= 12; k++) d += `${k ? 'L' : 'M'}${f(x + Math.sin(k * .8 + t * 3 + i) * 13)} ${f(y - k * 12)}`; s += `<path d="${d}" opacity="${f(clamp(S.heat * 2 - 1) * .5 * Math.sin(p * Math.PI))}"/>`; }
  $('shimmer').innerHTML = s;
  s = '';
  [-58, -28, 0, 30, 60].forEach((a, i) => {
    const b = rad(a + w * (58 - i * 6) + w * 7 * Math.sin(t * (9 + i)) + Math.sin(t * 1.4 + i) * 2), L = 165 - Math.abs(a) * .5, tx = Math.sin(b) * L, ty = -Math.cos(b) * L, nx = Math.cos(b) * 27, ny = Math.sin(b) * 27;
    s += `<path d="M0 0Q${f(tx * .5 - nx)} ${f(ty * .5 - ny)} ${f(tx)} ${f(ty)}Q${f(tx * .5 + nx)} ${f(ty * .5 + ny)} 0 0Z" fill="${i % 2 ? '#2f9e5b' : '#3fbf6f'}"/>`;
  });
  $('plant').innerHTML = `<g transform="translate(1690 795)">${s}<path d="M-58-8H58L44 92H-44Z" fill="#ffd9a0"/><rect x="-66" y="-20" width="132" height="28" rx="10" fill="#ffe8c4"/></g>`;
}

function hud() {
  const g = S.gaugeIn; let s = '';
  if (g > .01) {
    let b = ''; for (let i = 0; i < 5; i++) { const h = 34 + i * 17, k = clamp(S.gauge - i); b += `<rect x="${-i * 46 - 230}" y="${-h}" width="34" height="${h}" rx="9" fill="#5b3570"/><rect x="${-i * 46 - 230}" y="${f(-h * k)}" width="34" height="${f(h * k)}" rx="9" fill="${['#ffb14a', '#ffd23f', '#d8ee55', '#7dedb0', '#5fe6ff'][i]}"/>`; }
    s += `<g transform="translate(1790 ${f(1040 + (1 - g) * 200)})"><rect x="-468" y="-124" width="496" height="146" rx="34" fill="#25143a" opacity=".92"/>${b}<text x="0" y="-18" text-anchor="end" direction="ltr" font-size="50" fill="#fff">قوة الهوا</text></g>`;
  }
  if (S.batIn > .01) s += `<g transform="translate(300 500) scale(${f(Math.max(0, S.batIn))})"><rect x="-62" y="-112" width="124" height="224" rx="26" fill="none" stroke="#fff" stroke-width="13"/><rect x="-26" y="-138" width="52" height="20" rx="8" fill="#fff"/><rect x="-43" y="${f(93 - 186 * S.bat)}" width="86" height="${f(186 * S.bat)}" rx="12" fill="${S.bat > .55 ? '#7dff9a' : S.bat > .25 ? '#ffe04a' : '#4a1020'}"/></g>`;
  $('hud').innerHTML = s;
}

// recap icons
const icons = [
  () => `<g transform="rotate(-12)">${ribbon(0, 88, -.12, .3, 176, 128)}</g>`,
  () => `<g transform="translate(74 0) scale(.62)"><rect x="-64" y="-10" width="100" height="20" rx="4" fill="#dfe5f5"/><rect x="-292" y="-46" width="36" height="92" rx="14" fill="#8e98b8"/><rect x="-268" y="-84" width="190" height="168" rx="26" fill="#23264a"/><rect x="-268" y="-84" width="190" height="42" rx="21" fill="#363b6b"/><rect x="-234" y="-54" width="122" height="108" rx="16" fill="url(#gCu)"/><path d="M-212-52q9 52 0 104M-190-52q9 52 0 104M-168-52q9 52 0 104M-146-52q9 52 0 104" stroke="#a8481a" stroke-width="4" fill="none"/><rect x="-90" y="-58" width="26" height="116" rx="10" fill="#b9c2dc"/></g>`,
  () => `<g transform="rotate(-18) scale(.5)">${slabArt(0)}</g>`,
  t => `<g transform="rotate(${f(t * 50)}) scale(.5)">${bladesFull}</g>`,
];
function recap(t, fr) {
  if (S.wipe < .001) { $('recap').innerHTML = ''; return; }
  $('wipeC').setAttribute('r', f(S.wipe * 1500));
  let s = '<rect width="1920" height="1080" fill="#1a3f9c"/>';
  for (let i = 0; i < 6; i++) { const p = (i + t * .5) % 6; s += `<circle cx="960" cy="600" r="${f(p * 240)}" fill="none" stroke="#4d7df0" stroke-width="5" opacity="${f(.5 * (1 - p / 6))}"/>`; }
  const m = S.merge, xs = [1560, 1160, 760, 360];
  CARDS.forEach((c, i) => { const k = Math.max(0, c.s) * clamp(1 - m); if (k > .01) s += `<g transform="translate(${f(lerp(xs[i], 960, m))} 600) scale(${f(k)})"><circle r="158" fill="#2f63dd"/>${icons[i](t)}</g>`; });
  PLUS.forEach((c, i) => { const k = Math.max(0, c.s) * clamp(1 - Math.abs(m) * 12); if (k > .01) s += `<path transform="translate(${1360 - i * 400} 600) scale(${f(k)})" d="M22 0H-22M-4-20L-24 0L-4 20" stroke-linejoin="round" fill="none" stroke="#ffe04a" stroke-width="13" stroke-linecap="round"/>`; });
  const k = clamp(m, 0, 1.2) * .98;
  if (k > .3) {
    const a = I.fin[fr], v = S.finRpm, bl = [3, 2, 1].map(q => `<g transform="rotate(${f(a - q * v * 2.4)})" opacity=".22">${bladesFull}</g>`).join('');
    s += `<g transform="translate(960 580) scale(${f(k)})">
      <path d="M-24 200h48l14 175h-76z" fill="#d3def5"/><path d="M-150 420q0-52 60-52h180q60 0 60 52z" fill="#fff"/>
      <circle r="262" fill="#17358a"/>${bl}<g transform="rotate(${f(a)})">${bladesFull}</g>
      <g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round">${cage(262, 40)}</g><circle r="46" fill="#fff"/><circle r="30" fill="#ffe04a"/></g>`;
  }
  $('recap').innerHTML = s;
}

// ---------- one frame ----------
function draw(sec) {
  const fr = clamp(Math.round(sec * FPS), 0, N), t = fr / FPS;
  tl.seek(t * 1000);
  const sh = S.shake * 16, sx = Math.sin(t * 71) * sh, sy = Math.cos(t * 83) * sh;
  const cam = `translate(${f(960 + sx)} ${f(540 + sy)}) scale(${S.camS.toFixed(4)}) translate(${f(-S.camX)} ${f(-S.camY)})`;
  $('camA').setAttribute('transform', cam); $('camB').setAttribute('transform', cam);
  $('dim').setAttribute('opacity', f(S.dim));
  if (S.wipe < .999) {
    room(t); motor(t);
    const flying = boy(t, fr);
    const ang = I.rot[fr] + snapOff * S.snap, art = rotorArt(t);
    const rt = a => `translate(${f(S.rx)} ${f(S.ry + (S.rx === RX && S.ry === RY ? S.my : 0))}) scale(${f(S.rs * S.rsq)} ${f(S.rs)}) rotate(${f(a)})`;
    $('rotor').setAttribute('transform', rt(ang)); $('rotor').innerHTML = art;
    const step = S.rpm * 360 / FPS * .42; let gh = '';
    if (art && S.rpm > .5) for (let q = 4; q > 0; q--) gh += `<g transform="${rt(ang - step * q)}" opacity="${f(.12 * Math.min(1, S.rpm))}">${art}</g>`;
    $('ghosts').innerHTML = gh;
    const v = S.cage > .01 ? 'visible' : 'hidden';
    for (const [id, dx] of [['cageB', -26], ['cageF', 30], ['cageCap', 34]]) { $(id).setAttribute('transform', `translate(${RX + dx} ${RY}) scale(${SQ * (id === 'cageCap' ? clamp(S.cage * 2 - 1) : 1)} ${id === 'cageCap' ? clamp(S.cage * 2 - 1) : 1})`); $(id).style.visibility = v; }
    if (S.cage > .01) cgs.forEach(e => e.setAttribute('stroke-dashoffset', f(1.05 * (1 - S.cage))));
    let front = flying + fx(t);
    if (S.dash > .01) for (let i = 0; i < 4; i++) { const x = S.rx + (-144 + i * 96) * S.rs, k = clamp(S.dash * 4 - i) * 190, cutTo = t > T.cut + 1.6 + i * .55 + .36 ? 1 : t > T.cut + 1.6 + i * .55 ? .5 : 0; front += `<path d="M${f(x)} ${f(S.ry - k)}V${f(S.ry + k)}" stroke="${cutTo === 1 ? '#1c1238' : '#ffe04a'}" stroke-width="${cutTo === 1 ? 9 : 7}" stroke-dasharray="${cutTo === 1 ? 'none' : '20 16'}" stroke-linecap="round"/>`; }
    if (S.scO > .01) {
      const o = 13 + 12 * Math.sin(t * 34), x = S.rx + S.scX * S.rs, y = S.ry + S.scY * S.rs;
      const half = k => `<g transform="rotate(${f(k * o)}) scale(${k} 1)"><path d="M-5 20L-9-110Q8-96 11 16Z" fill="#e8ecf7"/><path d="M0 12Q-6 40-30 66" stroke="#ff5a7a" stroke-width="16" fill="none" stroke-linecap="round"/><ellipse cx="-42" cy="96" rx="24" ry="33" fill="none" stroke="#ff5a7a" stroke-width="16" transform="rotate(22 -42 96)"/></g>`;
      front += `<g transform="translate(${f(x)} ${f(y + 60)}) scale(1.25)" opacity="${f(S.scO)}">${half(1)}${half(-1)}<circle cy="14" r="8" fill="#23264a"/></g>`;
    }
    $('front').innerHTML = front;
    wind(t, fr); hud();
  } else { $('wind').innerHTML = ''; $('fx').innerHTML = ''; $('hud').innerHTML = ''; }
  recap(t, fr);
}
window.DURATION = T.end; window.FRAMES = N; window.drawFrame = i => draw(i / FPS);

// ---------- live preview (click or Space to pause, arrows to step 1s) ----------
if (!location.search.includes('render')) {
  const fit = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); stage.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px,${(innerHeight - 1080 * k) / 2}px) scale(${k})`; };
  addEventListener('resize', fit); fit();
  let s = 0, last = null, play = true;
  const flip = () => { play = !play; };
  addEventListener('click', flip);
  addEventListener('keydown', e => { if (e.code === 'Space') flip(); if (e.code === 'ArrowRight') s += 1; if (e.code === 'ArrowLeft') s = Math.max(0, s - 1); });
  const loop = n => { if (last !== null && play) s = (s + (n - last) / 1000) % T.end; last = n; draw(s); requestAnimationFrame(loop); };
  document.fonts.ready.then(() => requestAnimationFrame(loop));
} else draw(0);
