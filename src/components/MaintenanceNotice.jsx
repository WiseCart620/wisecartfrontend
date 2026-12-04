import React, { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_BASE_URL || 'https://backend.wisecart.ph/api';
const NOTICE_URL = API.replace(/\/$/, '') + '/maintenance-notice';
const FIELD_ONLY = import.meta.env.VITE_FIELD_ONLY === 'true';
const POLL_MS = 30000;
const KEY = 'maintenance-notice-dismissed';
const fmt = (d) => new Date(d).toLocaleString('en-PH', { dateStyle: 'full', timeStyle: 'short' });

const MaintenanceNotice = () => {
  const [notice, setNotice] = useState(null);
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
        if (!data.active || expired) { setNotice(null); return; }
        let dismissed = null;
        try { dismissed = sessionStorage.getItem(KEY); } catch { /* storage blocked */ }
        setNotice(String(data.id) === dismissed ? null : data);
      } catch { /* ignore network errors, try again next poll */ }
    };
    check();
    const timer = setInterval(check, POLL_MS);
    const onVisible = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { stop = true; clearInterval(timer); document.removeEventListener('visibilitychange', onVisible); };
  }, [skip]);

  if (skip || !notice) return null;

  const close = () => {
    try { sessionStorage.setItem(KEY, String(notice.id)); } catch { /* ignore */ }
    setNotice(null);
  };

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
        <h2 className="text-lg font-semibold text-gray-900">{notice.title || 'Scheduled Maintenance'}</h2>
        <p className="mt-3 whitespace-pre-line text-sm text-gray-700">{notice.message}</p>
        {(notice.startsAt || notice.endsAt) && (
          <div className="mt-4 rounded-lg bg-orange-50 p-3 text-sm text-gray-800">
            {notice.startsAt && <div><span className="font-medium">Starts:</span> {fmt(notice.startsAt)}</div>}
            {notice.endsAt && <div><span className="font-medium">Expected end:</span> {fmt(notice.endsAt)}</div>}
          </div>
        )}
        <div className="mt-5 flex justify-end">
          <button onClick={close} className="rounded bg-orange-600 px-5 py-2 text-sm font-medium text-white hover:bg-orange-700">
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};

export default MaintenanceNotice;