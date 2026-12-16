import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Trash2, Edit2, CheckCircle, ChevronRight, ChevronDown, Check, Search, Plus, Paperclip } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { useAuth, can } from '../../../context/AuthContext';
import { inputCls, Field, MoneyInput, Modal } from './Shared';
import SearchableSelect from './SearchableSelect';
import EmployeeAvatar from './EmployeeAvatar';
import { useEmployeeDirectory, fullNameOf } from './EmployeeCell';
import Pagination from '../../../shared/components/Pagination';
import usePagination from '../hooks/usePagination';
import { useRunLocks, isLockedOn } from '../utils/payrollLock';
import EmployeeSearchBox from './EmployeeSearchBox';
import DateInput from '../../../shared/components/DateInput';

const ENTRY_CODES = new Set(['REGULAR_OT', 'REST_DAY', 'SPECIAL_HOLIDAY', 'REGULAR_HOLIDAY',
    'REST_DAY_REGULAR_HOLIDAY', 'NIGHT_DIFF', 'UNDERTIME_HOUR', 'LATE_HOUR', 'ABSENCE_DAY']);
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'].map((m, i) => ({ value: String(i + 1), label: m }));
const CUTOFFS = [
    { value: 'ALL', label: 'Whole month' },
    { value: 'FIRST', label: '1st - 15th' },
    { value: 'SECOND', label: '16th - end of month' },
];
const DEDUCTION_CODES = new Set(['UNDERTIME_HOUR', 'LATE_HOUR', 'ABSENCE_DAY']);
const pad = (n) => String(n).padStart(2, '0');
const rangeFor = (month, year, cutoff) => {
    const m = Number(month), y = Number(year);
    const last = new Date(y, m, 0).getDate();
    return {
        from: `${y}-${pad(m)}-${cutoff === 'SECOND' ? '16' : '01'}`,
        to: `${y}-${pad(m)}-${cutoff === 'FIRST' ? '15' : pad(last)}`,
    };
};
const STATUS_BADGE = {
    PENDING: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',
    APPROVED: 'bg-green-50 text-green-700 ring-1 ring-green-200',
};
const fmtShort = (d) =>
    d ? new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '—';

const KIND_LABEL = { EARNING: 'Earning', DEDUCTION: 'Deduction', ALLOWANCE: 'Allowance' };

// where the amount of an entry is placed in the BIR reports ('' = Auto, the default rules)
const COL_OPTS = {
    EARNING: {
        c1601: [['', 'Auto'], ['OVERTIME', 'Overtime Pay'], ['HOLIDAY', 'Holiday Pay'], ['NIGHT', 'Night Shift Differential'],
            ['HAZARD', 'Hazard Pay'], ['MISC', 'Miscalculation Adjustments'], ['INCENTIVES', 'Incentives'], ['DE_MINIMIS', 'De Minimis (Item 18)']],
        qb: [['', 'Auto'], ['REFUNDS', 'Refunds / Reimb./Other Admin Expense'], ['OT_HOLIDAY', 'Overtime/Holiday'], ['DE_MINIMIS', 'De Minimis']],
    },
    DEDUCTION: {
        c1601: [['', 'Auto'], ['ABS_UNDER', 'Absences and Undertime'], ['MISC', 'Miscalculation Adjustments (negative)']],
        qb: [['', 'Auto'], ['ABS_UNDER', 'Undertime/Lates/Absent'], ['OTHER_DED', 'Other Deductions']],
    },
};

// short explanation shown under each report-column option
const COL_HINT = {
    '': 'Uses the default column for this pay type',
    OVERTIME: 'Shown under Overtime Pay',
    HOLIDAY: 'Shown under Holiday Pay',
    NIGHT: 'Shown under Night Shift Differential',
    HAZARD: 'Shown under Hazard Pay',
    MISC: 'Adjustment to compensation. Added for earnings, subtracted for deductions',
    INCENTIVES: 'Shown under Incentives',
    DE_MINIMIS: 'Non-taxable benefits (Item 18)',
    ABS_UNDER: 'Shown under Absences and Undertime',
    REFUNDS: 'Reimbursements and other admin expenses',
    OT_HOLIDAY: 'Combined Overtime / Holiday column',
    OTHER_DED: 'Shown under Other Deductions',
};

