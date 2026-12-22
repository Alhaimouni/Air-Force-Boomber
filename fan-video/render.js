// Renders index.html to MP4.  node render.js out.mp4        (needs playwright + ffmpeg)
// Stills for checking:        node render.js --stills dir 1,5.5,20
const { chromium } = require('playwright'), { spawn, execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os');
const url = 'file://' + path.join(__dirname, 'index.html') + '?render', FPS = 60, W = 4;
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
  const open = async () => {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on('pageerror', e => { console.error('PAGE', e.message); process.exitCode = 1; });
    await p.goto(url); await p.evaluate(() => Promise.all([700, 800].map(w => document.fonts.load(w + ' 40px Baloo', 'مروحة 45')))); return p;
  };
  if (process.argv[2] === '--stills') {
    const p = await open(); fs.mkdirSync(process.argv[3], { recursive: true });
    for (const s of process.argv[4].split(',')) { await p.evaluate(i => drawFrame(i), Math.round(s * FPS)); await p.screenshot({ path: `${process.argv[3]}/${(+s).toFixed(2).padStart(6, '0')}.jpg`, type: 'jpeg', quality: 85 }); }
    return b.close();
  }
  const out = path.resolve(process.argv[2] || 'fan.mp4'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fan-'));
  const pages = await Promise.all(Array.from({ length: W }, open)), N = await pages[0].evaluate(() => FRAMES);
  const parts = await Promise.all(pages.map(async (p, w) => {
    const a = Math.floor(N * w / W), z = Math.floor(N * (w + 1) / W), file = `${tmp}/${w}.mp4`;
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise((r, j) => ff.on('close', c => c ? j(Error('ffmpeg ' + c)) : r()));
    for (let i = a; i < z; i++) {
      await p.evaluate(i => drawFrame(i), i);
      const buf = await p.screenshot({ type: 'jpeg', quality: 97 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if ((i - a) % 300 === 0) console.log(`worker ${w}: ${i - a}/${z - a}`);
    }
    ff.stdin.end(); await done; return file;
  }));
  fs.writeFileSync(`${tmp}/list.txt`, parts.map(p => `file '${p}'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${tmp}/list.txt`, '-c', 'copy', '-movflags', '+faststart', out]);
  fs.rmSync(tmp, { recursive: true }); await b.close(); console.log('wrote', out);
})();
