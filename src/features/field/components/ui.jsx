import React from 'react';
import { AlertTriangle } from 'lucide-react';

// ---------------------------------------------------------------- small UI pieces
export const Spinner = ({ size = 20 }) => (
    <span style={{ width: size, height: size }} className="inline-block shrink-0 border-2 border-current border-t-transparent rounded-full animate-spin" />
);

export const Btn = ({ loading, variant = 'primary', className = '', disabled, children, ...rest }) => {
    const look = {
        primary: 'bg-orange-600 text-white active:bg-orange-700 shadow-sm',
        soft: 'bg-orange-50 text-orange-800 active:bg-orange-100',
        ghost: 'bg-white text-stone-700 border border-stone-300 active:bg-stone-100',
    }[variant];
    return (
        <button type="button" {...rest} disabled={disabled || loading}
            className={`rounded-xl py-3.5 px-4 font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${look} ${className}`}>
            {loading && <Spinner />}{children}
        </button>
    );
};

export const Overlay = ({ text }) => (
    <div className="fixed inset-0 z-[60] bg-stone-900/60 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl px-6 py-5 flex items-center gap-3 text-stone-800 shadow-xl">
            <span className="text-orange-600"><Spinner size={24} /></span>
            <span className="font-medium">{text}</span>
        </div>
    </div>
);

export const ErrorBox = ({ text }) => (
    <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800 flex gap-2 items-start">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" /><div>{text}</div>
    </div>
);

export const inputCls = 'w-full px-4 py-3 rounded-xl border border-stone-300 bg-white text-base text-stone-900 focus:border-orange-500 focus:ring-2 focus:ring-orange-200 outline-none';
