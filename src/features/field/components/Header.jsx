import React from 'react';
import { Menu, Wifi, WifiOff, RefreshCw } from 'lucide-react';
import { PH } from '../lib/time';
import { Spinner } from './ui';

const Header = ({ online, active, busy, onMenu, onUpload }) => {
    return (
        <header className="bg-white border-b border-stone-200 sticky top-0 z-20 shrink-0" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
            <div className="px-4 py-3 flex items-center gap-3">
                <button type="button" onClick={onMenu} aria-label="Menu" className="p-2 -ml-2 rounded-lg text-stone-700 active:bg-stone-100"><Menu size={24} /></button>
                <div className="min-w-0 flex-1">
                    <div className="font-semibold text-stone-900 truncate">WiseCart Field</div>
                    <div className="text-xs text-stone-500">{new Date().toLocaleDateString('en-PH', { timeZone: PH, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</div>
                </div>
                <span className={`flex items-center gap-1 text-xs font-medium ${online ? 'text-emerald-700' : 'text-orange-700'}`}>
                    {online ? <Wifi size={15} /> : <WifiOff size={15} />}{online ? 'Online' : 'Offline'}
                </span>
            </div>
            {(!online || active > 0) && (
                <div className="px-4 py-2 bg-orange-50 border-t border-orange-100 text-xs text-orange-900 flex items-center justify-between gap-2">
                    <span>{!online
                        ? (active > 0 ? `No internet. ${active} waiting to upload.` : 'No internet. Entries are saved on this phone.')
                        : `${active} ${active === 1 ? 'entry is' : 'entries are'} waiting to upload.`}</span>
                    {online && active > 0 && (
                        <button type="button" onClick={onUpload} disabled={busy?.k === 'sync'} className="font-semibold flex items-center gap-1">
                            {busy?.k === 'sync' ? <Spinner size={12} /> : <RefreshCw size={12} />} Upload now
                        </button>
                    )}
                </div>
            )}
        </header>
    );
};

export default Header;
