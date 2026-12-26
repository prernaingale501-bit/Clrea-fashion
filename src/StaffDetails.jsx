import React, { useState } from 'react';
import { label } from './ui';

const money = (n) =>
  n == null
    ? null
    : '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const date = (n) =>
  n
    ? new Date(n).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : null;
const address = (a) =>
  [
    a?.address_line || a?.address_line1,
    a?.address_line2,
    a?.city,
    a?.state,
    a?.postal_code,
    a?.country,
  ]
    .filter(Boolean)
    .join(', ');
export const recordName = (r, tab) =>
  r.name ||
  r.business_name ||
  r.order_number ||
  r.order?.order_number ||
  r.full_name ||
  [r.first_name, r.last_name].filter(Boolean).join(' ') ||
  r.code ||
  r.title ||
  r.product?.name ||
  r.product_name ||
  r.email ||
  r.reason ||
  { reviews: 'Product review', returns: 'Return request', orders: 'Order' }[
    tab
  ] ||
  label(tab);
export function secondary(r) {
  return (
    r.category?.name ||
    r.author_name ||
    r.customer?.name ||
    r.user?.email ||
    r.city ||
    date(r.placed_at || r.created_at)
  );
}
function Fields({ values }) {
  const entries = Object.entries(values).filter(
    ([, v]) => v != null && v !== '' && typeof v !== 'object',
  );
  return entries.length ? (
    <dl className="staff-fields">
      {entries.map(([key, v]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v}</dd>
        </div>
      ))}
    </dl>
  ) : null;
}
function Gallery({ row }) {
  const photos = [
    ...new Set(
      [
        row.image,
        row.product?.image,
        ...(row.images || []).map((i) => i.url),
      ].filter(Boolean),
    ),
  ];
  const [active, select] = useState(0);
  if (!photos.length) return null;
  return (
    <div className="staff-gallery">
      <img src={photos[active]} alt={row.name || row.product?.name || ''} />
      {photos.length > 1 && (
        <div>
          {photos.map((url, i) => (
            <button
              key={url}
              type="button"
              aria-label={'View photo ' + (i + 1)}
              aria-pressed={active === i}
              onClick={() => select(i)}
            >
              <img src={url} alt="" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
export function StaffDetails({ row: r, tab }) {
  const values = {
    products: {
      Price: money(r.price),
      'Original price': money(r.compare_at_price),
      Stock: r.stock != null ? r.stock + ' units' : null,
      Category: r.category?.name,
      Vendor: r.vendor?.business_name,
      Size: r.variant_size,
      Colour: r.variant_color,
      Rating: r.rating_count ? r.rating_avg + ' / 5' : 'No reviews',
      Listed: date(r.created_at),
    },
    vendors: {
      Owner:
        r.user?.full_name ||
        [r.user?.first_name, r.user?.last_name].filter(Boolean).join(' '),
      Email: r.user?.email,
      Phone: r.business_phone || r.user?.phone,
      Address: address(r),
      Applied: date(r.created_at),
    },
    customers: {
      Email: r.email,
      Phone: r.phone,
      Joined: date(r.created_at),
      Orders: r.orders_count,
      'Total spent': money(r.total_spent),
      'Email verified': !!r.email_verified_at,
    },
    categories: {
      Parent: r.parent?.name || (!r.parent_id ? 'Top level' : null),
      Visible: r.is_visible,
      Position: r.sort_order,
      Products: r.products_count,
    },
    coupons: {
      Discount: r.type === 'percent' ? r.value + '%' : money(r.value),
      'Minimum order': money(r.min_order_amount),
      'Maximum discount': money(r.max_discount),
      'Usage limit': r.usage_limit,
      Starts: date(r.starts_at),
      Expires: date(r.expires_at),
    },
    reviews: {
      Product: r.product?.name,
      Reviewer: r.author_name,
      Rating: r.rating + ' / 5',
      'Verified purchase': r.verified_purchase,
      Posted: date(r.created_at),
      Reply: r.vendor_reply?.text,
    },
    returns: {
      Product: r.product_name || r.item?.name || r.order_item?.product_name,
      Customer: r.customer?.name || r.customer_name,
      Amount: money(r.amount),
      Order: r.order_number || r.order?.order_number,
      Requested: date(r.created_at),
      Reason: r.reason,
    },
  };
  return (
    <div className="staff-detail">
      <Gallery row={r} />
      <div>
        <h4>
          {
            {
              products: 'Product details',
              vendors: 'Business information',
              customers: 'Customer profile',
              reviews: 'Customer review',
              categories: 'Category details',
              coupons: 'Offer terms',
              returns: 'Return details',
            }[tab]
          }
        </h4>
        <Fields values={values[tab] || {}} />
        {(r.description || r.comment) && <p>{r.description || r.comment}</p>}
        {r.rejection_reason && <p>Rejection reason · {r.rejection_reason}</p>}
      </div>
    </div>
  );
}
export function Shipment({ part }) {
  return (
    <>
      <Fields
        values={{
          Carrier: part.carrier,
          Tracking: part.tracking_number,
          Subtotal: money(part.subtotal),
        }}
      />
      {part.items?.map((i) => (
        <div className="shipment-line" key={i.id}>
          {i.image && <img src={i.image} alt="" />}
          <b>{i.name || i.product_name}</b>
          <span>
            {i.quantity} × {money(i.unit_price)}
          </span>
          <strong>{money(i.line_total)}</strong>
        </div>
      ))}
    </>
  );
}
export function OrderDetails({ order }) {
  const o = order.order || order,
    a = o.shipping_address;
  return (
    <>
      <h4>Order summary</h4>
      <Fields
        values={{
          Placed: date(o.placed_at),
          Payment: o.payment_status && label(o.payment_status),
          'Payment method':
            o.payment_method === 'cod' ? 'Cash on delivery' : o.payment_method,
          Total: money(o.grand_total),
          Discount: money(o.discount_total),
          Shipping: money(o.shipping_total),
          Customer: a?.full_name || o.customer?.name,
          Phone: a?.phone,
          'Delivery address': address(a),
          Notes: o.notes,
        }}
      />
    </>
  );
}
export function displayData(value) {
  if (Array.isArray(value)) return value.map(displayData);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !/(^|_)ids?$|^slug$|^sku$|^uuid$/i.test(key))
      .map(([k, v]) => [k, displayData(v)]),
  );
}
