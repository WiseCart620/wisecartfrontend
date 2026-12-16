// src/components/forms/InventoryForm.jsx
import React from 'react';
import { Trash2, Package, AlertCircle } from 'lucide-react';
import GroupedSearchableDropdown from './GroupedSearchableDropdown';
import VariationSearchableDropdown from '../../../shared/components/VariationSearchableDropdown';
import { INVENTORY_TYPES } from '../inventoryTypes';
import { getCurrentUser } from '../../../utils/authUtils';
import DateInput from '../../../shared/components/DateInput';

const formatQtyInput = (v) => {
    const digits = String(v ?? '').replace(/[^\d]/g, '');
    return digits ? Number(digits).toLocaleString('en-US') : '';
};
const parseQtyInput = (v) => String(v).replace(/[^\d]/g, '').replace(/^0+(?=\d)/, '');
const fmtNum = (n) => Number(n || 0).toLocaleString('en-US');

// shared compact styles
const labelCls = 'block text-xs font-medium text-gray-600 mb-1';
const inputCls = 'w-full h-9 px-3 text-sm border border-gray-300 rounded bg-white focus:ring-2 focus:ring-gray-400 focus:border-gray-400 outline-none';
// shrinks the (unseen) dropdown component's button to match the inputs
const ddFix = '[&_button]:!min-h-0 [&_button]:!py-1.5 [&_button]:!text-sm';

