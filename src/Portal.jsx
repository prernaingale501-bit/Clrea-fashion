import {
  RecordResource,
  editable,
  deletable,
  pageSuffix,
} from './RecordResource';
import Editor, { canAdd, singular } from './Editor';
import { Plus, Pencil, Inbox, ArrowLeft } from 'lucide-react';
import {
  StaffDetails,
  recordName,
  OrderDetails,
  Shipment,
  displayData,
} from './StaffDetails';
import { Workspace, Overview, StaffRow } from './Workspace';
import React, { useState } from 'react';
import {
  Link,
  useSearchParams,
  useNavigate,
  useParams,
  useLocation,
  Navigate,
} from 'react-router-dom';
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
function OrderSource({ row, children, ...props }) {
  return row ? children(row) : <Resource {...props}>{children}</Resource>;
}
function Order({ path, panel, mutate, row }) {
  const [open, toggle] = useState(false);
  return (
    <>
      {panel === 'website' && (
        <button onClick={() => toggle(!open)}>
          {open ? 'Close' : 'Order details'}
        </button>
      )}
      {(open || panel !== 'website') && (
        <OrderSource row={row} path={path} panel={panel}>
          {(order) => (
            <>
              {panel === 'website' ? (
                <Facts value={order} />
              ) : (
                <OrderDetails order={order} />
              )}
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
                (part, index) => (
                  <section key={part.id}>
                    <h3>
                      {panel === 'website'
                        ? 'Shipment #' + part.id
                        : part.vendor?.business_name ||
                          'Shipment ' + (index + 1)}{' '}
                      · {part.status}
                    </h3>
                    {panel !== 'website' && <Shipment part={part} />}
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
        </OrderSource>
      )}
    </>
  );
}
function Record({ row, tab, panel, path, mutate }) {
  const { refresh } = useAuth();
  const url = path + '/' + row.id;
  const admin = panel === 'admin',
    vendor = panel === 'vendor';
  return (
    <article>
      {panel === 'website' ? (
        <>
          {' '}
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
        </>
      ) : (
        tab !== 'orders' && <StaffDetails row={row} tab={tab} />
      )}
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
      {panel === 'website' && forms[tab] && (
        <details>
          <summary>Edit</summary>
          <Action fields={forms[tab]} initial={row} run={mutate(url, 'PATCH')}>
            Save changes
          </Action>
        </details>
      )}
      {tab === 'addresses' && !row.is_default && (
        <Action run={mutate(url + '/default')}>Make default</Action>
      )}
      {(forms[tab] ||
        (vendor && tab === 'products') ||
        (admin && deletable(tab, row))) && (
        <Action
          confirm={
            panel === 'website'
              ? 'Delete this record?'
              : {
                  kind: 'delete',
                  title: 'Delete ' + singular[tab] + '?',
                  action: 'Delete',
                  description:
                    'Are you sure you want to delete “' +
                    recordName(row, tab) +
                    '”? ' +
                    (tab === 'vendors'
                      ? 'This also removes the vendor account and its deleted listings.'
                      : tab === 'customers'
                        ? 'This permanently removes the customer account and its associated data.'
                        : 'This cannot be undone from the portal.'),
                }
          }
          run={mutate(url, 'DELETE')}
        >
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
      {tab === 'orders' && (
        <Order
          row={admin ? row : null}
          path={url}
          panel={panel}
          mutate={mutate}
        />
      )}
      {tab === 'reviews' && vendor && (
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
      )}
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
                confirm={{
                  kind: 'delete',
                  title: 'Delete photo?',
                  description: 'Remove this photo from ' + row.name + '?',
                  action: 'Delete',
                }}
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
function DetailPage({ panel, id, tab }) {
  const nav = useNavigate();
  const location = useLocation();
  const path = '/' + panel + '/' + tab,
    url = path + '/' + id,
    back =
      '/' +
      panel +
      '?tab=' +
      tab +
      (location.search ? '&' + location.search.slice(1) : '');
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);
  return (
    <div className="product-page">
      <Link to={back}>
        <ArrowLeft size={16} />
        Back to {tab}
      </Link>
      <RecordResource {...{ panel, tab, id }}>
        {(row, reload) => {
          const mutate =
            (endpoint, method = 'PATCH', extra = {}) =>
            async (body) => {
              await api(
                endpoint,
                panel,
                method,
                body instanceof FormData ? body : { ...body, ...extra },
              );
              if (method === 'DELETE' && endpoint === url)
                nav(back, {
                  replace: true,
                  state: { notice: label(singular[tab]) + ' deleted' },
                });
              else reload();
            };
          return (
            <>
              <div className="product-heading">
                <div>
                  <small>{row.category?.name || label(singular[tab])}</small>
                  <h1>{recordName(row, tab)}</h1>
                </div>
                {row.status && (
                  <span data-status={row.status}>{label(row.status)}</span>
                )}
                {editable(panel, tab, row) && (
                  <Link
                    className="edit-link"
                    state={{ fromDetail: true }}
                    to={url + '/edit' + location.search}
                  >
                    <Pencil size={16} />
                    Edit {singular[tab]}
                  </Link>
                )}
              </div>
              <div className="work-list">
                <div className="staff-row">
                  <Record row={row} tab={tab} {...{ path, panel, mutate }} />
                </div>
              </div>
            </>
          );
        }}
      </RecordResource>
    </div>
  );
}
function Module({ panel, tab }) {
  const [params, changePage] = useSearchParams();
  const [localPage, setPage] = useState(1);
  const page =
    panel === 'website'
      ? localPage
      : Math.max(1, parseInt(params.get('page'), 10) || 1);
  const go =
    panel === 'website' ? setPage : (page) => changePage({ tab, page });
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
        if (tab === 'dashboard') return <Overview data={data} panel={panel} />;
        const last = result.meta?.last_page || result.last_page || 1;
        return (
          <>
            {panel === 'website' && forms[tab] && (
              <details>
                <summary>Add {tab}</summary>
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
                <Facts value={displayData(result.summary)} />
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
                data.map((row, i) =>
                  panel !== 'website' ? (
                    <StaffRow
                      key={row.id ?? i}
                      row={row}
                      tab={tab}
                      detail={
                        panel === 'admin' || tab === 'products'
                          ? path + '/' + row.id + pageSuffix(tab, page)
                          : null
                      }
                      edit={
                        singular[tab] &&
                        editable(panel, tab, row) && (
                          <Link
                            className="row-pencil"
                            aria-label={'Edit ' + singular[tab]}
                            title={'Edit ' + singular[tab]}
                            to={
                              path +
                              '/' +
                              row.id +
                              '/edit' +
                              pageSuffix(tab, page)
                            }
                          >
                            <Pencil size={16} />
                          </Link>
                        )
                      }
                    >
                      <Record {...{ row, panel, tab, path, mutate }} />
                    </StaffRow>
                  ) : (
                    <Record
                      key={row.id ?? i}
                      {...{ row, panel, tab, path, mutate }}
                    />
                  ),
                )
              ) : panel === 'website' ? (
                <p>No entries yet.</p>
              ) : (
                <div className="staff-empty">
                  <Inbox size={32} />
                  <strong>No {tab} yet</strong>
                </div>
              )
            ) : (
              <Facts value={panel === 'website' ? data : displayData(data)} />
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
  const [query] = useSearchParams();
  const nav = useNavigate();
  const location = useLocation();
  const path = useParams()['*'];
  const detail = path?.match(/^([a-z]+)\/(\d+)$/);
  const detailId =
    detail &&
    (panel === 'admin' || detail[1] === 'products') &&
    Object.hasOwn(singular, detail[1])
      ? detail[2]
      : null;
  const match = path?.match(/^([a-z]+)\/(new|(\d+)\/edit)$/);
  const editTab = match?.[1],
    id = match?.[3];

  const sections = [...tabs[panel], 'profile'];
  if (
    path &&
    !detailId &&
    (!match ||
      !sections.includes(editTab) ||
      (panel === 'vendor' && editTab !== 'products') ||
      !Object.hasOwn(singular, editTab) ||
      (!id && !canAdd(panel, editTab)))
  )
    return <Navigate replace to={'/' + panel} />;
  const tab =
    (detailId ? detail[1] : editTab) ||
    (sections.includes(query.get('tab')) ? query.get('tab') : sections[0]);
  const set = ({ tab }) =>
    nav({
      pathname: panel === 'website' ? '/account' : '/' + panel,
      search: '?tab=' + tab,
    });

  if (panel !== 'website')
    return (
      <Workspace
        {...{ panel, sections, tab }}
        editing={!!editTab || !!detailId}
        add={
          canAdd(panel, tab) && (
            <Link className="create-link" to={'/' + panel + '/' + tab + '/new'}>
              <Plus size={17} /> Add {singular[tab]}
            </Link>
          )
        }
        user={sessions[panel]}
        navigate={(tab) => set({ tab })}
      >
        {location.state?.notice && (
          <div className="staff-notice" role="status">
            {location.state.notice}
          </div>
        )}
        {detailId ? (
          <DetailPage key={path} panel={panel} tab={tab} id={detailId} />
        ) : editTab ? (
          <Editor key={path} panel={panel} tab={tab} id={id} />
        ) : tab === 'profile' ? (
          <Profile panel={panel} user={sessions[panel]} />
        ) : (
          <Module panel={panel} key={tab} tab={tab} />
        )}
      </Workspace>
    );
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
