import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import Pagination from '../bir2550qPagination';
import { TABLE_CSS, Sel } from '../bir2550qTable';
import { s, Field, Btn, Text, Num, Pick, Modal, useFilters, inRange, includesText, qInfo, today, n, PURCHASE_CATEGORIES } from '../bir2550qShared';
import DateInput from '../../../../shared/components/DateInput';

const emptyPurchase = () => ({ transactionDate: today(), invoiceNumber: '', supplierName: '', supplierTin: '', branchCode: '', supplierAddress: '', category: 'DOMESTIC_GOODS', otherSpecify: '', netAmount: '', inputVat: null, exemptAmount: null, claimable: true, remarks: '' });
const purchaseFilters = { q: '', cat: 'ALL', claimed: 'ALL', from: '', to: '' };
const isServiceCat = (c) => c === 'DOMESTIC_SERVICES' || c === 'SERVICES_NONRESIDENT';
const noVatCat = (c) => c === 'NO_INPUT_TAX' || c === 'EXEMPT_IMPORTATION';
const purchaseTotal = (p) => n(p.netAmount) + n(p.inputVat) + n(p.exemptAmount);
const plain = (v) => (Math.abs(n(v)) < 0.005 ? '' : n(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const fmtUsDate = (d) => (d && /^\d{4}-\d{2}-\d{2}/.test(d) ? `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}/${d.slice(0, 4)}` : (d || ''));

// [label, width %, right-aligned]
const COLS = [
  ['Invoice Date', 7, false], ['Supplier TIN', 8, false], ['Branch Code', 5, false], ['Supplier Name', 13, false],
  ['Supplier Address', 17, false], ['Invoice No.', 10, false], ['VATable Amount', 8, true], ['VAT Amount', 7, true],
  ['Exempt Sales', 7, true], ['Total Amount', 8, true], ['Type', 5, false], ['', 5, false],
];

const PurchasesTab = ({ data, bir }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyPurchase());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { f, set: setFilter, reset, active } = useFilters(purchaseFilters);
  const locked = data.locked;
  const set = (k) => (v) => setForm((x) => ({ ...x, [k]: v }));
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => { setPage(1); }, [f.q, f.cat, f.claimed, f.from, f.to, bir.year, bir.quarter, pageSize]);

  const openNew = () => { setForm(emptyPurchase()); setOpen(true); };
  const openEdit = (p) => { setForm({ ...p, netAmount: p.netAmount ?? '' }); setOpen(true); };
  const needsSpecify = form.category === 'OTHER' && !(form.otherSpecify || '').trim();
  const hasNet = form.netAmount !== '' && form.netAmount !== null && form.netAmount !== undefined;
  const hasAmount = hasNet || n(form.exemptAmount) !== 0;
  const submit = async () => {
    if (!form.transactionDate || !hasAmount || needsSpecify) return;
    const ok = await bir.savePurchase({
      ...form,
      netAmount: hasNet ? form.netAmount : 0,
      exemptAmount: form.exemptAmount === null || form.exemptAmount === '' ? 0 : form.exemptAmount,
      otherSpecify: form.category === 'OTHER' ? form.otherSpecify.trim() : null,
    });
    if (ok) setOpen(false);
  };

  const fye = data.fiscalYearEndMonth || 12;
  const groupByQuarter = bir.year === 'ALL' || bir.quarter === 'ALL';

  const rows = useMemo(() => {
    const list = (data.purchases || []).filter((p) =>
      inRange(p.transactionDate, f.from, f.to) &&
      (f.cat === 'ALL' || p.category === f.cat) &&
      (f.claimed === 'ALL' || (f.claimed === 'YES' ? p.claimable : !p.claimable)) &&
      includesText(f.q, p.invoiceNumber, p.supplierName, p.supplierTin, p.branchCode, p.supplierAddress, p.otherSpecify));
    if (!groupByQuarter) return list;
    return list
      .map((p) => ({ ...p, _q: qInfo(p.transactionDate, fye) }))
      .sort((a, b) => b._q.key.localeCompare(a._q.key) || String(a.transactionDate || '').localeCompare(String(b.transactionDate || '')));
  }, [data.purchases, f, groupByQuarter, fye]);

  const sums = useMemo(() => rows.reduce(
    (a, p) => ({ vatable: a.vatable + n(p.netAmount), vat: a.vat + n(p.inputVat), exempt: a.exempt + n(p.exemptAmount), total: a.total + purchaseTotal(p) }),
    { vatable: 0, vat: 0, exempt: 0, total: 0 }), [rows]);

  const qSums = useMemo(() => {
    const out = {};
    rows.forEach((p) => {
      if (!p._q) return;
      const g = out[p._q.label] || (out[p._q.label] = { vatable: 0, vat: 0, exempt: 0, total: 0, count: 0 });
      g.count += 1; g.vatable += n(p.netAmount); g.vat += n(p.inputVat); g.exempt += n(p.exemptAmount); g.total += purchaseTotal(p);
    });
    return out;
  }, [rows]);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const periodLabel = bir.quarter === 'ALL'
    ? String(bir.year === 'ALL' ? 'All years' : bir.year)
    : `Q${bir.quarter} ${bir.year === 'ALL' ? 'All years' : bir.year}`;

  const classLabel = (p) => (p.category === 'OTHER' && p.otherSpecify ? `Other: ${p.otherSpecify}` : PURCHASE_CATEGORIES[p.category]);

  const isSvcForm = isServiceCat(form.category);
  const noVatForm = noVatCat(form.category);
  const vatPreview = noVatForm ? 0
    : (form.inputVat !== null && form.inputVat !== '' && form.inputVat !== undefined ? n(form.inputVat) : Math.round(n(form.netAmount) * 12) / 100);
  const totalPreview = n(form.netAmount) + vatPreview + n(form.exemptAmount);

  return (
    <div className="tb-root">
      <style>{TABLE_CSS}</style>

      <div className="tb-bar">
        <input className="bir-in tb-search" placeholder="Search invoice #, supplier, TIN, branch, address" value={f.q} onChange={(e) => setFilter('q')(e.target.value)} />
        <label>Class <Sel options={{ ALL: 'All', ...PURCHASE_CATEGORIES }} value={f.cat} onChange={setFilter('cat')} /></label>
        <label>Claimed <Sel options={{ ALL: 'All', YES: 'Claimed', NO: 'Not claimed' }} value={f.claimed} onChange={setFilter('claimed')} /></label>
        <label>From <DateInput className="bir-in" value={f.from} onChange={(e) => setFilter('from')(e.target.value)} /></label>
        <label>To <DateInput className="bir-in" value={f.to} onChange={(e) => setFilter('to')(e.target.value)} /></label>
        {active && <Btn style={{ padding: '4px 8px', fontSize: 12 }} onClick={reset}><X size={13} /> Clear</Btn>}
        <div style={{ marginLeft: 'auto', flexShrink: 0 }}>
          <Btn primary style={{ padding: '4px 10px', fontSize: 12, whiteSpace: 'nowrap' }} disabled={locked} onClick={openNew}><Plus size={13} /> Add purchase</Btn>
        </div>
      </div>

      <div className="tb-note" title="Red = no input VAT (exempt or non-VAT supplier). Greyed = not claimed. Hover the Type column to see the classification.">
        PURCHASES - INPUT TAX. Showing {rows.length} of {(data.purchases || []).length}. Red = no input VAT. Greyed = not claimed. Totals cover all rows.
      </div>

      <div className="tb-card bir-wrap">
        <table className="tb-table" style={{ minWidth: 1250 }}>
          <colgroup>{COLS.map(([h, w], i) => <col key={i} style={{ width: `${w}%` }} />)}</colgroup>
          <thead>
            <tr>{COLS.map(([h, , r], i) => <th key={i} title={h} className={r ? 'n' : ''}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={COLS.length}>No purchases match.</td></tr>
            )}
            {pageRows.map((p, idx) => {
              const prev = idx > 0 ? pageRows[idx - 1] : null;
              const claimedVat = p.claimable && n(p.inputVat) > 0;
              const tone = claimedVat ? undefined : (p.claimable ? { color: '#dc2626' } : undefined);
              const newBand = p._q && (!prev || prev._q.label !== p._q.label);
              return (
                <React.Fragment key={p.id}>
                  {newBand && (
                    <tr className="band">
                      <td colSpan={6}>{p._q.label}</td>
                      <td className="n">{plain(qSums[p._q.label].vatable)}</td>
                      <td className="n">{plain(qSums[p._q.label].vat)}</td>
                      <td className="n">{plain(qSums[p._q.label].exempt)}</td>
                      <td className="n">{plain(qSums[p._q.label].total)}</td>
                      <td colSpan={2} />
                    </tr>
                  )}
                  <tr className={!p.claimable ? 'dim' : ''} style={tone}>
                    <td title={p.transactionDate}>{fmtUsDate(p.transactionDate)}</td>
                    <td title={p.supplierTin}>{p.supplierTin}</td>
                    <td className="c" title={p.branchCode}>{p.branchCode}</td>
                    <td title={p.supplierName}>{p.supplierName}</td>
                    <td title={p.supplierAddress}>{p.supplierAddress}</td>
                    <td title={p.invoiceNumber}>{p.invoiceNumber}</td>
                    <td className="n">{plain(p.netAmount)}</td>
                    <td className="n">{plain(p.inputVat)}</td>
                    <td className="n">{plain(p.exemptAmount)}</td>
                    <td className="n">{plain(purchaseTotal(p))}</td>
                    <td className="c" title={classLabel(p)}>{isServiceCat(p.category) ? 'Services' : 'Goods'}</td>
                    <td style={{ overflow: 'visible' }}>
                      <Btn style={{ padding: '2px 4px' }} disabled={locked} onClick={() => openEdit(p)}><Pencil size={12} /></Btn>{' '}
                      <Btn style={{ padding: '2px 4px' }} disabled={locked} onClick={() => window.confirm('Delete this purchase?') && bir.deletePurchase(p.id)}><Trash2 size={12} /></Btn>
                    </td>
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={6}>{periodLabel} total (all {rows.length} rows)</td>
                <td className="n">{plain(sums.vatable)}</td>
                <td className="n">{plain(sums.vat)}</td>
                <td className="n">{plain(sums.exempt)}</td>
                <td className="n">{plain(sums.total)}</td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <Pagination page={safePage} pageSize={pageSize} total={rows.length} onPage={setPage} onSize={setPageSize} unit="purchases" />

      {open && (
        <Modal
          title={form.id ? 'Edit purchase' : 'Add a purchase'}
          onClose={close}
          footer={
            <>
              <Btn onClick={close}>Cancel</Btn>
              <Btn primary disabled={locked || bir.saving || !form.transactionDate || !hasAmount || needsSpecify} onClick={submit}>
                <Save size={14} /> {form.id ? 'Update' : 'Add purchase'}
              </Btn>
            </>
          }
        >
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6b7280' }}>
            Enter the VATable amount (VAT-exclusive) and the VAT amount, or enter only Exempt Sales for a supplier with no VAT. The VAT amount is computed at 12% of the VATable amount when left blank. Capital goods above PHP 1,000,000 net have their input VAT deferred automatically.
          </p>
          <div style={s.grid}>
            <Field label="Invoice Date"><DateInput style={{ ...s.input, paddingRight: 30 }} value={form.transactionDate} onChange={(e) => set('transactionDate')(e.target.value)} /></Field>
            <Field label="Supplier TIN"><Text value={form.supplierTin} onChange={set('supplierTin')} /></Field>
            <Field label="Branch Code"><Text placeholder="e.g. 00535" value={form.branchCode} onChange={set('branchCode')} /></Field>
            <Field label="Supplier Name"><Text value={form.supplierName} onChange={set('supplierName')} /></Field>
            <Field label="Supplier Address"><Text value={form.supplierAddress} onChange={set('supplierAddress')} /></Field>
            <Field label="Invoice No."><Text value={form.invoiceNumber} onChange={set('invoiceNumber')} /></Field>
            <Field label="Classification (Goods / Services)"><Pick options={PURCHASE_CATEGORIES} value={form.category} onChange={set('category')} /></Field>
            {form.category === 'OTHER' && (
              <Field label="Specify classification">
                <Text placeholder="e.g. Office supplies" value={form.otherSpecify} onChange={set('otherSpecify')} />
              </Field>
            )}
            <Field label={isSvcForm ? 'VATable Amount (services, VAT-exclusive)' : 'VATable Amount (goods, VAT-exclusive)'}>
              <Num value={form.netAmount} onChange={set('netAmount')} />
            </Field>
            <Field label="VAT Amount (blank = 12% computed)"><Num value={form.inputVat} onChange={set('inputVat')} disabled={noVatForm} /></Field>
            <Field label="Exempt Sales"><Num value={form.exemptAmount} onChange={set('exemptAmount')} /></Field>
            <Field label="Total Amount (computed)">
              <Text disabled value={plain(totalPreview) || '0.00'} onChange={() => {}} />
            </Field>
          </div>
          <label style={{ display: 'block', marginTop: 12, fontSize: 13 }}>
            <input type="checkbox" checked={!!form.claimable} onChange={(e) => set('claimable')(e.target.checked)} /> Include in this quarter's return (claim the input VAT)
          </label>
        </Modal>
      )}
    </div>
  );
};

export default PurchasesTab;