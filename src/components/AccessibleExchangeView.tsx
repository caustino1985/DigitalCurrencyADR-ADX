import React, { useMemo, useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Play, Pause, RefreshCw, ShieldAlert, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import { useEnterprise } from './EnterpriseProvider.tsx';
import {
  SYMBOLS,
  buildMarketSnapshot,
  evalAlgo,
  fmtUsd,
} from '../lib/enterpriseEngine.ts';
import { WalletView } from './WalletView.tsx';
import { ConversionView } from './ConversionView.tsx';
import { TradingView } from './TradingView.tsx';
import { HoldingsView } from './HoldingsView.tsx';
import { BancorpDebitView } from './BancorpDebitView.tsx';
import { Holding, Order, Trade } from '../types';

type ExchangeTab = 'guided' | 'market' | 'accounts' | 'auto' | 'orders' | 'debit' | 'wallets' | 'reserve';

interface AccessibleExchangeViewProps {
  initialTab?: string;
  tadrBalance: number;
  holdings: Holding[];
  orders: Order[];
  trades: Trade[];
  onRefreshState: () => void;
  onNavigate: (view: string, subTab?: string) => void;
  onOpenAuth?: () => void;
}

const VALID_TABS: ExchangeTab[] = ['guided', 'market', 'accounts', 'auto', 'orders', 'debit', 'wallets', 'reserve'];

export const AccessibleExchangeView: React.FC<AccessibleExchangeViewProps> = ({
  initialTab,
  tadrBalance,
  holdings,
  orders,
  trades,
  onRefreshState,
  onNavigate,
}) => {
  const [tab, setTab] = useState<ExchangeTab>(
    initialTab && VALID_TABS.includes(initialTab as ExchangeTab) ? (initialTab as ExchangeTab) : 'guided'
  );

  useEffect(() => {
    if (initialTab && VALID_TABS.includes(initialTab as ExchangeTab)) {
      setTab(initialTab as ExchangeTab);
    }
  }, [initialTab]);

  const {
    state,
    market,
    consensusRows,
    selectedAccountId,
    setSelectedAccountId,
    feedRunning,
    autoTradingEnabled,
    autoLogs,
    a11y,
    accountEquity,
    startFeed,
    stopFeed,
    pollMarketOnce,
    toggleAutoTrading,
    runAutoTradeOnce,
    createAccount,
    quickCreateThreeAccounts,
    placeOrder,
    cancelOrder,
    clearBlotter,
    showToast,
  } = useEnterprise();

  // Guided trade state
  const [guidedSym, setGuidedSym] = useState('LEU');
  const [guidedSide, setGuidedSide] = useState<'buy' | 'sell'>('buy');
  const [guidedQty, setGuidedQty] = useState('10');
  const [guidedMsg, setGuidedMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<{
    accountId: string;
    symbol: string;
    side: 'buy' | 'sell';
    qty: number;
    notional: number;
    estPrice: number;
  } | null>(null);

  // Market view state
  const [marketSym, setMarketSym] = useState('LEU');
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);

  // Account creation state
  const [accName, setAccName] = useState('');
  const [accCap, setAccCap] = useState('100000');
  const [accRisk, setAccRisk] = useState<'conservative' | 'balanced' | 'aggressive'>('balanced');
  const [accAuto, setAccAuto] = useState(true);

  // Manual order ticket state
  const [ordSym, setOrdSym] = useState('LEU');
  const [ordSide, setOrdSide] = useState<'buy' | 'sell'>('buy');
  const [ordType, setOrdType] = useState<'market' | 'limit'>('market');
  const [ordQty, setOrdQty] = useState('25');
  const [ordLimit, setOrdLimit] = useState('');
  const [ordFeedback, setOrdFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const selectedAccount = useMemo(
    () => state.accounts.find((a) => a.id === selectedAccountId) ?? state.accounts[0] ?? null,
    [state.accounts, selectedAccountId]
  );

  const snapshot = useMemo(() => buildMarketSnapshot(market), [market]);

  const guidedSeries = market[guidedSym];
  const guidedPrice = guidedSeries?.price ?? 0;
  const guidedFillPx = guidedSide === 'buy' ? guidedPrice * 1.0005 : guidedPrice * 0.9995;
  const guidedQtyNum = Math.max(0, Math.floor(Number(guidedQty) || 0));
  const guidedNotional = guidedQtyNum * guidedFillPx;
  const guidedHeldShares = selectedAccount?.positions[guidedSym]?.shares ?? 0;

  const marketSeries = market[marketSym];
  const chartData = useMemo(() => {
    if (!marketSeries) return [];
    return marketSeries.hist.map((px, i) => ({
      tick: i + 1,
      price: Number(px.toFixed(3)),
    }));
  }, [marketSeries]);

  const orderBook = useMemo(() => {
    const px = marketSeries?.price ?? 100;
    const asks = Array.from({ length: 6 }, (_, i) => ({
      price: px * (1 + (6 - i) * 0.0008),
      size: 120 + (i * 37) % 180,
    }));
    const bids = Array.from({ length: 6 }, (_, i) => ({
      price: px * (1 - (i + 1) * 0.0008),
      size: 140 + (i * 41) % 210,
    }));
    return { asks, bids };
  }, [marketSeries?.price]);

  const handleGuidedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGuidedMsg(null);
    if (!selectedAccount) {
      setGuidedMsg({ type: 'err', text: 'Create an account first using the button above.' });
      return;
    }
    if (guidedQtyNum <= 0) {
      setGuidedMsg({ type: 'err', text: 'Please enter a whole-share quantity of at least 1.' });
      return;
    }
    if (a11y.confirmLargeTrades && guidedNotional > 1000) {
      setPendingConfirm({
        accountId: selectedAccount.id,
        symbol: guidedSym,
        side: guidedSide,
        qty: guidedQtyNum,
        notional: guidedNotional,
        estPrice: guidedFillPx,
      });
      return;
    }
    const res = placeOrder(selectedAccount.id, guidedSym, guidedSide, 'market', guidedQtyNum, 0, 'GUIDED-TRADE');
    if (res.ok) {
      const msg = `${guidedSide === 'buy' ? 'Bought' : 'Sold'} ${guidedQtyNum} ${guidedSym} at ${fmtUsd(res.price ?? guidedFillPx)}.`;
      setGuidedMsg({ type: 'ok', text: msg });
      showToast(msg);
    } else {
      setGuidedMsg({ type: 'err', text: res.error || 'Order could not be completed.' });
    }
  };

  const confirmLargeGuidedTrade = () => {
    if (!pendingConfirm) return;
    const res = placeOrder(
      pendingConfirm.accountId,
      pendingConfirm.symbol,
      pendingConfirm.side,
      'market',
      pendingConfirm.qty,
      0,
      'GUIDED-TRADE'
    );
    if (res.ok) {
      const msg = `Confirmed: ${pendingConfirm.side === 'buy' ? 'Bought' : 'Sold'} ${pendingConfirm.qty} ${pendingConfirm.symbol} at ${fmtUsd(res.price ?? pendingConfirm.estPrice)}.`;
      setGuidedMsg({ type: 'ok', text: msg });
      showToast(msg);
    } else {
      setGuidedMsg({ type: 'err', text: res.error || 'Order rejected.' });
    }
    setPendingConfirm(null);
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    const acc = await createAccount(accName || 'Accessible Reserve Account', Number(accCap) || 100000, accRisk, accAuto);
    setAccName('');
    showToast(`Created ${acc.id} with 31 deterministic algorithms.`);
  };

  const handleManualOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setOrdFeedback(null);
    if (!selectedAccount) {
      setOrdFeedback({ type: 'err', text: 'Create or select an account first.' });
      return;
    }
    const res = placeOrder(
      selectedAccount.id,
      ordSym,
      ordSide,
      ordType,
      Number(ordQty),
      Number(ordLimit),
      'MANUAL'
    );
    if (res.ok) {
      setOrdFeedback({
        type: 'ok',
        text: res.filled
          ? `Filled ${ordSide.toUpperCase()} ${ordQty} ${ordSym} @ ${fmtUsd(res.price ?? 0)}.`
          : `Limit order placed: ${ordSide.toUpperCase()} ${ordQty} ${ordSym} @ ${fmtUsd(Number(ordLimit))}.`,
      });
    } else {
      setOrdFeedback({ type: 'err', text: res.error || 'Order rejected.' });
    }
  };

  const generateSnapshot = () => {
    if (snapshotUrl) URL.revokeObjectURL(snapshotUrl);
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
    setSnapshotUrl(URL.createObjectURL(blob));
    showToast('Market JSON snapshot generated.');
  };

  const tabs: { id: ExchangeTab; label: string }[] = [
    { id: 'guided', label: 'Guided Trade' },
    { id: 'market', label: 'Live Market' },
    { id: 'accounts', label: 'Accounts & 31 Algos' },
    { id: 'auto', label: 'Auto-Trading' },
    { id: 'orders', label: 'Orders & Settlement' },
    { id: 'debit', label: 'Debit Cards' },
    { id: 'wallets', label: 'Wallets & Convert' },
    { id: 'reserve', label: 'Reserve Order Book' },
  ];

  return (
    <div className="space-y-6 pb-12">
      <header className="space-y-2 border-b border-slate-800/80 pb-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
              Accessible Digital Currency Exchange
            </h1>
            <p className="text-sm text-muted-a11y max-w-3xl leading-relaxed">
              Calm, screen-reader-friendly trading with large controls, plain-language cost previews, optional confirmations
              on orders above $1,000, dual-HSM oversight above $10,000, and 31 deterministic strategies per account.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <a
              href="/live-exchange.html"
              className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm whitespace-nowrap"
            >
              Open HTML5 Ajax Exchange
            </a>
            <a
              href="/api/live-exchange/download-html"
              className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 font-medium text-sm whitespace-nowrap"
            >
              Download HTML
            </a>
          </div>
        </div>

        {/* Quiet live ticker strip */}
        <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm tabular-nums">
          {SYMBOLS.map((s) => {
            const m = market[s.sym];
            const chg = m && m.open > 0 ? ((m.price - m.open) / m.open) * 100 : 0;
            return (
              <div key={s.sym} className="flex items-baseline gap-2">
                <span className="font-semibold text-slate-100">{s.sym}</span>
                <span className="font-mono text-slate-200">${(m?.price ?? s.base).toFixed(2)}</span>
                <span className={`font-mono text-xs ${chg >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {chg >= 0 ? '+' : ''}
                  {chg.toFixed(2)}%
                </span>
              </div>
            );
          })}
        </div>

        <nav aria-label="Exchange sections" className="flex flex-wrap gap-2 pt-3">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                tab === t.id
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'bg-[#101724] border border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {/* GUIDED TRADE */}
      {tab === 'guided' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <form
            onSubmit={handleGuidedSubmit}
            className="surface-panel lg:col-span-3 rounded-xl bg-[#0d1320] border border-slate-800/80 p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-100">Simple Guided Trade</h2>
                {a11y.plainLanguage && (
                  <p className="text-sm text-muted-a11y mt-1">
                    Choose Buy or Sell, select an asset, and review the full dollar cost before confirming.
                  </p>
                )}
              </div>
              {!selectedAccount && (
                <button
                  type="button"
                  onClick={() => createAccount('My Accessible Account', 100000, 'conservative', false)}
                  className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Create Starter Account ($100k)
                </button>
              )}
            </div>

            {state.accounts.length > 0 && (
              <div className="space-y-1.5">
                <label htmlFor="guided-account" className="block text-sm font-medium text-slate-200">
                  Account
                </label>
                <select
                  id="guided-account"
                  value={selectedAccount?.id ?? ''}
                  onChange={(e) => setSelectedAccountId(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                >
                  {state.accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.id} — {a.name} (Cash {fmtUsd(a.cash)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Buy / Sell large toggles */}
            <div className="grid grid-cols-2 gap-3" role="group" aria-label="Order direction">
              <button
                type="button"
                onClick={() => setGuidedSide('buy')}
                aria-pressed={guidedSide === 'buy'}
                className={`min-h-[52px] rounded-lg text-base font-semibold transition-colors ${
                  guidedSide === 'buy'
                    ? 'bg-emerald-600 text-white ring-2 ring-emerald-400'
                    : 'bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                Buy
              </button>
              <button
                type="button"
                onClick={() => setGuidedSide('sell')}
                aria-pressed={guidedSide === 'sell'}
                className={`min-h-[52px] rounded-lg text-base font-semibold transition-colors ${
                  guidedSide === 'sell'
                    ? 'bg-rose-600 text-white ring-2 ring-rose-400'
                    : 'bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                Sell
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="guided-symbol" className="block text-sm font-medium text-slate-200">
                  Asset
                </label>
                <select
                  id="guided-symbol"
                  value={guidedSym}
                  onChange={(e) => setGuidedSym(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                >
                  {SYMBOLS.map((s) => (
                    <option key={s.sym} value={s.sym}>
                      {s.sym} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="guided-qty" className="block text-sm font-medium text-slate-200">
                  Shares / Units
                </label>
                <input
                  id="guided-qty"
                  type="number"
                  min={1}
                  step={1}
                  value={guidedQty}
                  onChange={(e) => setGuidedQty(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-base font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>

            <div className="rounded-lg bg-[#090d16] border border-slate-800 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-a11y">Estimated price per unit</span>
                <span className="font-mono tabular-nums text-slate-100">{fmtUsd(guidedFillPx)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-a11y">Estimated total ({guidedSide === 'buy' ? 'cost' : 'proceeds'})</span>
                <span className="font-mono font-semibold tabular-nums text-slate-50">{fmtUsd(guidedNotional)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-a11y">Currently held</span>
                <span className="font-mono tabular-nums text-slate-200">{guidedHeldShares} units</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-a11y">Available cash</span>
                <span className="font-mono tabular-nums text-slate-200">
                  {selectedAccount ? fmtUsd(selectedAccount.cash) : '$0.00'}
                </span>
              </div>
            </div>

            {guidedNotional > 10000 && (
              <div className="flex items-start gap-2 text-sm text-amber-300">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Orders above $10,000 require both Trust Director and Trust Protector dual-HSM approval (automatically
                  checked in simulation).
                </span>
              </div>
            )}

            {guidedMsg && (
              <div
                role="alert"
                className={`flex items-start gap-2 text-sm ${
                  guidedMsg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {guidedMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <span>{guidedMsg.text}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={!selectedAccount}
              className="w-full min-h-[52px] rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed text-slate-950 font-semibold text-base transition-colors"
            >
              {guidedSide === 'buy'
                ? `Review & Buy ${guidedQtyNum} ${guidedSym}`
                : `Review & Sell ${guidedQtyNum} ${guidedSym}`}
            </button>
          </form>

          <aside className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-100">Built-In Safeguards</h3>
            <ul className="space-y-3 text-sm text-muted-a11y leading-relaxed">
              <li>
                <strong className="text-slate-100">Large-order confirmation:</strong>{' '}
                {a11y.confirmLargeTrades ? 'Active for orders above $1,000.' : 'Turned off (change in Accessibility).'}
              </li>
              <li>
                <strong className="text-slate-100">Concentration limit:</strong> No single position can exceed 20% of
                account equity when buying.
              </li>
              <li>
                <strong className="text-slate-100">Dual-HSM check:</strong> Orders over $10,000 require both Trust
                Director and Trust Protector sign-off.
              </li>
              <li>
                <strong className="text-slate-100">Settlement transparency:</strong> Trades queue on T+2 DTC #0901
                clearing with a 2% collateral haircut.
              </li>
              <li>
                <strong className="text-slate-100">Keyboard friendly:</strong> Every control is reachable with Tab and
                has a high-visibility focus ring.
              </li>
            </ul>
          </aside>
        </div>
      )}

      {/* LIVE MARKET */}
      {tab === 'market' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {SYMBOLS.map((s) => (
                <button
                  key={s.sym}
                  type="button"
                  onClick={() => setMarketSym(s.sym)}
                  className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    marketSym === s.sym
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'border border-slate-700 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {s.sym}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={feedRunning ? stopFeed : startFeed}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium"
              >
                {feedRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {feedRunning ? 'Pause Feed' : 'Resume Feed'}
              </button>
              <button
                type="button"
                onClick={pollMarketOnce}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium"
              >
                <RefreshCw className="w-4 h-4" />
                Poll Once
              </button>
              <button
                type="button"
                onClick={generateSnapshot}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold"
              >
                JSON Snapshot
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-100">{marketSeries?.name}</h2>
                  <p className="text-xs text-muted-a11y font-mono tabular-nums mt-0.5">
                    SMA20 ${marketSeries?.sma20.toFixed(2)} · RSI {marketSeries?.rsi.toFixed(1)} · VWAP $
                    {marketSeries?.vwap.toFixed(2)}
                  </p>
                </div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-slate-50">
                  ${marketSeries?.price.toFixed(3)}
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="tick" stroke="#94a3b8" fontSize={11} />
                    <YAxis domain={['auto', 'auto']} stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `$${v}`} />
                    <Tooltip
                      formatter={(val) => `$${Number(val ?? 0).toFixed(3)}`}
                      contentStyle={{ backgroundColor: '#0d1320', borderColor: '#334155', color: '#f8fafc' }}
                    />
                    <Area type="monotone" dataKey="price" stroke="#38bdf8" strokeWidth={2} fill="url(#priceFill)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              {snapshotUrl && (
                <p className="text-xs text-muted-a11y">
                  Snapshot ready:{' '}
                  <a
                    href={snapshotUrl}
                    download={`psdlefmkt-${Date.now()}.json`}
                    className="text-sky-400 underline hover:text-sky-300"
                  >
                    Download JSON snapshot
                  </a>
                </p>
              )}
            </div>

            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
              <h3 className="text-base font-semibold text-slate-100">Simulated Order Book ({marketSym})</h3>
              <div className="space-y-1 text-xs font-mono tabular-nums">
                <div className="flex justify-between text-muted-a11y pb-1 border-b border-slate-800">
                  <span>Price</span>
                  <span>Size</span>
                </div>
                {orderBook.asks.map((lvl, idx) => (
                  <div key={`ask-${idx}`} className="flex justify-between text-rose-400 py-0.5">
                    <span>${lvl.price.toFixed(3)}</span>
                    <span>{lvl.size}</span>
                  </div>
                ))}
                <div className="py-1.5 text-center text-slate-200 border-y border-slate-800 font-semibold">
                  Mid ${marketSeries?.price.toFixed(3)}
                </div>
                {orderBook.bids.map((lvl, idx) => (
                  <div key={`bid-${idx}`} className="flex justify-between text-emerald-400 py-0.5">
                    <span>${lvl.price.toFixed(3)}</span>
                    <span>{lvl.size}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ACCOUNTS & 31 ALGOS */}
      {tab === 'accounts' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <form
              onSubmit={handleCreateAccount}
              className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4"
            >
              <h2 className="text-lg font-semibold text-slate-100">Create Account (31 Algos)</h2>
              <div className="space-y-1.5">
                <label htmlFor="acc-name" className="block text-sm text-slate-200">
                  Account Name
                </label>
                <input
                  id="acc-name"
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="Disability Support Trust"
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="acc-cap" className="block text-sm text-slate-200">
                    Starting Capital ($)
                  </label>
                  <input
                    id="acc-cap"
                    type="number"
                    min={1000}
                    value={accCap}
                    onChange={(e) => setAccCap(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-sm font-mono tabular-nums text-slate-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="acc-risk" className="block text-sm text-slate-200">
                    Risk Profile
                  </label>
                  <select
                    id="acc-risk"
                    value={accRisk}
                    onChange={(e) => setAccRisk(e.target.value as 'conservative' | 'balanced' | 'aggressive')}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                  >
                    <option value="conservative">Conservative</option>
                    <option value="balanced">Balanced</option>
                    <option value="aggressive">Aggressive</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-200 min-h-[44px]">
                <input
                  type="checkbox"
                  checked={accAuto}
                  onChange={(e) => setAccAuto(e.target.checked)}
                  className="w-4 h-4 accent-sky-500"
                />
                Enable 31-algorithm auto-trading
              </label>
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  className="min-h-[44px] flex-1 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={quickCreateThreeAccounts}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 font-medium text-sm"
                >
                  Quick Create 3
                </button>
              </div>
            </form>

            <div className="surface-panel lg:col-span-3 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
              <h2 className="text-lg font-semibold text-slate-100">
                Account Roster ({state.accounts.length})
              </h2>
              {state.accounts.length === 0 ? (
                <p className="text-sm text-muted-a11y py-6">
                  No accounts yet. Create one or click Quick Create 3 to initialize 93 deterministic strategy instances.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                      <tr>
                        <th className="py-2 pr-3 font-medium">ID</th>
                        <th className="py-2 px-3 font-medium">Name</th>
                        <th className="py-2 px-3 font-medium">Risk</th>
                        <th className="py-2 px-3 font-medium text-right">Cash</th>
                        <th className="py-2 pl-3 font-medium text-right">Equity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {state.accounts.map((a) => (
                        <tr
                          key={a.id}
                          onClick={() => setSelectedAccountId(a.id)}
                          className={`cursor-pointer ${
                            selectedAccount?.id === a.id ? 'bg-sky-500/10' : 'hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2.5 pr-3 font-mono text-sky-400">{a.id}</td>
                          <td className="py-2.5 px-3 text-slate-100">{a.name}</td>
                          <td className="py-2.5 px-3 capitalize text-slate-300">{a.risk}</td>
                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                            {fmtUsd(a.cash)}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-50 font-medium">
                            {fmtUsd(accountEquity(a))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {selectedAccount && (
            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-100">
                  31-Algorithm Matrix — {selectedAccount.id} ({selectedAccount.name})
                </h3>
                <span className="text-xs font-mono text-muted-a11y">
                  Seed {selectedAccount.seed} · Live signals evaluated on LEU
                </span>
              </div>
              <div className="overflow-x-auto max-h-96 overflow-y-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-800 text-xs text-muted-a11y sticky top-0 bg-[#0d1320]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">ID</th>
                      <th className="py-2 px-3 font-medium">Module</th>
                      <th className="py-2 px-3 font-medium">Algorithm</th>
                      <th className="py-2 px-3 font-medium text-right">Weight</th>
                      <th className="py-2 px-3 font-medium text-right">Signal</th>
                      <th className="py-2 pl-3 font-medium text-right">Confidence</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {selectedAccount.algos.map((alg) => {
                      const ev = evalAlgo(alg, snapshot['LEU']);
                      return (
                        <tr key={alg.id}>
                          <td className="py-2 pr-3 font-mono text-slate-300">{alg.id}</td>
                          <td className="py-2 px-3 text-slate-400">{alg.mod}</td>
                          <td className="py-2 px-3 text-slate-100">{alg.name}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-300">
                            {alg.weight.toFixed(2)}
                          </td>
                          <td
                            className={`py-2 px-3 text-right font-mono tabular-nums ${
                              ev.signal > 0.05 ? 'text-emerald-400' : ev.signal < -0.05 ? 'text-rose-400' : 'text-slate-300'
                            }`}
                          >
                            {ev.signal.toFixed(3)}
                          </td>
                          <td className="py-2 pl-3 text-right font-mono tabular-nums text-slate-200">
                            {(ev.confidence * 100).toFixed(0)}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AUTO-TRADING */}
      {tab === 'auto' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-slate-100">Autonomous 31-Algorithm Desk</h2>
              <p className="text-sm text-muted-a11y">
                Evaluates all active accounts across LEU, ADR-A, and ADR-B each enterprise cycle.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => toggleAutoTrading(!autoTradingEnabled)}
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold ${
                  autoTradingEnabled
                    ? 'bg-rose-600 hover:bg-rose-500 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                }`}
              >
                {autoTradingEnabled ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {autoTradingEnabled ? 'Pause Auto-Trading' : 'Start Auto-Trading'}
              </button>
              <button
                type="button"
                onClick={runAutoTradeOnce}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium"
              >
                Run One Cycle
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-100">Signal Consensus</h3>
              {consensusRows.length === 0 ? (
                <p className="text-sm text-muted-a11y py-4">
                  Run a cycle after creating at least one auto-enabled account to view consensus scores.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Account</th>
                        <th className="py-2 px-3 font-medium">Symbol</th>
                        <th className="py-2 px-3 font-medium text-right">Score</th>
                        <th className="py-2 pl-3 font-medium text-right">Decision</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {consensusRows.map((row, i) => (
                        <tr key={`${row.accountId}-${row.symbol}-${i}`}>
                          <td className="py-2 pr-3 font-mono text-slate-200">{row.accountId}</td>
                          <td className="py-2 px-3 font-semibold text-slate-100">{row.symbol}</td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-200">
                            {row.score.toFixed(3)}
                          </td>
                          <td
                            className={`py-2 pl-3 text-right text-xs font-semibold ${
                              row.decision === 'BUY'
                                ? 'text-emerald-400'
                                : row.decision === 'SELL'
                                  ? 'text-rose-400'
                                  : 'text-slate-400'
                            }`}
                          >
                            {row.decision}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-100">Execution Log</h3>
              <div className="bg-[#090d16] rounded-lg border border-slate-800 p-3 h-72 overflow-y-auto font-mono text-xs space-y-1.5">
                {autoLogs.slice().reverse().map((l, idx) => (
                  <div
                    key={`${l.ts}-${idx}`}
                    className={
                      l.level === 'ok'
                        ? 'text-emerald-400'
                        : l.level === 'warn'
                          ? 'text-amber-300'
                          : l.level === 'err'
                            ? 'text-rose-400'
                            : 'text-slate-300'
                    }
                  >
                    <span className="text-slate-500 mr-2">{l.ts}</span>
                    {l.msg}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ORDERS & SETTLEMENT */}
      {tab === 'orders' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <form
              onSubmit={handleManualOrder}
              className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4"
            >
              <h2 className="text-lg font-semibold text-slate-100">Manual Order Ticket</h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="ord-sym" className="text-xs text-muted-a11y">Symbol</label>
                  <select
                    id="ord-sym"
                    value={ordSym}
                    onChange={(e) => setOrdSym(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                  >
                    {SYMBOLS.map((s) => (
                      <option key={s.sym} value={s.sym}>{s.sym}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="ord-side" className="text-xs text-muted-a11y">Side</label>
                  <select
                    id="ord-side"
                    value={ordSide}
                    onChange={(e) => setOrdSide(e.target.value as 'buy' | 'sell')}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                  >
                    <option value="buy">Buy</option>
                    <option value="sell">Sell</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="ord-type" className="text-xs text-muted-a11y">Type</label>
                  <select
                    id="ord-type"
                    value={ordType}
                    onChange={(e) => setOrdType(e.target.value as 'market' | 'limit')}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                  >
                    <option value="market">Market</option>
                    <option value="limit">Limit</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label htmlFor="ord-qty" className="text-xs text-muted-a11y">Quantity</label>
                  <input
                    id="ord-qty"
                    type="number"
                    min={1}
                    value={ordQty}
                    onChange={(e) => setOrdQty(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm font-mono tabular-nums text-slate-100"
                  />
                </div>
              </div>
              {ordType === 'limit' && (
                <div className="space-y-1">
                  <label htmlFor="ord-limit" className="text-xs text-muted-a11y">Limit Price ($)</label>
                  <input
                    id="ord-limit"
                    type="number"
                    step="0.01"
                    value={ordLimit}
                    onChange={(e) => setOrdLimit(e.target.value)}
                    placeholder={market[ordSym]?.price.toFixed(2)}
                    className="w-full min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm font-mono tabular-nums text-slate-100"
                  />
                </div>
              )}
              {ordFeedback && (
                <p className={`text-sm ${ordFeedback.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {ordFeedback.text}
                </p>
              )}
              <button
                type="submit"
                className="w-full min-h-[44px] rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
              >
                Submit Order
              </button>
            </form>

            <div className="surface-panel lg:col-span-3 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
              <h3 className="text-base font-semibold text-slate-100">
                T+2 DTC #0901 Settlement Queue ({state.settlements.length})
              </h3>
              {state.settlements.length === 0 ? (
                <p className="text-sm text-muted-a11y py-4">No settlement records yet.</p>
              ) : (
                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                      <tr>
                        <th className="py-2 pr-3 font-medium">ID</th>
                        <th className="py-2 px-3 font-medium">Trade</th>
                        <th className="py-2 px-3 font-medium text-right">Haircut (2%)</th>
                        <th className="py-2 px-3 font-medium text-right">Days Left</th>
                        <th className="py-2 pl-3 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {state.settlements.slice().reverse().slice(0, 20).map((st) => (
                        <tr key={st.id}>
                          <td className="py-2 pr-3 font-mono text-slate-300">{st.id}</td>
                          <td className="py-2 px-3 text-slate-200 font-mono">
                            {st.side.toUpperCase()} {st.qty} {st.symbol}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-300">
                            {fmtUsd(st.haircut)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-200">
                            {st.daysLeft}
                          </td>
                          <td
                            className={`py-2 pl-3 text-right text-xs font-semibold ${
                              st.status === 'SETTLED' ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {st.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-100">Open Limit Orders</h3>
              {state.orders.filter((o) => o.status === 'open').length === 0 ? (
                <p className="text-sm text-muted-a11y">No open limit orders.</p>
              ) : (
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Order</th>
                      <th className="py-2 px-3 font-medium text-right">Limit</th>
                      <th className="py-2 pl-3 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {state.orders
                      .filter((o) => o.status === 'open')
                      .map((o) => (
                        <tr key={o.id}>
                          <td className="py-2 pr-3 font-mono text-slate-200">
                            {o.id} · {o.side.toUpperCase()} {o.qty} {o.symbol}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-100">
                            {fmtUsd(o.limit)}
                          </td>
                          <td className="py-2 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() => cancelOrder(o.id)}
                              className="text-xs font-medium text-rose-400 hover:text-rose-300"
                            >
                              Cancel
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-100">Trade Blotter ({state.trades.length})</h3>
                {state.trades.length > 0 && (
                  <button
                    type="button"
                    onClick={clearBlotter}
                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Clear
                  </button>
                )}
              </div>
              {state.trades.length === 0 ? (
                <p className="text-sm text-muted-a11y">No filled trades yet.</p>
              ) : (
                <div className="overflow-x-auto max-h-64 overflow-y-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                      <tr>
                        <th className="py-2 pr-3 font-medium">Fill</th>
                        <th className="py-2 px-3 font-medium text-right">Price</th>
                        <th className="py-2 pl-3 font-medium">Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {state.trades.slice().reverse().slice(0, 25).map((t, i) => (
                        <tr key={`${t.ts}-${i}`}>
                          <td className="py-2 pr-3 font-mono text-slate-200">
                            {t.side.toUpperCase()} {t.qty} {t.symbol}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-100">
                            {fmtUsd(t.price)}
                          </td>
                          <td className="py-2 pl-3 text-xs text-muted-a11y">{t.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* BANCORP DEBIT CARD ISSUING */}
      {tab === 'debit' && <BancorpDebitView />}

      {/* WALLETS & CONVERT */}
      {tab === 'wallets' && (
        <div className="space-y-8">
          <WalletView onBalanceChange={onRefreshState} />
          <ConversionView
            tadrBalance={tadrBalance}
            onConversionExecuted={onRefreshState}
            onNavigate={onNavigate}
          />
        </div>
      )}

      {/* RESERVE ORDER BOOK */}
      {tab === 'reserve' && (
        <div className="space-y-8">
          <TradingView orders={orders} trades={trades} onOrderPlaced={onRefreshState} />
          <HoldingsView holdings={holdings} onRefresh={onRefreshState} onNavigate={onNavigate} />
        </div>
      )}

      {/* Large-trade Confirmation Modal */}
      {pendingConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-trade-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="surface-panel max-w-md w-full rounded-xl bg-[#101724] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <h2 id="confirm-trade-title" className="text-xl font-semibold text-slate-50">
              Confirm Large Order
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed">
              You are about to{' '}
              <strong>
                {pendingConfirm.side} {pendingConfirm.qty} {pendingConfirm.symbol}
              </strong>{' '}
              for an estimated total of{' '}
              <strong className="font-mono tabular-nums">{fmtUsd(pendingConfirm.notional)}</strong>.
            </p>
            <div className="flex flex-wrap justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 text-sm font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmLargeGuidedTrade}
                className="min-h-[44px] px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
              >
                Confirm Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
