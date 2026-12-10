import React from 'react';
import '../../../styles/payroll-compact.css';

// Title on the left, tabs on the right (same row). Body fills the screen; table scrolls inside its card.
const PageShell = ({
  title, subtitle, action, tabs, tab, onTab,
  maxW = 'max-w-full', children,
}) => (
  <div className="payroll-page h-full w-full flex flex-col overflow-hidden bg-white px-2 lg:px-3 pt-2"
    style={{ '--nav-h': '0px', '--head-h': '0px' }}>
    <div className="flex-shrink-0 flex flex-wrap items-end justify-between gap-x-4 border-b border-gray-200">
      <div className="min-w-0 pb-1.5">
        <h1 className="text-lg font-semibold text-gray-900 leading-tight">{title}</h1>
        {subtitle && <p className="text-xs text-gray-500 truncate">{subtitle}</p>}
      </div>
      {tabs ? (
        <div className="flex gap-1 overflow-x-auto overflow-y-hidden -mb-px">
          {tabs.map(t => (
            <button key={t.key} onClick={() => onTab(t.key)}
              className={`px-2.5 pb-2 pt-1 text-[13px] font-medium border-b-2 whitespace-nowrap transition-colors ${tab === t.key
                ? 'border-orange-600 text-orange-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
              {t.label}
            </button>
          ))}
        </div>
      ) : (action && <div className="flex items-center gap-2 pb-1.5">{action}</div>)}
    </div>
    <div className={`ps-body pt-2 w-full ${maxW} mx-auto`}>{children}</div>
  </div>
);

export default PageShell;