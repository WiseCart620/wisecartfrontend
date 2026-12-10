import { PH, minsBetween } from './time';

// minutes between a time out and the next time in (skipped when the lunch break falls in between)
export const travelMins = (g, list, i) => {
    const v = list[i], n = list[i + 1];
    if (!v || !n || !v.timeOut) return null;
    const a = +new Date(v.timeOut), b = +new Date(n.timeIn);
    if (g.lunchStart) { const l = +new Date(g.lunchStart); if (l >= a && l <= b) return null; }
    const m = Math.round((b - a) / 60000);
    return m > 0 ? m : null;
};
export const dayStats = (d) => ({ worked: d.workedMinutes || 0, late: d.lateMinutes || 0, under: d.undertimeMinutes || 0, over: d.overtimeMinutes || d.overtimeAvailable || 0 });
// time inside the field shift window; the whole visit when "Follow start and end" is off, and on Sat/Sun
export const shiftMins = (v, shift) => {
    if (!v.timeIn || !v.timeOut) return null;
    const full = minsBetween(v.timeIn, v.timeOut);
    if (!shift || !shift.followShift) return full;
    const day = new Date(v.timeIn).toLocaleDateString('en-CA', { timeZone: PH });
    const dow = new Date(day + 'T00:00:00Z').getUTCDay();
    if (dow === 0 || dow === 6) return full;
    const a = Math.max(+new Date(v.timeIn), +new Date(`${day}T${shift.fieldStart}:00+08:00`));
    const b = Math.min(+new Date(v.timeOut), +new Date(`${day}T${shift.fieldEnd}:00+08:00`));
    return Math.max(0, Math.round((b - a) / 60000));
};
// visits, lunch break and travel in time order
export const dayRows = (g) => {
    const list = [...g.visits].sort((a, b) => +new Date(a.timeIn) - +new Date(b.timeIn));
    const rows = list.map((v) => ({ kind: 'visit', at: +new Date(v.timeIn), v }));
    if (g.lunchStart) {
        const back = list.find((v) => +new Date(v.timeIn) >= +new Date(g.lunchStart));
        rows.push({ kind: 'lunch', at: +new Date(g.lunchStart), start: g.lunchStart, end: back ? back.timeIn : null });
    }
    list.forEach((v, i) => {
        const m = travelMins(g, list, i);
        if (m) rows.push({ kind: 'travel', at: +new Date(v.timeOut), from: v.timeOut, to: list[i + 1].timeIn, mins: m, toPlace: list[i + 1].place });
    });
    return rows.sort((a, b) => a.at - b.at);
};
