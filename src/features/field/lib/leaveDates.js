import { PH } from './time';

export const lvDate = (s) => new Date(s + 'T00:00:00+08:00').toLocaleDateString('en-PH', { timeZone: PH, month: 'short', day: 'numeric' });
export const lvRange = (a, b) => (a === b ? lvDate(a) : `${lvDate(a)} - ${lvDate(b)}`);
