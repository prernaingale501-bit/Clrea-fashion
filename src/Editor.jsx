import { RecordResource, editable, listOnly } from './RecordResource';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ImagePlus,
  Package,
  Layers,
  Tag,
  UserRound,
  MapPin,
  Ticket,
  Boxes,
  X,
} from 'lucide-react';
import { api } from './lib/api';
import { label, Resource, Action } from './ui';
import { recordName } from './StaffDetails';
import './editor.css';

export const singular = {
  orders: 'order',
  reviews: 'review',
  returns: 'return',
  products: 'product',
  categories: 'category',
  coupons: 'coupon',
  customers: 'customer',
  vendors: 'vendor',
};
export const canAdd = (panel, tab) =>
  panel === 'vendor'
    ? tab === 'products'
    : panel === 'admin' && ['categories', 'coupons'].includes(tab);
const groups = {
  orders: [
    [UserRound, 'Recipient', 'ship_name ship_phone'],
    [
      MapPin,
      'Delivery address',
      'ship_address_line1 ship_address_line2 ship_landmark ship_city ship_state ship_postal_code ship_country notes',
    ],
  ],
  products: [
    [Package, 'Product information', 'name category_id description'],
    [Tag, 'Pricing & inventory', 'price compare_at_price stock'],
    [Boxes, 'Product options', 'sku variant_group variant_size variant_color'],
  ],
  categories: [
    [Layers, 'Category information', 'name parent_id sort_order description'],
  ],
  coupons: [
    [Ticket, 'Coupon details', 'code type value description'],
    [
      Tag,
      'Limits & availability',
      'min_order_amount max_discount usage_limit expires_at',
    ],
  ],
  customers: [[UserRound, 'Contact details', 'first_name last_name phone']],
  vendors: [
    [UserRound, 'Business information', 'business_name business_phone'],
    [MapPin, 'Business address', 'address_line city state postal_code country'],
  ],
};
const names = {
  ship_name: 'Full name',
  ship_phone: 'Phone',
  ship_address_line1: 'Address line 1',
  ship_address_line2: 'Address line 2',
  ship_landmark: 'Landmark',
  ship_city: 'City',
  ship_state: 'State',
  ship_postal_code: 'Postal code',
  ship_country: 'Country code',
  category_id: 'Category',
  parent_id: 'Parent category',
  price: 'Selling price (₹)',
  compare_at_price: 'Original price (₹)',
  stock: 'Units in stock',
  sku: 'SKU',
  variant_group: 'Variant group',
  variant_color: 'Colour',
  variant_size: 'Size',
  type: 'Discount type',
  value: 'Discount value',
  expires_at: 'Expiry date',
  min_order_amount: 'Minimum order (₹)',
  max_discount: 'Maximum discount (₹)',
  country: 'Country code',
};
const required =
  'name category_id price stock code type value first_name business_name country ship_name ship_phone ship_address_line1 ship_city ship_state ship_postal_code ship_country'.split(
    ' ',
  );
