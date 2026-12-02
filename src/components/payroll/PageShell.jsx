import React from 'react';
import '../../styles/payroll-compact.css';

// Same feel as Sales Management: compact header, the body fills the screen,
// the table scrolls inside its card and the pagination stays pinned at the bottom.
const PageShell = ({
  title, subtitle, action, tabs, tab, onTab,
  maxW = 'max-w-full', children,
}) => (
  <div className="payroll-page h-full w-full flex flex-col overflow-hidden bg-white px-2 lg:px-3 pt-2 lg:pt-3"
    style={{ '--nav-h': '0px', '--head-h': '0px' }}>
    <div className="flex-shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-gray-900 leading-tight">{title}</h1>
          {subtitle && <p className="text-xs text-gray-500 truncate">{subtitle}</p>}
        </div>
        {action && <div className="flex items-center gap-2">{action}</div>}
      </div>
      {tabs && (
        <div className="flex gap-1 border-b border-gray-200 mt-1 overflow-x-auto overflow-y-hidden">
          {tabs.map(t => (
            <button key={t.key} onClick={() => onTab(t.key)}
              className={`px-3 pb-2 pt-1 text-sm font-medium border-b-2 -mb-px whitespace-nowrap transition-colors ${tab === t.key
                ? 'border-orange-600 text-orange-700' : 'border-transparent text-gray-500 hover:text-gray-800'}`}>
              {t.label}
            </button>
          ))}
        </div>
      )}
    </div>
    <div className={`ps-body pt-2 w-full ${maxW} mx-auto`}>{children}</div>
  </div>
);

export default PageShell;
