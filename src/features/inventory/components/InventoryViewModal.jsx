// src/components/modals/InventoryViewModal.jsx
import React from 'react';
import { X, Check } from 'lucide-react';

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

const InventoryViewModal = ({ selectedInventory, onClose, onConfirm }) => {
  if (!selectedInventory) return null;

  const totalQty = selectedInventory.items?.reduce((sum, item) => sum + (item.quantity || 0), 0) || 0;
  const itemCount = selectedInventory.items?.length || 0;

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="shrink-0 px-5 py-3 border-b border-gray-200 flex justify-between items-center bg-gray-50">
          <h2 className="text-base font-semibold text-gray-900">Inventory Record Details</h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded transition"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Card title="Record">
              <Row label="Type">
                <span className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap bg-gray-100 text-gray-800 border border-gray-300`}>
                  {selectedInventory.inventoryType?.replace('_', ' ')}
                </span>
              </Row>
              <Row label="Date">
                {new Date(selectedInventory.dateProcessed).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
              </Row>
              <Row label="Processed by">{selectedInventory.processedBy}</Row>
            </Card>

            <Card title="Locations">
              {selectedInventory.fromWarehouse && <Row label="From warehouse">{selectedInventory.fromWarehouse.warehouseName}</Row>}
              {selectedInventory.fromBranch && <Row label="From branch">{selectedInventory.fromBranch.branchName}</Row>}
              {selectedInventory.toWarehouse && <Row label="To warehouse">{selectedInventory.toWarehouse.warehouseName}</Row>}
              {selectedInventory.toBranch && <Row label="To branch">{selectedInventory.toBranch.branchName}</Row>}
            </Card>

            <Card title="Status">
              <div className="flex items-center gap-1.5 text-xs text-gray-900">
                <span className={`w-1.5 h-1.5 rounded-full ${selectedInventory.status === 'CONFIRMED' ? 'bg-green-500' : 'bg-amber-400'}`} />
                {selectedInventory.status === 'CONFIRMED' ? 'Confirmed' : 'Pending'}
              </div>
              {selectedInventory.status === 'CONFIRMED' && selectedInventory.confirmedBy && (
                <div className="mt-1.5">
                  <div className="text-xs text-gray-500 ml-3 -mt-0.5 mb-1">by {selectedInventory.confirmedBy}</div>
                  {selectedInventory.confirmedAt && (
                    <Row label="Confirmed at">
                      {new Date(selectedInventory.confirmedAt).toLocaleString('en-US', {
                        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
                      })}
                    </Row>
                  )}
                </div>
              )}
            </Card>
          </div>

          {selectedInventory.remarks && (
            <div className="px-3 py-2 rounded border border-gray-200 bg-gray-50">
              <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Remarks </span>
              <span className="text-xs text-gray-700">{selectedInventory.remarks}</span>
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-gray-800 mb-1.5">Items</h3>
            <div className="overflow-auto max-h-[40vh] rounded border border-gray-200">
              <table className="w-full min-w-[400px]">
                <thead className="bg-gray-50 sticky top-0">
                  <tr>
                    <th className="px-3 py-2 text-center text-[11px] font-semibold text-gray-500 uppercase w-10">#</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-500 uppercase">Product</th>
                    <th className="px-3 py-2 text-right text-[11px] font-semibold text-gray-500 uppercase w-28">Quantity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {selectedInventory.items && selectedInventory.items.length > 0 ? (
                    selectedInventory.items.map((item, i) => {
                      const hasVariation = item.variationId != null;
                      return (
                        <tr key={`view-item-${item.id || i}-${item.product?.id || 'unknown'}`} className="hover:bg-gray-50">
                          <td className="px-3 py-2 text-center text-xs text-gray-400 align-top">{i + 1}</td>
                          <td className="px-3 py-2 text-xs">
                            <div className="font-medium text-gray-900">{item.product.productName}</div>
                            {hasVariation && item.variation && (
                              <div className="text-gray-500 mt-0.5">{item.variation}</div>
                            )}
                            <div className="text-gray-500 mt-0.5">
                              SKU: {item.sku || 'N/A'} <span className="text-gray-300 mx-1">|</span> UPC: {item.upc || 'N/A'}
                            </div>
                          </td>
                          <td className="px-3 py-2 text-xs text-gray-900 font-semibold text-right align-top">
                            {item.quantity.toLocaleString()}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="3" className="px-6 py-8 text-center text-xs text-gray-500 italic">
                        No items in this record
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="shrink-0 px-5 py-3 border-t border-gray-200 bg-gray-50 flex flex-wrap justify-between items-center gap-2">
          <div className="flex flex-wrap items-center gap-3">
            {selectedInventory.status === 'PENDING' && (
              <button
                onClick={() => { onClose(); onConfirm(selectedInventory); }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 text-white hover:bg-orange-700 rounded transition shadow-sm font-medium text-xs"
              >
                <Check size={14} />
                <span>Confirm Inventory</span>
              </button>
            )}
            {itemCount > 0 && (
              <div className="flex items-center gap-3 text-xs font-medium text-gray-600">
                <span>{itemCount} product{itemCount !== 1 ? 's' : ''}</span>
                <span className="text-gray-300">|</span>
                <span>Total Qty: <span className="text-gray-900 font-semibold">{totalQty.toLocaleString()}</span></span>
              </div>
            )}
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

export default InventoryViewModal;