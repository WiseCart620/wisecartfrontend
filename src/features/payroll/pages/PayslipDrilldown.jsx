import React, { useState, useEffect } from 'react';
import { formatAmount as peso } from '../../../shared/utils/currencyUtils';
import { X, Printer } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import '../styles/payslip-print.css';

// ---------- company config ----------
const COMPANY_NAME = 'WISECART MERCHANTS CORP.';
const FINANCE_OFFICER = 'PEARL HANNA SALAN';
const COMPANY_ADDRESS = 'Unit D, 8/F, Tower One Plaza Magellan, The Mactan Newtown, Mactan, Lapu-Lapu City, Cebu, Philippines';
const LOGO_URL = '/WISECART%20Logo%20(2).png';

// ---------- helpers ----------
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];

// "August 16 to 31, 2026" (or full dates when the range crosses months/years)
const fmtRange = (start, end) => {
  if (!start || !end) return '';
  const s = new Date(start);
  const e = new Date(end);
  if (isNaN(s) || isNaN(e)) return '';
  const sameYear = s.getFullYear() === e.getFullYear();
  const sameMonth = sameYear && s.getMonth() === e.getMonth();
  if (sameMonth) return `${MONTHS[s.getMonth()]} ${s.getDate()} to ${e.getDate()}, ${e.getFullYear()}`;
  return `${MONTHS[s.getMonth()]} ${s.getDate()}, ${s.getFullYear()} to ${MONTHS[e.getMonth()]} ${e.getDate()}, ${e.getFullYear()}`;
};

// Accounting style: 0 -> "-", negatives -> (1,039.16)
const amt = (n) => {
  const v = Number(n || 0);
  if (!v) return '-';
  const s = Math.abs(v).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return v < 0 ? `(${s})` : s;
};

// Peso amount that always shows a value (used for totals / net pay)

const classify = (type = '') => {
  const t = type.toLowerCase();
  {
    const parts = t.split(' - ');
    const loanType = parts.pop().trim();
    const prefix = parts.join(' - ').trim();
    if (loanType === 'cash advance' && (prefix === '' || prefix === 'loan' || prefix === 'company')) {
      return 'cashAdvance';
    }
  }
  if (t.includes('hmo')) return 'hmo';
  if (t.includes('mp2')) return 'mp2';
  if (t.includes(' - ')) {
    const hdmf = t.includes('hdmf') || t.includes('pag-ibig') || t.includes('pagibig');
    if (t.includes('sss')) return 'sssLoan';
    if (hdmf && t.includes('mp2')) return 'mp2';
    if (hdmf) return 'pagibigLoan';
    return null; // other agencies get their own line
  }
  const isHdmf = t.includes('hdmf') || t.includes('pag-ibig') || t.includes('pagibig');
  if (isHdmf) return 'pagibig';
  if (t.includes('sss')) return 'sss';
  if (t.includes('philhealth') || t.includes('phic')) return 'phic';
  if (t.includes('withholding')) return 'tax';
  return null;
};

const DEDUCTION_LINES = [
  { key: 'sss', label: 'SSS Premium' },
  { key: 'phic', label: 'PHIC Premium' },
  { key: 'pagibig', label: 'HDMF Premium' },
  { key: 'hmo', label: 'HMO Premium' },
  { key: 'cashAdvance', label: 'Cash Advance' },
];

const MIN_ROWS = 8;

// ---------- edit panel (above the payslip header, screen only) ----------
const unwrap = (r) => {
  if (!r || r.success === false) return null;
  let x = r.data !== undefined ? r.data : r;
  if (x && x.success === true && x.data !== undefined) x = x.data;
  return x;
};
const numOf = (v) => (v === '' || v == null ? NaN : Number(v));
const STAT = [['SSS', 'SSS'], ['PhilHealth', 'PHIC'], ['Pag-IBIG', 'HDMF']];
const isStatLine = (t) => STAT.some(([a]) => a.toLowerCase() === String(t || '').toLowerCase());
const amtCls = 'w-32 px-2 py-1 border border-gray-300 rounded text-right text-sm';
const txtCls = 'flex-1 px-2 py-1 border border-gray-300 rounded text-sm';

