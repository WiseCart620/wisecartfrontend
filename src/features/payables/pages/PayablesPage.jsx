import React, { useState, useEffect, useMemo } from 'react';
import { Navigate } from 'react-router-dom';
import toast, { Toaster } from 'react-hot-toast';
import { Plus, Edit2, Trash2, CheckCircle, Search, History, Paperclip } from 'lucide-react';
import { api } from '../../../services/api';
import { useAuth, can } from '../../../context/AuthContext';
import { inputCls, Field, Modal, MoneyInput, money } from '../../payroll/components/Shared';
import PageShell from '../../payroll/components/PageShell';
import Pagination from '../../../shared/components/Pagination';
import usePagination from '../../payroll/hooks/usePagination';
import { refreshPayablesDue } from '../../../shared/hooks/usePayablesDue';
import DateInput from '../../../shared/components/DateInput';

const FREQ = { MONTHLY: 'Every month', QUARTERLY: 'Every quarter', YEARLY: 'Every year', ONE_TIME: 'One time' };
const EMPTY = {
  payableName: '', frequency: 'MONTHLY', nextDueDate: '', lastDayOfMonth: false,
  amount: '', remindDaysBefore: '5', payVia: '', notes: '', active: true,
  dueRule: 'DAY', endDate: '', dueNote: '', amountNote: '',
};
const STATUS = {
  OVERDUE: ['Overdue', 'bg-red-100 text-red-700'],
  DUE_TODAY: ['Due today', 'bg-orange-100 text-orange-800'],
  DUE_SOON: ['Due soon', 'bg-amber-100 text-amber-800'],
  UPCOMING: ['Upcoming', 'bg-gray-100 text-gray-600'],
  INACTIVE: ['Inactive', 'bg-gray-100 text-gray-400'],
};
const FILTERS = [['ALL', 'All'], ['ATTENTION', 'Needs attention'], ['UPCOMING', 'Upcoming'], ['INACTIVE', 'Inactive']];

const fmtDate = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '-');
const daysText = (p) => (p.daysLeft < 0 ? `${-p.daysLeft} day(s) overdue` : p.daysLeft === 0 ? 'Today' : `in ${p.daysLeft} day(s)`);

