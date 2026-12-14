import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { LocalNotifications } from '@capacitor/local-notifications';
import { quietRequest } from '../../../services/api';
import { useAuth } from '../../../context/AuthContext';
import { phDate, phMinutes, uuid, toMin, shiftDate, withTz, cutoffOf } from '../lib/time';
import { dayStats } from '../lib/dayRows';
import { qAdd, qAll, qPut, qDel } from '../lib/queueDb';
import { unlockAudio, ringAlarm } from '../lib/audio';
import { isNative, LunchAlarm, checkAppUpdate as checkAppUpdateFor, cancelLunchAlarm, stopLunchRing, scheduleLunchAlarm } from '../lib/nativeAlarm';
import { loadShift, loadDay, saveDay, loadHistory, saveHistory } from '../lib/storage';
import { UNLINKED, transient, dead, explain, getPos } from '../lib/errors';
import { sendItem } from '../lib/sendItem';
import { Overlay } from '../components/ui';
import CameraView from '../components/CameraView';
import LeaveScreen from '../components/LeaveScreen';
import LeaveDecisionModal from '../components/LeaveDecisionModal';
import LunchAlarmOverlay from '../components/LunchAlarmOverlay';
import UpdateModal from '../components/UpdateModal';
import SideMenu from '../components/SideMenu';
import LogoutSheet from '../components/LogoutSheet';
import DayCard from '../components/DayCard';
import NoticeScreen from '../components/NoticeScreen';
import Header from '../components/Header';
import HomeScreen from '../components/HomeScreen';
import TimeInForm from '../components/TimeInForm';
import TimeOutScreen from '../components/TimeOutScreen';
import HistoryScreen from '../components/HistoryScreen';

// ---- app update check (native app only). release-apk.ps1 raises APP_BUILD and writes field-version.json
// Keep this line exactly as written: the release script matches "const APP_BUILD = <number>;" in this file.
const APP_BUILD = 11;
const checkAppUpdate = () => checkAppUpdateFor(APP_BUILD);

