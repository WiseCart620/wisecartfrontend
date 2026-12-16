import React, { useState, useEffect, useMemo } from 'react';
import { Trash2, Edit2, Ban, ChevronRight, ChevronDown, Search, X, Plus, CheckCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { inputCls, Field, money, today, MoneyInput, Modal } from './Shared';
import SearchableSelect from './SearchableSelect';
import { useAuth, can } from '../../../context/AuthContext';
import Pagination from '../../../shared/components/Pagination';
import usePagination from '../hooks/usePagination';
import EmployeeCell, { useEmployeeDirectory, fullNameOf } from './EmployeeCell';
import DateInput from '../../../shared/components/DateInput';

const STATUS_STYLE = {
  PENDING: 'bg-yellow-100 text-yellow-800',
  RESERVED: 'bg-sky-100 text-sky-800',
  APPROVED: 'bg-green-100 text-green-800',
  CANCELLED: 'bg-gray-100 text-gray-600',
};

const inactiveDateOf = (e) => String(e.inactiveDate || e.inactiveSince || e.inactive_date || '').slice(0, 10);
const eligibleOn = (e, date) => {
  if (e.status === 'ACTIVE') return true;
  const d = inactiveDateOf(e);
  return !d || String(date) <= d;
};

const ReimbursementTab = ({ employees, canEdit }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ employeeId: '', amount: '', reimbursementDate: today(), reason: '' });

  // filter + expand state
  const [search, setSearch] = useState('');
  const [selectedName, setSelectedName] = useState('');
  const [open, setOpen] = useState(false);
  const [expandedKey, setExpandedKey] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const dir = useEmployeeDirectory();
  const { user } = useAuth();
  const canApprove = can(user, 'payroll', 'approve');
  const [allEmps, setAllEmps] = useState(null);
  useEffect(() => {
    api.get('/employees').then(r => { if (r.success) setAllEmps(r.data || []); }).catch(() => { });
  }, []);
  const empOptions = (allEmps || employees || [])
    .filter(e => eligibleOn(e, form.reimbursementDate) || String(e.employeeId) === String(form.employeeId))
    .map(e => ({ value: String(e.employeeId), label: fullNameOf(e) }));

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get('/payroll/reimbursements');
      setRows(r.success ? r.data || [] : []);
    } catch (e) {
      showErr('Failed to load reimbursements');
    } finally {
      setLoading(false);
    }
  };

  const add = async (e) => {
    e.preventDefault();
    if (!form.employeeId || !form.amount || !form.reimbursementDate) {
      showErr('Employee, amount and date are required'); return;
    }
    try {
      await (editingId ? (b) => api.put(`/payroll/reimbursements/${editingId}`, b) : (b) => api.post('/payroll/reimbursements', b))({
        employeeId: Number(form.employeeId),
        amount: Number(form.amount),
        reimbursementDate: form.reimbursementDate,
        reason: form.reason || null,
      });
      toast.success(editingId ? 'Reimbursement updated' : 'Reimbursement added');
      setForm(p => ({ ...p, amount: '', reason: '' })); setEditingId(null);
      setShowAdd(false);
      load();
    } catch (err) {
      showErr(err.message || 'Failed to add');
    }
  };

  const startEdit = (r) => {
    if (r.status === 'RESERVED' && !window.confirm('This reimbursement is already on a payslip. Editing it sets it back to Pending. Approve it again, then regenerate the run. Continue?')) return;
    setEditingId(r.id);
    setForm({ employeeId: String(r.employeeId), amount: String(r.amount), reimbursementDate: r.reimbursementDate, reason: r.reason || '' });
    setShowAdd(true);
  };

  const del = async (id, status) => {
    if (!window.confirm(status === 'RESERVED' ? 'This reimbursement is already on a payslip. After deleting it, regenerate the run. Delete anyway?' : 'Delete this reimbursement?')) return;
    try {
      await api.delete(`/payroll/reimbursements/${id}`);
      toast.success('Deleted');
      load();
    } catch (err) {
      showErr(err.message || 'Failed to delete');
    }
  };

  const approveRb = async (ids) => {
    if (!window.confirm('Approve this reimbursement? Approved reimbursements are included in payroll runs.')) return;
    try {
      for (const id of ids) await api.patch(`/payroll/reimbursements/${id}/approve`);
      toast.success('Approved');
      load();
    } catch (err) {
      showErr(err.message || 'Failed to approve');
    }
  };

  const cancelReimbursement = async (id) => {
    if (!window.confirm('Cancel this reimbursement?')) return;
    try {
      await api.patch(`/payroll/reimbursements/${id}/cancel`);
      toast.success('Cancelled');
      load();
    } catch (err) {
      showErr(err.message || 'Failed to cancel');
    }
  };

  // One group per employee, with status counts
  const groups = useMemo(() => {
    const map = new Map();
    rows.forEach(r => {
      const key = String(r.employeeId ?? r.employeeName);
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: r.employeeName,
          records: [],
          counts: { PENDING: 0, RESERVED: 0, APPROVED: 0, CANCELLED: 0 },
          approvedAmount: 0,
        });
      }
      const g = map.get(key);
      g.records.push(r);
      if (g.counts[r.status] !== undefined) g.counts[r.status] += 1;
      if (r.status === 'APPROVED') g.approvedAmount += Number(r.amount) || 0;
    });
    return Array.from(map.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [rows]);

  const dropdownOptions = groups.filter(g =>
    (g.name || '').toLowerCase().includes(search.trim().toLowerCase())
  );

  const visibleGroups = groups.filter(g => {
    if (selectedName) return g.name === selectedName;
    if (search.trim()) return (g.name || '').toLowerCase().includes(search.trim().toLowerCase());
    return true;
  });

  const { pageItems, paginationProps, totalItems } = usePagination(visibleGroups, `${search}|${selectedName}`);

  const pickEmployee = (name) => {
    setSelectedName(name);
    setSearch(name);
    setOpen(false);
  };

  const clearFilter = () => {
    setSelectedName('');
    setSearch('');
  };

  return (
    <div className="space-y-6">
      {canEdit && showAdd && (
        <Modal title={editingId ? 'Edit Reimbursement' : 'Add Reimbursement'} maxW="max-w-md" onClose={() => { setShowAdd(false); setEditingId(null); }}>
          <form onSubmit={add} className="space-y-4">
            <Field label="Employee" required>
              <SearchableSelect
                placeholder="Select employee..." searchPlaceholder="Search employee..."
                value={form.employeeId}
                options={empOptions}
                onChange={(v) => setForm(p => ({ ...p, employeeId: v }))} />
            </Field>
            <Field label="Date" required>
              <DateInput className={inputCls} value={form.reimbursementDate}
                onChange={(e) => setForm(p => ({ ...p, reimbursementDate: e.target.value }))} />
            </Field>
            <Field label="Amount" required>
              <MoneyInput className={inputCls} value={form.amount}
                onChange={(e) => setForm(p => ({ ...p, amount: e.target.value }))} />
            </Field>
            <Field label="Reason">
              <input className={inputCls} value={form.reason} placeholder="e.g. Taxi fare, client lunch"
                onChange={(e) => setForm(p => ({ ...p, reason: e.target.value }))} />
            </Field>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)}
                className="px-4 py-2.5 border border-gray-300 rounded text-sm hover:bg-white">
                Cancel
              </button>
              <button className="px-4 py-2.5 bg-orange-600 text-white rounded text-sm hover:bg-orange-700">
                {editingId ? 'Save Changes' : 'Add Reimbursement'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <div className="sticky top-[calc(var(--nav-h)+var(--head-h))] z-30 bg-white pb-2 flex items-center gap-3">
        <div className="relative w-full max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            className={inputCls + ' !pl-9 !pr-9'}
            placeholder="Search employee..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setSelectedName(''); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
          />
          {(search || selectedName) && (
            <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={clearFilter}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700">
              <X size={16} />
            </button>
          )}
          {open && (
            <ul className="absolute z-20 mt-1 w-full max-h-60 overflow-auto bg-white border border-gray-200 rounded shadow-lg text-sm">
              <li onMouseDown={(e) => { e.preventDefault(); clearFilter(); setOpen(false); }}
                className="px-3 py-2 cursor-pointer hover:bg-white text-gray-500">
                All employees
              </li>
              {dropdownOptions.length === 0 ? (
                <li className="px-3 py-2 text-gray-400">No match</li>
              ) : dropdownOptions.map(g => (
                <li key={g.key}
                  onMouseDown={(e) => { e.preventDefault(); pickEmployee(g.name); }}
                  className={`px-3 py-2 cursor-pointer hover:bg-orange-50 ${selectedName === g.name ? 'bg-orange-50 font-medium' : ''}`}>
                  {g.name}
                </li>
              ))}
            </ul>
          )}
        </div>
        {canEdit && (
          <button type="button" onClick={() => { setEditingId(null); setForm({ employeeId: '', amount: '', reimbursementDate: today(), reason: '' }); setShowAdd(true); }}
            className="inline-flex items-center gap-1 px-4 py-2.5 bg-orange-600 text-white rounded text-sm hover:bg-orange-700 whitespace-nowrap">
            <Plus size={16} /> Add Reimbursement
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden w-full tbl-card">
        <div className="overflow-auto w-full tbl-scroll">
          <table className="w-full min-w-[800px] text-sm">
            <thead className="bg-white">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Employee</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Records</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Pending</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Reserved</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Approved</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase">Cancelled</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Approved Amount</th>
              </tr>
            </thead>
            <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
              {loading ? (
                <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              ) : visibleGroups.length === 0 ? (
                <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">No reimbursements yet</td></tr>
              ) : pageItems.map(g => {
                const isOpen = expandedKey === g.key;
                return (
                  <React.Fragment key={g.key}>
                    <tr className="hover:bg-white cursor-pointer"
                      onClick={() => setExpandedKey(isOpen ? null : g.key)}>
                      <td className="px-4 py-3 font-medium">
                        <span className="inline-flex items-center gap-3">
                          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          <EmployeeCell id={g.records[0]?.employeeId} name={g.name} dir={dir} />
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">{g.records.length}</td>
                      <td className="px-4 py-3 text-center">{g.counts.PENDING}</td>
                      <td className="px-4 py-3 text-center">{g.counts.RESERVED}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-100 text-green-800">
                          {g.counts.APPROVED}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">{g.counts.CANCELLED}</td>
                      <td className="px-4 py-3 text-right">{money(g.approvedAmount)}</td>
                    </tr>

                    {isOpen && (
                      <tr>
                        <td colSpan="7" className="bg-white px-4 py-3">
                          <table className="w-full text-sm bg-white rounded overflow-hidden">
                            <thead className="border-b">
                              <tr>
                                {['Date', 'Amount', 'Reason', 'Status', ''].map(h => (
                                  <th key={h} className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
                              {g.records.map(r => (
                                <tr key={r.id}>
                                  <td className="px-4 py-2">{r.reimbursementDate}</td>
                                  <td className="px-4 py-2">{money(r.amount)}</td>
                                  <td className="px-4 py-2 text-gray-600">{r.reason || '—'}</td>
                                  <td className="px-4 py-2">
                                    <span className={`px-2 py-1 text-xs font-medium rounded-full ${STATUS_STYLE[r.status] || ''}`}>
                                      {r.status === 'PENDING' && r.approvedAt ? 'APPROVED FOR PAYROLL' : r.status}</span>
                                    {r.status === 'PENDING' && r.approvedBy && <div className="text-[10px] text-gray-500 mt-0.5">by {r.approvedBy}</div>}
                                  </td>
                                  <td className="px-4 py-2 text-right">
                                    {canEdit && r.status !== 'APPROVED' && (
                                      <div className="flex justify-end gap-1">
                                        {r.status === 'PENDING' && canApprove && !r.approvedAt && (
                                          <button onClick={() => approveRb([r.id])} title="Approve"
                                            className="p-2 text-green-600 hover:bg-green-50 rounded">
                                            <CheckCircle size={16} />
                                          </button>
                                        )}
                                        <button onClick={() => cancelReimbursement(r.id)} title="Cancel" hidden={r.status !== 'PENDING'}
                                          className="p-2 text-orange-600 hover:bg-orange-50 rounded">
                                          <Ban size={16} />
                                        </button>
                                        <button onClick={() => startEdit(r)} title="Edit" className="p-2 text-blue-600 hover:bg-blue-50 rounded"><Edit2 size={16} /></button>
                                        <button onClick={() => del(r.id, r.status)} title="Delete"
                                          className="p-2 text-red-600 hover:bg-red-50 rounded">
                                          <Trash2 size={16} />
                                        </button>
                                      </div>
                                    )}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && totalItems > 0 && <Pagination {...paginationProps} />}
      </div>
      <p className="text-xs text-gray-500">
        Approved reimbursements dated inside a payroll run's period are picked up automatically when the run is created or regenerated (status: RESERVED).
        They become APPROVED only when the payroll run is approved. If the run is rejected, they return to PENDING.
      </p>
    </div>
  );
};

export default ReimbursementTab;

function showErr(msg) {
  const d = document.createElement('dialog');
  d.style.cssText = 'margin:auto;border:0;border-radius:12px;padding:24px;max-width:480px;width:92%;box-shadow:0 20px 50px rgba(0,0,0,.3)';
  const h = document.createElement('h3');
  h.textContent = 'Cannot save';
  h.style.cssText = 'font-size:18px;font-weight:600;color:#dc2626;margin-bottom:8px';
  const p = document.createElement('p');
  p.textContent = String(msg || 'Something went wrong');
  p.style.cssText = 'font-size:14px;color:#374151;margin-bottom:16px';
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'OK';
  b.style.cssText = 'display:block;margin-left:auto;background:#f97316;color:#fff;border-radius:8px;padding:8px 24px';
  b.onclick = () => d.close();
  d.onclose = () => d.remove();
  d.append(h, p, b);
  document.body.appendChild(d);
  d.showModal();
}
