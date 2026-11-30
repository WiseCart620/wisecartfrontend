// src/components/modals/InventoryFormModal.jsx
import React from 'react';
import { X, Check } from 'lucide-react';
import InventoryForm from '../forms/InventoryForm';

const InventoryFormModal = ({
  showModal,
  modalMode,
  selectedInventory,
  formData,
  setFormData,
  products,
  warehouses,
  branches,
  loadingStocks,
  warehouseStocks,
  branchStocks,
  onClose,
  onSubmit,
  onAddProduct,
  onRemoveItem,
  onItemChange,
  onInventoryTypeChange,
  onLocationChange,
  selectedProductForAdd,
  setSelectedProductForAdd,
  tempQuantity,
  setTempQuantity,
  onConfirmInventory
}) => {
  if (!showModal) return null;

  const totalItems = formData.items.length;
  const totalQuantity = formData.items.reduce((sum, item) => sum + (parseInt(item.quantity) || 0), 0);

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white rounded-lg max-w-5xl w-full max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="shrink-0 px-5 py-3 border-b border-gray-200 flex justify-between items-center bg-gray-50">
          <h2 className="text-base font-semibold text-gray-900">
            {modalMode === 'create' ? 'New Inventory Record' : 'Edit Inventory Record'}
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded transition"
          >
            <X size={18} />
          </button>
        </div>

        <InventoryForm
          formData={formData}
          setFormData={setFormData}
          modalMode={modalMode}
          selectedInventory={selectedInventory}
          products={products}
          warehouses={warehouses}
          branches={branches}
          loadingStocks={loadingStocks}
          warehouseStocks={warehouseStocks}
          branchStocks={branchStocks}
          onAddProduct={onAddProduct}
          onRemoveItem={onRemoveItem}
          onItemChange={onItemChange}
          onInventoryTypeChange={onInventoryTypeChange}
          onLocationChange={onLocationChange}
          selectedProductForAdd={selectedProductForAdd}
          setSelectedProductForAdd={setSelectedProductForAdd}
          tempQuantity={tempQuantity}
          setTempQuantity={setTempQuantity}
        />

        <div className="shrink-0 flex flex-wrap justify-between items-center gap-2 px-5 py-3 border-t border-gray-200 bg-gray-50">
          <div className="flex flex-wrap items-center gap-3">
            {formData.items.length > 0 && (
              <div className="flex items-center gap-3 text-xs font-medium text-gray-600">
                <span>{totalItems} product{totalItems !== 1 ? 's' : ''}</span>
                <span className="text-gray-300">|</span>
                <span>Total Qty: <span className="text-gray-900 font-semibold">{totalQuantity.toLocaleString('en-US')}</span></span>
              </div>
            )}

            {modalMode === 'edit' && selectedInventory && selectedInventory.status === 'PENDING' && (
              <button
                type="button"
                onClick={async () => {
                  onClose();
                  await onConfirmInventory(selectedInventory, formData.confirmedBy);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 text-gray-800 hover:bg-gray-100 rounded transition font-medium text-xs"
              >
                <Check size={14} />
                <span>Confirm Inventory</span>
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 border border-gray-300 bg-white rounded hover:bg-gray-100 transition font-medium text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onSubmit}
              className="px-4 py-1.5 bg-orange-600 text-white rounded hover:bg-orange-700 transition font-medium shadow-sm text-xs"
            >
              {modalMode === 'create' ? 'Create Record' : 'Update Record'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default InventoryFormModal;