const PayablesInner = () => {
  const { user } = useAuth();
  const canCreate = can(user, 'payables', 'create');
  const canEdit = can(user, 'payables', 'edit');
  const canDelete = can(user, 'payables', 'delete');
  const canPay = can(user, 'payables', 'pay');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [payFor, setPayFor] = useState(null);
  const [payForm, setPayForm] = useState({ amountPaid: '', paidDate: '', note: '', file: null });
  const [paying, setPaying] = useState(false);
  const [histFor, setHistFor] = useState(null);
  const [history, setHistory] = useState(null);

  const load = async () => {
    try {
      const r = await api.get('/payables');
      setItems(r.success ? (r.data || []) : []);
    } catch (e) {
      toast.error('Failed to load payables');
    } finally {
      setLoading(false);
    }
    refreshPayablesDue();
  };
  useEffect(() => { load(); }, []);

  const attention = (p) => ['OVERDUE', 'DUE_TODAY', 'DUE_SOON'].includes(p.status);
  const visible = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter(p =>
      (filter === 'ALL' || (filter === 'ATTENTION' && attention(p)) || (filter === 'UPCOMING' && p.status === 'UPCOMING') || (filter === 'INACTIVE' && p.status === 'INACTIVE')) &&
      (!s || `${p.payableName} ${p.payVia || ''} ${p.notes || ''}`.toLowerCase().includes(s)));
  }, [items, q, filter]);
  const { pageItems, paginationProps, totalItems } = usePagination(visible, `${q}|${filter}`);

  const overdue = items.filter(p => p.status === 'OVERDUE').length;
  const soon = items.filter(p => p.status === 'DUE_TODAY' || p.status === 'DUE_SOON').length;
  const active = items.filter(p => p.status !== 'INACTIVE').length;

  const openNew = () => { setEditing(null); setForm(EMPTY); setShow(true); };
  const startEdit = (p) => {
    setEditing(p);
    setForm({
      payableName: p.payableName, frequency: p.frequency, nextDueDate: p.nextDueDate || '',
      dueRule: p.dueRule || (p.lastDayOfMonth ? 'LAST_DAY' : 'DAY'), endDate: p.endDate || '',
      dueNote: p.dueNote || '', amountNote: p.amountNote || '', amount: p.amount ?? '', remindDaysBefore: String(p.remindDaysBefore ?? 5),
      payVia: p.payVia || '', notes: p.notes || '', active: p.active !== false,
    });
    setShow(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.payableName.trim()) { toast.error('Payable name is required'); return; }
    if (!form.nextDueDate) { toast.error('Next due date is required'); return; }
    const payload = {
      payableName: form.payableName.trim(),
      frequency: form.frequency,
      nextDueDate: form.nextDueDate,
      lastDayOfMonth: form.frequency !== 'ONE_TIME' && form.dueRule === 'LAST_DAY',
      dueRule: form.frequency === 'ONE_TIME' ? 'DAY' : form.dueRule,
      endDate: form.endDate || null,
      dueNote: form.dueNote,
      amountNote: form.amountNote,
      amount: form.amount === '' ? null : Number(form.amount),
      remindDaysBefore: form.remindDaysBefore === '' ? 5 : Number(form.remindDaysBefore),
      payVia: form.payVia,
      notes: form.notes,
      active: !!form.active,
    };
    try {
      if (editing) await api.put(`/payables/${editing.id}`, payload);
      else await api.post('/payables', payload);
      toast.success('Saved');
      setShow(false);
      setEditing(null);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to save');
    }
  };

  const todayStr = () => new Date().toLocaleDateString('en-CA');

  const openPay = (p) => {
    setPayFor(p);
    setPayForm({ amountPaid: p.amount ?? '', paidDate: todayStr(), note: '', file: null });
  };

  const submitPay = async (e) => {
    e.preventDefault();
    setPaying(true);
    try {
      const fd = new FormData();
      if (payForm.amountPaid !== '' && payForm.amountPaid != null) fd.append('amountPaid', payForm.amountPaid);
      if (payForm.paidDate) fd.append('paidDate', payForm.paidDate);
      if (payForm.note.trim()) fd.append('note', payForm.note.trim());
      if (payForm.file) fd.append('file', payForm.file);
      const r = await api.upload(`/payables/${payFor.id}/pay`, fd);
      const d = r?.data;
      toast.success(d?.active === false ? 'Marked as paid' : `Paid. Next due ${fmtDate(d?.nextDueDate)}`);
      setPayFor(null);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to save payment');
    } finally {
      setPaying(false);
    }
  };

  const openHistory = async (p) => {
    setHistFor(p || 'all');
    setHistory(null);
    try {
      const r = await api.get(`/payables/payments${p ? `?payableId=${p.id}` : ''}`);
      setHistory(r.success ? (r.data || []) : []);
    } catch (err) {
      setHistory([]);
      toast.error('Failed to load history');
    }
  };

  const openProof = async (h) => {
    const res = await api.download(`/payables/payments/${h.id}/proof`);
    if (!res || !res.success) { toast.error('Could not open the file'); return; }
    const url = URL.createObjectURL(res.data);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.payableName}"?`)) return;
    try {
      await api.delete(`/payables/${p.id}`);
      toast.success('Deleted');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  return (
    <PageShell title="Payables & Due Dates" subtitle="Bills and recurring payments. Items near their due date show in Alerts and the sidebar counter"
      action={canCreate && (
        <button onClick={openNew} className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 text-sm">
          <Plus size={18} /> Add Payable
        </button>
      )}>
      <Toaster position="top-right" />

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
        <div className="bg-white rounded-xl shadow-sm p-4"><div className="text-xs text-gray-500 uppercase tracking-wide">Overdue</div><div className="text-xl font-bold text-red-600 mt-1">{overdue}</div></div>
        <div className="bg-white rounded-xl shadow-sm p-4"><div className="text-xs text-gray-500 uppercase tracking-wide">Due today / soon</div><div className="text-xl font-bold text-orange-600 mt-1">{soon}</div></div>
        <div className="bg-white rounded-xl shadow-sm p-4"><div className="text-xs text-gray-500 uppercase tracking-wide">Active payables</div><div className="text-xl font-bold text-gray-900 mt-1">{active}</div></div>
      </div>

      <div className="bg-white border border-gray-200 shadow-sm rounded-xl p-3 mb-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => openHistory(null)}
          className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded text-sm text-gray-700 hover:bg-gray-50">
          <History size={16} /> Payment History
        </button>
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className={`${inputCls} pl-9`} placeholder="Search payable, pay via, notes..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-1">
          {FILTERS.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setFilter(k)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border ${filter === k ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-gray-600 border-gray-300'}`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden w-full tbl-card mb-4">
        <div className="overflow-auto w-full tbl-scroll">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-white">
              <tr>
                {['Payable', 'Frequency', 'Next due', 'Status', 'Amount', 'Pay via / notes', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
              {loading ? (
                <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              ) : visible.length === 0 ? (
                <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">No payables found</td></tr>
              ) : pageItems.map(p => {
                const [label, cls] = STATUS[p.status] || STATUS.UPCOMING;
                return (
                  <tr key={p.id} className={p.status === 'INACTIVE' ? 'text-gray-400' : ''}>
                    <td className="px-4 py-3 font-medium text-gray-900">{p.payableName}</td>
                    <td className="px-4 py-3">{FREQ[p.frequency] || p.frequency}{p.dueRule === 'LAST_FRIDAY' ? ' (last Friday)' : p.lastDayOfMonth ? ' (last day)' : ''}
                      {p.endDate && <div className="text-xs text-gray-500">until {fmtDate(p.endDate)}</div>}</td>
                    <td className="px-4 py-3">
                      <div>{fmtDate(p.nextDueDate)}</div>
                      {p.status !== 'INACTIVE' && <div className="text-xs text-gray-500">{daysText(p)}</div>}
                      {p.dueNote && <div className="text-xs text-gray-500">{p.dueNote}</div>}
                    </td>
                    <td className="px-4 py-3"><span className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold ${cls}`}>{label}</span></td>
                    <td className="px-4 py-3 tabular-nums">{p.amount == null ? 'Varies' : money(p.amount)}{p.amountNote && <div className="text-xs text-gray-500">{p.amountNote}</div>}</td>
                    <td className="px-4 py-3 max-w-[280px]">
                      <div className="truncate" title={p.payVia || ''}>{p.payVia || '-'}</div>
                      {p.notes && <div className="text-xs text-gray-500 truncate" title={p.notes}>{p.notes}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1">
                        {canPay && p.status !== 'INACTIVE' && (
                          <button onClick={() => openPay(p)} title="Mark paid" className="p-2 text-green-600 hover:bg-green-50 rounded"><CheckCircle size={16} /></button>
                        )}
                        <button onClick={() => openHistory(p)} title="Payment history" className="p-2 text-gray-600 hover:bg-gray-100 rounded"><History size={16} /></button>
                        {canEdit && <button onClick={() => startEdit(p)} title="Edit" className="p-2 text-orange-600 hover:bg-orange-50 rounded"><Edit2 size={16} /></button>}
                        {canDelete && <button onClick={() => remove(p)} title="Delete" className="p-2 text-red-600 hover:bg-red-50 rounded"><Trash2 size={16} /></button>}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {totalItems > 0 && <Pagination {...paginationProps} />}
      </div>

      {payFor && (
        <Modal title={`Mark "${payFor.payableName}" as paid`} onClose={() => setPayFor(null)} maxW="max-w-lg">
          <form onSubmit={submitPay} className="grid grid-cols-1 gap-4">
            <p className="text-xs text-gray-500">
              Due {fmtDate(payFor.nextDueDate)}.{payFor.frequency === 'ONE_TIME' ? '' : ' After saving, the due date moves to the next period.'}
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Amount paid">
                <MoneyInput className={inputCls} value={payForm.amountPaid} placeholder="Amount"
                  onChange={(e) => setPayForm(p => ({ ...p, amountPaid: e.target.value }))} />
              </Field>
              <Field label="Date paid" required>
                <DateInput className={inputCls} value={payForm.paidDate}
                  onChange={(e) => setPayForm(p => ({ ...p, paidDate: e.target.value }))} />
              </Field>
            </div>
            <Field label="Proof of payment (photo / PDF, optional)">
              <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" className={inputCls}
                onChange={(e) => setPayForm(p => ({ ...p, file: e.target.files?.[0] || null }))} />
            </Field>
            <Field label="Notes">
              <textarea rows={2} className={inputCls} value={payForm.note}
                onChange={(e) => setPayForm(p => ({ ...p, note: e.target.value }))} />
            </Field>
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button type="button" onClick={() => setPayFor(null)} className="px-4 py-2 border border-gray-300 rounded text-sm">Cancel</button>
              <button type="submit" disabled={paying} className="px-4 py-2 bg-green-600 text-white rounded text-sm hover:bg-green-700 disabled:opacity-50">
                {paying ? 'Saving...' : 'Save payment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {histFor && (
        <Modal title={histFor === 'all' ? 'Payment History' : `Payment history: ${histFor.payableName}`} onClose={() => setHistFor(null)} maxW="max-w-4xl">
          <div className="overflow-auto">
            <table className="w-full text-sm min-w-[640px]">
              <thead>
                <tr>
                  {[...(histFor === 'all' ? ['Payable'] : []), 'Due date', 'Paid date', 'Amount', 'Paid by', 'Notes', 'Proof'].map(h => (
                    <th key={h} className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
                {history === null ? (
                  <tr><td colSpan="7" className="px-3 py-8 text-center text-gray-500">Loading...</td></tr>
                ) : history.length === 0 ? (
                  <tr><td colSpan="7" className="px-3 py-8 text-center text-gray-500">No payments recorded yet</td></tr>
                ) : history.map(h => (
                  <tr key={h.id}>
                    {histFor === 'all' && <td className="px-3 py-2 font-medium text-gray-900">{h.payableName}</td>}
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(h.dueDate)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{fmtDate(h.paidDate)}</td>
                    <td className="px-3 py-2 tabular-nums whitespace-nowrap">{h.amountPaid == null ? '-' : money(h.amountPaid)}</td>
                    <td className="px-3 py-2 text-gray-600">{h.paidBy || '-'}</td>
                    <td className="px-3 py-2 text-gray-600 max-w-[220px] whitespace-pre-wrap break-words">{h.note || '-'}</td>
                    <td className="px-3 py-2">
                      {h.hasProof ? (
                        <button type="button" onClick={() => openProof(h)} className="inline-flex items-center gap-1 text-orange-600 hover:underline text-xs">
                          <Paperclip size={12} /> View
                        </button>
                      ) : <span className="text-gray-400">-</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex justify-end pt-3 mt-3 border-t">
            <button type="button" onClick={() => setHistFor(null)} className="px-4 py-2 border border-gray-300 rounded text-sm">Close</button>
          </div>
        </Modal>
      )}

      {show && (
        <Modal title={editing ? `Edit "${editing.payableName}"` : 'New Payable'} onClose={() => setShow(false)} maxW="max-w-lg">
          <form onSubmit={submit} className="grid grid-cols-1 gap-4">
            <Field label="Payable" required>
              <input className={inputCls} value={form.payableName} placeholder="e.g. PLDT (Main Office)"
                onChange={(e) => setForm(p => ({ ...p, payableName: e.target.value }))} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Frequency" required>
                <select className={inputCls} value={form.frequency} onChange={(e) => setForm(p => ({ ...p, frequency: e.target.value }))}>
                  {Object.entries(FREQ).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                </select>
              </Field>
              <Field label="Next due date" required>
                <DateInput className={inputCls} value={form.nextDueDate}
                  onChange={(e) => setForm(p => ({ ...p, nextDueDate: e.target.value }))} />
              </Field>
            </div>
            {form.frequency !== 'ONE_TIME' && (
              <div className="grid grid-cols-2 gap-4">
                <Field label="Due rule">
                  <select className={inputCls} value={form.dueRule} onChange={(e) => setForm(p => ({ ...p, dueRule: e.target.value }))}>
                    <option value="DAY">Same day each period (from the date above)</option>
                    <option value="LAST_DAY">Last day of the month</option>
                    <option value="LAST_FRIDAY">Last Friday of the month</option>
                  </select>
                </Field>
                <Field label="Until (optional)">
                  <DateInput className={inputCls} value={form.endDate}
                    onChange={(e) => setForm(p => ({ ...p, endDate: e.target.value }))} />
                </Field>
              </div>
            )}
            <Field label="Due description (optional)">
              <input className={inputCls} value={form.dueNote} placeholder="e.g. On/before 5th, Within 10 days after invoice received"
                onChange={(e) => setForm(p => ({ ...p, dueNote: e.target.value }))} />
            </Field>            <div className="grid grid-cols-2 gap-4">
              <Field label="Amount (blank = varies)">
                <MoneyInput className={inputCls} value={form.amount} placeholder="Varies"
                  onChange={(e) => setForm(p => ({ ...p, amount: e.target.value }))} />
              </Field>
              <Field label="Remind me (days before)">
                <input type="number" min="0" max="90" className={inputCls} value={form.remindDaysBefore}
                  onChange={(e) => setForm(p => ({ ...p, remindDaysBefore: e.target.value }))} />
              </Field>
            </div>
            <Field label="Amount note (optional)">
              <input className={inputCls} value={form.amountNote} placeholder="e.g. + varies"
                onChange={(e) => setForm(p => ({ ...p, amountNote: e.target.value }))} />
            </Field>
            <Field label="Pay via">
              <input className={inputCls} value={form.payVia} placeholder="e.g. UBP bills payment, BDO check (auto debit)"
                onChange={(e) => setForm(p => ({ ...p, payVia: e.target.value }))} />
            </Field>
            <Field label="Notes">
              <textarea rows={2} className={inputCls} value={form.notes}
                onChange={(e) => setForm(p => ({ ...p, notes: e.target.value }))} />
            </Field>
            {editing && (
              <label className="flex items-center gap-2 text-sm text-gray-700">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm(p => ({ ...p, active: e.target.checked }))} />
                Active (untick to stop reminders)
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t">
              <button type="button" onClick={() => setShow(false)} className="px-4 py-2 border border-gray-300 rounded text-sm">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-orange-600 text-white rounded text-sm hover:bg-orange-700">{editing ? 'Update' : 'Add'}</button>
            </div>
          </form>
        </Modal>
      )}
    </PageShell>
  );
};

const PayablesPage = () => {
  const { user } = useAuth();
  if (!can(user, 'payables', 'view')) return <Navigate to="/welcome" replace />;
  return <PayablesInner />;
};

export default PayablesPage;