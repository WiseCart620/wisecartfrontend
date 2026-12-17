import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { api } from '../../../../services/api';
import Pagination from '../bir2550qPagination';
import { TABLE_CSS, Sel, NF } from '../bir2550qTable';
import { s, Field, Btn, Text, Num, Pick, Modal, useFilters, inRange, includesText, qInfo, today, n, SALE_CLASSES } from '../bir2550qShared';
import DateInput from '../../../../shared/components/DateInput';

const emptySale = () => ({ saleDate: today(), invoiceNumber: '', customerName: '', customerTin: '', customerAddress: '', classification: 'ZERO_RATED', salesAmount: '', outputVat: null, remarks: '' });
const saleFilters = { q: '', cls: 'ALL', source: 'ALL', from: '', to: '', sort: 'customer', showExcluded: true };
const custKey = (r) => (r.customerName || '').trim().toLowerCase();
const invoiceAmount = (r) => n(r.salesAmount) + n(r.outputVat);
const fmt = (v) => NF.format(n(v));

// [label, width %, right-aligned]
const COLS = [
  ['Date', 6, false], ['Invoice #', 5.5, false], ['Sold to', 13, false], ['Address', 12, false], ['TIN', 7, false],
  ['Source', 4.5, false], ['Classification', 9.5, false], ['Sales amount', 7.5, true], ['Output VAT', 6.5, true],
  ['Invoice amount', 7.5, true], ['Total invoice amount', 7.5, true], ['Exclude', 3.5, false], ['12% VAT', 7, false], ['', 3, false],
];