const SlipEditor = ({ slip, onSaved }) => {
  const [open, setOpen] = useState(false);
  const [earn, setEarn] = useState({});
  const [ded, setDed] = useState({});
  const [stat, setStat] = useState({});
  const [init, setInit] = useState({});
  const [added, setAdded] = useState([]);
  const [removed, setRemoved] = useState([]);
  const [busy, setBusy] = useState(false);

  const fill = (s) => {
    setEarn(Object.fromEntries((s.earnings || []).map(e => [e.id, String(e.amount ?? 0)])));
    setDed(Object.fromEntries((s.deductions || []).map(d => [d.id, String(d.amount ?? 0)])));
    setAdded([]);
    setRemoved([]);
  };
  const loadStat = async () => {
    try {
      const rows = unwrap(await api.get(`/payroll/payslips/${slip.paySlipId}/statutory`)) || [];
      const m = Object.fromEntries(rows.map(r => [r.agency, { ee: String(r.employeeShare ?? 0), er: String(r.employerShare ?? 0), saved: !!r.saved }]));
      setStat(m);
      setInit(JSON.parse(JSON.stringify(m)));
    } catch (e) { toast.error(e.message || 'Failed to load statutory shares'); }
  };
  useEffect(() => { if (open) { fill(slip); loadStat(); } }, [open, slip.paySlipId]);

  const refresh = async (msg) => {
    const fresh = unwrap(await api.get(`/payroll/payslips/${slip.paySlipId}`));
    if (fresh) { onSaved(fresh); fill(fresh); }
    await loadStat();
    toast.success(msg);
  };

  const save = async () => {
    const earnings = (slip.earnings || []).map(e => ({ id: e.id, amount: numOf(earn[e.id]) }));
    const deductions = (slip.deductions || [])
      .filter(d => !isStatLine(d.deductionType) && !removed.includes(d.id))
      .map(d => ({ id: d.id, amount: numOf(ded[d.id]) }));
    const newDeductions = added.filter(a => a.name.trim() || a.amount !== '')
      .map(a => ({ name: a.name.trim(), amount: numOf(a.amount) }));
    if ([...earnings, ...deductions, ...newDeductions].some(x => !Number.isFinite(x.amount))) {
      toast.error('Enter a number in every amount'); return;
    }
    const statutory = STAT
      .filter(([a]) => stat[a] && init[a] && (stat[a].ee !== init[a].ee || stat[a].er !== init[a].er))
      .map(([a]) => ({ agency: a, employeeShare: numOf(stat[a].ee), employerShare: numOf(stat[a].er) }));
    if (statutory.some(s => !Number.isFinite(s.employeeShare) || !Number.isFinite(s.employerShare))) {
      toast.error('Enter both shares for the statutory lines'); return;
    }
    setBusy(true);
    try {
      const r = await api.put(`/payroll/payslips/${slip.paySlipId}/adjust`,
        { earnings, deductions, newDeductions, removeDeductionIds: removed, statutory });
      if (r && r.success === false) { toast.error(r.message || r.error || 'Failed to save'); return; }
      await refresh('Payslip saved');
    } catch (e) { toast.error(e.message || 'Failed to save'); } finally { setBusy(false); }
  };

  const recalc = async () => {
    if (!window.confirm('Put SSS, PHIC and HDMF back to the amounts computed from the salary brackets? The fixed shares saved for this employee are removed.')) return;
    setBusy(true);
    try {
      await api.post(`/payroll/payslips/${slip.paySlipId}/recalculate-statutory`, {});
      await refresh('Recalculated from salary');
    } catch (e) { toast.error(e.message || 'Failed to recalculate'); } finally { setBusy(false); }
  };

  const otherDeds = (slip.deductions || []).filter(d => !isStatLine(d.deductionType) && !removed.includes(d.id));
  const lineRow = (key, label, value, onChange, onRemove) => (
    <div key={key} className="flex items-center justify-between gap-3 py-0.5">
      <span className="text-sm text-gray-700 truncate">{label}</span>
      <div className="flex items-center gap-2">
        <input type="number" step="0.01" className={amtCls} value={value} onChange={onChange} />
        {onRemove
          ? <button type="button" onClick={onRemove} className="w-[52px] text-xs text-red-600 hover:underline">Remove</button>
          : <span className="w-[52px]" />}
      </div>
    </div>
  );
  const setSt = (agency, k, v) => setStat(p => ({ ...p, [agency]: { ...p[agency], [k]: v } }));

  return (
    <div className="no-print border-b border-gray-200 bg-gray-50 px-6 py-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-gray-800">Edit payslip</span>
        <button type="button" onClick={() => setOpen(o => !o)} className="text-xs font-medium text-orange-600">{open ? 'Hide' : 'Show'}</button>
      </div>
      {open && (
        <div className="mt-3">
          <div className="max-h-[42vh] overflow-y-auto pr-1 space-y-4">
            <div>
              <div className="text-xs font-semibold text-gray-500 uppercase mb-1">Earnings</div>
              {(slip.earnings || []).length === 0 && <p className="text-sm text-gray-400">None</p>}
              {(slip.earnings || []).map(e => lineRow('e' + e.id, e.payTypeName, earn[e.id] ?? '',
                (ev) => setEarn(p => ({ ...p, [e.id]: ev.target.value }))))}
            </div>

            <div>
              <div className="text-xs font-semibold text-gray-500 uppercase mb-1">Statutory (fixed shares, per cutoff)</div>
              <div className="grid grid-cols-[1fr_auto_auto] gap-3 text-[11px] text-gray-500">
                <span /><span className="w-32 text-right">Employee share</span><span className="w-32 text-right">Employer share</span>
              </div>
              {STAT.map(([agency, label]) => stat[agency] && (
                <div key={agency} className="grid grid-cols-[1fr_auto_auto] items-center gap-3 py-0.5">
                  <span className="text-sm text-gray-700">{label}
                    {stat[agency].saved && <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">Fixed</span>}
                  </span>
                  <input type="number" step="0.01" className={amtCls} value={stat[agency].ee} onChange={(e) => setSt(agency, 'ee', e.target.value)} />
                  <input type="number" step="0.01" className={amtCls} value={stat[agency].er} onChange={(e) => setSt(agency, 'er', e.target.value)} />
                </div>
              ))}
            </div>

            <div>
              <div className="text-xs font-semibold text-gray-500 uppercase mb-1">Other deductions</div>
              {otherDeds.map(d => lineRow('d' + d.id, d.deductionType, ded[d.id] ?? '',
                (ev) => setDed(p => ({ ...p, [d.id]: ev.target.value })),
                d.referenceId == null && d.deductionType !== 'Withholding Tax' ? () => setRemoved(r => [...r, d.id]) : null))}
              {added.map((a, i) => (
                <div key={'n' + i} className="flex items-center gap-2 py-0.5">
                  <input className={txtCls} placeholder="Custom contribution name" value={a.name}
                    onChange={(e) => setAdded(p => p.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                  <input type="number" step="0.01" className={amtCls} placeholder="Amount" value={a.amount}
                    onChange={(e) => setAdded(p => p.map((x, j) => j === i ? { ...x, amount: e.target.value } : x))} />
                  <button type="button" onClick={() => setAdded(p => p.filter((_, j) => j !== i))} className="w-[52px] text-xs text-red-600 hover:underline">Remove</button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-gray-200">
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => setAdded(p => [...p, { name: '', amount: '' }])}
                className="px-3 py-1.5 border border-gray-300 rounded text-sm hover:bg-gray-100">+ Add custom contribution</button>
              <button type="button" disabled={busy} onClick={recalc}
                className="px-3 py-1.5 border border-gray-300 rounded text-sm hover:bg-gray-100">Recalculate from salary</button>
            </div>
            <button type="button" disabled={busy} onClick={save}
              className="px-4 py-1.5 bg-orange-600 text-white rounded text-sm hover:bg-orange-700 disabled:opacity-50">{busy ? 'Saving...' : 'Save changes'}</button>
          </div>
        </div>
      )}
    </div>
  );
};

const PayslipDrilldown = ({ payslipId, slip: preloaded, onClose, editable = false, onChanged }) => {
  const [slip, setSlip] = useState(preloaded || null);
  const [loading, setLoading] = useState(!preloaded);

  useEffect(() => {
    if (preloaded) return;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get(`/payroll/payslips/${payslipId}`);
        if (res.success) setSlip(res.data);
        else toast.error(res.error || 'Failed to load payslip');
      } catch (e) {
        toast.error('Failed to load payslip');
      } finally {
        setLoading(false);
      }
    })();
  }, [payslipId]);

  if (loading) return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl p-8 text-gray-500">Loading...</div>
    </div>
  );
  if (!slip) return null;

  const name = slip.employeeName || '';
  const designation = (slip.designation || slip.department || '').toUpperCase();
  const period = fmtRange(slip.periodStart || slip.payPeriod, slip.periodEnd || slip.payPeriod);
  const idNo = slip.employeeNumber || '';
  const dept = (slip.department || '').toUpperCase();

  // Pull out the earnings that have dedicated rows so they don't duplicate below
  const earningByName = (needle) =>
    (slip.earnings || []).find(e => (e.payTypeName || '').toLowerCase().includes(needle));

  const thirteen = earningByName('13th');
  const overtimeEarning = {
    amount: (slip.earnings || [])
      .filter(e => (e.payTypeName || '').toLowerCase().includes('overtime'))
      .reduce((sum, e) => sum + Number(e.amount || 0), 0),
  };

  const sumNegativeByName = (needle) => {
    const total = (slip.deductions || [])
      .filter(d => (d.deductionType || '').toLowerCase().includes(needle))
      .reduce((sum, d) => sum + Number(d.amount || 0), 0);
    return total > 0 ? -total : total;
  };

  const undertime = sumNegativeByName('undertime');
  const lates = sumNegativeByName('lates');
  const absences = sumNegativeByName('absence');

  const isAllowance = (e) =>
    e.category === 'ALLOWANCE' || (e.payTypeName || '').toLowerCase().includes('allowance');
  const allowanceTotal = (slip.earnings || [])
    .filter(isAllowance)
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const reimbursementTotal = (slip.earnings || [])
    .filter(e => (e.payTypeName || '').toLowerCase().includes('reimburse'))
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);

  const earnings = [
    { label: 'BASIC SALARY', amount: slip.basicPay },
    { label: 'ALLOWANCE', amount: allowanceTotal },
    { label: '13TH MONTH PAY', amount: thirteen ? thirteen.amount : 0 },
    { label: 'OVERTIME', amount: overtimeEarning ? overtimeEarning.amount : 0 },
    { label: 'UNDERTIME', amount: undertime },
    { label: 'LATES', amount: lates },
    { label: 'ABSENCES', amount: absences },
    { label: 'REIMBURSEMENT', amount: reimbursementTotal },
    ...(slip.earnings || [])
      .filter(e => {
        const t = (e.payTypeName || '').toLowerCase();
        return !(t.includes('13th') || t.includes('overtime') || t.includes('reimburse') || isAllowance(e));
      })
      .map(e => ({ label: (e.payTypeName || '').toUpperCase(), amount: e.amount })),
  ];

  const buckets = {};
  const loanLines = { sssLoan: [], pagibigLoan: [], mp2: [] };
  const extras = [];
  (slip.deductions || []).forEach(d => {
    const t = (d.deductionType || '').toLowerCase();
    if (t.includes('undertime') || t.includes('lates') || t.includes('absence')) return;
    const k = classify(d.deductionType);
    if (k && loanLines[k]) loanLines[k].push({ label: d.deductionType, amount: Number(d.amount || 0) });
    else if (k) buckets[k] = (buckets[k] || 0) + Number(d.amount || 0);
    else extras.push({
      label: (d.deductionType || '').replace(/^Loan - /i, ''),
      amount: Number(d.amount || 0),
    });
  });
  const slot = (key, fallback) =>
    loanLines[key].length ? loanLines[key] : [{ label: fallback, amount: 0 }];
  const deductions = [
    ...DEDUCTION_LINES.filter(l => l.key !== 'cashAdvance')
      .map(l => ({ label: l.label, amount: buckets[l.key] || 0 })),
    ...slot('sssLoan', 'SSS Loan'),
    ...slot('pagibigLoan', 'HDMF Loan'),
    ...slot('mp2', 'HDMF MP2'),
    { label: 'Cash Advance', amount: buckets.cashAdvance || 0 },
    ...(extras.length ? extras : [{ label: 'Other Deductions', amount: 0 }]),
    { label: 'Withholding Tax', amount: buckets.tax || 0 },
  ];

  const leaveRows = Array.isArray(slip.leaveBalances)
    ? slip.leaveBalances.map(b => ({
      label: b.leaveTypeName,
      amount: String(Number(b.balance || 0)),
    }))
    : [
      { label: 'Vacation Leave', amount: slip.vacationLeaveBalance != null ? slip.vacationLeaveBalance : '0' },
      { label: 'Service Incentive Leave', amount: slip.sickLeaveBalance != null ? slip.sickLeaveBalance : '0' },
    ];

  const advances = [
    { label: 'Cash Advance', amount: amt(slip.cashAdvanceAmount) },
    { label: 'Payments Made', amount: amt(slip.cashAdvancePaid) },
    { label: 'Balance', amount: amt(slip.cashAdvanceBalance) },
    { header: 'LEAVE BALANCE' },
    ...leaveRows,
  ];

  const rowCount = Math.max(earnings.length, deductions.length, advances.length, MIN_ROWS);
  const rows = Array.from({ length: rowCount }, (_, i) => i);

  return (
    <div className="payslip-overlay fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="payslip-print-area bg-white rounded-xl shadow-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto">
        {/* toolbar (screen only) */}
        <div className="no-print sticky top-0 z-10 bg-white border-b border-gray-200 px-6 py-3" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
          <h2 className="text-base font-semibold text-gray-900">Payslip &middot; {slip.employeeName}</h2>
          <div style={{ display: 'flex', gap: '8px', marginLeft: 'auto', flexShrink: 0 }}>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-3 py-2 border border-gray-300 rounded text-sm hover:bg-gray-100"
            >
              <Printer size={16} /> Print
            </button>
            <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded" aria-label="Close">
              <X size={20} />
            </button>
          </div>
        </div>

        {editable && slip.paySlipId && <SlipEditor slip={slip} onSaved={(s) => { setSlip(s); if (onChanged) onChanged(); }} />}

        <div className="ps-scroll">
          <div className="ps-sheet">
            {/* ================= LEFT: PAYSLIP ================= */}
            <div className="ps-main">
              <div className="ps-head-main">
                <div className="ps-left">
                  <div className="ps-brand">
                    <img src={LOGO_URL} alt="WiseCart" className="ps-logo-img" />
                    <div>
                      <div className="ps-company">{COMPANY_NAME}</div>
                      <div className="ps-address">{COMPANY_ADDRESS}</div>
                    </div>
                  </div>
                  <div className="ps-employee">
                    <div><span className="ps-emp-label">NAME OF EMPLOYEE:</span> <span className="ps-emp-name">{name}</span></div>
                    <div><span className="ps-emp-label">POSITION:</span> <span className="ps-emp-role">{designation}</span></div>
                  </div>
                </div>
                <div className="ps-right">
                  <div className="ps-title">PAYSLIP</div>
                  <div className="ps-right-meta">
                    <div className="ps-period">CUT-OFF PERIOD {period}</div>
                    {idNo !== '' && <div className="ps-meta">ID NO.: {idNo}</div>}
                    {dept && <div className="ps-meta">DEPARTMENT: {dept}</div>}
                  </div>
                </div>
              </div>

              <table className="ps-table">
                <colgroup>
                  <col className="ps-c-desc" /><col className="ps-c-amt" />
                  <col className="ps-c-desc" /><col className="ps-c-amt" />
                  <col className="ps-c-desc" /><col className="ps-c-amt" />
                </colgroup>
                <thead>
                  <tr>
                    <th colSpan={2}>EARNINGS</th>
                    <th colSpan={2}>DEDUCTION</th>
                    <th colSpan={2}>OUTSTANDING ADVANCES</th>
                  </tr>
                  <tr className="ps-sub">
                    <th>Description</th><th>Amount</th>
                    <th>Description</th><th>Amount</th>
                    <th>Description</th><th>Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(i => {
                    const e = earnings[i];
                    const d = deductions[i];
                    const a = advances[i];
                    const NOTHING = '*** NOTHING FOLLOWS ***';
                    const cls = (item, list) =>
                      item
                        ? ((item.label || '').length > 18 ? 'long-label' : '')
                        : (i === list.length ? 'ps-nothing' : '');
                    const txt = (item, list) =>
                      item ? item.label : (i === list.length ? NOTHING : '');
                    return (
                      <tr key={i}>
                        <td className={cls(e, earnings)}>{txt(e, earnings)}</td>
                        <td className="ps-num">{e ? amt(e.amount) : ''}</td>

                        <td className={cls(d, deductions)}>{txt(d, deductions)}</td>
                        <td className="ps-num">{d ? amt(d.amount) : ''}</td>

                        {a && a.header ? (
                          <td colSpan={2} className="ps-band">{a.header}</td>
                        ) : (
                          <>
                            <td className={cls(a, advances)}>{txt(a, advances)}</td>
                            <td className="ps-num">{a ? a.amount : ''}</td>
                          </>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="ps-total">
                    <td>Total Compensation</td>
                    <td className="ps-num ps-red">{peso(slip.grossPay)}</td>
                    <td>Deduction</td>
                    <td className="ps-num">{peso(slip.totalDeductions)}</td>
                    <td>Net Pay</td>
                    <td className="ps-num ps-red">{peso(slip.netPay)}</td>
                  </tr>
                </tfoot>
              </table>

              <div className="ps-foot">
                <div className="ps-disclaimer">
                  This payslip is generated for payroll record purposes. Please review the details above and report any discrepancy to the Finance Officer.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PayslipDrilldown;