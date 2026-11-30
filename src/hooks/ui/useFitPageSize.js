import { useState, useLayoutEffect, useCallback } from 'react';

// Returns [callbackRef, pageSize]. Put callbackRef on the scrolling table container.
const useFitPageSize = (defaultRowH = 41, min = 5) => {
  const [el, setEl] = useState(null);
  const [size, setSize] = useState(10);

  const calc = useCallback(() => {
    if (!el) return;
    const head = el.querySelector('thead')?.offsetHeight || 36;
    const foot = el.querySelector('tfoot')?.offsetHeight || 0;
    const rows = el.querySelectorAll('tbody tr');
    let row = defaultRowH;
    if (rows.length > 1) {
      const h = rows[0].offsetHeight;
      if (h > 20 && h < 90) row = h;
    }
    const n = Math.max(min, Math.floor((el.clientHeight - head - foot - 2) / row));
    setSize((prev) => (prev === n ? prev : n));
  }, [el, defaultRowH, min]);

  useLayoutEffect(() => {
    if (!el) return undefined;
    calc();
    const ro = new ResizeObserver(calc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el, calc]);

  return [setEl, size];
};

export default useFitPageSize;