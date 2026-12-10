import React, { useState, useEffect, useCallback } from 'react';
import { CalendarDays, Plus, ChevronLeft, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { quietRequest } from '../../../services/api';
import { PH, phDate } from '../lib/time';
import { explain } from '../lib/errors';
import { Spinner, Btn, ErrorBox, inputCls } from './ui';

// ---------------------------------------------------------------- leave (file and follow your own leave)
const LV_PILL = { PENDING: 'bg-amber-50 text-amber-700', APPROVED: 'bg-emerald-50 text-emerald-700', REJECTED: 'bg-red-50 text-red-700', CANCELLED: 'bg-stone-100 text-stone-600' };
const LV_TEXT = { PENDING: 'Waiting for approval', APPROVED: 'Approved', REJECTED: 'Rejected', CANCELLED: 'Cancelled' };
const lvDays = (from, to) => {
    if (!from || !to || to < from) return 0;
    let n = 0;
    for (let d = new Date(from + 'T00:00:00Z'); d <= new Date(to + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) { const w = d.getUTCDay(); if (w !== 0 && w !== 6) n++; }
    return n;
};
const lvDate = (s) => new Date(s + 'T00:00:00+08:00').toLocaleDateString('en-PH', { timeZone: PH, month: 'short', day: 'numeric' });
export const lvRange = (a, b) => (a === b ? lvDate(a) : `${lvDate(a)} - ${lvDate(b)}`);

const LeaveScreen = ({ onBack }) => {
    const [view, setView] = useState('list');
    const [items, setItems] = useState(null);
    const [opts, setOpts] = useState([]);
    const [loadErr, setLoadErr] = useState('');
    const [typeId, setTypeId] = useState(null);
    const [from, setFrom] = useState(phDate());
    const [to, setTo] = useState(phDate());
    const [half, setHalf] = useState(false);
    const [reason, setReason] = useState('');
    const [formErr, setFormErr] = useState('');
    const [busy, setBusy] = useState(false);
    const year = from.slice(0, 4);
    // back to top button once the page is scrolled down
    const [showTop, setShowTop] = useState(false);
    useEffect(() => {
        const onScroll = () => setShowTop((window.scrollY || document.documentElement.scrollTop) > 300);
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);
    const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

    const loadList = useCallback(async () => {
        const r = await quietRequest('/my-leave');
        if (r.success && Array.isArray(r.data)) { setItems(r.data); setLoadErr(''); }
        else { setItems((p) => p || []); setLoadErr(explain(r)); }
    }, []);
    useEffect(() => { loadList(); }, [loadList]);
    useEffect(() => {
        let gone = false;
        quietRequest(`/my-leave/options?year=${year}`).then((r) => {
            if (gone || !r.success || !Array.isArray(r.data)) return;
            setOpts(r.data);
            setTypeId((t) => (r.data.some((o) => o.leaveTypeId === t) ? t : null));
        });
        return () => { gone = true; };
    }, [year]);

    const days = lvDays(from, to);
    const single = from === to && days === 1;
    const isHalf = half && single;
    const total = isHalf ? 0.5 : days;
    const opt = opts.find((o) => o.leaveTypeId === typeId);

    const onFrom = (v) => { setFrom(v); if (!to || to < v) setTo(v); setFormErr(''); };

    const submit = async () => {
        if (busy) return;
        if (!opt) { setFormErr('Choose the kind of leave.'); return; }
        if (!from || !to || to < from) { setFormErr('Check your dates. The end date cannot be before the start date.'); return; }
        if (from.slice(0, 4) !== to.slice(0, 4)) { setFormErr('A leave cannot cover two years. File it as two requests.'); return; }
        if (total <= 0) { setFormErr('These dates are only Saturday and Sunday.'); return; }
        if (opt.paid && opt.balance != null && total > Number(opt.balance)) { setFormErr(`You only have ${opt.balance} day(s) of ${opt.name} left.`); return; }
        setFormErr(''); setBusy(true);
        const r = await quietRequest('/my-leave', {
            method: 'POST',
            json: { allocations: [{ leaveTypeId: opt.leaveTypeId, days: total }], dateFrom: from, dateTo: to, reason: reason.trim(), halfDay: isHalf },
        });
        setBusy(false);
        if (!r.success) { setFormErr(explain(r)); return; }
        toast.success('Leave filed. It is waiting for approval.');
        setReason(''); setHalf(false); setTypeId(null);
        setFrom(phDate()); setTo(phDate());
        setView('list');
        loadList();
    };

    const cancel = async (t) => {
        if (!window.confirm('Cancel this leave request?')) return;
        const r = await quietRequest(`/my-leave/${t.id}/cancel`, { method: 'PATCH' });
        if (!r.success) { toast.error(explain(r)); return; }
        toast.success('Leave cancelled.');
        loadList();
    };

    return (
        <div className="p-4 space-y-4" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom))' }}>
            <button type="button" onClick={() => (view === 'new' ? setView('list') : onBack())} disabled={busy}
                className="flex items-center gap-1 text-sm font-medium text-orange-700 disabled:opacity-50">
                <ChevronLeft size={18} /> Back
            </button>

            {view === 'list' ? (
                <>
                    <div className="flex items-center justify-between gap-3">
                        <h1 className="text-xl font-bold text-stone-900">My leave</h1>
                        <Btn className="py-2.5 px-4 text-sm" onClick={() => { setFormErr(''); setView('new'); }}><Plus size={18} /> File leave</Btn>
                    </div>
                    {loadErr && <ErrorBox text={loadErr} />}
                    {items === null ? (
                        <div className="flex justify-center py-10 text-orange-600"><Spinner size={26} /></div>
                    ) : items.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center">
                            <div className="mx-auto w-12 h-12 rounded-full bg-orange-50 text-orange-600 flex items-center justify-center"><CalendarDays size={24} /></div>
                            <div className="mt-3 font-semibold text-stone-900">No leave filed yet</div>
                            <p className="text-sm text-stone-500 mt-1">Tap File leave to send a request. Once it is approved it shows in your DTR.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {items.map((t) => (
                                <div key={t.id} className="bg-white rounded-2xl border border-stone-200 p-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="min-w-0">
                                            <div className="font-semibold text-stone-900">{t.leaveTypeName}</div>
                                            <div className="text-sm text-stone-600 mt-0.5">{lvRange(String(t.dateFrom), String(t.dateTo))} · {t.daysUsed} {Number(t.daysUsed) === 1 ? 'day' : 'days'}</div>
                                        </div>
                                        <span className={`shrink-0 text-xs font-semibold rounded-full px-2.5 py-1 ${LV_PILL[t.status] || 'bg-stone-100 text-stone-600'}`}>{LV_TEXT[t.status] || t.status}</span>
                                    </div>
                                    {t.reason && <div className="mt-2 text-sm text-stone-500">{t.reason}</div>}
                                    {t.status === 'PENDING' && (
                                        <button type="button" onClick={() => cancel(t)} className="mt-3 text-sm font-medium text-red-600">Cancel request</button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </>
            ) : (
                <>
                    <h1 className="text-xl font-bold text-stone-900">File leave</h1>

                    <div>
                        <div className="text-sm font-medium text-stone-700 mb-2">Kind of leave</div>
                        {opts.length === 0 ? (
                            <p className="text-sm text-stone-500 bg-white rounded-xl border border-stone-200 p-3">No leave is available for {year}. Ask your administrator.</p>
                        ) : (
                            <div className="space-y-2">
                                {opts.map((o) => {
                                    const on = o.leaveTypeId === typeId;
                                    return (
                                        <button key={o.leaveTypeId} type="button" onClick={() => { setTypeId(o.leaveTypeId); setFormErr(''); }}
                                            className={`w-full text-left rounded-2xl border px-4 py-3 flex items-center gap-3 ${on ? 'border-orange-500 bg-orange-50' : 'border-stone-200 bg-white active:bg-stone-50'}`}>
                                            <span className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center ${on ? 'border-orange-600' : 'border-stone-300'}`}>
                                                {on && <span className="w-2.5 h-2.5 rounded-full bg-orange-600" />}
                                            </span>
                                            <span className="flex-1 min-w-0">
                                                <span className="block font-semibold text-stone-900">{o.name}</span>
                                                <span className="block text-xs text-stone-500">{o.paid ? `${o.balance} day(s) left${o.maxPerMonth != null ? ` · max ${o.maxPerMonth} per month` : ''}` : 'Unpaid leave'}</span>
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <label className="block">
                            <span className="block text-sm font-medium text-stone-700 mb-1">From</span>
                            <input type="date" className={inputCls} value={from} onChange={(e) => onFrom(e.target.value)} />
                        </label>
                        <label className="block">
                            <span className="block text-sm font-medium text-stone-700 mb-1">To</span>
                            <input type="date" className={inputCls} value={to} min={from} onChange={(e) => { setTo(e.target.value); setFormErr(''); }} />
                        </label>
                    </div>

                    {single && (
                        <label className="flex items-center gap-3 bg-white rounded-xl border border-stone-200 px-4 py-3 text-stone-800">
                            <input type="checkbox" className="w-5 h-5 accent-orange-600" checked={half} onChange={(e) => setHalf(e.target.checked)} />
                            <span className="font-medium">Half day (0.5)</span>
                        </label>
                    )}

                    <div className="rounded-xl bg-stone-100 px-4 py-3 text-sm text-stone-700">
                        {total > 0 ? <><b>{total}</b> {total === 1 ? 'day' : 'days'} of leave (Monday to Friday only)</> : 'Pick weekdays for your leave.'}
                    </div>

                    <label className="block">
                        <span className="block text-sm font-medium text-stone-700 mb-1">Reason (optional)</span>
                        <textarea className={inputCls} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
                    </label>

                    {formErr && <ErrorBox text={formErr} />}
                    <Btn className="w-full py-4" loading={busy} disabled={!opt || total <= 0} onClick={submit}>Send request</Btn>
                    <p className="text-xs text-stone-500 text-center">Your request goes to HR for approval. After it is approved it shows in your DTR.</p>
                </>
            )}

            {showTop && (
                <button type="button" onClick={toTop} aria-label="Back to top"
                    className="fixed right-4 z-30 flex flex-col items-center gap-1 text-orange-600 active:text-orange-800"
                    style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))', filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.25))' }}>
                    <span className="w-10 h-10 rounded-full border-[3px] border-orange-600 flex items-center justify-center">
                        <ChevronUp size={24} strokeWidth={3} />
                    </span>
                    <span className="text-[10px] font-extrabold tracking-wide uppercase leading-none">Back to top</span>
                </button>
            )}
        </div>
    );
};

export default LeaveScreen;
