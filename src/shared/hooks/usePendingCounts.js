import { useEffect, useState, useCallback } from 'react';
import { api } from '../../services/api';
import { useAuth, can } from '../../context/AuthContext';

export const refreshPendingCounts = () => window.dispatchEvent(new Event('pending-counts-refresh'));

// the Dashboard page publishes its Business Insights count here so the sidebar can show it
let insightCount = 0;
export const setInsightCount = (n) => {
  insightCount = Number(n) || 0;
  window.dispatchEvent(new Event('insight-count-changed'));
};

export default function usePendingCounts() {
  const { user } = useAuth();
  const [c, setC] = useState({ leavePending: 0, toSubmit: 0, toApprove: 0, toPay: 0, alertsActive: 0 });
  const [insights, setInsights] = useState(insightCount);
  const [sc, setSc] = useState({ salesPending: 0, deliveriesOpen: 0, procurementPending: 0, cashAdvancesPending: 0, journalPending: 0 });

  const load = useCallback(async () => {
    if (!user) return;
    try {
      const r = await api.get('/pending-counts');
      if (r.success && r.data) setC(r.data);
    } catch { /* ignore */ }
    try {
      const s = await api.get('/sidebar-counts');
      if (s.success && s.data) setSc(s.data);
    } catch { /* ignore */ }
  }, [user]);

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    const onVis = () => { if (document.visibilityState === 'visible') load(); };
    const onInsight = () => setInsights(insightCount);
    window.addEventListener('pending-counts-refresh', load);
    window.addEventListener('insight-count-changed', onInsight);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      window.removeEventListener('pending-counts-refresh', load);
      window.removeEventListener('insight-count-changed', onInsight);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [load]);

  const leave = can(user, 'employees', 'edit') ? Number(c.leavePending || 0) : 0;
  const runs =
    (can(user, 'payroll', 'approve') ? Number(c.toApprove || 0) : 0) +
    (can(user, 'payroll', 'pay') ? Number(c.toPay || 0) : 0) +
    (can(user, 'payroll', 'submit') ? Number(c.toSubmit || 0) : 0);
  const payroll = leave + runs;
  const alerts = Number(c.alertsActive || 0);

  const sales = Number(sc.salesPending || 0);
  const deliveries = Number(sc.deliveriesOpen || 0);
  const procurement = Number(sc.procurementPending || 0);
  const cashAdvances = Number(sc.cashAdvancesPending || 0);
  const journal = Number(sc.journalPending || 0);

  return { leave, runs, payroll, alerts, insights, sales, deliveries, procurement, cashAdvances, journal, dashboard: payroll + alerts + insights };
}