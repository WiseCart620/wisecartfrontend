import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { inputCls, money, today, Field, Modal, MoneyInput } from './Shared';
import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Edit2, Trash2, Search, History } from 'lucide-react';
import HmoHistoryModal from './HmoHistoryModal';
import Pagination from '../../../shared/components/Pagination';
import usePagination from '../hooks/usePagination';
import SearchableSelect from './SearchableSelect';
import DateInput from '../../../shared/components/DateInput';

const EMPTY = { employeeId: '', hmoProvider: '', planType: '', employeeShare: '', employerShare: '', effectiveDate: today(), endDate: '', overrides: [] };

const ymd = (d) => String(d || '').slice(0, 10);
// employee can have an HMO starting on `date`: already hired, and not separated before it
const eligibleOn = (e, date) => {
  const hired = ymd(e.hireDate);
  if (hired && date && String(date) < hired) return false;
  if (e.status === 'ACTIVE') return true;
  const off = ymd(e.inactiveDate);
  return !off || !date || String(date) <= off;
};

const HmoTab = ({ employees, canCreate, canEdit, canDelete }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [show, setShow] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [q, setQ] = useState('');
  const [historyOf, setHistoryOf] = useState(null);
  const [allEmps, setAllEmps] = useState(null);
  useEffect(() => {
    api.get('/employees').then(r => { if (r.success) setAllEmps(r.data || []); }).catch(() => { });
  }, []);
  const empOptions = (allEmps || employees || [])
    .filter(e => eligibleOn(e, form.effectiveDate) || String(e.employeeId) === String(form.employeeId))
    .map(e => ({ value: String(e.employeeId), label: e.fullName }));

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return items.filter(h => !s
      || (h.employeeName || '').toLowerCase().includes(s)
      || (h.hmoProvider || '').toLowerCase().includes(s));
  }, [items, q]);
  const { pageItems, paginationProps, totalItems } = usePagination(filtered, q);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/hmo');
      setItems(res.success ? res.data || [] : []);
    } catch (e) {
      toast.error('Failed to load HMO records');
    } finally {
      setLoading(false);
    }
  };

  const set = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));
  const setOv = (i, k, v) => setForm(p => ({ ...p, overrides: (p.overrides || []).map((x, j) => (j === i ? { ...x, [k]: v } : x)) }));
  const premium =(Number(form.employeeShare) || 0) + (Number(form.employerShare) || 0);

  const openCreate = () => { setEditing(null); setForm(EMPTY); setShow(true); };
  const openEdit = (h) => {
    setEditing(h);
    setForm({
      employeeId: h.employeeId, hmoProvider: h.hmoProvider, planType: h.planType || '',
      employeeShare: h.employeeShare ?? '', employerShare: h.employerShare ?? '',
      effectiveDate: h.effectiveDate || today(), endDate: h.endDate || '', overrides: (h.overrides || []).map(o => ({ date: o.date, amount: o.amount, remarks: o.remarks || '' })),
    });
    setShow(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!form.employeeId || !form.hmoProvider.trim()) { toast.error('Employee and provider are required'); return; }
    if ((form.overrides || []).some(o => !o.date || o.amount === '' || o.amount == null)) { toast.error('Each special deduction needs a date and an amount'); return; }
    const payload = {
      employeeId: Number(form.employeeId),
      hmoProvider: form.hmoProvider,
      planType: form.planType || null,
      employeeShare: Number(form.employeeShare) || 0,
      employerShare: Number(form.employerShare) || 0,
      monthlyPremium: premium,
      effectiveDate: form.effectiveDate || null,
      endDate: form.endDate || null, overrides: (form.overrides || []).map(o => ({ date: o.date, amount: Number(o.amount), remarks: null })),
    };
    try {
      if (editing) await api.put(`/hmo/${editing.hmoId}`, payload);
      else await api.post('/hmo', payload);
      toast.success('Saved');
      setShow(false);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to save');
    }
  };

  const remove = async (h) => {
    if (!window.confirm(`Delete HMO record for ${h.employeeName}?`)) return;
    try {
      await api.delete(`/hmo/${h.hmoId}`);
      toast.success('Deleted');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to delete');
    }
  };

  return (
    <div>
      <div className="sticky top-[calc(var(--nav-h)+var(--head-h))] z-30 bg-white pb-2 flex items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input className={inputCls + ' !pl-9'} placeholder="Search employee or provider..."
            value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {canCreate && (
          <button onClick={openCreate}
            className="ml-auto flex items-center gap-2 px-4 py-2.5 bg-orange-600 text-white rounded text-sm font-medium hover:bg-orange-700">
            <Plus size={16} /> Add HMO
          </button>
        )}
      </div>
      <div className="bg-white rounded-xl shadow-sm overflow-hidden w-full tbl-card">
        <div className="overflow-auto w-full tbl-scroll">
          <table className="w-full min-w-[1000px]">
            <thead className="bg-white">
              <tr>
                {['Employee', 'Provider / Plan', 'Premium', 'Employee Share', 'Employer Share', 'Coverage', 'Status'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
              {loading ? (
                <tr><td colSpan="8" className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan="8" className="px-4 py-8 text-center text-gray-500">No HMO records</td></tr>
              ) : pageItems.map(h => (
                <tr key={h.hmoId} className="hover:bg-white text-sm">
                  <td className="px-4 py-3 font-medium text-gray-900">{h.employeeName}</td>
                  <td className="px-4 py-3"><div>{h.hmoProvider}</div><div className="text-xs text-gray-500">{h.planType || ''}</div>{(h.overrides || []).map(o => <div key={o.date} className="text-xs text-orange-600">Special: {money(o.amount)} on {o.date}</div>)}</td>
                  <td className="px-4 py-3">{money(h.monthlyPremium)}</td>
                  <td className="px-4 py-3">{money(h.employeeShare)}</td>
                  <td className="px-4 py-3">{money(h.employerShare)}</td>
                  <td className="px-4 py-3 text-xs text-gray-600">{h.effectiveDate} → {h.endDate || 'ongoing'}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${h.active ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>{h.active ? 'Active' : 'Ended / Upcoming'}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setHistoryOf(h)} title="Payment history" className="p-2 text-gray-600 hover:bg-gray-100 rounded"><History size={17} /></button>{canEdit && <button onClick={() => openEdit(h)} className="p-2 text-orange-600 hover:bg-orange-50 rounded"><Edit2 size={17} /></button>}
                      {canDelete && <button onClick={() => remove(h)} className="p-2 text-red-600 hover:bg-red-50 rounded"><Trash2 size={17} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && totalItems > 0 && <Pagination {...paginationProps} />}
      </div>

      {historyOf && <HmoHistoryModal hmo={historyOf} onClose={() => setHistoryOf(null)} />}

      {show && (
        <Modal title={editing ? 'Edit HMO' : 'Add HMO'} onClose={() => setShow(false)}>
          <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Employee" required className="md:col-span-2">
              <SearchableSelect
                placeholder="Select employee..." searchPlaceholder="Search employee..."
                value={String(form.employeeId || '')}
                options={empOptions}
                disabled={!!editing}
                onChange={(v) => setForm(p => ({ ...p, employeeId: v }))} />
            </Field>
            <Field label="Provider" required><input className={inputCls} value={form.hmoProvider} onChange={set('hmoProvider')} /></Field>
            <Field label="Plan Type"><input className={inputCls} value={form.planType} onChange={set('planType')} /></Field>
            <Field label="Employee Share"><MoneyInput className={inputCls} value={form.employeeShare} onChange={set('employeeShare')} /></Field>
            <Field label="Employer Share"><MoneyInput className={inputCls} value={form.employerShare} onChange={set('employerShare')} /></Field>
            <div className="md:col-span-2 text-sm text-gray-600">Monthly premium: <span className="font-semibold">{money(premium)}</span></div>
            <Field label="Effective Date"><DateInput className={inputCls} value={form.effectiveDate} onChange={set('effectiveDate')} /></Field>
            <Field label="End Date"><DateInput className={inputCls} value={form.endDate} onChange={set('endDate')} /></Field>
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-gray-700">Special deductions (one per cutoff, replaces the normal employee share)</span>
                <button type="button" className="text-xs text-orange-600 hover:underline"
                  onClick={() => setForm(p => ({ ...p, overrides: [...(p.overrides || []), { date: '', amount: '', remarks: '' }] }))}>+ Add special deduction</button>
              </div>
              {(form.overrides || []).map((o, i) => (
                <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 mb-2 items-center">
                  <DateInput className={inputCls} value={o.date} onChange={(e) => setOv(i, 'date', e.target.value)} />
                  <MoneyInput className={inputCls} value={o.amount} onChange={(e) => setOv(i, 'amount', e.target.value)} />
                  <button type="button" title="Remove" className="p-2 text-red-600 hover:bg-red-50 rounded"
                    onClick={() => setForm(p => ({ ...p, overrides: p.overrides.filter((_, j) => j !== i) }))}>
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            
            <div className="md:col-span-2 flex justify-end gap-2 pt-2 border-t">
              <button type="button" onClick={() => setShow(false)} className="px-4 py-2 border border-gray-300 rounded text-sm">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-orange-600 text-white rounded text-sm hover:bg-orange-700">{editing ? 'Save' : 'Create'}</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default HmoTab;