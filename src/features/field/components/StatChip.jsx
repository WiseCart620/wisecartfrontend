import React from 'react';

const StatChip = ({ label, value, tone }) => (
    <span className={`px-1.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 ${tone === 'red' ? 'bg-red-50 text-red-700' : tone === 'green' ? 'bg-emerald-50 text-emerald-700' : 'bg-white text-stone-700 border border-stone-200'}`}>{label} {value}</span>
);

export default StatChip;
