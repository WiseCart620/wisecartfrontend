import { useEffect, useState, useCallback } from 'react';
import { api } from '../services/api';
import { useAuth, can } from '../context/AuthContext';

export const refreshPendingCounts = () => window.dispatchEvent(new Event('pending-counts-refresh'));

export default function usePendingCounts() {
  const { user } = useAuth();
  const [c, setC] = useState({ leavePending: 0, toSubmit: 0, toApprove: 0, toPay: 0 });

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const r = await api.get('/pending-counts');
      if (r.success && r.data) setC(r.data);
    } catch { /* ignore */ }
  }, [user]);

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    const onVis = () => { if (document.visibilityState === 'visible') load(); };
    window.addEventListener('pending-counts-refresh', load);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      window.removeEventListener('pending-counts-refresh', load);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  const leave = can(user, 'employees', 'edit') ? Number(c.leavePending || 0) : 0;
  const runs =
    (can(user, 'payroll', 'approve') ? Number(c.toApprove || 0) : 0) +
    (can(user, 'payroll', 'pay') ? Number(c.toPay || 0) : 0) +
    (can(user, 'payroll', 'submit') ? Number(c.toSubmit || 0) : 0);

  return { leave, runs, payroll: leave + runs };
}