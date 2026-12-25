// Performance check: a wide area of land, player auto-walking in a circle for 10 s.
// Passes when draw calls < 300 and visible chunks < 200. Frame time is printed for information only
// (headless software GPU timing is not representative of a real laptop).
// Run after `npm run build`.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';

const server = spawn('npx', ['vite', 'preview', '--port', '4175', '--strictPort'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 2000));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let ok = false;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  if (process.env.GFX) await page.addInitScript((g) => localStorage.setItem('sandfall.graphics', g), process.env.GFX); // GFX=low: the Low graphics setting (the default is High)
  if (process.env.DETAIL) await page.addInitScript((d) => localStorage.setItem('sandfall.detail', d), process.env.DETAIL); // DETAIL=10|25|50|100: the Detail distance (the default is 50)
  await page.goto('http://localhost:4175/?autoplay=1&debugFill=1');
  await page.waitForTimeout(4000);
  await page.evaluate(() => { window.__debug.autoWalk = true; });
  const samples = [];
  for (let k = 0; k < 20; k++) { await page.waitForTimeout(500); samples.push(await page.evaluate(() => ({ ...window.__stats }))); }
  await page.screenshot({ path: 'scratch/perf.png' });
  const avg = (f) => samples.reduce((s, x) => s + x[f], 0) / samples.length;
  const max = (f) => Math.max(...samples.map((x) => x[f]));
  const res = { avgFps: avg('fps').toFixed(1), avgDrawCalls: avg('drawCalls').toFixed(1), maxDrawCalls: max('drawCalls'), maxChunksVisible: max('chunksVisible') };
  ok = res.maxDrawCalls < 300 && res.maxChunksVisible < 200 && errors.length === 0;
  console.log(JSON.stringify(res), errors.length ? errors : '', ok ? 'PASS' : 'FAIL');
} finally { await browser.close(); server.kill(); }
process.exit(ok ? 0 : 1);
