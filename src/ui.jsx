import ConfirmDialog from './ConfirmDialog';
import React, { useState, useEffect } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { api } from './lib/api';
export const label = (name) =>
  name.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
export function Resource({ path, panel, children }) {
  const [result, set] = useState(),
    [error, warn] = useState(''),
    [version, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  useEffect(() => {
    let active = true;
    set(null);
    warn('');
    api(path, panel)
      .then((data) => {
        if (active) set(data);
      })
      .catch((e) => {
        if (active) warn(e.message);
      });
    return () => {
      active = false;
    };
  }, [path, panel, version]);
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={refresh}>Retry</button>
      </p>
    );
  return result ? (
    children(result.data ?? result, refresh, result)
  ) : (
    <p role="status">Loading…</p>
  );
}
export function Action({
  children,
  run,
  fields = '',
  initial = {},
  confirm,
  done,
}) {
  const [busy, set] = useState(false),
    [message, note] = useState('');
  const [pending, ask] = useState(null);
  const dialog = typeof confirm === 'object' ? confirm : null;
  function submit(e) {
    e.preventDefault();
    if (busy || pending) return;
    const form = e.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (confirm && (dialog || form.closest('.work'))) {
      ask(body);
      return;
    }
    if (!confirm || window.confirm(confirm)) execute(body);
  }
  async function execute(body) {
    ask(null);
    set(true);
    note('');
    try {
      await run(body);
      if (done) note(done);
    } catch (e) {
      note(e.message);
    } finally {
      set(false);
    }
  }
  return (
    <form
      onSubmit={submit}
      className={dialog?.kind === 'delete' ? 'danger-action' : undefined}
    >
      {pending && (
        <ConfirmDialog
          {...(dialog || {
            title: 'Confirm action',
            description: confirm,
            action: 'Confirm',
            kind: 'confirm',
          })}
          onCancel={() => ask(null)}
          onConfirm={() => execute(pending)}
        />
      )}
      {fields
        .split(' ')
        .filter(Boolean)
        .map((field) => {
          const [name, ...options] = field.replace('?', '').split('|');
          const props = {
            name,
            required: !field.includes('?'),
            defaultValue: initial[name] ?? undefined,
          };
          if (name.includes('password'))
            return <Password key={name} {...props} />;
          return (
            <label key={name}>
              {label(name)}
              {options.length ? (
                <select {...props}>
                  {options.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              ) : (
                <input
                  {...props}
                  type={
                    name === 'email'
                      ? 'email'
                      : name === 'images'
                        ? 'file'
                        : 'text'
                  }
                />
              )}
            </label>
          );
        })}
      <button disabled={busy}>{busy ? 'Working…' : children}</button>
      {message && <span role="status">{message}</span>}
    </form>
  );
}
export function Facts({ value }) {
  if (value == null) return null;
  if (typeof value !== 'object') return String(value);
  if (Array.isArray(value))
    return value.length ? (
      value.map((v, i) => (
        <article key={i}>
          <Facts value={v} />
        </article>
      ))
    ) : (
      <p>No entries yet.</p>
    );
  return (
    <dl>
      {Object.entries(value)
        .filter(
          ([k, v]) =>
            v != null &&
            v !== '' &&
            ![
              'password',
              'token',
              'remember_token',
              'image',
              'images',
              'updated_at',
            ].includes(k),
        )
        .map(([k, v]) => (
          <div key={k}>
            {typeof v === 'object' ? (
              <details>
                <summary>
                  {label(k)} {Array.isArray(v) && '(' + v.length + ')'}
                </summary>
                <Facts value={v} />
              </details>
            ) : (
              <>
                <dt>{label(k)}</dt>
                <dd>{String(v)}</dd>
              </>
            )}
          </div>
        ))}
    </dl>
  );
}

function Password(props) {
  const [shown, toggle] = useState(false);
  const id = React.useId();
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="password-field">
      <label htmlFor={id}>{label(props.name)}</label>
      <div>
        <input {...props} id={id} type={shown ? 'text' : 'password'} />
        <button
          type="button"
          aria-label={
            (shown ? 'Hide ' : 'Show ') + props.name.replaceAll('_', ' ')
          }
          aria-controls={id}
          onClick={() => toggle(!shown)}
        >
          <Icon size={18} />
        </button>
      </div>
    </div>
  );
}
