import { refreshPendingCounts } from '../../../shared/hooks/usePendingCounts';
import { useAuth } from '../../../context/AuthContext';
import { ui } from '../../../utils/uiAccess';
import React, { useState, useMemo, useCallback, memo, useEffect, useRef } from 'react';
import { Bell, X, Download, CheckCheck, Trash2, RefreshCw, AlertCircle, AlertTriangle, Info, CheckCircle, Database, Loader2, Filter, XCircle, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { api } from '../../../services/api';
import MultiSelectDropdown from '../../../shared/components/MultiSelectDropdown';

const PAGE_SIZE = 20;

// ── Memoized individual alert row ─────────────────────────────────────────────
const AlertRow = memo(({ alertItem, index, isThisResolving, bulkLoading, onResolve }) => {
  const { user } = useAuth();
  let alertConfig = {
    icon: AlertCircle,
    iconColor: 'text-orange-600',
    leftBorder: 'border-l-orange-400',
    severityColor: 'bg-orange-100 text-orange-800',
    solidBg: 'bg-orange-500'
  };

  if (alertItem.isResolved) {
    alertConfig = { icon: CheckCircle, iconColor: 'text-gray-500', leftBorder: 'border-l-gray-300', severityColor: 'bg-gray-100 text-gray-700', solidBg: 'bg-gray-400' };
  } else if (alertItem.severity === 'CRITICAL') {
    alertConfig = { icon: AlertTriangle, iconColor: 'text-orange-800', leftBorder: 'border-l-orange-800', severityColor: 'bg-orange-800 text-white', solidBg: 'bg-orange-800' };
  } else if (alertItem.severity === 'HIGH') {
    alertConfig = { icon: AlertTriangle, iconColor: 'text-orange-600', leftBorder: 'border-l-orange-600', severityColor: 'bg-orange-100 text-orange-900', solidBg: 'bg-orange-600' };
  } else if (alertItem.severity === 'MEDIUM') {
    alertConfig = { icon: Info, iconColor: 'text-orange-400', leftBorder: 'border-l-orange-400', severityColor: 'bg-orange-50 text-orange-800', solidBg: 'bg-orange-400' };
  } else if (alertItem.severity === 'LOW') {
    alertConfig = { icon: Bell, iconColor: 'text-gray-500', leftBorder: 'border-l-gray-300', severityColor: 'bg-gray-100 text-gray-700', solidBg: 'bg-gray-400' };
  }

  const Icon = alertConfig.icon;

  const alertDate = useMemo(() => {
    try { return alertItem.createdAt ? new Date(alertItem.createdAt) : new Date(); } catch { return new Date(); }
  }, [alertItem.createdAt]);

  const resolvedDate = useMemo(() => {
    try { return alertItem.resolvedAt ? new Date(alertItem.resolvedAt) : null; } catch { return null; }
  }, [alertItem.resolvedAt]);

  return (
    <div className={`px-4 py-3.5 transition-colors bg-white border-b border-l-4 ${alertConfig.leftBorder} border-gray-100 ${isThisResolving ? 'opacity-60' : 'hover:bg-white'}`}>
      <div className="flex gap-3">
        <div className={`w-9 h-9 rounded-full ${alertConfig.solidBg} flex items-center justify-center flex-shrink-0`}>
          <Icon size={16} className="text-white" strokeWidth={2.5} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between mb-1.5 gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                <h4 className="font-semibold text-gray-900 text-[13px]">
                  {alertItem.title || `Alert #${alertItem.id || index + 1}`}
                </h4>
                <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide ${alertConfig.severityColor}`}>
                  {alertItem.severity || 'MEDIUM'}
                </span>
                {alertItem.alertType && (
                  <span className="px-1.5 py-0.5 bg-gray-100 text-gray-600 text-[9px] rounded font-medium">
                    {alertItem.alertType.replace(/_/g, ' ')}
                  </span>
                )}
                {alertItem.isResolved && (
                  <span className="px-1.5 py-0.5 bg-orange-100 text-orange-800 text-[9px] rounded font-semibold">RESOLVED</span>
                )}
              </div>
              <p className="text-gray-600 text-xs leading-relaxed">{alertItem.message || 'No message provided'}</p>
            </div>
            <div className="text-right text-xs text-gray-400 whitespace-nowrap flex-shrink-0">
              <div className="font-medium text-[11px] text-gray-600">
                {alertDate.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}
              </div>
              <div className="text-[10px]">
                {alertDate.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })}
              </div>
              {resolvedDate && (
                <div className="mt-1 pt-1 border-t border-gray-200">
                  <div className="text-[9px] text-gray-400">Resolved</div>
                  <div className="text-[10px] text-gray-500">
                    {resolvedDate.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {(alertItem.branch || alertItem.product || alertItem.currentValue !== null) && (
            <div className="grid grid-cols-3 gap-2 mt-2.5">
              {alertItem.branch && (
                <div className="bg-white p-2 rounded border border-gray-100">
                  <p className="text-[9px] text-gray-400 font-medium uppercase tracking-wide">Branch</p>
                  <p className="font-semibold text-gray-900 text-xs truncate mt-0.5">{alertItem.branch.branchName}</p>
                  <p className="text-[9px] text-gray-400 truncate">{alertItem.branch.branchCode}</p>
                </div>
              )}
              {alertItem.product && (
                <div className="bg-white p-2 rounded border border-gray-100">
                  <p className="text-[9px] text-gray-400 font-medium uppercase tracking-wide">Product</p>
                  <p className="font-semibold text-gray-900 text-xs truncate mt-0.5">{alertItem.product.productName}</p>
                  {alertItem.variationLabel && (
                    <span className="inline-flex items-center px-1 py-0.5 mt-1 rounded text-[9px] bg-orange-50 text-orange-700 font-medium">
                      {alertItem.variationLabel}
                    </span>
                  )}
                  <p className="text-[9px] text-gray-400 truncate">{alertItem.product.sku}</p>
                </div>
              )}
              {(alertItem.currentValue !== null || alertItem.thresholdValue !== null) && (
                <div className="bg-white p-2 rounded border border-gray-100">
                  <p className="text-[9px] text-gray-400 font-medium uppercase tracking-wide">
                    {alertItem.currentValue !== null ? 'Current / Threshold' : 'Threshold'}
                  </p>
                  <div className="flex items-baseline gap-1 mt-0.5">
                    {alertItem.currentValue !== null && (
                      <span className="font-bold text-sm text-gray-900">{alertItem.currentValue}</span>
                    )}
                    {alertItem.thresholdValue !== null && (
                      <>
                        {alertItem.currentValue !== null && <span className="text-gray-300 text-xs">/</span>}
                        <span className="font-semibold text-gray-500 text-xs">{alertItem.thresholdValue}</span>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {!alertItem.isResolved && (
            <div className="flex items-center justify-between mt-3">
              <div className="flex items-center gap-1.5 text-xs text-gray-400">
                {alertItem.saleId && (
                  <span className="px-1.5 py-0.5 bg-gray-100 rounded text-[10px] font-medium">Sale #{alertItem.saleId}</span>
                )}
                {alertItem.referenceId && (
                  <span className="px-1.5 py-0.5 bg-gray-100 rounded text-[10px] font-medium">Ref: {alertItem.referenceId}</span>
                )}
              </div>
              <button
                onClick={() => onResolve(alertItem)} style={ui(user, 'alerts_ui', 'al_resolve') ? undefined : { display: 'none' }}
                disabled={isThisResolving || bulkLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
              >
                {isThisResolving
                  ? <><Loader2 size={12} className="animate-spin" /> Resolving...</>
                  : <><CheckCircle size={12} /> Mark Resolved</>}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

AlertRow.displayName = 'AlertRow';

const AlertManagement = ({ pending = { leave: 0, runs: 0 }, onGo = () => {},
  showNotifications,
  setShowNotifications,
  alerts,
  loadAlerts,
  alertsCurrentPage = 0,
  alertsTotalPages = 1,
  alertsTotalElements = 0,
  alertsLoading = false,
  products = [],
  branches = [],
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterBranchIds, setFilterBranchIds] = useState([]);
  const [filterProductKeys, setFilterProductKeys] = useState([]);
  const [filterCompanyIds, setFilterCompanyIds] = useState([]);
  const [loadingAlertIds, setLoadingAlertIds] = useState(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const branchOptions = useMemo(() => {
    return [...branches]
      .sort((a, b) => a.branchName.localeCompare(b.branchName))
      .map(b => ({ id: b.id, name: `${b.branchName} (${b.branchCode})` }));
  }, [branches]);

  const productOptions = useMemo(() => {
    const map = new Map();
    products.forEach(p => {
      if (p.variations?.length > 0) {
        p.variations.forEach(v => {
          const key = `${p.id}_${v.id}`;
          const label = v.combinationDisplay || v.variationValue;
          map.set(key, `${p.productName} (${label})`);
        });
      } else {
        map.set(`${p.id}`, p.productName);
      }
    });
    return [...map.entries()]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([id, name]) => ({ id, name }));
  }, [products]);

  const companyOptions = useMemo(() => {
    const map = new Map();
    branches.forEach(b => {
      if (b.companyId) map.set(b.companyId, b.companyName);
    });
    return [...map.entries()]
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([id, name]) => ({ id, name }));
  }, [branches]);

  const getResolvedParam = useCallback(() => {
    return activeTab === 'active' ? false : activeTab === 'resolved' ? true : undefined;
  }, [activeTab]);

  const currentFilters = useMemo(() => ({
    severity: filterSeverity !== 'all' ? filterSeverity : undefined,
    alertType: filterType !== 'all' ? filterType : undefined,
    branchIds: filterBranchIds,
    companyIds: filterCompanyIds,
    productKeys: filterProductKeys,
    search: searchQuery || undefined,
  }), [filterSeverity, filterType, filterBranchIds, filterCompanyIds, filterProductKeys, searchQuery]);

  const activeFilterCount = [
    searchQuery,
    filterSeverity !== 'all' ? filterSeverity : '',
    filterType !== 'all' ? filterType : '',
    filterBranchIds.length > 0 ? 'branch' : '',
    filterProductKeys.length > 0 ? 'product' : '',
    filterCompanyIds.length > 0 ? 'company' : '',
  ].filter(Boolean).length;

  const searchDebounceRef = useRef(null);
  const isFirstRun = useRef(true);

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      loadAlerts(0, getResolvedParam(), currentFilters);
    }, 350);
    return () => clearTimeout(searchDebounceRef.current);
  }, [filterSeverity, filterType, filterBranchIds, filterProductKeys, filterCompanyIds, searchQuery]);

  const activeCount = alertsTotalElements; // header count reflects filtered total now
  const resolvedCount = alertsTotalElements;

  const handleTabChange = useCallback(async (tab) => {
    setActiveTab(tab);
    const resolved = tab === 'active' ? false : tab === 'resolved' ? true : undefined;
    setPageLoading(true);
    try { await loadAlerts(0, resolved, currentFilters); }
    finally { setPageLoading(false); }
  }, [loadAlerts, currentFilters]);

  const clearAllFilters = useCallback(async () => {
    setSearchQuery('');
    setFilterSeverity('all');
    setFilterType('all');
    setFilterBranchIds([]);
    setFilterProductKeys([]);
    setFilterCompanyIds([]);
    setPageLoading(true);
    try { await loadAlerts(0, getResolvedParam(), {}); }
    finally { setPageLoading(false); }
  }, [loadAlerts, getResolvedParam]);

  const goToPage = useCallback(async (page) => {
    if (page < 0 || page >= alertsTotalPages || pageLoading) return;
    setPageLoading(true);
    try { await loadAlerts(page, getResolvedParam(), currentFilters); }
    finally { setPageLoading(false); }
  }, [alertsTotalPages, loadAlerts, pageLoading, getResolvedParam, currentFilters]);

  const pageButtons = useMemo(() => {
    if (alertsTotalPages <= 1) return [];
    const pages = [];
    const current = alertsCurrentPage;
    const total = alertsTotalPages;
    const toShow = new Set(
      [0, total - 1, current, current - 1, current + 1].filter(p => p >= 0 && p < total)
    );
    const sorted = [...toShow].sort((a, b) => a - b);
    sorted.forEach((page, i) => {
      if (i > 0 && page - sorted[i - 1] > 1) pages.push('...');
      pages.push(page);
    });
    return pages;
  }, [alertsCurrentPage, alertsTotalPages]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const refreshAfterMutation = useCallback(async () => {
    await loadAlerts(alertsCurrentPage, getResolvedParam(), currentFilters);
    refreshPendingCounts();
  }, [loadAlerts, alertsCurrentPage, getResolvedParam, currentFilters]);

  const handleResolveOne = useCallback(async (alertItem) => {
    setLoadingAlertIds(prev => new Set(prev).add(alertItem.id));
    try {
      const response = await api.put(`/alerts/${alertItem.id}/resolve`, {
        resolvedBy: 'admin', notes: 'Resolved manually'
      });
      if (response.success) {
        await refreshAfterMutation();
        showToast('Alert resolved successfully');
      }
      else showToast('Failed to resolve alert', 'error');
    } catch (err) {
      showToast('Failed to resolve alert: ' + err.message, 'error');
    } finally {
      setLoadingAlertIds(prev => { const n = new Set(prev); n.delete(alertItem.id); return n; });
    }
  }, [refreshAfterMutation, showToast]);

  const handleResolveAll = useCallback(async () => {
    if (!window.confirm(`Resolve all active alerts?`)) return;
    setBulkLoading(true);
    try {
      const response = await api.put('/alerts/resolve-all', {
        resolvedBy: 'admin', notes: 'Resolved all via dashboard'
      });
      if (response.success) {
        await refreshAfterMutation();
        showToast('All active alerts resolved');
      }
      else showToast('Failed to resolve all alerts', 'error');
    } catch (err) {
      showToast('Failed to resolve alerts: ' + err.message, 'error');
    } finally { setBulkLoading(false); }
  }, [refreshAfterMutation, showToast]);

  const handleDownloadAndClear = useCallback(async () => {
    setBulkLoading(true);
    try {
      const response = await api.get('/alerts/export');
      if (response.success && response.data) {
        const blob = new Blob([response.data], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `resolved-alerts-${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(a); a.click();
        window.URL.revokeObjectURL(url); document.body.removeChild(a);
        const del = await api.delete('/alerts/resolved');
        if (del.success) {
          await refreshAfterMutation();
          showToast(`Downloaded and cleared resolved alerts`);
        }
      }
    } catch (err) {
      showToast('Failed to process resolved alerts: ' + err.message, 'error');
    } finally { setBulkLoading(false); }
  }, [refreshAfterMutation, showToast]);

  const handleDeleteAllResolved = useCallback(async () => {
    if (!window.confirm(`Delete all resolved alerts?`)) return;
    setBulkLoading(true);
    try {
      const response = await api.delete('/alerts/resolved');
      if (response.success) {
        await refreshAfterMutation();
        showToast('Deleted resolved alerts');
      }
    } catch (err) {
      showToast('Failed to delete resolved alerts: ' + err.message, 'error');
    } finally { setBulkLoading(false); }
  }, [refreshAfterMutation, showToast]);

  if (!showNotifications) return null;

  const filterChips = [];
  if (searchQuery) filterChips.push({ key: 'search', label: `"${searchQuery}"`, clear: () => setSearchQuery('') });
  if (filterSeverity !== 'all') filterChips.push({ key: 'severity', label: filterSeverity, clear: () => setFilterSeverity('all') });
  if (filterType !== 'all') filterChips.push({ key: 'type', label: filterType.replace(/_/g, ' '), clear: () => setFilterType('all') });
  if (filterBranchIds.length > 0) filterChips.push({ key: 'branch', label: `${filterBranchIds.length} branch${filterBranchIds.length > 1 ? 'es' : ''}`, clear: () => setFilterBranchIds([]) });
  if (filterProductKeys.length > 0) filterChips.push({ key: 'product', label: `${filterProductKeys.length} product${filterProductKeys.length > 1 ? 's' : ''}`, clear: () => setFilterProductKeys([]) });
  if (filterCompanyIds.length > 0) filterChips.push({ key: 'company', label: `${filterCompanyIds.length} compan${filterCompanyIds.length > 1 ? 'ies' : 'y'}`, clear: () => setFilterCompanyIds([]) });

  return (
    <>
      {toast && (
        <div className={`fixed top-6 right-6 z-[9999] flex items-center gap-3 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium
          ${toast.type === 'error' ? 'bg-orange-600' : 'bg-orange-600'}`}>
          {toast.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle size={16} />}
          {toast.message}
        </div>
      )}

      <div
        className="fixed inset-0 bg-gray-900/50 backdrop-blur-[2px] z-40 transition-opacity"
        onClick={() => !bulkLoading && setShowNotifications(false)}
      />

      <div
        className="fixed left-1/2 top-1/2 transform -translate-x-1/2 -translate-y-1/2 w-11/12 max-w-6xl bg-white rounded-2xl shadow-2xl z-50 border border-gray-100 overflow-hidden flex flex-col"
        style={{ height: 'min(90vh, 900px)', minHeight: '500px' }}
      >
        {(bulkLoading || pageLoading) && (
          <div className="absolute inset-0 bg-white/85 backdrop-blur-sm z-10 flex flex-col items-center justify-center gap-3 rounded-2xl">
            <Loader2 className="animate-spin text-orange-600" size={36} />
            <p className="text-gray-700 font-medium text-sm">
              {pageLoading ? 'Loading…' : 'Processing alerts…'}
            </p>
            {!pageLoading && <p className="text-gray-400 text-xs">Please wait, do not close this window</p>}
          </div>
        )}

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div className="px-5 pt-4 pb-3 border-b border-gray-100 bg-white flex-shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-orange-50">
                <Bell className="text-orange-600" size={18} />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-gray-900 leading-tight">Alert Management</h3>
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {alertsTotalElements === 0
                    ? 'No alerts at the moment'
                    : `${alertsTotalElements} total · page ${alertsCurrentPage + 1} of ${alertsTotalPages}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleDownloadAndClear} style={ui(user, 'alerts_ui', 'al_download') ? undefined : { display: 'none' }}
                disabled={bulkLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 text-gray-700 rounded hover:bg-white hover:border-gray-300 transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-medium"
              >
                <Download size={13} /> Download & Clear
              </button>
              {activeTab === 'active' && alertsTotalElements > 0 && (
                <button
                  onClick={handleResolveAll} style={ui(user, 'alerts_ui', 'al_resolve_all') ? undefined : { display: 'none' }}
                  disabled={bulkLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-[11px] font-medium shadow-sm"
                >
                  <CheckCheck size={13} /> Resolve All
                </button>
              )}
              <button
                onClick={() => setShowNotifications(false)}
                disabled={bulkLoading}
                className="p-1.5 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-50 text-gray-400 hover:text-gray-600"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* ── Filter bar ────────────────────────────────────────────── */}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search alerts..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-7 pr-2.5 py-1.5 border border-gray-200 rounded text-[12px] focus:outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400 bg-white transition-colors"
              />
            </div>

            <select
              value={filterSeverity}
              onChange={async e => {
                setFilterSeverity(e.target.value);
                setPageLoading(true);
                try {
                  await loadAlerts(0, getResolvedParam(), { ...currentFilters, severity: e.target.value !== 'all' ? e.target.value : undefined });
                } finally { setPageLoading(false); }
              }}
              className="px-2.5 py-1.5 border border-gray-200 rounded text-[12px] bg-white focus:outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400 text-gray-700"
            >
              <option value="all">All Severities</option>
              <option value="CRITICAL">Critical</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>

            <select
              value={filterType}
              onChange={async e => {
                setFilterType(e.target.value);
                setPageLoading(true);
                try {
                  await loadAlerts(0, getResolvedParam(), { ...currentFilters, alertType: e.target.value !== 'all' ? e.target.value : undefined });
                } finally { setPageLoading(false); }
              }}
              className="px-2.5 py-1.5 border border-gray-200 rounded text-[12px] bg-white focus:outline-none focus:ring-2 focus:ring-orange-100 focus:border-orange-400 text-gray-700"
            >
              <option value="all">All Types</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="PENDING_SALE">Pending Sale</option>
              <option value="REPLENISHMENT_NEEDED">Replenishment</option>
              <option value="UNDERPERFORMING_BRANCH">Underperforming Branch</option>
              <option value="UNDERPERFORMING_PRODUCT">Underperforming Product</option>
              <option value="UNSOLD_PRODUCT">Unsold Product</option>
              <option value="HIGH_VALUE_PENDING">High Value Pending</option>
              <option value="TOP_COMPANY_INACTIVE">Company Inactive</option>
              <option value="LOW_SALES">Low Sales</option>
            </select>

            <div className="min-w-[150px] w-fit max-w-[220px]">
              <MultiSelectDropdown
                options={branchOptions}
                selectedIds={filterBranchIds}
                onChange={async ids => {
                  setFilterBranchIds(ids);
                  setPageLoading(true);
                  try { await loadAlerts(0, getResolvedParam(), { ...currentFilters, branchIds: ids }); }
                  finally { setPageLoading(false); }
                }}
                placeholder="All Branches"
                searchPlaceholder="Search branches..."
              />
            </div>

            <div className="min-w-[150px] w-fit max-w-[220px]">
              <MultiSelectDropdown
                options={productOptions}
                selectedIds={filterProductKeys}
                onChange={async keys => {
                  setFilterProductKeys(keys);
                  setPageLoading(true);
                  try { await loadAlerts(0, getResolvedParam(), { ...currentFilters, productKeys: keys }); }
                  finally { setPageLoading(false); }
                }}
                placeholder="All Products"
                searchPlaceholder="Search products..."
              />
            </div>

            <div className="min-w-[150px] w-fit max-w-[220px]">
              <MultiSelectDropdown
                options={companyOptions}
                selectedIds={filterCompanyIds}
                onChange={async ids => {
                  setFilterCompanyIds(ids);
                  setPageLoading(true);
                  try { await loadAlerts(0, getResolvedParam(), { ...currentFilters, companyIds: ids }); }
                  finally { setPageLoading(false); }
                }}
                placeholder="All Companies"
                searchPlaceholder="Search companies..."
              />
            </div>

            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="flex items-center gap-1 px-2.5 py-1.5 text-orange-600 hover:text-orange-800 rounded text-[11px] font-medium transition-colors whitespace-nowrap"
              >
                <XCircle size={12} />
                Clear all
              </button>
            )}
          </div>

          {filterChips.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-2">
              {filterChips.map(chip => (
                <span key={chip.key} className="inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 bg-orange-50 text-orange-700 rounded-full text-[11px] font-medium border border-orange-100">
                  <span className="leading-none capitalize">{chip.label}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      chip.clear();
                      setPageLoading(true);
                      try { await loadAlerts(0, getResolvedParam(), {}); }
                      finally { setPageLoading(false); }
                    }}
                    className="inline-flex items-center justify-center w-4 h-4 rounded-full hover:bg-orange-200 hover:text-orange-900 transition-colors flex-shrink-0"
                  >
                    <X size={9} strokeWidth={2.5} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {(pending.leave > 0 || pending.runs > 0 || pending.payables > 0) && (
        <div className="px-5 py-2.5 bg-orange-50 border-b border-orange-100 flex flex-wrap items-center gap-3 flex-shrink-0">
          <span className="text-[11px] font-semibold text-orange-800 uppercase tracking-wide">Needs your action</span>
          {pending.leave > 0 && (
            <button onClick={() => { if (typeof setShowNotifications === 'function') setShowNotifications(false); onGo('/leave'); }}
              className="px-2.5 py-1 rounded-full bg-white border border-orange-200 text-[12px] text-orange-800 hover:bg-orange-100">
              {pending.leave} pending leave request{pending.leave > 1 ? 's' : ''}
            </button>
          )}
          {pending.runs > 0 && (
            <button onClick={() => { if (typeof setShowNotifications === 'function') setShowNotifications(false); onGo('/payroll-runs'); }}
              className="px-2.5 py-1 rounded-full bg-white border border-orange-200 text-[12px] text-orange-800 hover:bg-orange-100">
              {pending.runs} payroll run{pending.runs > 1 ? 's' : ''} awaiting action
            </button>
          )}
          {pending.payables > 0 && (
            <button onClick={() => { if (typeof setShowNotifications === 'function') setShowNotifications(false); onGo('/payables'); }}
              title={(pending.payablesItems || []).slice(0, 10).map(p => `${p.payableName}: ${p.daysLeft < 0 ? Math.abs(p.daysLeft) + ' day(s) overdue' : p.daysLeft === 0 ? 'due today' : 'in ' + p.daysLeft + ' day(s)'}`).join('\n')}
              className="px-2.5 py-1 rounded-full bg-white border border-orange-200 text-[12px] text-orange-800 hover:bg-orange-100">
              {pending.payables} payable{pending.payables > 1 ? 's' : ''} due soon or overdue
            </button>
          )}
        </div>
      )}
{/* ── Tabs ──────────────────────────────────────────────────── */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 bg-white/70 border-b border-gray-100 flex-shrink-0">
          <button
            className={`px-3.5 py-1.5 rounded font-semibold text-[12px] transition-colors ${activeTab === 'active' ? 'bg-orange-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'}`}
            onClick={() => handleTabChange('active')}
          >
            Active Alerts
          </button>
          <button
            className={`px-3.5 py-1.5 rounded font-semibold text-[12px] transition-colors ${activeTab === 'resolved' ? 'bg-gray-700 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'}`}
            onClick={() => handleTabChange('resolved')}
          >
            Resolved
          </button>
        </div>

        {/* ── Alert list ─────────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto bg-white/30">
          {activeTab === 'active' && (pending.payablesItems || []).length > 0 && (
            <div className="border-b border-orange-100 bg-orange-50/40">
              <div className="px-4 pt-3 pb-1.5 text-[11px] font-semibold text-orange-800 uppercase tracking-wide">
                Payables due ({(pending.payablesItems || []).length})
              </div>
              {(pending.payablesItems || []).map(p => {
                const left = Number(p.daysLeft);
                const overdue = left < 0;
                const badge = overdue ? `${Math.abs(left)} day(s) overdue` : left === 0 ? 'Due today' : `Due in ${left} day(s)`;
                const badgeCls = overdue ? 'bg-red-100 text-red-700' : left === 0 ? 'bg-orange-100 text-orange-800' : 'bg-amber-100 text-amber-800';
                const dueTxt = p.nextDueDate
                  ? new Date(p.nextDueDate + 'T00:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
                  : '';
                return (
                  <div key={p.id}
                    onClick={() => { if (typeof setShowNotifications === 'function') setShowNotifications(false); onGo('/payables'); }}
                    title="Open Payables & Due Dates"
                    className={`px-4 py-3 flex items-center gap-3 cursor-pointer border-b border-l-4 border-gray-100 bg-white hover:bg-orange-50 ${overdue ? 'border-l-red-500' : 'border-l-orange-400'}`}>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-900 text-[13px]">{p.payableName}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${badgeCls}`}>{badge}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 truncate">
                        Due {dueTxt}{p.dueNote ? ` (${p.dueNote})` : ''}{p.payVia ? ` · Pay via ${p.payVia}` : ''}
                      </p>
                    </div>
                    <div className="text-right text-xs flex-shrink-0">
                      <div className="font-semibold text-gray-900">
                        {p.amount == null ? 'Varies' : Number(p.amount).toLocaleString('en-PH', { style: 'currency', currency: 'PHP' })}
                      </div>
                      {p.amountNote && <div className="text-[10px] text-gray-400">{p.amountNote}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {alertsLoading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="flex gap-4 p-4 bg-white rounded-xl border border-gray-100">
                  <div className="w-11 h-11 bg-gray-100 rounded-xl flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 bg-gray-100 rounded w-1/3" />
                    <div className="h-3 bg-gray-100 rounded w-2/3" />
                    <div className="h-3 bg-gray-100 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : alerts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8">
              {activeFilterCount > 0 ? (
                <>
                  <Filter className="text-gray-300 mb-4" size={64} />
                  <p className="text-lg font-semibold text-gray-700">No alerts match your filters</p>
                  <p className="text-gray-400 text-sm mt-1.5">Try adjusting or clearing your filters</p>
                  <button onClick={clearAllFilters} className="mt-4 px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors text-sm font-medium shadow-sm">
                    Clear all filters
                  </button>
                </>
              ) : activeTab === 'active' ? (
                <>
                  <CheckCircle className="text-orange-400 mb-4" size={64} />
                  <p className="text-lg font-semibold text-gray-700">No Active Alerts</p>
                  <p className="text-gray-400 text-sm mt-1.5">All alerts have been resolved</p>
                </>
              ) : (
                <>
                  <Database className="text-orange-300 mb-4" size={64} />
                  <p className="text-lg font-semibold text-gray-700">No Resolved Alerts</p>
                  <p className="text-gray-400 text-sm mt-1.5">No resolved alerts found</p>
                </>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {alerts.map((alertItem, index) => (
                <AlertRow
                  key={alertItem.id ?? index}
                  alertItem={alertItem}
                  index={alertsCurrentPage * PAGE_SIZE + index}
                  isThisResolving={loadingAlertIds.has(alertItem.id)}
                  bulkLoading={bulkLoading}
                  onResolve={handleResolveOne}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Pagination — always server-driven now, filters included ── */}
        {alertsTotalPages > 1 && (
          <div className="px-5 py-2.5 border-t border-gray-100 bg-white flex-shrink-0 flex items-center justify-between gap-2">
            <span className="text-[11px] text-gray-400 whitespace-nowrap">
              {alertsCurrentPage * PAGE_SIZE + 1}–{Math.min((alertsCurrentPage + 1) * PAGE_SIZE, alertsTotalElements)} of {alertsTotalElements}
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => goToPage(alertsCurrentPage - 1)}
                disabled={alertsCurrentPage === 0 || pageLoading}
                className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-gray-500"
              >
                <ChevronLeft size={15} />
              </button>
              {pageButtons.map((item, i) =>
                item === '...'
                  ? <span key={`ellipsis-${i}`} className="px-1 text-gray-300 text-sm">…</span>
                  : (
                    <button
                      key={item}
                      onClick={() => goToPage(item)}
                      disabled={pageLoading}
                      className={`min-w-[30px] h-7 px-2 rounded text-[12px] font-semibold transition-colors disabled:cursor-not-allowed
                        ${item === alertsCurrentPage ? 'bg-orange-600 text-white shadow-sm' : 'hover:bg-gray-100 text-gray-500'}`}
                    >
                      {item + 1}
                    </button>
                  )
              )}
              <button
                onClick={() => goToPage(alertsCurrentPage + 1)}
                disabled={alertsCurrentPage >= alertsTotalPages - 1 || pageLoading}
                className="p-1.5 rounded hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-gray-500"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        )}

        {/* ── Footer ─────────────────────────────────────────────────── */}
        <div className="px-5 py-2.5 border-t border-gray-100 bg-white/70 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="text-[10px] text-gray-400 font-medium">
              {alertsTotalElements === 0 ? 'No alerts' : `${alertsTotalElements} total`}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => loadAlerts(alertsCurrentPage, getResolvedParam(), currentFilters)}
                disabled={bulkLoading}
                className="flex items-center gap-1 px-2.5 py-1 bg-white border border-gray-200 rounded hover:bg-white hover:border-gray-300 transition-colors text-[10px] font-medium disabled:opacity-50 text-gray-600"
              >
                <RefreshCw size={11} /> Refresh
              </button>
              <button
                onClick={handleDeleteAllResolved} style={ui(user, 'alerts_ui', 'al_clear_resolved') ? undefined : { display: 'none' }}
                disabled={bulkLoading}
                className="flex items-center gap-1 px-2.5 py-1 bg-orange-50 text-orange-600 border border-orange-100 rounded hover:bg-orange-100 transition-colors text-[10px] font-medium disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Trash2 size={11} /> Clear Resolved
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default AlertManagement;