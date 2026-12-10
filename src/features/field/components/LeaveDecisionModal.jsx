import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { lvRange } from '../lib/leaveDates';
import { Btn } from './ui';

const LeaveDecisionModal = ({ notes, onClose }) => {
    if (!notes.length) return null;
    const t = notes[0];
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
                    {notes.length > 1 && <p className="mt-2 text-xs text-stone-400">{notes.length - 1} more update{notes.length - 1 === 1 ? '' : 's'} after this</p>}
                </div>
                <div className="px-6 pb-6">
                    <Btn className="w-full" onClick={onClose}>OK</Btn>
                </div>
            </div>
        </div>
    );
};

export default LeaveDecisionModal;
