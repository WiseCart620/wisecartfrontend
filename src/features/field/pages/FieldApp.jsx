import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { CheckCircle2, XCircle, CalendarDays, Menu, Car, Camera, Coffee, LogOut, Wifi, WifiOff, RefreshCw, AlertTriangle, ChevronRight, ChevronLeft, History, Download } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { LocalNotifications } from '@capacitor/local-notifications';
import { quietRequest } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import EmployeeAvatar from '../../payroll/components/EmployeeAvatar';
import { PH, phDate, phMinutes, t12, uuid, fmtDur, hm, minsBetween, toMin, shiftDate, dayLabel, withTz, cutoffOf, monthLabel, cutoffLabel } from '../lib/time';
import { dayRows, shiftMins, dayStats } from '../lib/dayRows';
import { qAdd, qAll, qPut, qDel } from '../lib/queueDb';
import { unlockAudio, ringAlarm } from '../lib/audio';
import { isNative, LunchAlarm, checkAppUpdate as checkAppUpdateFor, cancelLunchAlarm, stopLunchRing, scheduleLunchAlarm } from '../lib/nativeAlarm';
import { loadShift, loadDay, saveDay, loadHistory, saveHistory } from '../lib/storage';
import { UNLINKED, transient, dead, explain, getPos } from '../lib/errors';
import { sendItem, LABEL } from '../lib/sendItem';
import { Spinner, Btn, Overlay, ErrorBox, inputCls } from '../components/ui';
import StatChip from '../components/StatChip';
import Cell from '../components/Cell';
import CameraView from '../components/CameraView';
import SignaturePad from '../components/SignaturePad';
import LeaveScreen from '../components/LeaveScreen';
import { lvRange } from '../lib/leaveDates';

// ---- app update check (native app only). release-apk.ps1 raises APP_BUILD and writes field-version.json
// Keep this line exactly as written: the release script matches "const APP_BUILD = <number>;" in this file.
const APP_BUILD = 10;
const checkAppUpdate = () => checkAppUpdateFor(APP_BUILD);

