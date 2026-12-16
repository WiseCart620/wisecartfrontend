import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { Pencil } from 'lucide-react';
import { api } from '../../../services/api';
import { useAuth, can } from '../../../context/AuthContext';
import { inputCls, Modal } from '../../payroll/components/Shared';
import { build1601c } from './bir1601cExport';
import { OV_KEYS, indexOverrides, adjustRow } from './bir1601cOverrides';
import BirReportPage from '../shared/BirReportPage';
import TipCell from '../shared/TipCell';
import { MONTHS, acc, n, r2, shortName } from '../shared/birReportFormat';
import { th, td, tdN, tdT, trHover, trSel } from '../shared/birReportStyles';

// BIR Form 1601-C: monthly remittance of income taxes withheld on compensation.

const HEAD_1601C = ['Basic Pay (Regular Rate, either Monthly or MWE)', 'Overtime Pay', 'Holiday Pay',
  'Night Shift Differential', 'Hazard Pay', 'Absences and Undertime', 'Miscalculation Adjustments', 'Incentives',
  '13th Month Pay (Item 17)', 'De Minimis (Item 18)', 'Total Compensation (Item 14)', 'SSS -EE', 'PHIC -EE', 'HDMF -EE',
  'Statutory Minimum Wage (Item 15)', 'Holiday, Overtime, Night Shift, Hazard (MWE) (Item 16)',
  'Total Mandatory Contributions (Item 19)', 'Non-Taxable Compensation (Item 21)', 'Taxable Compensation (Item 22)',
  'Taxable Compensation but not Subject to Wtax (Item 23)', 'Net Taxable Compensation (Item 24)', 'Withholding Tax', 'NET PAY'];

const exemptOf = (rows) => { const t = rows.find((x) => n(x.rate) > 0); return t ? n(t.lower) : 0; };

const calc1601c = (d, taxRows) => {
  const mwe = !!d.mwe;
  const F = r2(d.basic), G = r2(d.overtime), H = r2(d.holiday), I = r2(d.night), J = r2(d.hazard);
  const K = -r2(d.absUnder), L = r2(n(d.otherEarn) - n(d.otherDed) - n(d.leaveOverdraw)), M = r2(d.incentives), N = r2(d.thirteenth), O = r2(d.deMinimis);
  const P = F + G + H + I + J + K + L + M + N + O;
  const Q = r2(d.sss), R = r2(d.phic), S = r2(d.hdmf);
  const T = mwe ? F : 0;
  const U = mwe ? G + H + I + J + K + L + M : 0;
  const V = mwe ? 0 : Q + R + S;
  const W = T + U + V + N + O;
  const X = P - W;
  const Y = !mwe && X < exemptOf(taxRows) ? X : 0;
  const Z = Y === 0 ? X : 0;
  const AA = r2(d.wht);
  const AB = P - Q - R - S - AA;
  return {
    name: shortName(d), tin: d.tin || '', mwe, details: d.details || {}, emp: d.employeeId, ov: d.ov || {},
    vals: [F, G, H, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, X, Y, Z, AA, AB],
  };
};

const TIP_1601C = {
  1: { keys: ['overtime'] }, 2: { keys: ['holiday'] }, 3: { keys: ['night'] }, 4: { keys: ['hazard'] },
  5: { keys: ['absUnder'], neg: ['absUnder'] },
  6: { keys: ['otherEarn', 'otherDed', 'leaveOverdraw'], neg: ['otherDed', 'leaveOverdraw'] },
  7: { keys: ['incentives'] }, 8: { keys: ['thirteenth'] }, 9: { keys: ['deMinimis'] },
};
const tipLines = (details, c) => {
  const spec = TIP_1601C[c];
  if (!spec || !details) return null;
  return spec.keys.flatMap((k) => (details[k] || []).map((l) => (spec.neg && spec.neg.includes(k) ? { ...l, amount: -n(l.amount) } : l)));
};

// tooltip lines of one cell: pay-entry lines, or the edit / remark when the cell was edited
const cellLines = (r, c) => {
  const base = tipLines(r.details, c) || [];
  const info = OV_KEYS[c] ? r.ov[OV_KEYS[c]] : null;
  if (!info) return base;
  if (info.amount !== null) {
    return [{ label: 'Edited value', amount: info.amount, remarks: [info.remarks, `System value: ${acc(info.system)}`].filter(Boolean).join('\n') }];
  }
  if (base.length) return base.map((l, i) => (i === 0 ? { ...l, remarks: [l.remarks, `Note: ${info.remarks}`].filter(Boolean).join('\n') } : l));
  return [{ label: 'Remarks', amount: r.vals[c], remarks: info.remarks }];
};

