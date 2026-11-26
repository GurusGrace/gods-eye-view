import path from 'node:path';
import { promises as fsp } from 'node:fs';

/**
 * Telegraph "Verify with Telegraph" for the CareGap fire panel.
 *
 * Buys ranked intelligence through the Telegraph Engine (testnet only) for a
 * selected NASA FIRMS fire:
 *   - WEATHER_FORECAST_GENERAL at the fire (next 24 h)
 *   - ROUTE_ETA_GENERAL from the fire to each of up to 2 nearest hospitals
 * and returns miner_id, cost_usd and the signal_hash receipt for each call.
 *
 * Payment: x402 "exact" (EIP-3009 signed USDC transfer, no gas) on TESTNETS
 * ONLY - Base Sepolia (eip155:84532, Circle test USDC) or Ethereum Sepolia
 * (eip155:11155111, Telegraph test USDC). Mainnet networks are never
 * registered, so the x402 client cannot pay on them.
 *
 * Safety:
 *   - key: TELEGRAPH_TESTNET_PRIVATE_KEY (server env only; never logged, never
 *     sent to the browser). Throwaway testnet wallet only.
 *   - per-payment cap 0.015 USDC, per-click cap 0.05 USDC, daily cap 0.50 USDC
 *     (env can lower; hard ceilings below cannot be raised by env).
 *   - one click per 10 s; Telegraph requests are PUBLIC, so only rounded
 *     public coordinates (4 dp ~ 11 m) are sent - no names, no user data.
 *   - spend + receipts persist in .gev-cache/ (gitignored).
 *
 * Routes:
 *   GET  /api/telegraph/status       {enabled, reason, address, network, caps, spent_today_usd}
 *   POST /api/telegraph/verify-fire  body {fire:{lat,lon}, hospitals:[{lat,lon}]}
 */

export const TELEGRAPH_NODE = 'https://devnode.telegraphprotocol.com';
export const TESTNETS = {
  'eip155:84532': { name: 'Base Sepolia (testnet)', usdc: '0x036CbD53842c5426634e7929541eC2318f3dCF7e' },
  'eip155:11155111': { name: 'Ethereum Sepolia (testnet)', usdc: '0xcc194e1a843B658526D0D5C431f670028582Ae17' },
};
const HARD = { perPayment: 20_000, perClick: 100_000, daily: 2_000_000 }; // micro-USDC ceilings
const DEFAULTS = { perPayment: 15_000, perClick: 50_000, daily: 500_000 };
const MAX_HOSPITALS = 2;
const CLICK_GAP_MS = 10_000;
const REQ_TIMEOUT_MS = 30_000;

const micro = (usd) => Math.round(Number(usd) * 1e6);
const usd = (m) => Math.round(m) / 1e6;

export function telegraphCaps(env = process.env) {
  const pick = (name, def, hard) => {
    const v = Number(env[name]);
    return Number.isFinite(v) && v > 0 ? Math.min(Math.round(v), hard) : def;
  };
  return {
    perPayment: pick('TELEGRAPH_MAX_PER_PAYMENT_MICRO_USDC', DEFAULTS.perPayment, HARD.perPayment),
    perClick: pick('TELEGRAPH_MAX_PER_CLICK_MICRO_USDC', DEFAULTS.perClick, HARD.perClick),
    daily: pick('TELEGRAPH_MAX_DAILY_MICRO_USDC', DEFAULTS.daily, HARD.daily),
  };
}

