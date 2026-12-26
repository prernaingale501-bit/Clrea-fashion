import test from 'node:test';
import assert from 'node:assert/strict';
import { api, collection, productView } from '../src/lib/api.js';

test('maps nested categories and keeps distinct stock and prices by option', () => {
  const item = productView(
    {
      id: 1,
      category: { id: 8, name: 'Tops' },
      price: '20.50',
      stock: 1,
      variants: [
        { id: 1 },
        { id: 2, variant_color: 'Blue', stock: 0, price: '19.50' },
      ],
    },
    [{ id: 7, name: 'Women', children: [{ id: 8 }] }],
  );
  assert.equal(item.parentCategory, 'Women');
  assert.deepEqual(
    item.variants.map((v) => [v.id, v.price, v.inventory.quantity]),
    [
      [1, 20.5, 1],
      [2, 19.5, 0],
    ],
  );
});
test('reads every catalog page, sharing concurrent requests', async (t) => {
  const mock = t.mock.method(globalThis, 'fetch', async (url) => {
    const page = Number(new URL(url).searchParams.get('page'));
    return Response.json({ data: [page], meta: { last_page: 2 } });
  });
  const result = await Promise.all([
    collection('/products'),
    collection('/products'),
  ]);
  assert.deepEqual(result, [
    [1, 2],
    [1, 2],
  ]);
  assert.equal(mock.mock.callCount(), 2);
});
test('keeps panel credentials separate and excludes them from public reads', async (t) => {
  globalThis.sessionStorage = { getItem: (key) => key.split(':')[1] };
  const mock = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ data: [] }),
  );
  await Promise.all([
    api('/products'),
    api('/auth/me', 'vendor'),
    api('/auth/me', 'admin'),
  ]);
  assert.deepEqual(
    mock.mock.calls.map((c) => c.arguments[1].headers.Authorization),
    [undefined, 'Bearer vendor', 'Bearer admin'],
  );
  delete globalThis.sessionStorage;
});
test('exposes API validation messages', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ errors: { email: ['Invalid email'] } }, { status: 422 }),
  );
  await assert.rejects(api('/auth/login', null, 'POST', {}), /Invalid email/);
});
