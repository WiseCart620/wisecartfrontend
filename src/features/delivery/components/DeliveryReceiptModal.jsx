import React, { useState, useRef, useEffect } from 'react';
import { X, Printer, Check } from 'lucide-react';

const DeliveryReceiptModal = ({
  receiptData,
  onClose,
  onSave
}) => {
  const [receipt, setReceipt] = useState(receiptData);
  const [isSaving, setIsSaving] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const preparedByInputRef = useRef(null);
  const preparedByDivRef = useRef(null);

  useEffect(() => {
    const show = () => {
      if (preparedByInputRef.current) preparedByInputRef.current.style.display = 'none';
      if (preparedByDivRef.current) {
        preparedByDivRef.current.style.display = 'block';
        const span = preparedByDivRef.current.querySelector('span');
        if (span) {
          span.style.setProperty('color', 'black', 'important');
          span.style.setProperty('-webkit-text-fill-color', 'black', 'important');
          span.style.setProperty('opacity', '1', 'important');
          span.style.setProperty('visibility', 'visible', 'important');
        }
      }
    };
    const hide = () => {
      if (preparedByInputRef.current) preparedByInputRef.current.style.display = 'block';
      if (preparedByDivRef.current) preparedByDivRef.current.style.display = 'none';
    };
    window.addEventListener('beforeprint', show);
    window.addEventListener('afterprint', hide);
    return () => {
      window.removeEventListener('beforeprint', show);
      window.removeEventListener('afterprint', hide);
    };
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    await onSave(receipt);
    setIsSaving(false);
  };

  const handlePrint = () => {
    window.print();
  };


  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-2 sm:p-6">
      <div className="bg-white rounded-xl sm:rounded-2xl max-w-6xl w-full max-h-[98vh] sm:max-h-[95vh] overflow-y-auto shadow-2xl print:shadow-none print:max-h-none print:rounded-none">
        <div className="p-4 sm:p-8 border-b border-gray-200 flex flex-wrap justify-between items-center gap-2 sticky top-0 bg-white rounded-t-xl sm:rounded-t-2xl z-10 print:hidden">
          <h2 className="text-lg sm:text-2xl font-bold text-gray-900">Delivery Receipt</h2>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition disabled:opacity-50"
            >
              <Check size={18} />
              Save Details
            </button>
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 transition"
            >
              <Printer size={18} />
              Print Receipt
            </button>
            <button
              onClick={onClose}
              className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded transition"
            >
              <X size={24} />
            </button>
          </div>
        </div>

        <div id="delivery-receipt" className="p-4 sm:p-8 print:p-0" style={{ display: 'flex', flexDirection: 'column' }}>
          {/* Header Section */}
          <div className="mb-5 pb-4">
            <div className="text-left leading-none space-y-0">
              <div className="text-[34px] font-bold text-gray-900 -mb-0 font-serif tracking-tight company-name">
                WISECART MERCHANTS CORP.
              </div>
              <div className="text-[18px] text-gray-900 font-medium space-y-[1px] tracking-tight">
                <div>407B 4F Tower One Plaza Magellan The Mactan Newtown</div>
                <div>Mactan 6015 City of Lapu-lapu Cebu, Phils.</div>
                <div>VAT REG. TIN 010-751-561-00000</div>
              </div>
            </div>

            <div className="flex justify-between items-baseline mt-2">
              <div className="text-3xl font-bold text-gray-900 tracking-widest receipt-title">
                DELIVERY RECEIPT
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <span className="font-bold text-gray-900 text-lg">No.:</span>
                <div className="text-black-900 text-lg w-48 border-b-2 border-gray-900">
                  <input
                    type="text"
                    value={receipt.deliveryReceiptNumberDisplay || receipt.deliveryReceiptNumber || ''}
                    onChange={(e) => setReceipt(prev => ({ ...prev, deliveryReceiptNumberDisplay: e.target.value }))}
                    className="w-full bg-transparent border-none focus:outline-none focus:border-orange-500 text-lg text-center"
                    placeholder=""
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="grid" style={{ gridTemplateColumns: '60% 40%', gap: '0.2rem 1rem', marginBottom: '8px', marginTop: '-8px', alignItems: 'start', paddingLeft: '0px', gridAutoRows: 'minmax(1.8rem, auto)' }}>            <div>
            <div className="flex items-start">
              <span className="font-bold text-gray-900 text-sm flex-shrink-0" style={{ width: '120px' }}>
                DELIVERED TO:
              </span>
              <div className="text-black-900 text-sm flex-1 border-b border-gray-300 px-2 print:border-0 print:p-0 bg-transparent break-words min-h-[1.5rem]">
                {`${receipt.branchName} - ${receipt.companyName}`}
              </div>
            </div>
          </div>

            <div className="flex items-start dr-date" style={{ paddingLeft: '36px' }}>
              <span className="font-bold text-gray-900 text-sm flex-shrink-0" style={{ width: '60px' }}>DATE:</span>
              <div className="text-black-900 text-sm flex-1 border-b border-gray-300 px-2 print:border-0 print:p-0 bg-transparent break-words min-h-[1.5rem]">
                {receipt.date}
              </div>
            </div>

            <div style={{ marginTop: '4px' }}>
              <div className="flex items-start">
                <span className="font-bold text-gray-900 text-sm flex-shrink-0" style={{ width: '120px' }}>
                  ADDRESS:
                </span>
                <div className="text-black-900 text-sm flex-1 border-b border-gray-300 px-2 print:border-0 print:p-0 bg-transparent break-words min-h-[1.5rem] dr-address">
                  {receipt.branchAddress}
                </div>
              </div>
            </div>

            <div className="flex items-start dr-tin" style={{ paddingLeft: '36px', marginTop: '4px' }}>
              <span className="font-bold text-gray-900 text-sm flex-shrink-0" style={{ width: '60px' }}>TIN:</span>
              <div className="text-black-900 text-sm flex-1 border-b border-gray-300 px-2 print:border-0 print:p-0 bg-transparent break-words min-h-[1.5rem]">
                {receipt.companyTin}
              </div>
            </div>

            <div style={{ marginTop: '4px' }}>
              <div className="flex items-start">
                <span className="font-bold text-gray-900 text-sm flex-shrink-0" style={{ width: '120px' }}>
                  BUSINESS STYLE:
                </span>
                <div className="flex-1">
                  <textarea
                    value={receipt.businessStyle || receipt.companyName || ''}
                    onChange={(e) => setReceipt(prev => ({ ...prev, businessStyle: e.target.value }))}
                    rows={1}
                    className="text-black-900 text-sm w-full border-b border-gray-300 px-2 focus:outline-none focus:border-orange-500 bg-transparent break-words resize-none overflow-hidden"
                    style={{ minHeight: '1.5rem' }}
                    onInput={(e) => {
                      e.target.style.height = 'auto';
                      e.target.style.height = e.target.scrollHeight + 'px';
                    }}
                  />
                  <div className="hidden print:block text-black-900 text-sm break-words px-2">
                    {receipt.businessStyle || ''}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-1" style={{ paddingLeft: '28px', marginTop: '-4px' }}>
              <div className="flex items-start">
                <span className="font-bold text-gray-900 text-sm whitespace-nowrap flex-shrink-0" style={{ width: '120px' }}>
                  TERMS OF PAYMENT:
                </span>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={receipt.termsOfPayment || ''}
                    onChange={(e) => setReceipt(prev => ({ ...prev, termsOfPayment: e.target.value }))}
                    className="text-black-900 w-full border-b border-gray-300 text-sm px-1 focus:outline-none focus:border-orange-500 bg-transparent print:hidden"
                  />
                  <div className="hidden print:block text-black-900 text-sm px-1 border-b border-gray-900 min-h-[1.5rem]">
                    {receipt.termsOfPayment || '\u00A0'}
                  </div>
                </div>
              </div>
              <div className="flex items-start" style={{ marginTop: '-20px' }}>
                <span className="font-bold text-gray-900 text-sm whitespace-nowrap flex-shrink-0" style={{ width: '100px', marginLeft: '-8px' }}>
                  P.O. NUMBER:
                </span>
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    value={receipt.purchaseOrderNumber || ''}
                    onChange={(e) => setReceipt(prev => ({ ...prev, purchaseOrderNumber: e.target.value }))}
                    className="text-black-900 w-full border-b border-gray-300 text-sm px-1 focus:outline-none focus:border-orange-500 bg-transparent print:hidden"
                  />
                  <div
                    className="hidden print:block text-black-900 text-sm px-1 min-h-[1.5rem]"
                    style={{ borderBottom: '1px solid #111', wordBreak: 'break-word', whiteSpace: 'normal' }}
                  >
                    {receipt.purchaseOrderNumber || '\u00A0'}
                  </div>
                </div>
              </div>
            </div>

          </div>

          <div className="leading-none" style={{ marginTop: '-8px' }}>
            <table className="w-full border-collapse">
              <colgroup>
                <col style={{ width: '7%' }} />
                <col style={{ width: '4%' }} />
                <col style={{ width: '70%' }} />
                <col style={{ width: '19%' }} />
              </colgroup>
              <thead>
                <tr className="border-b border-gray-900">
                  <th className="text-left px-2 py-0 font-bold text-gray-900 text-[12px] uppercase tracking-wider">
                    Quantity
                  </th>
                  <th className="text-left px-1 py-0 font-bold text-gray-900 text-[12px] uppercase tracking-wider">
                    Unit
                  </th>
                  <th className="text-left px-3 py-0 font-bold text-gray-900 text-[12px] uppercase tracking-wider">
                    Particulars
                  </th>
                  <th className="text-left px-3 py-0 font-bold text-gray-900 text-[12px] uppercase tracking-wider" style={{ paddingBottom: '6px' }}>
                    <input
                      type="text"
                      value={receipt.extraHeader || 'EXTRA'}
                      onChange={(e) => setReceipt(prev => ({ ...prev, extraHeader: e.target.value }))}
                      className="w-full bg-transparent font-bold text-[12px] uppercase px-0 py-0.5 border-none focus:outline-none print:hidden"
                    />
                    {receipt.items?.some(item => item.extra) && (
                      <span className="hidden print:inline extra-header-print">
                        {receipt.extraHeader || 'EXTRA'}
                      </span>
                    )}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white">
                {receipt.items?.length > 0 ? (
                  receipt.items.map((item, i) => (
                    <tr key={i} className="align-middle">
                      {/* CHANGED: data cells text-xs → text-[12px] */}
                      <td className="px-2 py-0.5 text-[12px] font-medium text-gray-900 whitespace-nowrap text-center">
                        {item.deliveredQty || item.preparedQty || item.quantity || 0}
                      </td>
                      <td className="px-1 py-0.5 text-[12px] font-medium text-gray-900 whitespace-nowrap">
                        {item.uom || item.unit || 'pcs'}
                      </td>
                      <td className="px-3 py-0.5 text-[12px] text-gray-900 leading-tight" colSpan={1}>
                        <div className="font-semibold">
                          {[
                            item.companySku || null,
                            item.product?.productName || item.productName || 'Product',
                            item.product?.upc || null
                          ].filter(Boolean).join(' - ')}
                        </div>
                        {item.particular && (
                          <div className="text-[11px] text-black-600 -mt-0.5">
                            {item.particular}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-1 text-[12px]">
                        <input
                          type="text"
                          value={item.extra || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setReceipt(prev => {
                              const newItems = [...prev.items];
                              newItems[i] = { ...newItems[i], extra: val };
                              return { ...prev, items: newItems };
                            });
                          }}
                          className="w-full bg-transparent border-b border-black-300 text-[12px] px-0 py-0.5 focus:outline-none focus:border-orange-500 print:hidden"
                        />
                        <span className="hidden print:inline">{item.extra || ''}</span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="4" className="py-8 text-center text-gray-400 italic text-[12px]">
                      No items
                    </td>
                  </tr>
                )}

                {Array.from({ length: Math.max(0, 16 - (receipt.items?.length || 0)) }).map((_, i) => (
                  <tr key={`empty-${i}`} style={{ height: '18px' }}>
                    <td className="px-2 text-[12px]">&nbsp;</td>
                    <td className="px-1 text-[12px]">&nbsp;</td>
                    <td className="px-3 text-[12px]">&nbsp;</td>
                    <td className="px-3 text-[12px]">&nbsp;</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="text-xs text-black-900 text-[11px] mr-29 text-right mt-4 font-bold leading-tight">
            Receive the above goods in good order and condition
          </div>

          <div className="grid grid-cols-2 gap-8 mt-4" style={{ marginTop: 'auto', alignItems: 'flex-end' }}>
            <div>
              <div className="mb-3 prepared-by-container">
                <div className="prepared-by-spacer" style={{ height: '150px' }} />
                <div className="flex items-center mb-0">
                  <span
                    className="font-bold text-sm prepared-by-label"
                    style={{ width: '90px', flexShrink: 0, marginLeft: '-12px' }}
                  >
                    Prepared by:
                  </span>
                  <div className="flex-1">
                    <input
                      ref={preparedByInputRef}
                      type="text"
                      value={receipt.preparedBy || ''}
                      onChange={(e) => setReceipt(prev => ({ ...prev, preparedBy: e.target.value }))}
                      className="prepared-by-input-el text-black-900 text-sm w-full border-b border-gray-300 px-2 focus:outline-none focus:border-orange-500 bg-transparent"
                    />
                    <div
                      ref={preparedByDivRef}
                      style={{ display: 'none', minHeight: '1.5rem' }}
                      className="text-sm border-b border-gray-300 px-2 break-words"
                    >
                      <span style={{ color: 'black', WebkitTextFillColor: 'black', opacity: 1, visibility: 'visible' }}>
                        {receipt.preparedBy || '\u00A0'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ marginTop: '8px' }}>
              <div className="mb-2">
                <div className="flex items-center mb-0">
                  <span className="font-bold text-gray-900 text-sm w-40 print:text-xs">Received by:</span>
                  <div className="text-black-900 text-sm w-full border-b border-gray-300 print:border-b print:border-black h-5">
                    &nbsp;
                  </div>
                </div>
                <div className="text-xs text-black-900 mt-0 ml-32 font-bold print:text-xs print:ml-24 leading-tight">
                  Customer Signature over Printed Name
                </div>
              </div>
              <div className="mt-2">
                <div className="flex items-center mb-0">
                  <span className="font-bold text-gray-900 text-sm w-40 print:text-xs">Date Received:</span>
                  <div className="text-black-900 text-sm w-full border-b border-gray-300 print:border-b print:border-black h-5">
                    &nbsp;
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 pt-4 text-center">
            <div className="text-gray-900 mb-2 text-[7.5px]">
              PERMIT TO USE LOOSE LEAF No. : LLSI-080-1024-00002 • DATE ISSUED: OCT. 11, 2024 •
              BIR AUTHORITY TO PRINT No. 080AU20240000016398 • DATE ISSUED: OCT. 23, 2024 •
              APPROVED SERIES: 05001-10000 • 100PADS (2X)
            </div>
            <div className="text-xs font-bold text-gray-900 italic">
              *THIS DOCUMENT IS NOT VALID FOR CLAIM INPUT TAX*
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-8 border-t border-gray-200 flex flex-wrap justify-end gap-2 sm:gap-4 print:hidden">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-3 px-6 py-3 bg-green-600 text-white rounded hover:bg-green-700 transition font-medium shadow-md disabled:opacity-50"
          >
            <Check size={20} />
            <span>Save Changes</span>
          </button>
          <button
            onClick={onClose}
            className="px-6 py-3 border border-gray-300 rounded hover:bg-white transition font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default DeliveryReceiptModal;