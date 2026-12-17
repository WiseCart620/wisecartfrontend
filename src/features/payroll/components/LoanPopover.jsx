import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Eye, Wallet, Edit2, Ban, RotateCcw, Trash2, Paperclip } from 'lucide-react';
import { money } from './Shared';

const fmtShort = (d) => (d ? new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '-');
const SCHED = { SPLIT: 'both cutoffs', FIRST_CUTOFF: '15th only', SECOND_CUTOFF: '30th only', ONE_TIME: 'one-time' };
const DOT = { ACTIVE: 'bg-green-500', PAID: 'bg-gray-400', CANCELLED: 'bg-gray-300' };
const LABEL = { ACTIVE: 'Active', PAID: 'Paid', CANCELLED: 'Cancelled' };

const Btn = ({ icon: Icon, label, onClick, danger }) => (
  <button onClick={onClick}
    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium border rounded transition-colors ${danger ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-gray-200 text-gray-700 hover:bg-gray-50'}`}>
    <Icon size={12} /> {label}
  </button>
);

export const loanPopoverLayout = (pos) => {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const W = vw >= 1536 ? 640 : vw >= 1024 ? 560 : Math.min(460, vw - 16);
  const left = Math.max(8, Math.min(pos.x - 40, vw - W - 8));
  const room = vh - pos.y;
  const up = room < 340 && pos.y > room;
  const maxH = Math.max(160, (up ? pos.y : room) - 28);
  return { vw, vh, W, left, up, maxH };
};

// Where a modal goes so it sits beside the card (right side first, then left). null = no room.
export const loanSideAnchor = (pos) => {
  const L = loanPopoverLayout(pos);
  const gap = 12, min = 380, want = 672;
  const top = L.up ? 12 : pos.y + 12;
  const maxHeight = Math.max(240, L.vh - top - 12);
  const rightRoom = L.vw - (L.left + L.W + gap) - 8;
  if (rightRoom >= min) return { left: L.left + L.W + gap, top, width: Math.min(want, rightRoom), maxHeight };
  const leftRoom = L.left - gap - 8;
  if (leftRoom >= min) {
    const w = Math.min(want, leftRoom);
    return { left: L.left - gap - w, top, width: w, maxHeight };
  }
  return null;
};
const LoanPopover = ({ pos, group, canEdit, nameOf, lock, onClose, onView, onPayments, onEdit, onCancel, onReactivate, onDelete, onDoc }) => {
  const ref = useRef(null);
  const lockRef = useRef(false);
  lockRef.current = !!lock;

  useEffect(() => {
    const away = (e) => { if (lockRef.current) return; if (ref.current && ref.current.contains(e.target)) return; onClose(); };
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('scroll', away, true);
    window.addEventListener('resize', onClose);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', away, true);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('keydown', key);
    };
  }, [onClose]);

  if (!pos || !group) return null;

  const { vh, W, left, up, maxH } = loanPopoverLayout(pos);
  const arrowX = Math.max(16, Math.min(pos.x - left, W - 16));
  const place = up ? { bottom: vh - pos.y + 12 } : { top: pos.y + 12 };
  const live = group.rows.filter((r) => r.status !== 'CANCELLED');
  const active = group.rows.filter((r) => r.status === 'ACTIVE').length;
  const balance = live.reduce((s, r) => s + Number(r.remainingBalance || 0), 0);
  const act = (fn, r) => { onClose(); fn(r); };
  const keep = (fn, r) => fn(r); // View / Payments / Edit: the card stays open

  return createPortal(
    <>
      <div className="fixed inset-0 z-[60]" onClick={onClose} />
      <div ref={ref} className="fixed z-[70]" style={{ left, width: W, ...place }}>
        <div className="bg-white border border-gray-200 rounded-lg shadow-xl flex flex-col overflow-hidden" style={{ maxHeight: maxH }}>
          <div className="px-3 py-2 bg-gray-50 border-b border-gray-100 flex-shrink-0">
            <div className="text-sm font-semibold text-gray-900 truncate">{group.employeeName}</div>
            <div className="text-xs text-gray-500">
              {active} active loan{active === 1 ? '' : 's'} {'\u00b7'} Balance {money(balance)}
            </div>
          </div>
          <div className="overflow-y-auto">
            {group.rows.map((r) => {
              const pct = Number(r.amount) > 0 ? Math.min(100, Math.round((Number(r.totalPaid || 0) / Number(r.amount)) * 100)) : 0;
              const hasDoc = r.docReference && r.docReference.startsWith('contracts/');
              return (
                <div key={r.id} className="px-3 py-2.5 border-b border-gray-100 last:border-b-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-gray-900 truncate">{nameOf(r)}</div>
                      <div className="text-[11px] text-gray-500">
                        {money(r.amortization)} per month {'\u00b7'} {SCHED[r.deductionSchedule] || r.deductionSchedule || '-'}
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-700 flex-shrink-0">
                      <span className={`w-1.5 h-1.5 rounded-full ${DOT[r.status] || 'bg-gray-300'}`} />
                      {LABEL[r.status] || r.status}
                    </span>
                  </div>
                  <div className="mt-1.5 grid grid-cols-3 gap-2 text-[11px]">
                    <div><div className="text-gray-400">Amount</div><div className="font-medium text-gray-900 tabular-nums">{money(r.amount)}</div></div>
                    <div><div className="text-gray-400">Paid</div><div className="font-medium text-gray-900 tabular-nums">{money(r.totalPaid)}</div></div>
                    <div><div className="text-gray-400">Balance</div><div className="font-semibold text-gray-900 tabular-nums">{money(r.remainingBalance)}</div></div>
                  </div>
                  <div className="mt-1.5 h-1 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-gray-700 rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 text-[11px] text-gray-400">{fmtShort(r.startTerm)} to {fmtShort(r.endTerm)}</div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <Btn icon={Eye} label="View" onClick={() => keep(onView, r)} />
                    <Btn icon={Wallet} label="Payments" onClick={() => keep(onPayments, r)} />
                    {hasDoc && <Btn icon={Paperclip} label="Document" onClick={() => act(onDoc, r)} />}
                    {canEdit && r.status === 'ACTIVE' && <Btn icon={Edit2} label="Edit" onClick={() => keep(onEdit, r)} />}
                    {canEdit && r.status === 'ACTIVE' && <Btn icon={Ban} label="Cancel" danger onClick={() => act(onCancel, r)} />}
                    {canEdit && r.status === 'CANCELLED' && <Btn icon={RotateCcw} label="Enable" onClick={() => act(onReactivate, r)} />}
                    {canEdit && r.status === 'CANCELLED' && <Btn icon={Trash2} label="Delete" danger onClick={() => act(onDelete, r)} />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        {/* arrow linking the tooltip to the clicked name */}
        <span aria-hidden="true"
          className={`absolute w-3 h-3 rotate-45 border-gray-200 ${up ? 'bg-white border-r border-b' : 'bg-gray-50 border-l border-t'}`}
          style={{ left: arrowX - 6, ...(up ? { bottom: -6 } : { top: -6 }) }} />
      </div>
    </>,
    document.body
  );
};

export default LoanPopover;