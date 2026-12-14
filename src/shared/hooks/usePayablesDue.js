import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { useAuth, can } from '../../context/AuthContext';

const EMPTY = { count: 0, overdue: 0, items: [] };
let current = EMPTY;
let users = 0;
let timer = null;
const subs = new Set();

const publish = (v) => { current = v; subs.forEach((f) => f(v)); };

export const refreshPayablesDue = async () => {
  try {
    const r = await api.get('/payables/due');
    const items = r && r.success ? (r.data || []) : [];
    publish({ items, count: items.length, overdue: items.filter((i) => i.daysLeft < 0).length });
  } catch (e) {
    publish(EMPTY);
  }
};

const usePayablesDue = () => {
  const { user } = useAuth();
  const allowed = can(user, 'payables', 'view');
  const [state, setState] = useState(current);

  useEffect(() => {
    subs.add(setState);
    return () => { subs.delete(setState); };
  }, []);

  useEffect(() => {
    if (!allowed) return undefined;
    users += 1;
    if (users === 1) {
      refreshPayablesDue();
      timer = setInterval(refreshPayablesDue, 5 * 60 * 1000);
    }
    return () => {
      users -= 1;
      if (users === 0 && timer) { clearInterval(timer); timer = null; }
    };
  }, [allowed]);

  return allowed ? state : EMPTY;
};

export default usePayablesDue;