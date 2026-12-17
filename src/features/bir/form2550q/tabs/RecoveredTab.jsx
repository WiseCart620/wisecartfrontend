import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Download, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { api } from '../../../../services/api';
import { downloadRecoveredSchedule } from '../exports/bir2550qRecoveredSchedule';
import Pagination from '../bir2550qPagination';
import { s, Field, Btn, Text, Num, Modal, useFilters, inRange, includesText, qInfo, money, today, n } from '../bir2550qShared';
import DateInput from '../../../../shared/components/DateInput';

const emptyRecovered = () => ({ dateCollected: today(), clientName: '', invoiceNumber: '', invoiceDate: '', amountCollected: null, recoveredAmount: null, totalSales: null, withholdingTax: null, rebates: null, remarks: '' });
const recoveredFilters = { q: '', from: '', to: '' };
const recBase = (a) => n(a) / 1.12;
const recVat = (a) => (n(a) * 12) / 112;
const recAmount = (r) => (r.recoveredAmount !== null && r.recoveredAmount !== undefined && r.recoveredAmount !== '' && n(r.recoveredAmount) !== 0 ? n(r.recoveredAmount) : n(r.amountCollected));
const NF = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmt = (v) => NF.format(n(v));

const REC_CSS = `
  .rec-root { display: flex; flex-direction: column; height: 100%; min-height: 0; }
  .rec-bar { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; padding: 4px 0 6px; overflow-x: auto; flex-shrink: 0; white-space: nowrap; }
  .rec-bar label { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #6b7280; }
  .rec-search { flex: 1 1 160px; min-width: 120px; }
  .rec-note { font-size: 11px; color: #6b7280; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding-bottom: 4px; flex-shrink: 0; }
  .rec-card { flex: 1; min-height: 0; overflow: auto; border: 1px solid #e5e7eb; border-radius: 8px; background: #fff; }
  .rec-table { width: 100%; min-width: 1250px; border-collapse: separate; border-spacing: 0; table-layout: fixed; font-size: 12px; }
  .rec-table th, .rec-table td { padding: 4px 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; border-bottom: 1px solid #f3f4f6; vertical-align: middle; }
  .rec-table th { position: sticky; top: 0; z-index: 3; background: #f9fafb; font-size: 11px; font-weight: 600; color: #374151; white-space: normal; line-height: 1.2; text-align: left; border-bottom: 1px solid #e5e7eb; }
  .rec-table .n { text-align: right; font-variant-numeric: tabular-nums; }
  .rec-table th.n { text-align: right; }
  .rec-table tr.band td { background: #f3f4f6; font-weight: 700; }
  .rec-table tfoot td { position: sticky; bottom: 0; z-index: 3; background: #f9fafb; font-weight: 600; border-top: 1px solid #e5e7eb; border-bottom: none; }
`;