const CellEditor = ({ edit, onClose, onDone }) => {
  const [value, setValue] = useState(edit.amount === null ? '' : String(edit.amount));
  const [remarks, setRemarks] = useState(edit.remarks);
  const [busy, setBusy] = useState(false);
  const q = `year=${edit.year}&month=${edit.month}&employeeId=${edit.emp}&colKey=${edit.key}`;
  const save = async () => {
    setBusy(true);
    try {
      const amount = value === '' || Number(value) === edit.system ? null : Number(value);
      await api.put('/payroll/bir/1601c/overrides', {
        year: edit.year, month: edit.month, employeeId: edit.emp, colKey: edit.key, amount, remarks: remarks.trim(),
      });
      toast.success('Saved');
      onDone();
    } catch (e) { toast.error(e.message || 'Failed to save'); setBusy(false); }
  };
  const reset = async () => {
    setBusy(true);
    try { await api.delete(`/payroll/bir/1601c/overrides?${q}`); toast.success('Back to system value'); onDone(); }
    catch (e) { toast.error(e.message || 'Failed to reset'); setBusy(false); }
  };
  return (
    <Modal title={`${edit.name} - ${edit.header}`} subtitle={`${MONTHS[edit.month - 1]} ${edit.year}`} onClose={onClose} maxW="max-w-md">
      <div className="space-y-3">
        <p className="text-xs text-gray-500">System value: <b>{acc(edit.system)}</b>. Leave the amount empty to keep it and only add a remark.</p>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Amount</label>
          <input type="number" step="0.01" className={`${inputCls} !w-full`} value={value} placeholder={String(edit.system)} onChange={(e) => setValue(e.target.value)} />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">Remarks (shown when hovering the number)</label>
          <textarea rows={3} className={`${inputCls} !w-full`} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
        </div>
        <div className="flex justify-between pt-3 border-t">
          <button disabled={busy || (edit.amount === null && !edit.remarks)} onClick={reset} className="px-3 py-2 border border-gray-300 rounded text-sm hover:bg-gray-100 disabled:opacity-40">Reset to system</button>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 border border-gray-300 rounded text-sm">Cancel</button>
            <button disabled={busy} onClick={save} className="px-4 py-2 bg-orange-600 text-white rounded text-sm hover:bg-orange-700 disabled:opacity-50">{busy ? 'Saving...' : 'Save'}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

const Bir1601cPreview = ({ data, year, reload }) => {
  const { user } = useAuth();
  const canEdit = can(user, 'payroll', 'create');
  const months = data.months || [];
  const [m, setM] = useState(() => {
    const i = months.map((x) => (x.rows || []).length > 0).lastIndexOf(true);
    return i < 0 ? 0 : i;
  });
  const [sel, setSel] = useState(null);
  const [edit, setEdit] = useState(null);
  const taxRows = data.settings?.taxTable || [];
  const ovMap = indexOverrides(data.overrides);
  const rows = (months[m]?.rows || []).map((x) => calc1601c(adjustRow(x, m + 1, ovMap), taxRows));
  const totals = HEAD_1601C.map((_, c) => rows.reduce((s, r) => s + r.vals[c], 0));

  const openEdit = (r, c) => {
    const key = OV_KEYS[c];
    const info = r.ov[key];
    setEdit({
      year, month: m + 1, emp: r.emp, key, name: r.name, header: HEAD_1601C[c],
      system: info ? info.system : r.vals[c], amount: info ? info.amount : null, remarks: info ? info.remarks : '',
    });
  };

  return (
    <div>
      <div className="flex flex-wrap gap-1 p-3 border-b border-gray-200">
        {MONTHS.map((name, i) => (
          <button key={name} onClick={() => setM(i)}
            className={`px-3 py-1 rounded text-xs font-medium border ${i === m ? 'bg-orange-600 text-white border-orange-600' : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'} ${!(months[i]?.rows || []).length && i !== m ? 'opacity-50' : ''}`}>
            {name.slice(0, 3).toUpperCase()}
          </button>
        ))}
        {canEdit && <span className="ml-auto self-center text-xs text-gray-500">Double-click a number to edit it or add a remark</span>}
      </div>
      <div className="overflow-auto">
        <table className="min-w-[2400px] text-sm border-collapse">
          <thead>
            <tr>
              <th className={`${th} sticky left-0 z-20 min-w-[48px]`} rowSpan={2}>No.</th>
              <th className={`${th} sticky left-[48px] z-20 min-w-[220px]`} rowSpan={2}>Employee's Name</th>
              <th className={th} rowSpan={2}>Taxpayer's Identification Number</th>
              <th className={th} rowSpan={2}>MWE or NOT</th>
              <th className={`${th} !bg-orange-300`} colSpan={HEAD_1601C.length}>{MONTHS[m].toUpperCase()}</th>
            </tr>
            <tr>{HEAD_1601C.map((h) => <th key={h} className={`${th} min-w-[110px]`}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0
              ? <tr><td colSpan={4 + HEAD_1601C.length} className="px-4 py-10 text-center text-gray-500">No payroll for {MONTHS[m]}</td></tr>
              : rows.map((r, i) => (
                <tr key={i} onClick={() => setSel(i)} className={`group ${trHover} ${sel === i ? trSel : ''}`}>
                  <td className={`${td} text-center sticky left-0 z-10 bg-white min-w-[48px]`}>{i + 1}</td>
                  <td className={`${td} sticky left-[48px] z-10 bg-white min-w-[220px]`}>{r.name}</td>
                  <td className={`${td} text-center`}>{r.tin || <span className="text-amber-600">missing</span>}</td>
                  <td className={`${td} text-center`}>{r.mwe ? 'MWE' : 'NOT'}</td>
                  {r.vals.map((v, c) => {
                    const key = OV_KEYS[c];
                    const editable = canEdit && !!key;
                    const edited = key && r.ov[key];
                    return (
                      <td key={c} className={`${tdN} ${edited ? '!bg-yellow-100' : ''}`} onDoubleClick={editable ? () => openEdit(r, c) : undefined}>
                        <span className="inline-flex items-center justify-end gap-1">
                          {editable && (
                            <button type="button" title="Edit / add remark" onClick={(e) => { e.stopPropagation(); openEdit(r, c); }}
                              className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-orange-600"><Pencil size={11} /></button>
                          )}
                          <TipCell lines={cellLines(r, c)}>{acc(v)}</TipCell>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            <tr>
              <td className={`${td} font-bold bg-green-100 sticky left-0 z-10`} colSpan={4}>TOTAL</td>
              {totals.map((v, c) => <td key={c} className={tdT}>{acc(v)}</td>)}
            </tr>
          </tbody>
        </table>
      </div>
      {edit && <CellEditor edit={edit} onClose={() => setEdit(null)} onDone={() => { setEdit(null); reload(); }} />}
    </div>
  );
};

const BIR_1601C_CONFIG = {
  title: 'BIR Form 1601-C',
  subtitle: 'Monthly remittance return of income taxes withheld on compensation',
  url: '/payroll/bir/1601c',
  fileName: (y) => `1601C Payroll Template ${y}.xlsx`,
  build: build1601c,
  // load manual edits / remarks together with the report (also used by the Excel export)
  enrich: async (d, year) => {
    try {
      const r = await api.get(`/payroll/bir/1601c/overrides?year=${year}`);
      return { ...d, overrides: r && r.success ? (r.data || []) : [] };
    } catch { return { ...d, overrides: [] }; }
  },
  isEmpty: (d) => !(d.months || []).some((m) => (m.rows || []).length),
  missingSetup: (d) => {
    const s = d.settings || {};
    const miss = [];
    if (s.threshold === null || s.threshold === undefined) miss.push('the MWE threshold');
    if (!(s.taxTable || []).length) miss.push('the tax brackets for this year (Tax & Statutory)');
    return miss;
  },
  note: ' Withholding Tax is the amount withheld in your approved payroll runs. Yellow cells were edited by hand.',
};

const Bir1601cPage = () => <BirReportPage config={BIR_1601C_CONFIG} Preview={Bir1601cPreview} />;

export default Bir1601cPage;