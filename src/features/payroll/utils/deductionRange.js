// Does a loan / cash advance deduct on any cutoff touched by the chosen dates?
const cut = (d) => { const [y, m, day] = d.split('-').map(Number); return y * 24 + (m - 1) * 2 + (day > 15 ? 1 : 0); };

export const hitsDateRange = ({ start, end, schedule = 'SPLIT', overrides = [], specialOnly = false, twoCutoffs = false }, from, to) => {
  if (!from && !to) return true;
  const a = from ? cut(from) : 0;
  const b = to ? cut(to) : Infinity;
  const lines = overrides.filter(o => o.date);
  if (schedule !== 'ONE_TIME' && lines.some(o => Number(o.amount) > 0 && cut(o.date) >= a && cut(o.date) <= b)) return true;
  if (specialOnly || !start) return false;
  const first = cut(start);
  let last = end ? Math.max(cut(end), first) : Infinity;
  if (schedule === 'ONE_TIME') last = first;
  else if (twoCutoffs) last = first + 1;
  const replaced = new Set(lines.map(o => cut(o.date)));
  const lo = Math.max(a, first);
  const hi = Math.min(b, last, lo + 600);
  for (let k = lo; k <= hi; k++) {
    const due = schedule === 'SPLIT' || schedule === 'ONE_TIME' || k % 2 === (schedule === 'FIRST_CUTOFF' ? 0 : 1);
    if (due && !replaced.has(k)) return true;
  }
  return false;
};