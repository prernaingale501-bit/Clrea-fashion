import { recordName, secondary, displayData } from './StaffDetails';
import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Store,
  Package,
  Layers,
  Users,
  ShoppingBag,
  Undo2,
  Star,
  Ticket,
  Settings2,
  ChartColumn,
  UserRound,
  LogOut,
  Menu,
  X,
  ChevronRight,
  ArrowUpRight,
  Wallet,
  Boxes,
  CalendarDays,
  RefreshCw,
  PackageOpen,
} from 'lucide-react';
import { Action, Facts, label } from './ui';
import { api, setToken } from './lib/api';
import './workspace.css';

const icons = {
  dashboard: LayoutDashboard,
  vendors: Store,
  products: Package,
  categories: Layers,
  customers: Users,
  orders: ShoppingBag,
  returns: Undo2,
  reviews: Star,
  coupons: Ticket,
  profile: UserRound,
  'settings/latest-arrivals': Settings2,
};
const title = (t) =>
  t === 'settings/latest-arrivals'
    ? 'Latest arrivals'
    : label(t.split('/').pop());
export function Workspace({
  panel,
  sections,
  tab,
  user,
  navigate,
  children,
  editing,
  add,
}) {
  const [open, show] = useState(false);
  const [version, bump] = useState(0);
  const name =
    [user.first_name, user.last_name].filter(Boolean).join(' ') || user.email;
  const role = panel === 'admin' ? 'Administrator' : 'Vendor';
  const close = () => show(false);
  useEffect(() => {
    const escape = (e) => {
      if (e.key === 'Escape' && !document.querySelector('.staff-confirm[open]'))
        close();
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, []);
  function go(t) {
    navigate(t);
    close();
    window.scrollTo(0, 0);
  }
  return (
    <div className={'work ' + (open ? 'drawer-open' : '')}>
      {open && (
        <button
          className="work-shade"
          aria-label="Close navigation"
          onClick={close}
        />
      )}
      <aside id="work-nav">
        <div className="work-brand">
          CLERLA<sup>®</sup>
          <button
            className="work-mobile"
            onClick={close}
            aria-label="Close menu"
          >
            <X />
          </button>
        </div>
        <nav aria-label={role + ' navigation'}>
          {sections.map((t) => {
            const Icon = icons[t] || ChartColumn;
            const group = {
              dashboard: 'Workspace',
              'reports/sales': 'Reports',
              profile: 'Account',
            }[t];
            return (
              <React.Fragment key={t}>
                {group && <small>{group}</small>}
                <button
                  aria-current={t === tab ? 'page' : undefined}
                  onClick={() => go(t)}
                >
                  <Icon size={18} />
                  {title(t)}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
        <Action
          confirm={{
            kind: 'logout',
            title: 'Sign out?',
            description:
              'Are you sure you want to sign out of the ' + panel + ' portal?',
            action: 'Sign out',
          }}
          run={async () => {
            try {
              await api('/auth/logout', panel, 'POST');
            } finally {
              setToken(panel, null);
            }
          }}
        >
          <LogOut size={17} /> Sign out
        </Action>
      </aside>
      <div className="work-body">
        <header className="work-head">
          <button
            className="work-mobile"
            onClick={() => show(true)}
            aria-controls="work-nav"
            aria-expanded={open}
            aria-label="Open menu"
          >
            <Menu />
          </button>
          <span>{label(panel)} portal</span>
          <ChevronRight size={15} />
          <b>{tab.startsWith('reports/') ? 'Reports' : title(tab)}</b>
          <Link to="/">
            View store <ArrowUpRight size={15} />
          </Link>
          <button
            className="work-user"
            onClick={() => go('profile')}
            aria-label="Open profile"
          >
            <strong>{name[0].toUpperCase()}</strong>
            <span>
              {name}
              <small>{role}</small>
            </span>
          </button>
        </header>
        <main className="desk work-content">
          {!editing && (
            <div className="work-title">
              <h1>
                {title(tab)}
                {tab.startsWith('reports/') ? ' report' : ''}
              </h1>
              {tab === 'dashboard' && <small className="work-subtitle">Welcome back, {name}</small>}
              <button
                aria-label="Refresh data"
                title="Refresh data"
                onClick={() => bump((v) => v + 1)}
              >
                <RefreshCw size={16} />
              </button>
              {add}
            </div>
          )}
          <div
            className={
              editing
                ? 'work-editor'
                : tab === 'dashboard'
                  ? 'work-dashboard'
                  : 'work-list'
            }
            key={version}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
export function StaffRow({ row, tab, children, edit, detail }) {
  const [open, set] = useState(false);
  const Icon = icons[tab] || Package;
  const name = recordName(row, tab);
  const image = row.image || row.product?.image;
  const status =
    row.status ??
    (row.is_active == null ? '' : row.is_active ? 'Active' : 'Inactive');
  const info = (
    <>
      {' '}
      {image ? <img src={image} alt="" /> : <Icon size={20} />}
      <b>
        {name}
        {secondary(row) && <small>{secondary(row)}</small>}
      </b>
      <span>
        {(row.price ?? row.grand_total ?? row.subtotal ?? row.amount) != null
          ? '₹' +
            Number(
              row.price ?? row.grand_total ?? row.subtotal ?? row.amount,
            ).toLocaleString('en-IN')
          : row.rating && row.rating + ' ★'}
      </span>
      <span>{row.stock != null ? row.stock + ' in stock' : ''}</span>
      {status && (
        <em data-state={String(status).toLowerCase()}>
          {label(String(status))}
        </em>
      )}
    </>
  );
  if (detail)
    return (
      <div className="product-row">
        <Link to={detail}>
          {info}
          <ChevronRight size={16} />
        </Link>
        {edit}
      </div>
    );
  return (
    <details className="staff-row" onToggle={(e) => set(e.currentTarget.open)}>
      <summary>
        {info}
        {!open && edit}
        <ChevronRight size={16} />
      </summary>
      {open && children}
    </details>
  );
}
const date = (d) =>
  new Date(d + 'T00:00:00').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
export function Overview({ data: d, panel }) {
  const admin = panel === 'admin';
  const money = (n) =>
    Number(n).toLocaleString('en-IN', {
      style: 'currency',
      currency: d.currency || 'INR',
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    });
  const statuses = {
    pending: 0,
    confirmed: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
    ...d.order_status,
  };
  const total = Object.values(statuses).reduce((n, v) => n + Number(v), 0);
  const metrics = admin
    ? [
        ['Total sales', money(d.kpis.sales.value), Wallet, 'reports/sales'],
        ['Orders', total, ShoppingBag, 'orders'],
        [
          'Average order',
          money(d.kpis.average_order_value.value),
          ChartColumn,
          'reports/sales',
        ],
        ['Collected', money(d.kpis.collected.value), Boxes, 'reports/sales'],
      ]
    : [
        ['Delivered sales', money(d.delivered_subtotal), Wallet, 'orders'],
        ['Orders', total, ShoppingBag, 'orders'],
        ['Active products', d.active_products, Package, 'products'],
        ['Low stock', d.low_stock, Boxes, 'products'],
      ];
  const series = admin
    ? d.sales_chart.map((r) => [r.date, Number(r.sales)])
    : Object.entries(d.daily_subtotals).map(([k, v]) => [k, Number(v)]);
  const peak = Math.max(0, ...series.map(([, n]) => n));
  return (
    <>
      <div className="work-period">
        <CalendarDays size={16} />
        {date(d.range.from)} – {date(d.range.to)}, {d.range.to.slice(0, 4)}
      </div>
      <div className="work-metrics">
        {metrics.map(([text, value, Icon, to]) => (
          <Link key={text} to={'?tab=' + to}>
            <Icon size={19} />
            <ArrowUpRight size={16} />
            <span>{text}</span>
            <strong>{value}</strong>
          </Link>
        ))}
      </div>
      <div className={'work-panels ' + (admin ? 'work-panels-admin' : '')}>
        <section>
          <h3>{admin ? 'Sales overview' : 'Delivered sales'}</h3>
          <div className="work-chart">
            {series.map(([day, n]) => (
              <i
                key={day}
                title={day + ' · ' + money(n)}
                style={{
                  height: peak ? Math.max(1, (100 * n) / peak) + '%' : '1%',
                }}
              />
            ))}
            {!peak && <span>No sales in this period</span>}
          </div>
          <div className="work-axis">
            <span>{date(d.range.from)}</span>
            <span>{date(d.range.to)}</span>
          </div>
        </section>
        {admin ? (
          <section className="work-recent-orders">
            <h3>Recent orders <Link to="?tab=orders">View all <ArrowUpRight size={14}/></Link></h3>
            {(d.recent_orders || []).slice(0, 5).length ? (d.recent_orders || []).slice(0, 5).map((order, i) => (
              <Link className="work-recent-row" key={order.id || i} to="?tab=orders">
                <span className="work-order-avatar"><ShoppingBag size={15}/></span>
                <b>{order.order_number || `Order ${i + 1}`}<small>{order.customer_name || order.customer?.name || 'Customer order'}</small></b>
                <strong>{order.grand_total != null ? money(order.grand_total) : order.total != null ? money(order.total) : '—'}</strong>
                <em>{label(order.status || 'processing')}</em>
              </Link>
            )) : <div className="work-empty"><PackageOpen/>No recent orders</div>}
          </section>
        ) : <>
        <section>
          <h3>Order status</h3>
          {Object.entries(statuses).map(([key, n]) => (
            <div className="work-track" key={key}>
              {label(key)}
              <b>{n}</b>
              <div>
                <i style={{ width: (total ? (n / total) * 100 : 0) + '%' }} />
              </div>
            </div>
          ))}
        </section>
        <section>
          <h3>Top products</h3>
          {d.top_products.length ? (
            d.top_products.map((p, i) => (
              <div className="work-line" key={i}>
                {p.name || p.product_name}
                <b>{p.units} sold</b>
              </div>
            ))
          ) : (
            <div className="work-empty">
              <PackageOpen />
              No products sold in this period
            </div>
          )}
        </section>
        <section>
          <h3>{admin ? 'Needs attention' : 'Store summary'}</h3>
          {(admin
            ? [
                [
                  'Vendor applications',
                  d.attention.pending_vendor_applications,
                  'vendors',
                ],
                [
                  'Pending products',
                  d.attention.pending_product_reviews,
                  'products',
                ],
                ['Low stock', d.attention.low_stock_products, 'products'],
                ['Pending orders', d.attention.pending_orders, 'orders'],
              ]
            : [
                ['Customer refunds', money(d.customer_refunds), 'orders'],
                ['Pending orders', statuses.pending, 'orders'],
                ['Shipped orders', statuses.shipped, 'orders'],
              ]
          ).map(([key, n, to]) => (
            <Link className="work-line" key={key} to={'?tab=' + to}>
              {key}
              <b>{n}</b>
              <ChevronRight size={15} />
            </Link>
          ))}
        </section>
        </>}
      </div>
      {admin && (
        <details>
          <summary>More dashboard details</summary>
          <Facts
            value={displayData({
              kpis: d.kpis,
              top_vendors: d.top_vendors,
              recent_orders: d.recent_orders,
              attention: d.attention,
            })}
          />
        </details>
      )}
    </>
  );
}
