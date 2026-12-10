import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Toaster } from 'react-hot-toast';
import { Btn } from './ui';

const NoticeScreen = ({ notice, busy, active, failedCount, onRecheck, onLogout, onDiscard }) => {
    const unlinked = notice.type === 'unlinked';
    return (
        <div className="min-h-screen bg-stone-50 flex flex-col items-center justify-center p-8 text-center">
            <Toaster position="top-center" />
            <div className="w-14 h-14 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center mb-5"><AlertTriangle size={28} /></div>
            <h1 className="text-xl font-bold text-stone-900">{unlinked ? 'Your account is not set up for field work' : 'Your session expired'}</h1>
            <p className="text-stone-600 mt-2">{unlinked
                ? 'Your login is not linked to an employee record yet. Ask your administrator to link it, then check again.'
                : 'Log in again to continue. Entries saved on this phone upload after you log in.'}</p>
            <div className="w-full mt-8 space-y-3">
                {unlinked && <Btn className="w-full" loading={busy?.k === 'check'} onClick={onRecheck}>Check again</Btn>}
                <Btn className="w-full" variant={unlinked ? 'ghost' : 'primary'} loading={busy?.k === 'logout'} onClick={onLogout}>{unlinked ? 'Log out' : 'Log in again'}</Btn>
                {unlinked && active + failedCount > 0 && (
                    <button type="button" className="text-sm text-stone-500 underline pt-2"
                        onClick={onDiscard}>Discard {active + failedCount} unsent {active + failedCount === 1 ? 'entry' : 'entries'}</button>
                )}
            </div>
        </div>
    );
};

export default NoticeScreen;
