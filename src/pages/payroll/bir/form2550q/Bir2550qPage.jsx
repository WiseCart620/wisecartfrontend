import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import useBir2550q from './useBir2550q';
import useBir2550qTabs from './useBir2550qTabs';
import { api } from '../../../../services/api';
import { downloadFullReturn } from './exports/bir2550qFullExport';
import { Btn, money } from './bir2550qShared';
import SalesTab from './tabs/SalesTab';
import PurchasesTab from './tabs/PurchasesTab';
import RecoveredTab from './tabs/RecoveredTab';
import FilingTab, { FilingSummary } from './tabs/FilingTab';

const PAGE_CSS = `
  .bir-page { font-size: 13px; }
  .bir-head { display: flex; align-items: flex-end; justify-content: space-between; gap: 12px; flex-wrap: wrap; border-bottom: 1px solid #e5e7eb; flex-shrink: 0; }
  .bir-head h2 { margin: 0; font-size: 17px; font-weight: 600; line-height: 1.25; color: #111827; }
  .bir-head p { margin: 0; font-size: 11px; color: #6b7280; }
  .bir-tabs { display: flex; gap: 4px; overflow-x: auto; overflow-y: hidden; margin-bottom: -1px; max-width: 100%; }
  .bir-tabs button { padding: 4px 10px 8px; font-size: 13px; font-weight: 500; background: none; border: none; border-bottom: 2px solid transparent; color: #6b7280; white-space: nowrap; cursor: pointer; }
  .bir-tabs button:hover { color: #1f2937; }
  .bir-tabs button.on { color: #c2410c; border-bottom-color: #ea580c; }
  .bir-bar { display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; padding: 6px 0 4px; overflow-x: auto; flex-shrink: 0; white-space: nowrap; }
  .bir-bar label.f { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: #6b7280; }
  .bir-in { height: 28px; font-size: 12px; border: 1px solid #d1d5db; border-radius: 6px; padding: 0 6px; background: #fff; color: #111827; }
  .bir-kpis { display: flex; flex-wrap: nowrap; gap: 8px; overflow-x: auto; padding-bottom: 6px; flex-shrink: 0; }
  .bir-kpi { border: 1px solid #e5e7eb; border-radius: 8px; padding: 2px 10px; white-space: nowrap; display: flex; align-items: baseline; gap: 6px; }
  .bir-kpi span { font-size: 11px; color: #6b7280; }
  .bir-kpi b { font-size: 13px; font-weight: 600; }
  .bir-btn, .bir-btn:hover, .bir-btn:focus, .bir-btn:focus-visible, .bir-btn:active { border-color: #d1d5db !important; outline: none !important; box-shadow: none !important; }
  .bir-btn.bir-primary, .bir-btn.bir-primary:hover, .bir-btn.bir-primary:focus, .bir-btn.bir-primary:focus-visible, .bir-btn.bir-primary:active { border-color: #ea580c !important; }
  .bir-wrap { container-type: inline-size; }
  .bir-table { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .bir-table th, .bir-table td { white-space: normal; overflow-wrap: anywhere; word-break: break-word; }
  .bir-table th[style*="text-align: right"], .bir-table td[style*="text-align: right"] { overflow: hidden; text-overflow: ellipsis; }
  @container (max-width: 1100px) {
    .bir-table th, .bir-table td { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; overflow-wrap: normal; word-break: normal; }
  }
  .bir-table .clamp3 { white-space: normal; overflow-wrap: anywhere; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; }
  .bir-table select:disabled { color: inherit; text-decoration: none; cursor: default; }
  .bir-table select option { color: #111827; }
  .bir-page table tbody tr { cursor: pointer; }
  .bir-page table tbody tr:not(.bir-sel):hover > td { background-color: #fff7ed !important; }
  .bir-page table tbody tr.bir-sel > td { background-color: #fed7aa !important; }
`;

