import React from 'react';
import { ChevronRight, Car, Coffee } from 'lucide-react';
import { dayLabel, hm, t12, minsBetween } from '../lib/time';
import { dayRows, shiftMins } from '../lib/dayRows';
import StatChip from './StatChip';
import Cell from './Cell';

const DayCard = ({ g, isOpen, onFlip, lunchMin, shift }) => {
    return (
        <div>
            <button type="button" aria-expanded={isOpen} onClick={() => !g.isToday && onFlip(g.date)}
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

export default DayCard;
