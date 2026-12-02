# Clrea Fashion

Clerla is a React and Vite fashion storefront with a browsable catalog, cart, and wishlist.

[Open the live storefront](https://prernaingale501-bit.github.io/Clrea-fashion/)

## Run locally

```sh
npm ci
npm run dev
```

Run `npm run build` to build the storefront for production.

## Marketplace setup

The storefront runs in demo mode when Supabase is unconfigured. For database-backed accounts, orders, and payments, follow [the Supabase setup guide](SUPABASE_SETUP.md). The GitHub Pages build reads the optional public `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from repository Actions variables. Keep service-role and payment secrets in Supabase.
