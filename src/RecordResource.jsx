import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Resource } from './ui';

export function editable(panel, tab, row) {
  if (panel === 'vendor') return tab === 'products';
  if (tab === 'orders')
    return (
      row.status === 'pending' &&
      (row.vendor_orders || []).every((part) => part.status === 'pending')
    );
  if (tab === 'returns') return ['requested', 'approved'].includes(row.status);
  return true;
}
export function deletable(tab, row) {
  if (tab === 'returns') return false;
  if (tab === 'orders')
    return (
      row.status === 'cancelled' &&
      ['pending', 'failed'].includes(row.payment_status) &&
      !row.paid_at &&
      (row.vendor_orders || []).every((part) => part.status === 'cancelled')
    );
  return true;
}
export const listOnly = (tab) => ['reviews', 'returns'].includes(tab);
export function pageSuffix(tab, page) {
  return listOnly(tab) && page > 1 ? '?page=' + page : '';
}
export function RecordResource({ panel, tab, id, children }) {
  const [params] = useSearchParams();
  const page = Number(params.get('page')) || 1;
  const path = '/' + panel + '/' + tab;
  if (!listOnly(tab))
    return (
      <Resource panel={panel} path={path + '/' + id}>
        {children}
      </Resource>
    );
  // Reviews and returns have list endpoints only. Match the stable key, never a row index.
  return (
    <Resource panel={panel} path={path + '?page=' + page}>
      {(rows, refresh) => {
        const item = rows.find((r) => String(r.id) === String(id));
        return item ? (
          children(item, refresh)
        ) : (
          <p role="alert">
            This record is no longer on this page. Return to the list to find
            it.
          </p>
        );
      }}
    </Resource>
  );
}
