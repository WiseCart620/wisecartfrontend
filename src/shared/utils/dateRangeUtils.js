// Month is 1-based (1 = January ... 12 = December)
export const lastDayOfMonth = (year, month) => new Date(Number(year), Number(month), 0).getDate();

const pad = (n) => String(n).padStart(2, '0');

export const startOfMonthStr = (year, month) => `${year}-${pad(Number(month))}-01`;

export const endOfMonthStr = (year, month) =>
  `${year}-${pad(Number(month))}-${pad(lastDayOfMonth(year, month))}`;

// '2026-09-31' -> '2026-09-30' (keeps the month, caps the day to that month's last day)
export const clampDateToMonth = (value) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!m) return value;
  const last = lastDayOfMonth(m[1], m[2]);
  return Number(m[3]) > last ? `${m[1]}-${m[2]}-${pad(last)}` : value;
};
// '2026-09-16' -> '2026-09-30' (any day -> last day of that month)
export const snapToMonthEnd = (value) => {
  const m = /^(\d{4})-(\d{2})-\d{2}$/.exec(value || '');
  return m ? endOfMonthStr(m[1], m[2]) : value;
};
// Used by end-date inputs. Valid date -> last day of its month.
// Impossible date typed (e.g. 09/31): the browser reports '' with badInput, so keep the last valid month-end.
export const snapEndInput = (input, prev) => {
  const v = input.value;
  if (v) return snapToMonthEnd(v);
  if (input.validity && input.validity.badInput) return snapToMonthEnd(prev) || prev || '';
  return v;
};