// BIR Form 2550Q: quarterly VAT return. One file per tab in ./tabs.
export default function Bir2550qPage({ companyId }) {
  const bir = useBir2550q(companyId);
  const { tab, setTab, tabs } = useBir2550qTabs();
  const [yv, setYv] = useState(bir.year);
  const [qv, setQv] = useState(bir.quarter);
  const [agg, setAgg] = useState(null);
  const [aggLoading, setAggLoading] = useState(false);
  const [syncTick, setSyncTick] = useState(0);
  const aggMode = yv === 'ALL' || qv === 'ALL';
  useEffect(() => { if (!aggMode) { setYv(bir.year); setQv(bir.quarter); } }, [bir.year, bir.quarter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!aggMode) { setAgg(null); return undefined; }
    let alive = true;
    setAggLoading(true);
    const qs = new URLSearchParams();
    if (yv !== 'ALL') qs.set('year', yv);
    if (qv !== 'ALL') qs.set('quarter', qv);
    qs.set('amended', bir.amended ? 'true' : 'false');
    if (companyId) qs.set('companyId', companyId);
    api.get(`/bir/2550q/aggregate?${qs.toString()}`)
      .then((r) => {
        let x = r && r.data !== undefined ? r.data : r;
        if (x && x.success === true && x.data !== undefined) x = x.data;
        if (alive) setAgg(x && x.lines ? x : null);
      })
      .catch(() => { if (alive) setAgg(null); })
      .finally(() => { if (alive) setAggLoading(false); });
    return () => { alive = false; };
  }, [aggMode, yv, qv, bir.amended, companyId, syncTick]);
  // Keep Recovered receivables in step with the Sales Journal (adds new payments, removes deleted/edited ones).
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const qs = yv === 'ALL' ? '' : `?year=${yv}${qv === 'ALL' ? '' : `&quarter=${qv}`}`;
        const r = await api.post(`/bir/2550q/recovered/sync${qs}`, {});
        const changed = Number(r?.data?.data ?? r?.data ?? 0) || 0;
        if (alive && changed > 0) {
          bir.reload();
          setSyncTick((t) => t + 1);
        }
      } catch { /* the page still loads with what is saved */ }
    })();
    return () => { alive = false; };
  }, [yv, qv]); // eslint-disable-line react-hooks/exhaustive-deps
  // combined view is read-only: tabs get locked=true, the Excel export gets the real value
  const data = useMemo(() => (aggMode ? (agg ? { ...agg, locked: true } : null) : bir.data), [aggMode, agg, bir.data]);
  const view = { ...bir, year: yv, quarter: qv, loading: aggMode ? aggLoading : bir.loading };
  const years = Array.from({ length: 7 }, (_, i) => new Date().getFullYear() - 5 + i);
  const pickRow = (e) => {
    if (!e.target.closest || e.target.closest('input, select, button, textarea')) return;
    const tr = e.target.closest('tbody tr');
    if (!tr) return;
    const table = tr.closest('table');
    if (table) table.querySelectorAll('tr.bir-sel').forEach((x) => x.classList.remove('bir-sel'));
    tr.classList.add('bir-sel');
  };

  return (
    <div className="bir-page" onClick={pickRow}
      style={{ height: '100%', width: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: '8px 12px 0', boxSizing: 'border-box', background: '#fff' }}>
      <style>{PAGE_CSS}</style>

      <div className="bir-head">
        <div style={{ minWidth: 0, paddingBottom: 6 }}>
          <h2>BIR Form 2550Q: Quarterly VAT Return</h2>
          <p>Sales come from your invoice journals. Everything else is entered here.</p>
        </div>
        <div className="bir-tabs">
          {tabs.map((t) => (
            <button key={t.id} type="button" className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
      </div>

      <div className="bir-bar">
        <label className="f">Year
          <select className="bir-in" value={yv} onChange={(e) => { const v = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); setYv(v); if (v !== 'ALL') bir.setYear(v); }}>
            <option value="ALL">All years</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </label>
        <label className="f">Quarter
          <select className="bir-in" value={qv} onChange={(e) => { const v = e.target.value === 'ALL' ? 'ALL' : Number(e.target.value); setQv(v); if (v !== 'ALL') bir.setQuarter(v); }}>
            <option value="ALL">All quarters</option>
            {[1, 2, 3, 4].map((q) => <option key={q} value={q}>Q{q}</option>)}
          </select>
        </label>
        <label className="f" style={{ color: '#374151' }}>
          <input type="checkbox" checked={bir.amended} onChange={(e) => bir.setAmended(e.target.checked)} /> Amended return
        </label>
        <Btn primary style={{ padding: '4px 10px', fontSize: 12, whiteSpace: 'nowrap' }} disabled={!(aggMode ? agg : data)}
          onClick={() => downloadFullReturn(aggMode ? agg : data, { year: yv, quarter: qv, overview: bir.overview })}>
          <Download size={13} /> Download Excel (all tabs)
        </Btn>
        {data && (
          <div style={{ marginLeft: 'auto', fontSize: 12, textAlign: 'right', color: '#374151' }}>
            {data.periodStart} to {data.periodEnd} · {aggMode ? 'Combined view, read-only' : `Due ${data.dueDate}`}
            {!aggMode && data.locked && <span style={{ color: '#047857' }}> (filed)</span>}
          </div>
        )}
      </div>

      {data && (
        <div className="bir-kpis">
          {[
            ['Output tax', data.totalOutputTax],
            ['Allowable input tax', data.totalAllowableInputTax],
            ['Net VAT payable', data.netVatPayable],
            ['Total amount payable', data.totalAmountPayable],
          ].map(([label, v]) => (
            <div key={label} className="bir-kpi"><span>{label}</span><b>{money(v)}</b></div>
          ))}
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: tab === 'recovered' ? 'hidden' : 'auto', paddingBottom: 8 }}>
        {!data ? (
          <div>{view.loading ? 'Loading...' : 'No data.'}</div>
        ) : (
          <>
            {tab === 'sales' && <SalesTab data={data} bir={view} />}
            {tab === 'purchases' && <PurchasesTab data={data} bir={view} />}
            {tab === 'recovered' && <RecoveredTab data={data} bir={view} />}
            {tab === 'filing' && (<><FilingSummary data={data} bir={view} />{!aggMode && <FilingTab data={data} bir={view} />}</>)}
          </>
        )}
      </div>
    </div>
  );
}