const EMPTY = { place: '', purpose: '', validatedBy: '' };
const FieldApp = () => {
    const { user, logout } = useAuth();
    const uid = String(user?.id ?? user?.username ?? user?.email ?? 'me');
    const name = user?.fullName || user?.username || 'Field worker';
    const initials = name.split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase();

    const [screen, setScreen] = useState('home');   // home | camera | form | out
    const [day, setDay] = useState(() => loadDay(uid));
    const [active, setActive] = useState(0);
    const [failed, setFailed] = useState([]);
    const [online, setOnline] = useState(navigator.onLine);
    const [tick, setTick] = useState(Date.now());
    const [draft, setDraft] = useState(null);
    const [form, setForm] = useState(EMPTY);
    const [sig, setSig] = useState(null);
    const [outBy, setOutBy] = useState('');
    const [busy, setBusy] = useState(null);          // { k, t }
    const [formError, setFormError] = useState('');
    const [notice, setNotice] = useState(null);      // { type: 'unlinked' | 'expired' }
    const [askLogout, setAskLogout] = useState(false); const [menu, setMenu] = useState(false); const [alarm, setAlarm] = useState(null);
    const [lunchMin, setLunchMin] = useState(60); const [shift, setShift] = useState(loadShift); const [update, setUpdate] = useState(null); const [nativeBuild, setNativeBuild] = useState(null); const [lunchWin, setLunchWin] = useState(() => { try { return JSON.parse(localStorage.getItem('fieldLunchWin') || 'null') || [540, 1080]; } catch { return [540, 1080]; } });
    const [history, setHistory] = useState(() => loadHistory(uid));
    // ---- who is logged in: full name (with middle name), photo and position from the employee entry
    const [me, setMe] = useState(() => { try { return JSON.parse(localStorage.getItem(`fieldMe:${uid}`) || 'null'); } catch { return null; } });
    useEffect(() => {
        let gone = false;
        (async () => {
            const r = await quietRequest('/dtr/my/profile');
            if (gone || !r.success) return;
            const e = Array.isArray(r.data) ? (r.data.length === 1 ? r.data[0] : null) : r.data;
            if (!e || !e.fullName) return;
            const m = { fullName: e.fullName, designation: e.designation || '', photoUrl: e.photoUrl || '' };
            setMe(m);
            try { localStorage.setItem(`fieldMe:${uid}`, JSON.stringify(m)); } catch { /* ignore */ }
        })();
        return () => { gone = true; };
    }, [uid, user?.employeeId]);
    // ---- leave decisions: show a modal once when a request is approved or rejected
    const [leaveNotes, setLeaveNotes] = useState([]);
    const checkLeave = useCallback(async () => {
        const r = await quietRequest('/my-leave');
        if (!r.success || !Array.isArray(r.data)) return;
        const key = `leaveSeen:${uid}`;
        let map = null;
        try { map = JSON.parse(localStorage.getItem(key) || 'null'); } catch { map = null; }
        const first = !map;   // first time on this phone: remember what exists, do not pop up for old requests
        const next = { ...(map || {}) };
        const fresh = [];
        r.data.forEach((t) => {
            const prev = next[t.id];
            const decided = t.status === 'APPROVED' || t.status === 'REJECTED';
            if (!first && decided && (prev === undefined || prev === 'PENDING')) fresh.push(t);
            else next[t.id] = t.status;
        });
        try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* ignore */ }
        if (fresh.length) setLeaveNotes((p) => {
            const have = new Set(p.map((x) => `${x.id}:${x.status}`));
            return [...p, ...fresh.filter((t) => !have.has(`${t.id}:${t.status}`))];
        });
    }, [uid]);
    useEffect(() => {
        checkLeave();
        const i = setInterval(checkLeave, 60000);
        const onVis = () => { if (document.visibilityState === 'visible') checkLeave(); };
        document.addEventListener('visibilitychange', onVis);
        return () => { clearInterval(i); document.removeEventListener('visibilitychange', onVis); };
    }, [checkLeave]);
    const closeLeaveNote = () => {
        const t = leaveNotes[0];
        if (t) {
            try {
                const key = `leaveSeen:${uid}`;
                const m = JSON.parse(localStorage.getItem(key) || '{}') || {};
                m[t.id] = t.status;
                localStorage.setItem(key, JSON.stringify(m));
            } catch { /* ignore */ }
        }
        setLeaveNotes((p) => p.slice(1));
    };
    const [openDates, setOpenDates] = useState(() => new Set([phDate(), phDate().slice(0, 7), `${phDate().slice(0, 7)}-${cutoffOf(phDate())}`]));
    const flushing = useRef(false);

    const mine = useCallback(async () => (await qAll()).filter(i => !i.uid || i.uid === uid), [uid]);
    const updateDay = useCallback((fn) => setDay(prev => { const n = fn(prev); saveDay(uid, n); return n; }), [uid]);
    const open = day.visits.find(v => !v.timeOut);

    const refreshQueue = useCallback(async () => {
        const items = await mine();
        setActive(items.filter(i => !dead(i)).length);
        setFailed(items.filter(dead));
    }, [mine]);

    const pullHistory = useCallback(async () => {
        const r = await quietRequest(`/dtr/my/days?from=${shiftDate(phDate(), -120)}&to=${phDate()}`);
        if (r.success && Array.isArray(r.data)) {
            const list = r.data
                .filter(d => d.date !== phDate() && d.visits && d.visits.length > 0)
                .sort((a, b) => b.date.localeCompare(a.date))
                .map(d => ({
                    date: d.date,
                    lunchStart: withTz(d.lunchStart), stats: dayStats(d),
                    visits: d.visits.map(v => ({ clientId: v.clientId || String(v.id), place: v.place, purpose: v.purpose, validatedBy: v.validatedBy, timeIn: withTz(v.timeIn), timeOut: withTz(v.timeOut) })),
                }));
            setHistory(list);
            saveHistory(uid, list);
        }
    }, [uid]);

    const pullServer = useCallback(async () => {
        const r = await quietRequest('/dtr/my/today');
        if (r.success) {
            setNotice(n => (n && n.type === 'unlinked' ? null : n));
            const d = r.data.day;
            if (r.data.lunchMinutes) setLunchMin(r.data.lunchMinutes); quietRequest('/dtr/shift-config').then(c => { if (c.success && c.data) { const sh = { fieldStart: c.data.fieldStart || '09:00', fieldEnd: c.data.fieldEnd || '18:00', followShift: !!c.data.followShift }; setShift(sh); localStorage.setItem('fieldShift', JSON.stringify(sh)); const w = [toMin(c.data.lunchOpen), toMin(c.data.lunchClose)]; setLunchWin(w); localStorage.setItem('fieldLunchWin', JSON.stringify(w)); } });
            pullHistory();
            updateDay(() => ({
                date: phDate(),
                lunchStart: d.lunchStart || null, stats: dayStats(d),
                visits: d.visits.map(v => ({ clientId: v.clientId, place: v.place, purpose: v.purpose, validatedBy: v.validatedBy, timeIn: v.timeIn + '+08:00', timeOut: v.timeOut ? v.timeOut + '+08:00' : null })),
            }));
        } else if (UNLINKED.test(r.error || '')) setNotice({ type: 'unlinked' });
        else if (r.status === 401) setNotice({ type: 'expired' });
    }, [updateDay, pullHistory]);

    const flush = useCallback(async (manual) => {
        if (flushing.current || !navigator.onLine) return;
        flushing.current = true;
        if (manual === true) setBusy({ k: 'sync' });
        try {
            for (const item of await mine()) {
                if (dead(item)) continue;
                const r = await sendItem(item);
                if (r.success) { await qDel(item.id); continue; }
                if (UNLINKED.test(r.error || '')) { setNotice({ type: 'unlinked' }); break; }
                if (r.status === 401) { setNotice({ type: 'expired' }); break; }
                if (transient(r)) break;
                await qPut({ ...item, rejected: true, error: explain(r) });
            }
        } finally {
            flushing.current = false;
            if (manual === true) setBusy(null);
            await refreshQueue();
            if (!(await mine()).some(i => !dead(i))) pullServer();
        }
    }, [mine, refreshQueue, pullServer]);

    useEffect(() => {
        refreshQueue(); flush();
        const on = () => { setOnline(true); flush(); };
        const off = () => setOnline(false);
        window.addEventListener('online', on); window.addEventListener('offline', off);
        const i = setInterval(() => { setTick(Date.now()); flush(); }, 30000);
        if ('serviceWorker' in navigator && !(window.Capacitor?.isNativePlatform?.() && ['localhost', 'capacitor'].includes(location.hostname))) {
            navigator.serviceWorker.register('/field-sw.js').catch(() => { });
        }
        return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); clearInterval(i); };
    }, [flush, refreshQueue]);

    useEffect(() => { if (day.date !== phDate()) setDay(loadDay(uid)); }, [tick, uid]); // new day

    const photoUrl = useMemo(() => (draft ? URL.createObjectURL(draft.blob) : null), [draft]);
    useEffect(() => () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, [photoUrl]);

    // Send now when online. Queue only when offline or the connection fails. Never queue a rejection.
    const submit = async (item, applyLocal) => {
        const waiting = (await mine()).filter(i => !dead(i));
        if (navigator.onLine && waiting.length === 0) {
            const r = await sendItem(item);
            if (r.success) { applyLocal(); pullServer(); return { ok: true }; }
            if (UNLINKED.test(r.error || '')) { setNotice({ type: 'unlinked' }); return { ok: false, error: explain(r) }; }
            if (r.status === 401) {
                await qAdd({ ...item, uid }); await refreshQueue(); applyLocal(); setNotice({ type: 'expired' });
                return { ok: true, queued: true };
            }
            if (!transient(r)) return { ok: false, error: explain(r) };
        }
        await qAdd({ ...item, uid }); await refreshQueue(); applyLocal(); flush();
        return { ok: true, queued: true };
    };

    // ---- time in
    const onCaptured = (c) => { setDraft(c); setFormError(''); setScreen('form'); };
    const submitIn = async (e) => {
        e.preventDefault();
        if (busy) return;
        const f = { place: form.place.trim(), purpose: form.purpose.trim() };
        if (!f.place || !f.purpose) { setFormError('Fill in the place and the purpose of your visit.'); return; }
        setFormError(''); setBusy({ k: 'in', t: 'Saving your time in...' });
        const clientId = uuid();
        const res = await submit(
            { type: 'in', clientId, capturedAt: draft.capturedAt, latitude: draft.latitude, longitude: draft.longitude, accuracy: draft.accuracy, ...f, photo: draft.blob },
            () => updateDay(d => ({ ...d, visits: [...d.visits, { clientId, ...f, timeIn: draft.capturedAt, timeOut: null }] })));
        setBusy(null);
        if (!res.ok) { setFormError(res.error); return; }
        const places = Array.from(new Set([f.place, ...JSON.parse(localStorage.getItem('fieldPlaces') || '[]')])).slice(0, 30);
        localStorage.setItem('fieldPlaces', JSON.stringify(places));
        setDraft(null); setForm(EMPTY); setScreen('home');
        toast.success(res.queued ? 'Saved on this phone. It uploads when you are online.' : 'You are timed in.');
    };

    // ---- lunch
    const startLunch = async () => {
        unlockAudio();
        if (busy) return;
        setBusy({ k: 'lunch' });
        const at = new Date().toISOString();
        const res = await submit({ type: 'lunch', capturedAt: at }, () => updateDay(d => ({ ...d, lunchStart: at })));
        setBusy(null);
        if (res.ok) toast.success('Lunch break started.'); else toast.error(res.error, { duration: 6000 });
    };

    // ---- time out
    const submitOut = async () => {
        if (busy) return;
        if (!outBy.trim()) { setFormError('Enter the name of the person in charge.'); return; }
        if (!sig) { setFormError('Ask the person in charge to sign first.'); return; }
        const visit = open;
        setFormError(''); setBusy({ k: 'out', t: 'Getting your location...' });
        const at = new Date().toISOString();
        let pos = {};
        try { pos = await getPos(); } catch { /* location is optional on time out */ }
        setBusy({ k: 'out', t: 'Saving your time out...' });
        const res = await submit(
            { type: 'out', clientId: visit.clientId, capturedAt: at, latitude: pos.latitude, longitude: pos.longitude, signature: sig, validatedBy: outBy.trim() },
            () => updateDay(d => ({ ...d, visits: d.visits.map(v => (v.clientId === visit.clientId ? { ...v, timeOut: at, validatedBy: outBy.trim() } : v)) })));
        setBusy(null);
        if (!res.ok) { setFormError(res.error); return; }
        setSig(null); setOutBy(''); setScreen('home');
        toast.success(res.queued ? 'Saved on this phone. It uploads when you are online.' : 'You are timed out.');
    };

    // ---- queue actions, log out, re-check account
    const discard = async (id) => { await qDel(id); refreshQueue(); };
    const retry = async (item) => { await qPut({ ...item, rejected: false, tries: 0, error: '' }); await refreshQueue(); flush(true); };
    const recheck = async () => { setBusy({ k: 'check' }); await pullServer(); setBusy(null); };
    const doLogout = async () => {
        setBusy({ k: 'logout' });
        try { if (typeof logout === 'function') await logout(); } catch { /* ignore */ }
        ['authToken', 'refreshToken', 'user', 'lastActivity'].forEach(k => localStorage.removeItem(k));
        window.location.replace('/login');
    };

    // ---- derived values
    const lunchStarted = !!day.lunchStart;
    const lunchEndVisit = lunchStarted ? day.visits.find(v => new Date(v.timeIn) >= new Date(day.lunchStart)) : null;
    const onLunch = lunchStarted && !lunchEndVisit;
    const [secNow, setSecNow] = useState(Date.now());
    useEffect(() => {
        if (!onLunch) return undefined;
        setSecNow(Date.now());
        const i = setInterval(() => setSecNow(Date.now()), 1000);
        return () => clearInterval(i);
    }, [onLunch]);
    const lunchSecLeft = lunchStarted ? lunchMin * 60 - Math.floor((secNow - +new Date(day.lunchStart)) / 1000) : 0;
    const lunchOver = onLunch && lunchSecLeft < 0;
    const lunchWarn = onLunch && lunchSecLeft >= 0 && lunchSecLeft <= 300;
    const lunchClock = `${Math.floor(Math.abs(lunchSecLeft) / 60)}:${String(Math.abs(lunchSecLeft) % 60).padStart(2, '0')}`;
    useEffect(() => {
        window.addEventListener('pointerdown', unlockAudio, { once: true });
        return () => window.removeEventListener('pointerdown', unlockAudio);
    }, []);
    useEffect(() => {
        if (!onLunch) return;
        const key = lunchWarn ? 'warn' : lunchOver ? 'over' : null;
        if (!key) return;
        const k = `lunchAlarm:${uid}:${day.lunchStart}:${key}`;
        try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch { /* ignore */ }
        setAlarm(key);
    }, [onLunch, lunchWarn, lunchOver, day.lunchStart, uid]);
    useEffect(() => {
        if (!alarm) return undefined; stopLunchRing();
        ringAlarm(1);
        const i = setInterval(() => ringAlarm(1), 1700);
        const stop = setTimeout(() => setAlarm(null), 120000);   // stops by itself after 2 minutes
        return () => { clearInterval(i); clearTimeout(stop); if (navigator.vibrate) navigator.vibrate(0); };
    }, [alarm]);
    useEffect(() => { if (!onLunch || screen === 'camera') setAlarm(null); }, [onLunch, screen]);
    useEffect(() => {
        if (onLunch) scheduleLunchAlarm(+new Date(day.lunchStart) + (lunchMin - 5) * 60000);
        else cancelLunchAlarm();
    }, [onLunch, day.lunchStart, lunchMin]);
    useEffect(() => {
        if (!isNative()) return undefined;
        const subs = [];
        LocalNotifications.addListener('localNotificationReceived', () => { if (document.visibilityState === 'visible') cancelLunchAlarm(); }).then(h => subs.push(h));
        LocalNotifications.addListener('localNotificationActionPerformed', () => cancelLunchAlarm()).then(h => subs.push(h));
        return () => subs.forEach(h => h.remove());
    }, []);
    useEffect(() => {
        if (!isNative()) return undefined;
        let alive = true; LunchAlarm.version().then(v => { if (alive) setNativeBuild(Number(v.build)); }).catch(() => { if (alive) setNativeBuild(0); });
        const run = () => checkAppUpdate().then(d => { if (alive && d) setUpdate(d); });
        run();
        const onVis = () => { if (document.visibilityState === 'visible') run(); };
        document.addEventListener('visibilitychange', onVis);
        return () => { alive = false; document.removeEventListener('visibilitychange', onVis); };
    }, []);
    const showLunch = !open && !lunchStarted && phMinutes() >= lunchWin[0] && phMinutes() < lunchWin[1];
    const mins = (v) => Math.max(0, Math.round(((v.timeOut ? +new Date(v.timeOut) : tick) - +new Date(v.timeIn)) / 60000));
    const totalMins = day.visits.reduce((s, v) => s + mins(v), 0);
    const todayGroup = { date: phDate(), visits: day.visits, lunchStart: day.lunchStart, stats: day.stats, isToday: true };
    const groups = history.filter(h => h.date !== phDate());
    const flip = (k) => setOpenDates(prev => { const n = new Set(prev); if (n.has(k)) n.delete(k); else n.add(k); return n; });
    
    const months = [];
    groups.forEach(g => {
        const mk = g.date.slice(0, 7);
        const ck = `${mk}-${cutoffOf(g.date)}`;
        let m = months.find(x => x.key === mk);
        if (!m) { m = { key: mk, cutoffs: [] }; months.push(m); }
        let c = m.cutoffs.find(x => x.key === ck);
        if (!c) { c = { key: ck, days: [] }; m.cutoffs.push(c); }
        c.days.push(g);
    });
    const visited = (days) => days.filter(g => g.visits.length > 0).length;
    const dayWord = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
    const renderDay = (g) => {
        const isOpen = g.isToday || openDates.has(g.date);
        return (
            <div key={g.date}>
                <button type="button" aria-expanded={isOpen} onClick={() => !g.isToday && flip(g.date)}
                    className="w-full px-4 py-3 flex items-center gap-3 text-left active:bg-stone-50">
                    {!g.isToday && <ChevronRight size={16} className={`text-stone-400 shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} />}
                    <span className="flex-1 min-w-0">
                        <span className="block font-medium text-stone-900">{dayLabel(g.date)}</span>
                        <span className="block text-xs text-stone-500">{g.visits.length === 0 ? 'No visits yet' : `${g.visits.length} ${g.visits.length === 1 ? 'visit' : 'visits'}`}</span>
                    </span>
                    {g.stats && g.visits.length > 0 && <span className="text-sm text-stone-500">Worked {hm(g.stats.worked)}</span>}
                </button>
                {isOpen && (
                    <div className="bg-stone-50 border-t border-stone-100">
                        {g.visits.length === 0 ? <p className="p-4 text-sm text-stone-500">No visits yet. Tap Time in when you arrive.</p> : (
                            <ul className="divide-y divide-stone-100">
                                {(() => {
                                    const rows = dayRows(g);
                                    const trav = rows.filter((r) => r.kind === 'travel').reduce((s, r) => s + r.mins, 0);
                                    return (<>
                                        <li key="stats" className="px-4 py-3 flex flex-nowrap gap-1 overflow-x-auto">
                                            {g.stats && (<>
                                                <StatChip label="Worked" value={hm(g.stats.worked)} />
                                                <StatChip label="Late" value={hm(g.stats.late)} tone={g.stats.late ? 'red' : ''} />
                                                {(() => { const l = rows.find((r) => r.kind === 'lunch'); const late = l && l.end ? Math.max(0, minsBetween(l.start, l.end) - lunchMin) : 0; return late > 0 ? <StatChip label="Late lunch" value={hm(late)} tone="red" /> : null; })()}
                                                <StatChip label="Undertime" value={hm(g.stats.under)} tone={g.stats.under ? 'red' : ''} />
                                                
                                            </>)}
                                            <StatChip label="Travel" value={hm(trav)} />
                                        </li>
                                        {rows.map((r, i) => r.kind === 'travel' ? (
                                            <li key={'t' + i} className="px-4 py-3 bg-sky-50/70">
                                                <div className="flex items-center gap-2 font-medium text-sky-800"><Car size={15} /> Travel to {r.toPlace || 'next store'}</div>
                                                <div className="mt-2 grid grid-cols-4 gap-2">
                                                    <Cell label="In">{t12(r.from)}</Cell><Cell label="Out">{t12(r.to)}</Cell><Cell label="Time">{hm(r.mins)}</Cell><div />
                                                </div>
                                            </li>
                                        ) : r.kind === 'lunch' ? (
                                            <li key="lunch" className="px-4 py-3 bg-amber-50/70">
                                                <div className="flex items-center gap-2 font-medium text-amber-800"><Coffee size={15} /> Lunch break</div>
                                                <div className="mt-2 grid grid-cols-4 gap-2">
                                                    <Cell label="In">{t12(r.start)}</Cell><Cell label="Out">{r.end ? t12(r.end) : 'ongoing'}</Cell><Cell label="Time">{r.end ? hm(minsBetween(r.start, r.end)) : ''}</Cell><div />
                                                </div>
                                            </li>
                                        ) : (
                                            <li key={r.v.clientId} className="px-4 py-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-medium text-stone-900">{r.v.place}</span>
                                                    {!r.v.timeOut && g.isToday && <span className="text-xs font-semibold text-orange-700 bg-orange-50 rounded-full px-2 py-0.5">Ongoing</span>}
                                                    {!r.v.timeOut && !g.isToday && <span className="text-xs font-semibold text-red-700 bg-red-50 rounded-full px-2 py-0.5">No time out</span>}
                                                </div>
                                                {r.v.purpose && <div className="text-sm text-stone-600">{r.v.purpose}</div>}
                                                <div className="mt-2 grid grid-cols-4 gap-2">
                                                    <Cell label="In">{t12(r.v.timeIn)}</Cell>
                                                    <Cell label="Out">{r.v.timeOut ? t12(r.v.timeOut) : (g.isToday ? 'now' : 'missing')}</Cell>
                                                    <Cell label="Time">{r.v.timeOut ? hm(minsBetween(r.v.timeIn, r.v.timeOut)) : ''}</Cell>
                                                    <Cell label="Shift">{r.v.timeOut ? hm(shiftMins(r.v, shift)) : ''}</Cell>
                                                </div>
                                                {r.v.validatedBy && <div className="mt-1 text-xs text-stone-400">Validated by {r.v.validatedBy}</div>}
                                            </li>
                                        ))}
                                    </>);
                                })()}
                            </ul>
                        )}
                    </div>
                )}
            </div>
        );
    };

    if (notice) {
        const unlinked = notice.type === 'unlinked';
        return (
            <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-8 text-center">
                <Toaster position="top-center" />
                <div className="w-14 h-14 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center mb-5"><AlertTriangle size={28} /></div>
                <h1 className="text-xl font-bold text-stone-900">{unlinked ? 'Your account is not set up for field work' : 'Your session expired'}</h1>
                <p className="text-stone-600 mt-2">{unlinked
                    ? 'Your login is not linked to an employee record yet. Ask your administrator to link it, then check again.'
                    : 'Log in again to continue. Entries saved on this phone upload after you log in.'}</p>
                <div className="w-full mt-8 space-y-3">
                    {unlinked && <Btn className="w-full" loading={busy?.k === 'check'} onClick={recheck}>Check again</Btn>}
                    <Btn className="w-full" variant={unlinked ? 'ghost' : 'primary'} loading={busy?.k === 'logout'} onClick={doLogout}>{unlinked ? 'Log out' : 'Log in again'}</Btn>
                    {unlinked && active + failed.length > 0 && (
                        <button type="button" className="text-sm text-stone-500 underline pt-2"
                            onClick={async () => {
                                if (!window.confirm('Discard the entries saved on this phone that have not uploaded?')) return;
                                for (const i of await mine()) await qDel(i.id);
                                refreshQueue();
                            }}>Discard {active + failed.length} unsent {active + failed.length === 1 ? 'entry' : 'entries'}</button>
                    )}
                </div>
            </div>
        );
    }

    if (screen === 'camera') return <CameraView onDone={onCaptured} onCancel={() => setScreen('home')} />;

    return (
        <div className={`bg-stone-50 ${screen === 'home' ? 'h-screen flex flex-col overflow-hidden' : 'min-h-screen pb-10'}`}>
            <Toaster position="top-center" />
            {busy && (busy.k === 'in' || busy.k === 'out') && <Overlay text={busy.t} />}

            <header className="bg-white border-b border-stone-200 sticky top-0 z-20 shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
                <div className="px-4 py-3 flex items-center gap-3">
                    <button type="button" onClick={() => setMenu(true)} aria-label="Menu" className="p-2 -ml-2 rounded-lg text-stone-700 active:bg-stone-100"><Menu size={24} /></button>
                    <div className="min-w-0 flex-1">
                        <div className="font-semibold text-stone-900 truncate">WiseCart Field</div>
                        <div className="text-xs text-stone-500">{new Date().toLocaleDateString('en-PH', { timeZone: PH, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>
                    </div>
                    <span className={`flex items-center gap-1 text-xs font-medium ${online ? 'text-emerald-700' : 'text-orange-700'}`}>
                        {online ? <Wifi size={15} /> : <WifiOff size={15} />}{online ? 'Online' : 'Offline'}
                    </span>
                </div>
                {(!online || active > 0) && (
                    <div className="px-4 py-2 bg-orange-50 border-t border-orange-100 text-xs text-orange-900 flex items-center justify-between gap-2">
                        <span>{!online
                            ? (active > 0 ? `No internet. ${active} waiting to upload.` : 'No internet. Entries are saved on this phone.')
                            : `${active} ${active === 1 ? 'entry is' : 'entries are'} waiting to upload.`}</span>
                        {online && active > 0 && (
                            <button type="button" onClick={() => flush(true)} disabled={busy?.k === 'sync'} className="font-semibold flex items-center gap-1">
                                {busy?.k === 'sync' ? <Spinner size={12} /> : <RefreshCw size={12} />} Upload now
                            </button>
                        )}
                    </div>
                )}
            </header>

            {screen === 'home' && (
                <div className="flex-1 min-h-0 flex flex-col">
                    <div className="shrink-0 px-4 pt-4 pb-3 space-y-3 bg-stone-50 border-b border-stone-200">
                        {open ? (
                        <div className="relative bg-white rounded-2xl border border-orange-200 p-5">
                            <div className="text-sm font-medium text-orange-700">You are at</div>
                            <div className="text-2xl font-bold text-stone-900 mt-0.5 pr-10">{open.place}</div>
                            <div className="text-stone-600 mt-1">{open.purpose}</div>
                            <div className="text-sm text-stone-500 mt-3">Timed in at {t12(open.timeIn)}. On site for {fmtDur(mins(open))}.</div>
                            <Btn className="mt-5 w-full py-4" onClick={() => { setFormError(''); setScreen('out'); }}><LogOut size={20} /> Time out</Btn>
                        </div>
                    ) : onLunch ? (
                        <div className={`relative rounded-2xl px-5 py-8 border text-center ${lunchOver ? 'bg-red-50 border-red-300' : lunchWarn ? 'bg-amber-50 border-amber-300 animate-pulse' : 'bg-orange-50 border-orange-200'}`}>
                            <div className="font-semibold text-stone-900 flex items-center justify-center gap-2"><Coffee size={20} /> Lunch break since {t12(day.lunchStart)}</div>
                            <div className={`mt-5 text-7xl font-extrabold tabular-nums tracking-tight ${lunchOver ? 'text-red-600' : lunchWarn ? 'text-amber-600' : 'text-orange-700'}`}>{lunchOver ? '+' : ''}{lunchClock}</div>
                            <div className={`mt-3 text-base ${lunchOver ? 'text-red-700 font-semibold' : lunchWarn ? 'text-amber-800 font-semibold' : 'text-stone-600'}`}>
                                {lunchOver ? 'Over your lunch break. This counts as late.' : lunchWarn ? '5 minutes or less left! Time in now.' : 'left. Time in again before it ends.'}
                            </div>
                            <Btn className="mt-6 w-full py-4" onClick={() => setScreen('camera')}><Camera size={20} /> Time in</Btn>
                        </div>
                    ) : (
                        <div className="relative bg-white rounded-2xl border border-stone-200 p-6 text-center">
                            <div className="text-lg font-bold text-stone-900">Ready for your next visit</div>
                            <p className="text-sm text-stone-500 mt-1">Take a photo at the store. Your location is added automatically.</p>
                            <Btn className="mt-5 w-full py-4 text-lg" onClick={() => setScreen('camera')}><Camera size={22} /> Time in</Btn>
                        </div>
                    )}
                        {showLunch && <Btn variant="soft" className="w-full" loading={busy?.k === 'lunch'} onClick={startLunch}><Coffee size={20} /> Start lunch break</Btn>}
                        
                    </div>
                    <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-10 space-y-4">
                        {failed.length > 0 && (
                        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 space-y-2">
                            <div className="font-semibold flex items-center gap-2"><AlertTriangle size={16} /> The server did not accept {failed.length === 1 ? 'an entry' : 'some entries'}</div>
                            {failed.map(f => (
                                <div key={f.id} className="flex items-start justify-between gap-3">
                                    <span>{LABEL[f.type]}: {f.error || 'Rejected by the server.'}</span>
                                    <span className="shrink-0 space-x-3">
                                        <button type="button" className="font-semibold underline" onClick={() => retry(f)}>Retry</button>
                                        <button type="button" className="underline" onClick={() => discard(f.id)}>Discard</button>
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}
<div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">{renderDay(todayGroup)}</div>
                    </div>
                </div>
            )}

            {screen === 'leave' && <LeaveScreen onBack={() => setScreen('home')} />}

            {screen === 'form' && draft && (
                <form onSubmit={submitIn} className="p-4 space-y-4">
                    <button type="button" disabled={!!busy}
                        onClick={() => { setDraft(null); setForm(EMPTY); setFormError(''); setScreen('home'); }}
                        className="flex items-center gap-1 text-sm font-medium text-orange-700 disabled:opacity-50">
                        <ChevronLeft size={18} /> Back
                    </button>
                    <img src={photoUrl} alt="Your time-in photo" className="w-full rounded-2xl" />
                    {draft.accuracy > 100 && <p className="text-sm text-orange-800 bg-orange-50 rounded-xl p-3">Your GPS is only accurate to about {Math.round(draft.accuracy)} m. Retake the photo in an open area for a better location.</p>}
                    <datalist id="places">{JSON.parse(localStorage.getItem('fieldPlaces') || '[]').map(p => <option key={p} value={p} />)}</datalist>
                    <label className="block">
                        <span className="block text-sm font-medium text-stone-700 mb-1">Store or place</span>
                        <input className={inputCls} list="places" value={form.place} onChange={(e) => setForm(f => ({ ...f, place: e.target.value }))} />
                    </label>
                    <label className="block">
                        <span className="block text-sm font-medium text-stone-700 mb-1">Purpose of visit</span>
                        <input className={inputCls} value={form.purpose} onChange={(e) => setForm(f => ({ ...f, purpose: e.target.value }))} />
                    </label>
                    {formError && <ErrorBox text={formError} />}
                    <div className="grid grid-cols-2 gap-3">
                        <Btn variant="ghost" disabled={!!busy} onClick={() => { setDraft(null); setScreen('camera'); }}>Retake</Btn>
                        <Btn type="submit" loading={busy?.k === 'in'}>Save time in</Btn>
                    </div>
                </form>
            )}

            {screen === 'out' && open && (
                <div className="p-4 space-y-4">
                    <div className="bg-white rounded-2xl border border-stone-200 p-4">
                        <div className="font-semibold text-stone-900">{open.place}</div>
                        <div className="text-sm text-stone-500">Timed in at {t12(open.timeIn)}.</div>
                    </div>
                    <p className="text-sm text-stone-600">Enter the name of the person in charge, ask them to sign below, then tap Time out.</p>
                    <label className="block">
                        <span className="block text-sm font-medium text-stone-700 mb-1">Validated by (person in charge)</span>
                        <input className={inputCls} value={outBy} onChange={(e) => setOutBy(e.target.value)} />
                    </label>
                    <SignaturePad onChange={setSig} />
                    {formError && <ErrorBox text={formError} />}
                    <div className="grid grid-cols-2 gap-3">
                        <Btn variant="ghost" disabled={!!busy} onClick={() => setScreen('home')}>Back</Btn>
                        <Btn onClick={submitOut} loading={busy?.k === 'out'} disabled={!sig || !outBy.trim()}>Time out</Btn>
                    </div>
                </div>
            )}

{screen === 'history' && (
    <div className="p-4 space-y-3">
        <button type="button" onClick={() => setScreen('home')} className="flex items-center gap-1 text-sm font-medium text-orange-700">
            <ChevronLeft size={18} /> Back
        </button>
        <h1 className="text-xl font-bold text-stone-900">History</h1>
        {months.length === 0 && <p className="text-sm text-stone-500">No past visits yet.</p>}
                        <div className="space-y-3">
                            {months.map(m => {
                                const mOpen = openDates.has(m.key);
                                const mDays = m.cutoffs.flatMap(c => c.days);
                                return (
                                    <div key={m.key} className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
                                        <button type="button" aria-expanded={mOpen} onClick={() => flip(m.key)}
                                            className="w-full px-4 py-3.5 flex items-center gap-3 text-left active:bg-stone-50">
                                            <ChevronRight size={18} className={`text-stone-400 shrink-0 transition-transform ${mOpen ? 'rotate-90' : ''}`} />
                                            <span className="flex-1 min-w-0">
                                                <span className="block font-semibold text-stone-900">{monthLabel(m.key)}</span>
                                                <span className="block text-xs text-stone-500">{dayWord(visited(mDays))} recorded</span>
                                            </span>
                                            <span className="text-sm text-stone-500">Worked {hm(mDays.reduce((s, g) => s + ((g.stats && g.stats.worked) || 0), 0))}</span>
                                        </button>
                                        {mOpen && (
                                            <div className="border-t border-stone-200 bg-stone-50 p-3 space-y-3">
                                                {m.cutoffs.map(c => {
                                                    const cOpen = openDates.has(c.key);
                                                    return (
                                                        <div key={c.key} className="bg-white rounded-xl border border-stone-200 overflow-hidden">
                                                            <button type="button" aria-expanded={cOpen} onClick={() => flip(c.key)}
                                                                className="w-full px-4 py-3 flex items-center gap-3 text-left active:bg-stone-50">
                                                                <ChevronRight size={16} className={`text-stone-400 shrink-0 transition-transform ${cOpen ? 'rotate-90' : ''}`} />
                                                                <span className="flex-1 min-w-0">
                                                                    <span className="block font-semibold text-stone-900">{cutoffLabel(c.key)}</span>
                                                                    <span className="block text-xs text-stone-500">{dayWord(visited(c.days))} recorded</span>
                                                                </span>
                                                                <span className="text-sm text-stone-500">Worked {hm(c.days.reduce((s, g) => s + ((g.stats && g.stats.worked) || 0), 0))}</span>
                                                            </button>
                                                            {cOpen && <div className="border-t border-stone-200 divide-y divide-stone-100">{c.days.map(renderDay)}</div>}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
    </div>
)}

            {leaveNotes.length > 0 && (() => {
                const t = leaveNotes[0];
                const ok = t.status === 'APPROVED';
                return (
                    <div className="fixed inset-0 z-[90] bg-stone-900/60 flex items-center justify-center p-6">
                        <div role="alertdialog" aria-modal="true" className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden">
                            <div className="p-6 text-center">
                                <div className={`mx-auto w-16 h-16 rounded-full flex items-center justify-center ${ok ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                                    {ok ? <CheckCircle2 size={34} /> : <XCircle size={34} />}
                                </div>
                                <h2 className="mt-4 text-xl font-bold text-stone-900">{ok ? 'Your leave was approved' : 'Your leave was rejected'}</h2>
                                <div className="mt-4 rounded-2xl bg-stone-50 border border-stone-200 px-4 py-3 text-left">
                                    <div className="font-semibold text-stone-900">{t.leaveTypeName}</div>
                                    <div className="text-sm text-stone-600 mt-0.5">{lvRange(String(t.dateFrom), String(t.dateTo))} · {t.daysUsed} {Number(t.daysUsed) === 1 ? 'day' : 'days'}</div>
                                </div>
                                <p className="mt-3 text-sm text-stone-600">{ok ? 'It now shows in your DTR.' : 'Please talk to HR if you have questions. You can file a new leave anytime.'}</p>
                                {leaveNotes.length > 1 && <p className="mt-2 text-xs text-stone-400">{leaveNotes.length - 1} more update{leaveNotes.length - 1 === 1 ? '' : 's'} after this</p>}
                            </div>
                            <div className="px-6 pb-6">
                                <Btn className="w-full" onClick={closeLeaveNote}>OK</Btn>
                            </div>
                        </div>
                    </div>
                );
            })()}
            {alarm && (
                <div className="fixed inset-0 z-[70] bg-red-600 flex flex-col items-center justify-center p-8 text-center text-white">
                    <Coffee size={48} />
                    <h2 className="mt-4 text-2xl font-extrabold">{alarm === 'over' ? 'Lunch break is over' : 'Lunch ends soon'}</h2>
                    <div className="mt-4 text-7xl font-extrabold tabular-nums">{lunchSecLeft < 0 ? '+' : ''}{lunchClock}</div>
                    <p className="mt-3 text-lg">{alarm === 'over' ? 'Time in now. This counts as late.' : 'Time in before it ends.'}</p>
                    <button type="button" onClick={() => { setAlarm(null); cancelLunchAlarm(); }} className="mt-10 w-full max-w-xs rounded-2xl bg-white text-red-700 font-bold text-lg py-4">Turn off alarm</button>
                </div>
            )}
            {update && (
                <div className="fixed inset-0 z-[80] bg-stone-900/60 flex items-center justify-center p-6">
                    <div role="alertdialog" aria-modal="true" className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden">
                        <div className="p-6 text-center">
                            <div className="mx-auto w-14 h-14 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center"><Download size={28} /></div>
                            <h2 className="mt-4 text-xl font-bold text-stone-900">New version available</h2>
                            <p className="mt-2 text-sm text-stone-600">{update.notes || 'A new version of the app is ready. Download and install it to keep everything working.'}</p>
                            <p className="mt-3 text-xs text-stone-500">When the download finishes, tap the file to install. If Android asks, allow installs from your browser.</p>
                        </div>
                        <div className="px-6 pb-6 space-y-2">
                            <Btn className="w-full" onClick={async () => { try { await LunchAlarm.openUrl({ url: update.url }); } catch { window.open(update.url, '_blank'); } }}><Download size={18} /> Download update</Btn>
                            {!update.force && <Btn variant="ghost" className="w-full" onClick={() => setUpdate(null)}>Later</Btn>}
                        </div>
                    </div>
                </div>
            )}
            {(
                <div className={`fixed inset-0 z-[45] flex ${menu ? '' : 'pointer-events-none'}`} onClick={() => setMenu(false)} aria-hidden={!menu}>
                    <div className={`absolute inset-0 bg-stone-900/50 transition-opacity duration-300 ease-out ${menu ? 'opacity-100' : 'opacity-0'}`} />
                    <nav className={`relative w-72 max-w-[80%] h-full bg-white shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${menu ? 'translate-x-0' : '-translate-x-full'}`} onClick={(e) => e.stopPropagation()}>
                        <div className="bg-orange-50 border-b border-orange-100 px-5 pb-5 flex items-start gap-3" style={{ paddingTop: 'calc(1.25rem + env(safe-area-inset-top))' }}>
                            <EmployeeAvatar name={me?.fullName || name} photoUrl={me?.photoUrl} size={48} />
                            <div className="min-w-0 flex-1">
                                <div className="font-bold text-stone-900 whitespace-nowrap" style={{ fontSize: Math.max(10, Math.min(15, Math.floor(180 / (String(me?.fullName || name).length * 0.5)))) }}>{me?.fullName || name}</div>
                                <div className="text-xs text-orange-700 mt-0.5">{me?.designation || 'Field worker'}</div>
                            </div>
                            
                        </div>
                        <div className="flex-1 p-3 space-y-1">
                            <button type="button" onClick={() => { setMenu(false); setScreen('history'); }} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left font-medium text-stone-800 active:bg-stone-100"><History size={20} className="text-stone-500" /> History</button>
                            <button type="button" onClick={() => { setMenu(false); setScreen('leave'); }} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left font-medium text-stone-800 active:bg-stone-100"><CalendarDays size={20} className="text-stone-500" /> Leave</button>
                        </div>
                        <div className="p-3 border-t border-stone-200" style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}>
                            <div className="flex items-center gap-2"><button type="button" onClick={() => { setMenu(false); setAskLogout(true); }} className="flex-1 min-w-0 flex items-center gap-3 px-4 py-3.5 rounded-xl text-left font-medium text-red-600 active:bg-red-50"><LogOut size={20} /> Log out</button><button type="button" onClick={() => setMenu(false)} aria-label="Close menu" className="w-10 h-10 mr-3 flex-shrink-0 rounded-full border border-stone-300 bg-white text-stone-600 flex items-center justify-center active:bg-stone-100"><ChevronLeft size={20} /></button></div>
                        </div>
                    </nav>
                </div>
            )}
            {askLogout && (
                <div className="fixed inset-0 z-40 bg-stone-900/50 flex items-end" onClick={() => !busy && setAskLogout(false)}>
                    <div className="bg-white w-full rounded-t-3xl p-6" style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
                        <h2 className="text-lg font-bold text-stone-900">Log out?</h2>
                        <p className="text-sm text-stone-600 mt-1">{active > 0
                            ? `${active} ${active === 1 ? 'entry has' : 'entries have'} not uploaded yet. They stay on this phone and upload after you log in again.`
                            : 'You will need to log in again to record your time.'}</p>
                        <div className="grid grid-cols-2 gap-3 mt-5">
                            <Btn variant="ghost" disabled={busy?.k === 'logout'} onClick={() => setAskLogout(false)}>Cancel</Btn>
                            <Btn loading={busy?.k === 'logout'} onClick={doLogout}>Log out</Btn>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FieldApp;