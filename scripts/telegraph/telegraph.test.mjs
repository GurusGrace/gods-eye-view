// Light unit tests for the Telegraph verify route. No network, no wallet:
// the x402 pay-fetch is mocked. Run: node --test scripts/telegraph/telegraph.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTelegraphRequests, createTelegraphService, telegraphCaps, TELEGRAPH_NODE } from '../../server/providers/telegraph.js';

const FIRE = { lat: 34.123456, lon: -118.987654 };
const HOS = [{ lat: 34.2, lon: -118.9, name: 'Secret Name' }, { lat: 34.3, lon: -118.8 }, { lat: 34.4, lon: -118.7 }];

test('builds public, rounded, typed requests (max 2 hospitals, no names)', () => {
  const r = buildTelegraphRequests({ fire: FIRE, hospitals: HOS });
  assert.equal(r.length, 3);
  assert.equal(r[0].body.intent, 'WEATHER_FORECAST_GENERAL');
  assert.deepEqual(r[0].body.params, { location: '34.1235,-118.9877', window_hours: 24 });
  assert.equal(r[1].body.intent, 'ROUTE_ETA_GENERAL');
  assert.deepEqual(r[1].body.params, { origin: '34.1235,-118.9877', destination: '34.2000,-118.9000' });
  assert.ok(!JSON.stringify(r).includes('Secret Name'));
  assert.ok(!JSON.stringify(r).includes('max_budget_usdc'));
});

test('rejects bad coordinates', () => {
  assert.throws(() => buildTelegraphRequests({ fire: { lat: 95, lon: 0 } }), /invalid_fire_point/);
  assert.throws(() => buildTelegraphRequests({}), /invalid_fire_point/);
});

test('caps: env can lower but never raise past hard ceilings', () => {
  assert.deepEqual(telegraphCaps({}), { perPayment: 15000, perClick: 50000, daily: 500000 });
  const c = telegraphCaps({ TELEGRAPH_MAX_PER_PAYMENT_MICRO_USDC: '999999999', TELEGRAPH_MAX_DAILY_MICRO_USDC: '100000' });
  assert.equal(c.perPayment, 20000);
  assert.equal(c.daily, 100000);
});

function mockService({ reply, env = {} } = {}) {
  let t = Date.parse('2026-11-26T10:00:00Z');
  const calls = [];
  const svc = createTelegraphService({
    env: { TELEGRAPH_TESTNET_PRIVATE_KEY: '0x' + '1'.repeat(64), ...env },
    persist: false,
    now: () => t,
    makePayFetch: async () => ({
      address: '0xTEST',
      payFetch: async (url, init) => {
        calls.push({ url, body: JSON.parse(init.body) });
        return reply(JSON.parse(init.body));
      },
    }),
  });
  return { svc, calls, advance: (ms) => { t += ms; } };
}
const ok = (obj) => ({ ok: true, status: 200, json: async () => obj });

test('verify-fire returns miner, cost and signal_hash receipt per purchase', async () => {
  const { svc, calls } = mockService({
    reply: (b) => ok(b.intent === 'ROUTE_ETA_GENERAL'
      ? { miner_id: '7310043', cost_usd: 0.01, signal_hash: '0xabc', result: { duration: 900 } }
      : { miner_id: '7305', cost_usd: 0.01, signal_hash: '0xdef', result: { temp_max_c: 21 } }),
  });
  const out = await svc.verifyFire({ fire: FIRE, hospitals: HOS.slice(0, 2) });
  assert.equal(calls.length, 3);
  assert.ok(calls.every((c) => c.url === `${TELEGRAPH_NODE}/engine/v1/ask`));
  assert.equal(out.purchases.length, 3);
  const route = out.purchases.find((p) => p.kind === 'route');
  assert.equal(route.miner_id, '7310043');
  assert.equal(route.signal_hash, '0xabc');
  assert.equal(route.verify_url, `${TELEGRAPH_NODE}/engine/v1/signal/0xabc`);
  assert.equal(out.spent_this_click_usd, 0.03);
  assert.equal(out.address, '0xTEST');
});

test('unpaid 402 is reported as a failure and costs nothing', async () => {
  const { svc } = mockService({ reply: () => ({ ok: false, status: 402, json: async () => ({ error: 'payment required' }) }) });
  const out = await svc.verifyFire({ fire: FIRE, hospitals: [] });
  assert.equal(out.purchases[0].ok, false);
  assert.match(out.purchases[0].error, /payment_not_accepted/);
  assert.equal(out.spent_today_usd, 0);
});

test('click gap and daily cap are enforced', async () => {
  const { svc, advance } = mockService({
    env: { TELEGRAPH_MAX_DAILY_MICRO_USDC: '60000' },
    reply: () => ok({ miner_id: '1', cost_usd: 0.01, signal_hash: '0x1', result: {} }),
  });
  await svc.verifyFire({ fire: FIRE, hospitals: HOS }); // 3 calls, $0.03
  await assert.rejects(svc.verifyFire({ fire: FIRE, hospitals: HOS }), /too_many_clicks/);
  advance(11_000);
  await assert.rejects(svc.verifyFire({ fire: FIRE, hospitals: HOS }), /daily_cap_reached/); // 0.03 + 0.045 reserve > 0.06
});

test('no key -> disabled status, verify refuses with 503', async () => {
  const svc = createTelegraphService({ env: {}, persist: false, makePayFetch: async () => { throw new Error('should not be called'); } });
  const s = await svc.status();
  assert.equal(s.enabled, false);
  assert.equal(s.reason, 'no_testnet_key');
  await assert.rejects(svc.verifyFire({ fire: FIRE, hospitals: [] }), (e) => e.status === 503);
});
