import { n, r2 } from '../shared/birReportFormat';

// index = column position in HEAD_1601C (0 = Basic ... 21 = Withholding Tax); null = formula column
export const OV_KEYS = ['basic', 'overtime', 'holiday', 'night', 'hazard', 'absUnder', 'adj', 'incentives',
  'thirteenth', 'deMinimis', null, 'sss', 'phic', 'hdmf', null, null, null, null, null, null, null, 'wht', null];
export const KEY_IDX = Object.fromEntries(OV_KEYS.map((k, i) => [k, i]).filter(([k]) => k));

// value shown in the table for each key (before any edit)
const SYS = {
  basic: (d) => r2(d.basic), overtime: (d) => r2(d.overtime), holiday: (d) => r2(d.holiday),
  night: (d) => r2(d.night), hazard: (d) => r2(d.hazard), absUnder: (d) => -r2(d.absUnder),
  adj: (d) => r2(n(d.otherEarn) - n(d.otherDed) - n(d.leaveOverdraw)),
  incentives: (d) => r2(d.incentives), thirteenth: (d) => r2(d.thirteenth), deMinimis: (d) => r2(d.deMinimis),
  sss: (d) => r2(d.sss), phic: (d) => r2(d.phic), hdmf: (d) => r2(d.hdmf), wht: (d) => r2(d.wht),
};
// write an edited value back into the raw row fields
const APPLY = {
  basic: (d, v) => { d.basic = v; }, overtime: (d, v) => { d.overtime = v; }, holiday: (d, v) => { d.holiday = v; },
  night: (d, v) => { d.night = v; }, hazard: (d, v) => { d.hazard = v; }, absUnder: (d, v) => { d.absUnder = -v; },
  adj: (d, v) => { d.otherEarn = v; d.otherDed = 0; d.leaveOverdraw = 0; },
  incentives: (d, v) => { d.incentives = v; }, thirteenth: (d, v) => { d.thirteenth = v; }, deMinimis: (d, v) => { d.deMinimis = v; },
  sss: (d, v) => { d.sss = v; }, phic: (d, v) => { d.phic = v; }, hdmf: (d, v) => { d.hdmf = v; }, wht: (d, v) => { d.wht = v; },
};

export const indexOverrides = (list) => {
  const m = new Map();
  (Array.isArray(list) ? list : Array.isArray(list?.data) ? list.data : []).forEach((o) => m.set(`${o.month}|${o.employeeId}|${o.colKey}`, o));
  return m;
};

// returns a copy of the row with edited values applied, plus row.ov = { key: { amount, remarks, system } }
export const adjustRow = (d, month, map) => {
  const out = { ...d };
  const ov = {};
  OV_KEYS.forEach((k) => {
    if (!k) return;
    const o = map.get(`${month}|${d.employeeId}|${k}`);
    if (!o) return;
    ov[k] = { amount: o.amount === null || o.amount === undefined ? null : n(o.amount), remarks: o.remarks || '', system: SYS[k](d) };
    if (ov[k].amount !== null) APPLY[k](out, r2(ov[k].amount));
  });
  out.ov = ov;
  return out;
};

const f2 = (v) => n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Excel note text for an edited cell
export const ovNote = (info) => [
  info.amount !== null ? `Edited: ${f2(info.amount)} (system: ${f2(info.system)})` : 'Remarks',
  info.remarks,
].filter(Boolean).join('\n');