function point(p) {
  const lat = Number(p?.lat), lon = Number(p?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat: Math.round(lat * 1e4) / 1e4, lon: Math.round(lon * 1e4) / 1e4 };
}
const ll = (p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;

/** Build the public Telegraph request bodies. Throws {status:400} on bad input. */
export function buildTelegraphRequests(input) {
  const fire = point(input?.fire);
  if (!fire) throw Object.assign(new Error('invalid_fire_point'), { status: 400 });
  const hospitals = (Array.isArray(input?.hospitals) ? input.hospitals : []).map(point).filter(Boolean).slice(0, MAX_HOSPITALS);
  const reqs = [{
    kind: 'weather',
    body: {
      intent: 'WEATHER_FORECAST_GENERAL',
      params: { location: ll(fire), window_hours: 24 },
      query: `Weather forecast for the next 24 hours (wind, gusts, rain chance) at latitude ${fire.lat.toFixed(4)}, longitude ${fire.lon.toFixed(4)}`,
    },
  }];
  hospitals.forEach((h, i) => reqs.push({
    kind: 'route',
    hospitalIndex: i,
    body: {
      intent: 'ROUTE_ETA_GENERAL',
      params: { origin: ll(fire), destination: ll(h) },
      query: `Driving time from ${ll(fire)} to ${ll(h)} (latitude,longitude)`,
    },
  }));
  return reqs;
}

function dayKey(ms) { return new Date(ms).toISOString().slice(0, 10); }

export function createTelegraphService({
  env = process.env,
  fetchImpl = globalThis.fetch,
  makePayFetch = defaultMakePayFetch,
  now = Date.now,
  cacheDir = path.join(process.cwd(), '.gev-cache'),
  persist = true,
} = {}) {
  const caps = telegraphCaps(env);
  const key = () => String(env.TELEGRAPH_TESTNET_PRIVATE_KEY || '').trim();
  const spendPath = path.join(cacheDir, 'telegraph-spend.json');
  const receiptsPath = path.join(cacheDir, 'telegraph-receipts.jsonl');
  let spend = null; // {day, micro}
  let payCtx = null; // {payFetch, address}
  let lastClick = 0;

  async function loadSpend() {
    const today = dayKey(now());
    if (!spend && persist) {
      try { spend = JSON.parse(await fsp.readFile(spendPath, 'utf8')); } catch { spend = null; }
    }
    if (!spend || spend.day !== today || !Number.isFinite(spend.micro)) spend = { day: today, micro: 0 };
    return spend;
  }
  async function saveSpend() {
    if (!persist) return;
    try { await fsp.mkdir(cacheDir, { recursive: true }); await fsp.writeFile(spendPath, JSON.stringify(spend)); } catch { /* best effort */ }
  }
  async function logReceipt(r) {
    if (!persist) return;
    try { await fsp.mkdir(cacheDir, { recursive: true }); await fsp.appendFile(receiptsPath, JSON.stringify(r) + '\n'); } catch { /* best effort */ }
  }
  async function ctx() {
    if (payCtx) return payCtx;
    const k = key();
    if (!/^0x[0-9a-fA-F]{64}$/.test(k)) throw Object.assign(new Error('no_testnet_key'), { status: 503 });
    payCtx = await makePayFetch({ privateKey: k, fetchImpl, caps });
    return payCtx;
  }

  async function status() {
    const s = await loadSpend();
    let address = null, reason = null;
    try { address = (await ctx()).address; } catch (e) { reason = e.message === 'no_testnet_key' ? 'no_testnet_key' : 'x402_client_unavailable'; }
    return {
      enabled: !!address, reason, address,
      network: 'Telegraph testnet - x402 on ' + Object.values(TESTNETS).map((n) => n.name).join(' or '),
      node: TELEGRAPH_NODE,
      caps_usd: { per_payment: usd(caps.perPayment), per_click: usd(caps.perClick), daily: usd(caps.daily) },
      spent_today_usd: usd(s.micro),
    };
  }

  async function buyOne(payFetch, r) {
    const t0 = now();
    const out = { kind: r.kind, intent: r.body.intent, hospitalIndex: r.hospitalIndex, ok: false };
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), REQ_TIMEOUT_MS);
    try {
      const res = await payFetch(`${TELEGRAPH_NODE}/engine/v1/ask`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(r.body), signal: ac.signal,
      });
      out.http_status = res.status;
      let j = null;
      try { j = await res.json(); } catch { j = null; }
      if (!res.ok || !j) {
        out.error = res.status === 402 ? 'payment_not_accepted (wallet unfunded or over cap)' : (j?.error || `http_${res.status}`);
        out.paid = false;
      } else {
        out.ok = true;
        out.paid = true;
        out.miner_id = j.miner_id ?? null;
        out.cost_usd = Number.isFinite(Number(j.cost_usd)) ? Number(j.cost_usd) : null;
        out.signal_hash = j.signal_hash ?? null;
        out.verify_url = out.signal_hash ? `${TELEGRAPH_NODE}/engine/v1/signal/${out.signal_hash}` : null;
        out.result = j.result ?? null;
        out.field_status = j.field_status ?? null;
        out.result_shape = j.result_shape ?? null;
      }
    } catch (e) {
      out.error = ac.signal.aborted ? 'timeout' : String(e?.message || e).slice(0, 160);
      out.paid = 'unknown';
    } finally {
      clearTimeout(timer);
      out.latency_ms = now() - t0;
    }
    return out;
  }

  async function verifyFire(input) {
    const reqs = buildTelegraphRequests(input);
    const t = now();
    if (t - lastClick < CLICK_GAP_MS) throw Object.assign(new Error('too_many_clicks'), { status: 429 });
    const reserve = reqs.length * caps.perPayment;
    if (reserve > caps.perClick) throw Object.assign(new Error('per_click_cap'), { status: 400 });
    const s = await loadSpend();
    if (s.micro + reserve > caps.daily) throw Object.assign(new Error('daily_cap_reached'), { status: 429 });
    const { payFetch, address } = await ctx();
    lastClick = t;
    s.micro += reserve; // reserve worst case first, settle below
    await saveSpend();
    const purchases = await Promise.all(reqs.map((r) => buyOne(payFetch, r)));
    let actual = 0;
    for (const p of purchases) {
      if (p.paid === true) actual += p.cost_usd != null ? Math.min(micro(p.cost_usd), caps.perPayment) : caps.perPayment;
      else if (p.paid === 'unknown') actual += caps.perPayment;
    }
    s.micro = Math.max(0, s.micro - reserve + actual);
    await saveSpend();
    const receipt = { at: new Date(t).toISOString(), address, purchases: purchases.map(({ result, field_status, ...rest }) => rest) };
    await logReceipt(receipt);
    return {
      network: 'Telegraph testnet', node: TELEGRAPH_NODE, address,
      sent_publicly: reqs.map((r) => r.body),
      purchases,
      spent_this_click_usd: usd(actual),
      spent_today_usd: usd(s.micro),
      caps_usd: { per_click: usd(caps.perClick), daily: usd(caps.daily) },
    };
  }

  return { status, verifyFire, caps };
}

