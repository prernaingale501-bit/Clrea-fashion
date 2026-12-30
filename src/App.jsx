import { cachedCatalog, refreshCatalog } from './lib/catalogCache';
import StaffLogin from './StaffLogin';
import PolicyPage from './PolicyPage';
import React, { useState, useEffect } from 'react';
import {
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
  useParams,
  Navigate,
} from 'react-router-dom';
import { useAuth, roles } from './auth/AuthContext';
import { api, collection, productView, setToken } from './lib/api';
import { Resource, Action, Facts } from './ui';
import { ShoppingBag } from 'lucide-react';
import {
  FashionFooter,
  FashionHeader,
  FashionHome,
  FashionProductDetails,
  FashionShop,
  FashionTopBar,
} from './FashionMarketplace';
import Portal from './Portal';
import './api.css';

function Login({ panel, register = false }) {
  const nav = useNavigate(),
    location = useLocation();
  const [mode, set] = useState(register ? 'register' : 'login');
  const [notice, note] = useState('');
  const next = new URLSearchParams(location.search).get('next');
  async function submit(body) {
    if (mode === 'forgot') {
      await api('/auth/forgot-password', null, 'POST', body);
      note('Check your email for reset instructions.');
      return;
    }
    const path =
      mode === 'login'
        ? '/auth/login'
        : panel === 'vendor'
          ? '/auth/vendor/register'
          : '/auth/register';
    const result = await api(
      path,
      null,
      'POST',
      mode === 'login' ? { ...body, panel } : body,
    );
    if (!result.token) {
      note(result.message || 'Application received. Sign in after approval.');
      set('login');
      return;
    }
    if (result.user.role !== roles[panel])
      throw Error('Incorrect account role.');
    setToken(panel, result.token);
    if (['/auth', '/vendor/register'].includes(location.pathname))
      nav(
        next && /^\/(shop|product)\//.test(next)
          ? next
          : panel === 'website'
            ? '/account'
            : '/vendor',
        { replace: true },
      );
  }
  if (panel !== 'website')
    return <StaffLogin {...{ panel, mode, set, submit, notice, note }} />;
  return (
    <main className="staff-entry customer-entry">
      <section className="entry-brand">
        <Link to="/" className="auth-wordmark">CLERLA<sup>®</sup><small>Fashion · Lifestyle · More</small></Link>
        <div className="auth-welcome"><h2>Welcome Back</h2><p>Sign in to continue your journey</p></div>
        <span className="auth-brand-note">Thoughtful pieces for everyday life</span>
      </section>
      <section className="entry-body">
        <div className="entry-card desk">
          <div className="auth-tabs">
            <button className={mode === 'login' ? 'active' : ''} onClick={() => set('login')}>Sign In</button>
            <button className={mode === 'register' ? 'active' : ''} onClick={() => set('register')}>Register</button>
          </div>
          <h1>{mode === 'login' ? 'Sign in to your account' : mode === 'forgot' ? 'Recover password' : 'Create your account'}</h1>
          <Action
            key={mode}
            fields={mode === 'forgot' ? 'email' : mode === 'login' ? 'email password' : 'first_name last_name email phone password password_confirmation'}
            run={submit}
          >
            {mode === 'login' ? 'Sign In' : mode === 'forgot' ? 'Send reset link' : 'Create Account'}
          </Action>
          {notice && <p role="status">{notice}</p>}
          {mode === 'login' ? <div className="entry-links"><button onClick={() => set('forgot')}>Forgot password?</button><button onClick={() => set('register')}>Create Account</button></div> : <button onClick={() => set('login')}>Back to sign in</button>}
          <p className="auth-help">Secure sign in · Your account, your way</p>
        </div>
      </section>
    </main>
  );
}
function Gate({ panel = 'website', children }) {
  const user = useAuth().sessions[panel];
  return user === undefined ? (
    <p>Checking session…</p>
  ) : user ? (
    <React.Fragment key={user.id}>{children}</React.Fragment>
  ) : (
    <Login key={panel} panel={panel} />
  );
}
function Catalog({ tree }) {
  const { slug, category } = useParams();
  const { user } = useAuth();
  const [items, set] = useState(() =>
      slug ? undefined : cachedCatalog('products'),
    ),
    [error, warn] = useState('');
  const [related, recommend] = useState([]);
  useEffect(() => {
    if (!slug) return;
    let active = true;
    api('/products/' + encodeURIComponent(slug) + '/recommendations?limit=4')
      .then((result) => {
        if (active) recommend(result.data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [slug]);
  useEffect(() => {
    if (slug && items?.length && user)
      api('/recently-viewed', 'website', 'POST', {
        product_id: items[0].id,
      }).catch(() => {});
  }, [slug, items, user]);
  useEffect(() => {
    let active = true;
    const load = slug
      ? api('/products/' + encodeURIComponent(slug)).then((r) => [r.data])
      : refreshCatalog('products', () =>
          collection('/products', (first) => {
            if (active && !category) set((current) => current ?? first);
          }),
        );
    load
      .then((rows) => {
        if (active) set(rows);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [slug]);
  if (error && !items && (category || slug))
    return (
      <main className="desk">
        {error} <button onClick={() => location.reload()}>Retry</button>
      </main>
    );
  if (!items && !category && !slug)
    return <><FashionHome products={[]} loading={!error} />{error && <p className="catalog-service-note" role="status">Product listings could not load. You can still browse the store. <button onClick={() => location.reload()}>Retry</button></p>}</>;
  if (!items) return <main className="desk">Loading collection…</main>;
  const products = [...items, ...related].map((row) => productView(row, tree));
  if (slug)
    return (
      <>
        <FashionProductDetails products={products} />
        <section className="desk">
          <h2>Customer reviews</h2>
          <Resource path={'/products/' + encodeURIComponent(slug) + '/reviews'}>
            {(rows) => <Facts value={rows} />}
          </Resource>
        </section>
      </>
    );
  const content = category ? (
    <FashionShop products={products} />
  ) : (
    <FashionHome products={products} />
  );
  return (
    <>
      {error && (
        <p role="status">
          Showing previously loaded products. Prices and stock may have changed.{' '}
          <button onClick={() => location.reload()}>Retry</button>
        </p>
      )}
      {content}
    </>
  );
}
function Bag() {
  const { change } = useAuth();
  return (
    <main className="commerce-page cart-page">
      <div className="fashion-breadcrumbs"><Link to="/">Home</Link><span>›</span><strong>Your Cart</strong></div>
      <Resource panel="website" path="/cart">
        {({ items, summary }, reload) => (
          <>
            <div className="commerce-heading"><h1>Your Cart <small>({items.length} {items.length === 1 ? 'item' : 'items'})</small></h1><Link to="/shop/All">Continue shopping <span>→</span></Link></div>
            {!items.length ? <div className="cart-empty-state"><ShoppingBag/><h2>Your cart is empty</h2><p>Find something you’ll love wearing.</p><Link className="fashion-button fashion-button-dark" to="/shop/All">Explore the collection <span>→</span></Link></div> : <div className="cart-layout">
              <section className="cart-items-panel" aria-label="Cart items">
                {items.map((i) => <article className="cart-line-item" key={i.id}>
                  <img src={i.product.image?.url || i.product.image || i.product.images?.[0]?.url || ''} alt={i.product.name}/>
                  <div className="cart-line-info"><h2>{i.product.name}</h2><p>{i.product.category?.name || i.product.category || 'Clothing'}{i.variant?.variant_size ? ` · ${i.variant.variant_size}` : ''}</p><strong>₹{Number(i.product.price).toLocaleString('en-IN')}</strong>{i.issue && <small role="status">{i.issue}</small>}</div>
                  <div className="cart-line-actions"><div className="cart-quantity-control"><Action run={async()=>{await change('/cart/items/'+i.id,'PUT',{quantity:Math.max(1,i.quantity-1)});reload();}}>−</Action><span>{i.quantity}</span><Action run={async()=>{await change('/cart/items/'+i.id,'PUT',{quantity:i.quantity+1});reload();}}>+</Action></div><Action run={async()=>{await change('/cart/items/'+i.id,'DELETE');reload();}}>Remove</Action></div>
                </article>)}
              </section>
              <aside className="cart-summary-card"><h2>Order Summary</h2><div><span>Items ({items.length})</span><strong>₹{Number(summary.subtotal).toLocaleString('en-IN')}</strong></div><div><span>Delivery</span><span>Calculated at checkout</span></div><hr/><div className="cart-summary-total"><strong>Total</strong><strong>₹{Number(summary.subtotal).toLocaleString('en-IN')}</strong></div><p>Shipping and discounts are confirmed at checkout.</p>{summary.can_checkout && <Link className="fashion-button fashion-button-dark" to="/checkout">Proceed to Checkout <span>→</span></Link>}</aside>
            </div>}
          </>
        )}
      </Resource>
    </main>
  );
}
function Checkout() {
  const [params, set] = useState(''),
    [order, placed] = useState();
  const { refresh } = useAuth();
  if (order)
    return (
      <main className="commerce-page checkout-page">
        <h1>Order {order.order_number} confirmed</h1>
        <Link to="/account">View account</Link>
      </main>
    );
  return (
    <main className="commerce-page checkout-page">
      <div className="fashion-breadcrumbs"><Link to="/">Home</Link><span>›</span><Link to="/cart">Your Cart</Link><span>›</span><strong>Checkout</strong></div>
      <h1>Checkout</h1>
      <div className="checkout-steps"><span className="active">1 <b>Address</b></span><i/><span className={params ? 'active' : ''}>2 <b>Payment</b></span><i/><span className={params ? 'active' : ''}>3 <b>Review</b></span></div>
      <div className="checkout-layout"><section className="checkout-address-panel"><div className="checkout-panel-heading"><div><h2>Delivery Address</h2><p>Choose where you’d like your order delivered.</p></div><Link to="/account?tab=addresses">Manage addresses</Link></div>
      <Resource path="/addresses" panel="website">
        {(rows) => (
          <form
            className="checkout-address-form"
            onChange={() => set('')}
            onSubmit={(e) => {
              e.preventDefault();
              set('?' + new URLSearchParams(new FormData(e.currentTarget)));
            }}
          >
            <label>Delivery address<select name="address_id" required>
              <option value="">Choose address</option>
              {rows.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.full_name} · {a.address_line1}, {a.city}
                </option>
              ))}
            </select></label>
            <label>Coupon code <input name="coupon_code" placeholder="Enter coupon code (optional)" /></label>
            <button className="fashion-button fashion-button-dark">Review order <span>→</span></button>
          </form>
        )}
      </Resource>
      </section>
      {params && (
        <Resource key={params} path={'/checkout' + params} panel="website">
          {(q) => (
            <section className="checkout-review-panel"><h2>Order Summary</h2><h3>Deliver to</h3><Facts value={q.address} /><h3>Order total · {q.currency}</h3><Facts value={q.totals} />
              {q.can_place_order ? (
                <Action
                  confirm="Place this cash on delivery order?"
                  run={async () => {
                    const result = await api('/orders', 'website', 'POST', {
                      address_id: q.address.id,
                      payment_method: 'cod',
                      coupon_code: q.coupon?.code,
                    });
                    placed(result.data);
                    await refresh();
                  }}
                >
                  Place order · Cash on delivery <span>→</span>
                </Action>
              ) : (
                <Link to="/cart">Review your bag</Link>
              )}
            </section>
          )}
        </Resource>
      )}
      {!params && <aside className="checkout-review-panel"><h2>Order Summary</h2><p>Select an address and review your order to see totals.</p><Link to="/cart">Return to cart</Link></aside>}
      </div>
    </main>
  );
}
export default function App() {
  const [tree, set] = useState(() => cachedCatalog('categories') || []);
  const location = useLocation();
  const { sessions } = useAuth();
  const staff = /^\/(admin|vendor)(\/|$)/i.test(location.pathname);
  const authScreen = location.pathname === '/auth' || location.pathname === '/vendor/register' || (location.pathname === '/account' && !sessions.website);
  useEffect(() => {
    if (staff) return;
    let active = true;
    refreshCatalog('categories', async () => (await api('/categories')).data)
      .then((rows) => {
        if (active) set(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [staff]);
  const catalog = <Catalog tree={tree} key={location.pathname} />;
  return (
    <>
      {!staff && !authScreen && (
        <>
          <FashionTopBar />
          <FashionHeader
            categories={[
              ...new Set([
                'All',
                ...tree.map((c) => c.name),
                'New Arrivals',
                'Sale',
              ]),
            ]}
          />
        </>
      )}
      <Routes>
        <Route path="/" element={catalog} />
        <Route path="/shipping-policy" element={<PolicyPage path="/shipping-policy" />} />
        <Route path="/privacy-policy" element={<PolicyPage path="/privacy-policy" />} />
        <Route path="/returns-and-refunds" element={<PolicyPage path="/returns-and-refunds" />} />
        <Route path="/terms-and-conditions" element={<PolicyPage path="/terms-and-conditions" />} />
        <Route
          path="/shop/:category"
          element={
            location.pathname === '/shop/Saved' ? (
              <Gate>{catalog}</Gate>
            ) : (
              catalog
            )
          }
        />
        <Route path="/product/:slug" element={catalog} />
        <Route path="/auth" element={<Login panel="website" />} />
        <Route
          path="/vendor/register"
          element={<Login panel="vendor" register />}
        />
        {Object.keys(roles).map((panel) => (
          <Route
            key={panel}
            path={panel === 'website' ? '/account' : '/' + panel + '/*'}
            element={
              <Gate panel={panel}>
                <Portal key={panel} panel={panel} />
              </Gate>
            }
          />
        ))}
        <Route
          path="/cart"
          element={
            <Gate>
              <Bag />
            </Gate>
          }
        />
        <Route
          path="/checkout"
          element={
            <Gate>
              <Checkout />
            </Gate>
          }
        />
        <Route
          path="/reset-password"
          element={
            <main className="desk">
              <Action
                fields="password password_confirmation"
                run={async (body) => {
                  const q = new URLSearchParams(location.search);
                  await api('/auth/reset-password', null, 'POST', {
                    ...body,
                    email: q.get('email'),
                    token: q.get('token'),
                  });
                  window.location.replace(import.meta.env.BASE_URL + 'auth');
                }}
              >
                Reset password
              </Action>
            </main>
          }
        />
        <Route
          path="/email-verified"
          element={
            <main className="desk">
              {new URLSearchParams(location.search).get('status') === 'success'
                ? 'Email verified'
                : 'Invalid verification link'}{' '}
              · <Link to="/account">My account</Link>
            </main>
          }
        />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      {!staff && !authScreen && <FashionFooter />}
    </>
  );
}
