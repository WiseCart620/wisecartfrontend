import React from 'react';
import { LogOut, Coffee, Camera, AlertTriangle } from 'lucide-react';
import { t12, fmtDur } from '../lib/time';
import { LABEL } from '../lib/sendItem';
import { Btn } from './ui';

const HomeScreen = ({ open, elapsed, onLunch, lunchOver, lunchWarn, lunchStart, lunchClock, showLunch, busy, failed, todayCard, onTimeIn, onTimeOut, onStartLunch, onRetry, onDiscard }) => {
    return (
        <div className="flex-1 min-h-0 flex flex-col">
            <div className="shrink-0 px-4 pt-4 pb-3 space-y-3 bg-stone-50 border-b border-stone-200">
                {open ? (
                <div className="relative bg-white rounded-2xl border border-orange-200 p-5">
                    <div className="text-sm font-medium text-orange-700">You are at</div>
                    <div className="text-2xl font-bold text-stone-900 mt-0.5 pr-10">{open.place}</div>
                    <div className="text-stone-600 mt-1">{open.purpose}</div>
                    <div className="text-sm text-stone-500 mt-3">Timed in at {t12(open.timeIn)}. On site for {fmtDur(elapsed)}.</div>
                    <Btn className="mt-5 w-full py-4" onClick={onTimeOut}><LogOut size={20} /> Time out</Btn>
                </div>
            ) : onLunch ? (
                <div className={`relative rounded-2xl px-5 py-8 border text-center ${lunchOver ? 'bg-red-50 border-red-300' : lunchWarn ? 'bg-amber-50 border-amber-300 animate-pulse' : 'bg-orange-50 border-orange-200'}`}>
                    <div className="font-semibold text-stone-900 flex items-center justify-center gap-2"><Coffee size={20} /> Lunch break since {t12(lunchStart)}</div>
                    <div className={`mt-5 text-7xl font-extrabold tabular-nums tracking-tight ${lunchOver ? 'text-red-600' : lunchWarn ? 'text-amber-600' : 'text-orange-700'}`}>{lunchOver ? '+' : ''}{lunchClock}</div>
                    <div className={`mt-3 text-base ${lunchOver ? 'text-red-700 font-semibold' : lunchWarn ? 'text-amber-800 font-semibold' : 'text-stone-600'}`}>
                        {lunchOver ? 'Over your lunch break. This counts as late.' : lunchWarn ? '5 minutes or less left! Time in now.' : 'left. Time in again before it ends.'}
                    </div>
                    <Btn className="mt-6 w-full py-4" onClick={onTimeIn}><Camera size={20} /> Time in</Btn>
                </div>
            ) : (
                <div className="relative bg-white rounded-2xl border border-stone-200 p-6 text-center">
                    <div className="text-lg font-bold text-stone-900">Ready for your next visit</div>
                    <p className="text-sm text-stone-500 mt-1">Take a photo at the store. Your location is added automatically.</p>
                    <Btn className="mt-5 w-full py-4 text-lg" onClick={onTimeIn}><Camera size={22} /> Time in</Btn>
                </div>
            )}
                {showLunch && <Btn variant="soft" className="w-full" loading={busy?.k === 'lunch'} onClick={onStartLunch}><Coffee size={20} /> Start lunch break</Btn>}

            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-4 pb-10 space-y-4">
                {failed.length > 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 space-y-2">
                    <div className="font-semibold flex items-center gap-2"><AlertTriangle size={16} /> The server did not accept {failed.length === 1 ? 'an entry' : 'some entries'}</div>
                    {failed.map(f => (
                        <div key={f.id} className="flex items-start justify-between gap-3">
                            <span>{LABEL[f.type]}: {f.error || 'Rejected by the server.'}</span>
                            <span className="shrink-0 space-x-3">
                                <button type="button" className="font-semibold underline" onClick={() => onRetry(f)}>Retry</button>
                                <button type="button" className="underline" onClick={() => onDiscard(f.id)}>Discard</button>
                            </span>
                        </div>
                    ))}
                </div>
            )}
<div className="bg-white rounded-2xl border border-stone-200 overflow-hidden">{todayCard}</div>
            </div>
        </div>
    );
};

export default HomeScreen;