const ColumnSelect = ({ value, options, onChange }) => {
    const [open, setOpen] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);

    const current = value || '';
    const selected = options.find(([v]) => v === current) || options[0];

    return (
        <div className="relative" ref={ref}>
            <button type="button" onClick={() => setOpen(o => !o)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 bg-white border rounded text-sm text-left outline-none transition-colors ${open ? 'border-orange-500 ring-2 ring-orange-200' : 'border-gray-300 hover:border-gray-400'}`}>
                <span className="flex items-center gap-2 min-w-0">
                    <span className="truncate text-gray-900">{selected[1]}</span>
                    {!selected[0] && (
                        <span className="shrink-0 px-1.5 py-0.5 rounded bg-gray-100 text-[10px] font-medium uppercase tracking-wide text-gray-500">Default</span>
                    )}
                </span>
                <ChevronDown size={16} className={`text-gray-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute z-50 mt-1 w-full min-w-[280px] max-h-72 overflow-y-auto bg-white border border-gray-200 rounded-lg shadow-lg py-1">
                    {options.map(([v, label]) => {
                        const active = v === current;
                        return (
                            <button type="button" key={v || 'auto'}
                                onClick={() => { onChange(v); setOpen(false); }}
                                className={`w-full flex items-start justify-between gap-3 px-3 py-2 text-left hover:bg-orange-50 ${active ? 'bg-orange-50' : ''}`}>
                                <span className="min-w-0">
                                    <span className={`block text-sm ${active ? 'font-semibold text-orange-700' : 'font-medium text-gray-900'}`}>{label}</span>
                                    {COL_HINT[v] && <span className="block text-xs text-gray-500 mt-0.5">{COL_HINT[v]}</span>}
                                </span>
                                {active && <Check size={16} className="text-orange-600 shrink-0 mt-0.5" />}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
const TypeFilterSelect = ({ value, options, onChange, allLabel = 'All types', showAll = true, placeholder, listMaxH = 'max-h-64' }) => {
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const ref = useRef(null);

    useEffect(() => {
        const h = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
        document.addEventListener('mousedown', h);
        return () => document.removeEventListener('mousedown', h);
    }, []);
    useEffect(() => { if (!open) setQ(''); }, [open]);

    const selected = options.find(o => o.value === value);
    const needle = q.trim().toLowerCase();
    const list = options.filter(o => !needle || o.label.toLowerCase().includes(needle));
    const pick = (v) => { onChange(v); setOpen(false); };

    return (
        <div className="relative" ref={ref}>
            <button type="button" onClick={() => setOpen(o => !o)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-white border border-gray-300 rounded text-sm text-left focus:ring-2 focus:ring-orange-500 outline-none">
                <span className={`truncate ${selected ? 'text-gray-900' : 'text-gray-500'}`}>
                    {selected ? selected.label : (showAll ? allLabel : (placeholder || 'Select type...'))}
                </span>
                <ChevronDown size={16} className={`text-gray-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
            </button>

            {open && (
                <div className="absolute z-50 mt-1 w-full min-w-[260px] bg-white border border-gray-200 rounded-lg shadow-lg">
                    <div className="p-2 border-b border-gray-100">
                        <div className="flex items-center gap-2 px-2 py-1.5 border border-gray-200 rounded focus-within:ring-2 focus-within:ring-orange-500">
                            <Search size={14} className="text-gray-400 shrink-0" />
                            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)}
                                placeholder="Search type..."
                                className="w-full text-sm outline-none bg-transparent" />
                        </div>
                    </div>
                    <div className={`${listMaxH} overflow-y-auto py-1`}>
                        {showAll && (
                            <button type="button" onClick={() => pick('')}
                                className={`w-full flex items-center justify-between px-3 py-2 text-sm text-left hover:bg-orange-50 ${!value ? 'text-orange-600 font-medium bg-orange-50' : 'text-gray-800'}`}>
                                <span>{allLabel}</span>
                                {!value && <Check size={14} />}
                            </button>
                        )}
                        {list.length === 0 ? (
                            <div className="px-3 py-3 text-xs text-gray-400 italic">No matching type</div>
                        ) : list.map(o => (
                            <button type="button" key={o.value} onClick={() => pick(o.value)}
                                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left hover:bg-orange-50 ${value === o.value ? 'text-orange-600 font-medium bg-orange-50' : 'text-gray-800'}`}>
                                <span className="truncate">{o.label}</span>
                                <span className="flex items-center gap-2 shrink-0">
                                    <span className="text-[10px] text-gray-400">{KIND_LABEL[o.kind] || ''}</span>
                                    {value === o.value && <Check size={14} />}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const inactiveDateOf = (e) => String(e.inactiveDate || e.inactiveSince || e.inactive_date || '').slice(0, 10);
// active employees always; inactive ones only for dates on or before their inactive date
const eligibleOn = (e, date) => {
    if (e.status === 'ACTIVE') return true;
    const d = inactiveDateOf(e);
    return !d || String(date) <= d;
};

const showErrorModal = (message) => {
    const d = document.createElement('dialog');
    d.style.cssText = 'margin:auto;border:0;border-radius:12px;padding:24px;max-width:420px;width:90%;box-shadow:0 20px 50px rgba(0,0,0,.3)';
    const h = document.createElement('h3');
    h.textContent = 'Cannot save entry';
    h.style.cssText = 'font-size:18px;font-weight:600;color:#dc2626;margin-bottom:8px';
    const p = document.createElement('p');
    p.textContent = String(message).replace('\u274C', '').trim();
    p.style.cssText = 'font-size:14px;color:#374151;margin-bottom:20px';
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'OK';
    b.style.cssText = 'display:block;margin-left:auto;background:#f97316;color:#fff;border-radius:8px;padding:8px 24px';
    b.onclick = () => d.close();
    d.onclose = () => d.remove();
    d.append(h, p, b);
    document.body.appendChild(d);
    d.showModal();
};
const now = new Date();
const EMPTY_FORM = (date) => ({
    employeeId: '', workDate: date, entryType: 'REGULAR_OT', value: '', unit: 'HOURS', remarks: '', col1601: '', colQb: '', absenceDays: '',
});

const OvertimeEntries = ({ canEdit }) => {
    const { user } = useAuth();
    const canApprove = can(user, 'payroll', 'approve');

    const YEARS = useMemo(() => {
        const y = now.getFullYear();
        return [y - 1, y, y + 1].map(v => ({ value: String(v), label: String(v) }));
    }, []);

    const [types, setTypes] = useState([]);
    const TYPES = types;
    const [employees, setEmployees] = useState([]);
    const [rows, setRows] = useState([]);
    const [month, setMonth] = useState(String(now.getMonth() + 1));
    const [year, setYear] = useState(String(now.getFullYear()));
    const [cutoff, setCutoff] = useState('ALL');
    const [empSearch, setEmpSearch] = useState('');
    const [empSelected, setEmpSelected] = useState('');
    const [filterType, setFilterType] = useState('');
    const [showEarnings, setShowEarnings] = useState(true);
    const [showDeductions, setShowDeductions] = useState(true);
    const [showAllowances, setShowAllowances] = useState(true);
    const [allowanceTypes, setAllowanceTypes] = useState([]);
    const [editing, setEditing] = useState(null);
    const [showForm, setShowForm] = useState(false);
    const [file, setFile] = useState(null);
    const [expandedSub, setExpandedSub] = useState(() => new Set());
    const toggleSub = (key) => setExpandedSub(prev => {
        const next = new Set(prev);
        next.has(key) ? next.delete(key) : next.add(key);
        return next;
    });
    const [expanded, setExpanded] = useState(() => new Set());
    const dir = useEmployeeDirectory();
    const locks = useRunLocks();
    const lockedRow = (r) => isLockedOn(locks, employees.find(x => x.employeeId === r.employeeId)?.scheduleId, String(r.workDate));
    const { from, to } = rangeFor(month, year, cutoff);
    const [form, setForm] = useState(EMPTY_FORM(now.toISOString().slice(0, 10)));

    useEffect(() => {
        api.get('/pay-types').then(r => {
            if (r.success) {
                setTypes((r.data || [])
                    .filter(p => p.category !== 'ALLOWANCE'
                        && (p.code
                            ? ENTRY_CODES.has(p.code) && p.includeInEntries !== false
                            : !!p.includeInEntries))
                    .map(p => [
                        p.code || String(p.payTypeId),
                        p.payTypeName,
                        p.unit || 'HOURS',
                        (p.category === 'DEDUCTION' || DEDUCTION_CODES.has(p.code)) ? 'DEDUCTION' : 'EARNING',
                    ]));
                setAllowanceTypes((r.data || [])
                    .filter(p => p.category === 'ALLOWANCE')
                    .map(p => [p.code || String(p.payTypeId), p.payTypeName, p.unit || 'AMOUNT', 'ALLOWANCE']));
            }
        }).catch(() => { });
    }, []);

    useEffect(() => {
        api.get('/employees')
            .then(r => r.success && setEmployees(r.data || []))
            .catch(() => { });
    }, []);

    useEffect(() => { load(); }, [from, to]);

    // keep the add-form date inside the chosen period
    useEffect(() => {
        setForm(p => (p.workDate >= from && p.workDate <= to ? p : { ...p, workDate: from }));
    }, [from, to]);

    const load = async () => {
        try {
            const r = await api.get(`/payroll/overtime?from=${from}&to=${to}`);
            if (r.success) setRows(r.data || []);
        } catch (e) { toast.error('Failed to load entries'); }
    };

    const metaOf = (code) => TYPES.find(t => t[0] === code);
    const label = (code) => (metaOf(code) || [])[1] || code;
    const modeOf = (code) => (metaOf(code) || [])[2] || 'HOURS';
    const unitMode = form.savedUnit && form.entryType === form.savedType ? form.savedUnit : modeOf(form.entryType);
    const formKind = (metaOf(form.entryType) || [])[3] === 'DEDUCTION' ? 'DEDUCTION' : 'EARNING';
    const showAbsenceDays = unitMode === 'AMOUNT' && (form.entryType === 'ABSENCE_DAY' || /absen/i.test(label(form.entryType)));

    const onTypeChange = (newType) => {
        const mode = modeOf(newType);
        setForm(p => ({
            ...p, entryType: newType, value: '', col1601: '', colQb: '', absenceDays: '',
            unit: mode === 'MINUTES' ? 'MINUTES' : mode === 'DAYS' ? 'DAYS' : mode === 'AMOUNT' ? 'AMOUNT' : 'HOURS',
        }));
    };

    const computeBackendValue = () => {
        const n = Number(form.value);
        if (!Number.isFinite(n) || n <= 0) return null;
        if (unitMode === 'DAYS' || unitMode === 'AMOUNT') return n;
        return form.unit === 'MINUTES' ? n / 60 : n;
    };

    const reset = () => { setEditing(null); setForm({ ...EMPTY_FORM(from) }); setShowForm(false); setFile(null); };
    const openAdd = () => { setEditing(null); setForm({ ...EMPTY_FORM(from) }); setShowForm(true); };

    const save = async (e) => {
        e.preventDefault();
        if (!form.employeeId) { toast.error('Select an employee'); return; }
        if (!form.value || Number(form.value) <= 0) { toast.error('Enter a value greater than zero'); return; }
        const hours = computeBackendValue();
        if (hours === null) { toast.error('Invalid value'); return; }
        const body = {
            employeeId: Number(form.employeeId),
            workDate: form.workDate,
            entryType: form.entryType,
            hours,
            remarks: form.remarks,
            col1601: form.col1601 || null,
            colQb: form.colQb || null,
            absenceDays: showAbsenceDays && form.absenceDays !== '' ? Number(form.absenceDays) : null,
        };
        try {
            let entryId = editing ? editing.id : null;
            let res; if (editing) res = await api.put(`/payroll/overtime/${editing.id}`, body);
            else { res = await api.post('/payroll/overtime', body); entryId = res.data?.id; }
            if (res?.success === false) { toast.dismiss(); showErrorModal(res.message || res.error || 'Failed to save'); return; }
            if (file && entryId) {
                const fd = new FormData();
                fd.append('file', file);
                try { await api.upload(`/payroll/overtime/${entryId}/attachment`, fd); }
                catch (ue) { toast.error('Entry saved, but the file could not be uploaded'); }
            }
            toast.success(editing ? 'Entry updated' : 'Entry added (awaiting approval)');
            reset();
            load();
        } catch (err) { toast.dismiss(); showErrorModal(err.message || 'Failed to save'); }
    };

    const startEdit = (r) => {
        setEditing(r);
        const mode = modeOf(r.entryType);
        setForm({
            employeeId: String(r.employeeId),
            workDate: r.workDate,
            entryType: r.entryType,
            value: String(Number(r.hours)),
            savedUnit: r.entryUnit, savedType: r.entryType, unit: (r.entryUnit || mode) === 'DAYS' ? 'DAYS' : (r.entryUnit || mode) === 'AMOUNT' ? 'AMOUNT' : 'HOURS',
            remarks: r.remarks || '', col1601: r.col1601 || '', colQb: r.colQb || '', absenceDays: r.absenceDays != null ? String(Number(r.absenceDays)) : '',
        });
        setShowForm(true);
    };

    const openAttachment = async (r) => {
        const res = await api.download(`/payroll/overtime/${r.id}/attachment`);
        if (!res || !res.success) { toast.error('Could not open the attachment'); return; }
        const url = URL.createObjectURL(res.data);
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
    };

    const del = async (r) => {
        const msg = r.status === 'APPROVED'
            ? 'This entry is already approved. Delete it anyway? Payslips already generated keep their figures until the run is regenerated.'
            : 'Delete this entry?';
        if (!window.confirm(msg)) return;
        try { await api.delete(`/payroll/overtime/${r.id}`); load(); }
        catch (err) { toast.error(err.message || 'Failed'); }
    };

    const approveMany = async (list) => {
        if (!window.confirm(`Approve ${list.length} entr${list.length === 1 ? 'y' : 'ies'}? Approved entries are included in payroll runs.`)) return;
        try {
            for (const r of list) await api.patch(`/payroll/overtime/${r.id}/approve`);
            toast.success('Approved');
            load();
        } catch (err) { toast.error(err.message || 'Failed to approve'); load(); }
    };

    const formatStored = (entryType, hours) => {
        const mode = modeOf(entryType);
        if (mode === 'AMOUNT') return Number(hours).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });
        if (mode === 'DAYS') return `${hours} day${Number(hours) === 1 ? '' : 's'}`;
        return `${hours} hr${Number(hours) === 1 ? '' : 's'}`;
    };

    const empNames = useMemo(
        () => employees.filter(e => eligibleOn(e, from)).map(e => fullNameOf(e)).sort((a, b) => a.localeCompare(b)),
        [employees, from]);
    const selectedId = empSelected
        ? String(employees.find(e => fullNameOf(e) === empSelected)?.employeeId ?? '')
        : '';
    const q = empSearch.trim().toLowerCase();
    const rowName = (r) => (dir[r.employeeId]?.name || r.employeeName || '').toLowerCase();

    const FILTER_TYPES = [...TYPES, ...allowanceTypes];
    const kindOf = (code) => (FILTER_TYPES.find(t => t[0] === code) || [])[3] || 'EARNING';
    const kindAllowed = (kind) => (kind === 'DEDUCTION' ? showDeductions
        : kind === 'ALLOWANCE' ? showAllowances : showEarnings);

    const typeOptions = FILTER_TYPES
        .filter(t => kindAllowed(t[3] || 'EARNING'))
        .map(([k, l, , kind]) => ({ value: k, label: l, kind }));

    const toggleKind = (kind) => {
        const next = !kindAllowed(kind);
        if (kind === 'DEDUCTION') setShowDeductions(next);
        else if (kind === 'ALLOWANCE') setShowAllowances(next);
        else setShowEarnings(next);
        // clear the selected type if its category just got hidden
        if (!next && filterType && kindOf(filterType) === kind) setFilterType('');
    };

    const filteredRows = rows.filter(r =>
        (empSelected ? String(r.employeeId) === selectedId : (!q || rowName(r).includes(q))) &&
        kindAllowed(kindOf(r.entryType)) &&
        (!filterType || r.entryType === filterType));

    const groups = useMemo(() => {
        const map = new Map();
        filteredRows.forEach(r => {
            if (!map.has(r.employeeId)) map.set(r.employeeId, { id: r.employeeId, name: r.employeeName, rows: [] });
            map.get(r.employeeId).rows.push(r);
        });
        const list = Array.from(map.values());
        list.forEach(g => g.rows.sort((a, b) =>
            String(a.workDate).localeCompare(String(b.workDate)) || (a.id - b.id)));
        return list.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }, [filteredRows]);

    const { pageItems, paginationProps } =
        usePagination(groups, `${month}|${year}|${cutoff}|${empSearch}|${empSelected}|${filterType}|${showEarnings}|${showDeductions}|${showAllowances}`);

    const toggle = (id) => setExpanded(prev => {
        const next = new Set(prev);
        next.has(id) ? next.delete(id) : next.add(id);
        return next;
    });

    const subGroupsOf = (rows) => {
        const map = new Map();
        rows.forEach(r => {
            const [y, m, d] = String(r.workDate).split('-').map(Number);
            const first = d <= 15;
            const last = new Date(y, m, 0).getDate();
            const mon = MONTHS[m - 1].label;
            const key = `${y}-${pad(m)}-${first ? 'A' : 'B'}|${r.entryType}`;
            if (!map.has(key)) {
                map.set(key, {
                    key,
                    entryType: r.entryType,
                    period: first ? `${mon} 1 – 15, ${y}` : `${mon} 16 – ${last}, ${y}`,
                    rows: [],
                    total: 0,
                });
            }
            const s = map.get(key);
            s.rows.push(r);
            s.total += Number(r.hours) || 0;
        });
        return Array.from(map.values())
            .map(s => ({ ...s, total: Math.round(s.total * 100) / 100 }))
            .sort((a, b) => a.key.localeCompare(b.key));
    };

    const pendingAll = filteredRows.filter(r => r.status === 'PENDING');

    return (
        <div className="space-y-6">
            <div className="sticky top-[calc(var(--nav-h)+var(--head-h))] z-30 bg-white pb-2">
                <div className="bg-white rounded-xl shadow-sm p-3 flex flex-wrap items-end gap-2">
                    <div className="min-w-[150px]">
                        <label className="block text-xs font-medium text-gray-700 mb-1">Month</label>
                        <SearchableSelect typeable={false} searchPlaceholder="Search month..."
                            value={month} options={MONTHS} onChange={(v) => setMonth(v || month)} />
                    </div>
                    <div className="min-w-[110px]">
                        <label className="block text-xs font-medium text-gray-700 mb-1">Year</label>
                        <SearchableSelect typeable={false} searchPlaceholder="Search year..."
                            value={year} options={YEARS} onChange={(v) => setYear(v || year)} />
                    </div>
                    <div className="min-w-[170px]">
                        <label className="block text-xs font-medium text-gray-700 mb-1">Cutoff</label>
                        <SearchableSelect typeable={false} value={cutoff} options={CUTOFFS}
                            onChange={(v) => setCutoff(v || 'ALL')} />
                    </div>
                    <div className="flex-1 min-w-[200px]">
                        <label className="block text-xs font-medium text-gray-700 mb-1">Employee</label>
                        <EmployeeSearchBox className="w-full" names={empNames}
                            search={empSearch} selected={empSelected}
                            onSearch={setEmpSearch} onSelect={setEmpSelected} />
                    </div>
                    <div className="keep w-[280px]">
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-xs font-medium text-gray-700">Type</label>
                            <div className="flex items-center gap-2">
                                <label className="flex items-center gap-1 text-[11px] text-gray-700 cursor-pointer select-none whitespace-nowrap">
                                    <input type="checkbox" className="accent-orange-600"
                                        checked={showEarnings} onChange={() => toggleKind('EARNING')} />
                                    Earnings
                                </label>
                                <label className="flex items-center gap-1 text-[11px] text-gray-700 cursor-pointer select-none whitespace-nowrap">
                                    <input type="checkbox" className="accent-orange-600"
                                        checked={showDeductions} onChange={() => toggleKind('DEDUCTION')} />
                                    Deductions
                                </label>
                                <label className="flex items-center gap-1 text-[11px] text-gray-700 cursor-pointer select-none whitespace-nowrap">
                                    <input type="checkbox" className="accent-orange-600"
                                        checked={showAllowances} onChange={() => toggleKind('ALLOWANCE')} />
                                    Allowances
                                </label>
                            </div>
                        </div>
                        <TypeFilterSelect allLabel="All types"
                            value={filterType} options={typeOptions} onChange={setFilterType} />
                    </div>
                    <div className="keep text-xs text-gray-500 pb-2 whitespace-nowrap hidden 2xl:block">{fmtShort(from)} to {fmtShort(to)}</div>
                    {canEdit && (
                        <button type="button" onClick={openAdd}
                            className="ml-auto flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded text-sm font-medium hover:bg-orange-700">
                            <Plus size={16} /> Add Entry
                        </button>
                    )}
                </div>
            </div>

            {showForm && (
                <Modal title={editing ? `Edit entry for ${editing.employeeName}` : 'Add Entry'} onClose={reset}>
                    <form onSubmit={save} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Field label="Employee" required className="md:col-span-2">
                            <SearchableSelect disabled={!!editing}
                                placeholder="Select employee..." searchPlaceholder="Search employee..."
                                value={form.employeeId}
                                options={employees
                                    .filter(e => eligibleOn(e, form.workDate) || String(e.employeeId) === String(form.employeeId))
                                    .map(e => ({ value: String(e.employeeId), label: fullNameOf(e) }))}
                                onChange={(v) => setForm(p => ({ ...p, employeeId: v }))} />
                        </Field>
                        <Field label="Date" required>
                            <DateInput className={inputCls} value={form.workDate}
                                onChange={(e) => setForm(p => ({ ...p, workDate: e.target.value }))} />
                        </Field>
                        <Field label="Type" required>
                            <TypeFilterSelect showAll={false} listMaxH="max-h-48"
                                value={form.entryType}
                                options={TYPES.map(([k, l, , kind]) => ({ value: k, label: l, kind }))}
                                onChange={(v) => v && onTypeChange(v)} />
                        </Field>
                        {unitMode !== 'DAYS' && unitMode !== 'AMOUNT' && (
                            <Field label="Unit" required>
                                <select className={inputCls} value={form.unit}
                                    onChange={(e) => setForm(p => ({ ...p, unit: e.target.value }))}>
                                    <option value="HOURS">Hours</option>
                                    <option value="MINUTES">Minutes</option>
                                </select>
                            </Field>
                        )}
                        <Field label={unitMode === 'AMOUNT' ? 'Amount (₱)' : unitMode === 'DAYS' ? 'Days' : (form.unit === 'MINUTES' ? 'Minutes' : 'Hours')} required>
                            <MoneyInput decimals={unitMode === 'AMOUNT' || unitMode === 'DAYS' || form.unit === 'HOURS' ? 2 : 0}
                                className={inputCls} value={form.value}
                                onChange={(e) => setForm(p => ({ ...p, value: e.target.value }))} />
                        </Field>
                        {showAbsenceDays && (
                            <Field label="Days absent (counted in the 13th month)" className="md:col-span-2">
                                <MoneyInput decimals={2} className={inputCls} value={form.absenceDays}
                                    placeholder="e.g. 2"
                                    onChange={(e) => setForm(p => ({ ...p, absenceDays: e.target.value }))} />
                                <p className="text-xs text-gray-500 mt-1">
                                    This absence is a fixed amount, so type how many days it covers. Those days are left out of the 13th month pay.
                                </p>
                            </Field>
                        )}
                        <div className="md:col-span-2 rounded-lg border border-gray-200 bg-gray-50 p-4">
                            <div className="mb-3">
                                <h4 className="text-sm font-semibold text-gray-900">Report placement</h4>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Choose where this amount appears in the BIR and QuickBooks reports. Leave on Auto to use the default rules.
                                </p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Field label="BIR 1601-C column">
                                    <ColumnSelect value={form.col1601} options={COL_OPTS[formKind].c1601}
                                        onChange={(v) => setForm(p => ({ ...p, col1601: v }))} />
                                </Field>
                                <Field label="Salary Monitoring (QuickBooks) column">
                                    <ColumnSelect value={form.colQb} options={COL_OPTS[formKind].qb}
                                        onChange={(v) => setForm(p => ({ ...p, colQb: v }))} />
                                </Field>
                            </div>
                        </div>
                        <Field label="Attachment (photo / PDF, optional)" className="md:col-span-2">
                            <input type="file" accept=".jpg,.jpeg,.png,.webp,.pdf" className={inputCls}
                                onChange={(e) => setFile(e.target.files?.[0] || null)} />
                            {editing?.attachmentPath && !file && (
                                <p className="text-xs text-gray-500 mt-1">An attachment is already saved. Choosing a file replaces it.</p>
                            )}
                        </Field>
                        <Field label="Remarks" className="md:col-span-2">
                            <textarea className={inputCls} rows={6} maxLength={20000} value={form.remarks}
                                onChange={(e) => setForm(p => ({ ...p, remarks: e.target.value }))}
                                placeholder="Optional note" />
                        </Field>
                        <div className="md:col-span-2 flex justify-end gap-2 pt-3 border-t border-gray-200">
                            <button type="button" onClick={reset}
                                className="px-4 py-2 border border-gray-300 rounded text-sm hover:bg-white">Cancel</button>
                            <button className="px-5 py-2 bg-orange-600 text-white rounded text-sm font-medium hover:bg-orange-700">
                                {editing ? 'Update Entry' : 'Add Entry'}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm text-gray-600">
                    {filteredRows.length} entr{filteredRows.length === 1 ? 'y' : 'ies'} · {groups.length} employee{groups.length === 1 ? '' : 's'}
                    {pendingAll.length > 0 && <span className="ml-2 text-amber-700">{pendingAll.length} awaiting approval</span>}
                </div>
                <div className="flex gap-2">
                    {canApprove && pendingAll.length > 0 && (
                        <button onClick={() => approveMany(pendingAll)}
                            className="px-3 py-2 text-xs bg-green-600 text-white rounded hover:bg-green-700">
                            Approve all pending
                        </button>
                    )}
                    <button onClick={() => setExpanded(new Set(pageItems.map(g => g.id)))}
                        className="px-3 py-2 text-xs border border-gray-300 rounded hover:bg-gray-100">Expand all</button>
                    <button onClick={() => { setExpanded(new Set()); setExpandedSub(new Set()); }}
                        className="px-3 py-2 text-xs border border-gray-300 rounded hover:bg-gray-100">Collapse all</button>
                </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm overflow-hidden w-full tbl-card">
                <div className="overflow-auto w-full tbl-scroll">
                    <table className="w-full min-w-[800px] text-sm">
                        <thead className="bg-white">
                            <tr>
                                <th className="w-10 px-3" />
                                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Employee</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Entries</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Pending</th>
                                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider">Approved</th>
                                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
                            {groups.length === 0 ? (
                                <tr><td colSpan="6" className="px-4 py-12 text-center text-gray-500">No entries for this period</td></tr>
                            ) : pageItems.map(g => {
                                const isOpen = expanded.has(g.id);
                                const pending = g.rows.filter(r => r.status === 'PENDING');
                                const approvedCount = g.rows.length - pending.length;
                                return (
                                    <React.Fragment key={g.id}>
                                        <tr onClick={() => toggle(g.id)}
                                            className={`cursor-pointer [&>td]:sticky [&>td]:top-[39px] [&>td]:z-[5] ${isOpen ? '[&>td]:bg-orange-50' : '[&>td]:bg-white hover:[&>td]:bg-white'}`}>
                                            <td className="px-3 py-3.5 text-center">
                                                <ChevronRight size={16} className={`text-gray-400 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                                            </td>
                                            <td className="px-4 py-3.5 font-medium text-gray-900">
                                                <div className="flex items-center gap-3">
                                                    <EmployeeAvatar name={dir[g.id]?.name || g.name} photoUrl={dir[g.id]?.photoUrl} size={36} />
                                                    {dir[g.id]?.name || g.name}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3.5 text-center">{g.rows.length}</td>
                                            <td className="px-4 py-3.5 text-center">
                                                {pending.length > 0
                                                    ? <span className="px-2 py-1 text-xs font-medium rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-200">{pending.length}</span>
                                                    : 0}
                                            </td>
                                            <td className="px-4 py-3.5 text-center">
                                                <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-50 text-green-700 ring-1 ring-green-200">{approvedCount}</span>
                                            </td>
                                            <td className="px-4 py-3.5 text-right">
                                                {canApprove && pending.length > 0 && (
                                                    <button onClick={(e) => { e.stopPropagation(); approveMany(pending); }}
                                                        className="px-3 py-1.5 text-xs border border-green-300 text-green-700 rounded hover:bg-green-50 whitespace-nowrap">
                                                        Approve {pending.length} pending
                                                    </button>
                                                )}
                                            </td>
                                        </tr>
                                        {isOpen && (
                                            <tr className="bg-white/70">
                                                <td />
                                                <td colSpan="5" className="px-4 py-3">
                                                    <div className="space-y-2">
                                                        {subGroupsOf(g.rows).map(s => {
                                                            const subKey = `${g.id}|${s.key}`;
                                                            const subOpen = expandedSub.has(subKey);
                                                            const subPending = s.rows.filter(r => r.status === 'PENDING');
                                                            return (
                                                                <div key={s.key} className="border border-gray-200 rounded-lg overflow-hidden bg-white">
                                                                    <div role="button" tabIndex={0}
                                                                        onClick={() => toggleSub(subKey)}
                                                                        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && toggleSub(subKey)}
                                                                        className={`flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 cursor-pointer hover:bg-gray-50 ${subOpen ? 'bg-orange-50/60' : ''}`}>
                                                                        <ChevronRight size={16}
                                                                            className={`text-gray-400 transition-transform ${subOpen ? 'rotate-90' : ''}`} />
                                                                        <span className="font-medium text-gray-900 min-w-[140px]">{label(s.entryType)}</span>
                                                                        <span className="text-sm text-gray-600 flex-1 min-w-[160px]">{s.period}</span>
                                                                        <span className="text-xs text-gray-500">
                                                                            {s.rows.length} entr{s.rows.length === 1 ? 'y' : 'ies'}
                                                                        </span>
                                                                        <span className="text-sm font-semibold text-gray-900 min-w-[90px] text-right">
                                                                            {formatStored(s.entryType, s.total)}
                                                                        </span>
                                                                        {subPending.length > 0 ? (
                                                                            <span className="px-2 py-1 text-xs font-medium rounded-full bg-amber-50 text-amber-700 ring-1 ring-amber-200">
                                                                                {subPending.length} pending
                                                                            </span>
                                                                        ) : (
                                                                            <span className="px-2 py-1 text-xs font-medium rounded-full bg-green-50 text-green-700 ring-1 ring-green-200">
                                                                                Approved
                                                                            </span>
                                                                        )}
                                                                        {canApprove && subPending.length > 0 && (
                                                                            <button onClick={(e) => { e.stopPropagation(); approveMany(subPending); }}
                                                                                className="px-3 py-1 text-xs border border-green-300 text-green-700 rounded hover:bg-green-50 whitespace-nowrap">
                                                                                Approve {subPending.length}
                                                                            </button>
                                                                        )}
                                                                    </div>

                                                                    {subOpen && (
                                                                        <div className="overflow-x-auto border-t border-gray-200">
                                                                            <table className="w-full min-w-[560px] text-sm">
                                                                                <thead className="border-b">
                                                                                    <tr>
                                                                                        {['Date', 'Value', 'Remarks', 'Status'].map(h => (
                                                                                            <th key={h} className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase whitespace-nowrap">{h}</th>
                                                                                        ))}
                                                                                        <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                                                                                    </tr>
                                                                                </thead>
                                                                                <tbody className="[&>tr>td]:border-b [&>tr>td]:border-gray-100">
                                                                                    {s.rows.map(r => (
                                                                                        <tr key={r.id}>
                                                                                            <td className="px-4 py-2 whitespace-nowrap">{fmtShort(r.workDate)}</td>
                                                                                            <td className="px-4 py-2 whitespace-nowrap font-medium">{r.entryUnit === 'AMOUNT' ? '₱' + Number(r.hours).toLocaleString('en-PH', { minimumFractionDigits: 2 }) : r.entryUnit === 'DAYS' ? Number(r.hours) + ' day(s)' : r.entryUnit && r.entryUnit !== modeOf(r.entryType) ? Number(r.hours) + ' hr(s)' : formatStored(r.entryType, r.hours)}{r.absenceDays != null && <span className="ml-1 text-xs font-normal text-gray-500">· {Number(r.absenceDays)} day(s)</span>}</td>
                                                                                            <td className="px-4 py-2 text-gray-600 max-w-[280px] whitespace-pre-wrap break-words">
                                                                                                {r.remarks || '—'}
                                                                                                {r.attachmentPath && (
                                                                                                    <div>
                                                                                                        <button type="button" onClick={() => openAttachment(r)}
                                                                                                            className="text-xs text-orange-600 hover:underline inline-flex items-center gap-1">
                                                                                                            <Paperclip size={12} /> Attachment
                                                                                                        </button>
                                                                                                    </div>
                                                                                                )}
                                                                                            </td>
                                                                                            <td className="px-4 py-2 whitespace-nowrap">
                                                                                                <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${STATUS_BADGE[r.status] || STATUS_BADGE.APPROVED}`}>
                                                                                                    {r.status === 'PENDING' ? 'Pending' : 'Approved'}
                                                                                                </span>
                                                                                                {r.approvedBy && <div className="text-xs text-gray-500 mt-1">by {r.approvedBy}</div>}
                                                                                            </td>
                                                                                            <td className="px-4 py-2 text-right whitespace-nowrap">
                                                                                                {lockedRow(r) && <span className="text-xs text-gray-400">Payroll approved</span>}
                                                                                                <div className={`flex justify-end gap-1 ${lockedRow(r) ? 'hidden' : ''}`}>
                                                                                                    {canApprove && r.status === 'PENDING' && (
                                                                                                        <button onClick={() => approveMany([r])} title="Approve"
                                                                                                            className="p-2 text-green-600 hover:bg-green-50 rounded"><CheckCircle size={16} /></button>
                                                                                                    )}
                                                                                                    {canEdit && (
                                                                                                        <button onClick={() => startEdit(r)} title="Edit"
                                                                                                            className="p-2 text-orange-600 hover:bg-orange-50 rounded"><Edit2 size={16} /></button>
                                                                                                    )}
                                                                                                    {canEdit && (
                                                                                                        <button onClick={() => del(r)} title="Delete"
                                                                                                            className="p-2 text-red-600 hover:bg-red-50 rounded"><Trash2 size={16} /></button>
                                                                                                    )}
                                                                                                </div>
                                                                                            </td>
                                                                                        </tr>
                                                                                    ))}
                                                                                </tbody>
                                                                            </table>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
                {groups.length > 0 && <Pagination {...paginationProps} />}
            </div>


            <p className="text-xs text-gray-500">
                Only approved entries dated inside a payroll run's period are included when the run is created or regenerated.
                Rates and which types appear here are managed under Pay Types.
            </p>
        </div>
    );
};

export default OvertimeEntries;