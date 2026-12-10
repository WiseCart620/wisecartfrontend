// src/components/filters/InventoryFilters.jsx
import React from 'react';
import SearchableWarehouseDropdown from '../../../components/common/SearchableWarehouseDropdown';
import MultiSelectDropdown from '../../../components/common/MultiSelectDropdown';
import { canSeeWarehouseFilter } from '../../../context/AuthContext';

// label above, control below
const Field = ({ label, className = '', children }) => (
  <div className={`flex flex-col min-w-0 ${className}`}>
    <span className="text-[10px] font-medium text-gray-500 leading-none mb-0.5 truncate">{label}</span>
    {children}
  </div>
);

const InventoryFilters = ({
  user,
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  typeFilter,
  setTypeFilter,
  fromWarehouseFilter,
  setFromWarehouseFilter,
  toWarehouseFilter,
  setToWarehouseFilter,
  fromBranchFilter,
  setFromBranchFilter,
  toBranchFilter,
  setToBranchFilter,
  startDateFilter,
  setStartDateFilter,
  endDateFilter,
  setEndDateFilter,
  warehouses,
  branches,
  onClearFilters,
  productSlot = null,
  leadingSlot = null,
}) => {
  const hasActiveFilters = searchTerm || (statusFilter && statusFilter !== 'ALL') ||
    (typeFilter && typeFilter !== 'ALL') || fromWarehouseFilter || toWarehouseFilter ||
    fromBranchFilter || toBranchFilter || startDateFilter || endDateFilter;

  const branchOptions = (branches || []).map(br => ({
    id: br.id,
    name: br.branchName,
    code: br.branchCode,
  }));

  const toSingle = (value) => (value ? [Number(value)] : []);
  const fromList = (ids, setter) => setter(ids.length ? String(ids[ids.length - 1]) : '');

  const dropdownFix =
    'h-8 [&>div>button]:!h-8 [&>div>button]:!min-h-0 [&>div>button]:!py-0 [&>div>button]:!text-xs';
  const productFix =
    'h-8 [&>div>button]:!h-8 [&>div>button]:!min-h-0 [&>div>button]:!py-0 [&>div>button]:!text-xs [&>div>button>span]:!whitespace-nowrap [&>div>button>span]:truncate [&>div>div:last-child]:!left-auto [&>div>div:last-child]:!right-0';

  const item = 'flex-1 min-w-[140px] lg:min-w-0';
  const selectCls = 'h-8 w-full px-1.5 text-xs border border-gray-300 rounded bg-white focus:ring-2 focus:ring-orange-500';

  return (
    <div className="py-1.5 mb-2">
      <div className="flex flex-wrap lg:flex-nowrap items-end gap-1.5">
        {leadingSlot}


        {canSeeWarehouseFilter(user, 'status') && (
          <Field label="Status" className="flex-1 min-w-[110px] lg:min-w-0">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectCls}>
              <option value="ALL">All</option>
              <option value="PENDING">Pending</option>
              <option value="CONFIRMED">Confirmed</option>
            </select>
          </Field>
        )}

        {canSeeWarehouseFilter(user, 'type') && (
          <Field label="Type" className="flex-1 min-w-[110px] lg:min-w-0">
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={selectCls}>
              <option value="ALL">All</option>
              <option value="STOCK_IN">Stock In</option>
              <option value="TRANSFER">Transfer</option>
              <option value="RETURN">Return</option>
              <option value="DAMAGE">Damage</option>
            </select>
          </Field>
        )}

        {canSeeWarehouseFilter(user, 'warehouse') && (
          <>
            <Field label="From Warehouse" className={item}>
              <div className={dropdownFix}>
                <SearchableWarehouseDropdown
                  warehouses={warehouses}
                  value={fromWarehouseFilter}
                  onChange={setFromWarehouseFilter}
                  placeholder="All"
                />
              </div>
            </Field>
            <Field label="To Warehouse" className={item}>
              <div className={dropdownFix}>
                <SearchableWarehouseDropdown
                  warehouses={warehouses}
                  value={toWarehouseFilter}
                  onChange={setToWarehouseFilter}
                  placeholder="All"
                />
              </div>
            </Field>
          </>
        )}

        {canSeeWarehouseFilter(user, 'branch') && (
          <>
            <Field label="From Branch" className={item}>
              <div className={dropdownFix}>
                <MultiSelectDropdown
                  options={branchOptions}
                  selectedIds={toSingle(fromBranchFilter)}
                  onChange={(ids) => fromList(ids, setFromBranchFilter)}
                  placeholder="All"
                  searchPlaceholder="Search name or code..."
                />
              </div>
            </Field>
            <Field label="To Branch" className={item}>
              <div className={dropdownFix}>
                <MultiSelectDropdown
                  options={branchOptions}
                  selectedIds={toSingle(toBranchFilter)}
                  onChange={(ids) => fromList(ids, setToBranchFilter)}
                  placeholder="All"
                  searchPlaceholder="Search name or code..."
                />
              </div>
            </Field>
          </>
        )}

        {canSeeWarehouseFilter(user, 'date') && (
          <Field label="Date range" className="shrink-0">
            <div className="h-8 flex items-center gap-0.5 border border-gray-300 rounded px-1.5 bg-white">
              <input
                type="date"
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                title="From date"
                className="w-[104px] h-full px-0.5 text-xs border-0 bg-white focus:outline-none focus:ring-0"
              />
              <span className="text-gray-300">–</span>
              <input
                type="date"
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                title="To date"
                className="w-[104px] h-full px-0.5 text-xs border-0 bg-white focus:outline-none focus:ring-0"
              />
            </div>
          </Field>
        )}

        {productSlot && (
          <Field label="Product / UPC / SKU" className="flex-[1.3] min-w-[180px] lg:min-w-0">
            <div className={productFix}>{productSlot}</div>
          </Field>
        )}

        {hasActiveFilters && (
          <button
            onClick={onClearFilters}
            className="shrink-0 h-8 text-xs text-orange-600 hover:text-orange-800 whitespace-nowrap px-1"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
};

export default InventoryFilters;