import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2, ChevronDown, ChevronRight, Search, RefreshCw, Calculator } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth, can } from '../../../context/AuthContext';
import { api } from '../../../services/api';
import { inputCls, Field, Modal, MoneyInput } from './Shared';
import SearchableSelect from './SearchableSelect';
import EmployeeAvatar from './EmployeeAvatar';
import Pagination from '../../../components/common/Pagination';
import usePagination from '../../../hooks/ui/usePagination';
import { fullNameOf } from './EmployeeCell';

const thisYear = new Date().getFullYear();

const LeaveBalancesTab = ({ employees, leaveTypes, canEdit, canDelete }) => {
  const [year, setYear] = useState(thisYear);
  const { user } = useAuth();
  const canRecalc = can(user, 'employees', 'recalc');
  const [rawItems, setItems] = useState([]);
  const items = useMemo(() => rawItems.map(b => {
    const e = (employees || []).find(x => x.employeeId === b.employeeId);
    const n = e ? fullNameOf(e) : '';
    return n ? { ...b, employeeName: n } : b;
  }), [rawItems, employees]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(() => new Set());
  const [search, setSearch] = useState('');
  const [leaveTypeFilter, setLeaveTypeFilter] = useState('ALL');
  const [show, setShow] = useState(false);
  const [form, setForm] = useState({ employeeId: '', leaveTypeId: '', days: '' });
  const [unpaidUsed, setUnpaidUsed] = useState({});

  useEffect(() => { load(); }, [year, leaveTypes]);

  const hireOf = Object.fromEntries((employees || []).map(e => [e.employeeId, e.hireDate]));
  const tenureOf = (hire) => {
    if (!hire) return '—';
    const s = new Date(hire + 'T00:00:00');
    const n = new Date();
    let months = (n.getFullYear() - s.getFullYear()) * 12 + (n.getMonth() - s.getMonth());
    if (n.getDate() < s.getDate()) months--;
    if (months < 0) months = 0;
    return `${String(Math.floor(months / 12)).padStart(2, '0')}Y/${String(months % 12).padStart(2, '0')}M`;
  };

  const currentYear = new Date().getFullYear();
  const photoOf = Object.fromEntries((employees || []).map(e => [e.employeeId, e.photoUrl]));

  const hasRows = items.length > 0;


  const resetEnabled =
    year >= currentYear && (!hasRows || year === currentYear + 1);

  const resetLabel = (() => {
    if (year > currentYear) return `Prepare ${year}`;
    if (year < currentYear) return 'Closed year';
    if (!hasRows) return `Initialize ${year}`;
    return 'Reset year';
  })();

  const resetTooltip = (() => {
    if (year < currentYear)
      return `${year} is closed. Reset Year only applies to the current or next year.`;
    if (year === currentYear && hasRows)
      return `${year} is already in progress. Use Prepare ${currentYear + 1} to open the next year.`;
    if (!hasRows) return `Create leave balances for ${year} with the configured opening.`;
    return `Prepare ${year} with the configured opening for every active employee.`;
  })();

  const load = async () => {
    setLoading(true);
    try {
      const [res, tx] = await Promise.all([
        api.get(`/leave-balances?year=${year}`),
        api.get('/leave-transactions?status=APPROVED'),
      ]);
      setItems(res.success ? res.data || [] : []);
      const unpaidIds = new Set((leaveTypes || []).filter(t => t.paid === false).map(t => t.leaveTypeId));
      const map = {};
      (tx.success ? tx.data || [] : []).forEach(t => {
        if (unpaidIds.has(t.leaveTypeId) && String(t.dateFrom).startsWith(String(year))) {
          map[t.employeeId] = (map[t.employeeId] || 0) + Number(t.daysUsed || 0);
        }
      });
      setUnpaidUsed(map);
    } catch (e) {
      toast.error('Failed to load balances');
    } finally {
      setLoading(false);
    }
  };

  const resetYear = async () => {
    const msg = year > currentYear
      ? `Prepare leave balances for ${year}? Every active employee gets the configured opening for each leave type.`
      : `Initialize leave balances for ${year}? Every active employee gets the configured opening for each leave type.`;
    if (!window.confirm(msg)) return;
    try {
      const res = await api.post(`/leave-balances/reset?year=${year}`);
      toast.success(res.data?.message || `${year} balances prepared`);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to reset');
    }
  };

  const recalculate = async () => {
    if (!window.confirm(`Recalculate all leave balances for ${year}?`)) return;
    try {
      const res = await api.post(`/leave-balances/recalculate?year=${year}`);
      toast.success(res.data?.message || 'Recalculated');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to recalculate');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(b => {
      if (leaveTypeFilter !== 'ALL' && b.leaveTypeName !== leaveTypeFilter) return false;
      if (q && !(b.employeeName || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, search, leaveTypeFilter]);

  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach(b => {
      if (!map.has(b.employeeId)) {
        map.set(b.employeeId, { employeeId: b.employeeId, employeeName: b.employeeName, rows: [] });
      }
      map.get(b.employeeId).rows.push(b);
    });
    return Array.from(map.values()).sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  }, [filtered]);

  const leaveTypeOptions = useMemo(
    () => Array.from(new Set(items.map(b => b.leaveTypeName))).sort(),
    [items]
  );

  const { pageItems, paginationProps, totalItems } =
    usePagination(grouped, `${search}|${leaveTypeFilter}|${year}`);

  const toggle = (id) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete ${b.leaveTypeName} balance for ${b.employeeName}?`)) return;
    try {
      await api.delete(`/leave-balances/${b.id}`);
      toast.success('Deleted');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.leaveTypeId || form.days === '') { toast.error('Leave type and days are required'); return; }
    try {
      const res = await api.post('/leave-balances/grant', {
        employeeId: form.employeeId ? Number(form.employeeId) : null,
        leaveTypeId: Number(form.leaveTypeId),
        year,
        days: Number(form.days),
      });
      toast.success(res.data?.message || 'Leave granted');
      setShow(false);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to grant leave');
    }
  };

  return (
    <div>
      <div className="sticky top-[calc(var(--nav-h)+var(--head-h))] z-30 bg-white pb-2">
        <div className="bg-white border border-gray-200 shadow-sm rounded-xl p-3 flex flex-nowrap items-end gap-2 !overflow-visible">
          <Field label="Employee" className="flex-1 min-w-[90px] basis-0">
            <SearchableSelect
              allLabel="All employees" allowCustom placeholder="All employees"
              searchPlaceholder="Search employee..."
              value={search}
              options={[...new Set(items.map(b => b.employeeName).filter(Boolean))].sort().map(n => ({ value: n, label: n }))}
              onChange={(v) => setSearch(v || '')}
            />
          </Field>
          <Field label="Leave Type" className="flex-1 min-w-[90px] basis-0">
            <SearchableSelect
              allLabel="All leave types"
              placeholder="All leave types"
              searchPlaceholder="Search leave type..."
              value={leaveTypeFilter === 'ALL' ? '' : leaveTypeFilter}
              options={leaveTypeOptions.map(t => ({ value: t, label: t }))}
              onChange={(v) => setLeaveTypeFilter(v || 'ALL')}
            />
          </Field>
          <Field label="Year" className="w-20 shrink-0">
            <input type="number" className={inputCls} value={year} onChange={(e) => setYear(Number(e.target.value))} />
          </Field>
          <div className="flex flex-nowrap items-center gap-1.5 shrink-0 whitespace-nowrap">
            {canEdit && (
              <>
                {canRecalc && (
                  <button
                    onClick={recalculate}
                    title={`Recalculate remaining balances for ${year}`}
                    className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded text-sm hover:bg-gray-100 whitespace-nowrap"
                  >
                    <Calculator size={16} /> Recalculate
                  </button>
                )}
                <button
                  onClick={resetYear}
                  disabled={!resetEnabled}
                  title={resetTooltip}
                  className={`flex items-center gap-1.5 px-3 py-2 border rounded text-sm whitespace-nowrap
                  ${resetEnabled
                      ? 'border-gray-300 hover:bg-gray-100'
                      : 'border-gray-200 text-gray-400 cursor-not-allowed bg-white'}`}
                >
                  <RefreshCw size={16} /> {resetLabel}
                </button>
                <button onClick={() => { setForm({ employeeId: '', leaveTypeId: '', days: '' }); setShow(true); }}
                  className="flex items-center gap-1.5 px-3 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 text-sm whitespace-nowrap">
                  <Plus size={18} /> Grant Leave
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      
      <div className="bg-white rounded-xl shadow-sm overflow-hidden w-full tbl-card">
        <div className="overflow-auto w-full tbl-scroll">
          <table className="w-full min-w-[800px]">
            <thead className="bg-white">
              <tr>
                {['Employee', 'Leave Type', 'Opening', 'Granted', 'Used', 'Remaining', 'Tenure', 'Unpaid Leave'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
              {loading ? (
                <tr><td colSpan="9" className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              ) : grouped.length === 0 ? (
                <tr><td colSpan="9" className="px-4 py-8 text-center text-gray-500">No balances for {year}</td></tr>
              ) : pageItems.map(g => {
                const isOpen = expanded.has(g.employeeId);
                const totals = g.rows.reduce(
                  (acc, r) => ({
                    opening: acc.opening + Number(r.openingBalance || 0),
                    granted: acc.granted + Number(r.accrued || 0),
                    used: acc.used + Number(r.used || 0),
                    remaining: acc.remaining + Number(r.closingBalance || 0),
                  }),
                  { opening: 0, granted: 0, used: 0, remaining: 0 }
                );
                return (
                  <React.Fragment key={g.employeeId}>
                    <tr className="bg-white hover:bg-gray-100 cursor-pointer text-sm" onClick={() => toggle(g.employeeId)}>
                      <td className="px-4 py-3 font-semibold text-gray-900">
                        <div className="flex items-center gap-2">
                          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          <EmployeeAvatar name={g.employeeName} photoUrl={photoOf[g.employeeId]} />
                          {g.employeeName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 italic">{g.rows.length} leave type{g.rows.length === 1 ? '' : 's'}</td>
                      <td className="px-4 py-3 font-medium">{totals.opening}</td>
                      <td className="px-4 py-3 font-medium">{totals.granted}</td>
                      <td className="px-4 py-3 font-medium">{totals.used}</td>
                      <td className="px-4 py-3 font-bold">{totals.remaining}</td>
                      <td className="px-4 py-3 font-mono text-gray-700">{tenureOf(hireOf[g.employeeId])}</td>
                      <td className="px-4 py-3 text-gray-700">
                        {unpaidUsed[g.employeeId] ? `${unpaidUsed[g.employeeId]} day(s)` : '—'}
                      </td>
                      <td />
                    </tr>
                    {isOpen && g.rows.map(b => (
                      <tr key={b.id} className="text-sm hover:bg-white">
                        <td className="px-4 py-3 text-gray-400 pl-12">—</td>
                        <td className="px-4 py-3">
                          {b.leaveTypeName}
                        </td>
                        <td className="px-4 py-3">{b.openingBalance}</td>
                        <td className="px-4 py-3">{b.accrued}</td>
                        <td className="px-4 py-3">{b.used}</td>
                        <td className={`px-4 py-3 font-medium ${Number(b.closingBalance) <= 0 ? 'text-red-600' : 'text-gray-900'}`}>{b.closingBalance}</td>
                        <td /><td />
                        <td className="px-4 py-3 text-right">
                          {canDelete && (
                            <button onClick={(e) => { e.stopPropagation(); remove(b); }}
                              className="p-2 text-red-600 hover:bg-red-50 rounded">
                              <Trash2 size={17} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && totalItems > 0 && <Pagination {...paginationProps} />}
      </div>

      {show && (
        <Modal title={`Grant Leave (${year})`} onClose={() => setShow(false)} maxW="max-w-lg">
          <form onSubmit={submit} className="grid grid-cols-2 gap-4">
            <Field label="Employee" className="col-span-2">
              <SearchableSelect
                allLabel="All active employees"
                placeholder="All active employees"
                searchPlaceholder="Search employee..."
                value={form.employeeId}
                options={employees.map(e => ({ value: String(e.employeeId), label: e.fullName }))}
                onChange={(v) => setForm(p => ({ ...p, employeeId: v }))}
              />
            </Field>
            <Field label="Leave Type" required className="col-span-2">
              <SearchableSelect
                placeholder="Select leave type..."
                searchPlaceholder="Search leave type..."
                value={form.leaveTypeId}
                options={leaveTypes.filter(t => t.paid !== false).map(t => ({
                  value: String(t.leaveTypeId),
                  label: t.leaveTypeName,
                }))}
                onChange={(v) => setForm(p => ({ ...p, leaveTypeId: v }))}
              />
            </Field>
            <Field label="Days to add" required className="col-span-2">
              <MoneyInput className={inputCls}
                value={form.days} onChange={(e) => setForm(p => ({ ...p, days: e.target.value }))} />
            </Field>
            <div className="col-span-2 flex justify-end gap-2 pt-2 border-t">
              <button type="button" onClick={() => setShow(false)} className="px-4 py-2 border border-gray-300 rounded text-sm">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-orange-600 text-white rounded text-sm hover:bg-orange-700">Grant</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default LeaveBalancesTab;