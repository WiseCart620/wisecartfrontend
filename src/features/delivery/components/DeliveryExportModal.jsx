// src/components/modals/DeliveryExportModal.jsx
import React, { useState } from 'react';
import { X, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';

const when = (v) => (v ? String(v).replace('T', ' ').slice(0, 16) : '');
const addr = (o) => (o ? [o.address, o.city, o.province].filter(Boolean).join(', ') : '');
const whNames = (items) => [...new Set(items.map((i) => i.warehouse?.warehouseName).filter(Boolean))].join('; ');
const sum = (items, k) => items.reduce((s, i) => s + (Number(i[k]) || 0), 0);

// delivery-level columns: get(delivery, itemsShown)
const DELIVERY_FIELDS = [
  { key: 'dr', label: 'DR #', get: (d) => d.deliveryReceiptNumber },
  { key: 'po', label: 'PO #', get: (d) => d.purchaseOrderNumber },
  { key: 'transmittal', label: 'Transmittal #', get: (d) => d.transmittal },
  { key: 'status', label: 'Status', get: (d) => d.status },
  { key: 'customStatus', label: 'Custom status', get: (d) => d.customStatus },
  { key: 'date', label: 'Date', get: (d) => when(d.date) },
  { key: 'datePrepared', label: 'Date prepared', get: (d) => when(d.datePrepared) },
  { key: 'dateDelivered', label: 'Date delivered', get: (d) => when(d.dateDelivered) },
  { key: 'preparedBy', label: 'Prepared by', get: (d) => d.preparedBy },
  { key: 'remarks', label: 'Remarks', get: (d) => d.remarks },
  { key: 'termsOfPayment', label: 'Terms of payment', get: (d) => d.termsOfPayment },
  { key: 'businessStyle', label: 'Business style', get: (d) => d.businessStyle },
  { key: 'company', label: 'Company', get: (d) => d.company?.companyName },
  { key: 'companyTin', label: 'TIN', get: (d) => d.company?.tin },
  { key: 'companyAddress', label: 'Company address', get: (d) => addr(d.company) },
  { key: 'branch', label: 'Branch', get: (d) => d.branch?.branchName },
  { key: 'branchCode', label: 'Branch code', get: (d) => d.branch?.branchCode },
  { key: 'branchAddress', label: 'Branch address', get: (d) => addr(d.branch) },
  { key: 'warehouses', label: 'Warehouse(s)', get: (d, items) => whNames(items) },
  { key: 'itemCount', label: 'Number of items', get: (d, items) => items.length },
  { key: 'totalPrepared', label: 'Total prepared qty', get: (d, items) => sum(items, 'preparedQty') },
  { key: 'totalDelivered', label: 'Total delivered qty', get: (d, items) => sum(items, 'deliveredQty') },
];

// item-level columns: get(item, delivery)
const ITEM_FIELDS = [
  { key: 'itemProduct', label: 'Product', get: (i) => i.product?.productName },
  { key: 'itemSku', label: 'SKU', get: (i) => i.product?.sku },
  { key: 'itemUpc', label: 'UPC', get: (i) => i.product?.upc },
  { key: 'itemCompanySku', label: 'Company SKU', get: (i) => i.companySku },
  { key: 'itemUom', label: 'UOM', get: (i) => i.uom },
  { key: 'itemWarehouse', label: 'Warehouse', get: (i) => i.warehouse?.warehouseName },
  { key: 'itemWarehouseCode', label: 'Warehouse code', get: (i) => i.warehouse?.warehouseCode },
  { key: 'itemPrepared', label: 'Prepared qty', get: (i) => i.preparedQty },
  { key: 'itemDelivered', label: 'Delivered qty', get: (i) => i.deliveredQty },
  { key: 'itemExtra', label: 'Extra (receipt)', get: (i) => i.extra },
];

const DEFAULTS = ['dr', 'po', 'transmittal', 'status', 'datePrepared', 'dateDelivered', 'company', 'branch', 'warehouses', 'itemCount', 'totalPrepared', 'totalDelivered'];
const STORE_KEY = 'deliveryExportColumns';
const ALL_KEYS = new Set([...DELIVERY_FIELDS, ...ITEM_FIELDS].map((f) => f.key));

const loadSelection = () => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (Array.isArray(s)) return new Set(s.filter((k) => ALL_KEYS.has(k)));
  } catch { /* ignore */ }
  return new Set(DEFAULTS);
};

const buildParams = (f = {}) => {
  const p = new URLSearchParams();
  (f.companyIds || []).forEach((id) => p.append('companyIds', id));
  (f.branchIds || []).forEach((id) => p.append('branchIds', id));
  (f.warehouseIds || []).forEach((id) => p.append('warehouseIds', id));
  if (f.status && f.status !== 'HIDE_CANCELLED') p.append('status', f.status);
  if (f.status === 'HIDE_CANCELLED') p.append('hideCancelled', 'true');
  (f.productFilters || []).forEach((pf) => p.append('productKeys', `${pf.productId}:${pf.variationId ?? ''}`));
  if (f.startDate) p.append('startDate', f.startDate);
  if (f.endDate) p.append('endDate', f.endDate);
  if (f.receiptNumber) p.append('receiptNumber', f.receiptNumber);
  if (f.poNumber) p.append('poNumber', f.poNumber);
  if (f.transmittal) p.append('transmittal', f.transmittal);
  return p;
};

