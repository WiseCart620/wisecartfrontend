import React from 'react';

const Cell = ({ label, children }) => (
    <div><div className="text-[10px] uppercase tracking-wide text-stone-400">{label}</div><div className="text-sm font-medium text-stone-800">{children}</div></div>
);

export default Cell;
