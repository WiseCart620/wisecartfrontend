import React, { useEffect, useRef, useState } from 'react';

const API = import.meta.env.VITE_API_BASE_URL || 'https://backend.wisecart.ph/api';
const NOTICE_URL = API.replace(/\/$/, '') + '/maintenance-notice';
const FIELD_ONLY = import.meta.env.VITE_FIELD_ONLY === 'true';
const POLL_MS = 30000;
const fmt = (d) => new Date(d).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
const cd = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s % 60).padStart(2, '0')}s`;
};

const MaintenanceNotice = () => {
  const [notice, setNotice] = useState(null);
  const [now, setNow] = useState(Date.now());
  const ref = useRef(null);
  const skip = FIELD_ONLY || window.Capacitor?.isNativePlatform?.() || window.location.pathname.startsWith('/field');

  useEffect(() => {
    if (skip) return undefined;
    let stop = false;
    const check = async () => {
      try {
        const res = await fetch(NOTICE_URL, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (stop) return;
        const expired = data.endsAt && Date.now() > new Date(data.endsAt).getTime();
        setNotice(!data.active || expired ? null : data);
      } catch { /* ignore network errors, try again next poll */ }
    };
    check();
    const timer = setInterval(check, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { stop = true; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [skip]);

  useEffect(() => {
    if (!notice) return undefined;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [notice]);

  // push the page down so the banner does not cover the content
  useEffect(() => {
    if (!notice || !ref.current) return undefined;
    const el = ref.current;
    const apply = () => { document.body.style.paddingTop = el.offsetHeight + 'px'; document.documentElement.style.setProperty('--banner-h', el.offsetHeight + 'px'); };
    apply();
    window.addEventListener('resize', apply);
    return () => { window.removeEventListener('resize', apply); document.body.style.paddingTop = ''; document.documentElement.style.removeProperty('--banner-h'); };
  }, [notice]);

  if (skip || !notice) return null;

  const start = notice.startsAt ? new Date(notice.startsAt).getTime() : null;

  return (
    <div ref={ref} className="fixed inset-x-0 top-0 z-[9999] bg-orange-600 px-4 py-2 text-white shadow-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm">
        <span className="font-semibold">{notice.title || 'Scheduled Maintenance'}</span>
        {notice.message && <span className="whitespace-pre-line">{notice.message}</span>}
        {start && (
          <span className="rounded bg-black/25 px-2 py-0.5 font-semibold tabular-nums">
            {now < start ? `Starts in ${cd(start - now)}` : 'Maintenance in progress'}
          </span>
        )}
        {notice.startsAt && <span>Starts: {fmt(notice.startsAt)}</span>}
        {notice.endsAt && <span>Expected end: {fmt(notice.endsAt)}</span>}
      </div>
    </div>
  );
};

export default MaintenanceNotice;