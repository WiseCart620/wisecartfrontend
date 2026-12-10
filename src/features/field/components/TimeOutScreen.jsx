import React from 'react';
import { t12 } from '../lib/time';
import { Btn, ErrorBox, inputCls } from './ui';
import SignaturePad from './SignaturePad';

const TimeOutScreen = ({ open, outBy, setOutBy, sig, setSig, formError, busy, onBack, onSubmit }) => {
    return (
        <div className="p-4 space-y-4">
            <div className="bg-white rounded-2xl border border-stone-200 p-4">
                <div className="font-semibold text-stone-900">{open.place}</div>
                <div className="text-sm text-stone-500">Timed in at {t12(open.timeIn)}.</div>
            </div>
            <p className="text-sm text-stone-600">Enter the name of the person in charge, ask them to sign below, then tap Time out.</p>
            <label className="block">
                <span className="block text-sm font-medium text-stone-700 mb-1">Validated by (person in charge)</span>
                <input className={inputCls} value={outBy} onChange={(e) => setOutBy(e.target.value)} />
            </label>
            <SignaturePad onChange={setSig} />
            {formError && <ErrorBox text={formError} />}
            <div className="grid grid-cols-2 gap-3">
                <Btn variant="ghost" disabled={!!busy} onClick={onBack}>Back</Btn>
                <Btn onClick={onSubmit} loading={busy?.k === 'out'} disabled={!sig || !outBy.trim()}>Time out</Btn>
            </div>
        </div>
    );
};

export default TimeOutScreen;
