import React from 'react';
import { Btn } from './ui';

const LogoutSheet = ({ open, busy, active, onCancel, onConfirm }) => {
    if (!open) return null;
    return (
        <div className="fixed inset-0 z-40 bg-stone-900/50 flex items-end" onClick={() => !busy && onCancel()}>
            <div className="bg-white w-full rounded-t-3xl p-6" style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom))' }} onClick={(e) => e.stopPropagation()}>
                <h2 className="text-lg font-bold text-stone-900">Log out?</h2>
                <p className="text-sm text-stone-600 mt-1">{active > 0
                    ? `${active} ${active === 1 ? 'entry has' : 'entries have'} not uploaded yet. They stay on this phone and upload after you log in again.`
                    : 'You will need to log in again to record your time.'}</p>
                <div className="grid grid-cols-2 gap-3 mt-5">
                    <Btn variant="ghost" disabled={busy?.k === 'logout'} onClick={onCancel}>Cancel</Btn>
                    <Btn loading={busy?.k === 'logout'} onClick={onConfirm}>Log out</Btn>
                </div>
            </div>
        </div>
    );
};

export default LogoutSheet;
