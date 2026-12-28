# Clerla Fashion

Run `npm ci` and `npm run dev`. Open the URL printed by Vite. The default API is https://clerla-api.onrender.com/api/v1. The local proxy forwards requests to the **live database**. Use a staging origin in .env.local before testing writes.

| Area | Route | Required role |
| --- | --- | --- |
| Storefront | /shop/All | Public |
| My account, bag and checkout | /account, /cart, /checkout | customer |
| Vendor portal | /vendor | vendor |
| Admin portal | /admin | super_admin |

Each panel has a separate bearer session in sessionStorage. Sign out of each panel when finished. Customer sign-in is required to save items and add to the bag. Review the address and coupon quote before confirming cash on delivery. Refund recording in admin requires an external payment reference.

## Deployment on Vercel

Import this repository into Vercel as a Vite project. Use `npm run build` as the build command and `dist` as the output directory; Vercel can detect both automatically. `vercel.json` sends client-side routes to the SPA entry so links such as `/shop/All`, `/account`, `/vendor`, and `/admin` load when opened directly.

The production API defaults to `https://clerla-api.onrender.com` through a Vercel rewrite for `/api/v1/*`, keeping browser API calls on the Vercel origin. If you set `VITE_API_URL` in Vercel, requests go directly to that API origin instead; the backend must then allow the deployed website origin and the `Authorization` header in CORS. Never put passwords or bearer tokens in Vite variables.

The supabase directory and SUPABASE_SETUP.md describe the previous backend and are unused by this client.

## Storefront cache

Public catalog and category lists are stored in browser local storage for up to five minutes. Each visit refreshes them in the background. Product details, customer records, cart, checkout and staff requests bypass this cache. A successful catalog edit in this browser invalidates the saved lists. On a first visit the homepage renders while the catalog loads. Run `node --test tests/*.test.js` for API and cache checks.
