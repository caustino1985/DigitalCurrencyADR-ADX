import React, { useEffect, useState, useCallback } from 'react';
import { Play, ShieldCheck, ArrowRight, Download, Search, FileCode2, X } from 'lucide-react';
import { fmtUsd } from '../lib/enterpriseEngine.ts';

interface SettlementItem {
  id: string;
  orderId: string;
  venue: string;
  symbol: string;
  cusip: string;
  isin: string | null;
  side: 'BUY' | 'SELL';
  qty: number;
  price: number;
  notional: number;
  haircut: number;
  cycle: string;
  stage: string;
  adapterStatus: string;
  externalOrderId: string | null;
  fixMessage: string;
  iso20022Pacs008: string;
  iso20022Sese023: string;
  hmacSignature: string;
  updatedAt: string;
}

interface FilingPacket {
  jurisdiction: string;
  form: string;
  authority: string;
  status: string;
  periodEnd: string;
  summary: string;
}

export const InteropHubView: React.FC = () => {
  const [status, setStatus] = useState<any>(null);
  const [settlements, setSettlements] = useState<SettlementItem[]>([]);
  const [packets, setPackets] = useState<FilingPacket[]>([]);
  const [openApiPaths, setOpenApiPaths] = useState<{ path: string; methods: string; summary: string }[]>([]);
  const [orchResult, setOrchResult] = useState<any>(null);

  // CUSIP Verifier
  const [cusipInput, setCusipInput] = useState('15643U104');
  const [cusipResult, setCusipResult] = useState<any>(null);

  // Route Order via Luna Thames + Fedwire
  const [ordSym, setOrdSym] = useState('LEU');
  const [ordCusip, setOrdCusip] = useState('15643U104');
  const [ordSide, setOrdSide] = useState<'BUY' | 'SELL'>('BUY');
  const [ordQty, setOrdQty] = useState('25');
  const [ordPrice, setOrdPrice] = useState('75.19');
  const [ordCycle, setOrdCycle] = useState<'T+1' | 'T+2' | 'INSTANT_DVP'>('T+1');
  const [ordMsg, setOrdMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // SEC EDGAR Lookup
  const [cikInput, setCikInput] = useState('0001065059');
  const [secLookup, setSecLookup] = useState<any>(null);
  const [secError, setSecError] = useState<string | null>(null);

  // Inspector modal
  const [inspected, setInspected] = useState<SettlementItem | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [stRes, stlRes, pktRes, apiRes] = await Promise.all([
        fetch('/api/interop/status'),
        fetch('/api/interop/settlements'),
        fetch('/api/interop/filings/packets'),
        fetch('/api/interop/openapi.json'),
      ]);
      if (stRes.ok) setStatus(await stRes.json());
      if (stlRes.ok) {
        const d = await stlRes.json();
        setSettlements(d.settlements || []);
      }
      if (pktRes.ok) {
        const p = await pktRes.json();
        setPackets(p.packets || []);
      }
      if (apiRes.ok) {
        const spec = await apiRes.json();
        const rows = Object.entries<any>(spec.paths || {}).map(([p, def]) => {
          const methods = Object.keys(def).map((m) => m.toUpperCase()).join(', ');
          const firstDef = Object.values<any>(def)[0];
          return { path: p, methods, summary: firstDef?.summary || '' };
        });
        setOpenApiPaths(rows);
      }
    } catch {
      // ignore transient network errors
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && inspected) setInspected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspected]);

  const handleVerifyCusip = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/interop/cusip/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cusip: cusipInput }),
    });
    setCusipResult(await res.json());
  };

  const handleRouteOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrdMsg(null);
    const res = await fetch('/api/interop/orders/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symbol: ordSym,
        cusip: ordCusip,
        side: ordSide,
        qty: Number(ordQty),
        price: Number(ordPrice),
        cycle: ordCycle,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setOrdMsg({
        ok: true,
        text: `Routed ${data.item.orderId} (${data.item.adapterStatus}) · Fedwire instruction ${data.item.id}.`,
      });
      loadAll();
    } else {
      setOrdMsg({ ok: false, text: data.error || 'Order routing rejected.' });
    }
  };

  const handleAdvance = async (id: string) => {
    await fetch(`/api/interop/settlements/${encodeURIComponent(id)}/advance`, { method: 'POST' });
    loadAll();
  };

  const handleRunOrchestrator = async () => {
    const res = await fetch('/api/interop/orchestrate/run', { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      setOrchResult(data.run);
      setPackets(data.packets || []);
      setSettlements(data.settlements || []);
      loadAll();
    }
  };

  const handleSecLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecError(null);
    setSecLookup(null);
    const res = await fetch(`/api/interop/sec/lookup/${encodeURIComponent(cikInput)}`);
    const data = await res.json();
    if (res.ok) setSecLookup(data);
    else setSecError(data.error || 'Lookup failed.');
  };

  return (
    <div className="space-y-6">
      {/* Orchestrator Header */}
      <section className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-100">
              End-to-End Trust, Routing &amp; Regulatory Automation
            </h2>
            <p className="text-xs text-muted-a11y max-w-2xl leading-relaxed">
              Executes ANSI X9.6 CUSIP verification, Luna Thames order routing adapter (with HMAC-SHA256 idempotency),
              Fedwire ISO 20022 DvP advancement, Federal/State/SEC Form 13F-HR packet generation, and SHA3-512 Merkle
              sealing in one automated pass.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunOrchestrator}
            className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            Run Full Automation Cycle
          </button>
        </div>

        {status && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-800/80">
            <div>
              <span className="text-muted-a11y">Luna Thames Adapter: </span>
              <span className={status.adapters.lunaThames.configured ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                {status.adapters.lunaThames.mode}
              </span>
            </div>
            <div>
              <span className="text-muted-a11y">Fedwire ISO 20022: </span>
              <span className="text-sky-300 font-semibold">{status.adapters.fedwire.mode}</span>
            </div>
            <div>
              <span className="text-muted-a11y">SEC EDGAR Proxy: </span>
              <span className="text-emerald-400 font-semibold">{status.adapters.secEdgar.mode}</span>
            </div>
          </div>
        )}

        {orchResult && (
          <div className="rounded-lg bg-[#090d16] border border-slate-800 p-3 font-mono text-xs space-y-1 text-emerald-400">
            <div className="text-slate-200 font-semibold">Run {orchResult.runId} complete ({orchResult.ts.slice(11, 19)} UTC)</div>
            {orchResult.steps.map((s: string) => (
              <div key={s}>{s}</div>
            ))}
          </div>
        )}
      </section>

      {/* CUSIP Verifier & Order Router */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <form
          onSubmit={handleVerifyCusip}
          className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-100">ANSI X9.6 CUSIP Verifier</h3>
          <p className="text-xs text-muted-a11y">
            Computes the true modulus-10 check digit and converts valid 9-character CUSIPs to ISO 6166 ISINs.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={cusipInput}
              onChange={(e) => setCusipInput(e.target.value.toUpperCase())}
              placeholder="15643U104"
              aria-label="9-character CUSIP"
              className="flex-1 min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
            />
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              Verify
            </button>
          </div>
          {cusipResult && (
            <div className="rounded-lg bg-[#090d16] border border-slate-800 p-3 text-xs space-y-1 font-mono">
              <div className={cusipResult.valid ? 'text-emerald-400 font-semibold' : 'text-rose-400 font-semibold'}>
                {cusipResult.valid ? 'VALID CUSIP' : 'INVALID CUSIP'}
              </div>
              <div className="text-slate-200">{cusipResult.reason}</div>
              {cusipResult.isin && <div className="text-sky-400">ISIN: {cusipResult.isin}</div>}
              {cusipResult.expectedCheckDigit !== null && (
                <div className="text-slate-400">
                  Check digit: expected {cusipResult.expectedCheckDigit} / actual {cusipResult.actualCheckDigit}
                </div>
              )}
            </div>
          )}
        </form>

        <form
          onSubmit={handleRouteOrder}
          className="surface-panel lg:col-span-3 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-100">Route Order (Luna Thames + Fedwire ISO 20022)</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="lt-sym" className="text-xs text-muted-a11y block mb-1">Symbol</label>
              <input
                id="lt-sym"
                value={ordSym}
                onChange={(e) => setOrdSym(e.target.value.toUpperCase())}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="lt-cusip" className="text-xs text-muted-a11y block mb-1">CUSIP (verified)</label>
              <input
                id="lt-cusip"
                value={ordCusip}
                onChange={(e) => setOrdCusip(e.target.value.toUpperCase())}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="lt-side" className="text-xs text-muted-a11y block mb-1">Side</label>
              <select
                id="lt-side"
                value={ordSide}
                onChange={(e) => setOrdSide(e.target.value as 'BUY' | 'SELL')}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
              >
                <option value="BUY">BUY</option>
                <option value="SELL">SELL</option>
              </select>
            </div>
            <div>
              <label htmlFor="lt-qty" className="text-xs text-muted-a11y block mb-1">Quantity</label>
              <input
                id="lt-qty"
                type="number"
                min={1}
                value={ordQty}
                onChange={(e) => setOrdQty(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="lt-px" className="text-xs text-muted-a11y block mb-1">Price ($)</label>
              <input
                id="lt-px"
                type="number"
                step="0.01"
                value={ordPrice}
                onChange={(e) => setOrdPrice(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="lt-cycle" className="text-xs text-muted-a11y block mb-1">Fed Cycle</label>
              <select
                id="lt-cycle"
                value={ordCycle}
                onChange={(e) => setOrdCycle(e.target.value as 'T+1' | 'T+2' | 'INSTANT_DVP')}
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
              >
                <option value="T+1">T+1</option>
                <option value="T+2">T+2</option>
                <option value="INSTANT_DVP">Instant DvP</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
            >
              Validate CUSIP &amp; Route
            </button>
            {ordMsg && (
              <span className={`text-xs ${ordMsg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{ordMsg.text}</span>
            )}
          </div>
        </form>
      </div>

      {/* Fedwire Settlement Pipeline */}
      <section className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
        <h3 className="text-base font-semibold text-slate-100">
          Fedwire DvP Settlement Pipeline ({settlements.length})
        </h3>
        {settlements.length === 0 ? (
          <p className="text-sm text-muted-a11y py-3">
            Route an order above or run the full automation cycle to generate FIX 4.4 and ISO 20022 settlement
            instructions.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                <tr>
                  <th className="py-2 pr-3 font-medium">ID</th>
                  <th className="py-2 px-3 font-medium">CUSIP / Symbol</th>
                  <th className="py-2 px-3 font-medium text-right">Notional</th>
                  <th className="py-2 px-3 font-medium">Stage</th>
                  <th className="py-2 px-3 font-medium">Adapter</th>
                  <th className="py-2 pl-3 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {settlements.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-3 font-mono text-sky-400">{s.id}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-slate-200">
                      {s.cusip} · {s.side} {s.qty} {s.symbol}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-100">
                      {fmtUsd(s.notional)}
                    </td>
                    <td className={`py-2.5 px-3 text-xs font-semibold ${s.stage === 'FED_SETTLED' ? 'text-emerald-400' : 'text-amber-300'}`}>
                      {s.stage}
                    </td>
                    <td className="py-2.5 px-3 text-xs text-muted-a11y">{s.adapterStatus}</td>
                    <td className="py-2.5 pl-3 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setInspected(s)}
                        className="text-xs font-medium text-sky-400 hover:text-sky-300"
                      >
                        FIX / ISO XML
                      </button>
                      {s.stage !== 'FED_SETTLED' && s.stage !== 'REJECTED' && (
                        <button
                          type="button"
                          onClick={() => handleAdvance(s.id)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                        >
                          Advance
                          <ArrowRight className="w-3 h-3" aria-hidden="true" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Federal / State / SEC 13F Filings & Live EDGAR Lookup */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <section className="surface-panel lg:col-span-3 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-100">Federal, State &amp; SEC Form 13F Packets</h3>
            <a
              href="/api/interop/filings/13f.xml"
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-xs whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              Download 13F XML
            </a>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                <tr>
                  <th className="py-2 pr-3 font-medium">Jurisdiction</th>
                  <th className="py-2 px-3 font-medium">Form</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 pl-3 font-medium">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {packets.map((p) => (
                  <tr key={p.form}>
                    <td className="py-2.5 pr-3 text-xs text-slate-200 whitespace-nowrap">{p.jurisdiction}</td>
                    <td className="py-2.5 px-3 font-mono text-xs text-sky-400 whitespace-nowrap">{p.form}</td>
                    <td className="py-2.5 px-3 text-xs font-semibold text-emerald-400 whitespace-nowrap">{p.status}</td>
                    <td className="py-2.5 pl-3 text-xs text-muted-a11y">{p.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <form
          onSubmit={handleSecLookup}
          className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-100">Live SEC EDGAR CIK Lookup</h3>
          <p className="text-xs text-muted-a11y">
            Queries <span className="font-mono">data.sec.gov</span> server-side. Default CIK{' '}
            <span className="font-mono text-slate-200">0001065059</span> = Centrus Energy Corp. (LEU).
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={cikInput}
              onChange={(e) => setCikInput(e.target.value)}
              aria-label="SEC CIK number"
              className="flex-1 min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
            />
            <button
              type="submit"
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
              Lookup
            </button>
          </div>
          {secError && <p className="text-xs text-rose-400">{secError}</p>}
          {secLookup && (
            <div className="rounded-lg bg-[#090d16] border border-slate-800 p-3 text-xs space-y-2">
              <div className="font-semibold text-slate-100">
                {secLookup.name} ({(secLookup.tickers || []).join(', ') || 'CIK'})
              </div>
              <ul className="space-y-1 font-mono text-slate-300">
                {(secLookup.recentFilings || []).map((f: any) => (
                  <li key={f.accessionNumber}>
                    {f.filingDate} · <span className="text-sky-400">{f.form}</span> · {f.accessionNumber}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      </div>

      {/* OpenAPI 3.1 Catalog */}
      <section className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-slate-100">
            Interoperability API Catalog ({openApiPaths.length} Endpoints)
          </h3>
          <a
            href="/api/interop/openapi.json"
            target="_blank"
            rel="noreferrer"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-xs font-medium"
          >
            <FileCode2 className="w-3.5 h-3.5" aria-hidden="true" />
            OpenAPI 3.1 JSON
          </a>
        </div>
        <div className="overflow-x-auto max-h-72 overflow-y-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-800 text-xs text-muted-a11y sticky top-0 bg-[#0d1320]">
              <tr>
                <th className="py-2 pr-3 font-medium">Methods</th>
                <th className="py-2 px-3 font-medium">Endpoint</th>
                <th className="py-2 pl-3 font-medium">Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {openApiPaths.map((row) => (
                <tr key={row.path}>
                  <td className="py-2 pr-3 font-mono text-xs text-emerald-400 whitespace-nowrap">{row.methods}</td>
                  <td className="py-2 px-3 font-mono text-xs text-sky-400 whitespace-nowrap">{row.path}</td>
                  <td className="py-2 pl-3 text-xs text-muted-a11y">{row.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FIX 4.4 / ISO 20022 Inspector Modal */}
      {inspected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="msg-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="surface-panel max-w-3xl w-full rounded-xl bg-[#101724] border border-slate-700 p-6 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h2 id="msg-modal-title" className="text-lg font-semibold text-slate-50 font-mono">
                {inspected.id} — FIX 4.4 &amp; ISO 20022 Messages
              </h2>
              <button
                type="button"
                onClick={() => setInspected(null)}
                aria-label="Close message inspector"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-a11y">FIX 4.4 NewOrderSingle (35=D)</div>
              <pre className="bg-[#090d16] border border-slate-800 rounded-lg p-3 text-xs font-mono text-emerald-400 overflow-x-auto">
                {inspected.fixMessage}
              </pre>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-a11y">ISO 20022 pacs.008 (Fedwire Credit Transfer)</div>
              <pre className="bg-[#090d16] border border-slate-800 rounded-lg p-3 text-xs font-mono text-sky-300 overflow-x-auto">
                {inspected.iso20022Pacs008}
              </pre>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-a11y">ISO 20022 sese.023 (Securities Settlement DvP)</div>
              <pre className="bg-[#090d16] border border-slate-800 rounded-lg p-3 text-xs font-mono text-slate-200 overflow-x-auto">
                {inspected.iso20022Sese023}
              </pre>
            </div>
            <div className="text-xs font-mono text-slate-400 break-all">
              HMAC-SHA256 Envelope: {inspected.hmacSignature}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
