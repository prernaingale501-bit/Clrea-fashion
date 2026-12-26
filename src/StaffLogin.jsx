import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck, Store } from 'lucide-react';
import { Action } from './ui';
import './staff-pages.css';

function BrandArt() {
  return (
    <svg className="entry-art" viewBox="0 0 480 350" aria-hidden="true">
      <defs>
        <linearGradient id="paper" x2=".9" y2="1">
          <stop stopColor="#fff" />
          <stop offset="1" stopColor="#b6affc" />
        </linearGradient>
        <linearGradient id="violet" x2="1" y2="1">
          <stop stopColor="#a697ff" />
          <stop offset="1" stopColor="#5343c8" />
        </linearGradient>
      </defs>
      <ellipse
        cx="242"
        cy="310"
        rx="174"
        ry="18"
        fill="#171345"
        opacity=".38"
      />
      <g transform="rotate(-12 164 199)">
        <path
          d="M104 134V92a48 48 0 0 1 96 0v42"
          fill="none"
          stroke="#aaa0ff"
          strokeWidth="8"
        />
        <path d="M66 110h182l14 175H49z" fill="url(#violet)" />
        <path d="M66 110l18 149-35 26z" fill="#483eac" />
        <path
          d="M119 134v-23a43 43 0 0 1 86 0v23"
          stroke="#e7e3ff"
          strokeWidth="6"
          fill="none"
        />
      </g>
      <g transform="rotate(8 291 217)">
        <path
          d="M224 154v-36a54 54 0 0 1 108 0v36"
          fill="none"
          stroke="#ccc3ff"
          strokeWidth="7"
        />
        <path d="M187 139h186l22 165H160z" fill="url(#paper)" />
        <path d="M373 139l-12 138 34 27z" fill="#9084ec" />
        <path
          d="M240 161v-35a44 44 0 0 1 88 0v35"
          fill="none"
          stroke="#5648ae"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <text
          x="277"
          y="235"
          fill="#2d285d"
          fontSize="23"
          fontWeight="700"
          letterSpacing="4"
          textAnchor="middle"
        >
          CLERLA
        </text>
      </g>
      <path
        fill="#fbe1aa"
        d="M397 42q0 33 30 33-30 0-30 33 0-33-30-33 30 0 30-33M46 168q0 20 19 20-19 0-19 20 0-20-19-20 19 0 19-20"
      />
    </svg>
  );
}
export default function StaffLogin({ panel, mode, set, submit, notice, note }) {
  const admin = panel === 'admin',
    login = mode === 'login',
    forgot = mode === 'forgot';
  const Icon = admin ? ShieldCheck : Store;
  const change = (next) => {
    note('');
    set(next);
  };
  return (
    <main className={'staff-entry ' + panel}>
      <section className="entry-brand">
        <Link to="/">
          CLERLA<sup>®</sup>
        </Link>
        <BrandArt />
        <div>
          <h2>{admin ? 'Marketplace operations' : 'Your storefront'}</h2>
          <p>
            {admin
              ? 'Manage vendors, review listings and track orders.'
              : 'List your products, update stock and fulfil orders.'}
          </p>
        </div>
      </section>
      <section className="entry-body">
        <Link to="/">
          <ArrowLeft size={16} />
          Back to store
        </Link>
        <div
          className={
            'entry-card desk ' + (mode === 'register' ? 'entry-wide' : '')
          }
        >
          <div className="entry-role">
            <Icon size={19} />
            {admin ? 'Admin' : 'Vendor'} portal
          </div>
          <h1>
            {login
              ? 'Welcome back'
              : forgot
                ? 'Reset your password'
                : 'Apply to sell'}
          </h1>
          <p>
            {login
              ? 'Sign in to your ' + (admin ? 'admin' : 'vendor') + ' account.'
              : forgot
                ? 'Enter your account email to receive a reset link.'
                : 'Enter your contact information and business details.'}
          </p>
          <Action
            key={mode}
            fields={
              login
                ? 'email password'
                : forgot
                  ? 'email'
                  : 'first_name last_name email phone password password_confirmation business_name business_phone tax_number? address_line city state postal_code'
            }
            run={submit}
          >
            {login
              ? 'Sign in'
              : forgot
                ? 'Send reset link'
                : 'Submit application'}{' '}
            <ArrowRight size={17} />
          </Action>
          {notice && <p role="status">{notice}</p>}
          {login ? (
            <div className="entry-links">
              <button onClick={() => change('forgot')}>Forgot password?</button>
              {!admin && (
                <button onClick={() => change('register')}>
                  Apply to sell
                </button>
              )}
            </div>
          ) : (
            <button onClick={() => change('login')}>Back to sign in</button>
          )}
        </div>
        <div className="entry-switch">
          Switch portal{' '}
          <Link to={admin ? '/vendor' : '/admin'}>
            {admin ? 'Vendor' : 'Admin'}
          </Link>
          <Link to="/account">Customer</Link>
        </div>
      </section>
    </main>
  );
}