const SalesTab = ({ data, bir }) => {
  const [yr, setYr] = useState(bir.year);
  const [qt, setQt] = useState(bir.quarter);
  const [all, setAll] = useState(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const yearOpts = Array.from({ length: 12 }, (_, i) => new Date().getFullYear() - 8 + i);
  useEffect(() => { setYr(bir.year); setQt(bir.quarter); }, [bir.year, bir.quarter]);
  useEffect(() => {
    let alive = true;
    const qs = yr === 'ALL' ? '' : `?year=${yr}${qt === 'ALL' ? '' : `&quarter=${qt}`}`;
    api.get(`/bir/2550q/sales/all${qs}`)
      .then((r) => {
        let x = r && r.data !== undefined ? r.data : r;
        if (x && x.success === true && x.data !== undefined) x = x.data;
        if (alive) setAll(Array.isArray(x) ? x : null);
      })
      .catch(() => { if (alive) setAll(null); });
    return () => { alive = false; };
  }, [yr, qt, data]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptySale());
  const { f, set: setFilter, reset, active } = useFilters(saleFilters);
  const locked = data.locked;
  const set = (k) => (v) => setForm((x) => ({ ...x, [k]: v }));
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => { setPage(1); }, [f.q, f.cls, f.source, f.from, f.to, f.sort, f.showExcluded, yr, qt, pageSize]);

  const openModal = () => { setForm(emptySale()); setOpen(true); };
  const submit = async () => {
    if (!form.saleDate || !form.salesAmount) return;
    const ok = await bir.saveManualSale(form);
    if (ok) setOpen(false);
  };

  const fye = data.fiscalYearEndMonth || 12;
  const groupByQuarter = yr === 'ALL' || qt === 'ALL';

  const rows = useMemo(() => {
    const list = (all || data.sales || []).filter((r) =>
      inRange(r.date, f.from, f.to) &&
      (f.cls === 'ALL' || r.classification === f.cls) &&
      (f.source === 'ALL' || r.source === f.source) &&
      (f.showExcluded || !r.excluded) &&
      includesText(f.q, r.invoiceNumber, r.customerName, r.customerTin, r.customerAddress));
    list.sort((a, b) => {
      if (groupByQuarter) {
        const qc = qInfo(b.date, fye).key.localeCompare(qInfo(a.date, fye).key);
        if (qc !== 0) return qc;
      }
      if (f.sort === 'customer') {
        const c = (a.customerName || '').localeCompare(b.customerName || '');
        if (c !== 0) return c;
      }
      return String(a.date || '').localeCompare(String(b.date || ''));
    });
    const gk = (r) => (groupByQuarter ? `${qInfo(r.date, fye).key}|` : '') + custKey(r);
    const totals = {};
    list.forEach((r) => { if (!r.excluded) totals[gk(r)] = (totals[gk(r)] || 0) + invoiceAmount(r); });
    const seen = new Set();
    return list.map((r) => {
      const k = gk(r);
      const first = !seen.has(k);
      seen.add(k);
      return { ...r, _q: groupByQuarter ? qInfo(r.date, fye).label : null, _customerTotal: first ? totals[k] || 0 : null };
    });
  }, [data.sales, all, f, groupByQuarter, fye]);

  const qSums = useMemo(() => {
    const out = {};
    rows.forEach((r) => {
      if (!r._q) return;
      const g = out[r._q] || (out[r._q] = { sales: 0, vat: 0, inv: 0, count: 0 });
      g.count += 1;
      if (!r.excluded) { g.sales += n(r.salesAmount); g.vat += n(r.outputVat); g.inv += invoiceAmount(r); }
    });
    return out;
  }, [rows]);

  const sums = useMemo(() => rows.filter((r) => !r.excluded).reduce(
    (a, r) => ({ sales: a.sales + n(r.salesAmount), vat: a.vat + n(r.outputVat), inv: a.inv + invoiceAmount(r) }),
    { sales: 0, vat: 0, inv: 0 }), [rows]);

  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const override = (r, patch) =>
    bir.saveOverride({
      invoiceProfileId: r.refId,
      classification: (patch.classification ?? r.classification) === 'VATABLE_PRIVATE' ? null : (patch.classification ?? r.classification),
      excluded: patch.excluded ?? r.excluded,
      uncollected: false,
      remarks: r.remarks,
    });

  return (
    <div className="tb-root">
      <style>{TABLE_CSS}</style>

      <div className="tb-bar">
        <input className="bir-in tb-search" placeholder="Search invoice #, customer, TIN, address" value={f.q} onChange={(e) => setFilter('q')(e.target.value)} />
        <label>Class <Sel options={{ ALL: 'All', ...SALE_CLASSES }} value={f.cls} onChange={setFilter('cls')} /></label>
        <label>Source <Sel options={{ ALL: 'All', INVOICE: 'Journal', MANUAL: 'Manual' }} value={f.source} onChange={setFilter('source')} /></label>
        <label>From <DateInput className="bir-in" value={f.from} onChange={(e) => setFilter('from')(e.target.value)} /></label>
        <label>To <DateInput className="bir-in" value={f.to} onChange={(e) => setFilter('to')(e.target.value)} /></label>
        <label>Year
          <select className="bir-in" value={yr} onChange={(e) => setYr(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}>
            <option value="ALL">All years</option>
            {yearOpts.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label>Quarter
          <select className="bir-in" value={yr === 'ALL' ? 'ALL' : qt} disabled={yr === 'ALL'} onChange={(e) => setQt(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))}>
            <option value="ALL">All quarters</option>
            {[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}
          </select>
        </label>
        <label>Sort <Sel options={{ customer: 'Customer, then date', date: 'Date' }} value={f.sort} onChange={setFilter('sort')} /></label>
        <label style={{ color: '#374151' }}>
          <input type="checkbox" checked={f.showExcluded} onChange={(e) => setFilter('showExcluded')(e.target.checked)} /> Show excluded
        </label>
        {active && <Btn style={{ padding: '4px 8px', fontSize: 12 }} onClick={reset}><X size={13} /> Clear</Btn>}
        <div style={{ marginLeft: 'auto', flexShrink: 0 }}>
          <Btn primary style={{ padding: '4px 10px', fontSize: 12, whiteSpace: 'nowrap' }} disabled={locked} onClick={openModal}><Plus size={13} /> Add sale</Btn>
        </div>
      </div>

      <div className="tb-note">Showing {rows.length} of {(all || data.sales || []).length} sales. Totals cover all rows, not just this page. Excluded rows are left out of totals.</div>

      <div className="tb-card bir-wrap">
        <table className="tb-table" style={{ minWidth: 1500 }}>
          <colgroup>{COLS.map(([h, w], i) => <col key={i} style={{ width: `${w}%` }} />)}</colgroup>
          <thead>
            <tr>{COLS.map(([h, , r], i) => <th key={i} title={h} className={r ? 'n' : ''}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={COLS.length}>No sales match.</td></tr>
            )}
            {pageRows.map((r, idx) => {
              const prev = idx > 0 ? pageRows[idx - 1] : null;
              const newBand = r._q && (!prev || prev._q !== r._q);
              const sep = f.sort === 'customer' && prev && prev._q === r._q && custKey(prev) !== custKey(r);
              return (
                <React.Fragment key={`${r.source}-${r.refId}`}>
                  {newBand && (
                    <tr className="band">
                      <td colSpan={7}>{r._q}</td>
                      <td className="n">{fmt(qSums[r._q].sales)}</td>
                      <td className="n">{fmt(qSums[r._q].vat)}</td>
                      <td className="n">{fmt(qSums[r._q].inv)}</td>
                      <td colSpan={4} />
                    </tr>
                  )}
                  <tr className={`${r.excluded ? 'dim' : ''} ${sep ? 'sep' : ''}`}>
                    <td title={r.date}>{r.date}</td>
                    <td title={r.invoiceNumber}>{r.invoiceNumber}</td>
                    <td title={r.customerName}>{r.customerName}</td>
                    <td title={r.customerAddress}>{r.customerAddress}</td>
                    <td title={r.customerTin}>{r.customerTin}</td>
                    <td>{r.source === 'INVOICE' ? 'Journal' : 'Manual'}</td>
                    <td title={SALE_CLASSES[r.classification]}>
                      {r.source === 'INVOICE' ? (
                        <select disabled={locked} value={r.classification} onChange={(e) => override(r, { classification: e.target.value })}>
                          {Object.entries(SALE_CLASSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select>
                      ) : SALE_CLASSES[r.classification]}
                    </td>
                    <td className="n">{fmt(r.salesAmount)}</td>
                    <td className="n">{fmt(r.outputVat)}</td>
                    <td className="n">{fmt(invoiceAmount(r))}</td>
                    <td className="n" style={{ fontWeight: 600 }}>{r._customerTotal === null ? '' : fmt(r._customerTotal)}</td>
                    <td className="c">
                      {r.source === 'INVOICE' && (
                        <input type="checkbox" disabled={locked} checked={!!r.excluded} onChange={(e) => override(r, { excluded: e.target.checked })} />
                      )}
                    </td>
                    <td>
                      {r.source === 'INVOICE' && (
                        <span style={{ fontSize: 11, fontWeight: 600, color: r.uncollected ? '#b45309' : '#047857' }} title={r.collectedDate || ''}>
                          {r.uncollected ? '12% Uncollected' : '12% Collected'}
                        </span>
                      )}
                    </td>
                    <td>
                      {r.source === 'MANUAL' && (
                        <Btn style={{ padding: '2px 4px' }} disabled={locked} onClick={() => window.confirm('Delete this sale?') && bir.deleteManualSale(r.refId)}>
                          <Trash2 size={12} />
                        </Btn>
                      )}
                    </td>
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={7}>Total (all {rows.length} rows, excluded left out)</td>
                <td className="n">{fmt(sums.sales)}</td>
                <td className="n">{fmt(sums.vat)}</td>
                <td className="n">{fmt(sums.inv)}</td>
                <td colSpan={4} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <Pagination page={safePage} pageSize={pageSize} total={rows.length} onPage={setPage} onSize={setPageSize} unit="sales" />

      {open && (
        <Modal
          title="Add a sale"
          onClose={close}
          footer={
            <>
              <Btn onClick={close}>Cancel</Btn>
              <Btn primary disabled={locked || bir.saving || !form.saleDate || !form.salesAmount} onClick={submit}>
                <Plus size={14} /> Add sale
              </Btn>
            </>
          }
        >
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6b7280' }}>
            For zero-rated, exempt or government sales and one-offs that are not in the invoice journals. Output VAT is computed at 12% when left blank and the sale is vatable.
          </p>
          <div style={s.grid}>
            <Field label="Date"><DateInput style={{ ...s.input, paddingRight: 30 }} value={form.saleDate} onChange={(e) => set('saleDate')(e.target.value)} /></Field>
            <Field label="Invoice #"><Text value={form.invoiceNumber} onChange={set('invoiceNumber')} /></Field>
            <Field label="Sold to"><Text value={form.customerName} onChange={set('customerName')} /></Field>
            <Field label="TIN"><Text value={form.customerTin} onChange={set('customerTin')} /></Field>
            <Field label="Address"><Text value={form.customerAddress} onChange={set('customerAddress')} /></Field>
            <Field label="Classification"><Pick options={SALE_CLASSES} value={form.classification} onChange={set('classification')} /></Field>
            <Field label="Sales amount (VAT-exclusive)"><Num value={form.salesAmount} onChange={set('salesAmount')} /></Field>
            <Field label="Output VAT (optional)"><Num value={form.outputVat} onChange={set('outputVat')} /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default SalesTab;