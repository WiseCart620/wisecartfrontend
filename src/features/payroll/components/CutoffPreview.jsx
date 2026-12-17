import React from 'react';
import { money } from './Shared';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const idx = (d) => { const [y, m, day] = d.split('-').map(Number); return y * 24 + (m - 1) * 2 + (day > 15 ? 1 : 0); };
const label = (k) => `${MONTHS[Math.floor((k % 24) / 2)]} ${Math.floor(k / 24)}, ${k % 2 ? '30th' : '15th'} cutoff`;
const cents = (v) => Math.round(Number(v || 0) * 100);

const plan = (form) => {
  const sch = form.deductionSchedule || 'SPLIT';
  const specials = form.overrides.filter(o => o.date && o.amount !== '');
  if (form.specialOnly) {
    return { rows: specials.map(o => [idx(o.date), cents(o.amount)]).sort((a, b) => a[0] - b[0]) };
  }
  const total = cents(form.amount);
  const first = form.startTerm || form.dateReleased;
  if (total <= 0 || !first) return null;
  if (sch === 'ONE_TIME') return { text: `${money(total / 100)} once` };
  if (!form.endTerm || form.endTerm <= first) {
    return sch === 'SPLIT'
      ? { text: `${money(total / 200)} per cutoff, 2 cutoffs within 1 month` }
      : { text: `${money(total / 100)} once, on the ${sch === 'FIRST_CUTOFF' ? '15th' : '30th'} cutoff` };
  }
  const keys = [];
  for (let k = idx(first); k <= idx(form.endTerm) && keys.length < 600; k++) {
    if (sch === 'SPLIT' || k % 2 === (sch === 'FIRST_CUTOFF' ? 0 : 1)) keys.push(k);
  }
  if (!keys.length) return null;
  const fixed = new Map(specials.map(o => [idx(o.date), cents(o.amount)]).filter(([k]) => keys.includes(k)));
  const others = keys.length - fixed.size;
  let rest = total - [...fixed.values()].reduce((a, b) => a + b, 0);
  if (rest < 0) return { text: 'Special deductions are more than the amount' };
  const per = others ? Math.ceil(rest / others) : 0;
  const rows = keys.map(k => {
    if (fixed.has(k)) return [k, fixed.get(k)];
    const amt = Math.min(per, rest);
    rest -= amt;
    return [k, amt];
  });
  return { rows, per: others ? per : null };
};

const CutoffPreview = ({ form }) => {
  const p = plan(form);
  if (!p || (p.rows && !p.rows.length)) return null;
  return (
    <div className="border border-orange-200 bg-orange-50 rounded-lg p-3">
      <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Deduction per cutoff</div>
      {p.text && <div className="mt-1 text-sm font-semibold text-gray-900">{p.text}</div>}
      {p.rows && (
        <>
          <div className="mt-1 text-sm font-semibold text-gray-900">
            {p.per ? `${money(p.per / 100)} per cutoff, ` : ''}{p.rows.length} cutoff{p.rows.length === 1 ? '' : 's'}
          </div>
          <div className="mt-2 max-h-40 overflow-y-auto bg-white rounded border border-orange-100 divide-y divide-gray-100">
            {p.rows.map(([k, amt], i) => (
              <div key={i} className="flex justify-between px-3 py-1.5 text-sm">
                <span className="text-gray-600">{label(k)}</span>
                <span className="tabular-nums text-gray-900">{money(amt / 100)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export default CutoffPreview;