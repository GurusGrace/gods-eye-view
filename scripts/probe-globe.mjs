import puppeteer from 'puppeteer';
import fs from 'fs';

const url = 'http://localhost:4173/globe-maplibre.html?intro=0&debug3d=1';
const outDir = 'D:/Tools/repos/gods-eye-view/scripts/probe-out';
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args: ['--use-gl=angle', '--ignore-gpu-blocklist', '--window-size=1400,900'],
  defaultViewport: { width: 1400, height: 900 },
});
const page = await browser.newPage();
const logs = [];
page.on('console', (msg) => logs.push(msg.type() + ': ' + msg.text()));
page.on('pageerror', (err) => logs.push('PAGEERROR: ' + err.message));

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__map && window.__benchReady, { timeout: 60000 });
await new Promise((r) => setTimeout(r, 4000));

async function snap(name) {
  const state = await page.evaluate(() => {
    const map = window.__map;
    const t = map._camera?.transform;
    const toCenter = t && t.worldSize ? (t.cameraToCenterDistance / t.worldSize) * 40075017 : null;
    return {
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      center: map.getCenter(),
      worldSize: t?.worldSize,
      cameraToCenterDistance: t?.cameraToCenterDistance,
      toCenter,
      imagery: map.getPaintProperty('imagery', 'raster-opacity'),
      imageryLow: map.getPaintProperty('imagery-low', 'raster-opacity'),
      photoOpacity: document.getElementById('photoreal')?.style.opacity,
      photo: window.__photorealState ? window.__photorealState() : null,
    };
  });
  await page.screenshot({ path: `${outDir}/${name}.png` });
  fs.writeFileSync(`${outDir}/${name}.json`, JSON.stringify(state, null, 2));
  console.log(name, JSON.stringify(state));
}

await snap('start');
await page.evaluate(() => window.__map.jumpTo({ center: [74.8765, 31.62], zoom: 6, pitch: 0, bearing: 0 }));
await new Promise((r) => setTimeout(r, 2500));
await snap('z6');
await page.evaluate(() => window.__map.jumpTo({ center: [74.8765, 31.62], zoom: 12, pitch: 45, bearing: 20 }));
await new Promise((r) => setTimeout(r, 5000));
await snap('z12');
await page.evaluate(() => window.__map.jumpTo({ center: [74.8765, 31.62], zoom: 16, pitch: 55, bearing: 20 }));
await new Promise((r) => setTimeout(r, 7000));
await snap('z16');
await page.evaluate(() => window.__map.jumpTo({ center: [74.8765, 31.62], zoom: 18.5, pitch: 60, bearing: 25 }));
await new Promise((r) => setTimeout(r, 7000));
await snap('z18');

fs.writeFileSync(`${outDir}/console.txt`, logs.slice(-80).join('\n'));
console.log('--- console tail ---');
console.log(logs.slice(-40).join('\n'));
await browser.close();
