import { useAuth } from '../../../../context/AuthContext';
import { ui } from '../../../../utils/uiAccess';
import React, { useState } from 'react';
import { FileSpreadsheet, Printer, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

const fmtDate = (d) => {
  if (!d) return '';
  const date = new Date(d);
  return isNaN(date) ? '' : date.toLocaleString();
};

const buildRows = (data) => data.map(s => {
  const sku = s.variationSku || s.productSku || s.sku || 'N/A';
  const upc = s.variationUpc || s.productUpc || s.upc || 'N/A';
  const available = s.availableQuantity != null
    ? s.availableQuantity
    : Math.max(0, (s.quantity || 0) - (s.reservedQuantity || 0));
  return {
    branch: s.branchName || '', branchCode: s.branchCode || '',
    product: s.fullProductName || s.productName || '',
    variation: s.combinationDisplay || s.variationName || '',
    sku, upc,
    companySku: s.companySku || '',
    totalStock: s.quantity || 0,
    delivered: s.deliveredQuantity || 0,
    totalSales: s.totalSales || 0,
    returns: s.returnedQuantity || 0,
    pendingDelivery: s.pendingDeliveries || 0,
    pendingSale: s.pendingSales || 0,
    available,
    lastUpdated: fmtDate(s.lastUpdated),
  };
});

const sumCol = (rows, key) => rows.reduce((a, r) => a + (Number(r[key]) || 0), 0);

const BranchStockExportButton = ({ fetchData }) => {
  const { user } = useAuth();
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const loadRows = async () => {
    if (typeof fetchData !== 'function') return [];
    const fullData = await fetchData();
    return buildRows(fullData || []);
  };

  const handleExportCSV = async () => {
    setExportingCsv(true);
    try {
      const rows = await loadRows();
      if (rows.length === 0) {
        toast.error('No records to export');
        return;
      }
      const totals = {
        totalStock: sumCol(rows, 'totalStock'),
        delivered: sumCol(rows, 'delivered'),
        totalSales: sumCol(rows, 'totalSales'),
        returns: sumCol(rows, 'returns'),
        pendingDelivery: sumCol(rows, 'pendingDelivery'),
        pendingSale: sumCol(rows, 'pendingSale'),
        available: sumCol(rows, 'available'),
      };

      const headers = ['Branch', 'Branch Code', 'Product', 'Variation', 'SKU', 'Company SKU', 'UPC',
        'Total Stock', 'Delivered', 'Total Sales', 'Returns', 'Pending Delivery', 'Pending Sale', 'Available', 'Last Updated'];
      const lines = rows.map(r => [
        r.branch, r.branchCode, r.product, r.variation, r.sku, r.companySku, r.upc,
        r.totalStock, r.delivered, r.totalSales, r.returns, r.pendingDelivery, r.pendingSale, r.available, r.lastUpdated
      ]);
      lines.push(['TOTAL', '', '', '', '', '', '',
        totals.totalStock, totals.delivered, totals.totalSales, totals.returns,
        totals.pendingDelivery, totals.pendingSale, totals.available, '']);

      const csv = [headers, ...lines]
        .map(row => row.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');

      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Company_Stock_Levels_${new Date().toISOString().split('T')[0]}.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('CSV export failed', err);
      toast.error('Failed to export CSV');
    } finally {
      setExportingCsv(false);
    }
  };

  const handleExportPDF = async () => {
    setExportingPdf(true);
    try {
      const rows = await loadRows();
      if (rows.length === 0) {
        toast.error('No records to export');
        return;
      }
      const totals = {
        totalStock: sumCol(rows, 'totalStock'),
        delivered: sumCol(rows, 'delivered'),
        totalSales: sumCol(rows, 'totalSales'),
        pendingDelivery: sumCol(rows, 'pendingDelivery'),
        pendingSale: sumCol(rows, 'pendingSale'),
        available: sumCol(rows, 'available'),
      };

      const today = new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });
      const tableRows = rows.map(r => `
      <tr>
        <td class="left">${r.branch}<br/><span class="sub">${r.branchCode}</span></td>
        <td class="left">${r.product}${r.variation ? `<br/><span class="sub">${r.variation}</span>` : ''}</td>
        <td class="left">${r.sku}${r.companySku ? `<br/><span class="sub">Co. SKU: ${r.companySku}</span>` : ''}<br/><span class="sub">${r.upc}</span></td>
        <td>${r.totalStock.toLocaleString()}</td>
        <td>${r.delivered.toLocaleString()}</td>
        <td>${r.totalSales.toLocaleString()}</td>
        <td>${r.pendingDelivery.toLocaleString()}</td>
        <td>${r.pendingSale.toLocaleString()}</td>
        <td>${r.available.toLocaleString()}</td>
      </tr>`).join('');

      const html = `
      <!DOCTYPE html><html><head><title>Consigned Stock Levels</title>
      <style>
        * { margin:0; padding:0; box-sizing:border-box; }
        body { font-family: Arial, Helvetica, sans-serif; padding:15px; font-size:9pt; }
        h1 { font-size:13pt; color:#0C447C; margin-bottom:4px; }
        .meta { font-size:8pt; color:#666; margin-bottom:12px; }
        table { width:100%; border-collapse:collapse; font-size:7.5pt; }
        th, td { border:1px solid #aaa; padding:5px 4px; text-align:right; }
        th { background:#E6F1FB; color:#0C447C; }
        td.left { text-align:left; }
        .sub { color:#888; font-size:6.5pt; }
        tfoot td { background:#E6F1FB; color:#0C447C; font-weight:bold; }
        @media print { @page { size: landscape; margin:10mm; } }
      </style></head>
      <body>
        <h1>Consigned Stock Levels</h1>
        <div class="meta">Generated: ${today} &middot; ${rows.length} record(s)</div>
        <table>
          <thead><tr>
            <th class="left">Branch</th><th class="left">Product</th><th class="left">SKU/UPC</th>
            <th>Total Stock</th><th>Delivered</th><th>Total Sales</th>
            <th>Pending Delivery</th><th>Pending Sale</th><th>Available</th>
          </tr></thead>
          <tbody>${tableRows}</tbody>
          <tfoot><tr>
            <td class="left" colspan="3">TOTAL</td>
            <td>${totals.totalStock.toLocaleString()}</td>
            <td>${totals.delivered.toLocaleString()}</td>
            <td>${totals.totalSales.toLocaleString()}</td>
            <td>${totals.pendingDelivery.toLocaleString()}</td>
            <td>${totals.pendingSale.toLocaleString()}</td>
            <td>${totals.available.toLocaleString()}</td>
          </tr></tfoot>
        </table>
      </body></html>`;

      const printWindow = window.open('', '_blank');
      printWindow.document.write(html);
      printWindow.document.close();
      printWindow.print();
      printWindow.close();
    } catch (err) {
      console.error('PDF export failed', err);
      toast.error('Failed to export PDF');
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={handleExportCSV} style={ui(user, 'inventory_ui', 'cs_csv') ? undefined : { display: 'none' }}
        disabled={exportingCsv || exportingPdf}
        className="flex items-center gap-1.5 h-8 px-2 bg-white text-gray-700 border border-gray-300 rounded hover:bg-white hover:border-gray-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-xs whitespace-nowrap"
      >
        {exportingCsv ? <Loader2 size={14} className="animate-spin" /> : <FileSpreadsheet size={14} />}
        <span>{exportingCsv ? 'Preparing...' : 'Export CSV'}</span>
      </button>
      <button
        onClick={handleExportPDF} style={ui(user, 'inventory_ui', 'cs_print') ? undefined : { display: 'none' }}
        disabled={exportingCsv || exportingPdf}
        className="flex items-center gap-1.5 h-8 px-2 bg-white text-gray-700 border border-gray-300 rounded hover:bg-white hover:border-gray-400 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-xs whitespace-nowrap"
      >
        {exportingPdf ? <Loader2 size={14} className="animate-spin" /> : <Printer size={14} />}
        <span>{exportingPdf ? 'Preparing...' : 'Print / PDF'}</span>
      </button>
    </div>
  );
};

export default BranchStockExportButton;