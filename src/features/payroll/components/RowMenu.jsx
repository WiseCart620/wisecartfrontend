import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';

const Items = ({ items, onPick }) => items.map((it) => {
  const Icon = it.icon;
  return (
    <button key={it.label} onClick={() => onPick(it)}
      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition-colors ${it.danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-700 hover:bg-gray-50'}`}>
      <Icon size={15} /> {it.label}
    </button>
  );
});

const useDismiss = (active, onClose) => {
  useEffect(() => {
    if (!active) return undefined;
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('scroll', onClose, true);
    window.addEventListener('resize', onClose);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', onClose, true);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('keydown', key);
    };
  }, [active, onClose]);
};

// "View | â‹®" style kebab menu
const RowMenu = ({ items }) => {
  const [pos, setPos] = useState(null);
  const close = useCallback(() => setPos(null), []);
  useDismiss(!!pos, close);
  const visible = items.filter(Boolean);
  if (!visible.length) return null;

  const open = (e) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    const estH = visible.length * 36 + 8;
    const up = window.innerHeight - r.bottom < estH + 12;
    setPos({ right: window.innerWidth - r.right, ...(up ? { bottom: window.innerHeight - r.top + 4 } : { top: r.bottom + 4 }) });
  };

  return (
    <>
      <button onClick={open} aria-label="More actions" title="More actions"
        className="p-1.5 text-gray-500 hover:bg-gray-100 rounded-md"><MoreVertical size={17} /></button>
      {pos && createPortal(
        <>
          <div className="fixed inset-0 z-[60]" onClick={close} />
          <div className="fixed z-[70] w-48 bg-white border border-gray-200 rounded-lg shadow-lg py-1"
            style={{ top: pos.top, bottom: pos.bottom, right: pos.right }}>
            <Items items={visible} onPick={(it) => { close(); it.onClick(); }} />
          </div>
        </>,
        document.body
      )}
    </>
  );
};

// Professional popover that opens where a row was clicked
export const ActionPopover = ({ pos, title, subtitle, items, onClose: onCloseProp, lock }) => {
  const lockRef = useRef(false);
  lockRef.current = !!lock;
  // while a modal is open beside/above the card, clicks, scroll and Esc must not close it
  const onClose = useCallback(() => { if (!lockRef.current) onCloseProp(); }, [onCloseProp]);
  useDismiss(!!pos, onClose);
  const visible = (items || []).filter(Boolean);
  if (!pos || !visible.length) return null;
  const W = 240;
  const estH = 58 + visible.length * 36;
  const left = Math.max(8, Math.min(pos.x + 8, window.innerWidth - W - 8));
  const top = pos.y + 12 + estH > window.innerHeight ? Math.max(8, pos.y - estH - 8) : pos.y + 12;
  return createPortal(
    <>
      <div className="fixed inset-0 z-[60]" onClick={onClose} />
      <div className="fixed z-[70] bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden"
        style={{ top, left, width: W }}>
        <div className="px-3 py-2.5 bg-gray-50 border-b border-gray-100">
          <div className="text-sm font-semibold text-gray-900 truncate">{title}</div>
          {subtitle && <div className="text-xs text-gray-500 truncate">{subtitle}</div>}
        </div>
        <div className="py-1">
          <Items items={visible} onPick={(it) => { if (!it.keep) onCloseProp(); it.onClick(); }} />
        </div>
      </div>
    </>,
    document.body
  );
};

export default RowMenu;