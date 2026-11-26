const puppeteer = require('puppeteer');
(async () => {
  const browser = await puppeteer.launch({
    headless: true,
    executablePath: 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    args: ['--no-first-run', '--disable-extensions']
  });
  const page = await browser.newPage();
  const errors = [];
  const slow = [];
  page.on('pageerror', (e) => errors.push('PAGE ' + String(e.message).slice(0, 240)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('CON ' + m.text().slice(0, 240)); });
  page.on('requestfailed', (r) => errors.push('REQ ' + r.url().slice(0, 160)));
  page.on('response', (r) => {
    const t = r.timing();
    if (t && t.receiveHeadersEnd > 3000) slow.push(Math.round(t.receiveHeadersEnd) + 'ms ' + r.url().slice(0, 120));
  });
  let status = 0;
  try {
    const res = await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded', timeout: 25000 });
    status = res ? res.status() : 0;
  } catch (e) {
    errors.push('GOTO ' + e.message.split('\n')[0]);
  }
  await new Promise((r) => setTimeout(r, 5000));
  const snap = await page.evaluate(() => ({
    ready: document.readyState,
    title: document.title,
    canvas: document.querySelectorAll('canvas').length,
    cesium: !!document.getElementById('cesiumContainer'),
    text: (document.body && document.body.innerText || '').slice(0, 300)
  })).catch((e) => ({ eval: String(e) }));
  console.log(JSON.stringify({ status, snap, slow: slow.slice(0, 12), errors: errors.slice(0, 20) }, null, 2));
  await page.screenshot({ path: 'D:\\Tools\\repos\\gods-eye-view\\gep-load-check.png' }).catch(() => {});
  await browser.close();
})().catch((e) => { console.error('FAIL', e); process.exit(1); });