const esc = (v) => {
  let s = v == null ? '' : String(v);
  if (/^[=+@]/.test(s)) s = "'" + s;   // stops Excel from running text as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const Group = ({ title, hint, fields, sel, toggle, setMany }) => (
  <div className="border border-gray-200 rounded-lg">
    <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100 bg-gray-50 rounded-t-lg">
      <div>
        <div className="text-sm font-semibold text-gray-800">{title}</div>
        <div className="text-xs text-gray-500">{hint}</div>
      </div>
      <div className="flex gap-3 text-xs font-medium">
        <button type="button" className="text-orange-600 hover:underline" onClick={() => setMany(fields.map((f) => f.key), true)}>Select all</button>
        <button type="button" className="text-gray-500 hover:underline" onClick={() => setMany(fields.map((f) => f.key), false)}>Clear</button>
      </div>
    </div>
    <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5">
      {fields.map((f) => (
        <label key={f.key} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
          <input type="checkbox" className="accent-orange-600 w-4 h-4" checked={sel.has(f.key)} onChange={() => toggle(f.key)} />
          {f.label}
        </label>
      ))}
    </div>
  </div>
);

const DeliveryExportModal = ({ filterData, totalItems = 0, onClose }) => {
  const [sel, setSel] = useState(loadSelection);
  const [busy, setBusy] = useState(false);

  const toggle = (k) => setSel((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; });
  const setMany = (keys, on) => setSel((p) => { const n = new Set(p); keys.forEach((k) => (on ? n.add(k) : n.delete(k))); return n; });

  const itemMode = ITEM_FIELDS.some((f) => sel.has(f.key));

  const doExport = async () => {
    const dCols = DELIVERY_FIELDS.filter((f) => sel.has(f.key));
    const iCols = ITEM_FIELDS.filter((f) => sel.has(f.key));
    if (!dCols.length && !iCols.length) { toast.error('Tick at least one column.'); return; }
    setBusy(true);
    try {
      try { localStorage.setItem(STORE_KEY, JSON.stringify([...sel])); } catch { /* ignore */ }
      const res = await api.get(`/deliveries/export?${buildParams(filterData)}`);
      if (!res || !res.success) throw new Error((res && res.error) || 'Export failed');
      const list = Array.isArray(res.data) ? res.data : [];
      const pfs = filterData?.productFilters || [];
      const keep = (it) => !pfs.length || pfs.some((pf) =>
        Number(pf.productId) === Number(it.product?.id) &&
        (pf.variationId == null || Number(pf.variationId) === Number(it.variationId)));

      const rows = [];
      list.forEach((d) => {
        const items = (d.items || []).filter(keep);
        if (iCols.length) {
          items.forEach((it) => rows.push([...dCols.map((c) => c.get(d, items)), ...iCols.map((c) => c.get(it, d))]));
        } else {
          rows.push(dCols.map((c) => c.get(d, items)));
        }
      });
      if (!rows.length) { toast.error('Nothing to export for the current filters.'); setBusy(false); return; }

      const head = [...dCols, ...iCols].map((c) => esc(c.label)).join(',');
      const csv = [head, ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Deliveries_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      toast.success(`Exported ${rows.length} row${rows.length === 1 ? '' : 's'}.`);
      onClose();
    } catch (e) {
      toast.error(e.message || 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-900/60 z-50 flex items-center justify-center p-2 sm:p-6">
      <div className="bg-white rounded-xl max-w-3xl w-full max-h-[95vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Export deliveries to CSV</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Exports every delivery that matches the current filters ({totalItems.toLocaleString('en-US')} found). Tick the columns you want.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={busy} className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50"><X size={20} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <Group title="Delivery details" hint="One value per delivery" fields={DELIVERY_FIELDS} sel={sel} toggle={toggle} setMany={setMany} />
          <Group title="Item details" hint="Ticking any of these gives one row per item" fields={ITEM_FIELDS} sel={sel} toggle={toggle} setMany={setMany} />
          <div className="text-xs text-gray-500 bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5">
            {itemMode
              ? 'Layout: one row per item. Delivery columns repeat on each item row.'
              : 'Layout: one row per delivery.'}
            {(filterData?.productFilters || []).length > 0 && ' The product filter also limits which items are exported.'}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
          <span className="text-sm text-gray-500">{sel.size} column{sel.size === 1 ? '' : 's'} selected</span>
          <div className="flex gap-3">
            <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2 text-sm font-semibold text-gray-700 border border-gray-300 rounded hover:bg-gray-50 disabled:opacity-50">Cancel</button>
            <button type="button" onClick={doExport} disabled={busy || sel.size === 0} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-orange-600 rounded hover:bg-orange-700 disabled:opacity-50">
              <Download size={16} /> {busy ? 'Exporting...' : 'Export CSV'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DeliveryExportModal;