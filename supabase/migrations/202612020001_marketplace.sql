-- Clerla marketplace foundation. Apply with `supabase db push` after linking a project.
create extension if not exists pgcrypto;

create type public.app_role as enum ('customer', 'vendor', 'admin');
create type public.vendor_status as enum ('pending', 'approved', 'rejected', 'suspended');
create type public.application_status as enum ('pending', 'approved', 'rejected', 'more_info');
create type public.product_status as enum ('draft', 'pending', 'approved', 'rejected', 'archived');
create type public.order_status as enum ('pending_payment', 'placed', 'processing', 'partially_shipped', 'shipped', 'delivered', 'cancelled', 'returned', 'refunded');

create function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'customer',
  full_name text not null default '',
  email text not null default '',
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create function public.guard_profile_role() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and new.role is distinct from old.role then
    raise exception 'Profile roles can only be changed by a trusted server operation';
  end if;
  return new;
end $$;
create trigger profiles_guard_role before update on public.profiles for each row execute function public.guard_profile_role();
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles(id, full_name, email, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name',''), coalesce(new.email,''), new.phone)
  on conflict (id) do nothing;
  return new;
end $$;
create trigger auth_user_profile after insert on auth.users for each row execute function public.handle_new_user();

create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_active)
$$;
create table public.vendors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  status public.vendor_status not null default 'pending',
  business_name text not null,
  store_name text not null,
  description text not null default '',
  category_id uuid,
  phone text,
  address jsonb not null default '{}'::jsonb,
  tax_id text,
  pan_last4 text,
  bank_details jsonb not null default '{}'::jsonb,
  logo_path text,
  banner_path text,
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.public_vendor_stores (
  vendor_id uuid primary key references public.vendors(id) on delete cascade,
  store_name text not null, description text not null default '', logo_path text, banner_path text,
  updated_at timestamptz not null default now()
);
alter table public.public_vendor_stores enable row level security;
create policy "public reads approved stores" on public.public_vendor_stores for select to anon,authenticated using (true);
create policy "admins manage public stores" on public.public_vendor_stores for all to authenticated using (public.is_admin()) with check (public.is_admin());
create function public.sync_public_vendor_store() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status='approved' then
    insert into public.public_vendor_stores(vendor_id,store_name,description,logo_path,banner_path,updated_at)
    values(new.id,new.store_name,new.description,new.logo_path,new.banner_path,now())
    on conflict(vendor_id) do update set store_name=excluded.store_name,description=excluded.description,logo_path=excluded.logo_path,banner_path=excluded.banner_path,updated_at=now();
  else
    delete from public.public_vendor_stores where vendor_id=new.id;
  end if;
  return new;
end $$;
create trigger vendors_sync_public_store after insert or update on public.vendors for each row execute function public.sync_public_vendor_store();
create function public.current_vendor_id() returns uuid language sql stable security definer set search_path = public as $$
  select id from public.vendors where user_id = auth.uid() and status = 'approved' limit 1
$$;
create function public.vendor_is_approved(p_vendor_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.vendors where id=p_vendor_id and status='approved')
$$;
create trigger vendors_updated before update on public.vendors for each row execute function public.set_updated_at();
create function public.guard_vendor_status() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and not public.is_admin() and coalesce(auth.role(),'') <> 'service_role'
     and not (old.status='rejected' and new.status='pending') then
    raise exception 'Only marketplace admins can change vendor status';
  end if;
  return new;
end $$;
create trigger vendors_guard_status before update on public.vendors for each row execute function public.guard_vendor_status();

