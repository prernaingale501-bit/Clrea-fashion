# Clerla Fashion

Run `npm ci` and `npm run dev`. Open the URL printed by Vite. The default API is https://clerla-api.onrender.com/api/v1. The local proxy forwards requests to the **live database**. Use a staging origin in .env.local before testing writes.

| Area | Route | Required role |
| --- | --- | --- |
| Storefront | /shop/All | Public |
| My account, bag and checkout | /account, /cart, /checkout | customer |
| Vendor portal | /vendor | vendor |
| Admin portal | /admin | super_admin |

Each panel has a separate bearer session in sessionStorage. Sign out of each panel when finished. Customer sign-in is required to save items and add to the bag. Review the address and coupon quote before confirming cash on delivery. Refund recording in admin requires an external payment reference.

## Deployment

Set VITE_API_URL to the API origin without /api/v1 to override Render. Restart Vite or rebuild after changing it. Production uses direct HTTPS requests. Allow the deployed website origin and Authorization header in Laravel CORS. The Pages workflow builds with the repository base path and copies the SPA entry to 404.html. Run `npm run build` to verify the bundle. Never put passwords or bearer tokens in Vite variables.

The supabase directory and SUPABASE_SETUP.md describe the previous backend and are unused by this client.
