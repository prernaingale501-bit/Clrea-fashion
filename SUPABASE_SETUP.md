# Supabase marketplace setup

The migration in `supabase/migrations` adds the relational marketplace schema, role-aware RLS policies, private vendor-document storage, public catalog image buckets, an admin-only vendor review function, and database-priced multi-vendor COD order creation. The React app also has Supabase email/password authentication, vendor approval gating, vendor product submission, customer accounts, catalog/product pages, remote cart and wishlist, and an admin panel for live stats, vendor/product review, orders, and customers.

## Apply the schema

1. Create a Supabase project and install the Supabase CLI.
2. From this folder, run `supabase login`, `supabase link --project-ref YOUR_PROJECT_REF`, then `supabase db push`.
3. Copy `.env.example` to `.env.local` and set the project URL and public/anon key. Only those public values belong in Vite environment variables.
4. Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `SUPABASE_SERVICE_ROLE_KEY` in Supabase Edge Function secrets. Do not put these secrets in Vite environment variables.
5. Deploy `razorpay-create-order`, `razorpay-verify-payment`, and `razorpay-cancel-order` with `supabase functions deploy`.
6. Configure email verification and password recovery URLs in Supabase Auth.
7. Create the first admin through a trusted SQL editor or server-side script by changing that account's `profiles.role` to `admin`. Never expose a service-role key to the browser.

The migration intentionally has no public way to create admin users or to directly approve vendors. Admin approval uses `public.review_vendor_application(application_id, decision, reason)` and writes an audit record and vendor notification. Rejections require a reason.

## Still outstanding

The SQL migration and Edge Functions have not been applied or deployed to a real project. Razorpay uses a server-side order and signature verification flow, but it still needs live credentials and a webhook for asynchronous payment events. The existing app still lacks full product editing/deletion and inventory adjustment, vendor shipment processing and payouts, customer returns/cancellations/refunds, full coupon/category/brand/banner/commission/payout/settings management, CSV reports, email delivery, and several requested support and policy pages. No Supabase project, payment credentials, or deployment target was supplied, so live integration cannot be validated here.

When Supabase is not configured, the existing demo routes remain available. In configured mode, the customer catalog/cart/order path and vendor product and admin review screens use database-backed data; other unimplemented modules must not be treated as live marketplace operations.
