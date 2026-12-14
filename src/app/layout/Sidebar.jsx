import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Package, Truck, Warehouse, ShoppingCart, Users, LayoutGrid,
  UserPlus, PackageSearch, PackageOpen, ChevronRight, ChevronLeft, ChevronDown,
  Factory, ClipboardList, X, BookOpen, BarChart3, FileText,
  Briefcase, Coins, Landmark, CalendarDays, Percent, Wallet, Gift,
  LogOut, Shield, Search, Clock, FileSpreadsheet, Receipt
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth, hasPermission, can, isSelfOnly, uiAllowed } from '../../context/AuthContext';
import { pageAllowed } from '../sidebarAccess';
import usePendingCounts from '../../shared/hooks/usePendingCounts';
import useWarehouseInvPending from '../hooks/useWarehouseInvPending';
import usePayablesDue from '../../shared/hooks/usePayablesDue';

// File lives in /public, so it is served from the site root. Spaces and brackets are URL-encoded.
const LOGO_SRC = '/WISECART%20Logo%20(2).png';

const allMainMenuItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutGrid },
  { to: '/warehouse-inventory', label: 'Warehouse Inventory', icon: PackageOpen },
  { to: '/inventory', label: 'Inventory Record', icon: PackageSearch },
  { to: '/procurement', label: 'Procurement', icon: ClipboardList },
];

const PAGE_IDS = { '/employees': 'employees', '/pay-types': 'paytypes', '/loans-benefits': 'loans', '/leave': 'leave', '/tax-statutory': 'tax', '/payroll-runs': 'payroll', '/year-end': 'yearend', '/dtr': 'dtr', '/bir/1601c': 'bir_1601c', '/bir/1604c': 'bir_1604c', '/bir/salary-monitoring': 'bir_qb', '/bir/withholding-expanded': 'bir_ewt', '/bir/2550q': 'bir_2550q' };
const payrollSubItems = [
  { to: '/employees', label: 'Employees', icon: Briefcase },
  { to: '/pay-types', label: 'Pay Types', icon: Coins },
  { to: '/loans-benefits', label: 'Loans & Other Deductions', icon: Landmark },
  { to: '/leave', label: 'Leave', icon: CalendarDays },
  { to: '/tax-statutory', label: 'Tax & Statutory', icon: Percent },
  { to: '/dtr', label: 'DTR', icon: Clock },
  { to: '/payroll-runs', label: 'Payroll Runs', icon: Wallet },
  { to: '/year-end', label: 'Year-End', icon: Gift },
  { to: '/bir/1601c', label: 'BIR 1601-C', icon: FileSpreadsheet, bir: true },
  { to: '/bir/1604c', label: 'BIR 1604-C / 2316', icon: FileSpreadsheet, bir: true },
  { to: '/bir/salary-monitoring', label: 'Salary Monitoring (QB)', icon: FileSpreadsheet, bir: true },
  { to: '/bir/withholding-expanded', label: 'BIR 0619-E / 1601-EQ / 1604-E', icon: FileSpreadsheet, bir: true },
  { to: '/bir/2550q', label: 'BIR 2550Q (Quarterly VAT)', icon: FileSpreadsheet, bir: true },
];

const dataEntryItems = [
  { to: '/warehouse', label: 'Warehouse', icon: Warehouse },
  { to: '/branches', label: 'Branches & Companies', icon: Users },
  { to: '/products', label: 'Products', icon: Package },
  { to: '/supplier', label: 'Supplier', icon: Factory },
];

const salesSubItems = [
  { to: '/sales', label: 'All Sales', icon: ShoppingCart, end: true, permAction: 'view' },
  { to: '/sales/journal', label: 'Sales Journal', icon: BookOpen, permAction: 'invoice' },
  { to: '/sales/report', label: 'Sales Report', icon: BarChart3, permAction: 'report' },
];

