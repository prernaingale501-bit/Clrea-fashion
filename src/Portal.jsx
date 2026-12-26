import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { api, setToken } from './lib/api';
import { Action, Resource, Facts, label } from './ui';

const tabs = {
  website: [
    'orders',
    'wishlist',
    'addresses',
    'returns',
    'reviews/mine',
    'reviews/eligible',
    'recently-viewed',
    'recommendations',
  ],
  vendor: ['dashboard', 'products', 'orders', 'reviews'],
  admin: [
    'dashboard',
    'vendors',
    'products',
    'categories',
    'customers',
    'orders',
    'returns',
    'reviews',
    'coupons',
    'settings/latest-arrivals',
    ...[
      'sales',
      'inventory',
      'customers',
      'vendors',
      'products',
      'coupons',
    ].map((n) => 'reports/' + n),
  ],
};
const forms = {
  addresses:
    'label? full_name phone address_line1 address_line2? landmark? city state postal_code country',
  categories: 'name parent_id? description? sort_order?',
  products:
    'name sku category_id price stock description? compare_at_price? variant_group? variant_size? variant_color?',
  coupons:
    'code type|percent|fixed value description? min_order_amount? max_discount? usage_limit? expires_at?',
};
const review = 'rating|5|4|3|2|1 title? comment?';
async function download(path, panel, name) {
  const file = await api(path, panel, 'GET', undefined, true);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}
