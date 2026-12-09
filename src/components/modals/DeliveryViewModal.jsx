// src/components/modals/DeliveryViewModal.jsx
import React from 'react';
import { X, Printer, Edit2, Package, Check } from 'lucide-react';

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

const fmtDate = (d) =>
  new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

const fmtDateTime = (d) =>
  new Date(d).toLocaleString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });

const DeliveryViewModal = ({
  delivery,
  onClose,
  onEdit,
  onPrint,
  isLoading = false,
  productFilters = []
}) => {
  const getStatusColor = (status) => {
    const colors = {
      PREPARING: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      IN_TRANSIT: 'bg-purple-100 text-purple-800 border-purple-300',
      DELIVERED: 'bg-green-100 text-green-800 border-green-300',
      CANCELLED: 'bg-red-100 text-red-800 border-red-300',
      CUSTOM: 'bg-gray-100 text-gray-800 border-gray-300'
    };
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-300';
  };

  if (isLoading || !delivery) {
    return (
      <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-2 sm:p-4">
        <div className="bg-white rounded-lg max-w-4xl w-full shadow-2xl">
          <div className="p-8 text-center">
            <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-orange-600"></div>
            <p className="mt-2 text-xs text-gray-500">Loading delivery details...</p>
          </div>
        </div>
      </div>
    );
  }

  // ── Compute totals ───────────────────────────────────────────────────────
  const hasActiveProductFilter = productFilters && productFilters.length > 0;
  const displayItems = hasActiveProductFilter
    ? (delivery.items || []).filter(item => {
      const itemProductId = item.product?.id ?? item.productId;
      const itemVariationId = item.variation?.id ?? item.variationId ?? null;
      return productFilters.some(pf =>
        Number(pf.productId) === Number(itemProductId) &&
        (pf.variationId == null ? null : Number(pf.variationId)) === (itemVariationId == null ? null : Number(itemVariationId))
      );
    })
    : (delivery.items || []);
  const totalPrepared = displayItems.reduce((s, it) => s + (it.preparedQty ?? 0), 0);
  const totalDelivered = displayItems.reduce((s, it) => s + (it.deliveredQty ?? 0), 0);
  const isDelivered = delivery.status === 'DELIVERED';
  const hasVariance = isDelivered && totalPrepared !== totalDelivered;
  const variance = totalDelivered - totalPrepared;
  const warehouses = Object.values(
    (delivery.items || []).reduce((acc, it) => {
      if (it.warehouse?.id != null) acc[it.warehouse.id] = it.warehouse;
      return acc;
    }, {})
  );
  const warehouseAddress = (w) =>
    [w.address, w.city, w.province].filter(Boolean).join(', ');

  const branchAddress = delivery.branch?.address
    ? [delivery.branch.address, delivery.branch.city, delivery.branch.province].filter(Boolean).join(', ')
    : null;

  const iconBtn = 'p-1.5 bg-transparent border rounded transition';

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="shrink-0 px-5 py-3 border-b border-gray-200 flex justify-between items-center bg-gray-50">
          <h2 className="text-base font-semibold text-gray-900">Delivery Details</h2>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onPrint(delivery)}
              title="Print Receipt"
              aria-label="Print Receipt"
              className={`${iconBtn} border-orange-500 text-orange-600 hover:bg-orange-50`}
            >
              <Printer size={14} />
            </button>
            <button
              onClick={() => onEdit(delivery)}
              title="Edit Delivery"
              aria-label="Edit Delivery"
              className={`${iconBtn} border-orange-500 text-orange-600 hover:bg-orange-50`}
            >
              <Edit2 size={14} />
            </button>
            <button
              onClick={onClose}
              title="Close"
              aria-label="Close"
              className="p-1 ml-1 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded transition"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Card title="Record">
              <Row label="Receipt #">{delivery.deliveryReceiptNumber}</Row>
              <Row label="Date">{fmtDate(delivery.date)}</Row>
              {delivery.purchaseOrderNumber && <Row label="PO #">{delivery.purchaseOrderNumber}</Row>}
              {delivery.datePrepared && <Row label="Prepared on">{fmtDateTime(delivery.datePrepared)}</Row>}
              {delivery.dateDelivered && <Row label="Delivered on">{fmtDateTime(delivery.dateDelivered)}</Row>}
            </Card>

            <Card title="Locations">
              <Row label="To branch">
                {delivery.branch?.branchName || 'N/A'}
                <span className="block text-gray-500 font-normal">Code: {delivery.branch?.branchCode || 'N/A'}</span>
              </Row>
              <Row label="Address">{branchAddress || 'No address specified'}</Row>
              {delivery.branch?.contactNumber && <Row label="Contact">{delivery.branch.contactNumber}</Row>}
              <Row label="Company">
                {delivery.company?.companyName || 'N/A'}
                <span className="block text-gray-500 font-normal">TIN: {delivery.company?.tin || 'N/A'}</span>
              </Row>
              {warehouses.length === 0 ? (
                <Row label="From warehouse"><span className="italic text-gray-400 font-normal">Not specified</span></Row>
              ) : (
                warehouses.map((w) => (
                  <Row key={w.id} label="From warehouse">
                    {w.warehouseName}
                    <span className="block text-gray-500 font-normal">Code: {w.warehouseCode || 'N/A'}</span>
                    {warehouseAddress(w) && <span className="block text-gray-500 font-normal">{warehouseAddress(w)}</span>}
                  </Row>
                ))
              )}
            </Card>

            <Card title="Status">
              <div className="mb-1.5">
                <span className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap border ${getStatusColor(delivery.status)}`}>
                  {delivery.customStatus || delivery.status?.replace('_', ' ')}
                </span>
              </div>
              <Row label="Prepared by">{delivery.preparedBy || 'Not specified'}</Row>
              <Row label="Transmittal">{delivery.transmittal || 'Not specified'}</Row>
              {isDelivered && (
                <div className="mt-1.5 flex items-center gap-1 text-xs text-green-700">
                  <Check size={12} /> Delivery completed
                </div>
              )}
            </Card>
          </div>

          {delivery.remarks && (
            <div className="px-3 py-2 rounded border border-gray-200 bg-gray-50">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Remarks </span>
              <span className="text-xs text-gray-700">{delivery.remarks}</span>
            </div>
          )}

          {/* Items */}
          <div>
            <h3 className="text-sm font-semibold text-gray-800 mb-1.5">
              Items{hasActiveProductFilter ? ` (filtered: ${displayItems.length} of ${delivery.items?.length || 0})` : ''}
            </h3>
            <div className="overflow-auto max-h-[40vh] rounded border border-gray-200">
              <table className="w-full min-w-[560px]">
                <thead className="bg-gray-50 sticky top-0 z-10">
                  <tr>
                    <th className="px-3 py-2 text-center text-[11px] font-semibold text-gray-500 uppercase w-10">#</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase">Product</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase">Warehouse</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-500 uppercase w-24">Prepared</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-500 uppercase w-24">Delivered</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase w-16">UOM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {displayItems.length > 0 ? (
                    displayItems.map((item, index) => (
                      <tr key={index} className="hover:bg-gray-50">
                        <td className="px-3 py-2 text-center text-xs text-gray-400 align-top">{index + 1}</td>
                        <td className="px-3 py-2 text-xs">
                          <div className="font-medium text-gray-900">{item.product?.productName || 'Unknown Product'}</div>
                          <div className="text-gray-500 mt-0.5">
                            SKU: {item.product?.sku || 'N/A'} <span className="text-gray-300 mx-1">|</span> UPC: {item.product?.upc || 'N/A'}
                          </div>
                        </td>
                        <td className="px-3 py-2 text-xs align-top">
                          <div className="flex items-start gap-1.5">
                            <Package size={12} className="text-orange-500 shrink-0 mt-0.5" />
                            <div>
                              <div className="font-medium text-gray-900">{item.warehouse?.warehouseName || 'N/A'}</div>
                              {item.warehouse?.warehouseCode && (
                                <div className="text-gray-500">Code: {item.warehouse.warehouseCode}</div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-xs text-right font-semibold text-gray-900 align-top">
                          {item.preparedQty != null ? item.preparedQty.toLocaleString('en-US') : '—'}
                        </td>
                        <td className="px-3 py-2 text-xs text-right font-semibold text-gray-900 align-top">
                          {item.deliveredQty != null ? item.deliveredQty.toLocaleString('en-US') : '—'}
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-600 align-top">{item.uom || 'pcs'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="px-6 py-8 text-center text-xs text-gray-500 italic">
                        {hasActiveProductFilter ? 'No items match the active product filter' : 'No items found'}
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
          {displayItems.length > 0 ? (
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-gray-600">
              <span>{displayItems.length} product{displayItems.length !== 1 ? 's' : ''}</span>
              <span className="text-gray-300">|</span>
              <span>Prepared: <span className="text-gray-900 font-semibold">{totalPrepared.toLocaleString('en-US')}</span></span>
              <span className="text-gray-300">|</span>
              <span>
                Delivered:{' '}
                {isDelivered
                  ? <span className="text-gray-900 font-semibold">{totalDelivered.toLocaleString('en-US')}</span>
                  : <span className="text-gray-400 italic font-normal">Pending</span>}
              </span>
              {hasVariance && (
                <>
                  <span className="text-gray-300">|</span>
                  <span>
                    Variance:{' '}
                    <span className={`font-semibold ${variance < 0 ? 'text-red-600' : 'text-orange-600'}`}>
                      {variance > 0 ? '+' : ''}{variance} ({variance < 0 ? 'short' : 'over'})
                    </span>
                  </span>
                </>
              )}
            </div>
          ) : <div />}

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

export default DeliveryViewModal;