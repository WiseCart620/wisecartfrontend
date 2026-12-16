import React, { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';

const pad = (n) => String(n).padStart(2, '0');
const lastDay = (y, m) => new Date(y, m, 0).getDate();
const toText = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[2]}/${m[3]}/${m[1]}` : '';
};
const mask = (digits) => {
  const d = digits.slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
};

// Drop-in for <input type="date">. A day that does not exist in the month (09/31) becomes the last day (09/30).
const DateInput = ({ value, onChange, className, disabled, placeholder = 'MM/DD/YYYY', min, max, type, ...rest }) => {
  const [text, setText] = useState(toText(value));
  const picker = useRef(null);
  useEffect(() => { setText(toText(value)); }, [value]);

  const emit = (v) => onChange && onChange({ target: { value: v, name: rest.name, id: rest.id, validity: { badInput: false } } });

  const handle = (e) => {
    const digits = e.target.value.replace(/\D/g, '');
    if (digits.length < 8) {
      setText(mask(digits));
      if (digits.length === 0) emit('');
      return;
    }
    const m = Math.min(12, Math.max(1, parseInt(digits.slice(0, 2), 10)));
    const y = parseInt(digits.slice(4, 8), 10);
    if (y < 1000) { setText(mask(digits)); return; }
    const d = Math.min(lastDay(y, m), Math.max(1, parseInt(digits.slice(2, 4), 10)));
    const iso = `${y}-${pad(m)}-${pad(d)}`;
    setText(toText(iso));
    emit(iso);
  };

  const openPicker = () => {
    const el = picker.current;
    if (!el || disabled) return;
    try { el.showPicker ? el.showPicker() : el.click(); } catch { el.click(); }
  };

  return (
    <span className={`relative inline-flex items-center ${/\bp-0\b/.test(className || '') ? '' : 'w-full'}`}>
      <input type="text" inputMode="numeric" autoComplete="off" className={className} disabled={disabled}
        style={/\bp-0\b/.test(className || '') ? undefined : { paddingRight: 30 }} placeholder={placeholder} value={text} onChange={handle}
        onBlur={() => setText(toText(value))} {...rest} />
      <span className={/\bp-0\b/.test(className || '') ? 'relative ml-1 inline-flex' : 'absolute right-2 top-1/2 inline-flex -translate-y-1/2'}>
        <button type="button" tabIndex={-1} disabled={disabled} onClick={openPicker}
          className="text-gray-500 hover:text-gray-700 disabled:opacity-40" aria-label="Open calendar">
          <Calendar size={14} />
        </button>
        <input ref={picker} type="date" tabIndex={-1} aria-hidden="true" min={min} max={max}
          value={value || ''} onChange={(e) => emit(e.target.value)}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0" />
      </span>
    </span>
  );
};

export default DateInput;