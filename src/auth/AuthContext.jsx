import React, { useContext, useState, useEffect, createContext } from 'react';
import { api, token, setToken } from '../lib/api';
import { useDispatch } from 'react-redux';
import { replaceCart, replaceSaved } from '../store';
const Auth = createContext(null);
export const useAuth = () => useContext(Auth);
export const roles = {
  website: 'customer',
  vendor: 'vendor',
  admin: 'super_admin',
};
export function AuthProvider({ children }) {
  const dispatch = useDispatch();
  const [sessions, update] = useState({});
  const [error, warn] = useState('');
  async function refresh() {
    const [cart, saved] = await Promise.all([
      api('/cart', 'website'),
      api('/wishlist/ids', 'website'),
    ]);
    dispatch(replaceCart(cart.data));
    dispatch(replaceSaved(saved.data));
  }
  async function change(path, method, body) {
    const result = await api(path, 'website', method, body);
    if (path.startsWith('/cart') && result.data?.items) {
      dispatch(replaceCart(result.data));
    } else {
      await refresh();
    }
  }
  useEffect(() => {
    let active = true;
    async function load(panel) {
      const value = token(panel);
      if (panel === 'website') {
        dispatch(replaceCart({ items: [] }));
        dispatch(replaceSaved([]));
      }
      update((s) => ({ ...s, [panel]: value ? undefined : null }));
      if (!value) return;
      try {
        const user = await api('/auth/me', panel);
        if (!active || token(panel) !== value) return;
        if (user.role !== roles[panel]) {
          setToken(panel, null);
          return;
        }
        update((s) => ({ ...s, [panel]: user }));
        if (panel === 'website') await refresh();
      } catch (e) {
        if (active && value === token(panel)) warn(e.message);
      }
    }
    const listener = (e) => load(e.detail);
    window.addEventListener('session', listener);
    Object.keys(roles).forEach(load);
    return () => {
      active = false;
      window.removeEventListener('session', listener);
    };
  }, []);
  return (
    <Auth.Provider
      value={{ sessions, user: sessions.website, change, refresh }}
    >
      {error && (
        <p role="alert">
          {error} <button onClick={() => location.reload()}>Retry</button>
        </p>
      )}
      {children}
    </Auth.Provider>
  );
}
