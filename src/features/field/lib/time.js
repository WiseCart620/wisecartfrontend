export const PH = 'Asia/Manila';
export const phDate = () => new Date().toLocaleDateString('en-CA', { timeZone: PH });
export const phHour = () => Number(new Date().toLocaleString('en-US', { timeZone: PH, hour12: false, hour: 'numeric' })) % 24;
export const phMinutes = () => { const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: PH, hour12: false, hour: '2-digit', minute: '2-digit' }).split(':').map(Number); return (h % 24) * 60 + m; };
export const t12 = (iso) => (iso ? new Date(iso).toLocaleTimeString('en-PH', { timeZone: PH, hour: 'numeric', minute: '2-digit' }) : '');
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
export const fmtDur = (m) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
export const hm = (m) => `${Math.floor((m || 0) / 60)}:${String((m || 0) % 60).padStart(2, '0')}`;
export const minsBetween = (a, b) => (a && b ? Math.max(0, Math.round((+new Date(b) - +new Date(a)) / 60000)) : 0);
export const toMin = (s) => { const [h, m] = String(s || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
export const shiftDate = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const dayLabel = (d) => {
    const label = new Date(d + 'T00:00:00+08:00').toLocaleDateString('en-PH', { timeZone: PH, weekday: 'short', month: 'short', day: 'numeric' });
    if (d === phDate()) return `Today, ${label}`;
    if (d === shiftDate(phDate(), -1)) return `Yesterday, ${label}`;
    return label;
};
export const withTz = (s) => (s ? s + '+08:00' : null);
export const cutoffOf = (d) => (Number(d.slice(8, 10)) <= 15 ? 'A' : 'B');
export const monthLabel = (mk) => new Date(mk + '-01T00:00:00+08:00').toLocaleDateString('en-PH', { timeZone: PH, month: 'long', year: 'numeric' });
export const cutoffLabel = (key) => {
    const [y, m, h] = key.split('-');
    const mon = new Date(`${y}-${m}-01T00:00:00+08:00`).toLocaleDateString('en-PH', { timeZone: PH, month: 'short' });
    return h === 'A' ? `${mon} 1 - 15` : `${mon} 16 - ${new Date(Number(y), Number(m), 0).getDate()}`;
};
