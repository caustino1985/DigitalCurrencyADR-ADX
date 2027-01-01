import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Play,
  Radio,
  Square,
  Download,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  FileCode2,
  X,
} from 'lucide-react';
import { fmtUsd } from '../lib/enterpriseEngine.ts';

type NasdaqTab = 'overview' | 'book' | 'orders' | 'clearing' | 'contracts';

export const NasdaqInteropView: React.FC = () => {
  const [tab, setTab] = useState<NasdaqTab>('overview');
  const [status, setStatus] = useState<any>(null);
  const [mics, setMics] = useState<any[]>([]);
  const [strategies, setStrategies] = useState<any[]>([]);
  const [securities, setSecurities] = useState<any[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState('LEU');
  const [selectedMic, setSelectedMic] = useState('XNAS');
  const [book, setBook] = useState<any>(null);
  const [crossResult, setCrossResult] = useState<any>(null);
  const [orchResult, setOrchResult] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [dropCopies, setDropCopies] = useState<any[]>([]);
  const [trfReports, setTrfReports] = useState<any[]>([]);
  const [catEvents, setCatEvents] = useState<any[]>([]);
  const [cnsBatch, setCnsBatch] = useState<any>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [liveQuote, setLiveQuote] = useState<any>(null);

  // Live SSE ITCH stream
  const [streaming, setStreaming] = useState(false);
  const [itchFeed, setItchFeed] = useState<any[]>([]);
  const esRef = useRef<EventSource | null>(null);

  // OUCH 5.0 Order Entry
  const [ordSide, setOrdSide] = useState<'B' | 'S'>('B');
  const [ordShares, setOrdShares] = useState('100');
  const [ordPrice, setOrdPrice] = useState('75.19');
  const [ordCusip, setOrdCusip] = useState('15643U104');
  const [ordStrategy, setOrdStrategy] = useState('SCAN');
  const [ordMsg, setOrdMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [inspectedWire, setInspectedWire] = useState<any>(null);

  // FIX Submission
  const [fixVersion, setFixVersion] = useState<'FIX.4.2' | 'FIX.4.4' | 'FIXT.1.1/FIX.5.0SP2'>('FIX.4.4');
  const [rawFix, setRawFix] = useState('8=FIX.4.4|35=D|49=PSDL|56=NSDQ|55=LEU|48=15643U104|22=1|54=1|38=100|40=2|44=75.25|9303=SCAN|');
  const [fixReply, setFixReply] = useState<any>(null);

  // Listing Compliance Checker
  const [listTier, setListTier] = useState<'XNCM' | 'XNMS' | 'XNGS'>('XNGS');
  const [listBid, setListBid] = useState('75.19');
  const [listEquity, setListEquity] = useState('68000000');
  const [listResult, setListResult] = useState<any>(null);

  // Contract Viewer
  const [contractView, setContractView] = useState<{ title: string; content: string } | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [st, mc, bk, ord, drp, trf, cat, cns, al] = await Promise.all([
        fetch('/api/nasdaq/status'),
        fetch('/api/nasdaq/mics'),
        fetch(`/api/nasdaq/book/${encodeURIComponent(selectedSymbol)}?mic=${encodeURIComponent(selectedMic)}`),
        fetch('/api/nasdaq/orders'),
        fetch('/api/nasdaq/drop-copy'),
        fetch('/api/nasdaq/trf/reports'),
        fetch('/api/nasdaq/cat/events'),
        fetch('/api/nasdaq/cns/batch'),
        fetch('/api/nasdaq/surveillance/alerts'),
      ]);
      if (st.ok) setStatus(await st.json());
      if (mc.ok) {
        const d = await mc.json();
        setMics(d.mics || []);
        setStrategies(d.strategies || []);
        setSecurities(d.securities || []);
      }
      if (bk.ok) setBook(await bk.json());
      if (ord.ok) setOrders((await ord.json()).orders || []);
      if (drp.ok) setDropCopies((await drp.json()).records || []);
      if (trf.ok) setTrfReports((await trf.json()).reports || []);
      if (cat.ok) setCatEvents((await cat.json()).events || []);
      if (cns.ok) setCnsBatch(await cns.json());
      if (al.ok) setAlerts((await al.json()).alerts || []);
    } catch {
      // ignore transient errors
    }
  }, [selectedSymbol, selectedMic]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    return () => {
      if (esRef.current) {
        esRef.current.close();
        esRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedWire(null);
        setContractView(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleItchStream = () => {
    if (streaming && esRef.current) {
      esRef.current.close();
      esRef.current = null;
      setStreaming(false);
      return;
    }
    const es = new EventSource(`/api/nasdaq/itch/stream?symbol=${encodeURIComponent(selectedSymbol)}`);
    es.onmessage = (ev) => {
      try {
        const frame = JSON.parse(ev.data);
        setItchFeed((prev) => [frame, ...prev].slice(0, 12));
      } catch {
        // ignore bad frame
      }
    };
    es.onerror = () => {
      es.close();
      esRef.current = null;
      setStreaming(false);
    };
    esRef.current = es;
    setStreaming(true);
  };

  const handleSymbolChange = (sym: string) => {
    setSelectedSymbol(sym);
    const match = securities.find((s) => s.symbol === sym);
    if (match) {
      setOrdPrice(String(match.refPrice));
      setOrdCusip(match.cusip || '');
      setListBid(String(match.refPrice));
    }
    if (streaming && esRef.current) {
      esRef.current.close();
      esRef.current = null;
      setStreaming(false);
    }
  };

  const handleRunOrchestration = async () => {
    const res = await fetch('/api/nasdaq/orchestrate/run', { method: 'POST' });
    if (res.ok) {
      setOrchResult(await res.json());
      loadAll();
    }
  };

  const handleEnterOuch = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrdMsg(null);
    const res = await fetch('/api/nasdaq/ouch/enter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symbol: selectedSymbol,
        cusip: ordCusip,
        mic: selectedMic,
        side: ordSide,
        shares: Number(ordShares),
        limitPrice: Number(ordPrice),
        strategy: ordStrategy,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setOrdMsg({ ok: false, text: data.order?.rejectReason || data.error || 'Order rejected' });
    } else {
      setOrdMsg({
        ok: true,
        text: `OUCH 5.0 ${data.order.orderToken} -> ${data.order.status} (${data.order.shares} sh @ $${(data.order.avgPrice || data.order.limitPrice).toFixed(2)})`,
      });
    }
    loadAll();
  };

  const handleCancelOuch = async (token: string) => {
    await fetch(`/api/nasdaq/ouch/${encodeURIComponent(token)}/cancel`, { method: 'POST' });
    loadAll();
  };

  const handleSubmitFix = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/nasdaq/fix/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ version: fixVersion, rawFix }),
    });
    setFixReply(await res.json());
    loadAll();
  };

  const handleSolveCross = async (crossType: 'OPENING' | 'CLOSING') => {
    const res = await fetch('/api/nasdaq/cross/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: selectedSymbol, crossType }),
    });
    if (res.ok) {
      setCrossResult(await res.json());
      loadAll();
    }
  };

  const handleListingCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/nasdaq/listing/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        symbol: selectedSymbol,
        tier: listTier,
        bidPrice: Number(listBid),
        stockholdersEquityUsd: Number(listEquity),
      }),
    });
    if (res.ok) setListResult(await res.json());
  };

  const handleFetchQuote = async () => {
    const res = await fetch(`/api/nasdaq/datalink/quote/${encodeURIComponent(selectedSymbol)}`);
    if (res.ok) {
      const q = await res.json();
      setLiveQuote(q);
      if (typeof q.price === 'number') setOrdPrice(q.price.toFixed(2));
      loadAll();
    }
  };

  const handleSurveillanceScan = async () => {
    await fetch('/api/nasdaq/surveillance/scan', { method: 'POST' });
    loadAll();
  };

  const viewContract = async (kind: 'proto' | 'graphql' | 'asyncapi') => {
    const url =
      kind === 'proto'
        ? '/api/nasdaq/contracts/proto'
        : kind === 'graphql'
          ? '/api/nasdaq/contracts/graphql'
          : '/api/nasdaq/contracts/asyncapi.json';
    const res = await fetch(url);
    if (res.ok) {
      const text = kind === 'asyncapi' ? JSON.stringify(await res.json(), null, 2) : await res.text();
      setContractView({
        title:
          kind === 'proto'
            ? 'gRPC Protobuf v3 (psdle.nasdaq.v1)'
            : kind === 'graphql'
              ? 'GraphQL SDL Schema'
              : 'AsyncAPI 3.0 Event Contract',
        content: text,
      });
    }
  };

  const navTabs: { id: NasdaqTab; label: string }[] = [
    { id: 'overview', label: 'Protocols & MICs' },
    { id: 'book', label: 'TotalView & Cross' },
    { id: 'orders', label: 'OUCH 5.0 & FIX' },
    { id: 'clearing', label: 'DROP / TRF / CAT / CNS' },
    { id: 'contracts', label: 'SMARTS, Listing & Specs' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="rounded-xl bg-[#101724] border border-slate-800 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-sky-400">
            Nasdaq Interoperability Suite · MPID {status?.mpid || 'PSDL'} · Seq #{status?.metrics?.sequence ?? '—'}
          </p>
          <h2 className="text-2xl font-semibold text-slate-50">
            Full-Stack Nasdaq Exchange, Clearing &amp; Surveillance Interconnect
          </h2>
          <p className="text-sm text-muted-a11y">
            ITCH 5.0 binary/SSE feed, OUCH 5.0 order entry, RASH/M-ELO routing, FIX 4.2/4.4/5.0 SP2, NOII Cross,
            DROP Copy 2.0, FINRA/Nasdaq TRF, CAT, NSCC CNS T+1, SMARTS, Rule 5550, Data Link, gRPC, GraphQL &amp; AsyncAPI 3.0.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Active Nasdaq symbol"
            value={selectedSymbol}
            onChange={(e) => handleSymbolChange(e.target.value)}
            className="min-h-[42px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100 font-semibold"
          >
            {(securities.length ? securities : [{ symbol: 'LEU' }, { symbol: 'QQQ' }, { symbol: 'NDAQ' }, { symbol: 'AAPL' }, { symbol: 'MSFT' }, { symbol: 'NVDA' }]).map((s) => (
              <option key={s.symbol} value={s.symbol}>
                {s.symbol}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleRunOrchestration}
            className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
          >
            <Play className="w-4 h-4" />
            Run Full Cycle
          </button>
          <button
            type="button"
            onClick={loadAll}
            aria-label="Refresh Nasdaq data"
            className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Orchestration Result */}
      {orchResult && (
        <div className="rounded-xl bg-emerald-950/30 border border-emerald-500/40 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold text-emerald-300 inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {orchResult.runId} Complete
            </span>
            <button
              type="button"
              onClick={() => setOrchResult(null)}
              className="text-xs text-slate-300 hover:text-white"
            >
              Dismiss
            </button>
          </div>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-1 text-xs font-mono text-emerald-100/90">
            {(orchResult.steps || []).map((s: string, i: number) => (
              <li key={i}>• {s}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Sub-navigation */}
      <nav aria-label="Nasdaq Interoperability sections" className="flex flex-wrap gap-2">
        {navTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            aria-current={tab === t.id ? 'page' : undefined}
            className={`min-h-[42px] px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'bg-sky-500 text-slate-950 font-semibold'
                : 'bg-[#101724] border border-slate-800 text-slate-200 hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* TAB 1: PROTOCOLS & MICS */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-4">
              <div className="text-2xl font-bold text-sky-400 tabular-nums">{status?.protocols?.length ?? 15}</div>
              <div className="text-xs text-muted-a11y mt-1">Active Interconnect Protocols</div>
            </div>
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-4">
              <div className="text-2xl font-bold text-emerald-400 tabular-nums">{status?.metrics?.orders ?? 0}</div>
              <div className="text-xs text-muted-a11y mt-1">OUCH / FIX Orders Logged</div>
            </div>
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-4">
              <div className="text-2xl font-bold text-teal-400 tabular-nums">{status?.metrics?.fills ?? 0}</div>
              <div className="text-xs text-muted-a11y mt-1">DROP 2.0 / TRF Fills</div>
            </div>
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-4">
              <div className="text-2xl font-bold text-amber-400 tabular-nums">{status?.metrics?.alerts ?? 0}</div>
              <div className="text-xs text-muted-a11y mt-1">SMARTS Surveillance Alerts</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-50">Interconnect Protocol Matrix</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase text-sky-400 border-b border-slate-800">
                    <tr>
                      <th className="py-2 pr-3">Protocol</th>
                      <th className="py-2 pr-3">Transport</th>
                      <th className="py-2">State</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-200">
                    {(status?.protocols || []).map((p: any) => (
                      <tr key={p.name}>
                        <td className="py-2 pr-3 font-medium">{p.name}</td>
                        <td className="py-2 pr-3 text-muted-a11y text-xs">{p.transport}</td>
                        <td className="py-2 text-emerald-400 text-xs font-mono">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-50">Nasdaq Venue Family (ISO 10383 MICs)</h3>
              <div className="space-y-2">
                {mics.map((m) => (
                  <button
                    key={m.mic}
                    type="button"
                    onClick={() => setSelectedMic(m.mic)}
                    className={`w-full text-left rounded-lg border p-3 transition-colors ${
                      selectedMic === m.mic
                        ? 'bg-sky-500/10 border-sky-400'
                        : 'bg-[#090d16] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-sky-300">{m.mic}</span>
                      <span className="text-xs text-muted-a11y">{m.tier}</span>
                    </div>
                    <div className="text-sm text-slate-100 mt-0.5">{m.name}</div>
                    <div className="text-xs text-muted-a11y mt-0.5">{m.description}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TOTALVIEW BOOK & CROSS */}
      {tab === 'book' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={toggleItchStream}
                className={`min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold ${
                  streaming ? 'bg-rose-500 text-slate-950' : 'bg-emerald-500 text-slate-950'
                }`}
              >
                {streaming ? <Square className="w-4 h-4" /> : <Radio className="w-4 h-4" />}
                {streaming ? 'Stop ITCH 5.0 SSE Stream' : 'Start Live ITCH 5.0 SSE'}
              </button>
              <button
                type="button"
                onClick={handleFetchQuote}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium"
              >
                Sync Live Quote ({selectedSymbol})
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleSolveCross('OPENING')}
                className="min-h-[40px] px-3 py-2 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-300 text-sm font-medium"
              >
                Solve Opening Cross
              </button>
              <button
                type="button"
                onClick={() => handleSolveCross('CLOSING')}
                className="min-h-[40px] px-3 py-2 rounded-lg border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 text-teal-300 text-sm font-medium"
              >
                Solve Closing Cross
              </button>
            </div>
          </div>

          {liveQuote && (
            <div className="rounded-lg bg-[#090d16] border border-slate-800 px-4 py-2.5 text-xs font-mono text-sky-200">
              LIVE QUOTE [{liveQuote.source}] {liveQuote.symbol}: ${liveQuote.price?.toFixed(2)} (Prev ${liveQuote.previousClose?.toFixed(2)}) · Exchange {liveQuote.exchangeName}
            </div>
          )}

          {book && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              <div className="rounded-lg bg-[#101724] border border-slate-800 p-3">
                <div className="text-xs text-muted-a11y">UTP NBBO Bid</div>
                <div className="text-lg font-mono font-bold text-emerald-400">${book.nbboBid?.toFixed(2)}</div>
              </div>
              <div className="rounded-lg bg-[#101724] border border-slate-800 p-3">
                <div className="text-xs text-muted-a11y">UTP NBBO Ask</div>
                <div className="text-lg font-mono font-bold text-rose-400">${book.nbboAsk?.toFixed(2)}</div>
              </div>
              <div className="rounded-lg bg-[#101724] border border-slate-800 p-3">
                <div className="text-xs text-muted-a11y">Midpoint / Spread</div>
                <div className="text-lg font-mono font-bold text-slate-100">${book.midpoint?.toFixed(2)}</div>
                <div className="text-[11px] text-muted-a11y">{book.spreadBps} bps</div>
              </div>
              <div className="rounded-lg bg-[#101724] border border-slate-800 p-3">
                <div className="text-xs text-muted-a11y">LULD Band (Tier {book.tier})</div>
                <div className="text-sm font-mono font-bold text-amber-300">
                  ${book.lowerBand?.toFixed(2)} – ${book.upperBand?.toFixed(2)}
                </div>
              </div>
              <div className="rounded-lg bg-[#101724] border border-slate-800 p-3">
                <div className="text-xs text-muted-a11y">GLIMPSE Seq</div>
                <div className="text-lg font-mono font-bold text-sky-400">#{book.glimpseSequence}</div>
              </div>
            </div>
          )}

          {crossResult && (
            <div className="rounded-xl bg-[#090d16] border border-teal-500/40 p-4 text-xs font-mono text-teal-200">
              NOII {crossResult.crossType} CROSS ({crossResult.symbol}): Clearing ${crossResult.clearingPrice?.toFixed(2)} · Paired {crossResult.pairedShares} sh · Imbalance {crossResult.imbalanceShares} sh ({crossResult.imbalanceSide}) · Notional {fmtUsd(crossResult.notionalCleared)}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-4">
              <h3 className="text-sm font-semibold text-emerald-400 mb-3">Bids (TotalView-ITCH 5.0 · {selectedMic})</h3>
              <table className="w-full text-xs font-mono">
                <thead className="text-muted-a11y border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 text-left">MPID</th>
                    <th className="py-1.5 text-right">Orders</th>
                    <th className="py-1.5 text-right">Shares</th>
                    <th className="py-1.5 text-right">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {(book?.bids || []).map((b: any, i: number) => (
                    <tr key={i}>
                      <td className="py-1.5 text-slate-300">{b.mpid}</td>
                      <td className="py-1.5 text-right text-muted-a11y">{b.orders}</td>
                      <td className="py-1.5 text-right text-slate-200">{b.shares}</td>
                      <td className="py-1.5 text-right text-emerald-400">${b.price.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-xl bg-[#101724] border border-slate-800 p-4">
              <h3 className="text-sm font-semibold text-rose-400 mb-3">Asks (TotalView-ITCH 5.0 · {selectedMic})</h3>
              <table className="w-full text-xs font-mono">
                <thead className="text-muted-a11y border-b border-slate-800">
                  <tr>
                    <th className="py-1.5 text-left">Price</th>
                    <th className="py-1.5 text-right">Shares</th>
                    <th className="py-1.5 text-right">Orders</th>
                    <th className="py-1.5 text-right">MPID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {(book?.asks || []).map((a: any, i: number) => (
                    <tr key={i}>
                      <td className="py-1.5 text-rose-400">${a.price.toFixed(2)}</td>
                      <td className="py-1.5 text-right text-slate-200">{a.shares}</td>
                      <td className="py-1.5 text-right text-muted-a11y">{a.orders}</td>
                      <td className="py-1.5 text-right text-slate-300">{a.mpid}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {itchFeed.length > 0 && (
            <div className="rounded-xl bg-[#050912] border border-slate-800 p-4 space-y-2">
              <div className="text-xs font-semibold text-sky-400 inline-flex items-center gap-2">
                <Activity className="w-3.5 h-3.5" />
                Live ITCH 5.0 Wire Frames (SSE)
              </div>
              <div className="space-y-1 max-h-56 overflow-y-auto font-mono text-[11px] text-slate-300">
                {itchFeed.map((f) => (
                  <div key={f.seq} className="truncate">
                    <span className="text-sky-400">#{f.seq}</span> [{f.msgType}:{f.typeName}] {f.symbol} · {f.wireHex.slice(0, 40)}…
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: OUCH 5.0 & FIX 4.2/4.4/5.0 */}
      {tab === 'orders' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleEnterOuch} className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-4">
              <h3 className="text-base font-semibold text-slate-50">OUCH 5.0 Binary Order Entry ({selectedSymbol})</h3>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-muted-a11y space-y-1">
                  <span>Side</span>
                  <select
                    value={ordSide}
                    onChange={(e) => setOrdSide(e.target.value as 'B' | 'S')}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                  >
                    <option value="B">Buy (B)</option>
                    <option value="S">Sell (S)</option>
                  </select>
                </label>
                <label className="text-xs text-muted-a11y space-y-1">
                  <span>RASH Strategy</span>
                  <select
                    value={ordStrategy}
                    onChange={(e) => setOrdStrategy(e.target.value)}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                  >
                    {(strategies.length ? strategies : [{ code: 'SCAN', label: 'SCAN' }, { code: 'POST', label: 'POST' }, { code: 'MELO', label: 'M-ELO' }]).map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-muted-a11y space-y-1">
                  <span>Shares</span>
                  <input
                    type="number"
                    min={1}
                    value={ordShares}
                    onChange={(e) => setOrdShares(e.target.value)}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                  />
                </label>
                <label className="text-xs text-muted-a11y space-y-1">
                  <span>Limit Price ($)</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={ordPrice}
                    onChange={(e) => setOrdPrice(e.target.value)}
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                  />
                </label>
              </div>
              <label className="block text-xs text-muted-a11y space-y-1">
                <span>CUSIP (ANSI X9.6 Verified)</span>
                <input
                  type="text"
                  value={ordCusip}
                  onChange={(e) => setOrdCusip(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm font-mono text-slate-100"
                />
              </label>
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
              >
                Enter OUCH 5.0 Order
              </button>
              {ordMsg && (
                <p className={`text-xs ${ordMsg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{ordMsg.text}</p>
              )}
            </form>

            <form onSubmit={handleSubmitFix} className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-50">FIX 4.2 / 4.4 / 5.0 SP2 Gateway</h3>
                <select
                  value={fixVersion}
                  onChange={(e) => setFixVersion(e.target.value as any)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#090d16] border border-slate-700 text-xs text-slate-100"
                >
                  <option value="FIX.4.2">FIX 4.2</option>
                  <option value="FIX.4.4">FIX 4.4</option>
                  <option value="FIXT.1.1/FIX.5.0SP2">FIX 5.0 SP2</option>
                </select>
              </div>
              <textarea
                rows={4}
                value={rawFix}
                onChange={(e) => setRawFix(e.target.value)}
                className="w-full rounded-lg bg-[#050912] border border-slate-700 p-3 font-mono text-xs text-sky-200"
              />
              <button
                type="submit"
                className="w-full min-h-[42px] rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm"
              >
                Submit Raw FIX Message
              </button>
              {fixReply && (
                <pre className="bg-[#050912] border border-slate-800 rounded-lg p-3 text-[11px] font-mono text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">
                  {fixReply.executionReport || JSON.stringify(fixReply)}
                </pre>
              )}
            </form>
          </div>

          <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-50">Order Ledger</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="uppercase text-sky-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Token</th>
                    <th className="py-2 pr-3">Symbol</th>
                    <th className="py-2 pr-3">Side / Strategy</th>
                    <th className="py-2 pr-3">Shares</th>
                    <th className="py-2 pr-3">Price</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono text-slate-200">
                  {orders.map((o) => (
                    <tr key={o.orderToken}>
                      <td className="py-2.5 pr-3">{o.orderToken}</td>
                      <td className="py-2.5 pr-3">{o.symbol}</td>
                      <td className="py-2.5 pr-3">
                        {o.side === 'B' ? 'BUY' : 'SELL'} · {o.strategy}
                      </td>
                      <td className="py-2.5 pr-3">{o.shares}</td>
                      <td className="py-2.5 pr-3">${(o.avgPrice || o.limitPrice).toFixed(2)}</td>
                      <td className="py-2.5 pr-3">{o.status}</td>
                      <td className="py-2.5 space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setInspectedWire(o)}
                          className="text-sky-400 hover:underline"
                        >
                          50B Wire
                        </button>
                        {['ACCEPTED', 'PARTIAL', 'REPLACED'].includes(o.status) && (
                          <button
                            type="button"
                            onClick={() => handleCancelOuch(o.orderToken)}
                            className="text-rose-400 hover:underline"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {orders.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-5 text-center text-muted-a11y font-sans">
                        No Nasdaq orders yet. Enter an OUCH 5.0 order or run a full cycle above.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DROP / TRF / CAT / CNS */}
      {tab === 'clearing' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-50">
                NSCC/DTCC CNS T+1 Batch ({cnsBatch?.batchId || '—'})
              </h3>
              <div className="flex flex-wrap gap-2">
                <a
                  href="/api/nasdaq/drop-copy?format=csv"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200"
                >
                  <Download className="w-3.5 h-3.5" />
                  DROP CSV
                </a>
                <a
                  href="/api/nasdaq/drop-copy?format=fix"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-200"
                >
                  DROP FIX
                </a>
              </div>
            </div>
            <div className="text-xs font-mono text-teal-300">
              Settlement Date: {cnsBatch?.settlementDate || '—'} · Net Cash: {fmtUsd(cnsBatch?.netCashUsd || 0)} · Fills: {cnsBatch?.fillCount || 0}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left font-mono">
                <thead className="uppercase text-sky-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Symbol</th>
                    <th className="py-2 pr-3">CUSIP</th>
                    <th className="py-2 pr-3">Net Shares</th>
                    <th className="py-2 pr-3">Net Cash</th>
                    <th className="py-2">Direction</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {(cnsBatch?.obligations || []).map((o: any) => (
                    <tr key={o.symbol}>
                      <td className="py-2 pr-3">{o.symbol}</td>
                      <td className="py-2 pr-3">{o.cusip}</td>
                      <td className="py-2 pr-3">{o.netShares}</td>
                      <td className="py-2 pr-3">{fmtUsd(o.netCashUsd)}</td>
                      <td className="py-2 text-muted-a11y">{o.direction}</td>
                    </tr>
                  ))}
                  {(!cnsBatch?.obligations || cnsBatch.obligations.length === 0) && (
                    <tr>
                      <td colSpan={5} className="py-4 text-center text-muted-a11y font-sans">
                        No CNS obligations netted yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-50">DROP Copy 2.0 &amp; FINRA/Nasdaq TRF (ACT 35=AE)</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto text-xs font-mono">
                {dropCopies.map((d) => (
                  <div key={d.dropId} className="rounded-lg bg-[#090d16] border border-slate-800 p-2.5">
                    {d.dropId} · {d.side} {d.qty} {d.symbol} @ ${d.price.toFixed(2)} · Flag {d.liquidityFlag} · R611 {d.rule611Compliant ? 'OK' : 'FAIL'}
                  </div>
                ))}
                {trfReports.slice(0, 5).map((r) => (
                  <div key={r.reportId} className="rounded-lg bg-[#050912] border border-slate-800 p-2.5 text-[11px] text-sky-300 break-all">
                    {r.reportId} [FINN]: {r.fixAE}
                  </div>
                ))}
                {dropCopies.length === 0 && <p className="text-muted-a11y font-sans">No executions recorded yet.</p>}
              </div>
            </div>

            <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-2">
              <h3 className="text-sm font-semibold text-slate-50">FINRA CAT ROE Lifecycle Events</h3>
              <div className="space-y-1.5 max-h-64 overflow-y-auto text-xs font-mono">
                {catEvents.slice(0, 20).map((c) => (
                  <div key={c.catEventId} className="rounded-lg bg-[#090d16] border border-slate-800 px-3 py-2">
                    <span className="text-amber-300 font-bold">{c.eventType}</span> · {c.orderId} · {c.side} {c.qty} {c.symbol} @ ${c.price.toFixed(2)}
                  </div>
                ))}
                {catEvents.length === 0 && <p className="text-muted-a11y font-sans">No CAT events recorded yet.</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SMARTS, LISTING & CONTRACTS */}
      {tab === 'contracts' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-50 inline-flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  SMARTS Market Surveillance
                </h3>
                <button
                  type="button"
                  onClick={handleSurveillanceScan}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs"
                >
                  Run Scan
                </button>
              </div>
              <div className="space-y-2 max-h-56 overflow-y-auto text-xs">
                {alerts.map((a) => (
                  <div key={a.alertId} className="rounded-lg bg-[#090d16] border border-slate-800 p-3">
                    <div className="font-mono font-bold text-amber-300">
                      [{a.severity}] {a.rule} · {a.symbol}
                    </div>
                    <div className="text-slate-300 mt-1">{a.detail}</div>
                  </div>
                ))}
                {alerts.length === 0 && <p className="text-muted-a11y">No surveillance alerts triggered.</p>}
              </div>
            </div>

            <form onSubmit={handleListingCheck} className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-50">Nasdaq Rule 5550/5450 Listing Check</h3>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={listTier}
                  onChange={(e) => setListTier(e.target.value as any)}
                  className="min-h-[38px] px-2.5 rounded-lg bg-[#090d16] border border-slate-700 text-xs text-slate-100"
                >
                  <option value="XNGS">XNGS (Global Select)</option>
                  <option value="XNMS">XNMS (Global)</option>
                  <option value="XNCM">XNCM (Capital)</option>
                </select>
                <input
                  type="number"
                  step="0.01"
                  value={listBid}
                  onChange={(e) => setListBid(e.target.value)}
                  placeholder="Bid $"
                  className="min-h-[38px] px-2.5 rounded-lg bg-[#090d16] border border-slate-700 text-xs text-slate-100"
                />
                <input
                  type="number"
                  value={listEquity}
                  onChange={(e) => setListEquity(e.target.value)}
                  placeholder="Equity $"
                  className="min-h-[38px] px-2.5 rounded-lg bg-[#090d16] border border-slate-700 text-xs text-slate-100"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[38px] rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
              >
                Evaluate Compliance
              </button>
              {listResult && (
                <div className={`rounded-lg border p-3 text-xs ${listResult.compliant ? 'border-emerald-500/40 text-emerald-300' : 'border-rose-500/40 text-rose-300'}`}>
                  {listResult.symbol} ({listResult.tier}): {listResult.compliant ? 'COMPLIANT' : 'DEFICIENCY'} ({listResult.passedCount}/{listResult.totalChecks})
                  {listResult.deficiencies?.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-rose-200">
                      {listResult.deficiencies.map((d: string, i: number) => (
                        <li key={i}>• {d}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </form>
          </div>

          <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-3">
            <h3 className="text-base font-semibold text-slate-50 inline-flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-sky-400" />
              Machine-Readable Interconnect Contracts
            </h3>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => viewContract('proto')}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm text-slate-100"
              >
                View gRPC .proto Contract
              </button>
              <button
                type="button"
                onClick={() => viewContract('graphql')}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm text-slate-100"
              >
                View GraphQL SDL
              </button>
              <button
                type="button"
                onClick={() => viewContract('asyncapi')}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-sm text-slate-100"
              >
                View AsyncAPI 3.0 JSON
              </button>
              <a
                href="/api/interop/openapi.json"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] inline-flex items-center px-4 py-2 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 text-sm text-sky-300"
              >
                Open Unified OpenAPI 3.1
              </a>
            </div>
          </div>
        </div>
      )}

      {/* OUCH Wire Inspector Modal */}
      {inspectedWire && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="max-w-2xl w-full rounded-xl bg-[#101724] border border-slate-700 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-mono font-semibold text-slate-50">OUCH 5.0 50-Byte Frame — {inspectedWire.orderToken}</h3>
              <button type="button" onClick={() => setInspectedWire(null)} className="text-slate-300 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-muted-a11y">Hex</div>
            <pre className="bg-[#050912] border border-slate-800 rounded-lg p-3 text-xs font-mono text-sky-300 break-all whitespace-pre-wrap">
              {inspectedWire.wireHex}
            </pre>
            <div className="text-xs text-muted-a11y">Base64</div>
            <pre className="bg-[#050912] border border-slate-800 rounded-lg p-3 text-xs font-mono text-emerald-300 break-all whitespace-pre-wrap">
              {inspectedWire.wireBase64}
            </pre>
          </div>
        </div>
      )}

      {/* Contract Spec Modal */}
      {contractView && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="max-w-3xl w-full rounded-xl bg-[#101724] border border-slate-700 p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-slate-50">{contractView.title}</h3>
              <button type="button" onClick={() => setContractView(null)} className="text-slate-300 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="bg-[#050912] border border-slate-800 rounded-lg p-4 text-xs font-mono text-sky-200 overflow-auto max-h-[65vh] whitespace-pre">
              {contractView.content}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
