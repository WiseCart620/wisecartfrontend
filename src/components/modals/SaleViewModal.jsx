// src/components/modals/SaleViewModal.jsx
import React from 'react';
import { X } from 'lucide-react';
import { formatCurrency, formatPHDateTime, formatServerUtcToPH } from '../../utils/salesUtils';
import { months } from '../../constants/salesConstants';

const Row = ({ label, children }) => (
  <div className="flex gap-2 text-xs leading-5">
    <span className="w-24 shrink-0 text-gray-500">{label}</span>
    <span className="text-gray-900 font-medium min-w-0 break-words">{children}</span>
  </div>
);

const Card = ({ title, children, className = '' }) => (
  <div className={`p-3 rounded border border-gray-200 bg-white ${className}`}>
    <h3 className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide mb-1.5">{title}</h3>
    {children}
  </div>
);

const SaleViewModal = ({ sale, products, productPrices, onClose, productFilters = [] }) => {
  if (!sale) return null;

  const companyId = sale.company?.id;

  const hasActiveProductFilter = productFilters && productFilters.length > 0;
  const displayItems = hasActiveProductFilter
    ? (sale.items || []).filter(item =>
      productFilters.some(pf =>
        pf.productId === item.product?.id && (pf.variationId ?? null) === (item.variation?.id ?? null)
      )
    )
    : (sale.items || []);
  const displayTotal = hasActiveProductFilter
    ? displayItems.reduce((sum, item) => sum + (item.amount || 0), 0)
    : sale.totalAmount;
  const totalQty = displayItems.reduce((sum, item) => sum + (item.quantity || 0), 0);

  const getOriginalPrice = (item) => {
    const product = products?.find(p => p.id === item.product.id);
    if (!product) return null;

    if (item.variation && Array.isArray(product.variations)) {
      const variation = product.variations.find(v => v.id === item.variation.id);
      const companyMatch = variation?.companyPrices?.find(cp => cp?.company?.id === companyId);
      return companyMatch?.price ?? null;
    }

    const companyBaseMatch = product.companyBasePrices?.find(cbp => cbp?.company?.id === companyId);
    return companyBaseMatch?.basePrice
      ?? productPrices?.[String(product.id)]
      ?? productPrices?.[product.id]
      ?? null;
  };

  const statusDot =
    sale.status === 'INVOICED' ? 'bg-green-500' :
    sale.status === 'CONFIRMED' ? 'bg-orange-500' : 'bg-amber-400';

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="shrink-0 px-5 py-3 border-b border-gray-200 flex justify-between items-center bg-gray-50">
          <h2 className="text-base font-semibold text-gray-900">Sale Details</h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Card title="Sale">
              <Row label="Branch">
                {sale.branch.branchName}
                {sale.branch.branchCode && <span className="block text-gray-500 font-normal">{sale.branch.branchCode}</span>}
              </Row>
              <Row label="Company">
                {sale.company.companyName}
                <span className="block text-gray-500 font-normal">TIN: {sale.tin || 'N/A'}</span>
              </Row>
              <Row label="Period">{`${months[sale.month - 1]} ${sale.year}`}</Row>
            </Card>

            <Card title="Encoding">
              <Row label="Encoded by">{sale.createdBy || sale.generatedBy || 'System'}</Row>
              <Row label="Created">{formatServerUtcToPH(sale.createdAt)}</Row>
            </Card>

            <Card title="Status">
              <div className="flex items-center gap-1.5 text-xs text-gray-900">
                <span className={`w-1.5 h-1.5 rounded-full ${statusDot}`} />
                {sale.status}
              </div>
              {sale.status === 'INVOICED' && sale.generatedBy && (
                <div className="text-xs text-gray-500 ml-3 mt-0.5">by {sale.generatedBy}</div>
              )}
              {sale.status === 'INVOICED' && sale.invoicedAt && (
                <div className="mt-1.5">
                  <Row label="Invoiced at">{formatPHDateTime(sale.invoicedAt)}</Row>
                </div>
              )}
            </Card>
          </div>

          {/* Items */}
          <div>
            <h3 className="text-sm font-semibold text-gray-800 mb-1.5">
              Items{hasActiveProductFilter ? ` (filtered: ${displayItems.length} of ${sale.items?.length || 0})` : ''}
            </h3>
            <div className="overflow-auto max-h-[40vh] rounded border border-gray-200">
              <table className="w-full min-w-[560px]">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-center text-[11px] font-semibold text-gray-500 uppercase w-10">#</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase">Product</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-500 uppercase w-20">Qty</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-500 uppercase w-28">Unit Price</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-500 uppercase w-28">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {displayItems.length > 0 ? (
                    displayItems.map((item, i) => {
                      const originalPrice = getOriginalPrice(item);
                      const hasCustomPrice = originalPrice != null && Number(originalPrice) !== Number(item.unitPrice);
                      const sku = item.variation ? item.variation.sku : item.product.sku;
                      const upc = item.variation ? item.variation.upc : item.product.upc;

                      return (
                        <tr key={item.id || i} className="hover:bg-gray-50">
                          <td className="px-3 py-2 text-center text-xs text-gray-400 align-top">{i + 1}</td>
                          <td className="px-3 py-2 text-xs">
                            <div className="font-medium text-gray-900">{item.product.productName}</div>
                            {item.variation && (
                              <div className="text-gray-500 mt-0.5">
                                {item.variation.combinationDisplay || (item.variation.variationType && item.variation.variationValue ? `${item.variation.variationType}: ${item.variation.variationValue}` : 'Variation')}
                              </div>
                            )}
                            <div className="text-gray-500 mt-0.5">
                              SKU: {sku || 'N/A'} <span className="text-gray-300 mx-1">|</span> UPC: {upc || 'N/A'}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-xs text-gray-900 font-semibold text-right align-top">
                            {item.quantity.toLocaleString()}
                          </td>
                          <td className="px-3 py-2 text-xs text-gray-900 text-right align-top">
                            <div className="flex flex-col items-end gap-0.5">
                              <span>{formatCurrency(item.unitPrice)}</span>
                              {hasCustomPrice && (
                                <span className="text-[11px] text-gray-400 line-through">{formatCurrency(originalPrice)}</span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-xs text-gray-900 font-semibold text-right align-top">
                            {formatCurrency(item.amount)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="5" className="px-6 py-8 text-center text-xs text-gray-500 italic">
                        No items in this sale
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 px-5 py-3 border-t border-gray-200 bg-gray-50 flex flex-wrap justify-between items-center gap-2">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-gray-600">
            <span>{displayItems.length} product{displayItems.length !== 1 ? 's' : ''}</span>
            <span className="text-gray-300">|</span>
            <span>Total Qty: <span className="text-gray-900 font-semibold">{totalQty.toLocaleString()}</span></span>
            <span className="text-gray-300">|</span>
            <span>Total: <span className="text-gray-900 font-semibold">{formatCurrency(displayTotal)}</span></span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 border border-gray-300 bg-white rounded hover:bg-gray-100 transition font-medium text-xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default SaleViewModal;