const InventoryForm = ({
    formData,
    setFormData,
    modalMode,
    selectedInventory,
    products,
    warehouses,
    branches,
    loadingStocks,
    warehouseStocks,
    branchStocks,
    onAddProduct,
    onRemoveItem,
    onItemChange,
    onInventoryTypeChange,
    onLocationChange,
    selectedProductForAdd,
    setSelectedProductForAdd,
    tempQuantity,
    setTempQuantity
}) => {
    const needsFromLocation = ['TRANSFER', 'RETURN'].includes(formData.inventoryType);

    const getLocationOptions = (inventoryType, locationType = 'to') => {
        const opts = [];
        const addWarehouses = () => {
            opts.push({ value: '', label: 'WAREHOUSES', isGroup: true });
            warehouses.forEach(wh => {
                opts.push({ value: `warehouse|${wh.id}`, label: `${wh.warehouseName} (${wh.warehouseCode})` });
            });
        };
        const addBranches = () => {
            opts.push({ value: '', label: 'BRANCHES', isGroup: true });
            branches.forEach(branch => {
                opts.push({ value: `branch|${branch.id}`, label: `${branch.branchName} (${branch.branchCode})` });
            });
        };

        if (inventoryType === 'STOCK_IN' && locationType === 'to') { addWarehouses(); return opts; }

        if (inventoryType === 'RETURN') {
            if (locationType === 'from') { addBranches(); addWarehouses(); }
            else { addWarehouses(); }
            return opts;
        }

        if (inventoryType === 'DAMAGE' && locationType === 'to') { addWarehouses(); return opts; }

        if (inventoryType === 'TRANSFER') {
            if (locationType === 'from') { addWarehouses(); }
            else { addWarehouses(); addBranches(); }
            return opts;
        }

        return opts;
    };

    const productOptions = products.flatMap(p => {
        const truncateProductName = (name) => {
            if (!name) return '';
            const words = name.trim().split(/\s+/);
            if (words.length <= 10) return name;
            return words.slice(0, 10).join(' ') + '...';
        };

        if (p.variations && p.variations.length > 0) {
            return p.variations.map(v => ({
                id: `${p.id}_${v.id}`,
                parentProductId: p.id,
                variationId: v.id,
                originalProductId: p.id,
                originalVariationId: v.id,
                name: truncateProductName(p.productName),
                subLabel: v.combinationDisplay || 'Variation',
                fullName: p.productName,
                upc: v.upc || p.upc || 'No UPC',
                sku: v.sku || p.sku || 'No SKU',
                price: v.price || p.price,
                isVariation: true
            }));
        }
        return [{
            id: `prod_${p.id}`,
            parentProductId: p.id,
            variationId: null,
            originalProductId: p.id,
            originalVariationId: null,
            name: truncateProductName(p.productName),
            subLabel: 'No variations',
            fullName: p.productName,
            upc: p.upc || 'No UPC',
            sku: p.sku || 'No SKU',
            price: p.price,
            isVariation: false
        }];
    });

    const getItemStockInfo = (itemIndex, productId, variationId) => {
        const createStockKey = (locId) => variationId
            ? `${itemIndex}_${productId}_${variationId}_${locId}`
            : `${itemIndex}_${productId}_${locId}`;
        const pick = (store, key) => (store && !Array.isArray(store)) ? store[key] : store?.__cache?.[key];

        if (formData.fromWarehouseId) return pick(warehouseStocks, createStockKey(formData.fromWarehouseId));
        if (formData.fromBranchId) return pick(branchStocks, createStockKey(formData.fromBranchId));
        if (formData.toWarehouseId) return pick(warehouseStocks, createStockKey(formData.toWarehouseId));
        if (formData.toBranchId) return pick(branchStocks, createStockKey(formData.toBranchId));
        return null;
    };

    const gridCols = needsFromLocation ? 'lg:grid-cols-4' : 'lg:grid-cols-3';
    const isDamage = formData.inventoryType === 'DAMAGE';

    return (
        <form className="px-5 py-4 flex-1 min-h-0 overflow-y-auto" onSubmit={(e) => e.preventDefault()}>
            <div className="space-y-4">
                {/* Inventory Type */}
                <div>
                    <span className={labelCls}>Inventory Type</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {INVENTORY_TYPES.map(t => (
                            <button
                                type="button"
                                key={t.value}
                                onClick={() => onInventoryTypeChange(t.value)}
                                className={`px-3 py-1.5 rounded border text-left text-sm transition ${formData.inventoryType === t.value
                                    ? 'border-gray-900 bg-gray-100 text-gray-900 font-semibold'
                                    : 'border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50'
                                    }`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Locations + details in one compact grid */}
                <div className={`grid grid-cols-1 sm:grid-cols-2 ${gridCols} gap-3`}>
                    {needsFromLocation && (
                        <div className={ddFix}>
                            <label className={labelCls}>From Location *</label>
                            <GroupedSearchableDropdown
                                options={getLocationOptions(formData.inventoryType, 'from')}
                                value={formData.fromWarehouseId ? `warehouse|${formData.fromWarehouseId}` : formData.fromBranchId ? `branch|${formData.fromBranchId}` : ''}
                                onChange={val => onLocationChange('from', val)}
                                placeholder="Select source..."
                            />
                        </div>
                    )}
                    <div className={ddFix}>
                        <label className={labelCls}>{isDamage ? 'Location of damaged items *' : 'To Location *'}</label>
                        <GroupedSearchableDropdown
                            options={getLocationOptions(formData.inventoryType, 'to')}
                            value={formData.toWarehouseId ? `warehouse|${formData.toWarehouseId}` : formData.toBranchId ? `branch|${formData.toBranchId}` : ''}
                            onChange={val => onLocationChange('to', val)}
                            placeholder="Select destination..."
                        />
                    </div>
                    <div>
                        <label className={labelCls}>Date Processed *</label>
                        <DateInput
                            value={formData.dateProcessed ? formData.dateProcessed.slice(0, 10) : ''}
                            onChange={e => {
                                const existingTime = formData.dateProcessed?.includes('T')
                                    ? formData.dateProcessed.slice(10)
                                    : 'T00:00:00';
                                setFormData(prev => ({ ...prev, dateProcessed: `${e.target.value}${existingTime}` }));
                            }}
                            required
                            className={inputCls}
                        />
                    </div>
                    <div>
                        <label className={labelCls}>Processed By *</label>
                        <input
                            type="text"
                            value={formData.processedBy}
                            onChange={e => setFormData(prev => ({ ...prev, processedBy: e.target.value }))}
                            required
                            placeholder="Name"
                            className={inputCls}
                        />
                    </div>
                </div>

                {(modalMode === 'edit' && selectedInventory?.status === 'PENDING') && (
                    <div>
                        <label className={labelCls}>Confirmed By (optional, defaults to {getCurrentUser() || 'current user'})</label>
                        <input
                            type="text"
                            value={formData.confirmedBy || ''}
                            onChange={e => setFormData(prev => ({ ...prev, confirmedBy: e.target.value }))}
                            placeholder={getCurrentUser() || 'Current User'}
                            className={inputCls}
                        />
                    </div>
                )}

                <div>
                    <label className={labelCls}>Remarks</label>
                    <textarea
                        rows={2}
                        value={formData.remarks}
                        onChange={e => setFormData(prev => ({ ...prev, remarks: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-gray-400 focus:border-gray-400 outline-none resize-none"
                    />
                </div>

                {/* Products */}
                <div>
                    <div className="flex flex-wrap items-baseline gap-2 mb-1">
                        <span className="text-sm font-semibold text-gray-800 flex items-center gap-1.5">
                            <Package size={15} /> Products *
                        </span>
                        {(formData.toWarehouseId || formData.toBranchId || formData.fromWarehouseId || formData.fromBranchId) && (
                            <span className="text-xs text-gray-500">
                                {[
                                    formData.fromWarehouseId && `From: ${warehouses.find(w => w.id === formData.fromWarehouseId)?.warehouseName}`,
                                    formData.fromBranchId && `From: ${branches.find(b => b.id === formData.fromBranchId)?.branchName}`,
                                    formData.toWarehouseId && `To: ${warehouses.find(w => w.id === formData.toWarehouseId)?.warehouseName}`,
                                    formData.toBranchId && `To: ${branches.find(b => b.id === formData.toBranchId)?.branchName}`
                                ].filter(Boolean).join(' → ')}
                            </span>
                        )}
                    </div>

                    <div className="mb-3">
                        <VariationSearchableDropdown
                            options={productOptions}
                            value={selectedProductForAdd}
                            onChange={(value) => setSelectedProductForAdd(value)}
                            placeholder="Select Product to Add..."
                            required={false}
                            formData={formData}
                            index={-1}
                            warehouseStocks={warehouseStocks}
                            branchStocks={branchStocks}
                            loadingStocks={loadingStocks}
                            onAddProduct={onAddProduct}
                        />
                    </div>

                    {formData.items.length === 0 ? (
                        <div className="text-center py-6 rounded text-gray-500 border border-dashed border-gray-300">
                            <Package size={28} className="mx-auto mb-1 text-gray-300" />
                            <p className="text-sm font-medium">No products added yet</p>
                            <p className="text-xs">Select a product above to start</p>
                        </div>
                    ) : (
                        <div className="max-h-[45vh] overflow-auto rounded border border-gray-200">
                            <table className="w-full text-sm">
                                <thead className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
                                    <tr>
                                        <th className="px-3 py-2 text-center text-[11px] font-semibold text-gray-500 uppercase w-10">#</th>
                                        <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase">Product</th>
                                        <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase">SKU / UPC</th>
                                        <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase">Stock</th>
                                        <th className="px-3 py-2 text-center text-[11px] font-semibold text-gray-500 uppercase w-36">Quantity</th>
                                        <th className="px-3 py-2 text-center text-[11px] font-semibold text-gray-500 uppercase w-12"></th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100 bg-white">
                                    {formData.items.map((item, i) => {
                                        const liveOption = productOptions.find(opt =>
                                            Number(opt.parentProductId) === Number(item.productId) &&
                                            (opt.variationId == null && item.variationId == null
                                                ? true
                                                : Number(opt.variationId) === Number(item.variationId))
                                        );
                                        const selectedOption = liveOption || {
                                            fullName: item.productName || item.productDescription || `Product #${item.productId}`,
                                            sku: item.sku || 'N/A',
                                            upc: item.upc || 'N/A',
                                            subLabel: (item.variationDescription && item.variationDescription !== 'N/A')
                                                ? item.variationDescription
                                                : 'No variations',
                                            isVariation: !!item.variationId,
                                        };
                                        const stockInfo = getItemStockInfo(i, item.productId, item.variationId);
                                        const selectedLocation = formData.fromWarehouseId || formData.fromBranchId || formData.toWarehouseId || formData.toBranchId;
                                        const exceeds = stockInfo && item.quantity > (stockInfo.availableQuantity ?? stockInfo.quantity) && formData.inventoryType !== 'STOCK_IN';

                                        return (
                                            <tr key={`item-${i}-${item.productId || 'new'}-${item.variationId || 'none'}`} className="hover:bg-gray-50">
                                                <td className="px-3 py-2 text-center text-xs text-gray-400 align-top">{i + 1}</td>

                                                <td className="px-3 py-2 align-top">
                                                    <div className="font-medium text-gray-900 leading-tight">{selectedOption.fullName}</div>
                                                    {selectedOption.subLabel && selectedOption.subLabel !== 'No variations' && (
                                                        <div className="text-xs text-gray-500 mt-0.5">{selectedOption.subLabel}</div>
                                                    )}
                                                </td>

                                                <td className="px-3 py-2 align-top text-xs text-gray-600 whitespace-nowrap">
                                                    <div>{selectedOption.sku || 'N/A'}</div>
                                                    <div className="text-gray-400">{selectedOption.upc || 'N/A'}</div>
                                                </td>

                                                <td className="px-3 py-2 align-top">
                                                    {selectedLocation && stockInfo ? (
                                                        <div className="text-xs space-y-0.5 whitespace-nowrap">
                                                            <div>
                                                                <span className="text-gray-500">Available: </span>
                                                                <span className={`font-semibold ${exceeds ? 'text-red-600' : 'text-gray-800'}`}>
                                                                    {fmtNum(stockInfo.availableQuantity ?? stockInfo.quantity ?? 0)}
                                                                </span>
                                                            </div>
                                                            <div>
                                                                <span className="text-gray-500">Total: </span>
                                                                <span className="font-medium text-gray-700">{fmtNum(stockInfo.quantity)}</span>
                                                                {stockInfo.reservedQuantity > 0 && (
                                                                    <span className="text-gray-400"> · Reserved {fmtNum(stockInfo.reservedQuantity)}</span>
                                                                )}
                                                            </div>
                                                            {exceeds && (
                                                                <div className="flex items-center gap-1 text-red-600 font-medium">
                                                                    <AlertCircle size={11} /> Exceeds stock
                                                                </div>
                                                            )}
                                                        </div>
                                                    ) : selectedLocation && loadingStocks[`${i}_${item.productId}_${item.variationId}`] ? (
                                                        <div className="text-xs text-gray-500 italic flex items-center gap-1.5">
                                                            <div className="w-3 h-3 border-2 border-gray-500 border-t-transparent rounded-full animate-spin"></div>
                                                            Loading...
                                                        </div>
                                                    ) : !selectedLocation ? (
                                                        <div className="text-xs text-gray-500 italic">Select location</div>
                                                    ) : (
                                                        <div className="text-xs text-gray-400 italic">No data</div>
                                                    )}
                                                </td>

                                                <td className="px-3 py-2 align-top">
                                                    <input
                                                        type="text"
                                                        inputMode="numeric"
                                                        value={formatQtyInput(item.quantity)}
                                                        onChange={e => onItemChange(i, 'quantity', parseQtyInput(e.target.value))}
                                                        required
                                                        className={`w-full h-8 px-2 border rounded text-center text-sm font-semibold outline-none focus:ring-2 focus:ring-gray-400 ${exceeds
                                                            ? 'border-red-300 bg-red-50 text-red-900'
                                                            : 'border-gray-300'
                                                            }`}
                                                    />
                                                </td>

                                                <td className="px-3 py-2 text-center align-top">
                                                    <button
                                                        type="button"
                                                        onClick={() => onRemoveItem(i)}
                                                        className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded transition"
                                                        title="Remove item"
                                                    >
                                                        <Trash2 size={15} />
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            </div>
        </form>
    );
};

export default InventoryForm;