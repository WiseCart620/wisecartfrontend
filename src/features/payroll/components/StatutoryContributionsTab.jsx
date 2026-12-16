import React, { useState, useEffect, useMemo } from 'react';
import { Trash2, RefreshCw, ChevronDown, ChevronRight, Search, Edit2, Check, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { inputCls, money, today, Field, MoneyInput } from './Shared';
import SearchableSelect from './SearchableSelect';
import EmployeeAvatar from './EmployeeAvatar';
import { useAuth, can } from '../../../context/AuthContext';
import Pagination from '../../../shared/components/Pagination';
import usePagination from '../hooks/usePagination';
import DateInput from '../../../shared/components/DateInput';

const agencyLabel = (n) => {
  const k = (n || '').toLowerCase();
  if (k === 'philhealth') return 'PHIC';
  if (k === 'pag-ibig' || k === 'pagibig') return 'HDMF';
  return n;
};

const StatutoryContributionsTab = ({ canDelete }) => {
  const { user } = useAuth();
  const canEdit = false && can(user, 'payroll', 'statutory'); // view only: shares are edited from the payslip
  const [payPeriod, setPayPeriod] = useState(today());
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(() => new Set());
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({ employeeId: '', agencyName: '', employeeShare: '', employerShare: '' });
  const [saving, setSaving] = useState(false);
  const [agencies, setAgencies] = useState([]);
  const [photos, setPhotos] = useState({});
  useEffect(() => {
    api.get('/employees').then(r => {
      if (r.success) setPhotos(Object.fromEntries((r.data || []).map(e => [e.employeeId, e.photoUrl])));
    }).catch(() => { });
  }, []);
  const [editKey, setEditKey] = useState(null);
  const [editVals, setEditVals] = useState({ ee: '', er: '' });
  const [runs, setRuns] = useState([]);
  const [fixed, setFixed] = useState({});
  useEffect(() => {
    api.get('/payroll/statutory-contributions/period?payPeriod=1900-01-01').then(r => {
      const m = {};
      (r.success ? r.data || [] : []).forEach(x => {
        m[`${x.employeeId}|${String(x.agencyName || '').toLowerCase()}`] = { ee: x.employeeShare, er: x.employerShare };
      });
      setFixed(m);
    }).catch(() => { });
  }, []);
  const fixedOf = (c) => fixed[`${c.employeeId}|${String(c.agencyName || '').toLowerCase()}`];
  const startEdit = (c, key) => {
    setEditKey(key);
    setEditVals({ ee: String(c.employeeShare ?? ''), er: String(c.employerShare ?? '') });
  };
  const saveEdit = async (c) => {
    const ee = Number(editVals.ee), er = Number(editVals.er);
    if (!Number.isFinite(ee) || !Number.isFinite(er) || ee < 0 || er < 0) {
      toast.error('Shares must be non-negative numbers'); return;
    }
    try {
      await api.put('/payroll/statutory-contributions/override', {
        employeeId: c.employeeId, agencyName: c.agencyName, payPeriod,
        employeeShare: ee, employerShare: er,
      });
      toast.success('Saved. This now applies to every payroll run. Regenerate a draft run to update its payslip.');
      setEditKey(null);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to save');
    }
  };
  const [employeeFilter, setEmployeeFilter] = useState('ALL');
  const [agencyFilter, setAgencyFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/payroll/statutory-contributions/preview?payPeriod=${payPeriod}`);
      setItems(res.success ? res.data || [] : []);
    } catch (e) {
      toast.error('Failed to load contributions');
    } finally {
      setLoading(false);
    }
  };


  useEffect(() => { load(); }, [payPeriod]);

  useEffect(() => {
    api.get('/agencies').then(r => {
      if (r.success) setAgencies(r.data || []);
    }).catch(() => { });
  }, []);

  // Apply employee + agency + search filters
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(c => {
      if (employeeFilter !== 'ALL' && String(c.employeeId) !== String(employeeFilter)) return false;
      if (agencyFilter !== 'ALL' && c.agencyName !== agencyFilter) return false;
      if (q && !(c.employeeName || '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, employeeFilter, agencyFilter, search]);

  // Group by employee
  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach(c => {
      if (!map.has(c.employeeId)) {
        map.set(c.employeeId, { employeeId: c.employeeId, employeeName: c.employeeName, rows: [] });
      }
      map.get(c.employeeId).rows.push(c);
    });
    return Array.from(map.values()).sort((a, b) => a.employeeName.localeCompare(b.employeeName));
  }, [filtered]);


  const { pageItems, paginationProps, totalItems } =
    usePagination(grouped, `${employeeFilter}|${agencyFilter}|${search}`);

  // Dropdown options — derived from the full (unfiltered) list
  const employeeOptions = useMemo(() => {
    const seen = new Map();
    items.forEach(c => { if (!seen.has(c.employeeId)) seen.set(c.employeeId, c.employeeName); });
    return Array.from(seen, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }, [items]);

  const agencyOptions = useMemo(() => {
    return agencies.map(a => a.name).sort();
  }, [agencies]);

  const usedAgencyNames = useMemo(() => {
    if (!addForm.employeeId) return new Set();
    return new Set(
      items
        .filter(c => String(c.employeeId) === String(addForm.employeeId))
        .map(c => c.agencyName)
    );
  }, [items, addForm.employeeId]);

  const availableAgencies = useMemo(() => {
    if (!addForm.employeeId) return agencies;
    const used = new Set([...usedAgencyNames].map(n => n.toLowerCase()));
    return agencies.filter(a => !used.has(a.name.toLowerCase()));
  }, [agencies, usedAgencyNames, addForm.employeeId]);

  const toggle = (id) => {
    setExpanded(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const expandAll = () => setExpanded(new Set(grouped.map(g => g.employeeId)));
  const collapseAll = () => setExpanded(new Set());

  const clearFilters = () => {
    setEmployeeFilter('ALL');
    setAgencyFilter('ALL');
    setSearch('');
  };

  const activeFilterCount =
    (employeeFilter !== 'ALL' ? 1 : 0) +
    (agencyFilter !== 'ALL' ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const remove = async (c) => {
    if (!c.id) { toast.error('This row is a preview only — nothing to delete'); return; }
    if (!window.confirm(`Delete the ${c.agencyName} contribution for ${c.payPeriod}?`)) return;
    try {
      await api.delete(`/payroll/statutory-contributions/${c.id}`);
      toast.success('Deleted');
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to delete');
    }
  };


  const addCustom = async (e) => {
    e.preventDefault();
    if (!addForm.employeeId) { toast.error('Select an employee'); return; }
    if (!addForm.agencyName.trim()) { toast.error('Agency is required'); return; }
    if (!agencies.some(a => a.name === addForm.agencyName)) {
      toast.error('Select a valid agency'); return;
    }
    const ee = Number(addForm.employeeShare);
    const er = Number(addForm.employerShare);
    if (!Number.isFinite(ee) || !Number.isFinite(er) || ee < 0 || er < 0) {
      toast.error('Shares must be non-negative numbers'); return;
    }
    setSaving(true);
    try {
      await api.post('/payroll/statutory-contributions', {
        employeeId: Number(addForm.employeeId),
        agencyName: addForm.agencyName.trim(),
        payPeriod,
        employeeShare: ee,
        employerShare: er,
      });
      toast.success('Contribution added');
      setAddForm({ employeeId: '', agencyName: '', employeeShare: '', employerShare: '' });
      setShowAdd(false);
      load();
    } catch (err) {
      toast.error(err.message || 'Failed to add contribution');
    } finally {
      setSaving(false);
    }
  };


  return (
    <div>
      {/* Filters */}
      <div className="sticky top-[calc(var(--nav-h)+var(--head-h))] z-30 bg-white pb-2">
        <div className="bg-white border border-gray-200 shadow-sm rounded-xl p-3 flex flex-nowrap items-end gap-2">

          <Field label="Employee">
            <SearchableSelect
              allLabel="All employees"
              searchPlaceholder="Search employee..."
              value={employeeFilter === 'ALL' ? '' : String(employeeFilter)}
              options={employeeOptions.map(e => ({ value: String(e.id), label: e.name }))}
              onChange={(v) => setEmployeeFilter(v || 'ALL')}
            />
          </Field>

          <Field label="Agency">
            <SearchableSelect
              allLabel="All agencies"
              searchPlaceholder="Search agency..."
              value={agencyFilter === 'ALL' ? '' : agencyFilter}
              options={agencyOptions.map(a => ({ value: a, label: a }))}
              onChange={(v) => setAgencyFilter(v || 'ALL')}
            />
          </Field>

          <Field label="Pay period">
            <DateInput value={payPeriod} onChange={(e) => e.target.value && setPayPeriod(e.target.value)} className={inputCls} />
          </Field>

          <div className="contents">
            <button
              onClick={load}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded hover:bg-gray-100 text-sm disabled:opacity-50"
            >
              <RefreshCw size={16} /> {loading ? 'Loading...' : 'Refresh'}
            </button>

            {activeFilterCount > 0 && (
              <button
                onClick={clearFilters}
                className="px-3 py-2 text-xs border border-gray-300 rounded hover:bg-gray-100"
              >
                Clear filters ({activeFilterCount})
              </button>
            )}

            <div className="ml-auto flex items-center gap-2">
              <button onClick={expandAll} className="px-3 py-2 text-xs border border-gray-300 rounded hover:bg-gray-100 whitespace-nowrap">Expand all</button>
              <button onClick={collapseAll} className="px-3 py-2 text-xs border border-gray-300 rounded hover:bg-gray-100 whitespace-nowrap">Collapse all</button>
              <button style={{ display: 'none' }} onClick={() => setShowAdd(s => !s)}
                className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 text-sm whitespace-nowrap">
                {showAdd ? 'Close' : '+ Add custom contribution'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm overflow-hidden w-full tbl-card">
        

        {showAdd && (
          <form onSubmit={addCustom} className="bg-orange-50 border border-orange-100 rounded-xl p-5 m-3 grid grid-cols-1 md:grid-cols-5 gap-4 items-end">
            <Field label="Employee" required>
              <SearchableSelect
                placeholder="Select employee..."
                searchPlaceholder="Search employee..."
                value={addForm.employeeId}
                options={employeeOptions.map(e => ({ value: String(e.id), label: e.name }))}
                onChange={(v) => setAddForm(p => ({ ...p, employeeId: v, agencyName: '' }))}
              />
            </Field>
            <Field label="Agency / Contribution Name" required>
              <SearchableSelect
                disabled={!addForm.employeeId}
                placeholder={!addForm.employeeId
                  ? 'Select an employee first'
                  : availableAgencies.length === 0
                    ? 'All agencies already added'
                    : 'Select agency...'}
                searchPlaceholder="Search agency..."
                value={addForm.agencyName}
                options={availableAgencies.map(a => ({ value: a.name, label: a.name }))}
                onChange={(v) => setAddForm(p => ({ ...p, agencyName: v }))}
              />
            </Field>
            <Field label="Employee Share" required>
              <MoneyInput className={inputCls}
                value={addForm.employeeShare}
                onChange={(e) => setAddForm(p => ({ ...p, employeeShare: e.target.value }))} />
            </Field>
            <Field label="Employer Share" required>
              <MoneyInput className={inputCls}
                value={addForm.employerShare}
                onChange={(e) => setAddForm(p => ({ ...p, employerShare: e.target.value }))} />
            </Field>
            <button type="submit" disabled={saving}
              className="px-4 py-2 bg-orange-600 text-white rounded text-sm hover:bg-orange-700 disabled:opacity-50">
              {saving ? 'Saving...' : 'Add'}
            </button>
          </form>
        )}
        <div className="overflow-auto w-full tbl-scroll">
          <table className="w-full min-w-[900px]">
            <thead className="bg-white">
              <tr>
                {['Employee', 'Agency', 'Employee Share', 'Employer Share', 'Total'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">{h}</th>
                ))}
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
              {loading ? (
                <tr><td colSpan="6" className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
              ) : grouped.length === 0 ? (
                <tr><td colSpan="6" className="px-4 py-8 text-center text-gray-500">
                  {activeFilterCount > 0
                    ? 'No contributions match your filters'
                    : 'No employees with salary configured for this period'}
                </td></tr>
              ) : pageItems.map(g => {
                const isOpen = expanded.has(g.employeeId);
                const totals = g.rows.reduce(
                  (acc, r) => ({
                    ee: acc.ee + Number(r.employeeShare || 0),
                    er: acc.er + Number(r.employerShare || 0),
                    total: acc.total + Number(r.totalContribution || 0),
                  }),
                  { ee: 0, er: 0, total: 0 }
                );
                return (
                  <React.Fragment key={g.employeeId}>
                    {/* Group header row */}
                    <tr
                      className="cursor-pointer text-sm [&>td]:sticky [&>td]:top-[39px] [&>td]:z-[5] [&>td]:bg-white hover:[&>td]:bg-gray-100"
                      onClick={() => toggle(g.employeeId)}
                    >
                      <td className="px-4 py-3 font-semibold text-gray-900">
                        <div className="flex items-center gap-2">
                          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          <EmployeeAvatar name={g.employeeName} photoUrl={photos[g.employeeId]} />
                          {g.employeeName}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-500 italic">
                        {g.rows.length} contribution{g.rows.length === 1 ? '' : 's'}
                      </td>
                      
                      <td className="px-4 py-3 font-medium">{money(totals.ee)}</td>
                      <td className="px-4 py-3 font-medium">{money(totals.er)}</td>
                      <td className="px-4 py-3 font-bold">{money(totals.total)}</td>
                      <td />
                    </tr>

                    {/* Detail rows */}
                    {isOpen && g.rows.map((c, idx) => {
                      const key = `${g.employeeId}-${c.agencyName}-${idx}`;
                      const editingRow = editKey === key;
                      const liveTotal = Number(editVals.ee || 0) + Number(editVals.er || 0);
                      return (
                        <tr key={key} className="text-sm hover:bg-white">
                          <td className="px-4 py-3 text-gray-400 pl-12">—</td>
                          <td className="px-4 py-3">
                            {agencyLabel(c.agencyName)}
                            {fixedOf(c) && <span title="This employee has a fixed share. The payslip uses it instead of the bracket amount." className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Payslip uses fixed: {money(fixedOf(c).ee)} employee / {money(fixedOf(c).er)} employer</span>}
                          </td>
                          
                          <td className="px-4 py-3">
                            {editingRow
                              ? <MoneyInput className={inputCls} value={editVals.ee}
                                onChange={(e) => setEditVals(p => ({ ...p, ee: e.target.value }))} />
                              : money(c.employeeShare)}
                          </td>
                          <td className="px-4 py-3">
                            {editingRow
                              ? <MoneyInput className={inputCls} value={editVals.er}
                                onChange={(e) => setEditVals(p => ({ ...p, er: e.target.value }))} />
                              : money(c.employerShare)}
                          </td>
                          <td className="px-4 py-3">{editingRow ? money(liveTotal) : money(c.totalContribution)}</td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-1">
                              {editingRow ? (
                                <>
                                  <button onClick={() => saveEdit(c)} title="Save" className="p-2 text-green-600 hover:bg-green-50 rounded"><Check size={17} /></button>
                                  <button onClick={() => setEditKey(null)} title="Cancel" className="p-2 text-gray-500 hover:bg-gray-100 rounded"><X size={17} /></button>
                                </>
                              ) : (
                                <>
                                  {canEdit && (
                                    <button onClick={(e) => { e.stopPropagation(); startEdit(c, key); }}
                                      title="Edit shares" className="p-2 text-orange-600 hover:bg-orange-50 rounded"><Edit2 size={17} /></button>
                                  )}
                                  {false && canDelete && c.id && (
                                    <button onClick={(e) => { e.stopPropagation(); remove(c); }}
                                      title="Delete (standard agencies go back to the bracket amount)"
                                      className="p-2 text-red-600 hover:bg-red-50 rounded"><Trash2 size={17} /></button>
                                  )}
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {!loading && totalItems > 0 && <Pagination {...paginationProps} />}
      </div>
      <p className="text-xs text-gray-500 mt-3">
        View only. To change a share, edit it from the payslip in Payroll Runs. Click a row to expand or collapse. Preview figures computed from each employee's monthly basic salary and pay schedule — nothing is saved until a payroll run is approved.
      </p>
    </div>
  );
};

export default StatutoryContributionsTab;