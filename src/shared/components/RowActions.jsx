// src/components/common/RowActions.jsx
import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical, Pencil, Check, Trash2, Loader2 } from 'lucide-react';

const RowActions = ({
  onView,
  onEdit,
  onConfirm,
  onDelete,
  canEdit = false,
  canDelete = false,
  canConfirm = false,
  showConfirm = false,      // true for PENDING records
  loadingAction = null,     // 'view' | 'edit' | 'confirm' | 'delete' | null
  disabled = false,
  items: customItems = null,
  loading = false,
}) => {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const menuRef = useRef(null);

  const defaultItems = [
    canEdit && { key: 'edit', label: 'Edit', icon: Pencil, onClick: onEdit },
    showConfirm && canConfirm && { key: 'confirm', label: 'Confirm', icon: Check, onClick: onConfirm },
    canDelete && { key: 'delete', label: 'Delete', icon: Trash2, onClick: onDelete, danger: true },
  ].filter(Boolean);

  const items = customItems || defaultItems;

  const toggle = () => {
    if (open) { setOpen(false); return; }
    const r = btnRef.current.getBoundingClientRect();
    const menuW = 176;
    const menuH = items.length * 36 + 12;
    const top = r.bottom + 4 + menuH > window.innerHeight ? r.top - menuH - 4 : r.bottom + 4;
    setPos({ top, left: Math.max(8, r.right - menuW) });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (menuRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    const hide = () => setOpen(false);
    document.addEventListener('mousedown', onDown);
    window.addEventListener('resize', hide);
    window.addEventListener('scroll', hide, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('resize', hide);
      window.removeEventListener('scroll', hide, true);
    };
  }, [open]);

  const busy = disabled || loading || !!loadingAction;

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onView}
        disabled={busy}
        className="h-7 px-3 inline-flex items-center gap-1.5 text-xs font-medium text-gray-800 bg-white border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loadingAction === 'view' && <Loader2 size={12} className="animate-spin" />}
        View
      </button>

      {items.length > 0 && (
        <>
          <button
            ref={btnRef}
            type="button"
            onClick={toggle}
            disabled={busy}
            className="h-7 w-7 inline-flex items-center justify-center text-gray-500 rounded hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
            title="More actions"
          >
            {(loading || (loadingAction && loadingAction !== 'view'))
              ? <Loader2 size={15} className="animate-spin" />
              : <MoreVertical size={16} />}
          </button>

          {open && createPortal(
            <div
              ref={menuRef}
              style={{ position: 'fixed', top: pos.top, left: pos.left, width: 176 }}
              className="z-[9999] bg-white border border-gray-200 rounded-lg shadow-lg py-1.5"
            >
              {items.map(({ key, label, icon: Icon, onClick, danger }, i) => (
                <button
                  key={key ?? i}
                  type="button"
                  onClick={() => { setOpen(false); onClick && onClick(); }}
                  className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-sm text-left hover:bg-gray-50 ${danger ? 'text-red-600' : 'text-gray-800'}`}
                >
                  <Icon size={15} />
                  {label}
                </button>
              ))}
            </div>,
            document.body
          )}
        </>
      )}
    </div>
  );
};

export default RowActions;