const amounts = [
  'price',
  'compare_at_price',
  'value',
  'min_order_amount',
  'max_discount',
];
const integers = ['stock', 'sort_order', 'usage_limit'];
function categoryOptions(rows, exclude, prefix = '') {
  return rows
    .filter((c) => c.id !== exclude)
    .flatMap((c) => {
      const text = prefix + c.name;
      return [
        <option key={c.id} value={c.id}>
          {text}
        </option>,
        ...categoryOptions(c.children || [], exclude, text + ' / '),
      ];
    });
}
function Field({ name, values, initial, update }) {
  const props = {
    name,
    value: values[name] ?? '',
    onChange: (e) => update(name, e.target.value),
    required: required.includes(name),
  };
  const category = ['category_id', 'parent_id'].includes(name);
  const number = amounts.includes(name) || integers.includes(name);
  return (
    <label
      className={
        [
          'name',
          'description',
          'address_line',
          'ship_address_line1',
          'ship_address_line2',
          'notes',
        ].includes(name)
          ? 'wide'
          : ''
      }
    >
      <span>
        {names[name] || label(name)} {props.required && <b>*</b>}
      </span>
      {category ? (
        <Resource path="/categories">
          {(rows) => (
            <select {...props}>
              <option value="">
                {props.required ? 'Select a category' : 'Top level'}
              </option>
              {categoryOptions(rows, name === 'parent_id' ? initial.id : null)}
            </select>
          )}
        </Resource>
      ) : name === 'type' ? (
        <select {...props}>
          <option value="percent">Percentage</option>
          <option value="fixed">Fixed amount</option>
        </select>
      ) : ['description', 'notes'].includes(name) ? (
        <textarea
          {...props}
          rows={5}
          placeholder={name === 'notes' ? 'Order notes' : 'Add a description'}
        />
      ) : (
        <input
          {...props}
          type={number ? 'number' : name === 'phone' ? 'tel' : 'text'}
          placeholder={
            amounts.includes(name)
              ? '0.00'
              : name === 'expires_at'
                ? 'YYYY-MM-DD'
                : undefined
          }
          min={
            number
              ? name === 'compare_at_price'
                ? values.price || 0
                : name === 'usage_limit'
                  ? 1
                  : 0
              : undefined
          }
          step={number ? (integers.includes(name) ? 1 : '0.01') : undefined}
        />
      )}
    </label>
  );
}
function Photo({ file, remove }) {
  const [src, set] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    set(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <div>
      {src && <img src={src} alt={file.name} />}
      <button type="button" onClick={remove} aria-label={'Remove ' + file.name}>
        <X size={15} />
      </button>
    </div>
  );
}
function Form({ panel, tab, id, initial = {}, back }) {
  const nav = useNavigate();
  const product = tab === 'products',
    upload = product && panel === 'vendor';
  const blocks = groups[tab].filter((_, i) => i !== 2 || upload);
  const [values, set] = useState({
    type: 'percent',
    ...(tab === 'vendors' && !id ? { country: 'IN' } : {}),
    ...initial,
  });
  const [files, choose] = useState([]),
    [busy, lock] = useState(false),
    [error, warn] = useState('');
  const [saved, remember] = useState(null);
  const update = (key, value) => set((old) => ({ ...old, [key]: value }));
  const path = '/' + panel + '/' + tab;
  const finish = () =>
    nav(back, {
      replace: true,
      state: { notice: label(singular[tab]) + (id ? ' updated' : ' created') },
    });
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    lock(true);
    warn('');
    try {
      let target = saved;
      if (!target) {
        const body = {};
        for (const [, , fields] of blocks)
          for (const key of fields.split(' ')) {
            const v = values[key];
            if (id && String(initial[key] ?? '') === String(v ?? '')) continue;
            if (v == null || v === '') {
              if (id) body[key] = null;
              continue;
            }
            body[key] = v;
          }
        if (
          upload &&
          ['variant_size', 'variant_color', 'variant_group'].some(
            (k) => k in body,
          )
        )
          body.variant_group = values.variant_group || null;
        if (
          upload &&
          (values.variant_size ||
            values.variant_color ||
            values.variant_group) &&
          (!values.variant_group ||
            !values.sku ||
            !(values.variant_size || values.variant_color))
        )
          throw Error(
            'For a variant, enter a SKU, a group and either a size or a colour.',
          );
        if (!id && product && !body.category_id)
          throw Error('Choose a category to continue.');
        if (id && !Object.keys(body).length) {
          if (!files.length) return nav(back);
          target = id;
        } else {
          const result = await api(
            path + (id ? '/' + id : ''),
            panel,
            id ? 'PATCH' : 'POST',
            body,
          );
          target = id || result.data.id;
        }
      }
      if (files.length) {
        remember(target);
        const images = new FormData();
        files.forEach((f) => images.append('images[]', f));
        await api(path + '/' + target + '/images', panel, 'POST', images);
      }
      finish();
    } catch (e) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  function addPhotos(e) {
    const next = [...files, ...e.target.files];
    e.target.value = '';
    if (
      next.length > 5 ||
      next.some(
        (f) =>
          f.size > 2097152 ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(f.type),
      )
    )
      return warn(
        'Choose up to five JPG, PNG or WebP images, each under 2 MB.',
      );
    choose(next);
    warn('');
  }
  return (
    <form className="editor-form" onSubmit={submit}>
      <div className="editor-grid">
        <div>
          {blocks.map(([Icon, title, fields]) => (
            <fieldset disabled={busy || !!saved} key={title}>
              <h2>
                <Icon size={19} />
                {title}
              </h2>
              <div className="editor-fields">
                {fields.split(' ').map((name) => (
                  <Field key={name} {...{ name, values, initial, update }} />
                ))}
              </div>
              {title === 'Product options' && (
                <p>
                  Use the same group for related sizes and colours. Each option
                  has its own stock and SKU.
                </p>
              )}
            </fieldset>
          ))}
        </div>
        <div>
          {product && (
            <fieldset disabled={busy}>
              <h2>
                <ImagePlus size={19} />
                Product photos
              </h2>
              {initial.image && (
                <img
                  className="editor-cover"
                  src={initial.image}
                  alt={initial.name}
                />
              )}
              {upload && (
                <>
                  <label className="editor-upload">
                    <ImagePlus size={26} />
                    <strong>Choose photos</strong>
                    <span>JPG, PNG or WebP · 2 MB each</span>
                    <input
                      type="file"
                      multiple
                      accept="image/png,image/jpeg,image/webp"
                      onChange={addPhotos}
                    />
                  </label>
                  <div className="editor-photos">
                    {files.map((file, i) => (
                      <Photo
                        key={i}
                        file={file}
                        remove={() => choose(files.filter((_, n) => i !== n))}
                      />
                    ))}
                  </div>
                </>
              )}
              {!upload && !initial.image && <p>No photo available</p>}
            </fieldset>
          )}
          <section className="editor-summary">
            <small>{label(singular[tab])} overview</small>
            <h3>
              {recordName(values, tab) === label(tab)
                ? 'New ' + singular[tab]
                : recordName(values, tab)}
            </h3>
            {product && (
              <div>
                <strong>
                  ₹{Number(values.price || 0).toLocaleString('en-IN')}
                </strong>
                <span>{values.stock || 0} in stock</span>
              </div>
            )}
            {initial.status && <p>Status · {label(initial.status)}</p>}
            {upload && !id && (
              <p>New products go to the admin team for approval.</p>
            )}
            {saved && (
              <p>
                Product saved. Retry the photo upload or finish without
                uploading.
              </p>
            )}
            {error && <p role="alert">{error}</p>}
            <button disabled={busy || (!!saved && !files.length)}>
              <Check size={17} />
              {busy
                ? 'Saving…'
                : saved
                  ? 'Retry upload'
                  : id
                    ? 'Save changes'
                    : 'Create ' + singular[tab]}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => (saved ? finish() : nav(back))}
            >
              {saved ? 'Finish' : 'Cancel'}
            </button>
          </section>
        </div>
      </div>
    </form>
  );
}
export default function Editor({ panel, tab, id }) {
  const location = useLocation();
  const fromDetail = location.state?.fromDetail && id;
  const back = fromDetail
    ? '/' + panel + '/' + tab + '/' + id + location.search
    : '/' +
      panel +
      '?tab=' +
      tab +
      (location.search ? '&' + location.search.slice(1) : '');
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id, tab]);
  return (
    <div className="editor-page">
      <Link to={back}>
        <ArrowLeft size={16} />
        Back to {fromDetail ? singular[tab] : tab}
      </Link>
      <h1>
        {id ? 'Edit' : 'Add'} {singular[tab]}
      </h1>
      {id ? (
        <RecordResource {...{ panel, tab, id }}>
          {(row) => {
            if (!editable(panel, tab, row))
              return <p>This {singular[tab]} can no longer be edited.</p>;
            if (listOnly(tab))
              return <Decision {...{ panel, tab, id, row, back }} />;
            const initial =
              tab === 'orders'
                ? {
                    ...row,
                    ...Object.fromEntries(
                      Object.entries(row.shipping_address || {}).map(
                        ([key, v]) => [
                          'ship_' + (key === 'full_name' ? 'name' : key),
                          v,
                        ],
                      ),
                    ),
                  }
                : row;
            return <Form {...{ panel, tab, id, back, initial }} />;
          }}
        </RecordResource>
      ) : (
        <Form {...{ panel, tab, back }} />
      )}
    </div>
  );
}

function Decision({ panel, tab, id, row, back }) {
  const nav = useNavigate();
  const review = tab === 'reviews',
    refund = !review && row.status === 'approved';
  const path = '/' + panel + '/' + tab + '/' + id + (review ? '/status' : '');
  return (
    <div className="work-list">
      <h2>{recordName(row, tab)}</h2>
      <p>{row.comment || row.reason}</p>
      {refund && (
        <p>
          Record a refund only after paying the customer outside this portal.
        </p>
      )}
      <Action
        fields={
          review
            ? 'status|published|hidden'
            : refund
              ? 'reference'
              : 'status|approved|rejected'
        }
        initial={review ? row : {}}
        confirm={
          review
            ? undefined
            : refund
              ? 'Confirm that the customer has already been refunded.'
              : 'Confirm this return decision?'
        }
        run={async (body) => {
          await api(
            path,
            panel,
            'PATCH',
            refund ? { ...body, status: 'refunded' } : body,
          );
          nav(back, {
            replace: true,
            state: { notice: label(singular[tab]) + ' updated' },
          });
        }}
      >
        {refund ? 'Record refund' : 'Save changes'}
      </Action>
    </div>
  );
}