const EMPTY = { place: '', purpose: '', validatedBy: '' };
const FieldApp = () => {
    const { user, logout } = useAuth();
    const uid = String(user?.id ?? user?.username ?? user?.email ?? 'me');
    const name = user?.fullName || user?.username || 'Field worker';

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
    const [lunchMin, setLunchMin] = useState(() => Number(localStorage.getItem('fieldLunchMin')) || 60); const [shift, setShift] = useState(loadShift); const [update, setUpdate] = useState(null); const [, setNativeBuild] = useState(null); const [lunchWin, setLunchWin] = useState(() => { try { return JSON.parse(localStorage.getItem('fieldLunchWin') || 'null') || [540, 1080]; } catch { return [540, 1080]; } });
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
            if (r.data.lunchMinutes) { setLunchMin(r.data.lunchMinutes); try { localStorage.setItem('fieldLunchMin', String(r.data.lunchMinutes)); } catch { /* ignore */ } } quietRequest('/dtr/shift-config').then(c => { if (c.success && c.data) { const sh = { fieldStart: c.data.fieldStart || '09:00', fieldEnd: c.data.fieldEnd || '18:00', followShift: !!c.data.followShift }; setShift(sh); localStorage.setItem('fieldShift', JSON.stringify(sh)); const w = [toMin(c.data.lunchOpen), toMin(c.data.lunchClose)]; setLunchWin(w); localStorage.setItem('fieldLunchWin', JSON.stringify(w)); } });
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
        let pos = {}; let noLoc = false;
        try { pos = await getPos(); } catch { noLoc = true; }
        setBusy({ k: 'out', t: 'Saving your time out...' });
        const res = await submit(
            { type: 'out', clientId: visit.clientId, capturedAt: at, latitude: pos.latitude, longitude: pos.longitude, signature: sig, validatedBy: outBy.trim() },
            () => updateDay(d => ({ ...d, visits: d.visits.map(v => (v.clientId === visit.clientId ? { ...v, timeOut: at, validatedBy: outBy.trim() } : v)) })));
        setBusy(null);
        if (!res.ok) { setFormError(res.error); return; }
        setSig(null); setOutBy(''); setScreen('home');
        toast.success(res.queued ? 'Saved on this phone. It uploads when you are online.' : 'You are timed out.');
        if (noLoc) toast.error('Time out saved, but your location was not captured. Turn on GPS next time.');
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
    const renderDay = (g) => (
        <DayCard key={g.date} g={g} isOpen={g.isToday || openDates.has(g.date)} onFlip={flip} lunchMin={lunchMin} shift={shift} />
    );

    const discardUnsent = async () => {
        if (!window.confirm('Discard the entries saved on this phone that have not uploaded?')) return;
        for (const i of await mine()) await qDel(i.id);
        refreshQueue();
    };
    if (notice) {
        return <NoticeScreen notice={notice} busy={busy} active={active} failedCount={failed.length} onRecheck={recheck} onLogout={doLogout} onDiscard={discardUnsent} />;
    }

    if (screen === 'camera') return <CameraView onDone={onCaptured} onCancel={() => setScreen('home')} />;

    return (
        <div className={`bg-stone-50 ${screen === 'home' ? 'h-screen flex flex-col overflow-hidden' : 'min-h-screen pb-10'}`}>
            <Toaster position="top-center" />
            {busy && (busy.k === 'in' || busy.k === 'out') && <Overlay text={busy.t} />}

            <Header online={online} active={active} busy={busy} onMenu={() => setMenu(true)} onUpload={() => flush(true)} />

            {screen === 'home' && (
                <HomeScreen open={open} elapsed={open ? mins(open) : 0} onLunch={onLunch} lunchOver={lunchOver} lunchWarn={lunchWarn} lunchStart={day.lunchStart} lunchClock={lunchClock}
                    showLunch={showLunch} busy={busy} failed={failed} todayCard={renderDay(todayGroup)}
                    onTimeIn={() => setScreen('camera')} onTimeOut={() => { setFormError(''); setScreen('out'); }}
                    onStartLunch={startLunch} onRetry={retry} onDiscard={discard} />
            )}

            {screen === 'leave' && <LeaveScreen onBack={() => setScreen('home')} />}

            {screen === 'form' && draft && (
                <TimeInForm draft={draft} photoUrl={photoUrl} form={form} setForm={setForm} formError={formError} busy={busy}
                    onSubmit={submitIn}
                    onBack={() => { setDraft(null); setForm(EMPTY); setFormError(''); setScreen('home'); }}
                    onRetake={() => { setDraft(null); setScreen('camera'); }} />
            )}

            {screen === 'out' && open && (
                <TimeOutScreen open={open} outBy={outBy} setOutBy={setOutBy} sig={sig} setSig={setSig} formError={formError} busy={busy}
                    onBack={() => setScreen('home')} onSubmit={submitOut} />
            )}

            {screen === 'history' && (
                <HistoryScreen months={months} openDates={openDates} onFlip={flip} renderDay={renderDay} onBack={() => setScreen('home')} />
            )}

            <LeaveDecisionModal notes={leaveNotes} onClose={closeLeaveNote} />
            <LunchAlarmOverlay alarm={alarm} clock={lunchClock} secLeft={lunchSecLeft} onStop={() => { setAlarm(null); cancelLunchAlarm(); }} />
            <UpdateModal update={update} onLater={() => setUpdate(null)} />
            <SideMenu open={menu} me={me} name={name} onClose={() => setMenu(false)} onHistory={() => { setMenu(false); setScreen('history'); }} onLeave={() => { setMenu(false); setScreen('leave'); }} onLogout={() => { setMenu(false); setAskLogout(true); }} />
            <LogoutSheet open={askLogout} busy={busy} active={active} onCancel={() => setAskLogout(false)} onConfirm={doLogout} />
        </div>
    );
};

export default FieldApp;