const deliveriesSubItems = [
  { to: '/deliveries', label: 'Delivery', icon: Truck, end: true, permAction: 'view' },
  { to: '/transmittals', label: 'Transmittal', icon: FileText, permAction: 'transmittal' },
];

// Optional per-item badge: add  badge: { text: '05', tone: 'orange' }  or  { text: 'New', tone: 'purple' }
const badgeTones = {
  orange: 'bg-orange-500 text-white',
  purple: 'bg-violet-500 text-white',
};

const NavItem = ({ item, collapsed, onNavigate, onTip }) => {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      onMouseEnter={(e) => collapsed && onTip({ label: item.label, rect: e.currentTarget.getBoundingClientRect() })}
      onMouseLeave={() => onTip(null)}
      className={({ isActive }) =>
        `relative flex items-center gap-3 rounded-lg text-sm transition-colors
        ${collapsed ? 'justify-center w-10 h-10 mx-auto' : 'px-3 py-2'}
        ${isActive
          ? 'bg-orange-50 text-orange-600 font-normal'
          : 'text-black hover:bg-gray-50 hover:text-black font-normal'}`
      }
    >
      <Icon size={20} strokeWidth={1.5} className="flex-shrink-0" />
      {!collapsed && <span className="truncate flex-1">{item.label}</span>}
      {!collapsed && item.badge && (
        <span className={`px-1.5 py-0.5 rounded text-[11px] font-semibold ${badgeTones[item.badge.tone] || badgeTones.orange}`}>
          {item.badge.text}
        </span>
      )}
      {collapsed && item.badge && (
        <span className="absolute top-0.5 right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-orange-500 text-white text-[10px] font-semibold flex items-center justify-center">{item.badge.text}</span>
      )}
    </NavLink>
  );
};




