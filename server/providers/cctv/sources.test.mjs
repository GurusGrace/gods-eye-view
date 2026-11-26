import test from 'node:test';
import assert from 'node:assert/strict';
import { loadOntarioSourcesFromOpenData } from './sources.js';

test('Ontario 511 catalog is not requested when no developer key is configured', async () => {
  let fetchCalls = 0;
  const warnings = [];
  const rows = await loadOntarioSourcesFromOpenData({
    apiKey: '',
    fetchImpl: async () => {
      fetchCalls += 1;
      throw new Error('unexpected fetch');
    },
    logger: { warn: (...args) => warnings.push(args), log() {} },
  });

  assert.deepEqual(rows, []);
  assert.equal(fetchCalls, 0);
  assert.match(warnings[0].join(' '), /developer API key not configured/);
});

test('Ontario 511 catalog request uses the configured key and keeps frame URLs unfetched', async () => {
  let requestedUrl;
  let fetchCalls = 0;
  const rows = await loadOntarioSourcesFromOpenData({
    apiKey: 'fixture-key',
    fetchImpl: async (url, options) => {
      requestedUrl = new URL(url);
      assert.equal(options.headers.Accept, 'application/json');
      fetchCalls += 1;
      return {
        ok: true,
        json: async () => [
          {
            Id: 455,
            SourceId: 'fixture-455',
            Roadway: 'Highway 407',
            Direction: 'Eastbound',
            Latitude: 43.992,
            Longitude: -78.6864,
            Location: 'Highway 407 east of Bethesda Road',
            Views: [
              {
                Id: 815,
                Url: 'https://511on.ca/map/Cctv/815',
                Status: 'Enabled',
                Description: '',
              },
            ],
          },
        ],
      };
    },
    logger: { warn() {}, log() {} },
  });

  assert.equal(requestedUrl.hostname, '511on.ca');
  assert.equal(requestedUrl.searchParams.get('key'), 'fixture-key');
  assert.equal(requestedUrl.searchParams.get('format'), 'json');
  assert.equal(fetchCalls, 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'on-455');
  assert.equal(rows[0].url, 'https://511on.ca/map/Cctv/815');
  assert.equal(fetchCalls, 1, 'the still-image URL is kept as metadata only');
});

test('Ontario 511 request failures never log the configured API key', async () => {
  const warnings = [];
  const apiKey = 'fixture-secret-key';
  const rows = await loadOntarioSourcesFromOpenData({
    apiKey,
    fetchImpl: async () => {
      throw new TypeError(`request failed for ?key=${apiKey}`);
    },
    logger: { warn: (...args) => warnings.push(args), log() {} },
  });

  assert.deepEqual(rows, []);
  assert.equal(warnings.length, 1);
  assert.doesNotMatch(warnings[0].join(' '), /fixture-secret-key/);
  assert.match(warnings[0].join(' '), /TypeError/);
});
