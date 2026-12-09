import React, { useEffect, useMemo, useState } from 'react';
import MultiSelectDropdown from '../common/MultiSelectDropdown';
import ProductMultiSelectDropdown from '../common/ProductMultiSelectDropdown';
import { canSeeFilter, canSeeFilterAny } from '../../context/AuthContext';

const BranchFilterPanel = ({
  user,
  showBranchFilter,
  branches,
  companies = [],
  productSummaries = [],
  products = [],
  filters,
  updateFilter,
  clearFilters,
  actions
}) => {
  const selectedCompanyIds = filters.companyIds || [];
  const selectedKeys = filters.productKeys || [];
  // Select all = no product filter (rows outside the list stay), but every product is shown ticked
  const [allSelected, setAllSelected] = useState(false);
  useEffect(() => { setAllSelected(false); }, [selectedCompanyIds.join(',')]);
  const handleProductChange = (ids, total) => {
    if (ids.length > 0 && total > 0 && ids.length >= total) {
      setAllSelected(true);
      updateFilter('productKeys', []);
      return;
    }
    setAllSelected(false);
    updateFilter('productKeys', ids);
  };

  const availableBranches = useMemo(() => {
    if (selectedCompanyIds.length === 0) return branches;
    return branches.filter(b => {
      const branchCompanyId = b.companyId ?? b.company?.id ?? null;
      return selectedCompanyIds.includes(branchCompanyId);
    });
  }, [branches, selectedCompanyIds]);

  useEffect(() => {
    if (selectedCompanyIds.length === 0) return;
    const availableIds = new Set(availableBranches.map(b => b.id));
    const currentBranchIds = filters.branchIds || [];
    const stillValid = currentBranchIds.filter(id => availableIds.has(id));
    if (stillValid.length !== currentBranchIds.length) {
      updateFilter('branchIds', stillValid);
    }
  }, [selectedCompanyIds.join(',')]);

  const productOptions = useMemo(() => {
    const make = (productId, variationId, productName, variationLabel, sku, upc) => ({
      id: `${productId}_${variationId ?? 'base'}`,
      parentProductId: productId,
      variationId: variationId ?? null,
      name: productName,
      fullName: variationLabel ? `${productName} - ${variationLabel}` : productName,
      subLabel: variationLabel || null,
      sku: sku || 'N/A',
      upc: upc || 'N/A',
      isVariation: variationId != null,
    });

    if (selectedCompanyIds.length === 0 || !Array.isArray(products) || products.length === 0) {
      const withVariations = new Set(
        productSummaries.filter((s) => s.variationId != null).map((s) => String(s.productId ?? s.id))
      );
      return productSummaries
        .filter((s) => s.variationId != null || !withVariations.has(String(s.productId ?? s.id)))
        .map((s) =>
          make(
            s.productId ?? s.id,
            s.variationId,
            s.productName,
            s.combinationDisplay || s.variationName,
            s.variationSku || s.sku,
            s.variationUpc || s.upc
          )
        );
    }

    const priced = products.flatMap((p) => {
      if (!p) return [];
      if (p.variations && p.variations.length > 0) {
        return p.variations
          .filter((v) => (v.companyPrices || []).some((cp) => selectedCompanyIds.includes(cp.company?.id)))
          .map((v) => make(p.id, v.id, p.productName, v.combinationDisplay || 'Variation', v.sku || p.sku, v.upc || p.upc));
      }
      const hasCompanyPrice = (p.companyBasePrices || []).some((cbp) => selectedCompanyIds.includes(cbp.company?.id));
      return hasCompanyPrice ? [make(p.id, null, p.productName, null, p.sku, p.upc)] : [];
    });

    // extraFromSummaries: products with stock but no company price still get an option
    const have = new Set(priced.map((o) => o.id));
    const withVars = new Set(
      productSummaries.filter((s) => s.variationId != null).map((s) => String(s.productId ?? s.id))
    );
    const extra = productSummaries
      .filter((s) => s.variationId != null || !withVars.has(String(s.productId ?? s.id)))
      .map((s) =>
        make(
          s.productId ?? s.id,
          s.variationId,
          s.productName,
          s.combinationDisplay || s.variationName,
          s.variationSku || s.sku,
          s.variationUpc || s.upc
        )
      )
      .filter((o) => {
        if (have.has(o.id)) return false;
        have.add(o.id);
        return true;
      });
    return [...priced, ...extra];
  }, [products, productSummaries, selectedCompanyIds]);

  if (!showBranchFilter) return null;

  const hasActiveFilters = (filters.companyIds?.length > 0) || (filters.branchIds?.length > 0) ||
    (filters.productKeys?.length > 0) || allSelected || filters.minQty || filters.maxQty || filters.startDate || filters.endDate;

  return (
    <div className="py-1.5 mb-2">
      <div className="flex flex-nowrap items-center gap-1.5">
        {canSeeFilterAny(user, 'warehouse_inventory', 'company') && (
          <div className="flex-1 min-w-[90px] max-w-[200px] [&>div>button]:!h-8 [&>div>button]:!py-0 [&>div>button]:!text-sm">
            <MultiSelectDropdown
              options={companies.map(c => ({ id: c.id, name: c.companyName }))}
              selectedIds={filters.companyIds || []}
              onChange={(ids) => updateFilter('companyIds', ids)}
              placeholder="All Companies"
              searchPlaceholder="Search companies..."
            />
          </div>
        )}

        {canSeeFilterAny(user, 'warehouse_inventory', 'branch') && (
          <div className="flex-1 min-w-[90px] max-w-[200px] [&>div>button]:!h-8 [&>div>button]:!py-0 [&>div>button]:!text-sm">
            <MultiSelectDropdown
              options={availableBranches.map(b => ({ id: b.id, name: b.branchName, code: b.branchCode }))}
              selectedIds={filters.branchIds || []}
              onChange={(ids) => updateFilter('branchIds', ids)}
              placeholder="All Branches"
              searchPlaceholder="Search name or code..."
            />
          </div>
        )}



        {canSeeFilterAny(user, 'warehouse_inventory', 'quantity') && (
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

        {canSeeFilterAny(user, 'warehouse_inventory', 'date') && (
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
        {canSeeFilterAny(user, 'warehouse_inventory', 'product') && (
          <div className="flex-1 min-w-[120px] max-w-[300px] [&>div>button]:!h-8 [&>div>button]:!py-0 [&>div>button]:!text-sm">
            <ProductMultiSelectDropdown
              options={productOptions}
              selectedIds={allSelected && selectedKeys.length === 0 ? productOptions.map(o => o.id) : selectedKeys}
              onChange={(ids) => handleProductChange(ids, productOptions.length)}
              placeholder="Product / UPC / SKU"
              disabled={productOptions.length === 0}
            />
          </div>
        )}


        {hasActiveFilters && (
          <button
            onClick={() => { setAllSelected(false); clearFilters(); }}
            className="text-sm text-orange-600 hover:text-orange-800 whitespace-nowrap flex-shrink-0"
          >
            Clear filters
          </button>
        )}

        {actions && (
          <div className="ml-auto flex-shrink-0">
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};

export default BranchFilterPanel;