const Sidebar = ({ isOpen, toggle }) => {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const selfOnly = isSelfOnly(user);
  const pending = usePendingCounts();
  const whInvPending = useWarehouseInvPending(user);
  const payablesDue = usePayablesDue();

  /* ── permissions (unchanged logic) ── */
  const mainMenuItems = isSuperAdmin
    ? allMainMenuItems
    : allMainMenuItems.filter(i => hasPermission(user, {
      '/dashboard': 'dashboard',
      '/warehouse-inventory': 'warehouse_inventory',
      '/inventory': 'inventory',
      '/procurement': 'procurement',
    }[i.to]));

  const showPayroll = isSuperAdmin || (hasPermission(user, 'employees') && payrollSubItems.some((i) => (pageAllowed(user, PAGE_IDS[i.to]) && (!i.bir || uiAllowed(user, 'payroll_tabs', 'tab_an')))));
  const visiblePayrollSubItems = isSuperAdmin
    ? payrollSubItems
    : payrollSubItems.filter((i) => hasPermission(user, 'employees') && (pageAllowed(user, PAGE_IDS[i.to]) && (!i.bir || uiAllowed(user, 'payroll_tabs', 'tab_an'))));

  const showDataEntry = isSuperAdmin ||
    ['warehouse', 'branches', 'products', 'supplier'].some(f => hasPermission(user, f));
  const showSales = isSuperAdmin || hasPermission(user, 'sales');
  const showPayables = isSuperAdmin || hasPermission(user, 'payables');
  const visibleSalesSubItems = isSuperAdmin
    ? salesSubItems
    : salesSubItems.filter(i => can(user, 'sales', i.permAction));
  const showDeliveries = isSuperAdmin || hasPermission(user, 'deliveries');
  const visibleDeliveriesSubItems = isSuperAdmin
    ? deliveriesSubItems
    : deliveriesSubItems.filter(i => can(user, 'deliveries', i.permAction));

  const dataEntryFeatureByPath = {
    '/warehouse': 'warehouse', '/branches': 'branches', '/products': 'products', '/supplier': 'supplier',
  };
  const visibleDataEntryItems = (user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN')
    ? dataEntryItems
    : dataEntryItems.filter(i => hasPermission(user, dataEntryFeatureByPath[i.to]));


  const [sidebarCollapsed, setSidebarCollapsed] = useState(
    () => sessionStorage.getItem('sidebarCollapsed') === '1'
  );

  const [closedSections, setClosedSections] = useState(() => {
    const defaults = {
      general: true, sales: true, deliveries: true,
      payroll: true, bir: true, data: true, admin: true,
    };
    try {
      const saved = JSON.parse(sessionStorage.getItem('sidebarClosed2') || '{}');
      return { ...defaults, ...saved };
    } catch {
      return defaults;
    }
  });

  useEffect(() => {
    sessionStorage.setItem('sidebarClosed2', JSON.stringify(closedSections));
  }, [closedSections]);


  useEffect(() => {
    sessionStorage.setItem('sidebarCollapsed', sidebarCollapsed ? '1' : '0');
  }, [sidebarCollapsed]);


  const [query, setQuery] = useState('');
  const toggleSection = (key) => setClosedSections(prev => ({ ...prev, [key]: !prev[key] }));
  const [tip, setTip] = useState(null);

  const profileRef = useRef(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({});

  const stored = JSON.parse(localStorage.getItem('user') || '{}');
  const fullName = user?.fullName ?? stored.fullName ?? '';
  const username = user?.username ?? stored.username ?? '';
  const email = user?.email ?? stored.email ?? '';
  const role = user?.role ?? stored.role ?? 'User';
  const displayName = fullName || username || 'User';
  const initials = displayName.split(' ').filter(Boolean).slice(0, 2)
    .map(s => s[0]).join('').toUpperCase();

  const toggleProfile = () => {
    if (profileOpen) { setProfileOpen(false); return; }
    const r = profileRef.current.getBoundingClientRect();
    setMenuPos(sidebarCollapsed
      ? { left: r.right + 8, bottom: window.innerHeight - r.bottom }
      : { left: r.left, width: r.width, bottom: window.innerHeight - r.top + 8 });
    setProfileOpen(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('user');
    localStorage.removeItem('refreshToken');
    window.location.href = '/login';
  };

  const onNavigate = () => { setTip(null); if (window.innerWidth < 1024) toggle(); };

  /* ── sections ── */
  const badgeText = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n));
  const withBadge = (i) => {
    const n = i.to === '/leave' ? pending.leave : i.to === '/payroll-runs' ? pending.runs : i.to === '/dashboard' ? pending.dashboard : i.to === '/sales' ? pending.sales : i.to === '/deliveries' ? pending.deliveries : i.to === '/procurement' ? pending.procurement : i.to === '/loans-benefits' ? pending.cashAdvances : i.to === '/sales/journal' ? pending.journal : i.to === '/warehouse-inventory' ? whInvPending : i.to === '/payables' ? payablesDue.count : 0;
    return n > 0 ? { ...i, badge: { text: badgeText(n), tone: 'orange' } } : i;
  };

  const groupCount = (k) => (k === 'payroll' ? pending.payroll + pending.cashAdvances + payablesDue.count : k === 'general' ? pending.dashboard + pending.procurement + whInvPending : k === 'sales' ? pending.sales + pending.journal : k === 'deliveries' ? pending.deliveries : 0);

  const q = query.trim().toLowerCase();
  const sections = [
    { key: 'general', label: 'General', short: 'Gen', items: mainMenuItems.map(withBadge) },
    { key: 'sales', label: 'Sales', short: 'Sal', items: showSales ? visibleSalesSubItems.map(withBadge) : [] },
    { key: 'deliveries', label: 'Deliveries', short: 'Del', items: showDeliveries ? visibleDeliveriesSubItems.map(withBadge) : [] },
    { key: 'payroll', label: 'Payroll', short: 'Pay', items: [...(showPayroll ? visiblePayrollSubItems.filter(i => !i.bir).map(withBadge) : []), ...(showPayables ? [{ to: '/payables', label: 'Payables & Due Dates', icon: Receipt }].map(withBadge) : []), ...(showPayroll && visiblePayrollSubItems.some(i => i.bir) ? [{ label: 'BIR Reports', icon: FileSpreadsheet, groupKey: 'bir', children: visiblePayrollSubItems.filter(i => i.bir) }] : [])] },
    { key: 'data', label: 'Data Entry', short: 'Data', items: showDataEntry ? visibleDataEntryItems : [] },
    { key: 'admin', label: 'Admin', short: 'Adm', items: isSuperAdmin ? [{ to: '/users', label: 'User Management', icon: UserPlus }] : [] },
  ]
    .map(s => ({ ...s, items: q ? s.items.filter(i => i.children ? (i.label.toLowerCase().includes(q) || i.children.some(c => c.label.toLowerCase().includes(q))) : i.label.toLowerCase().includes(q)) : s.items }))
    .filter(s => s.items.length > 0);

  return (
    <>
      {/* Thin, subtle nav scrollbar: faint at rest, darker on hover */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700&display=swap');
        .sidebar-scroll { scrollbar-width: thin; scrollbar-color: transparent transparent; }
        .sidebar-scroll:hover { scrollbar-color: #d1d5db transparent; }
        .sidebar-scroll::-webkit-scrollbar { width: 6px; }
        .sidebar-scroll::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
        .sidebar-scroll::-webkit-scrollbar-track { background: transparent; }
        .sidebar-scroll::-webkit-scrollbar-thumb { background: transparent; border-radius: 9999px; }
        .sidebar-scroll:hover::-webkit-scrollbar-thumb { background: #d1d5db; }
        .sidebar-scroll::-webkit-scrollbar-thumb:hover { background: #9ca3af; }
      `}</style>

      {/* Mobile overlay */}
      <div
        className={`fixed inset-0 bg-white/30 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300
          ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={toggle}
      />

      <aside
        className={`
          fixed top-[var(--banner-h,0px)] bottom-0 left-0 z-50
          w-72 sm:w-64 ${sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-64'}
          bg-white text-gray-700 border-r border-gray-200 overflow-hidden
          transition-[width,transform] duration-200 ease-out will-change-[width] flex flex-col
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
          lg:translate-x-0
        `}
      >
        {/* Header: logo + collapse toggle */}
        <div className={`flex-shrink-0 px-3 pt-4 pb-3 ${sidebarCollapsed ? 'flex flex-col items-center gap-3' : 'flex items-center justify-between'}`}>
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={LOGO_SRC}
              alt="WiseCart"
              className={`flex-shrink-0 object-contain bg-white rounded-xl p-1 shadow-[0_8px_20px_rgba(0,0,0,0.22)] ring-1 ring-black/5 ${sidebarCollapsed ? 'w-11 h-11' : 'w-[52px] h-[52px]'}`}
            />
            {!sidebarCollapsed && (
              <div className="flex flex-col min-w-0 leading-none">
                <span
                  className="text-[18px] font-bold tracking-wide text-gray-900 whitespace-nowrap truncate"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  WISECART
                </span>
                <span className="mt-1 text-[10px] font-medium tracking-[0.2em] text-gray-700 whitespace-nowrap">
                  MERCHANTS CORP.
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => { setTip(null); setSidebarCollapsed(!sidebarCollapsed); }}
            className="hidden lg:flex w-6 h-6 rounded-full border border-gray-200 bg-white text-gray-500 hover:text-orange-600 hover:border-orange-300 items-center justify-center flex-shrink-0 transition-colors"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>

          <button
            onClick={toggle}
            className="lg:hidden p-1.5 rounded-md hover:bg-gray-100 text-gray-500 flex-shrink-0"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Search */}
        <div className={`flex-shrink-0 pb-2 ${sidebarCollapsed ? 'px-0' : 'px-3'}`}>
          {sidebarCollapsed ? (
            <button
              onClick={() => setSidebarCollapsed(false)}
              onMouseEnter={(e) => setTip({ label: 'Search', rect: e.currentTarget.getBoundingClientRect() })}
              onMouseLeave={() => setTip(null)}
              className="w-10 h-10 mx-auto flex items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50"
              aria-label="Search menu"
            >
              <Search size={18} strokeWidth={1.5} />
            </button>
          ) : (
            <div className="relative">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search menu"
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-gray-200 bg-gray-50 text-sm text-gray-700 placeholder:text-gray-400
                  focus:outline-none focus:bg-white focus:border-orange-300 focus:ring-2 focus:ring-orange-100"
              />
            </div>
          )}
        </div>

        {/* Nav */}
        <nav className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden pb-2 sidebar-scroll ${sidebarCollapsed ? 'px-0' : 'px-3'}`}>
          {selfOnly && (
            <NavLink
              to="/my-payslips"
              title={sidebarCollapsed ? 'My Payslips' : undefined}
              onClick={() => window.innerWidth < 1024 && toggle()}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded transition-colors text-sm
                ${isActive ? 'bg-orange-600 text-white font-[600]' : 'hover:bg-orange-50 hover:text-gray-900 hover:font-[600] font-[480] text-gray-600'}
                ${sidebarCollapsed ? 'justify-center' : ''}`
              }
            >
              <Wallet size={20} className="flex-shrink-0" />
              {!sidebarCollapsed && <span className="truncate">My Payslips</span>}
            </NavLink>
          )}
          {sections.map((section, idx) => (
            <div key={section.key} className={sidebarCollapsed ? 'mb-2' : 'mb-1'}>
              {sidebarCollapsed ? (
                <p className={`text-center text-[10px] font-normal tracking-wide text-gray-400 uppercase pb-1 ${idx > 0 ? 'mt-2 pt-2 border-t border-gray-100 mx-3' : 'pt-1'}`}>
                  {section.short}
                </p>
              ) : (
                <button
                  onClick={() => toggleSection(section.key)}
                  className="group w-full flex items-center justify-between px-3 pt-4 pb-1.5 text-[11px] font-medium tracking-wider !text-black uppercase transition-colors"
                  aria-expanded={!closedSections[section.key]}
                >
                  <span>{section.label}</span>
                  <span className="flex items-center gap-2">
                    {groupCount(section.key) > 0 && closedSections[section.key] && !q && (
                      <span className="min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center rounded-full bg-orange-500 text-white text-[11px] font-semibold normal-case tracking-normal">{badgeText(groupCount(section.key))}</span>
                    )}
                    <ChevronDown size={14} className={`transition-transform duration-200 ${closedSections[section.key] ? '-rotate-90' : ''}`} />
                  </span>
                </button>
              )}
              <div className={`space-y-0.5 ${!sidebarCollapsed && !q && closedSections[section.key] ? 'hidden' : ''}`}>
                {section.items.map(item => item.children ? (
                  <div key={item.groupKey}>
                    {sidebarCollapsed ? (
                      item.children.map(c => (
                        <NavItem key={c.to} item={c} collapsed={true} onNavigate={onNavigate} onTip={setTip} />
                      ))
                    ) : (
                      <>
                        <button
                          onClick={() => toggleSection(item.groupKey)}
                          aria-expanded={!closedSections[item.groupKey]}
                          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-black hover:bg-gray-50"
                        >
                          <item.icon size={20} strokeWidth={1.5} className="flex-shrink-0" />
                          <span className="truncate flex-1 text-left">{item.label}</span>
                          <ChevronDown
                            size={14}
                            className={`transition-transform duration-200 ${!q && closedSections[item.groupKey] ? '-rotate-90' : ''}`}
                          />
                        </button>
                        <div className={`ml-5 pl-2 border-l border-gray-200 space-y-0.5 ${!q && closedSections[item.groupKey] ? 'hidden' : ''}`}>
                          {item.children
                            .filter(c => !q || c.label.toLowerCase().includes(q) || item.label.toLowerCase().includes(q))
                            .map(c => (
                              <NavItem key={c.to} item={c} collapsed={false} onNavigate={onNavigate} onTip={setTip} />
                            ))}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <NavItem key={item.to} item={item} collapsed={sidebarCollapsed} onNavigate={onNavigate} onTip={setTip} />
                ))}
              </div>
            </div>
          ))}

          {q && sections.length === 0 && !sidebarCollapsed && (
            <p className="px-3 py-6 text-sm text-gray-400 text-center">No matching pages</p>
          )}
        </nav>

        {/* Profile */}
        <div className="flex-shrink-0 border-t border-gray-200 p-2">
          <button
            ref={profileRef}
            onClick={toggleProfile}
            onMouseEnter={(e) => sidebarCollapsed && setTip({ label: displayName, rect: e.currentTarget.getBoundingClientRect() })}
            onMouseLeave={() => setTip(null)}
            className={`flex items-center gap-3 w-full px-2 py-2 rounded-lg hover:bg-gray-50 transition-colors
              ${sidebarCollapsed ? 'lg:justify-center' : ''}`}
          >
            <div className="relative w-9 h-9 rounded-full bg-orange-100 text-orange-700 text-xs font-semibold flex items-center justify-center flex-shrink-0">
              {initials || 'U'}
              {role === 'SUPER_ADMIN' && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-orange-500 rounded-full flex items-center justify-center">
                  <Shield size={10} className="text-white" />
                </span>
              )}
            </div>
            {!sidebarCollapsed && (
              <>
                <div className="min-w-0 flex-1 text-left">
                  <p className="text-sm font-normal text-gray-900 truncate leading-tight">{displayName}</p>
                  <p className="text-xs text-gray-500 truncate leading-tight">{role}</p>
                </div>
                <span className="w-6 h-6 rounded-full border border-orange-300 text-orange-600 flex items-center justify-center flex-shrink-0">
                  <ChevronRight size={14} />
                </span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Profile popup (portal so the sidebar's overflow can't clip it) */}
      {profileOpen && createPortal(
        <>
          <div className="fixed inset-0 z-[60]" onClick={() => setProfileOpen(false)} />
          <div
            className="fixed z-[70] min-w-[14rem] bg-white rounded-xl shadow-lg border border-gray-200 py-2"
            style={menuPos}
          >
            <div className="px-4 py-2 border-b border-gray-100">
              {fullName && <p className="font-medium text-gray-900 truncate">{fullName}</p>}
              <p className="text-sm text-gray-500 truncate">{username}</p>
              {email && <p className="text-sm text-gray-500 truncate">{email}</p>}
              <span className="inline-block mt-2 px-2.5 py-1 bg-gray-100 rounded-full text-xs font-medium text-gray-700">
                {role}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-2 mt-1 text-left text-sm text-red-600 hover:bg-red-50"
            >
              <LogOut size={16} /> Logout
            </button>
          </div>
        </>,
        document.body
      )}

      {/* Tooltip for the collapsed rail (portal, so it isn't clipped) */}
      {tip && sidebarCollapsed && createPortal(
        <div
          className="fixed z-[80] pointer-events-none px-2.5 py-1.5 rounded-md bg-gray-900 text-white text-xs font-medium whitespace-nowrap shadow-lg"
          style={{ left: tip.rect.right + 10, top: tip.rect.top + tip.rect.height / 2, transform: 'translateY(-50%)' }}
        >
          {tip.label}
        </div>,
        document.body
      )}

      {/* Spacer that pushes page content — desktop only */}
      <div
        className={`hidden lg:block flex-shrink-0 transition-[width] duration-200 ease-out ${sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-64'}`}
      />
    </>
  );
};

export default Sidebar;
