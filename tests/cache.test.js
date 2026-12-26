import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cachedCatalog,
  refreshCatalog,
  invalidateCatalog,
} from '../src/lib/catalogCache.js';
import { api, collection } from '../src/lib/api.js';

const rows = [{ id: 1, name: 'Jacket', price: 35 }];
test.beforeEach(() => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (k) => storage.get(k),
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
  };
});
test.afterEach(() => {
  delete globalThis.localStorage;
});
test('public cache expires after five minutes and excludes private collections', async (t) => {
  const clock = t.mock.method(Date, 'now', () => 1000);
  await refreshCatalog('products', async () => rows);
  await refreshCatalog('orders', async () => rows);
  assert.equal(cachedCatalog('orders'), undefined);
  assert.deepEqual(cachedCatalog('products'), rows);
  clock.mock.mockImplementation(() => 301000);
  assert.equal(cachedCatalog('products'), undefined);
});
test('failed refresh leaves the last complete catalog available', async () => {
  await refreshCatalog('products', async () => rows);
  await assert.rejects(
    refreshCatalog('products', async () => {
      throw Error('offline');
    }),
  );
  assert.deepEqual(cachedCatalog('products'), rows);
});
test('a successful product edit invalidates public entries and older pending reads', async (t) => {
  await refreshCatalog('categories', async () => rows);
  let finish;
  const pending = refreshCatalog(
    'products',
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data: rows[0] }),
  );
  await api('/admin/products/1', null, 'PATCH', { price: 42 });
  finish(rows);
  await pending;
  assert.equal(cachedCatalog('products'), undefined);
  assert.equal(cachedCatalog('categories'), undefined);
});
test('first page can render before the full catalog is cached', async (t) => {
  let preview;
  t.mock.method(globalThis, 'fetch', async (url) => {
    const page = Number(new URL(url).searchParams.get('page'));
    if (page === 2) {
      assert.deepEqual(preview, rows);
      assert.equal(cachedCatalog('products'), undefined);
    }
    return Response.json({
      data: page === 1 ? rows : [{ id: 2, name: 'Shirt' }],
      meta: { last_page: 2 },
    });
  });
  await refreshCatalog('products', () =>
    collection('/products', (first) => {
      preview = first;
    }),
  );
  assert.equal(cachedCatalog('products').length, 2);
});
test('disabled browser storage does not block the storefront', async () => {
  delete globalThis.localStorage;
  assert.equal(cachedCatalog('products'), undefined);
  assert.deepEqual(await refreshCatalog('products', async () => rows), rows);
  invalidateCatalog();
});
