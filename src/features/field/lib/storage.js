import { phDate } from './time';

export const DEFAULT_SHIFT = { fieldStart: '09:00', fieldEnd: '18:00', followShift: false };
export const loadShift = () => { try { return JSON.parse(localStorage.getItem('fieldShift') || 'null') || DEFAULT_SHIFT; } catch { return DEFAULT_SHIFT; } };

// local copy of today (per account)
export const loadDay = (uid) => {
    try {
        const d = JSON.parse(localStorage.getItem(`fieldDay:${uid}`) || 'null');
        if (d && d.date === phDate()) return d;
    } catch { /* ignore */ }
    return { date: phDate(), visits: [], lunchStart: null };
};
export const saveDay = (uid, d) => localStorage.setItem(`fieldDay:${uid}`, JSON.stringify(d));
export const loadHistory = (uid) => { try { return JSON.parse(localStorage.getItem(`fieldHistory:${uid}`) || '[]'); } catch { return []; } };
export const saveHistory = (uid, h) => localStorage.setItem(`fieldHistory:${uid}`, JSON.stringify(h));
