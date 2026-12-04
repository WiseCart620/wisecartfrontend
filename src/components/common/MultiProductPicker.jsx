import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, Package } from 'lucide-react';

const sameItem = (it, o) =>
  it.productId === o.parentProductId && (it.variationId ?? null) === (o.variationId ?? null);

const MultiProductPicker = ({
  options = [],
  existingItems = [],
  onAdd,
  disabled = false,
  disabledHint = '',
  loading = false,
  activeCompanyId = null,
  placeholder = 'Select products to add...',
}) => {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState([]);
  const [rect, setRect] = useState(null);
  const ref = useRef(null);
  const panelRef = useRef(null);

  useEffect(() => {
    const out = (e) => {
      if ((ref.current && ref.current.contains(e.target)) || (panelRef.current && panelRef.current.contains(e.target))) return;
      setOpen(false);
    };
    document.addEventListener('mousedown', out);
    return () => document.removeEventListener('mousedown', out);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const update = () => { if (ref.current) setRect(ref.current.getBoundingClientRect()); };
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open]);

  useEffect(() => { if (disabled || loading) setOpen(false); }, [disabled, loading]);

  const q = search.trim().toLowerCase();
  const filtered = options.filter((o) => {
    if (!q) return true;
    let csku = false;
    if (o.companySkus) {
      const list = activeCompanyId != null
        ? [o.companySkus[activeCompanyId] ?? o.companySkus[String(activeCompanyId)]]
        : Object.values(o.companySkus);
      csku = list.some((s) => s && String(s).toLowerCase().includes(q));
    }
    return [o.name, o.fullName, o.subLabel, o.variationLabel, o.sku, o.upc]
      .some((v) => v && String(v).toLowerCase().includes(q)) || csku;
  });

  const isAdded = (o) => existingItems.some((it) => sameItem(it, o));
  const selectable = filtered.filter((o) => !isAdded(o));
  const allPicked = selectable.length > 0 && selectable.every((o) => picked.includes(o.id));

  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleAll = () => {
    const ids = selectable.map((o) => o.id);
    setPicked((p) => (allPicked ? p.filter((x) => !ids.includes(x)) : [...new Set([...p, ...ids])]));
  };

  const confirm = () => {
    const chosen = options.filter((o) => picked.includes(o.id) && !isAdded(o));
    if (!chosen.length) return;
    const res = onAdd(chosen);
    if (res === false) return;
    setPicked([]);
    setSearch('');
    setOpen(false);
  };

  const panelStyle = (() => {
    if (!rect) return { display: 'none' };
    const width = Math.min(Math.max(rect.width, 380), 640, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const below = window.innerHeight - rect.bottom;
    const flip = below < 380 && rect.top > below;
    return { position: 'fixed', left, width, ...(flip ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) };
  })();

  const off = disabled || loading;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={off}
        onClick={() => setOpen((o) => !o)}
        title={disabled ? disabledHint : ''}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm text-left border border-gray-300 rounded ${off ? 'bg-gray-100 cursor-not-allowed text-gray-400' : 'bg-white hover:border-orange-400'}`}
      >
        <span className="truncate">
          {loading ? 'Loading...' : disabled && disabledHint ? disabledHint : picked.length ? `${picked.length} selected` : placeholder}
        </span>
        <ChevronDown size={16} className={`text-gray-400 flex-shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && !off && createPortal(
        <div ref={panelRef} style={panelStyle} className="z-[100] bg-white border border-gray-200 rounded-lg shadow-xl flex flex-col">
          <div className="p-2 border-b border-gray-100">
            <div className="relative">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                autoFocus
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, UPC, SKU, variation, or company SKU..."
                className="w-full pl-8 pr-2 py-1.5 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
              />
            </div>
            <div className="flex items-center justify-between mt-1.5 px-0.5">
              <button type="button" onClick={toggleAll} disabled={!selectable.length}
                className="text-xs font-medium text-orange-600 hover:text-orange-800 disabled:text-gray-300">
                {allPicked ? 'Clear shown' : `Select all shown (${selectable.length})`}
              </button>
              {picked.length > 0 && (
                <button type="button" onClick={() => setPicked([])} className="text-xs text-gray-500 hover:text-red-600">Clear all</button>
              )}
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto divide-y divide-gray-100">
            {filtered.length === 0 ? (
              <div className="px-3 py-6 text-center text-sm text-gray-400">No products found</div>
            ) : filtered.map((o, i) => {
              const added = isAdded(o);
              const sub = o.subLabel && o.subLabel !== 'No variations' ? o.subLabel : o.variationLabel && o.variationLabel !== 'No variations' ? o.variationLabel : '';
              return (
                <label key={`${o.id}-${i}`}
                  className={`flex items-start gap-2.5 px-3 py-2 text-sm ${added ? 'bg-gray-50 text-gray-400 cursor-not-allowed' : 'hover:bg-orange-50 cursor-pointer'}`}>
                  <input type="checkbox" className="mt-0.5 checkbox-orange" disabled={added}
                    checked={added || picked.includes(o.id)} onChange={() => toggle(o.id)} />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium leading-snug break-words">{o.fullName || o.name}{sub && <span className="text-orange-600"> ({sub})</span>}</div>
                    <div className="text-[11px] text-gray-400 break-all">SKU: {o.sku || 'N/A'} - UPC: {o.upc || 'N/A'}</div>
                  </div>
                  {added && <span className="text-[11px] text-gray-400 whitespace-nowrap">Already added</span>}
                </label>
              );
            })}
          </div>

          <div className="p-2 border-t border-gray-100 flex items-center justify-between gap-2">
            <span className="text-xs text-gray-500">{picked.length} selected</span>
            <button type="button" onClick={confirm} disabled={!picked.length}
              className="flex items-center gap-1.5 px-4 py-1.5 text-sm font-semibold text-white bg-orange-600 rounded hover:bg-orange-700 disabled:opacity-40 disabled:cursor-not-allowed">
              <Package size={14} /> Add {picked.length || ''} to List
            </button>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default MultiProductPicker;