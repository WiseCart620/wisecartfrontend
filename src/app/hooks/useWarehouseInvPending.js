import { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { can } from '../../context/AuthContext';

// Number of PENDING inventory records, for the Warehouse Inventory sidebar badge.
// The server only lists inventory records for inventory:view or sales:view, so skip the call otherwise.
export default function useWarehouseInvPending(user) {
  const [count, setCount] = useState(0);
  const allowed = !!user && (can(user, 'inventory', 'view') || can(user, 'sales', 'view'));

  useEffect(() => {
    if (!allowed) { setCount(0); return undefined; }
    let alive = true;
    const load = async () => {
      try {
        const res = await api.get('/inventories?status=PENDING&page=0&size=1');
        const n = res?.data?.totalElements ?? res?.totalElements;
        if (alive && typeof n === 'number') setCount(n);
      } catch { /* keep the last count */ }
    };
    load();
    const timer = setInterval(load, 60000);
    window.addEventListener('focus', load);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('focus', load); };
  }, [allowed]);

  return count;
}