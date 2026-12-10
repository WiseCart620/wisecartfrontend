import React from 'react';
import { History, CalendarDays, LogOut, ChevronLeft } from 'lucide-react';
import EmployeeAvatar from '../../payroll/components/EmployeeAvatar';

const SideMenu = ({ open, me, name, onClose, onHistory, onLeave, onLogout }) => {
    if (false) return null;
    return (
        <div className={`fixed inset-0 z-[45] flex ${open ? '' : 'pointer-events-none'}`} onClick={onClose} aria-hidden={!open}>
            <div className={`absolute inset-0 bg-stone-900/50 transition-opacity duration-300 ease-out ${open ? 'opacity-100' : 'opacity-0'}`} />
            <nav className={`relative w-72 max-w-[80%] h-full bg-white shadow-2xl flex flex-col transform transition-transform duration-300 ease-out ${open ? 'translate-x-0' : '-translate-x-full'}`} onClick={(e) => e.stopPropagation()}>
                <div className="bg-orange-50 border-b border-orange-100 px-5 pb-5 flex items-start gap-3" style={{ paddingTop: 'calc(1.25rem + env(safe-area-inset-top))' }}>
                    <EmployeeAvatar name={me?.fullName || name} photoUrl={me?.photoUrl} size={48} />
                    <div className="min-w-0 flex-1">
                        <div className="font-bold text-stone-900 whitespace-nowrap" style={{ fontSize: Math.max(10, Math.min(15, Math.floor(180 / (String(me?.fullName || name).length * 0.5)))) }}>{me?.fullName || name}</div>
                        <div className="text-xs text-orange-700 mt-0.5">{me?.designation || 'Field worker'}</div>
                    </div>

                </div>
                <div className="flex-1 p-3 space-y-1">
                    <button type="button" onClick={onHistory} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left font-medium text-stone-800 active:bg-stone-100"><History size={20} className="text-stone-500" /> History</button>
                    <button type="button" onClick={onLeave} className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl text-left font-medium text-stone-800 active:bg-stone-100"><CalendarDays size={20} className="text-stone-500" /> Leave</button>
                </div>
                <div className="p-3 border-t border-stone-200" style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}>
                    <div className="flex items-center gap-2"><button type="button" onClick={onLogout} className="flex-1 min-w-0 flex items-center gap-3 px-4 py-3.5 rounded-xl text-left font-medium text-red-600 active:bg-red-50"><LogOut size={20} /> Log out</button><button type="button" onClick={onClose} aria-label="Close menu" className="w-10 h-10 mr-3 flex-shrink-0 rounded-full border border-stone-300 bg-white text-stone-600 flex items-center justify-center active:bg-stone-100"><ChevronLeft size={20} /></button></div>
                </div>
            </nav>
        </div>
    );
};

export default SideMenu;
