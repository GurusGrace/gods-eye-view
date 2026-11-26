import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectAnalystRows } from './analystEngine.js';

test('top-k preserves numeric ties, missing values and matched rows in both directions', async () => {
  const rows = [
    { id: 'Z', frp: 10 }, { id: 'B', frp: 50 }, { id: 'A', frp: 50 },
    { id: 'empty', frp: '' }, { id: 'missing', frp: null }, { id: 'C', frp: 20 },
  ];
  for (const [sortDir, expected] of [['desc', ['A', 'B', 'C']], ['asc', ['Z', 'C', 'A']]]) {
    const result = await selectAnalystRows([{ key: 'local-firms', rows }], { sortBy: 'frp', sortDir, limit: 3 });
    assert.deepEqual(result.items.map(row => row.id), expected);
    assert.equal(result.count, rows.length);
    assert.deepEqual(result.matched[0].rows, rows);
    assert.equal(result.summary.frpMin, 10);
    assert.equal(result.summary.frpMax, 50);
    result.items[0].frp = -1;
    assert.equal(rows.some(row => row.frp === -1), false);
  }
});

test('filtered top-k excludes rejected rows from count and follow-up memory', async () => {
  const rows = [{ id: 'A', frp: 10 }, { id: 'B', frp: 50 }, { id: 'C', frp: 20 }];
  const result = await selectAnalystRows([{ key: 'local-firms', rows }], {
    sortBy: 'frp', limit: 1,
    filters: [{ field: 'frp', op: 'gte', value: 20, type: 'number' }],
  });
  assert.equal(result.count, 2);
  assert.deepEqual(result.items.map(row => row.id), ['B']);
  assert.deepEqual(result.matched[0].rows.map(row => row.id), ['B', 'C']);
});
