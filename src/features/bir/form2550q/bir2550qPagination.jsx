import React from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';

const pagesToShow = (page, count) => {
  if (count <= 7) return Array.from({ length: count }, (_, i) => i + 1);
  const out = [1];
  const s = Math.max(2, page - 1);
  const e = Math.min(count - 1, page + 1);
  if (s > 2) out.push('l');
  for (let i = s; i <= e; i += 1) out.push(i);
  if (e < count - 1) out.push('r');
  out.push(count);
  return out;
};

const btn = (active, disabled) =>
  `h-7 min-w-[28px] px-1.5 inline-flex items-center justify-center text-xs rounded border transition-colors ${
    active ? 'bg-orange-600 border-orange-600 text-white'
      : disabled ? 'bg-gray-50 border-gray-200 text-gray-300 cursor-not-allowed'
        : 'bg-white border-gray-300 text-gray-700 hover:bg-orange-50'}`;

export default function Pagination({ page, pageSize, total, onPage, onSize, unit = 'entries', sizes = [10, 25, 50, 100] }) {
  const count = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(page, count);
  const from = total === 0 ? 0 : (p - 1) * pageSize + 1;
  const to = Math.min(total, p * pageSize);
  return (
    <div className="flex items-center justify-between gap-3 flex-nowrap overflow-x-auto py-1.5 text-xs text-gray-600 flex-shrink-0">
      <div className="whitespace-nowrap">{from}-{to} of {total} {unit}</div>
      <div className="flex items-center gap-1 flex-nowrap">
        <label className="flex items-center gap-1 mr-2 whitespace-nowrap">
          Rows
          <select value={pageSize} onChange={(e) => onSize(Number(e.target.value))}
            className="h-7 border border-gray-300 rounded bg-white text-xs px-1">
            {sizes.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <button type="button" className={btn(false, p === 1)} disabled={p === 1} onClick={() => onPage(1)}><ChevronsLeft size={14} /></button>
        <button type="button" className={btn(false, p === 1)} disabled={p === 1} onClick={() => onPage(p - 1)}><ChevronLeft size={14} /></button>
        {pagesToShow(p, count).map((x) => (typeof x === 'number'
          ? <button type="button" key={x} className={btn(x === p, false)} onClick={() => onPage(x)}>{x}</button>
          : <span key={x} className="px-1 text-gray-400">...</span>))}
        <button type="button" className={btn(false, p === count)} disabled={p === count} onClick={() => onPage(p + 1)}><ChevronRight size={14} /></button>
        <button type="button" className={btn(false, p === count)} disabled={p === count} onClick={() => onPage(count)}><ChevronsRight size={14} /></button>
      </div>
    </div>
  );
}