function Profile({ panel, user }) {
  return (
    <>
      <h2>{user.email}</h2>
      <Action
        fields="first_name last_name"
        initial={user}
        run={(body) =>
          api('/profile', panel, 'PUT', body).then(() => location.reload())
        }
      >
        Update profile
      </Action>
      <Action
        fields="current_password password password_confirmation"
        run={(body) => api('/profile/password', panel, 'PUT', body)}
        done="Password changed"
      >
        Change password
      </Action>
      {!user.email_verified_at && (
        <Action
          run={() => api('/auth/email/resend', panel, 'POST')}
          done="Check your inbox"
        >
          Send verification email
        </Action>
      )}
    </>
  );
}
function Order({ path, panel, mutate }) {
  const [open, toggle] = useState(false);
  return (
    <>
      <button onClick={() => toggle(!open)}>
        {open ? 'Close' : 'Order details'}
      </button>
      {open && (
        <Resource path={path} panel={panel}>
          {(order) => (
            <>
              <Facts value={order} />
              {panel !== 'vendor' && (
                <Action
                  run={() =>
                    download(
                      path + '/invoice',
                      panel,
                      order.order_number + '.html',
                    )
                  }
                >
                  Download invoice
                </Action>
              )}
              {panel === 'website' && order.can_cancel && (
                <Action
                  fields="reason"
                  confirm="Cancel this order?"
                  run={mutate(path + '/cancel', 'POST')}
                >
                  Cancel order
                </Action>
              )}
              {panel === 'admin' && order.payment_status === 'pending' && (
                <Action
                  confirm="Confirm payment has been collected?"
                  run={mutate(path + '/payment', 'PATCH', {
                    payment_status: 'paid',
                  })}
                >
                  Mark paid
                </Action>
              )}
              {(panel === 'vendor' ? [order] : order.vendor_orders || []).map(
                (part) => (
                  <section key={part.id}>
                    <h3>
                      Shipment #{part.id} · {part.status}
                    </h3>
                    {panel === 'website'
                      ? order.payment_status === 'paid' &&
                        part.status === 'delivered' &&
                        part.items.map((i) => (
                          <Action
                            key={i.id}
                            fields="reason"
                            run={mutate('/returns', 'POST', {
                              order_item_id: i.id,
                            })}
                          >
                            Request return · {i.product_name}
                          </Action>
                        ))
                      : part.allowed_next_statuses?.map((status) => (
                          <Action
                            key={status}
                            confirm={
                              'Change shipment status to ' + status + '?'
                            }
                            fields={
                              status === 'shipped'
                                ? 'carrier tracking_number'
                                : status === 'cancelled'
                                  ? 'reason'
                                  : ''
                            }
                            run={mutate(
                              (panel === 'vendor'
                                ? path
                                : path + '/vendor-orders/' + part.id) +
                                '/status',
                              'PATCH',
                              { status },
                            )}
                          >
                            {label(status)}
                          </Action>
                        ))}
                  </section>
                ),
              )}
            </>
          )}
        </Resource>
      )}
    </>
  );
}
function Record({ row, tab, panel, path, mutate }) {
  const { refresh } = useAuth();
  const url = path + '/' + row.id;
  const admin = panel === 'admin',
    vendor = panel === 'vendor';
  const editable =
    tab === 'customers'
      ? 'first_name last_name phone'
      : tab === 'vendors'
        ? 'business_name business_phone? address_line city state postal_code country'
        : tab === 'products' && admin
          ? 'name category_id price stock description? compare_at_price?'
          : forms[tab];
  return (
    <article>
      {typeof row.image === 'string' && (
        <img src={row.image} alt="" width="76" />
      )}
      <h3>
        {row.name ||
          row.business_name ||
          row.order_number ||
          row.email ||
          row.code ||
          row.full_name ||
          row.title ||
          '#' + (row.id ?? row.product_id)}
      </h3>
      <Facts value={row} />
      {row.slug && panel === 'website' && (
        <Link to={'/product/' + row.slug}>View product</Link>
      )}
      {tab === 'recently-viewed' && (
        <Action run={mutate(url, 'DELETE')}>Remove from history</Action>
      )}
      {tab === 'wishlist' && (
        <>
          <h3>{row.product?.name || 'Unavailable'}</h3>
          {row.available && (
            <Action
              run={async () => {
                await mutate(
                  path + '/' + row.product_id + '/move-to-cart',
                  'POST',
                )({});
                await refresh();
              }}
            >
              Move to bag
            </Action>
          )}
          <Action
            run={async () => {
              await mutate(path + '/' + row.product_id, 'DELETE')({});
              await refresh();
            }}
          >
            Remove from wishlist
          </Action>
        </>
      )}
      {editable && (
        <details>
          <summary>Edit</summary>
          <Action fields={editable} initial={row} run={mutate(url, 'PATCH')}>
            Save changes
          </Action>
        </details>
      )}
      {tab === 'addresses' && !row.is_default && (
        <Action run={mutate(url + '/default')}>Make default</Action>
      )}
      {forms[tab] && (!admin || tab !== 'products') && (
        <Action confirm="Delete this record?" run={mutate(url, 'DELETE')}>
          Delete
        </Action>
      )}
      {admin &&
        ['products', 'vendors'].includes(tab) &&
        row.status === 'pending' && (
          <>
            <Action
              confirm="Approve this submission?"
              run={mutate(url + '/approve')}
            >
              Approve
            </Action>
            <Action
              fields="reason"
              confirm="Reject this submission?"
              run={mutate(url + '/reject')}
            >
              Reject
            </Action>
          </>
        )}
      {tab === 'customers' && (
        <Action
          confirm="Change account access? Blocking revokes active sessions."
          run={mutate(url + '/status', 'PATCH', { is_active: !row.is_active })}
        >
          {row.is_active ? 'Block' : 'Activate'}
        </Action>
      )}
      {tab === 'orders' && <Order path={url} panel={panel} mutate={mutate} />}
      {admin && tab === 'returns' && row.status === 'requested' && (
        <Action
          fields="status|approved|rejected"
          confirm="Confirm this return decision?"
          run={mutate(url)}
        >
          Update return
        </Action>
      )}
      {admin && tab === 'returns' && row.status === 'approved' && (
        <Action
          fields="reference"
          confirm="Has the refund already been paid externally?"
          run={mutate(url, 'PATCH', { status: 'refunded' })}
        >
          Record refund
        </Action>
      )}
      {tab === 'reviews' &&
        (vendor ? (
          <>
            <Action fields="reply" run={mutate(url + '/reply', 'PUT')}>
              Reply
            </Action>
            {row.vendor_reply && (
              <Action
                confirm="Remove reply?"
                run={mutate(url + '/reply', 'DELETE')}
              >
                Remove reply
              </Action>
            )}
          </>
        ) : (
          <Action
            fields="status|published|hidden"
            initial={row}
            run={mutate(url + '/status')}
          >
            Moderate
          </Action>
        ))}
      {tab === 'reviews/eligible' && (
        <Action
          fields={review}
          run={mutate('/reviews', 'POST', { product_id: row.product_id })}
        >
          Submit review
        </Action>
      )}
      {tab === 'reviews/mine' && (
        <>
          <Action
            fields={review}
            initial={row}
            run={mutate('/reviews/' + row.id, 'PUT')}
          >
            Update review
          </Action>
          <Action
            confirm="Delete review?"
            run={mutate('/reviews/' + row.id, 'DELETE')}
          >
            Delete review
          </Action>
        </>
      )}
      {vendor && tab === 'products' && (
        <details>
          <summary>Manage images</summary>
          {row.images?.map((img) => (
            <div key={img.id}>
              <img width="80" src={img.url} alt="Product" />
              {!img.is_primary && (
                <Action run={mutate(url + '/images/' + img.id + '/primary')}>
                  Make primary
                </Action>
              )}
              <Action
                confirm="Delete image?"
                run={mutate(url + '/images/' + img.id, 'DELETE')}
              >
                Remove
              </Action>
            </div>
          ))}
          <Action
            fields="images"
            run={({ images }) => {
              const data = new FormData();
              data.append('images[]', images);
              return mutate(url + '/images', 'POST')(data);
            }}
          >
            Upload image
          </Action>
        </details>
      )}
    </article>
  );
}
function Module({ panel, tab }) {
  const [page, go] = useState(1);
  const path = (panel === 'website' ? '' : '/' + panel) + '/' + tab;
  const report = tab.startsWith('reports/');
  return (
    <Resource key={page} panel={panel} path={path + '?page=' + page}>
      {(data, reload, result) => {
        const mutate =
          (url, method = 'PATCH', extra = {}) =>
          async (body) => {
            await api(
              url,
              panel,
              method,
              body instanceof FormData ? body : { ...body, ...extra },
            );
            reload();
          };
        const last = result.meta?.last_page || result.last_page || 1;
        return (
          <>
            {forms[tab] && !(panel === 'admin' && tab === 'products') && (
              <details>
                <summary>Add {tab}</summary>
                {tab === 'products' && (
                  <Resource path="/categories">
                    {(categories) => <Facts value={categories} />}
                  </Resource>
                )}
                <Action
                  fields={forms[tab]}
                  initial={{ country: 'IN' }}
                  run={mutate(path, 'POST')}
                >
                  Create
                </Action>
              </details>
            )}
            {report && (
              <>
                <Action
                  run={() =>
                    download(
                      path + '?format=csv',
                      panel,
                      tab.split('/')[1] + '.csv',
                    )
                  }
                >
                  Export CSV
                </Action>
                <Facts value={result.summary} />
              </>
            )}
            {tab === 'settings/latest-arrivals' && (
              <Action
                fields="duration_days"
                initial={data}
                run={mutate(path, 'PUT')}
              >
                Save
              </Action>
            )}
            {Array.isArray(data) && !report ? (
              data.length ? (
                data.map((row, i) => (
                  <Record
                    key={row.id ?? i}
                    {...{ row, panel, tab, path, mutate }}
                  />
                ))
              ) : (
                <p>No entries yet.</p>
              )
            ) : (
              <Facts value={data} />
            )}
            {last > 1 && (
              <nav>
                <button disabled={page === 1} onClick={() => go(page - 1)}>
                  Previous
                </button>
                {page} / {last}
                <button disabled={page >= last} onClick={() => go(page + 1)}>
                  Next
                </button>
              </nav>
            )}
          </>
        );
      }}
    </Resource>
  );
}
export default function Portal({ panel }) {
  const { sessions } = useAuth();
  const [query, set] = useSearchParams();
  const sections = [...tabs[panel], 'profile'];
  const tab = sections.includes(query.get('tab'))
    ? query.get('tab')
    : sections[0];
  return (
    <main className="desk">
      <header>
        <h1>{panel === 'website' ? 'My account' : label(panel) + ' portal'}</h1>
        <Action
          run={async () => {
            try {
              await api('/auth/logout', panel, 'POST');
            } finally {
              setToken(panel, null);
            }
          }}
        >
          Sign out
        </Action>
      </header>
      <nav>
        {sections.map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            onClick={() => set({ tab: t })}
          >
            {label(t.replace('/', ' · '))}
          </button>
        ))}
        {panel === 'website' && (
          <>
            <Link to="/cart">Bag</Link>
          </>
        )}
      </nav>
      <h2>{label(tab.replace('/', ' · '))}</h2>
      {tab === 'profile' ? (
        <Profile panel={panel} user={sessions[panel]} />
      ) : (
        <Module panel={panel} key={tab} tab={tab} />
      )}
    </main>
  );
}
