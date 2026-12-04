import React from 'react';

export const TABLE_CSS = `
  .tb-root { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .tb-bar { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; padding: 4px 0 6px; overflow-x: auto; flex-shrink: 0; white-space: nowrap; }
  .tb-bar label { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #6b7280; }
  .tb-search { flex: 1 1 160px; min-width: 120px; }
  .tb-note { font-size: 11px; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: 4px; flex-shrink: 0; }
  .tb-card { flex: 1; min-height: 0; overflow: auto; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; }
  .tb-table { width: 100%; border-collapse: separate; border-spacing: 0; table-layout: fixed; font-size: 12px; }
  .tb-table th, .tb-table td { padding: 4px 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border-bottom: 1px solid #f3f4f6; vertical-align: middle; }
  .tb-table th { position: sticky; top: 0; z-index: 3; background: #f9fafb; font-size: 11px; font-weight: 600; color: #374151; white-space: normal; line-height: 1.2; text-align: left; border-bottom: 1px solid #e5e7eb; }
  .tb-table .n { text-align: right; font-variant-numeric: tabular-nums; }
  .tb-table .c { text-align: center; }
  .tb-table tr.band td { background: #f3f4f6; font-weight: 700; }
  .tb-table tr.sep td { border-top: 2px solid #111827; }
  .tb-table tr.dim td { opacity: 0.5; }
  .tb-table tfoot td { position: sticky; bottom: 0; z-index: 3; background: #f9fafb; font-weight: 600; border-top: 1px solid #e5e7eb; border-bottom: none; }
  .tb-table td select { height: 22px; max-width: 100%; font-size: 11px; border: 1px solid #e5e7eb; border-radius: 4px; background: #fff; }
`;

export const Sel = ({ value, onChange, options, ...rest }) => (
  <select className="bir-in" value={value} onChange={(e) => onChange(e.target.value)} {...rest}>
    {Object.entries(options).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
  </select>
);

export const NF = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });