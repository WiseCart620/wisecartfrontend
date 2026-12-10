// src/components/filters/DeliveryFilters.jsx
import React from 'react';
import ProductMultiSelectDropdown from '../../../components/common/ProductMultiSelectDropdown';
import MultiSelectDropdown from '../../../components/common/MultiSelectDropdown';
import { canSeeFilter } from '../../../context/AuthContext';

const DeliveryFilters = ({
  user,
  filterData,
  onFilterChange,
  onReset,
  companies = [],
  branches = [],
  warehouses = [],
  products = [],
  statusOptions = ['PREPARING', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'PENDING', 'RETURNED']
}) => {
  const companyOptions = companies.map(c => ({ id: c.id, name: c.companyName }));
  const branchOptions = branches.map(b => ({ id: b.id, name: `${b.branchName} (${b.branchCode})` }));
  const warehouseOptions = warehouses.map(w => ({ id: w.id, name: `${w.warehouseName} (${w.warehouseCode})` }));

  const productOptions = products.flatMap(product => {
    const selectedCompanyIds = filterData.companyIds || [];
    if (product.variations && product.variations.length > 0) {
      return product.variations
        .filter(variation => {
          if (selectedCompanyIds.length === 0) return true;
          return (variation.companyPrices || []).some(cp => selectedCompanyIds.includes(cp.company?.id));
        })
        .map(variation => ({
          id: `${product.id}_${variation.id}`,
          parentProductId: product.id,
          variationId: variation.id,
          name: product.productName,
          fullName: product.productName,
          subLabel: variation.combinationDisplay || 'Variation',
          upc: variation.upc || product.upc || '',
          sku: variation.sku || product.sku || '',
          isVariation: true,
        }));
    }

    if (selectedCompanyIds.length > 0) {
      const hasCompanyPrice = (product.companyBasePrices || [])
        .some(cbp => selectedCompanyIds.includes(cbp.company?.id));
      if (!hasCompanyPrice) return [];
    }

    return [{
      id: `prod_${product.id}`,
      parentProductId: product.id,
      variationId: null,
      name: product.productName,
      fullName: product.productName,
      subLabel: 'No variations',
      upc: product.upc || '',
      sku: product.sku || '',
      isVariation: false,
    }];
  });

  const selectedProductOptionIds = productOptions
    .filter(o => (filterData.productFilters || []).some(pf =>
      pf.productId === o.parentProductId &&
      (pf.variationId ?? null) === (o.variationId ?? null)
    ))
    .map(o => o.id);

  const handleProductIdsChange = (ids) => {
    const next = ids
      .map(id => productOptions.find(o => o.id === id))
      .filter(Boolean)
      .map(o => ({
        productId: o.parentProductId,
        variationId: o.variationId ?? null,
        label: o.subLabel && o.subLabel !== 'No variations'
          ? `${o.fullName} — ${o.subLabel}`
          : o.fullName,
      }));
    onFilterChange({ productFilters: next });
  };

  const filteredBranchOptions = (filterData.companyIds && filterData.companyIds.length > 0)
    ? branches
      .filter(b => filterData.companyIds.includes(b.company?.id))
      .map(b => ({ id: b.id, name: `${b.branchName} (${b.branchCode})` }))
    : branchOptions;

  const hasActiveFilters = Object.entries(filterData).some(
    ([k, v]) => {
      if (k === 'status' && v === 'HIDE_CANCELLED') return false;
      if (k === 'productFilters' || k === 'warehouseIds' || k === 'companyIds' || k === 'branchIds') {
        return Array.isArray(v) && v.length > 0;
      }
      return v !== '' && v !== null && v !== undefined;
    }
  );

  const dropdownFix = '[&>div>button]:!h-8 [&>div>button]:!min-h-0 [&>div>button]:!py-0 [&>div>button]:!text-sm [&>div>button>span]:!truncate [&>div>button>span]:!whitespace-nowrap';

  return (
    <div className="py-1 mb-1 flex-shrink-0">
      <div className="flex flex-nowrap items-end gap-1.5 pt-4">
        {canSeeFilter(user, 'deliveries', 'company') && (
          <div className={`relative min-w-0 flex-1 ${dropdownFix}`}><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">Company</span>
            <MultiSelectDropdown
              options={companyOptions}
              selectedIds={filterData.companyIds || []}
              onChange={(ids) => {
                const currentBranchIds = filterData.branchIds || [];
                const stillValidBranchIds = ids.length === 0
                  ? currentBranchIds
                  : currentBranchIds.filter(bId => {
                    const b = branches.find(br => br.id === bId);
                    return b && ids.includes(b.company?.id);
                  });
                onFilterChange({
                  companyIds: ids,
                  branchIds: stillValidBranchIds
                });
              }}
              placeholder="All Companies"
              searchPlaceholder="Search companies..."
            />
          </div>
        )}

        {canSeeFilter(user, 'deliveries', 'branch') && (
          <div className={`relative min-w-0 flex-1 ${dropdownFix}`}><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">Branch</span>
            <MultiSelectDropdown
              options={filteredBranchOptions}
              selectedIds={filterData.branchIds || []}
              onChange={(ids) => onFilterChange({ branchIds: ids })}
              placeholder="All Branches"
              searchPlaceholder="Search branches..."
            />
          </div>
        )}

        {canSeeFilter(user, 'deliveries', 'warehouse') && (
          <div className={`relative min-w-0 flex-1 ${dropdownFix}`}><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">Warehouse</span>
            <MultiSelectDropdown
              options={warehouseOptions}
              selectedIds={filterData.warehouseIds || []}
              onChange={(ids) => onFilterChange({ warehouseIds: ids })}
              placeholder="All Warehouses"
              searchPlaceholder="Search warehouses..."
            />
          </div>
        )}

        {canSeeFilter(user, 'deliveries', 'status') && (
          <div className="relative flex-none"><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">Status</span><select
            value={filterData.status}
            onChange={(e) => onFilterChange({ status: e.target.value })}
            className="h-8 px-2.5 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500 w-[112px]"
          >
            <option value="">All Status</option>
            {statusOptions.map(status => (
              <option key={status} value={status}>{status}</option>
            ))}
          </select></div>
        )}

        {canSeeFilter(user, 'deliveries', 'product') && (
          <div className={`relative min-w-0 flex-1 ${dropdownFix}`}><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">Product</span>
            <ProductMultiSelectDropdown
              options={productOptions}
              selectedIds={selectedProductOptionIds}
              onChange={handleProductIdsChange}
              placeholder="All Products"
            />
          </div>
        )}

        {canSeeFilter(user, 'deliveries', 'date') && (
          <div className="relative flex-none h-8 flex items-center gap-1 border border-gray-300 rounded px-2"><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">Date</span>
            <input
              type="date"
              value={filterData.startDate}
              onChange={(e) => onFilterChange({ startDate: e.target.value })}
              className="w-[112px] h-full px-1 text-xs border-0 focus:outline-none focus:ring-0"
            />
            <span className="text-gray-300">–</span>
            <input
              type="date"
              value={filterData.endDate}
              onChange={(e) => onFilterChange({ endDate: e.target.value })}
              className="w-[112px] h-full px-1 text-xs border-0 focus:outline-none focus:ring-0"
            />
          </div>
        )}

        {canSeeFilter(user, 'deliveries', 'receiptNumber') && (
          <div className="relative min-w-0 flex-1"><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">Receipt #</span><input
            type="text"
            placeholder="Receipt #..."
            value={filterData.receiptNumber || ''}
            onChange={(e) => onFilterChange({ receiptNumber: e.target.value })}
            className="h-8 px-2.5 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 w-full min-w-0" /></div>
        )}

        {canSeeFilter(user, 'deliveries', 'transmittal') && (
          <div className="relative min-w-0 flex-1"><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">Transmittal #</span><input
            type="text"
            placeholder="Transmittal #..."
            value={filterData.transmittal || ''}
            onChange={(e) => onFilterChange({ transmittal: e.target.value })}
            className="h-8 px-2.5 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 w-full min-w-0" /></div>
        )}

        {canSeeFilter(user, 'deliveries', 'poNumber') && (
          <div className="relative min-w-0 flex-1"><span className="absolute -top-4 left-0.5 text-[11px] font-medium text-gray-500 leading-none whitespace-nowrap">PO #</span><input
            type="text"
            placeholder="PO #..."
            value={filterData.poNumber || ''}
            onChange={(e) => onFilterChange({ poNumber: e.target.value })}
            className="h-8 px-2.5 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 w-full min-w-0" /></div>
        )}

        {hasActiveFilters && (
          <button
            onClick={onReset}
            className="text-sm text-orange-600 hover:text-orange-800 font-medium ml-auto flex-shrink-0 whitespace-nowrap"
          >
            Clear filters
          </button>
        )}
      </div>


      {(filterData.companyIds && filterData.companyIds.length > 0) && filteredBranchOptions.length === 0 && (
        <p className="text-xs text-orange-600 mt-2">No branches available for the selected company(ies)</p>
      )}
    </div>
  );
};

export default DeliveryFilters;