async function defaultMakePayFetch({ privateKey, fetchImpl, caps }) {
  const [{ wrapFetchWithPaymentFromConfig }, { ExactEvmScheme }, { privateKeyToAccount }] = await Promise.all([
    import('@x402/fetch'), import('@x402/evm'), import('viem/accounts'),
  ]);
  const account = privateKeyToAccount(privateKey);
  const scheme = new ExactEvmScheme(account);
  const payFetch = wrapFetchWithPaymentFromConfig(fetchImpl, {
    schemes: Object.keys(TESTNETS).map((network) => ({ network, client: scheme })),
    spendControls: {
      maxAmountPerPayment: `$${usd(caps.perPayment)}`,
      allowedAssets: Object.entries(TESTNETS).map(([network, n]) => ({ network, asset: n.usdc, maxAmountPerPayment: String(caps.perPayment) })),
    },
  });
  return { payFetch, address: account.address };
}

async function readJsonBody(req, limit = 4096) {
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > limit) throw Object.assign(new Error('body_too_large'), { status: 413 });
    chunks.push(c);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw Object.assign(new Error('invalid_json'), { status: 400 }); }
}

/** @returns {import('vite').Plugin} */
export function telegraphProxy(options = {}) {
  let svc = null;
  const service = () => (svc ||= createTelegraphService(options));
  async function handler(req, res) {
    const json = (status, value) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(value));
    };
    const url = String(req.url || '/').split('?')[0];
    try {
      if (url === '/status' && req.method === 'GET') return json(200, await service().status());
      if (url === '/verify-fire') {
        if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });
        return json(200, await service().verifyFire(await readJsonBody(req)));
      }
      return json(404, { error: 'not_found' });
    } catch (e) {
      return json(e?.status || 500, { error: String(e?.message || 'telegraph_error').slice(0, 120) });
    }
  }
  return {
    name: 'telegraph-proxy',
    configureServer({ middlewares }) { middlewares.use('/api/telegraph', handler); },
    configurePreviewServer({ middlewares }) { middlewares.use('/api/telegraph', handler); },
  };
}
