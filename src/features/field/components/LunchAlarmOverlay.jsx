import React from 'react';
import { Coffee } from 'lucide-react';

const LunchAlarmOverlay = ({ alarm, clock, secLeft, onStop }) => {
    if (!alarm) return null;
    return (
        <div className="fixed inset-0 z-[70] bg-red-600 flex flex-col items-center justify-center p-8 text-center text-white">
            <Coffee size={48} />
            <h2 className="mt-4 text-2xl font-extrabold">{alarm === 'over' ? 'Lunch break is over' : 'Lunch ends soon'}</h2>
            <div className="mt-4 text-7xl font-extrabold tabular-nums">{secLeft < 0 ? '+' : ''}{clock}</div>
            <p className="mt-3 text-lg">{alarm === 'over' ? 'Time in now. This counts as late.' : 'Time in before it ends.'}</p>
            <button type="button" onClick={onStop} className="mt-10 w-full max-w-xs rounded-2xl bg-white text-red-700 font-bold text-lg py-4">Turn off alarm</button>
        </div>
    );
};

export default LunchAlarmOverlay;
