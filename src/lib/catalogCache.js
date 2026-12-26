// Only anonymous public collections are eligible. Never persist a panel response.
const prefix =
  'clerla:catalog:v1:' +
  (import.meta.env?.VITE_API_URL || 'https://clerla-api.onrender.com');
const keys = {
  products: prefix + ':products',
  categories: prefix + ':categories',
};
const maxAge = 5 * 60 * 1000;
let generation = 0;

export function cachedCatalog(name) {
  if (!Object.hasOwn(keys, name)) return;
  try {
    const entry = JSON.parse(localStorage.getItem(keys[name]));
    if (!entry) return;
    const age = Date.now() - entry.time;
    if (
      age >= 0 &&
      age < maxAge &&
      Array.isArray(entry.rows) &&
      entry.rows.every((r) => r && typeof r.name === 'string' && r.id != null)
    )
      return entry.rows;
    localStorage.removeItem(keys[name]);
  } catch {
    /* Storage may be disabled or contain invalid JSON. */
  }
}
export async function refreshCatalog(name, load) {
  const started = generation;
  const rows = await load();
  if (started === generation && Object.hasOwn(keys, name)) {
    try {
      localStorage.setItem(
        keys[name],
        JSON.stringify({ time: Date.now(), rows }),
      );
    } catch {
      /* Quota limits should never prevent rendering fresh products. */
    }
  }
  return rows;
}
export function invalidateCatalog() {
  generation++;
  try {
    for (const key of Object.values(keys)) localStorage.removeItem(key);
  } catch {
    /* The browser can block storage access. */
  }
}
