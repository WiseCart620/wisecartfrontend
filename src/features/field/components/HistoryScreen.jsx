import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { hm, monthLabel, cutoffLabel } from '../lib/time';

const visited = (days) => days.filter(g => g.visits.length > 0).length;
const dayWord = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

const HistoryScreen = ({ months, openDates, onFlip, renderDay, onBack }) => {
    return (
        <div className="p-4 space-y-3">
            <button type="button" onClick={onBack} className="flex items-center gap-1 text-sm font-medium text-orange-700">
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
                                            <button type="button" aria-expanded={mOpen} onClick={() => onFlip(m.key)}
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
                                                                <button type="button" aria-expanded={cOpen} onClick={() => onFlip(c.key)}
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
    );
};

export default HistoryScreen;
