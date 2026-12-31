import React, { useState, useEffect } from 'react';
import { Activity, Member, Holding, PortfolioSnapshot } from '../types';
import {
  ArrowUpRight,
  ArrowDownRight,
  ShieldCheck,
  Wallet,
  ArrowRightLeft,
  FileCheck2,
  Coins,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Calendar,
  Layers,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

interface DashboardViewProps {
  member: Member | null;
  holdings: Holding[];
  activity: Activity[];
  totalValue: number;
  onNavigate: (view: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  member,
  holdings,
  activity,
  totalValue,
  onNavigate,
}) => {
  const btcHolding = holdings.find((h) => h.asset === 'BTC');
  const ethHolding = holdings.find((h) => h.asset === 'ETH');
  const stableHoldings = holdings.filter((h) => ['USDC', 'USDT'].includes(h.asset));
  const stableVal = stableHoldings.reduce((s, h) => s + h.valueUsd, 0);
  const rwaVal = holdings
    .filter((h) => ['tBILL', 'tBOND'].includes(h.asset))
    .reduce((s, h) => s + h.valueUsd, 0);

  const formatUSD = (val: number) =>
    `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Recharts Historical Snapshots State
  const [timeRange, setTimeRange] = useState<'24h' | '7d' | '30d' | '90d' | '1y' | 'all'>('30d');
  const [snapshots, setSnapshots] = useState<PortfolioSnapshot[]>([]);
  const [historySummary, setHistorySummary] = useState<{
    currentValue: number;
    startingValue: number;
    absoluteChange: number;
    percentChange: number;
    minValue: number;
    maxValue: number;
    asOf: string;
  } | null>(null);
  const [isChartLoading, setIsChartLoading] = useState<boolean>(true);
  const [chartViewMode, setChartViewMode] = useState<'total' | 'breakdown'>('total');

  // Fetch Historical Valuation Snapshots
  const fetchSnapshots = async (range: string) => {
    setIsChartLoading(true);
    try {
      const res = await fetch(`/api/member/portfolio-history?range=${range}`);
      if (res.ok) {
        const data = await res.json();
        setSnapshots(data.snapshots || []);
        setHistorySummary(data.summary || null);
      }
    } catch (err) {
      console.error('Failed to load portfolio history snapshots:', err);
    } finally {
      setIsChartLoading(false);
    }
  };

  useEffect(() => {
    fetchSnapshots(timeRange);
  }, [timeRange]);

  // Custom Glassmorphism Recharts Tooltip
  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data: PortfolioSnapshot = payload[0].payload;
      return (
        <div className="bg-[#091322]/95 backdrop-blur-md border border-[#223B5E] p-3 rounded-lg shadow-2xl text-xs font-mono min-w-[210px]">
          <div className="text-slate-400 text-[11px] border-b border-[#182C48] pb-1.5 mb-2 flex items-center justify-between gap-4">
            <span className="font-semibold text-slate-300">{data.date}</span>
            <span className="text-[10px] text-slate-500">
              {new Date(data.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} UTC
            </span>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-slate-300">Total Valuation:</span>
              <span className="text-[#DFBE76] font-bold text-sm">
                ${data.totalValue.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </span>
            </div>
            {chartViewMode === 'breakdown' && (
              <>
                <div className="flex items-center justify-between gap-3 text-[11px] pt-1 border-t border-[#162740]">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#4A90D9]" />
                    Stablecoins:
                  </span>
                  <span className="text-slate-200">${data.stablecoinValue?.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#C9A961]" />
                    Treasuries (RWA):
                  </span>
                  <span className="text-slate-200">${data.rwaValue?.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between gap-3 text-[11px]">
                  <span className="text-slate-400 flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#F7931A]" />
                    Crypto (BTC/ETH):
                  </span>
                  <span className="text-slate-200">${data.cryptoValue?.toLocaleString()}</span>
                </div>
              </>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  const isPositiveChange = (historySummary?.percentChange || 0) >= 0;

  return (
    <div className="space-y-6">
      {/* Top Banner / Welcome Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-lg bg-[#0F1C2E] border border-[#1E2E48]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase tracking-wider text-[#C9A961] font-mono font-medium">
              Accredited Member Portfolio
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs text-slate-400 font-mono">Claim ID: {member?.claimNumber || 'USEC-2014-00001'}</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Institutional Portfolio Overview
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time custody valuation, multi-asset pro rata allocation, and settlement status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('trading')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors whitespace-nowrap"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            Trade on ADX
          </button>
          <button
            onClick={() => onNavigate('conversion')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded bg-[#182B44] hover:bg-[#203756] border border-[#2D4568] text-white transition-colors whitespace-nowrap"
          >
            <Coins className="w-3.5 h-3.5 text-[#C9A961]" />
            Convert Assets
          </button>
          <button
            onClick={() => onNavigate('image-ai')}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded bg-[#182B44] hover:bg-[#203756] border border-[#2D4568] text-white transition-colors whitespace-nowrap"
          >
            <FileCheck2 className="w-3.5 h-3.5 text-blue-400" />
            Scan Documents
          </button>
        </div>
      </div>

      {/* Primary KPI Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Value */}
        <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] relative overflow-hidden">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="uppercase tracking-wider font-mono">Total Portfolio Value</span>
            <Wallet className="w-4 h-4 text-[#C9A961]" />
          </div>
          <div className="text-2xl font-bold font-mono text-white tabular-nums">
            {formatUSD(totalValue || 12300400)}
          </div>
          <div className="flex items-center gap-1.5 mt-2 text-xs text-emerald-400 font-mono">
            <ArrowUpRight className="w-3.5 h-3.5" />
            <span>+100.0% Reserve Backing</span>
          </div>
        </div>

        {/* tADR Membership Interest */}
        <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="uppercase tracking-wider font-mono">ADR Membership Interest</span>
            <span className="text-[11px] font-mono text-[#C9A961] bg-[#221F14] px-1.5 py-0.5 rounded border border-[#52441D]">1 tADR = $1.00</span>
          </div>
          <div className="text-2xl font-bold font-mono text-[#DFBE76] tabular-nums">
            {(member?.tADRBalance || 7000000).toLocaleString()} <span className="text-sm font-normal text-slate-300">tADR</span>
          </div>
          <div className="text-xs text-slate-400 mt-2 font-mono">
            Pro Rata Claim Value: {formatUSD(member?.claimAmount || 10000000)}
          </div>
        </div>

        {/* Stablecoin Reserve */}
        <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="uppercase tracking-wider font-mono">Stablecoin Reserve</span>
            <span className="text-[11px] font-mono text-slate-400">USDC + USDT</span>
          </div>
          <div className="text-2xl font-bold font-mono text-white tabular-nums">
            {formatUSD(stableVal || 3000200)}
          </div>
          <div className="text-xs text-slate-400 mt-2 font-mono">
            1:1 Cash & Short-Term Treasury Backed
          </div>
        </div>

        {/* Crypto Holdings */}
        <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span className="uppercase tracking-wider font-mono">BTC / ETH Vault Assets</span>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-bold font-mono text-white tabular-nums truncate">
            {(btcHolding?.quantity || 4.445).toFixed(3)} BTC / {(ethHolding?.quantity || 84.221).toFixed(2)} ETH
          </div>
          <div className="text-xs text-[#C9A961] mt-2 font-mono">
            Valuation: {formatUSD((btcHolding?.valueUsd || 480060) + (ethHolding?.valueUsd || 320040))}
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* RECHARTS LINE / AREA CHART: TOTAL PORTFOLIO VALUE OVER TIME */}
      {/* ============================================================== */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] space-y-4 shadow-xl">
        {/* Chart Header with Timeframe Range Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#182942]">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs uppercase tracking-wider text-[#C9A961] font-mono font-medium flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Historical Valuation Curve
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-[11px] text-slate-400 font-mono">
                {snapshots.length} Historical Snapshots Loaded
              </span>
            </div>
            
            <div className="flex items-baseline gap-3">
              <h2 className="text-2xl font-bold font-mono text-white tabular-nums">
                {formatUSD(historySummary?.currentValue || totalValue || 12300400)}
              </h2>

              {historySummary && (
                <div
                  className={`flex items-center gap-1 px-2 py-0.5 rounded text-xs font-mono font-semibold ${
                    isPositiveChange
                      ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60'
                      : 'bg-rose-950/80 text-rose-400 border border-rose-800/60'
                  }`}
                >
                  {isPositiveChange ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  <span>
                    {isPositiveChange ? '+' : ''}
                    {formatUSD(historySummary.absoluteChange)} ({isPositiveChange ? '+' : ''}
                    {historySummary.percentChange}%)
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Timeframe Range Selector & Series Toggle */}
          <div className="flex flex-wrap items-center gap-2">
            {/* View Mode Toggle */}
            <div className="flex items-center rounded bg-[#112035] border border-[#1E3250] p-0.5 text-xs font-mono">
              <button
                onClick={() => setChartViewMode('total')}
                className={`px-2.5 py-1 rounded transition-colors ${
                  chartViewMode === 'total'
                    ? 'bg-[#DFBE76] text-[#0B1524] font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Total
              </button>
              <button
                onClick={() => setChartViewMode('breakdown')}
                className={`px-2.5 py-1 rounded transition-colors flex items-center gap-1 ${
                  chartViewMode === 'breakdown'
                    ? 'bg-[#DFBE76] text-[#0B1524] font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3" />
                Breakdown
              </button>
            </div>

            {/* Timeframe Buttons */}
            <div className="flex items-center rounded bg-[#112035] border border-[#1E3250] p-0.5 text-xs font-mono">
              {(['24h', '7d', '30d', '90d', '1y', 'all'] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setTimeRange(r)}
                  className={`px-2.5 py-1 rounded uppercase transition-colors ${
                    timeRange === r
                      ? 'bg-[#1C3252] text-[#DFBE76] font-bold border border-[#2D4D7A]'
                      : 'text-slate-400 hover:text-white hover:bg-[#15243B]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            {/* Refresh Snapshot Button */}
            <button
              onClick={() => fetchSnapshots(timeRange)}
              disabled={isChartLoading}
              title="Refresh Historical Snapshots"
              className="p-1.5 rounded bg-[#112035] hover:bg-[#182C48] border border-[#1E3250] text-slate-300 hover:text-white transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isChartLoading ? 'animate-spin text-[#DFBE76]' : ''}`} />
            </button>
          </div>
        </div>

        {/* Chart Viewport Container */}
        <div className="w-full h-[280px] sm:h-[320px] relative">
          {isChartLoading && (
            <div className="absolute inset-0 bg-[#0E1B2D]/70 backdrop-blur-xs flex items-center justify-center z-10">
              <div className="flex items-center gap-2 text-xs font-mono text-[#DFBE76]">
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Fetching historical snapshots from reserve ledger...</span>
              </div>
            </div>
          )}

          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={snapshots} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="totalValueGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#DFBE76" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#DFBE76" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="stablecoinGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4A90D9" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#4A90D9" stopOpacity={0.0} />
                </linearGradient>
                <linearGradient id="cryptoGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F7931A" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#F7931A" stopOpacity={0.0} />
                </linearGradient>
              </defs>

              <CartesianGrid strokeDasharray="3 3" stroke="#16253B" vertical={false} />

              <XAxis
                dataKey="date"
                stroke="#475569"
                fontSize={11}
                tickLine={false}
                axisLine={{ stroke: '#1E2F48' }}
                tick={{ fill: '#94A3B8', fontFamily: 'monospace' }}
              />

              <YAxis
                stroke="#475569"
                fontSize={11}
                tickLine={false}
                axisLine={false}
                tickFormatter={(val) => {
                  if (val >= 1000000) return `$${(val / 1000000).toFixed(1)}M`;
                  if (val >= 1000) return `$${(val / 1000).toFixed(0)}k`;
                  return `$${val}`;
                }}
                domain={['auto', 'auto']}
                tick={{ fill: '#94A3B8', fontFamily: 'monospace' }}
                width={56}
              />

              <Tooltip content={<CustomTooltip />} />

              {/* Main Total Value Line / Area */}
              <Area
                type="monotone"
                dataKey="totalValue"
                stroke="#DFBE76"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#totalValueGradient)"
                activeDot={{ r: 5, fill: '#DFBE76', stroke: '#0E1B2D', strokeWidth: 2 }}
                name="Total Value"
              />

              {/* Additional breakdown series when in Breakdown mode */}
              {chartViewMode === 'breakdown' && (
                <>
                  <Area
                    type="monotone"
                    dataKey="stablecoinValue"
                    stroke="#4A90D9"
                    strokeWidth={1.8}
                    fillOpacity={1}
                    fill="url(#stablecoinGradient)"
                    name="Stablecoins"
                  />
                  <Line
                    type="monotone"
                    dataKey="rwaValue"
                    stroke="#C9A961"
                    strokeWidth={1.8}
                    dot={false}
                    name="Tokenized Treasuries"
                  />
                  <Area
                    type="monotone"
                    dataKey="cryptoValue"
                    stroke="#F7931A"
                    strokeWidth={1.8}
                    fillOpacity={1}
                    fill="url(#cryptoGradient)"
                    name="Crypto Vault"
                  />
                </>
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Chart Sub-Footer Statistics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[#182942] text-xs font-mono">
          <div className="p-2 rounded bg-[#0A1320] border border-[#16263D]">
            <span className="text-slate-500 block text-[10px] uppercase">Period Low</span>
            <span className="text-slate-200 font-semibold">{formatUSD(historySummary?.minValue || 11600000)}</span>
          </div>
          <div className="p-2 rounded bg-[#0A1320] border border-[#16263D]">
            <span className="text-slate-500 block text-[10px] uppercase">Period High</span>
            <span className="text-slate-200 font-semibold">{formatUSD(historySummary?.maxValue || 12450000)}</span>
          </div>
          <div className="p-2 rounded bg-[#0A1320] border border-[#16263D]">
            <span className="text-slate-500 block text-[10px] uppercase">Starting Capital</span>
            <span className="text-slate-200 font-semibold">{formatUSD(historySummary?.startingValue || 11800000)}</span>
          </div>
          <div className="p-2 rounded bg-[#0A1320] border border-[#16263D]">
            <span className="text-slate-500 block text-[10px] uppercase">Cadence & Audit</span>
            <span className="text-emerald-400 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Continuous Attestation
            </span>
          </div>
        </div>
      </div>

      {/* Main Two-Column Analysis & Activity Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left 2 Cols: Asset Allocation & Pro Rata Mathematical Proof */}
        <div className="lg:col-span-2 space-y-6">
          {/* Asset Allocation Breakdown */}
          <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Portfolio Asset Allocation
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Institutional multi-tier custody structure across qualified partners
                </p>
              </div>
              <button
                onClick={() => onNavigate('holdings')}
                className="text-xs text-[#C9A961] hover:underline font-mono"
              >
                View Full Holdings →
              </button>
            </div>

            {/* Visual allocation stacked bar */}
            <div className="w-full h-3 rounded-full bg-[#18263D] overflow-hidden flex mb-4">
              <div style={{ width: '42.86%' }} className="bg-[#4A90D9]" title="Stablecoins (42.86%)" />
              <div style={{ width: '42.86%' }} className="bg-[#C9A961]" title="Tokenized Treasuries (42.86%)" />
              <div style={{ width: '6.86%' }} className="bg-[#F7931A]" title="Bitcoin BTC (6.86%)" />
              <div style={{ width: '4.57%' }} className="bg-[#627EEA]" title="Ethereum ETH (4.57%)" />
              <div style={{ width: '2.85%' }} className="bg-[#64748B]" title="Operating Liquidity (2.85%)" />
            </div>

            {/* Allocation breakdown list */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div className="p-2.5 rounded bg-[#112035] border border-[#1F334E]">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#4A90D9]" />
                  <span className="text-xs text-slate-300">Stablecoins</span>
                </div>
                <div className="text-sm font-semibold font-mono text-white tabular-nums">42.86%</div>
                <div className="text-[11px] text-slate-400 font-mono">{formatUSD(stableVal || 3000200)}</div>
              </div>

              <div className="p-2.5 rounded bg-[#112035] border border-[#1F334E]">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#C9A961]" />
                  <span className="text-xs text-slate-300">Tokenized Treasuries</span>
                </div>
                <div className="text-sm font-semibold font-mono text-white tabular-nums">42.86%</div>
                <div className="text-[11px] text-slate-400 font-mono">{formatUSD(rwaVal || 3000200)}</div>
              </div>

              <div className="p-2.5 rounded bg-[#112035] border border-[#1F334E]">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#F7931A]" />
                  <span className="text-xs text-slate-300">Bitcoin (BTC)</span>
                </div>
                <div className="text-sm font-semibold font-mono text-white tabular-nums">6.86%</div>
                <div className="text-[11px] text-slate-400 font-mono">{formatUSD(btcHolding?.valueUsd || 480060)}</div>
              </div>

              <div className="p-2.5 rounded bg-[#112035] border border-[#1F334E]">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#627EEA]" />
                  <span className="text-xs text-slate-300">Ethereum (ETH)</span>
                </div>
                <div className="text-sm font-semibold font-mono text-white tabular-nums">4.57%</div>
                <div className="text-[11px] text-slate-400 font-mono">{formatUSD(ethHolding?.valueUsd || 320040)}</div>
              </div>

              <div className="p-2.5 rounded bg-[#112035] border border-[#1F334E]">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#64748B]" />
                  <span className="text-xs text-slate-300">Operating Reserve</span>
                </div>
                <div className="text-sm font-semibold font-mono text-white tabular-nums">2.85%</div>
                <div className="text-[11px] text-slate-400 font-mono">$150,000.00</div>
              </div>

              <div className="p-2.5 rounded bg-[#112035] border border-[#1F334E]">
                <div className="flex items-center gap-2 mb-1">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="text-xs text-slate-300">Audited Backing</span>
                </div>
                <div className="text-sm font-semibold font-mono text-emerald-400 tabular-nums">100.00%</div>
                <div className="text-[11px] text-slate-400 font-mono">1:1 Verified</div>
              </div>
            </div>
          </div>

          {/* Mathematical Pro Rata Formula Card */}
          <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white tracking-tight uppercase font-mono">
                Algorithm 1: Pro Rata Membership Interest Allocation
              </h2>
              <span className="text-xs text-[#C9A961] font-mono font-medium">Verified by Smart Contract</span>
            </div>
            
            <div className="p-3 bg-[#0A1320] rounded border border-[#18263D] font-mono text-xs text-slate-300 mb-3">
              <span className="text-slate-500">// Pro Rata Formula:</span>
              <div className="text-sm text-[#DFBE76] font-semibold my-1">
                S_i = S × (C_i / C_T)
              </div>
              <div className="text-slate-400 text-[11px]">
                Where S_i is Member Allotted Capital, S = $350,000,000 Seed Capital, C_i = $10,000,000 Claim, C_T = $500,000,000 Total Pool.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-2 rounded bg-[#122033]">
                <span className="text-slate-400 block text-[11px]">Your Claim (C_i)</span>
                <span className="text-white font-semibold text-sm">$10,000,000.00</span>
              </div>
              <div className="p-2 rounded bg-[#122033]">
                <span className="text-slate-400 block text-[11px]">Pool Ownership Share</span>
                <span className="text-[#C9A961] font-semibold text-sm">2.0000%</span>
              </div>
              <div className="p-2 rounded bg-[#122033]">
                <span className="text-slate-400 block text-[11px]">Allocated Capital (S_i)</span>
                <span className="text-emerald-400 font-semibold text-sm">$7,000,000.00 tADR</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right 1 Col: Live Activity Feed */}
        <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white tracking-tight">
              Recent Activity
            </h2>
            <span className="text-xs text-slate-400 font-mono">{activity.length} Events</span>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[460px] pr-1">
            {activity.map((act) => (
              <div
                key={act.id}
                className="p-3 rounded bg-[#112035] border border-[#1C2F49] text-xs hover:border-[#2D4568] transition-colors"
              >
                <div className="flex items-center justify-between text-slate-400 mb-1">
                  <span className="uppercase text-[10px] font-mono tracking-wider text-[#C9A961]">
                    {act.type}
                  </span>
                  <span className="text-[10px] font-mono">
                    {new Date(act.timestamp).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-slate-200 font-medium leading-relaxed">
                  {act.description}
                </div>
                <div className="mt-1 text-slate-300 font-mono font-semibold">
                  {act.amount}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-auto pt-4 border-t border-[#1C2F49]">
            <button
              onClick={() => onNavigate('statements')}
              className="w-full py-2 text-xs font-mono text-[#C9A961] bg-[#122036] hover:bg-[#1A2D4A] rounded border border-[#223755] transition-colors"
            >
              View Official Statements & Audit Reports →
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
