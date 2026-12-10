import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { Btn, ErrorBox, inputCls } from './ui';

const TimeInForm = ({ draft, photoUrl, form, setForm, formError, busy, onSubmit, onBack, onRetake }) => {
    return (
        <form onSubmit={onSubmit} className="p-4 space-y-4">
            <button type="button" disabled={!!busy}
                onClick={onBack}
                className="flex items-center gap-1 text-sm font-medium text-orange-700 disabled:opacity-50">
                <ChevronLeft size={18} /> Back
            </button>
            <img src={photoUrl} alt="Your time-in photo" className="w-full rounded-2xl" />
            {draft.accuracy > 100 && <p className="text-sm text-orange-800 bg-orange-50 rounded-xl p-3">Your GPS is only accurate to about {Math.round(draft.accuracy)} m. Retake the photo in an open area for a better location.</p>}
            <datalist id="places">{JSON.parse(localStorage.getItem('fieldPlaces') || '[]').map(p => <option key={p} value={p} />)}</datalist>
            <label className="block">
                <span className="block text-sm font-medium text-stone-700 mb-1">Store or place</span>
                <input className={inputCls} list="places" value={form.place} onChange={(e) => setForm(f => ({ ...f, place: e.target.value }))} />
            </label>
            <label className="block">
                <span className="block text-sm font-medium text-stone-700 mb-1">Purpose of visit</span>
                <input className={inputCls} value={form.purpose} onChange={(e) => setForm(f => ({ ...f, purpose: e.target.value }))} />
            </label>
            {formError && <ErrorBox text={formError} />}
            <div className="grid grid-cols-2 gap-3">
                <Btn variant="ghost" disabled={!!busy} onClick={onRetake}>Retake</Btn>
                <Btn type="submit" loading={busy?.k === 'in'}>Save time in</Btn>
            </div>
        </form>
    );
};

export default TimeInForm;
