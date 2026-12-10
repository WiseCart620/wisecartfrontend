import React from 'react';
import { Download } from 'lucide-react';
import { LunchAlarm } from '../lib/nativeAlarm';
import { Btn } from './ui';

const UpdateModal = ({ update, onLater }) => {
    if (!update) return null;
    return (
        <div className="fixed inset-0 z-[80] bg-stone-900/60 flex items-center justify-center p-6">
            <div role="alertdialog" aria-modal="true" className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden">
                <div className="p-6 text-center">
                    <div className="mx-auto w-14 h-14 rounded-full bg-orange-100 text-orange-700 flex items-center justify-center"><Download size={28} /></div>
                    <h2 className="mt-4 text-xl font-bold text-stone-900">New version available</h2>
                    <p className="mt-2 text-sm text-stone-600">{update.notes || 'A new version of the app is ready. Download and install it to keep everything working.'}</p>
                    <p className="mt-3 text-xs text-stone-500">When the download finishes, tap the file to install. If Android asks, allow installs from your browser.</p>
                </div>
                <div className="px-6 pb-6 space-y-2">
                    <Btn className="w-full" onClick={async () => { try { await LunchAlarm.openUrl({ url: update.url }); } catch { window.open(update.url, '_blank'); } }}><Download size={18} /> Download update</Btn>
                    {!update.force && <Btn variant="ghost" className="w-full" onClick={onLater}>Later</Btn>}
                </div>
            </div>
        </div>
    );
};

export default UpdateModal;
