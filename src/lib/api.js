import { invalidateCatalog } from './catalogCache.js';
const origin = import.meta.env?.DEV
  ? ''
  : import.meta.env?.VITE_API_URL
    ? new URL(import.meta.env.VITE_API_URL).origin
    : '';
const key = (panel) => 'clerla:' + panel + ':token';
export const token = (panel) => panel && sessionStorage.getItem(key(panel));
export function setToken(panel, value) {
  pending.clear();
  if (value) sessionStorage.setItem(key(panel), value);
  else sessionStorage.removeItem(key(panel));
  window.dispatchEvent(new CustomEvent('session', { detail: panel }));
}
// Share concurrent reads only. Never reuse results after a write or session change.
const pending = new Map();
export function api(path, panel, method = 'GET', body, file = false) {
  if (method !== 'GET' || file) {
    pending.clear();
    return request(path, panel, method, body, file);
  }
  const id = JSON.stringify([panel, path]);
  if (!pending.has(id)) {
    const result = request(path, panel, method).finally(() => {
      if (pending.get(id) === result) pending.delete(id);
    });
    pending.set(id, result);
  }
  return pending.get(id);
}
async function request(path, panel, method, body, file) {
  const current = token(panel);
  const headers = { Accept: 'application/json' };
  if (panel && !current) throw Error('Please sign in again.');
  if (current) headers.Authorization = 'Bearer ' + current;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(body);
  }
  const response = await fetch(origin + '/api/v1' + path, {
    method,
    body,
    headers,
    redirect: 'error',
  });
  if (panel && current !== token(panel)) throw Error('Session changed.');
  if (
    response.ok &&
    method !== 'GET' &&
    /^\/(admin|vendor)\/(products|categories|vendors|reviews|settings)(\/|$)|^\/(orders|reviews)(\/|$)/.test(
      path,
    )
  ) {
    pending.clear();
    invalidateCatalog();
  }
  if (response.status === 401 && panel) setToken(panel, null);
  if (file && response.ok) return response.blob();
  if (response.status === 204) return {};
  const result = await response.json().catch(() => null);
  if (panel && current !== token(panel)) throw Error('Session changed.');
  if (!response.ok || !result)
    throw Error(
      Object.values(result?.errors || {})
        .flat()
        .join(' ') ||
        result?.message ||
        'Service unavailable. Please retry.',
    );
  return result;
}
export async function collection(path, onFirstPage) {
  const rows = [];
  for (let page = 1; ; page++) {
    const result = await api(path + '?per_page=50&page=' + page);
    rows.push(...result.data);
    if (page === 1 && result.meta?.last_page > 1) onFirstPage?.(result.data);
    if (page >= (result.meta?.last_page || 1)) return rows;
  }
}
export function productView(row, tree = []) {
  const options = [row, ...(row.variants || []).filter((v) => v.id !== row.id)];
  const root = tree.find((c) => contains(c, row.category?.id));
  return {
    ...row,
    category: row.category?.name || 'All',
    parentCategory: root?.name,
    brand: row.vendor?.business_name || '',
    price: Number(row.price),
    old: Number(row.compare_at_price) || null,
    rating: row.rating_avg,
    reviews: row.rating_count,
    tag: row.is_new ? 'New' : '',
    gallery: row.images?.map((i) => i.url),
    variants: options.map((v) => ({
      ...v,
      price: Number(v.price),
      size: v.variant_size || 'One size',
      colour: v.variant_color || 'Standard',
      inventory: { quantity: v.stock },
    })),
  };
}
function contains(c, id) {
  return c.id === id || c.children?.some((child) => contains(child, id));
}
