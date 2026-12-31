import React, { useState } from 'react';
import { ConversionQuote } from '../types';
import { ArrowRight, Coins, Building2, Landmark, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';

interface ConversionViewProps {
  tadrBalance: number;
  onConversionExecuted: () => void;
  onNavigate: (view: string) => void;
}

export const ConversionView: React.FC<ConversionViewProps> = ({
  tadrBalance,
  onConversionExecuted,
  onNavigate,
}) => {
  const [amount, setAmount] = useState<string>('50000');
  const [targetAsset, setTargetAsset] = useState<string>('USDC');
  const [quote, setQuote] = useState<ConversionQuote | null>(null);
  const [isLoadingQuote, setIsLoadingQuote] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(60);

  const handleGetQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoadingQuote(true);
    setFeedback(null);
    setQuote(null);

    try {
      const res = await fetch('/api/conversion/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parseFloat(amount), target: targetAsset }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to fetch quote');

      setQuote(data);
      setSecondsRemaining(60);
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Quote failed' });
    } finally {
      setIsLoadingQuote(false);
    }
  };

  const handleExecuteQuote = async () => {
    if (!quote) return;
    setIsExecuting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/conversion/execute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer adr_jwt_usr_demo_session',
        },
        body: JSON.stringify({ quoteId: quote.quoteId }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Execution failed');

      setFeedback({
        type: 'success',
        message: `Conversion successful! Received ${quote.outputAmount.toFixed(4)} ${quote.target}. Tx ID: ${data.transactionId}`,
      });
      setQuote(null);
      onConversionExecuted();
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Conversion execution failed' });
    } finally {
      setIsExecuting(false);
    }
  };

  const handleInitiatePathway = async (pathway: 'direct' | 'tbond') => {
    try {
      const res = await fetch('/api/conversion/initiate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer adr_jwt_usr_demo_session',
        },
        body: JSON.stringify({ pathway }),
      });
      const data = await res.json();
      if (res.ok) {
        setFeedback({
          type: 'success',
          message: `Pathway ${pathway === 'direct' ? '1 (Direct Allocation)' : '3 (Tokenized Bond)'} initiated: ${data.message}`,
        });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', message: err.message || 'Failed to initiate pathway' });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-5 rounded-lg bg-[#0F1C2E] border border-[#1E2E48]">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs uppercase tracking-wider text-[#C9A961] font-mono font-medium">
            Liquidity Architecture
          </span>
          <span className="text-slate-500">·</span>
          <span className="text-xs text-slate-400 font-mono">Available Balance: {tadrBalance.toLocaleString()} tADR</span>
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">
          Three Conversion Pathways
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-3xl">
          Convert ADR membership interests to underlying reserve assets, spot exchange pairs, or tokenized fixed-income bond instruments.
        </p>
      </div>

      {/* 3 Pathway Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Pathway 1: Direct Pro Rata Allocation */}
        <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] hover:border-[#C9A961]/40 transition-colors flex flex-col justify-between">
          <div>
            <div className="w-9 h-9 rounded bg-[#182942] border border-[#2B4268] flex items-center justify-center text-[#C9A961] mb-3">
              <Building2 className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-mono uppercase text-[#C9A961] tracking-wider block mb-1">
              Pathway 1
            </span>
            <h2 className="text-base font-bold text-white mb-2">Direct Allocation</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Receive your certified pro rata share of the physical reserve portfolio (BTC, ETH, USDC, and Treasuries) delivered directly into your Coinbase Prime or BitGo custody account.
            </p>
          </div>

          <div className="pt-5 mt-4 border-t border-[#19273D]">
            <button
              onClick={() => handleInitiatePathway('direct')}
              className="w-full py-2 px-3 text-xs font-mono font-medium rounded bg-[#132238] hover:bg-[#1A2E4B] border border-[#243956] text-white flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Initiate Institutional Transfer</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#C9A961]" />
            </button>
          </div>
        </div>

        {/* Pathway 2: Exchange Conversion */}
        <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#C9A961]/50 shadow-sm flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-2 right-2 text-[10px] font-mono bg-[#2A2312] text-[#DFBE76] px-2 py-0.5 rounded border border-[#5A481D]">
            Instant Liquidity
          </div>
          <div>
            <div className="w-9 h-9 rounded bg-[#201D13] border border-[#52441D] flex items-center justify-center text-[#DFBE76] mb-3">
              <Coins className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-mono uppercase text-[#C9A961] tracking-wider block mb-1">
              Pathway 2
            </span>
            <h2 className="text-base font-bold text-white mb-2">Exchange Conversion</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Convert tADR tokens directly to Bitcoin, Ethereum, or USD Coin on the ADX continuous order book at the preferred ADR member fee tier (0.10%).
            </p>
          </div>

          <div className="pt-5 mt-4 border-t border-[#19273D]">
            <button
              onClick={() => onNavigate('trading')}
              className="w-full py-2 px-3 text-xs font-mono font-bold rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Trade on ADX Terminal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Pathway 3: Tokenized Bond (tBOND) */}
        <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] hover:border-[#C9A961]/40 transition-colors flex flex-col justify-between">
          <div>
            <div className="w-9 h-9 rounded bg-[#182942] border border-[#2B4268] flex items-center justify-center text-blue-400 mb-3">
              <Landmark className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-mono uppercase text-[#C9A961] tracking-wider block mb-1">
              Pathway 3
            </span>
            <h2 className="text-base font-bold text-white mb-2">Tokenized Yield Bond (tBOND)</h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Exchange membership interests for yield-bearing tBOND instruments representing fractional ownership of US Treasury bills, earning quarterly income distributions with make-whole protection.
            </p>
          </div>

          <div className="pt-5 mt-4 border-t border-[#19273D]">
            <button
              onClick={() => handleInitiatePathway('tbond')}
              className="w-full py-2 px-3 text-xs font-mono font-medium rounded bg-[#132238] hover:bg-[#1A2E4B] border border-[#243956] text-white flex items-center justify-center gap-1.5 transition-colors"
            >
              <span>Subscribe to tBOND Yield</span>
              <ArrowRight className="w-3.5 h-3.5 text-blue-400" />
            </button>
          </div>
        </div>

      </div>

      {/* Interactive Conversion Calculator & Quote Engine */}
      <div className="p-6 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[#1A2A42] mb-5">
          <div>
            <h2 className="text-base font-semibold text-white tracking-tight">
              Instant Conversion Calculator & RFQ Engine
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Obtain a guaranteed 60-second price lock for asset conversions.
            </p>
          </div>
          <span className="text-xs font-mono text-[#C9A961] bg-[#142338] px-2 py-1 rounded border border-[#233854]">
            Fee: 0.25% Institutional OTC Spread
          </span>
        </div>

        <form onSubmit={handleGetQuote} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end mb-6">
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5">
              Send Amount (tADR)
            </label>
            <input
              type="number"
              min="1"
              max={tadrBalance}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#C9A961]"
              placeholder="e.g. 50000"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5">
              Target Asset
            </label>
            <select
              value={targetAsset}
              onChange={(e) => setTargetAsset(e.target.value)}
              className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#C9A961]"
            >
              <option value="USDC">USD Coin (USDC) — 1:1 Stable</option>
              <option value="USDT">Tether USD (USDT) — 1:1 Stable</option>
              <option value="BTC">Bitcoin (BTC) — Cold Vault Reserve</option>
              <option value="ETH">Ethereum (ETH) — Cold Vault Reserve</option>
              <option value="tBOND">tBOND — Treasury Fixed Income</option>
            </select>
          </div>

          <div>
            <button
              type="submit"
              disabled={isLoadingQuote}
              className="w-full py-2.5 px-4 text-xs font-mono font-bold uppercase tracking-wider rounded bg-[#1A2D48] hover:bg-[#233C60] border border-[#2E4B75] text-[#DFBE76] transition-colors disabled:opacity-50"
            >
              {isLoadingQuote ? 'Calculating...' : 'Request Conversion Quote'}
            </button>
          </div>
        </form>

        {/* Live Quote Card */}
        {quote && (
          <div className="p-4 rounded-lg bg-[#08111D] border border-[#C9A961]/40 mb-4 animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-[#18263D] mb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-white font-mono uppercase tracking-wide">
                  Guaranteed Quote Locked
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#C9A961]">
                <Clock className="w-3.5 h-3.5" />
                <span>Quote ID: {quote.quoteId.slice(0, 16)}...</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono mb-4">
              <div>
                <span className="text-slate-400 block text-[11px]">You Send</span>
                <span className="text-white font-bold text-sm tabular-nums">
                  {quote.amount.toLocaleString()} tADR
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Exchange Rate</span>
                <span className="text-[#DFBE76] font-semibold tabular-nums">
                  1 tADR = {quote.rate.toFixed(8)} {quote.target}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">OTC Fee (0.25%)</span>
                <span className="text-slate-300 font-medium tabular-nums">
                  ${quote.feeUsd.toFixed(2)} USD
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">You Receive (Net)</span>
                <span className="text-emerald-400 font-bold text-sm tabular-nums">
                  {quote.outputAmount.toFixed(4)} {quote.target}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#18263D]">
              <button
                type="button"
                onClick={() => setQuote(null)}
                className="px-3 py-1.5 text-xs font-mono text-slate-400 hover:text-white"
              >
                Dismiss
              </button>
              <button
                type="button"
                disabled={isExecuting}
                onClick={handleExecuteQuote}
                className="px-5 py-2 text-xs font-mono font-bold uppercase tracking-wider rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors disabled:opacity-50"
              >
                {isExecuting ? 'Processing Settlement...' : `Confirm & Convert to ${quote.target}`}
              </button>
            </div>
          </div>
        )}

        {/* Feedback message banner */}
        {feedback && (
          <div
            className={`p-3 rounded text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-950/70 border border-emerald-800 text-emerald-200'
                : 'bg-red-950/70 border border-red-800 text-red-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
            )}
            <span className="font-mono">{feedback.message}</span>
          </div>
        )}
      </div>
    </div>
  );
};
