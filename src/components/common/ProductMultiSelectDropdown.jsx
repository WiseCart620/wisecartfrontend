import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Search, ChevronDown, X } from 'lucide-react';

const ProductMultiSelectDropdown = ({
    options,
    selectedIds = [],
    onChange,
    placeholder = 'All Products',
    searchPlaceholder = 'Search by name, SKU, or UPC...',
    disabled = false,
    emptyMeansAll = false,
}) => {
    const [open, setOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [rect, setRect] = useState(null);
    const ref = useRef(null);
    const panelRef = useRef(null);
    const inputRef = useRef(null);

    useEffect(() => {
        const handleClickOutside = (e) => {
            if ((ref.current && ref.current.contains(e.target)) || (panelRef.current && panelRef.current.contains(e.target))) return;
            setOpen(false);
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

    // keep the floating panel anchored to the field; nothing in the page layout moves
    useEffect(() => {
        if (!open) { setSearch(''); return undefined; }
        const update = () => { if (ref.current) setRect(ref.current.getBoundingClientRect()); };
        update();
        window.addEventListener('resize', update);
        window.addEventListener('scroll', update, true);
        const id = setTimeout(() => { if (inputRef.current) inputRef.current.focus({ preventScroll: true }); }, 0);
        return () => {
            clearTimeout(id);
            window.removeEventListener('resize', update);
            window.removeEventListener('scroll', update, true);
        };
    }, [open]);

    // when the parent treats an empty selection as "all products", show everything as ticked
    const implicitAll = emptyMeansAll && selectedIds.length === 0;
    const isChecked = (id) => implicitAll || selectedIds.includes(id);

    const searchLower = search.toLowerCase();
    const filtered = options.filter(o =>
        !search ||
        o.name?.toLowerCase().includes(searchLower) ||
        o.fullName?.toLowerCase().includes(searchLower) ||
        o.sku?.toLowerCase().includes(searchLower) ||
        o.upc?.toLowerCase().includes(searchLower) ||
        o.subLabel?.toLowerCase().includes(searchLower)
    );

    const sortedFiltered = [...filtered].sort((a, b) => {
        const aSelected = isChecked(a.id);
        const bSelected = isChecked(b.id);
        if (aSelected && !bSelected) return -1;
        if (!aSelected && bSelected) return 1;
        return 0;
    });

    const allSelected = filtered.length > 0 && filtered.every(o => isChecked(o.id));

    const toggle = (id) => {
        if (implicitAll) {
            // everything was ticked: unticking one means "all except this one"
            onChange(options.filter(o => o.id !== id).map(o => o.id));
            return;
        }
        onChange(selectedIds.includes(id) ? selectedIds.filter(x => x !== id) : [...selectedIds, id]);
    };

    const toggleAll = () => {
        if (implicitAll) return;
        const ids = filtered.map(o => o.id);
        if (allSelected) onChange(selectedIds.filter(id => !ids.includes(id)));
        else onChange([...new Set([...selectedIds, ...ids])]);
    };

    const hasVariation = (o) => o?.subLabel && o.subLabel !== 'No variations';

    const label = selectedIds.length === 0
        ? placeholder
        : selectedIds.length === 1
            ? (() => {
                const o = options.find(x => x.id === selectedIds[0]);
                if (!o) return '1 selected';
                return hasVariation(o) ? `${o.name} - ${o.subLabel}` : o.name;
            })()
            : `${selectedIds.length} selected`;

    const panelStyle = (() => {
        if (!rect) return { display: 'none' };
        const width = Math.min(Math.max(rect.width, 300), 380, window.innerWidth - 16);
        const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
        const below = window.innerHeight - rect.bottom;
        const flip = below < 300 && rect.top > below;
        return { position: 'fixed', left, width, ...(flip ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) };
    })();

    return (
        <div className="relative" ref={ref}>
            <button
                type="button"
                disabled={disabled}
                onClick={() => !disabled && setOpen(o => !o)}
                className={`w-full min-h-[36px] flex items-center justify-between gap-2 px-3 py-1.5 text-sm text-left border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500 ${disabled ? 'bg-gray-100 cursor-not-allowed text-gray-400' : 'bg-white'}`}
            >
                <span title={label} className={`flex-1 min-w-0 truncate ${disabled ? 'text-gray-400' : selectedIds.length ? 'text-gray-900' : 'text-gray-400'}`}>
                    {label}
                </span>
                <div className="flex items-center gap-1 flex-shrink-0">
                    {!disabled && selectedIds.length > 0 && (
                        <X
                            size={14}
                            className="text-gray-400 hover:text-red-500"
                            onClick={(e) => { e.stopPropagation(); onChange([]); }}
                        />
                    )}
                    <ChevronDown size={14} className="text-gray-400" />
                </div>
            </button>

            {open && !disabled && createPortal(
                <div ref={panelRef} style={panelStyle}
                    className="z-[100] bg-white border border-gray-200 rounded-lg shadow-xl p-1.5">
                    <div className="relative mb-1.5">
                        <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                            ref={inputRef}
                            type="text"
                            placeholder={searchPlaceholder}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-6 pr-2 py-1 border border-gray-300 rounded text-xs focus:ring-2 focus:ring-orange-500 focus:border-orange-500 outline-none"
                        />
                    </div>

                    {filtered.length > 0 && (
                        <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={toggleAll}
                            className="w-full text-left text-xs text-orange-600 hover:text-orange-800 hover:bg-orange-50 font-medium mb-1 px-2 py-1.5 rounded"
                        >
                            {implicitAll ? `All ${options.length} selected (no filter)` : allSelected ? 'Clear all' : `Select all (${filtered.length})`}
                        </button>
                    )}

                    <div className="max-h-56 overflow-y-auto divide-y divide-gray-100">
                        {sortedFiltered.length === 0 ? (
                            <div className="px-2 py-3 text-xs text-gray-400 italic text-center">No products found</div>
                        ) : (
                            sortedFiltered.map(o => (
                                <label key={o.id} className="flex items-start gap-2 px-1.5 py-1 text-xs hover:bg-orange-50 cursor-pointer rounded">
                                    <input
                                        type="checkbox"
                                        checked={isChecked(o.id)}
                                        onChange={() => toggle(o.id)}
                                        className="checkbox-orange mt-0.5"
                                    />
                                    <div className="flex-1 min-w-0">
                                        <div className="text-gray-800 whitespace-normal break-words leading-snug">
                                            {o.name}
                                            {hasVariation(o) && (
                                                <span className="text-orange-600"> ({o.subLabel})</span>
                                            )}
                                        </div>
                                        <div className="text-[10px] text-gray-400 whitespace-normal break-all leading-tight">
                                            SKU: {o.sku || 'N/A'} - UPC: {o.upc || 'N/A'}
                                        </div>
                                    </div>
                                </label>
                            ))
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default ProductMultiSelectDropdown;