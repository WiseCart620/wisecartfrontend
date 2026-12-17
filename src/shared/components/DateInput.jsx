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
// Month, day and year are edited separately, so deleting a digit in one part never shifts the others.
const DateInput = ({ value, onChange, onBlur, onKeyDown, className, disabled, placeholder = 'MM/DD/YYYY', min, max, type, ...rest }) => {
  const [text, setText] = useState(toText(value));
  const picker = useRef(null);
  useEffect(() => { setText(toText(value)); }, [value]);

  const emit = (v) => onChange && onChange({ target: { value: v, name: rest.name, id: rest.id, validity: { badInput: false } } });

  // Builds a real date from month/day/year text; returns false when it is not complete yet.
  const commit = (mmS, ddS, yyS) => {
    if (!mmS || !ddS || yyS.length !== 4) return false;
    const y = parseInt(yyS, 10);
    if (y < 1000) return false;
    const m = Math.min(12, Math.max(1, parseInt(mmS, 10)));
    const d = Math.min(lastDay(y, m), Math.max(1, parseInt(ddS, 10)));
    const iso = `${y}-${pad(m)}-${pad(d)}`;
    setText(toText(iso));
    emit(iso);
    return true;
  };

  const handle = (e) => {
    const raw = e.target.value;
    const digits = raw.replace(/\D/g, '');
    if (digits.length === 0) { setText(''); emit(''); return; }

    // pasted ISO date (2026-12-12)
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw);
    if (iso) { commit(iso[2], iso[3], iso[1]); return; }

    const parts = raw.split('/');
    if (parts.length === 3) {
      // segment mode: keep each part where it is
      const mm = parts[0].replace(/\D/g, '').slice(0, 2);
      const dd = parts[1].replace(/\D/g, '').slice(0, 2);
      const yy = parts[2].replace(/\D/g, '').slice(0, 4);
      if (mm.length === 2 && dd.length === 2 && yy.length === 4 && commit(mm, dd, yy)) return;
      setText(`${mm}/${dd}/${yy}`);
      return;
    }

    // typing digits in a row: auto-insert the slashes
    const d8 = digits.slice(0, 8);
    if (d8.length < 8) { setText(mask(d8)); return; }
    if (!commit(d8.slice(0, 2), d8.slice(2, 4), d8.slice(4, 8))) setText(mask(d8));
  };

  const handleBlur = (e) => {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
    if (!(m && commit(m[1], m[2], m[3]))) setText(toText(value));
    if (onBlur) onBlur(e);
  };

  const handleKeyDown = (e) => {
    const el = e.currentTarget;
    if (!e.ctrlKey && !e.metaKey && !e.altKey && el.selectionStart === el.selectionEnd) {
      const pos = el.selectionStart;
      if (e.key === 'Backspace' && pos > 0 && el.value[pos - 1] === '/') {
        e.preventDefault();
        el.setSelectionRange(pos - 1, pos - 1);
      } else if (e.key === 'Delete' && el.value[pos] === '/') {
        e.preventDefault();
        el.setSelectionRange(pos + 1, pos + 1);
      }
    }
    if (onKeyDown) onKeyDown(e);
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
        onBlur={handleBlur} onKeyDown={handleKeyDown} {...rest} />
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