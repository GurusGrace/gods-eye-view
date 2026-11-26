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
page.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForFunction(() => window.__map && window.__benchReady, { timeout: 60000 });
await new Promise((r) => setTimeout(r, 3500));

const read = () => page.evaluate(() => {
  const m = window.__map, c = m.getCenter();
  return { zoom: +m.getZoom().toFixed(4), lng: +c.lng.toFixed(5), lat: +c.lat.toFixed(5) };
});

const km = (a, b) => {
  const R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
  const h = Math.sin(dLat / 2)**2 + Math.cos(a.lat*Math.PI/180) * Math.cos(b.lat*Math.PI/180) * Math.sin(dLng / 2)**2;
  return +(2 * R * Math.asin(Math.sqrt(h))).toFixed(2);
};

const AMRIT = { lng: 74.8765, lat: 31.62 };
await page.evaluate((c) => window.__map.jumpTo({ center: [c.lng, c.lat], zoom: 12, pitch: 45, bearing: 20 }), AMRIT);
await new Promise((r) => setTimeout(r, 4000));
const start = await read();
console.log('START', JSON.stringify(start));

await page.mouse.move(700, 450);
const out = [];
for (let i = 0; i < 70; i++) {
  await page.mouse.wheel({ deltaY: 240 });
  await new Promise((r) => setTimeout(r, 200));
  out.push(await read());
}
const floor = out.reduce((m, s) => Math.min(m, s.zoom), Infinity);
const worst = out.reduce((m, s) => (s.zoom < m.zoom ? s : m), out[0]);
console.log('WHEEL_OUT', JSON.stringify(out.map((s) => s.zoom)));
console.log('FLOOR_REACHED', floor, 'WORST_CENTER_DRIFT_KM', km(start, worst), JSON.stringify(worst));
await page.screenshot({ path: outDir + '/wheelout-floor.png' });

const before = await read();
await page.mouse.wheel({ deltaY: -240 });
await new Promise((r) => setTimeout(r, 500));
const after1 = await read();
console.log('ZOOM_IN_FROM_FLOOR', JSON.stringify(before), '->', JSON.stringify(after1), 'delta', +(after1.zoom - before.zoom).toFixed(3));

for (let i = 0; i < 10; i++) { await page.mouse.wheel({ deltaY: -240 }); await new Promise((r) => setTimeout(r, 300)); }
const deep = await read();
console.log('DEEP_ZOOM', JSON.stringify(deep), 'center_drift_km', km(start, deep));
await page.screenshot({ path: outDir + '/wheelin-deep.png' });

fs.writeFileSync(outDir + '/wheelout.json', JSON.stringify({ start, out, floor, worst, deep, logs: logs.slice(-60) }, null, 2));
console.log('--- console tail ---');
console.log(logs.slice(-15).join('\n'));
await browser.close();
