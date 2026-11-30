import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, MoreVertical, Loader2 } from 'lucide-react';

const FloatingPanel = ({ anchorRef, onClose, align = 'left', className = '', children }) => {
  const panelRef = useRef(null);
  const [pos, setPos] = useState({ top: -9999, left: -9999 });

  useLayoutEffect(() => {
    const a = anchorRef.current?.getBoundingClientRect();
    const p = panelRef.current?.getBoundingClientRect();
    if (!a || !p) return;
    let left = align === 'right' ? a.right - p.width : a.left;
    left = Math.max(8, Math.min(left, window.innerWidth - p.width - 8));
    let top = a.bottom + 4;
    if (top + p.height > window.innerHeight - 8) top = Math.max(8, a.top - p.height - 4);
    setPos({ top, left });
  }, [anchorRef, align]);

  useEffect(() => {
    const onDown = (e) => {
      if (panelRef.current?.contains(e.target) || anchorRef.current?.contains(e.target)) return;
      onClose();
    };
    const onScroll = (e) => { if (!panelRef.current?.contains(e.target)) onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onClose);
    window.addEventListener('scroll', onScroll, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onClose);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [anchorRef, onClose]);

  return createPortal(
    <div
      ref={panelRef}
      style={{ position: 'fixed', top: pos.top, left: pos.left }}
      className={`z-[60] bg-white border border-gray-200 shadow-xl ${className}`}
    >
      {children}
    </div>,
    document.body
  );
};

export const ProductsPopover = ({ items = [], formatNumber = (n) => n }) => {
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);

  if (!items || items.length === 0) return <span className="text-sm text-gray-400">-</span>;

  const line = (it) => `${it.productName} - ${formatNumber(it.qty)} ${it.uom || ''}`.trim();

  if (items.length === 1) {
    return (
      <div className="text-sm min-w-0" title={line(items[0])}>
        <div className="text-gray-900 font-medium truncate">{line(items[0])}</div>
        {items[0].variation && <div className="text-xs text-gray-500 truncate">{items[0].variation}</div>}
      </div>
    );
  }

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 text-sm text-gray-900 hover:text-gray-700 whitespace-nowrap"
      >
        {items.length} products
        <ChevronDown size={12} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <FloatingPanel anchorRef={btnRef} onClose={() => setOpen(false)} className="w-80 max-w-[90vw] rounded-lg p-1">
          <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
            {items.map((it, i) => (
              <div key={i} className="flex items-start justify-between gap-3 px-2.5 py-1.5">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-gray-900 break-words">{it.productName}</div>
                  {it.variation && <div className="text-[11px] text-gray-500 break-words">{it.variation}</div>}
                </div>
                <div className="text-xs font-semibold text-gray-700 whitespace-nowrap">
                  {formatNumber(it.qty)} {it.uom || ''}
                </div>
              </div>
            ))}
          </div>
        </FloatingPanel>
      )}
    </>
  );
};

export const RowActionsMenu = ({ primary, items = [] }) => {
  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);
  const visible = items.filter((i) => !i.hidden);
  const PIcon = primary?.icon;

  return (
    <div className="flex items-center justify-end gap-1">
      {primary && !primary.hidden && (
        <button
          type="button"
          onClick={primary.onClick}
          className="inline-flex items-center gap-1 h-7 px-2.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50"
        >
          {PIcon && <PIcon size={13} />}
          {primary.label}
        </button>
      )}
      {visible.length > 0 && (
        <>
          <button
            ref={btnRef}
            type="button"
            aria-label="More actions"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center justify-center h-7 w-7 text-gray-500 rounded hover:bg-gray-100"
          >
            <MoreVertical size={16} />
          </button>
          {open && (
            <FloatingPanel anchorRef={btnRef} align="right" onClose={() => setOpen(false)} className="min-w-[160px] rounded-lg py-1">
              {visible.map((it, i) => {
                const Icon = it.icon;
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={it.disabled}
                    onClick={() => { setOpen(false); it.onClick && it.onClick(); }}
                    className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left disabled:opacity-40 disabled:cursor-not-allowed ${it.danger ? 'text-red-600 hover:bg-red-50' : 'text-gray-700 hover:bg-gray-50'}`}
                  >
                    {it.loading ? <Loader2 size={14} className="animate-spin" /> : Icon && <Icon size={14} />}
                    {it.label}
                  </button>
                );
              })}
            </FloatingPanel>
          )}
        </>
      )}
    </div>
  );
};