// src/components/filters/InventoryFilters.jsx
import React from 'react';
import { Search } from 'lucide-react';
import SearchableWarehouseDropdown from '../common/SearchableWarehouseDropdown';
import MultiSelectDropdown from '../common/MultiSelectDropdown';
import { canSeeFilter } from '../../context/AuthContext';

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
}) => {
  const hasActiveFilters = searchTerm || (statusFilter && statusFilter !== 'ALL') ||
    (typeFilter && typeFilter !== 'ALL') || fromWarehouseFilter || toWarehouseFilter ||
    fromBranchFilter || toBranchFilter || startDateFilter || endDateFilter;

  const branchOptions = (branches || []).map(br => ({
    id: br.id,
    name: br.branchName,
    code: br.branchCode,
  }));

  // Branch filters hold a single id, MultiSelectDropdown works with a list.
  const toSingle = (value) => (value ? [Number(value)] : []);
  const fromList = (ids, setter) => setter(ids.length ? String(ids[ids.length - 1]) : '');

  // compact dropdown buttons
  const dropdownFix =
    '[&>div>button]:!h-8 [&>div>button]:!min-h-0 [&>div>button]:!py-0 [&>div>button]:!text-xs';
  const productFix =
    '[&>div>button]:!h-8 [&>div>button]:!min-h-0 [&>div>button]:!py-0 [&>div>button]:!text-xs [&>div>button>span]:!whitespace-nowrap [&>div>button>span]:truncate';

  // wraps on small screens, one row from 1280px (xl) up; every item shrinks to fit
  const item = 'flex-1 min-w-[130px] xl:min-w-[70px] h-8';
  const selectCls = 'h-8 px-1.5 text-xs border border-gray-300 rounded bg-white focus:ring-2 focus:ring-orange-500 flex-1 min-w-[110px] xl:min-w-[70px]';

  return (
    <div className="py-1.5 mb-2">
      <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5">
        {canSeeFilter(user, 'inventory', 'search') && (
          <div className="relative flex-[1.3] min-w-[150px] xl:min-w-[100px] h-8">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" size={13} />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-7 pr-2 h-8 text-xs border border-gray-300 rounded w-full bg-white focus:ring-2 focus:ring-orange-500"
            />
          </div>
        )}

        {canSeeFilter(user, 'inventory', 'status') && (
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectCls}>
            <option value="ALL">Status</option>
            <option value="PENDING">Pending</option>
            <option value="CONFIRMED">Confirmed</option>
          </select>
        )}

        {canSeeFilter(user, 'inventory', 'type') && (
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className={selectCls}>
            <option value="ALL">Type</option>
            <option value="STOCK_IN">Stock In</option>
            <option value="TRANSFER">Transfer</option>
            <option value="RETURN">Return</option>
            <option value="DAMAGE">Damage</option>
          </select>
        )}

        {canSeeFilter(user, 'inventory', 'warehouse') && (
          <>
            <div className={`${item} ${dropdownFix}`}>
              <SearchableWarehouseDropdown
                warehouses={warehouses}
                value={fromWarehouseFilter}
                onChange={setFromWarehouseFilter}
                placeholder="From Warehouse"
              />
            </div>
            <div className={`${item} ${dropdownFix}`}>
              <SearchableWarehouseDropdown
                warehouses={warehouses}
                value={toWarehouseFilter}
                onChange={setToWarehouseFilter}
                placeholder="To Warehouse"
              />
            </div>
          </>
        )}

        {canSeeFilter(user, 'inventory', 'branch') && (
          <>
            <div className={`${item} ${dropdownFix}`}>
              <MultiSelectDropdown
                options={branchOptions}
                selectedIds={toSingle(fromBranchFilter)}
                onChange={(ids) => fromList(ids, setFromBranchFilter)}
                placeholder="From Branch"
                searchPlaceholder="Search name or code..."
              />
            </div>
            <div className={`${item} ${dropdownFix}`}>
              <MultiSelectDropdown
                options={branchOptions}
                selectedIds={toSingle(toBranchFilter)}
                onChange={(ids) => fromList(ids, setToBranchFilter)}
                placeholder="To Branch"
                searchPlaceholder="Search name or code..."
              />
            </div>
          </>
        )}

        {canSeeFilter(user, 'inventory', 'date') && (
          <div className="h-8 shrink-0 flex items-center gap-0.5 border border-gray-300 rounded px-1.5 bg-white">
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
        )}

        {productSlot && (
          <div className={`flex-[1.3] min-w-[160px] xl:min-w-[110px] h-8 ${productFix}`}>
            {productSlot}
          </div>
        )}

        {hasActiveFilters && (
          <button
            onClick={onClearFilters}
            className="shrink-0 text-xs text-orange-600 hover:text-orange-800 whitespace-nowrap px-1"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
};

export default InventoryFilters;