import React, { useState, useEffect } from 'react';
import { Info, Plus, Wallet, Ban, Paperclip, Eye, Edit2, CheckCircle, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { useAuth, can } from '../../../context/AuthContext';
import { inputCls, money, today, Field, Modal, STATUS_STYLE, MoneyInput } from './Shared';
import SearchableSelect from './SearchableSelect';
import EmployeeAvatar from './EmployeeAvatar';

import Pagination from '../../../shared/components/Pagination';
import usePagination from '../hooks/usePagination';
import { ActionPopover } from './RowMenu';
import DateInput from '../../../shared/components/DateInput';
import showErrorModal from '../utils/errorModal';
import { hitsDateRange } from '../utils/deductionRange';
import { useRunLocks, isLockedOn } from '../utils/payrollLock';

const TYPE_LABEL = { ONE_TIME: 'One-time', RECURRING: 'Recurring' };
const SCHEDULE_LABEL = {
  SPLIT: 'Split across cutoffs (15th and 30th)',
  FIRST_CUTOFF: '15th cutoff only',
  SECOND_CUTOFF: '30th cutoff only',
  ONE_TIME: 'One-time (single date)',
};
const EMPTY = {
  employeeId: '', amount: '', duration: '', purpose: '', advanceType: 'ONE_TIME',
  dateReleased: today(), startTerm: '', endTerm: '', deductionSchedule: 'SPLIT',
  specialOnly: false, overrides: [],
};
const OPEN_END = '2099-12-31';
const OPEN_START = '2000-01-01';
const isOpenStart = (d) => !d || d <= '2000-01-01';
const isOpen = (d) => !d || d >= '2099-01-01';

const cutIdx = (d) => { const [y, m, day] = d.split('-').map(Number); return y * 24 + (m - 1) * 2 + (day > 15 ? 1 : 0); };
const cutEnd = (k) => {
  const y = Math.floor(k / 24), m = Math.floor((k % 24) / 2);
  const d = k % 2 ? new Date(y, m + 1, 0).getDate() : 15;
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};
const onSchedule = (k, sch) => sch === 'SPLIT' || k % 2 === (sch === 'FIRST_CUTOFF' ? 0 : 1);
// a 0.00 special deduction means "skip this cutoff"
const skippedCutoffs = (lines) => new Set(lines
  .filter(o => o.date && o.amount !== '' && Number(o.amount) === 0).map(o => cutIdx(o.date)));
const deductingCutoffs = (from, to, sch, skip) => {
  let count = 0;
  for (let k = cutIdx(from), n = 0; k <= cutIdx(to) && n < 600; k++, n++) {
    if (onSchedule(k, sch) && !skip.has(k)) count++;
  }
  return count;
};
const endFromDuration = (from, duration, sch, skip) => {
  if (!from || !(Number(duration) > 0) || sch === 'ONE_TIME') return '';
  for (let k = cutIdx(from), n = 0, count = 0; n < 600; k++, n++) {
    if (onSchedule(k, sch) && !skip.has(k) && ++count >= Number(duration)) return cutEnd(k);
  }
  return '';
};
const serveUrl = (path) => `/files/serve?path=${encodeURIComponent(path)}`;
const fmtDate = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' }) : '—';
const fmtShort = (d) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';
const STATUS_BADGE = {
  PENDING: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
  ACTIVE: 'bg-green-50 text-green-700 ring-1 ring-green-200',
  PAID: 'bg-orange-50 text-orange-700 ring-1 ring-orange-200',
  CANCELLED: 'bg-gray-100 text-gray-600 ring-1 ring-gray-200',
};
const STATUS_LABEL = { PENDING: 'Pending', ACTIVE: 'Active', PAID: 'Paid', CANCELLED: 'Cancelled' };

const Detail = ({ label, children }) => (
  <div>
    <div className="text-[11px] font-medium text-gray-500 uppercase tracking-wide">{label}</div>
    <div className="mt-0.5 text-sm text-gray-900 break-words">{children || '—'}</div>
  </div>
);

const CashAdvanceTab = ({ employees, canCreate, canEdit }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewFor, setViewFor] = useState(null);
  const [payments, setPayments] = useState([]);
  const { user } = useAuth();
  const canApprove = can(user, 'employees', 'ca_approve');
  const locks = useRunLocks();
  // a saved special deduction whose date is already in an approved / paid payroll run
  const lockedLine = (o) => !!o.saved && dateLocked(o);
  const dateLocked = (o) => !!o.date && isLockedOn(locks,
    (employees || []).find(e => String(e.employeeId) === String(form.employeeId))?.scheduleId, o.date);
  const [filters, setFilters] = useState({ search: '', status: '', type: '', from: '', to: '' });
  const [pop, setPop] = useState(null);
  const [expanded, setExpanded] = useState(() => new Set());
  const toggleGroup = (id) => setExpanded(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/cash-advances');
      setItems(res.success ? res.data || [] : []);
    } catch (e) {
      toast.error('Failed to load cash advances');
    } finally {
      setLoading(false);
    }
  };

  const loadPayments = async (id) => {
    try {
      const res = await api.get(`/cash-advances/${id}/payments`);
      setPayments(res.success ? res.data || [] : []);
    } catch (e) {
      toast.error('Failed to load payments');
    }
  };

  const openView = async (item) => {
    setPayments([]);
    setViewFor(item);
    await loadPayments(item.id);
  };

  const update = (patch) => setForm(p => {
    const n = { ...p, ...patch };
    const from = n.startTerm || n.dateReleased;
    const sch = n.deductionSchedule;
    if (sch === 'ONE_TIME') return { ...n, duration: '', endTerm: '' };
    if ('endTerm' in patch) {
      n.duration = from && n.endTerm ? String(deductingCutoffs(from, n.endTerm, sch, skippedCutoffs(n.overrides)) || '') : '';
      return n;
    }
    const key = (lines) => [...skippedCutoffs(lines)].sort().join();
    const skipChanged = 'overrides' in patch && key(p.overrides) !== key(n.overrides);
    if (skipChanged || ['duration', 'startTerm', 'dateReleased', 'deductionSchedule'].some(k => k in patch)) {
      n.endTerm = endFromDuration(from, n.duration, sch, skippedCutoffs(n.overrides));
    }
    return n;
  });
  const set = (k) => (e) => update({ [k]: e.target.value });
  const recurring = false;
  const special = !!form.specialOnly;
  const showSpecial = true; // regular cash advances can have special deductions too
  const specialTotal = form.overrides.reduce((s, o) => s + Number(o.amount || 0), 0);
  const calc = (() => {
    const sch = form.deductionSchedule;
    const from = form.startTerm || form.dateReleased;
    const count = Number(form.duration);
    if (special || sch === 'ONE_TIME' || !from || !(count > 0) || !(Number(form.amount) > 0)) return null;
    const end = form.endTerm || endFromDuration(from, count, sch, skippedCutoffs(form.overrides));
    if (!end) return null;
    const inRange = form.overrides.filter(o => o.date && Number(o.amount) > 0
      && cutIdx(o.date) >= cutIdx(from) && cutIdx(o.date) <= cutIdx(end) && onSchedule(cutIdx(o.date), sch));
    const others = count - new Set(inRange.map(o => cutIdx(o.date))).size;
    const rest = Math.round(Number(form.amount) * 100) - inRange.reduce((s, o) => s + Math.round(Number(o.amount) * 100), 0);
    if (others <= 0 || rest <= 0) return null;
    const per = Math.ceil(rest / others) / 100;
    return { per, monthly: sch === 'SPLIT' ? per * 2 : per };
  })();

    const addLine = () => update({ overrides: [...form.overrides, { date: '', amount: '', remarks: '' }] });
  const setLine = (idx, patch) =>
    update({ overrides: form.overrides.map((o, i) => (i === idx ? { ...o, ...patch } : o)) });
  const removeLine = (idx) => update({ overrides: form.overrides.filter((_, i) => i !== idx) });

  const toggleSpecial = (checked) => {
    update({
      specialOnly: checked,
      overrides: checked && form.overrides.length === 0 ? [{ date: '', amount: '', remarks: '' }] : form.overrides,
    });
  };

  const openAdd = () => { setEditing(null); setForm(EMPTY); setFile(null); setShowForm(true); };

  const openEdit = (i) => {
    setEditing(i);
    setFile(null);
    setForm({
      employeeId: String(i.employeeId),
      amount: String(i.amount ?? ''),
      purpose: i.purpose || '',
      advanceType: 'ONE_TIME',
      dateReleased: i.dateReleased || today(),
      startTerm: i.advanceType === 'RECURRING'
        ? (isOpenStart(i.startTerm) ? '' : i.startTerm)
        : (i.startTerm && i.startTerm !== i.dateReleased ? i.startTerm : ''),
      ...(() => {
        const sch = i.deductionSchedule || 'SPLIT';
        const from = i.startTerm || i.dateReleased || today();
        const oneCut = !i.endTerm || i.endTerm <= from;
        const oldSplit = sch === 'SPLIT' && oneCut && Number(i.amortization) <= Number(i.amount);
        return {
          endTerm: sch === 'ONE_TIME' || oldSplit || isOpen(i.endTerm) ? '' : i.endTerm,
          duration: sch === 'ONE_TIME' ? '' : oldSplit ? '2'
            : String(oneCut ? 1 : deductingCutoffs(from, i.endTerm, sch, skippedCutoffs(i.overrides || [])) || 1),
        };
      })(),

    deductionSchedule: i.deductionSchedule || 'SPLIT',
      specialOnly: !!i.specialOnly,
      overrides: (i.overrides || []).map(o => ({ date: o.date, amount: String(o.amount ?? ''), remarks: o.remarks || '', saved: true })),
    });
    setShowForm(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.employeeId || !form.purpose.trim()) {
      toast.error('Employee and purpose are required');
      return;
    }
    if (!special && !form.amount) { toast.error('Amount is required'); return; }
    if (!recurring && !form.dateReleased) { toast.error('Date released is required'); return; }
    if (!recurring && !special && form.startTerm && form.startTerm < form.dateReleased) {
      toast.error('Start date cannot be before the date released');
      return;
    }
    if ((recurring || !special) && form.startTerm && form.endTerm && form.endTerm < form.startTerm) {
      toast.error('End date cannot be before start date');
      return;
    }

    const lines = showSpecial ? form.overrides.filter(o => o.date || o.amount !== '') : [];
    if (lines.some(o => !o.date || o.amount === '' || Number(o.amount) < 0)) {
      toast.error('Each special deduction needs a date and an amount');
      return;
    }
    let splitAmort = null;
    const first = form.startTerm || form.dateReleased;
    const sch = form.deductionSchedule;
    if (!special && sch !== 'ONE_TIME' && !form.endTerm && !(Number(form.duration) > 0)) {
      toast.error('Duration is required'); return;
    }
    const endDate = sch === 'ONE_TIME' ? '' : form.endTerm || endFromDuration(first, form.duration, sch, skippedCutoffs(lines));
    if (!special && endDate && endDate >= first) {
      const cutoffs = [];
      for (let k = cutIdx(first); k <= cutIdx(endDate); k++) {
        if (onSchedule(k, sch)) cutoffs.push(k);
      }
      if (!cutoffs.length) { toast.error('No cutoff of this schedule falls between the start and end date'); return; }
      const inRange = lines.filter(o => cutIdx(o.date) >= cutIdx(first) && cutIdx(o.date) <= cutIdx(endDate));
      const taken = new Set(inRange.map(o => cutIdx(o.date)));
      const others = cutoffs.filter(k => !taken.has(k)).length;
      const rest = Math.round(Number(form.amount) * 100) - inRange.reduce((s, o) => s + Math.round(Number(o.amount) * 100), 0);
      if (rest < 0 || (others && rest === 0) || (!others && rest > 0)) {
        toast.error('Special deductions do not fit the advance amount'); return;
      }
      if (others) {
        const per = Math.ceil(rest / others);
        splitAmort = (sch === 'SPLIT' ? per * 2 : per) / 100;
      }
    }

    if (!special && !recurring) {
      const from = form.startTerm || form.dateReleased;
      if (lines.some(o => o.date < from)) {
        toast.error('A special deduction cannot be before the deduction start date');
        return;
      }
    }
    if (special) {
      if (lines.length === 0 || specialTotal <= 0) {
        toast.error('Add at least one special deduction');
        return;
      }
      if (!recurring && lines.some(o => o.date < form.dateReleased)) {
        toast.error('A special deduction cannot be before the date released');
        return;
      }
    }

    setSaving(true);
    try {
      let docPath = null;
      if (file) {
        const fd = new FormData();
        fd.append('title', `Cash Advance - ${form.purpose.trim()}`);
        fd.append('file', file);
        const up = await api.upload(`/employees/${form.employeeId}/contracts`, fd);
        if (!up.success) { toast.error('Document upload failed'); return; }
        docPath = up.data?.fileUrl || null;
      }
      const amount = special ? specialTotal : Number(form.amount);
      const start = recurring
        ? (form.startTerm || OPEN_START)
        : ((!special && form.startTerm) || form.dateReleased);
      const end = recurring
        ? (form.endTerm || OPEN_END)
        : ((!special && endDate) || start);
      const months = 1;
      const body = {
        employeeId: Number(form.employeeId),
        advanceType: form.advanceType,
        specialOnly: special,
        overrides: lines.map(o => ({ date: o.date, amount: Number(o.amount), remarks: (o.remarks || '').trim() || null })),
        purpose: form.purpose.trim(),
        advanceAmount: amount,
        amortization: splitAmort ?? amount,
        durationMonths: months,
        dateReleased: recurring ? null : form.dateReleased,
        startTerm: start,
        endTerm: end,
        deductionSchedule: special ? 'SPLIT' : form.deductionSchedule,
        docReferrence: docPath ?? (editing ? editing.docReference || null : null),
      };
      const res = editing
        ? await api.put(`/cash-advances/${editing.id}`, body)
        : await api.post('/cash-advances', body);
      if (res && res.success === false) { toast.dismiss(); showErrorModal(res.message || res.error || 'Failed to save', 'Cannot save cash advance'); return; }
      toast.success(editing ? 'Cash advance updated' : 'Cash advance created');
      setEditing(null);
      setShowForm(false);
      setForm(EMPTY);
      setFile(null);
      load();
    } catch (err) {
      toast.dismiss(); showErrorModal(err.message || 'Failed to save', 'Cannot save cash advance');
    } finally {
      setSaving(false);
    }
  };

  const approve = async (item) => {
    if (!window.confirm(`Approve this cash advance for ${item.employeeName}? It will be deducted in payroll runs.`)) return;
    try {
      await api.patch(`/cash-advances/${item.id}/approve`);
      toast.success('Cash advance approved');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to approve');
    }
  };

  const cancel = async (item) => {
    if (!window.confirm(`Cancel this cash advance for ${item.employeeName}?`)) return;
    try {
      await api.patch(`/cash-advances/${item.id}/cancel`);
      toast.success('Cancelled');
      load();
    } catch (err) {
      toast.dismiss(); showErrorModal(err.message || 'Failed to cancel', 'Cannot cancel cash advance');
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Permanently delete this cancelled cash advance for ${item.employeeName}? This cannot be undone.`)) return;
    try {
      await api.delete(`/cash-advances/${item.id}`);
      toast.success('Cash advance deleted');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  const viewDoc = async (path) => {
    const w = window.open('', '_blank');
    const res = await api.download(serveUrl(path));
    if (!res.success) { w?.close(); return; }
    const url = URL.createObjectURL(res.data);
    if (w) w.location.href = url;
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const photoOf = Object.fromEntries((employees || []).map(e => [e.employeeId, e.photoUrl]));
  const filtered = items.filter(i => {
    const q = filters.search.trim().toLowerCase();
    if (q && !(i.employeeName || '').toLowerCase().includes(q)) return false;
    if (filters.status && i.status !== filters.status) return false;
    if (filters.type && i.advanceType !== filters.type) return false;
    if (!hitsDateRange({
      start: i.startTerm || i.dateReleased, end: i.endTerm, schedule: i.deductionSchedule || 'SPLIT',
      overrides: i.overrides || [], specialOnly: !!i.specialOnly,
      twoCutoffs: (i.deductionSchedule || 'SPLIT') === 'SPLIT' && i.advanceType !== 'RECURRING'
        && (!i.endTerm || i.endTerm <= i.startTerm) && Number(i.amortization) <= Number(i.amount),
    }, filters.from, filters.to)) return false;
    return true;
  });
  const hasFilters = Object.values(filters).some(Boolean);
  const groups = Object.values(filtered.reduce((m, i) => {
    (m[i.employeeId] = m[i.employeeId] || { id: i.employeeId, name: i.employeeName, rows: [] }).rows.push(i);
    return m;
  }, {})).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  const { pageItems, paginationProps, totalItems } =
    usePagination(groups, JSON.stringify(filters));
  const active = filtered.filter(r => r.status === 'ACTIVE');
  const sum = (k) => active.reduce((s, r) => s + Number(r[k] || 0), 0);
  const stats = [
    ['Active cash advances', active.length],
    ['Employees with advances', new Set(active.map(r => r.employeeId)).size],
    ['Total advanced', money(sum('amount'))],
    ['Outstanding balance', money(sum('remainingBalance'))],
  ];

  const amountNote = (i) => {
    const n = (i.overrides || []).length;
    if (i.specialOnly) return `open balance · ${n} special deduction${n === 1 ? '' : 's'}`;
    const sch = i.deductionSchedule || 'SPLIT';
    if (sch !== 'ONE_TIME' && i.advanceType !== 'RECURRING' && (i.endTerm > i.startTerm || Number(i.amortization) > Number(i.amount))) {
      return `${money(sch === 'SPLIT' ? Number(i.amortization) / 2 : i.amortization)} per cutoff until ${fmtShort(i.endTerm)}${n ? ` · ${n} special` : ''}`;
    }
    const per = sch === 'SPLIT'
      ? `${money(Number(i.amount || 0) / 2)} per cutoff · within 1 month`
      : sch === 'ONE_TIME'
        ? `${money(i.amount)} on ${fmtShort(i.startTerm)}`
        : `${money(i.amount)} on the ${sch === 'FIRST_CUTOFF' ? '15th' : '30th'} cutoff`;
    return `${per}${n ? ` · ${n} special` : ''}`;
  };

  return (
    <div>
      <div className="sticky top-[calc(var(--nav-h)+var(--head-h))] z-30 bg-white pb-2">
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-3 flex flex-wrap items-end gap-2">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-gray-700 mb-1">Employee</label>
            <SearchableSelect
              allLabel="All employees" allowCustom placeholder="All employees"
              searchPlaceholder="Search employee..."
              value={filters.search}
              options={[...new Set(items.map(i => i.employeeName).filter(Boolean))].sort().map(n => ({ value: n, label: n }))}
              onChange={(v) => setFilters(p => ({ ...p, search: v }))}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Status</label>
            <SearchableSelect
              allLabel="All statuses" typeable={false} value={filters.status}
              options={[{ value: 'PENDING', label: 'Pending approval' }, { value: 'ACTIVE', label: 'Active' }, { value: 'PAID', label: 'Paid' }, { value: 'CANCELLED', label: 'Cancelled' }]}
              onChange={(v) => setFilters(p => ({ ...p, status: v }))}
            />
          </div>
          {[['from', 'Start date'], ['to', 'End date']].map(([key, label]) => (
            <div key={key} className="w-40">
              <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
              <DateInput className={inputCls} value={filters[key]}
                onChange={(e) => { const value = e.target.value; setFilters(p => ({ ...p, [key]: value })); }} />
            </div>
          ))}
          {hasFilters && (
            <button type="button" onClick={() => setFilters({ search: '', status: '', type: '', from: '', to: '' })}
              className="px-3 py-2 border border-gray-300 rounded text-sm hover:bg-white">Clear</button>
          )}
          {canCreate && (
            <button onClick={openAdd}
              className="ml-auto flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded text-sm font-medium hover:bg-orange-700">
              <Plus size={16} /> Add Cash Advance
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 bg-white border border-gray-200 rounded-lg divide-x divide-gray-200 mb-3">
        {stats.map(([label, val]) => (
          <div key={label} className="px-4 py-1.5">
            <div className="text-[11px] text-black leading-tight">{label}</div>
            <div className="text-base font-normal leading-tight text-black tabular-nums">{val}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden w-full tbl-card">
        <div className="overflow-auto w-full tbl-scroll">
          <table className="w-full min-w-0 [&_th]:!px-3 [&_td]:!px-3">
            <thead className="bg-white">
              <tr>
                {['Employee', 'Purpose', 'Amount', 'Period', 'Paid', 'Balance', 'Status'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                ))}
                
              </tr>
            </thead>
            <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
              {loading ? (
                <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">
                  {hasFilters ? 'No cash advances match the filters' : 'No records'}
                </td></tr>
              ) : pageItems.map(g => {
                const open = expanded.has(g.id);
                const live = g.rows.filter(r => r.status !== 'CANCELLED');
                const total = (k) => live.reduce((s, r) => s + (r.advanceType === 'RECURRING' && k === 'remainingBalance' ? 0 : Number(r[k] || 0)), 0);
                const status = ['ACTIVE', 'PENDING', 'PAID', 'CANCELLED'].find(s => g.rows.some(r => r.status === s));
                const pending = g.rows.filter(r => r.status === 'PENDING').length;
                return (
                <React.Fragment key={g.id}>
                <tr onClick={() => toggleGroup(g.id)} aria-expanded={open} className={`cursor-pointer text-sm hover:bg-orange-50/50 ${open ? 'bg-gray-50' : ''}`}>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-3 font-semibold text-gray-900">
                      <span className={`text-gray-400 inline-block transition-transform ${open ? 'rotate-90' : ''}`}>&#9656;</span>
                      <EmployeeAvatar name={g.name} photoUrl={photoOf[g.id]} />
                      {g.name}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{g.rows.length} cash advance{g.rows.length === 1 ? '' : 's'}</td>
                  <td className="px-4 py-3 whitespace-nowrap font-semibold">{money(total('amount'))}</td>
                  <td className="px-4 py-3" />
                  <td className="px-4 py-3 whitespace-nowrap">{money(total('totalPaid'))}</td>
                  <td className="px-4 py-3 whitespace-nowrap font-semibold">{money(total('remainingBalance'))}</td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${STATUS_BADGE[status] || ''}`}>{STATUS_LABEL[status] || status}</span>
                    {pending > 0 && <div className="text-xs text-amber-700 mt-1">{pending} awaiting approval</div>}
                  </td>
                </tr>
                {open && g.rows.map(i => (
                <tr key={i.id} title="Click for actions" onClick={(e) => setPop({ x: e.clientX, y: e.clientY, item: i })} className="hover:bg-orange-50/50 cursor-pointer text-sm">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-3 font-medium text-gray-900">
                      <span className="pl-12 text-xs font-normal text-gray-500">{fmtShort(i.dateReleased || i.startTerm)}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-700" title={i.purpose}><div style={{ maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(i.purpose || '-').replace(/\s+/g, ' ')}</div></td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="font-medium text-gray-900">{money(i.amount)}</div>
                    <div className="text-xs text-gray-500">{amountNote(i)}</div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-700">
                    {i.advanceType === 'RECURRING' ? (
                      <>
                        <div>{isOpenStart(i.startTerm) ? 'Every payroll run' : fmtShort(i.startTerm)}</div>
                        <div className="text-gray-400">to {isOpen(i.endTerm) ? 'Open' : fmtShort(i.endTerm)}</div>
                      </>
                    ) : (
                      <>
                        <div>Released</div>
                        <div className="text-gray-400">{fmtShort(i.dateReleased || i.startTerm)}</div>
                        {((i.startTerm && i.startTerm !== i.dateReleased) || (i.endTerm && i.endTerm !== i.startTerm)) && (
                          <div className="text-gray-400">Deduct {fmtShort(i.startTerm)} to {fmtShort(i.endTerm)}</div>
                        )}
                      </>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{money(i.totalPaid)}</td>
                  <td className="px-4 py-3 whitespace-nowrap font-medium">
                    {i.advanceType === 'RECURRING' ? <span className="text-gray-400">—</span> : money(i.remainingBalance)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${STATUS_BADGE[i.status] || 'bg-gray-100 text-gray-700'}`}>
                      {STATUS_LABEL[i.status] || i.status}
                    </span>
                    <div className="text-xs text-gray-500 mt-1">
                      {i.approvedBy ? `Approved by ${i.approvedBy}` : i.status === 'PENDING' ? 'Awaiting approval' : ''}
                    </div>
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

      {pop && (() => {
        const i = items.find(x => x.id === pop.item.id) || pop.item;
        return (
          <ActionPopover pos={pop} lock={!!(viewFor || (showForm && editing))} onClose={() => setPop(null)}
            title={i.employeeName}
            subtitle={`${money(i.amount)}`}
            items={[
              { label: 'View details & payments', icon: Eye, keep: true, onClick: () => openView(i) },
              i.docReference && i.docReference.startsWith('contracts/') && { label: 'View document', icon: Paperclip, onClick: () => viewDoc(i.docReference) },
              canApprove && i.status === 'PENDING' && { label: 'Approve', icon: CheckCircle, onClick: () => approve(i) },
              canEdit && (i.status === 'PENDING' || i.status === 'ACTIVE') && { label: 'Edit', icon: Edit2, keep: true, onClick: () => openEdit(i) },
              canEdit && (i.status === 'ACTIVE' || i.status === 'PENDING') && { label: 'Cancel', icon: Ban, danger: true, onClick: () => cancel(i) },
              canEdit && i.status === 'CANCELLED' && { label: 'Delete', icon: Trash2, danger: true, onClick: () => remove(i) },
            ]} />
        );
      })()}

      {showForm && (
        <Modal anchor={pop ? true : undefined} title={editing ? 'Edit Cash Advance' : 'Add Cash Advance'} onClose={() => setShowForm(false)}>
          <form onSubmit={submit} className="space-y-6">
            {/* Section 1: Employee, type, amount */}
            <div>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider pb-2 mb-4 border-b border-gray-200">
                Cash Advance Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Field label="Employee" required>
                  <SearchableSelect
                    disabled={!!editing}
                    placeholder="Select employee..."
                    searchPlaceholder="Search employee..."
                    value={form.employeeId}
                    options={employees.map(e => ({ value: String(e.employeeId), label: e.fullName }))}
                    onChange={(v) => update({ employeeId: v })}
                  />
                </Field>
                {false && (<Field label="Type" required>
                  <SearchableSelect
                    typeable={false}
                    value={form.advanceType}
                    options={Object.entries(TYPE_LABEL).map(([value, label]) => ({ value, label }))}
                    onChange={(v) => update({ advanceType: v || 'ONE_TIME' })}
                  />
                </Field>)}
                <Field label="Amount" required={!special}>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      {special ? (
                        <input className={inputCls} readOnly value={money(specialTotal)} />
                      ) : (
                        <MoneyInput className={inputCls} value={form.amount} onChange={set('amount')} />
                      )}
                    </div>
                    <label className="flex items-center gap-2 text-sm text-gray-700 whitespace-nowrap">
                      <input type="checkbox" checked={special} onChange={(e) => toggleSpecial(e.target.checked)} />
                      Open balance
                    </label>
                    <span className="relative group inline-flex">
                      <button type="button" aria-label="How it is deducted" className="text-gray-400 hover:text-orange-600 focus:text-orange-600">
                        <Info size={16} />
                      </button>
                      <span role="tooltip" className="pointer-events-none absolute right-0 top-full mt-1 z-20 w-56 rounded-md bg-gray-900 px-3 py-2 text-xs text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                        {special
                          ? 'Deducted only on the special deduction dates below.'
                          : form.deductionSchedule === 'ONE_TIME'
                            ? 'Deducted in full on the deduction date.'
                            : form.deductionSchedule === 'SPLIT'
                              ? 'Split across both cutoffs. With an end date, the amount is divided up to that date.'
                              : form.endTerm
                                ? 'Divided across the cutoffs up to the end date.'
                                : `Deducted in full on the ${form.deductionSchedule === 'FIRST_CUTOFF' ? '15th' : '30th'} cutoff.`}
                      </span>
                    </span>
                  </div>
                </Field>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start mt-4">
                <Field label="Date Released" required>
                  <DateInput className={inputCls} value={form.dateReleased} onChange={set('dateReleased')} />
                </Field>
                {!special && (
                  <Field label={form.deductionSchedule === 'ONE_TIME' ? 'Deduction Date (optional)' : 'Start Date (optional)'}>
                    <DateInput className={inputCls} value={form.startTerm} onChange={set('startTerm')} />
                  </Field>
                )}
                {!special && form.deductionSchedule !== 'ONE_TIME' && (
                  <Field label="End Date">
                    <DateInput className={inputCls} value={form.endTerm} onChange={set('endTerm')} />
                  </Field>
                )}
              </div>
              {!special && (
                <p className="text-xs text-gray-500 mt-1">
                  Blank start date uses the date released. The end date follows the duration and skips 0.00 cutoffs.
                </p>
              )}
            </div>

            {/* Section 2: Repayment terms */}
            {!special && (
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider pb-2 mb-4 border-b border-gray-200">
                  Repayment Terms
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label="Deduction Schedule" required className="md:col-span-2">
                    <SearchableSelect
                      typeable={false}
                      value={form.deductionSchedule}
                      options={Object.entries(SCHEDULE_LABEL).map(([value, label]) => ({ value, label }))}
                      onChange={(v) => update({ deductionSchedule: v || 'SPLIT' })}
                    />
                  </Field>
                  {form.deductionSchedule !== 'ONE_TIME' && (
                    <>
                      <Field label={form.deductionSchedule === 'SPLIT' ? 'Duration (cutoffs)' : 'Duration (months)'} required>
                        <input type="number" min="1" step="1" className={inputCls}
                          value={form.duration} onChange={set('duration')} />
                      </Field>
                      <Field label="Monthly amortization">
                        <input className={`${inputCls} bg-gray-100`} readOnly placeholder="Auto-filled"
                          value={calc ? money(calc.monthly) : ''} />
                      </Field>
                      {form.deductionSchedule === 'SPLIT' && (
                        <Field label="Amount per cutoff">
                          <input className={`${inputCls} bg-gray-100`} readOnly placeholder="Auto-filled"
                            value={calc ? money(calc.per) : ''} />
                        </Field>
                      )}
                    </>
                  )}
                  </div>
              </div>
            )}

            {/* Section 3: Special deductions */}
            {showSpecial && (
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider pb-2 mb-2 border-b border-gray-200">
                  Special Deductions{!special && ' (optional)'}
                </h3>
                <p className="text-xs text-gray-500 mb-3">
                  {special
                    ? 'Pick the cutoff date and amount for each deduction. One per cutoff.'
                    : recurring ? 'On these cutoffs, this amount is deducted instead of the monthly amount. One per cutoff.' : 'Deduct a different amount on chosen cutoffs. Use any date inside the cutoff, e.g. 10/30/2026 for the 30th cutoff. One per cutoff.'}
                </p>
                <div className="space-y-2">
                  {form.overrides.length > 0 && (
                    <div className="hidden md:grid md:grid-cols-[11rem_9rem_1fr_9rem] gap-2 px-0.5 text-[11px] font-medium uppercase tracking-wide text-gray-400">
                      <span>Date</span><span>Amount</span><span>Remarks</span><span />
                    </div>
                  )}
                  {form.overrides.map((o, idx) => (
                    <div key={idx} className="grid grid-cols-2 md:grid-cols-[11rem_9rem_1fr_9rem] items-center gap-2">
                      <DateInput className={inputCls} value={o.date} disabled={lockedLine(o)}
                        onChange={(e) => setLine(idx, { date: e.target.value })} />
                      <MoneyInput className={inputCls} value={o.amount} placeholder="Amount" disabled={lockedLine(o)}
                        onChange={(e) => setLine(idx, { amount: e.target.value })} />
                      <input type="text" maxLength={200} className={`${inputCls} col-span-2 md:col-span-1`}
                        placeholder="Remarks (optional)" value={o.remarks || ''} disabled={lockedLine(o)}
                        onChange={(e) => setLine(idx, { remarks: e.target.value })} />
                      {dateLocked(o) ? (
                        <span className="col-span-2 md:col-span-1 justify-self-end text-xs text-gray-400 whitespace-nowrap">Payroll approved/paid</span>
                      ) : (
                        <button type="button" onClick={() => removeLine(idx)} title="Remove"
                          className="col-span-2 md:col-span-1 justify-self-end p-2 text-red-600 hover:bg-red-50 rounded"><Trash2 size={16} /></button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between mt-3">
                  <button type="button" onClick={addLine}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-gray-300 rounded text-sm hover:bg-gray-100">
                    <Plus size={14} /> {special ? 'Add special deduction' : 'Add cutoff'}
                  </button>
                  {special && (
                    <span className="text-sm text-gray-700">Total: <b>{money(specialTotal)}</b></span>
                  )}
                </div>
              </div>
            )}

            

            {/* Last fields: Purpose, then Document at the very bottom */}
            <div className="space-y-4">
              <Field label="Purpose" required>
                <textarea rows={3} className={inputCls} value={form.purpose} onChange={set('purpose')}
                  placeholder="e.g. medical, tuition, emergency" />
              </Field>
              <Field label="Document (optional)">
                <input type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" className={inputCls}
                  onChange={(e) => setFile(e.target.files?.[0] || null)} />
                <p className="text-xs text-gray-500 mt-1">PDF, Word or image. Also saved under the employee's Documents.</p>
              </Field>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
              <button type="button" onClick={() => setShowForm(false)}
                className="px-4 py-2 border border-gray-300 rounded text-sm hover:bg-white">Cancel</button>
              <button type="submit" disabled={saving}
                className="px-5 py-2 bg-orange-600 text-white rounded text-sm font-medium hover:bg-orange-700 disabled:opacity-50">
                {saving ? 'Saving...' : editing ? 'Update Cash Advance' : 'Create Cash Advance'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {viewFor && (() => {
        const v = items.find(x => x.id === viewFor.id) || viewFor;
        return (
          <Modal anchor={pop ? true : undefined} title="Cash Advance Details" subtitle={`${v.employeeName}`} onClose={() => setViewFor(null)}>
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 sm:divide-x divide-gray-200 border-y border-gray-200 py-4">
                <div className="sm:pr-6"><div className="text-sm text-gray-500">Amount</div><div className="text-2xl font-semibold mt-1">{money(v.amount)}</div></div>
                <div className="sm:px-6"><div className="text-sm text-gray-500">Total Paid</div><div className="text-2xl font-semibold mt-1">{money(v.totalPaid)}</div></div>
                <div className="sm:pl-6"><div className="text-sm text-gray-500">Balance</div><div className="text-2xl font-semibold mt-1">{v.advanceType === 'RECURRING' ? '—' : money(v.remainingBalance)}</div></div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 bg-white rounded-xl p-5 border border-gray-100">
                <Detail label="Purpose"><span className="whitespace-pre-line">{v.purpose}</span></Detail>
                <Detail label="Status">{v.status}</Detail>
                {v.advanceType === 'RECURRING' ? (
                  <>
                    <Detail label="Start Date">{isOpenStart(v.startTerm) ? 'None (every payroll run)' : fmtDate(v.startTerm)}</Detail>
                    <Detail label="End Date">{isOpen(v.endTerm) ? 'Open' : fmtDate(v.endTerm)}</Detail>
                  </>
                ) : (
                  <>
                    <Detail label="Date Released">{fmtDate(v.dateReleased || v.startTerm)}</Detail>
                    <Detail label="Deduction Start">{fmtDate(v.startTerm)}</Detail>
                    <Detail label="Deduction End">{fmtDate(v.endTerm)}</Detail>
                  </>
                )}
                <Detail label="Deduction">
                  {v.specialOnly ? 'Special deductions only (open balance)' : money(v.amortization)}
                </Detail>
                {!v.specialOnly && (
                  <Detail label="Deduction Schedule">{SCHEDULE_LABEL[v.deductionSchedule || 'SPLIT']}</Detail>
                )}
                <Detail label="Approved By">{v.approvedBy}</Detail>
                <Detail label="Document">
                  {v.docReference && v.docReference.startsWith('contracts/')
                    ? <button onClick={() => viewDoc(v.docReference)} className="inline-flex items-center gap-1 text-orange-600 hover:underline"><Paperclip size={14} /> View document</button>
                    : v.docReference}
                </Detail>
              </div>

              {(v.overrides || []).length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">Special Deductions</h3>
                  <div className="border border-gray-200 rounded-xl overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-white border-b border-gray-200">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                          <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Amount</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
                        {v.overrides.map((o, idx) => (
                          <tr key={idx}>
                            <td className="px-4 py-2">{fmtDate(o.date)}</td>
                            <td className="px-4 py-2 text-right">{money(o.amount)}</td>
                            <td className="px-4 py-2 text-gray-600">{o.remarks || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2 flex items-center gap-2"><Wallet size={14} /> Payment History</h3>
                <div className="border border-gray-200 rounded-xl overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-white border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Pay Period</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Amount Paid</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Balance After</th>
                      </tr>
                    </thead>
                    <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
                      {payments.length === 0 ? (
                        <tr><td colSpan="3" className="px-4 py-6 text-center text-gray-500">No payments yet.</td></tr>
                      ) : payments.map(p => (
                        <tr key={p.id}>
                          <td className="px-4 py-2">{fmtDate(p.payPeriod)}</td>
                          <td className="px-4 py-2 text-right">{money(p.amountPaid)}</td>
                          <td className="px-4 py-2 text-right text-gray-600">{v.advanceType === 'RECURRING' ? '—' : money(p.remainingBalance)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-gray-500 mt-2">Payments are recorded automatically when a payroll run is approved.</p>
              </div>
              <div className="flex justify-end pt-2 border-t">
                {canEdit && (v.status === 'PENDING' || v.status === 'ACTIVE') && (
                  <button onClick={() => { setViewFor(null); openEdit(v); }} className="mr-2 px-4 py-2 bg-orange-600 text-white rounded text-sm hover:bg-orange-700">Edit</button>
                )}
                <button onClick={() => setViewFor(null)} className="px-4 py-2 border border-gray-300 rounded text-sm hover:bg-white">Close</button>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
};

export default CashAdvanceTab;
// payroll-lock-patch
