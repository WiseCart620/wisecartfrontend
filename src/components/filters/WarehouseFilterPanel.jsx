import React from 'react';
import SearchableWarehouseDropdown from '../common/SearchableWarehouseDropdown';
import { canSeeFilter, canSeeFilterAny } from '../../context/AuthContext';

import { useEffect } from 'react';
import ProductMultiSelectDropdown from '../common/ProductMultiSelectDropdown';

const WarehouseFilterPanel = ({
  user,
  showWarehouseFilter,
  warehouses,
  productOptions = [],
  filters,
  updateFilter,
  clearFilters
}) => {
  const selectedKeys = filters.productKeys || [];
  const canProduct = canSeeFilterAny(user, 'warehouse_inventory', 'product');
  const canWarehouse = canSeeFilterAny(user, 'warehouse_inventory', 'warehouse');
  const canQuantity = canSeeFilterAny(user, 'warehouse_inventory', 'quantity');
  const canDate = canSeeFilterAny(user, 'warehouse_inventory', 'date');

  useEffect(() => {
    if (!canWarehouse && filters.warehouse) updateFilter('warehouse', '');
    if (!canQuantity && (filters.minQty || filters.maxQty)) {
      updateFilter('minQty', '');
      updateFilter('maxQty', '');
    }
    if (!canDate && (filters.startDate || filters.endDate)) {
      updateFilter('startDate', '');
      updateFilter('endDate', '');
    }
  }, [canWarehouse, canQuantity, canDate]);

  if (!showWarehouseFilter) return null;

  const hasActiveFilters =
    (canProduct && selectedKeys.length > 0) ||
    (canWarehouse && filters.warehouse) ||
    (canQuantity && (filters.minQty || filters.maxQty)) ||
    (canDate && (filters.startDate || filters.endDate));

  return (
    <div className="bg-white p-0 py-1 mb-1 flex-shrink-0">
      <div className="flex flex-nowrap items-center gap-1.5">
        {canWarehouse && (
          <div className="flex-1 min-w-[110px] max-w-[208px] h-8">
            <SearchableWarehouseDropdown
              warehouses={warehouses}
              value={filters.warehouse}
              onChange={(value) => updateFilter('warehouse', value)}
              placeholder="All Warehouses"
            />
          </div>
        )}

        {canQuantity && (
          <div className="h-8 flex items-center gap-1 border border-gray-300 rounded px-2 flex-shrink-0">
            <span className="text-[11px] text-gray-400 whitespace-nowrap pl-0.5">Stock</span>
            <input
              type="number"
              placeholder="Min"
              value={filters.minQty}
              onChange={(e) => updateFilter('minQty', e.target.value)}
              className="w-12 h-full px-1 text-xs border-0 focus:outline-none focus:ring-0"
            />
            <span className="text-gray-300">–</span>
            <input
              type="number"
              placeholder="Max"
              value={filters.maxQty}
              onChange={(e) => updateFilter('maxQty', e.target.value)}
              className="w-12 h-full px-1 text-xs border-0 focus:outline-none focus:ring-0"
            />
          </div>
        )}

        {canDate && (
          <div className="h-8 flex items-center gap-1 border border-gray-300 rounded px-2 flex-shrink-0">
            <span className="text-[11px] text-gray-400 whitespace-nowrap pl-0.5">Date</span>
            <input
              type="date"
              value={filters.startDate}
              onChange={(e) => updateFilter('startDate', e.target.value)}
              className="w-[108px] h-full px-0.5 text-xs border-0 focus:outline-none focus:ring-0"
            />
            <span className="text-gray-300">–</span>
            <input
              type="date"
              value={filters.endDate}
              onChange={(e) => updateFilter('endDate', e.target.value)}
              className="w-[108px] h-full px-0.5 text-xs border-0 focus:outline-none focus:ring-0"
            />
          </div>
        )}

        {canProduct && (
          <div className="flex-1 min-w-[120px] max-w-[300px] [&>div>button]:!h-8 [&>div>button]:!min-h-0 [&>div>button]:!py-0 [&>div>button]:!px-2 [&>div>button]:!text-sm [&>div>button>span]:!truncate [&>div>button>span]:!whitespace-nowrap">
            <ProductMultiSelectDropdown
              options={productOptions}
              selectedIds={selectedKeys}
              onChange={(ids) => updateFilter('productKeys', ids.length > 0 && ids.length >= productOptions.length ? [] : ids)}
              placeholder="Product / UPC / SKU"
              disabled={productOptions.length === 0}
            />
          </div>
        )}

        {hasActiveFilters && (
          <button
            onClick={clearFilters}
            className="text-sm text-orange-600 hover:text-orange-800 font-medium whitespace-nowrap flex-shrink-0"
          >
            Clear filters
          </button>
        )}

        <div id="warehouse-filter-actions" className="ml-auto flex items-center flex-shrink-0" />
      </div>


    </div>
  );
};

export default WarehouseFilterPanel;