create table public.vendor_applications (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  submitted_by uuid not null references public.profiles(id) on delete cascade,
  status public.application_status not null default 'pending',
  personal_info jsonb not null default '{}'::jsonb,
  business_info jsonb not null default '{}'::jsonb,
  verification_info jsonb not null default '{}'::jsonb,
  rejection_reason text,
  admin_note text,
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger applications_updated before update on public.vendor_applications for each row execute function public.set_updated_at();
create table public.vendor_documents (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.vendor_applications(id) on delete cascade,
  storage_path text not null unique,
  document_type text not null,
  uploaded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  description text not null default '',
  image_path text,
  is_visible boolean not null default true,
  display_order integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger categories_updated before update on public.categories for each row execute function public.set_updated_at();
alter table public.vendors add constraint vendors_category_fk foreign key(category_id) references public.categories(id) on delete set null;
create table public.brands (
  id uuid primary key default gen_random_uuid(), name text not null unique, slug text not null unique,
  description text not null default '', logo_path text, is_featured boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger brands_updated before update on public.brands for each row execute function public.set_updated_at();

create table public.products (
  id uuid primary key default gen_random_uuid(),
  vendor_id uuid not null references public.vendors(id) on delete cascade,
  category_id uuid not null references public.categories(id),
  brand_id uuid references public.brands(id) on delete set null,
  name text not null, slug text not null, description text not null default '',
  specifications jsonb not null default '{}'::jsonb,
  sku text, price numeric(12,2) not null check(price >= 0), sale_price numeric(12,2) check(sale_price is null or (sale_price >= 0 and sale_price <= price)),
  status public.product_status not null default 'draft', rejection_reason text, is_featured boolean not null default false,
  average_rating numeric(3,2) not null default 0 check(average_rating between 0 and 5), review_count integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique(vendor_id, slug), unique(vendor_id, sku)
);
create index products_browse_idx on public.products(category_id, status, created_at desc);
create index products_vendor_idx on public.products(vendor_id, status);
create trigger products_updated before update on public.products for each row execute function public.set_updated_at();
create table public.product_images (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null, alt_text text not null default '', display_order integer not null default 0,
  created_at timestamptz not null default now(), unique(product_id, display_order)
);
create table public.product_variants (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  sku text, size text, colour text, price_delta numeric(12,2) not null default 0,
  created_at timestamptz not null default now(), unique(product_id, sku)
);
create table public.inventory (
  variant_id uuid primary key references public.product_variants(id) on delete cascade,
  quantity integer not null default 0 check(quantity >= 0), low_stock_threshold integer not null default 5 check(low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

create table public.addresses (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null default 'Home', recipient text not null, phone text not null,
  line1 text not null, line2 text, city text not null, state text not null, postal_code text not null, country text not null,
  is_default boolean not null default false, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.carts (
  id uuid primary key default gen_random_uuid(), user_id uuid not null unique references public.profiles(id) on delete cascade,
  coupon_id uuid, updated_at timestamptz not null default now()
);
create table public.cart_items (
  id uuid primary key default gen_random_uuid(), cart_id uuid not null references public.carts(id) on delete cascade,
  product_id uuid not null references public.products(id), variant_id uuid references public.product_variants(id),
  quantity integer not null check(quantity > 0), created_at timestamptz not null default now(), unique(cart_id, variant_id)
);
create table public.wishlists (
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(user_id, product_id)
);

create table public.coupons (
  id uuid primary key default gen_random_uuid(), code text not null unique,
  discount_type text not null check(discount_type in ('percentage','fixed')), discount_value numeric(12,2) not null check(discount_value > 0),
  minimum_order numeric(12,2) not null default 0, maximum_discount numeric(12,2), usage_limit integer,
  starts_at timestamptz, expires_at timestamptz, is_active boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.orders (
  id uuid primary key default gen_random_uuid(), order_number text not null unique default ('CL-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,12))),
  customer_id uuid not null references public.profiles(id), address_snapshot jsonb not null,
  status public.order_status not null default 'pending_payment', currency char(3) not null default 'INR',
  subtotal numeric(12,2) not null check(subtotal >= 0), discount numeric(12,2) not null default 0 check(discount >= 0),
  shipping numeric(12,2) not null default 0 check(shipping >= 0), tax numeric(12,2) not null default 0 check(tax >= 0), total numeric(12,2) not null check(total >= 0),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index orders_customer_idx on public.orders(customer_id, created_at desc);
create table public.coupon_redemptions (
  id uuid primary key default gen_random_uuid(), coupon_id uuid not null references public.coupons(id),
  user_id uuid not null references public.profiles(id), order_id uuid not null references public.orders(id),
  created_at timestamptz not null default now(), unique(coupon_id,order_id)
);
create table public.suborders (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id) on delete cascade,
  vendor_id uuid not null references public.vendors(id), status public.order_status not null default 'placed',
  subtotal numeric(12,2) not null check(subtotal >= 0), commission numeric(12,2) not null default 0 check(commission >= 0),
  vendor_earning numeric(12,2) not null check(vendor_earning >= 0), shipping_reference text, shipped_at timestamptz, delivered_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(order_id, vendor_id)
);
create table public.order_items (
  id uuid primary key default gen_random_uuid(), suborder_id uuid not null references public.suborders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null, variant_id uuid references public.product_variants(id) on delete set null,
  product_snapshot jsonb not null, quantity integer not null check(quantity > 0), unit_price numeric(12,2) not null check(unit_price >= 0),
  created_at timestamptz not null default now()
);
create table public.payments (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id),
  provider text not null check(provider in ('razorpay','cod')), provider_order_id text, provider_payment_id text,
  amount numeric(12,2) not null check(amount >= 0), currency char(3) not null default 'INR',
  status text not null default 'created' check(status in ('created','authorized','captured','failed','refunded','cod_due')),
  verified_at timestamptz, metadata jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);
create table public.commission_rules (
  id uuid primary key default gen_random_uuid(), category_id uuid references public.categories(id) on delete cascade,
  vendor_id uuid references public.vendors(id) on delete cascade, rate numeric(5,2) not null check(rate between 0 and 100),
  active_from timestamptz not null default now(), active_until timestamptz, created_at timestamptz not null default now()
);
create table public.payouts (
  id uuid primary key default gen_random_uuid(), vendor_id uuid not null references public.vendors(id), amount numeric(12,2) not null check(amount > 0),
  status text not null default 'requested' check(status in ('requested','approved','rejected','paid')),
  payment_reference text, reviewed_by uuid references public.profiles(id), reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create function public.guard_paid_payout_reference() returns trigger language plpgsql as $$
begin
  if new.status='paid' and nullif(trim(new.payment_reference),'') is null then
    raise exception 'A payment reference is required before marking a payout paid';
  end if;
  return new;
end $$;
create trigger payouts_require_reference before insert or update on public.payouts for each row execute function public.guard_paid_payout_reference();
create table public.returns (
  id uuid primary key default gen_random_uuid(), order_item_id uuid not null references public.order_items(id), customer_id uuid not null references public.profiles(id),
  reason text not null, status text not null default 'requested' check(status in ('requested','approved','rejected','received','refunded')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.refunds (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders(id), payment_id uuid references public.payments(id),
  amount numeric(12,2) not null check(amount > 0), status text not null default 'requested', provider_reference text,
  created_at timestamptz not null default now()
);
create table public.reviews (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products(id) on delete cascade,
  customer_id uuid not null references public.profiles(id) on delete cascade, rating integer not null check(rating between 1 and 5),
  title text, body text not null default '', is_verified_purchase boolean not null default false,
  created_at timestamptz not null default now(), unique(product_id, customer_id)
);
create function public.mark_verified_review() returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.is_verified_purchase=exists(select 1 from public.order_items i join public.suborders s on s.id=i.suborder_id join public.orders o on o.id=s.order_id
    where i.product_id=new.product_id and o.customer_id=new.customer_id and o.status in ('placed','processing','partially_shipped','shipped','delivered'));
  return new;
end $$;
create trigger reviews_verified before insert or update on public.reviews for each row execute function public.mark_verified_review();
create table public.notifications (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null, title text not null, body text not null default '', read_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.banners (
  id uuid primary key default gen_random_uuid(), title text not null, image_path text not null, target_url text,
  starts_at timestamptz, ends_at timestamptz, is_active boolean not null default false, display_order integer not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.shipping_records (
  id uuid primary key default gen_random_uuid(), suborder_id uuid not null references public.suborders(id) on delete cascade,
  carrier text, tracking_number text, tracking_url text, status text not null default 'pending', events jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(), user_id uuid not null references public.profiles(id), subject text not null, body text not null,
  status text not null default 'open' check(status in ('open','in_progress','resolved','closed')), assigned_to uuid references public.profiles(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.website_settings (
  key text primary key, value jsonb not null default '{}'::jsonb, updated_by uuid references public.profiles(id), updated_at timestamptz not null default now()
);
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(), actor_id uuid references public.profiles(id), action text not null,
  entity_type text not null, entity_id uuid, details jsonb not null default '{}'::jsonb, created_at timestamptz not null default now()
);

-- Do not allow browser clients to grant themselves elevated privileges or mutate financial records.
do $$ declare t text; begin
  foreach t in array array['profiles','vendors','vendor_applications','vendor_documents','categories','brands','products','product_images','product_variants','inventory','addresses','carts','cart_items','wishlists','coupons','orders','coupon_redemptions','suborders','order_items','payments','commission_rules','payouts','returns','refunds','reviews','notifications','banners','shipping_records','support_tickets','website_settings','audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy "profiles read self or admin" on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profiles update self" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "admin manages profiles" on public.profiles for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "vendors read own or admin" on public.vendors for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "vendors insert own pending" on public.vendors for insert to authenticated with check (user_id = auth.uid() and status = 'pending');
create policy "vendors update own pending" on public.vendors for update to authenticated using (user_id = auth.uid() and status = 'pending') with check (user_id = auth.uid() and status = 'pending');
create policy "vendors delete own pending" on public.vendors for delete to authenticated using (user_id=auth.uid() and status='pending');
create policy "vendor may reapply after rejection" on public.vendors for update to authenticated using (user_id=auth.uid() and status='rejected') with check (user_id=auth.uid() and status='pending');
create policy "approved vendor updates own store" on public.vendors for update to authenticated using (user_id = auth.uid() and status = 'approved') with check (user_id = auth.uid() and status = 'approved');
create policy "admin manages vendors" on public.vendors for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "applications read own or admin" on public.vendor_applications for select to authenticated using (submitted_by = auth.uid() or public.is_admin());
create policy "applications submit own" on public.vendor_applications for insert to authenticated with check (submitted_by = auth.uid() and status = 'pending');
create policy "vendor responds to info request" on public.vendor_applications for update to authenticated using (submitted_by=auth.uid() and status='more_info') with check (submitted_by=auth.uid() and status='pending');
create policy "admin reviews applications" on public.vendor_applications for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "vendor documents read own or admin" on public.vendor_documents for select to authenticated using (uploaded_by = auth.uid() or public.is_admin());
create policy "vendor documents insert own" on public.vendor_documents for insert to authenticated with check (uploaded_by = auth.uid() and exists(select 1 from public.vendor_applications a where a.id = application_id and a.submitted_by = auth.uid() and a.status = 'pending'));

create policy "visible categories public read" on public.categories for select to anon, authenticated using (is_visible or public.is_admin());
create policy "admin manages categories" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "brands public read" on public.brands for select to anon, authenticated using (true);
create policy "admin manages brands" on public.brands for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "approved products public read" on public.products for select to anon, authenticated using ((status = 'approved' and public.vendor_is_approved(vendor_id)) or vendor_id = public.current_vendor_id() or public.is_admin());
create policy "vendor manages own products" on public.products for all to authenticated using (vendor_id = public.current_vendor_id() or public.is_admin()) with check ((vendor_id = public.current_vendor_id() and status in ('draft','pending','archived')) or public.is_admin());
create policy "product images follow product access" on public.product_images for select to anon, authenticated using (exists(select 1 from public.products p where p.id = product_id and (p.status = 'approved' or p.vendor_id = public.current_vendor_id() or public.is_admin())));
create policy "vendor manages own product images" on public.product_images for all to authenticated using (exists(select 1 from public.products p where p.id = product_id and (p.vendor_id = public.current_vendor_id() or public.is_admin()))) with check (exists(select 1 from public.products p where p.id = product_id and (p.vendor_id = public.current_vendor_id() or public.is_admin())));
create policy "variants follow product" on public.product_variants for all to authenticated using (exists(select 1 from public.products p where p.id = product_id and (p.vendor_id = public.current_vendor_id() or p.status = 'approved' or public.is_admin()))) with check (exists(select 1 from public.products p where p.id = product_id and (p.vendor_id = public.current_vendor_id() or public.is_admin())));
create policy "public reads approved product variants" on public.product_variants for select to anon using (exists(select 1 from public.products p where p.id=product_id and p.status='approved' and public.vendor_is_approved(p.vendor_id)));
create policy "inventory public read" on public.inventory for select to anon, authenticated using (exists(select 1 from public.product_variants pv join public.products p on p.id=pv.product_id where pv.id=variant_id and p.status='approved' and public.vendor_is_approved(p.vendor_id)));
create policy "vendor manages own inventory" on public.inventory for all to authenticated using (exists(select 1 from public.product_variants v join public.products p on p.id = v.product_id where v.id = variant_id and (p.vendor_id = public.current_vendor_id() or public.is_admin()))) with check (exists(select 1 from public.product_variants v join public.products p on p.id = v.product_id where v.id = variant_id and (p.vendor_id = public.current_vendor_id() or public.is_admin())));

create policy "addresses own or admin" on public.addresses for all to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "carts own or admin" on public.carts for all to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "cart items own cart" on public.cart_items for all to authenticated using (exists(select 1 from public.carts c where c.id = cart_id and (c.user_id = auth.uid() or public.is_admin()))) with check (exists(select 1 from public.carts c where c.id = cart_id and (c.user_id = auth.uid() or public.is_admin())));
create policy "wishlist own or admin" on public.wishlists for all to authenticated using (user_id = auth.uid() or public.is_admin()) with check (user_id = auth.uid() or public.is_admin());
create policy "active coupons public read" on public.coupons for select to anon, authenticated using (is_active and (starts_at is null or starts_at <= now()) and (expires_at is null or expires_at > now()) or public.is_admin());
create policy "admin manages coupons" on public.coupons for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "orders customer or admin" on public.orders for select to authenticated using (customer_id = auth.uid() or public.is_admin());
create policy "vendor reads parent order for own fulfillment" on public.orders for select to authenticated using (public.is_admin() or exists(select 1 from public.suborders s where s.order_id=orders.id and s.vendor_id=public.current_vendor_id()));
create policy "coupon redemption customer or admin read" on public.coupon_redemptions for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "suborders related parties" on public.suborders for select to authenticated using (public.is_admin() or exists(select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid()) or vendor_id = public.current_vendor_id());
create policy "order items related parties" on public.order_items for select to authenticated using (public.is_admin() or exists(select 1 from public.suborders s join public.orders o on o.id=s.order_id where s.id=suborder_id and (o.customer_id=auth.uid() or s.vendor_id=public.current_vendor_id())));
create policy "payments customer or admin" on public.payments for select to authenticated using (public.is_admin() or exists(select 1 from public.orders o where o.id=order_id and o.customer_id=auth.uid()));
create policy "commission rules public read" on public.commission_rules for select to authenticated using (true);
create policy "admin manages commission rules" on public.commission_rules for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "vendor reads own payouts" on public.payouts for select to authenticated using (public.is_admin() or vendor_id = public.current_vendor_id());
create policy "vendor requests own payout" on public.payouts for insert to authenticated with check (vendor_id = public.current_vendor_id() and status = 'requested');
create policy "admin processes payouts" on public.payouts for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "returns customer vendor admin read" on public.returns for select to authenticated using (public.is_admin() or customer_id = auth.uid() or exists(select 1 from public.order_items i join public.suborders s on s.id=i.suborder_id where i.id=order_item_id and s.vendor_id=public.current_vendor_id()));
create policy "customer requests own return" on public.returns for insert to authenticated with check (customer_id = auth.uid() and status='requested');
create policy "refunds customer or admin read" on public.refunds for select to authenticated using (public.is_admin() or exists(select 1 from public.orders o where o.id=order_id and o.customer_id=auth.uid()));
create policy "reviews public read" on public.reviews for select to anon, authenticated using (true);
create policy "customer creates own review" on public.reviews for insert to authenticated with check (customer_id=auth.uid());
create policy "customer edits own review" on public.reviews for update to authenticated using (customer_id=auth.uid()) with check (customer_id=auth.uid());
create policy "notifications own or admin" on public.notifications for all to authenticated using (user_id=auth.uid() or public.is_admin()) with check (user_id=auth.uid() or public.is_admin());
create policy "active banners public read" on public.banners for select to anon, authenticated using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()) or public.is_admin());
create policy "admin manages banners" on public.banners for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "shipping related parties" on public.shipping_records for select to authenticated using (public.is_admin() or exists(select 1 from public.suborders s join public.orders o on o.id=s.order_id where s.id=suborder_id and (o.customer_id=auth.uid() or s.vendor_id=public.current_vendor_id())));
create policy "support ticket own or admin" on public.support_tickets for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy "support ticket create own" on public.support_tickets for insert to authenticated with check (user_id=auth.uid());
create policy "admin updates support tickets" on public.support_tickets for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "settings public read" on public.website_settings for select to anon, authenticated using (key not like 'private.%' or public.is_admin());
create policy "admin manages settings" on public.website_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin reads audit logs" on public.audit_logs for select to authenticated using (public.is_admin());

-- Checkout computes all prices from the database, groups vendor items into suborders,
-- reserves inventory atomically, and exposes COD creation without direct order-table writes.
create function public.create_cod_order(p_address_id uuid, p_coupon_code text default null)
returns table(order_id uuid, order_number text, payable_total numeric)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid(); v_cart uuid; v_subtotal numeric(12,2); v_discount numeric(12,2) := 0;
  v_shipping numeric(12,2) := 0; v_tax numeric(12,2) := 0; v_total numeric(12,2);
  v_coupon public.coupons%rowtype; v_address jsonb; v_order_id uuid; v_order_number text;
  v_group record; v_commission numeric(12,2); v_group_sum numeric(12,2);
begin
  if v_user is null then raise exception 'Sign in required'; end if;
  select to_jsonb(a) into v_address from public.addresses a where a.id=p_address_id and a.user_id=v_user;
  if v_address is null then raise exception 'Select one of your saved delivery addresses'; end if;
  select id into v_cart from public.carts where user_id=v_user for update;
  if v_cart is null or not exists(select 1 from public.cart_items where cart_id=v_cart) then raise exception 'Your cart is empty'; end if;

  perform i.variant_id from public.cart_items i join public.inventory inv on inv.variant_id=i.variant_id
    where i.cart_id=v_cart for update of inv;
  if exists(
    select 1 from public.cart_items i
    left join public.product_variants pv on pv.id=i.variant_id
    left join public.inventory inv on inv.variant_id=pv.id
    join public.products p on p.id=i.product_id
    join public.vendors v on v.id=p.vendor_id
    where i.cart_id=v_cart and (p.status<>'approved' or v.status<>'approved' or pv.id is null or inv.variant_id is null or inv.quantity<i.quantity)
  ) then raise exception 'A cart item is unavailable or has insufficient stock'; end if;

  select round(sum(i.quantity*(coalesce(p.sale_price,p.price)+pv.price_delta)),2) into v_subtotal
  from public.cart_items i join public.products p on p.id=i.product_id
  join public.product_variants pv on pv.id=i.variant_id where i.cart_id=v_cart;
  if p_coupon_code is not null and length(trim(p_coupon_code))>0 then
    select * into v_coupon from public.coupons c where upper(c.code)=upper(trim(p_coupon_code)) and c.is_active
      and (c.starts_at is null or c.starts_at<=now()) and (c.expires_at is null or c.expires_at>now()) for update;
    if not found then raise exception 'Coupon is invalid or expired'; end if;
    if v_coupon.usage_limit is not null and (select count(*) from public.coupon_redemptions where coupon_id=v_coupon.id)>=v_coupon.usage_limit then
      raise exception 'Coupon usage limit has been reached';
    end if;
    if v_subtotal<v_coupon.minimum_order then raise exception 'Order does not meet the coupon minimum'; end if;
    if v_coupon.discount_type='percentage' then v_discount=round(v_subtotal*v_coupon.discount_value/100,2);
    else v_discount=least(v_coupon.discount_value,v_subtotal); end if;
    if v_coupon.maximum_discount is not null then v_discount=least(v_discount,v_coupon.maximum_discount); end if;
  end if;
  v_shipping=case when v_subtotal-v_discount >= coalesce((select (value->>'free_threshold')::numeric from public.website_settings where key='shipping'),75) then 0
    else coalesce((select (value->>'standard_fee')::numeric from public.website_settings where key='shipping'),99) end;
  v_tax=round((v_subtotal-v_discount)*coalesce((select (value->>'rate_percent')::numeric from public.website_settings where key='tax'),0)/100,2);
  v_total=v_subtotal-v_discount+v_shipping+v_tax;

  insert into public.orders(customer_id,address_snapshot,status,currency,subtotal,discount,shipping,tax,total)
    values(v_user,v_address,'placed','INR',v_subtotal,v_discount,v_shipping,v_tax,v_total)
    returning orders.id,orders.order_number into v_order_id,v_order_number;

  for v_group in
    select p.vendor_id,round(sum(i.quantity*(coalesce(p.sale_price,p.price)+pv.price_delta)),2) as amount
    from public.cart_items i join public.products p on p.id=i.product_id join public.product_variants pv on pv.id=i.variant_id
    where i.cart_id=v_cart group by p.vendor_id
  loop
    select round(sum(i.quantity*(coalesce(p.sale_price,p.price)+pv.price_delta)*coalesce((
      select cr.rate from public.commission_rules cr where cr.active_from<=now() and (cr.active_until is null or cr.active_until>now())
        and (cr.vendor_id=p.vendor_id or cr.category_id=p.category_id)
      order by (cr.vendor_id is not null) desc,(cr.category_id is not null) desc limit 1
    ),10)/100),2) into v_commission
    from public.cart_items i join public.products p on p.id=i.product_id join public.product_variants pv on pv.id=i.variant_id
    where i.cart_id=v_cart and p.vendor_id=v_group.vendor_id;
    insert into public.suborders(order_id,vendor_id,status,subtotal,commission,vendor_earning)
      values(v_order_id,v_group.vendor_id,'placed',v_group.amount,v_commission,v_group.amount-v_commission);
    insert into public.order_items(suborder_id,product_id,variant_id,product_snapshot,quantity,unit_price)
      select s.id,p.id,pv.id,jsonb_build_object('name',p.name,'sku',pv.sku,'size',pv.size,'colour',pv.colour,'category_id',p.category_id),i.quantity,
        coalesce(p.sale_price,p.price)+pv.price_delta
      from public.cart_items i join public.products p on p.id=i.product_id join public.product_variants pv on pv.id=i.variant_id
      join public.suborders s on s.order_id=v_order_id and s.vendor_id=p.vendor_id where i.cart_id=v_cart and p.vendor_id=v_group.vendor_id;
  end loop;
  update public.inventory inv set quantity=inv.quantity-i.quantity,updated_at=now()
    from public.cart_items i where i.cart_id=v_cart and inv.variant_id=i.variant_id;
  insert into public.payments(order_id,provider,amount,currency,status)
    values(v_order_id,'cod',v_total,'INR','cod_due');
  if p_coupon_code is not null and length(trim(p_coupon_code))>0 then
    insert into public.coupon_redemptions(coupon_id,user_id,order_id) values(v_coupon.id,v_user,v_order_id);
  end if;
  delete from public.cart_items where cart_id=v_cart;
  update public.carts set coupon_id=null,updated_at=now() where id=v_cart;
  return query select v_order_id,v_order_number,v_total;
end $$;
revoke all on function public.create_cod_order(uuid,text) from public, anon;
grant execute on function public.create_cod_order(uuid,text) to authenticated;

create function public.fail_pending_payment_order(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_customer uuid; v_cart uuid;
begin
  if coalesce(auth.role(),'')<>'service_role' then raise exception 'Trusted payment service required'; end if;
  select customer_id into v_customer from public.orders where id=p_order_id and status='pending_payment' for update;
  if v_customer is null then return; end if;
  insert into public.carts(user_id) values(v_customer) on conflict(user_id) do update set updated_at=now() returning id into v_cart;
  insert into public.cart_items(cart_id,product_id,variant_id,quantity)
    select v_cart,item.product_id,item.variant_id,item.quantity from public.order_items item
      join public.suborders sub on sub.id=item.suborder_id where sub.order_id=p_order_id and item.product_id is not null and item.variant_id is not null
    on conflict(cart_id,variant_id) do update set quantity=public.cart_items.quantity+excluded.quantity;
  update public.inventory inv set quantity=inv.quantity+item.quantity,updated_at=now()
    from public.order_items item join public.suborders sub on sub.id=item.suborder_id
    where sub.order_id=p_order_id and inv.variant_id=item.variant_id;
  update public.suborders set status='cancelled' where order_id=p_order_id;
  update public.orders set status='cancelled',updated_at=now() where id=p_order_id;
  update public.payments set status='failed' where order_id=p_order_id and provider='razorpay';
  delete from public.coupon_redemptions where order_id=p_order_id;
end $$;
revoke all on function public.fail_pending_payment_order(uuid) from public, anon, authenticated;
grant execute on function public.fail_pending_payment_order(uuid) to service_role;

-- Review decisions are server-side only; browsers cannot promote vendors directly.
create function public.review_vendor_application(p_application_id uuid, p_decision public.application_status, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare app public.vendor_applications%rowtype;
begin
  if not public.is_admin() then raise exception 'Admin access required'; end if;
  if p_decision not in ('approved','rejected','more_info') then raise exception 'Invalid decision'; end if;
  if p_decision = 'rejected' and nullif(trim(p_reason),'') is null then raise exception 'A rejection reason is required'; end if;
  select * into app from public.vendor_applications where id=p_application_id for update;
  if not found then raise exception 'Application not found'; end if;
  update public.vendor_applications set status=p_decision, rejection_reason=case when p_decision='rejected' then p_reason else null end,
    reviewed_by=auth.uid(), reviewed_at=now() where id=p_application_id;
  if p_decision='approved' then update public.vendors set status='approved', rejection_reason=null where id=app.vendor_id;
  elsif p_decision='rejected' then update public.vendors set status='rejected', rejection_reason=p_reason where id=app.vendor_id;
  else update public.vendors set status='pending' where id=app.vendor_id; end if;
  insert into public.notifications(user_id,kind,title,body) values
    (app.submitted_by,'vendor_application', 'Vendor application '||p_decision::text,
     case when p_decision='rejected' then coalesce(p_reason,'Please contact marketplace support.') else 'Your application status is now '||p_decision::text||'.' end);
  insert into public.audit_logs(actor_id,action,entity_type,entity_id,details)
    values(auth.uid(),'vendor_application_'||p_decision::text,'vendor_application',p_application_id,jsonb_build_object('reason',p_reason));
end $$;
revoke all on function public.review_vendor_application(uuid, public.application_status, text) from public, anon;
grant execute on function public.review_vendor_application(uuid, public.application_status, text) to authenticated;

-- Storage buckets: vendor verification documents remain private; catalog imagery is public.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('vendor-documents','vendor-documents',false,10485760,array['application/pdf','image/jpeg','image/png']),
       ('product-images','product-images',true,10485760,array['image/jpeg','image/png','image/webp']),
       ('store-assets','store-assets',true,10485760,array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "vendor uploads own verification docs" on storage.objects for insert to authenticated
with check (bucket_id='vendor-documents' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "vendor reads own docs admin reviews" on storage.objects for select to authenticated
using (bucket_id='vendor-documents' and ((storage.foldername(name))[1]=auth.uid()::text or public.is_admin()));
create policy "vendor deletes own docs" on storage.objects for delete to authenticated
using (bucket_id='vendor-documents' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "public reads product and store imagery" on storage.objects for select to anon, authenticated
using (bucket_id in ('product-images','store-assets'));
create policy "approved vendors upload public assets" on storage.objects for insert to authenticated
with check (bucket_id in ('product-images','store-assets') and (storage.foldername(name))[1]=public.current_vendor_id()::text);
create policy "vendors manage own public assets" on storage.objects for delete to authenticated
using (bucket_id in ('product-images','store-assets') and (storage.foldername(name))[1]=public.current_vendor_id()::text);

-- Initial fashion marketplace taxonomy.
insert into public.categories(name,slug,display_order) values
  ('Women','women',1),('Men','men',2),('Kids','kids',3),('Baby','baby',4),
  ('Footwear','footwear',5),('Accessories','accessories',6)
on conflict(slug) do nothing;
insert into public.categories(name,slug,parent_id,display_order)
select child.name, child.slug, parent.id, child.position
from (values
  ('T-shirts','t-shirts','women',1),('Shirts','women-shirts','women',2),
  ('Dresses','dresses','women',3),('Jeans','women-jeans','women',4),
  ('Trousers','women-trousers','women',5),('Knitwear','women-knitwear','women',6),
  ('Outerwear','women-outerwear','women',7),('Shirts','men-shirts','men',1),
  ('T-shirts','men-t-shirts','men',2),('Jeans','men-jeans','men',3),
  ('Trousers','men-trousers','men',4),('Sweaters','men-sweaters','men',5),
  ('Jackets','men-jackets','men',6),('Tops','kids-tops','kids',1),
  ('Bottoms','kids-bottoms','kids',2),('Sets','kids-sets','kids',3),
  ('Bodysuits','baby-bodysuits','baby',1),('Sleepwear','baby-sleepwear','baby',2),
  ('Sneakers','sneakers','footwear',1),('Everyday shoes','everyday-shoes','footwear',2),
  ('Bags','bags','accessories',1),('Totes','totes','accessories',2),
  ('Everyday carry','everyday-carry','accessories',3)
) as child(name,slug,parent_slug,position)
join public.categories parent on parent.slug=child.parent_slug
on conflict(slug) do nothing;