const CollectionsCell = ({ items, total, vat, base, locked, onEdit, onDelete }) => {
  const [hover, setHover] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const btnRef = useRef(null);
  const boxRef = useRef(null);
  const W = 360;
  const show = hover || pinned;
  const sorted = [...items].sort((a, b) =>
    String(a.dateCollected || '').localeCompare(String(b.dateCollected || '')) || (a.id - b.id));

  const place = () => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(r.right - W, window.innerWidth - W - 8));
    const below = r.bottom + 6;
    const top = below + 320 > window.innerHeight ? Math.max(8, r.top - 6 - 320) : below;
    setPos({ top, left });
  };

  useEffect(() => {
    if (!pinned) return undefined;
    const out = (e) => {
      if (boxRef.current && boxRef.current.contains(e.target)) return;
      if (btnRef.current && btnRef.current.contains(e.target)) return;
      setPinned(false);
    };
    const esc = (e) => e.key === 'Escape' && setPinned(false);
    document.addEventListener('mousedown', out);
    window.addEventListener('keydown', esc);
    window.addEventListener('resize', place);
    return () => {
      document.removeEventListener('mousedown', out);
      window.removeEventListener('keydown', esc);
      window.removeEventListener('resize', place);
    };
  }, [pinned]); // eslint-disable-line react-hooks/exhaustive-deps

  const label = { fontSize: 10, fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase', color: '#6b7280' };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onMouseEnter={() => { place(); setHover(true); }}
        onMouseLeave={() => setHover(false)}
        onClick={() => { place(); setPinned((p) => !p); }}
        title="Click to pin the breakdown"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: 'none', border: 'none', padding: 0, cursor: 'pointer', font: 'inherit', color: 'inherit', fontVariantNumeric: 'tabular-nums' }}
      >
        <span style={{ borderBottom: '1px dashed #9ca3af' }}>{fmt(total)}</span>
        <span style={{ fontSize: 10, color: '#6b7280', background: '#f3f4f6', borderRadius: 999, padding: '0 5px' }}>{items.length}</span>
        <ChevronDown size={11} style={{ transition: 'transform .15s', transform: pinned ? 'rotate(180deg)' : 'none' }} />
      </button>

      {show && (
        <div
          ref={boxRef}
          style={{
            position: 'fixed', top: pos.top, left: pos.left, width: W, zIndex: 9999,
            background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12,
            boxShadow: '0 12px 32px rgba(0,0,0,0.16)', overflow: 'hidden',
            pointerEvents: pinned ? 'auto' : 'none', textAlign: 'left', whiteSpace: 'normal',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', borderBottom: '1px solid #f3f4f6' }}>
            <span style={label}>Collections ({items.length})</span>
            <span style={{ ...label, color: pinned ? '#ea580c' : '#9ca3af' }}>{pinned ? 'Pinned' : 'Click to pin'}</span>
          </div>

          <div style={{ maxHeight: 220, overflowY: 'auto' }}>
            {sorted.map((x, i) => {
              const neg = n(x.amountCollected) < 0;
              return (
                <div key={x.id} style={{ display: 'grid', gridTemplateColumns: '22px 1fr auto auto', gap: 10, alignItems: 'center', padding: '8px 14px', borderBottom: i < sorted.length - 1 ? '1px solid #f9fafb' : 'none' }}>
                  <span style={{ width: 20, height: 20, borderRadius: 999, background: neg ? '#fef2f2' : '#fff7ed', color: neg ? '#dc2626' : '#c2410c', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                  <div>
                    <div style={{ fontSize: 12, color: '#374151' }}>{x.dateCollected}</div>
                    <div style={{ fontSize: 10, color: neg ? '#dc2626' : '#6b7280' }}>{neg ? 'Reversal' : 'Payment'}{x.remarks ? ` · ${x.remarks}` : ''}</div>
                  </div>
                  <span style={{ fontSize: 12, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: neg ? '#dc2626' : '#047857' }}>{money(x.amountCollected)}</span>
                  <span style={{ display: 'inline-flex', gap: 4, visibility: pinned ? 'visible' : 'hidden' }}>
                    <Btn style={{ padding: '2px 4px' }} disabled={locked} onClick={() => { setPinned(false); onEdit(x); }}><Pencil size={11} /></Btn>
                    <Btn style={{ padding: '2px 4px' }} disabled={locked} onClick={() => onDelete(x)}><Trash2 size={11} /></Btn>
                  </span>
                </div>
              );
            })}
          </div>

          <div style={{ padding: '10px 14px', background: '#f9fafb', borderTop: '1px solid #e5e7eb', display: 'grid', gap: 4, fontSize: 12 }}>
            {[
              ['Net collected', total, true],
              ['Vatable sales on recovered', base, false],
              ['Output VAT on recovered', vat, false],
            ].map(([k, v, bold]) => (
              <div key={k} style={{ display: 'flex', justifyContent: 'space-between', fontWeight: bold ? 700 : 400, color: bold ? '#111827' : '#4b5563' }}>
                <span>{k}</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{money(v)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
};

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const has = (v) => v !== null && v !== undefined && v !== '';
// [label, width %, right-aligned]
const COLS = [
  ['Month', 5, false], ['Client', 11, false], ['Invoice date', 6.5, false], ['Invoice #', 5, false],
  ['Total sales', 6.5, true], ['Vatable sales', 6.5, true], ['Output VAT', 6, true], ['Withholding tax', 5.5, true],
  ['Accounts receivable', 6.5, true], ['CLP 1%', 3, true], ['Amount to be collected', 6.5, true], ['Rebates (deductions)', 5, true],
  ['Amount collected', 8, true], ['Date collected', 6.5, false], ['Output VAT on recovered', 6, true], ['Vatable sales on recovered', 6.5, true],
];

const RecoveredTab = ({ data, bir }) => {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyRecovered());
  const { f, set: setFilter, reset, active } = useFilters(recoveredFilters);
  const locked = data.locked;
  const set = (k) => (v) => setForm((x) => ({ ...x, [k]: v }));
  const close = useCallback(() => setOpen(false), []);

  const [found, setFound] = useState([]);
  const [looked, setLooked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const unwrap = (r) => {
    let x = r && r.data !== undefined ? r.data : r;
    if (x && x.success === true && x.data !== undefined) x = x.data;
    return Array.isArray(x) ? x : [];
  };
  const toForm = (x) => ({
    ...emptyRecovered(),
    clientName: x.clientName || '',
    invoiceNumber: x.invoiceNumber || '',
    invoiceDate: x.invoiceDate || '',
    totalSales: x.totalSales,
    withholdingTax: x.withholdingTax,
    amountCollected: x.amountCollected,
    recoveredAmount: x.recoveredAmount,
    dateCollected: x.dateCollected || today(),
    remarks: x.reversal ? `Reversal via DV ${x.reference || ''}` : (x.reference ? `DV ${x.reference}` : ''),
  });
  const toSave = (x) => ({ ...toForm(x), invoiceDate: x.invoiceDate || null });

  const lookup = async () => {
    const no = (form.invoiceNumber || '').trim();
    if (!no || form.id) return;
    try {
      const list = unwrap(await api.get(`/bir/2550q/recovered/lookup?invoiceNumber=${encodeURIComponent(no)}`));
      setFound(list);
      setLooked(true);
      if (list.length) setForm(toForm(list[0]));
    } catch { setFound([]); setLooked(true); }
  };
  const addAll = async () => {
    setBusy(true);
    for (const x of found) await bir.saveRecovered(toSave(x));
    setBusy(false);
    setOpen(false);
  };
  const [yr, setYr] = useState(bir.year);
  const [qt, setQt] = useState(bir.quarter);
  const [list, setList] = useState([]);
  const yearOpts = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 5 + i);
  const scopeQs = () => (yr === 'ALL' ? '' : `?year=${yr}${qt === 'ALL' ? '' : `&quarter=${qt}`}`);

  useEffect(() => { setYr(bir.year); setQt(bir.quarter); }, [bir.year, bir.quarter]);

  useEffect(() => {
    let alive = true;
    api.get(`/bir/2550q/recovered/all${scopeQs()}`)
      .then((r) => { if (alive) setList(unwrap(r)); })
      .catch(() => { if (alive) setList([]); });
    return () => { alive = false; };
  }, [yr, qt, data]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setPage(1); }, [f.q, f.from, f.to, yr, qt, pageSize]);

  const openNew = () => { setForm(emptyRecovered()); setFound([]); setLooked(false); setOpen(true); };
  const openEdit = (r) => { setForm({ ...r, invoiceDate: r.invoiceDate || '' }); setFound([]); setLooked(false); setOpen(true); };
  const formValid = !!form.dateCollected && recAmount(form) !== 0;
  const submit = async () => {
    if (!formValid) return;
    const ok = await bir.saveRecovered({ ...form, invoiceDate: form.invoiceDate || null });
    if (ok) setOpen(false);
  };

  const rows = useMemo(() => list.filter((r) =>
    inRange(r.dateCollected, f.from, f.to) &&
    includesText(f.q, r.clientName, r.invoiceNumber, r.remarks)),
  [list, f]);

  const fye = data.fiscalYearEndMonth || 12;
  const groupByQuarter = yr === 'ALL' || qt === 'ALL';

  const groups = useMemo(() => {
    const map = new Map();
    const out = [];
    rows.forEach((r) => {
      const no = (r.invoiceNumber || '').trim();
      const qi = groupByQuarter ? qInfo(r.dateCollected, fye) : null;
      const base = no ? `${(r.clientName || '').trim().toLowerCase()}|${no}` : `id:${r.id}`;
      const key = (qi ? `${qi.key}|` : '') + base;
      let g = map.get(key);
      if (!g) { g = { first: r, items: [], _q: qi }; map.set(key, g); out.push(g); }
      g.items.push(r);
    });
    out.sort((a, b) =>
      (a._q && b._q ? b._q.key.localeCompare(a._q.key) : 0) ||
      String(a.first.invoiceDate || '9999').localeCompare(String(b.first.invoiceDate || '9999')) ||
      String(a.first.invoiceNumber || '').localeCompare(String(b.first.invoiceNumber || '')));
    return out.map((g) => {
      const inv = g.items.find((x) => has(x.totalSales)) || g.first;
      const d = g.first.invoiceDate || '';
      const hasTotal = has(inv.totalSales);
      const total = hasTotal ? n(inv.totalSales) : 0;
      const vatable = total / 1.12;
      const wht = has(inv.withholdingTax) ? n(inv.withholdingTax) : vatable * 0.01;
      const ar = total - wht;
      const rec = g.items.reduce((a, x) => a + recAmount(x), 0);
      return {
        ...g,
        month: d ? `${MON[Number(d.slice(5, 7)) - 1]}-${d.slice(2, 4)}` : '',
        hasTotal, total, vatable, outVat: vatable * 0.12, wht, ar, clp: 0, atbc: ar, rebate: n(inv.rebates),
        collected: g.items.reduce((a, x) => a + n(x.amountCollected), 0),
        recVat: recVat(rec), recBase: recBase(rec),
      };
    });
  }, [rows, groupByQuarter, fye]);

  const qSums = useMemo(() => {
    const out = {};
    groups.forEach((g) => {
      if (!g._q) return;
      const t = out[g._q.label] || (out[g._q.label] = { collected: 0, recVat: 0, recBase: 0, count: 0 });
      t.count += g.items.length; t.collected += g.collected; t.recVat += g.recVat; t.recBase += g.recBase;
    });
    return out;
  }, [groups]);

  const gsum = (k) => groups.reduce((a, g) => a + (k === 'collected' || k.startsWith('rec') || g.hasTotal ? g[k] : 0), 0);

  const pageCount = Math.max(1, Math.ceil(groups.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageGroups = groups.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="rec-root">
      <style>{REC_CSS}</style>

      <div className="rec-bar">
        <input className="bir-in rec-search" placeholder="Search client, invoice #, remarks" value={f.q} onChange={(e) => setFilter('q')(e.target.value)} />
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
        <label>From <DateInput className="bir-in" value={f.from} onChange={(e) => setFilter('from')(e.target.value)} /></label>
        <label>To <DateInput className="bir-in" value={f.to} onChange={(e) => setFilter('to')(e.target.value)} /></label>
        {active && <Btn style={{ padding: '4px 8px', fontSize: 12 }} onClick={reset}><X size={13} /> Clear</Btn>}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 6, flexShrink: 0 }}>
          <Btn style={{ padding: '4px 10px', fontSize: 12, whiteSpace: 'nowrap' }} disabled={!(data.recoveredReceivables || []).length}
            onClick={() => downloadRecoveredSchedule({ rows: data.recoveredReceivables || [], companyName: data.taxpayer?.registeredName, periodStart: data.periodStart, periodEnd: data.periodEnd, year: bir.year, quarter: bir.quarter })}>
            <Download size={13} /> Download schedule
          </Btn>
          <Btn primary style={{ padding: '4px 10px', fontSize: 12, whiteSpace: 'nowrap' }} disabled={locked} onClick={openNew}><Plus size={13} /> Add recovered receivable</Btn>
        </div>
      </div>

      <div className="rec-note" title="Receivables from earlier quarters that were collected in this quarter. Output VAT on recovered = net amount recovered x 12/112. A negative amount reverses a payment. CLP 1% is not stored yet, so it shows as a dash.">
        Receivables from earlier quarters collected in this period. Output VAT on recovered = net recovered x 12/112. Negative amount = reversal. Amounts in PHP.
      </div>

      <div className="rec-card bir-wrap">
        <table className="rec-table">
          <colgroup>{COLS.map(([h, w]) => <col key={h} style={{ width: `${w}%` }} />)}</colgroup>
          <thead>
            <tr>{COLS.map(([h, , r]) => <th key={h} title={h} className={r ? 'n' : ''}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {groups.length === 0 && (
              <tr><td colSpan={COLS.length}>No recovered receivables for this quarter.</td></tr>
            )}
            {pageGroups.map((g, gi) => {
              const nz = (v) => (g.hasTotal && Math.abs(v) > 0.004 ? fmt(v) : '');
              const lastDate = g.items.reduce((m, x) => (String(x.dateCollected || '') > m ? String(x.dateCollected) : m), '');
              const showBand = g._q && (gi === 0 || pageGroups[gi - 1]._q.label !== g._q.label);
              return (
                <React.Fragment key={`g${safePage}-${gi}`}>
                  {showBand && (
                    <tr className="band">
                      <td colSpan={12}>{g._q.label}</td>
                      <td className="n">{fmt(qSums[g._q.label].collected)}</td>
                      <td />
                      <td className="n">{fmt(qSums[g._q.label].recVat)}</td>
                      <td className="n">{fmt(qSums[g._q.label].recBase)}</td>
                    </tr>
                  )}
                  <tr>
                    <td>{g.month}</td>
                    <td title={g.first.clientName}>{g.first.clientName}</td>
                    <td>{g.first.invoiceDate}</td>
                    <td title={g.first.invoiceNumber}>{g.first.invoiceNumber}</td>
                    <td className="n">{nz(g.total)}</td>
                    <td className="n">{nz(g.vatable)}</td>
                    <td className="n">{nz(g.outVat)}</td>
                    <td className="n">{nz(g.wht)}</td>
                    <td className="n">{nz(g.ar)}</td>
                    <td className="n">{g.hasTotal ? '-' : ''}</td>
                    <td className="n">{nz(g.atbc)}</td>
                    <td className="n">{nz(g.rebate)}</td>
                    <td className="n" style={{ overflow: 'visible' }}>
                      <CollectionsCell
                        items={g.items}
                        total={g.collected}
                        vat={g.recVat}
                        base={g.recBase}
                        locked={locked}
                        onEdit={openEdit}
                        onDelete={(x) => window.confirm('Delete this entry?') && bir.deleteRecovered(x.id)}
                      />
                    </td>
                    <td>{lastDate}{g.items.length > 1 ? <span style={{ fontSize: 10, color: '#6b7280' }}> (latest)</span> : null}</td>
                    <td className="n">{fmt(g.recVat)}</td>
                    <td className="n">{fmt(g.recBase)}</td>
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
          {groups.length > 0 && (
            <tfoot>
              <tr>
                <td colSpan={4}>Total (all {groups.length} invoices)</td>
                {['total', 'vatable', 'outVat', 'wht', 'ar'].map((k) => <td key={k} className="n">{fmt(gsum(k))}</td>)}
                <td />
                <td className="n">{fmt(gsum('atbc'))}</td>
                <td className="n">{fmt(gsum('rebate'))}</td>
                <td className="n">{fmt(gsum('collected'))}</td>
                <td />
                <td className="n">{fmt(gsum('recVat'))}</td>
                <td className="n">{fmt(gsum('recBase'))}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      <Pagination page={safePage} pageSize={pageSize} total={groups.length} onPage={setPage} onSize={setPageSize} unit={`invoices (${rows.length} of ${list.length} entries)`} />

      {open && (
        <Modal
          title={form.id ? 'Edit recovered receivable' : 'Add a recovered receivable'}
          onClose={close}
          footer={
            <>
              <Btn onClick={close}>Cancel</Btn>
              <Btn primary disabled={locked || bir.saving || !formValid} onClick={submit}>
                <Save size={14} /> {form.id ? 'Update' : 'Add'}
              </Btn>
            </>
          }
        >
          <p style={{ margin: '0 0 12px', fontSize: 12, color: '#6b7280' }}>
            Amount recovered is the VAT-inclusive sales amount the output VAT is based on (usually the full invoice amount, not the cash received). Leave it blank to use the amount collected.
          </p>
          <div style={s.grid}>
            <Field label="Date collected"><DateInput style={{ ...s.input, paddingRight: 30 }} value={form.dateCollected} onChange={(e) => set('dateCollected')(e.target.value)} /></Field>
            <Field label="Client"><Text value={form.clientName} onChange={set('clientName')} /></Field>
            <Field label="Invoice # (type it to auto-fill)"><input style={s.input} value={form.invoiceNumber ?? ''} onChange={(e) => set('invoiceNumber')(e.target.value)} onBlur={lookup} /></Field>
            <Field label="Invoice date (optional)"><DateInput style={{ ...s.input, paddingRight: 30 }} value={form.invoiceDate} onChange={(e) => set('invoiceDate')(e.target.value)} /></Field>
            <Field label="Amount collected (cash received)"><Num value={form.amountCollected} onChange={set('amountCollected')} /></Field>
            <Field label="Amount recovered (VAT-inclusive)"><Num value={form.recoveredAmount} onChange={set('recoveredAmount')} /></Field>
            <Field label="Invoice total sales (VAT-inclusive)"><Num value={form.totalSales} onChange={set('totalSales')} /></Field>
            <Field label="Withholding tax (blank = 1% of vatable)"><Num value={form.withholdingTax} onChange={set('withholdingTax')} /></Field>
            <Field label="Rebates (deductions)"><Num value={form.rebates} onChange={set('rebates')} /></Field>
          </div>
          {looked && found.length === 0 && (
            <div style={{ fontSize: 12, color: '#b45309', margin: '8px 0' }}>No payment posted for this invoice in the Sales Journal.</div>
          )}
          {found.length > 1 && (
            <div style={{ fontSize: 12, margin: '8px 0' }}>
              {found.length} payments/reversals found for this invoice.{' '}
              <Btn disabled={busy || locked} onClick={addAll}>Add all {found.length}</Btn>
            </div>
          )}
          <Field label="Remarks"><Text value={form.remarks} onChange={set('remarks')} /></Field>
        </Modal>
      )}
    </div>
  );
};

export default RecoveredTab;