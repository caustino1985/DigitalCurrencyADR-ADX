import React, { useMemo, useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  Legend,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Play, RefreshCw } from 'lucide-react';
import { useEnterprise } from './EnterpriseProvider.tsx';
import { fmtUsd, CENTURY_CHARTER, computeCenturyProjection } from '../lib/enterpriseEngine.ts';
import { ExecutiveDashboardView } from './ExecutiveDashboardView.tsx';
import { DyreoView } from './DyreoView.tsx';
import { HivZincRnDView } from './HivZincRnDView.tsx';
import { OsipAuditView } from './OsipAuditView.tsx';

type SsaTab = 'mortar' | 'solvency' | 'dyreo' | 'rnd' | 'osip';

interface SsaUtilityViewProps {
  initialTab?: string;
  onNavigate: (view: string, subTab?: string) => void;
}

const VALID_TABS: SsaTab[] = ['mortar', 'solvency', 'dyreo', 'rnd', 'osip'];

export const SsaUtilityView: React.FC<SsaUtilityViewProps> = ({ initialTab, onNavigate }) => {
  const [tab, setTab] = useState<SsaTab>(
    initialTab && VALID_TABS.includes(initialTab as SsaTab) ? (initialTab as SsaTab) : 'mortar'
  );
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (initialTab && VALID_TABS.includes(initialTab as SsaTab)) {
      setTab(initialTab as SsaTab);
    }
  }, [initialTab]);

  const { state, runMortarCycle, regenerateCohort, a11y } = useEnterprise();

  const stats = useMemo(() => {
    const pending = state.claimants.filter((c) => c.status === 'PENDING');
    const approved = state.claimants.filter((c) => c.status === 'APPROVED');
    const antiStarvation = pending.filter((c) => c.waitDays > 365).length;
    const avgWait =
      pending.length > 0
        ? Math.round(pending.reduce((s, c) => s + c.waitDays, 0) / pending.length)
        : 0;
    return {
      pendingCount: pending.length,
      approvedCount: approved.length,
      antiStarvation,
      avgWait,
    };
  }, [state.claimants]);

  const waterfallData = useMemo(() => {
    const d = state.enterprise.distributions;
    return [
      { name: 'Corpus & Liquidity (60%)', amount: Math.round(d.backlog), pct: 60 },
      { name: 'Civic Microgrids (25%)', amount: Math.round(d.solar), pct: 25 },
      { name: 'Access & Pro Se (10%)', amount: Math.round(d.proSe), pct: 10 },
      { name: 'Governance & Audit (5%)', amount: Math.round(d.legal), pct: 5 },
    ];
  }, [state.enterprise.distributions]);

  const centuryProjection = useMemo(
    () => computeCenturyProjection(state.enterprise.corpus),
    [state.enterprise.corpus]
  );

  const filteredClaimants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...state.claimants]
      .filter((c) => (statusFilter === 'ALL' ? true : c.status === statusFilter))
      .filter((c) => {
        if (!q) return true;
        return (
          c.id.toLowerCase().includes(q) ||
          c.condition.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 60);
  }, [state.claimants, statusFilter, searchQuery]);

  const tabs: { id: SsaTab; label: string }[] = [
    { id: 'mortar', label: 'MORTAR Queue & DYREO' },
    { id: 'solvency', label: 'Perpetual Solvency Model' },
    { id: 'dyreo', label: 'DYREO Simulator' },
    { id: 'rnd', label: 'HIV-Zinc R&D' },
    { id: 'osip', label: 'OSI-P Quantum Audit' },
  ];

  return (
    <div className="space-y-6 pb-12">
      <header className="space-y-2 border-b border-slate-800/80 pb-5">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
          SSA Disability Solvency & Public Utility
        </h1>
        <p className="text-sm text-muted-a11y max-w-3xl leading-relaxed">
          Prioritizes urgent disability claims through the MORTAR anti-starvation queue, funds operations via the
          60/25/10/5 DYREO allocation waterfall, and projects long-term Social Security reserve solvency.
        </p>

        <nav aria-label="SSA Solvency sections" className="flex flex-wrap gap-2 pt-3">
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

      {tab === 'mortar' && (
        <div className="space-y-6">
          {/* Action bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-slate-100">
                500-Claimant MORTAR Triage Queue
              </h2>
              {a11y.plainLanguage && (
                <p className="text-sm text-muted-a11y max-w-2xl">
                  Priority formula <span className="font-mono text-slate-200">P(c) = 0.45·Rm + 0.30·Rv + 0.25·Rt + ε</span>{' '}
                  combines medical urgency, financial vulnerability, and wait time. Anyone waiting more than 365 days is
                  automatically boosted to priority <span className="font-mono text-amber-300">99,999</span> so no claim
                  starves in the queue.
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={runMortarCycle}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                Run MORTAR Cycle
              </button>
              <button
                type="button"
                onClick={regenerateCohort}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium transition-colors whitespace-nowrap"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Regenerate Cohort
              </button>
            </div>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4">
              <div className="text-xs text-muted-a11y">Pending Claims</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-50 mt-1">
                {stats.pendingCount}
              </div>
              <div className="text-xs text-amber-300 tabular-nums mt-0.5">
                {stats.antiStarvation} flagged &gt;365 days
              </div>
            </div>
            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4">
              <div className="text-xs text-muted-a11y">Approved by COBOL</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-400 mt-1">
                {stats.approvedCount}
              </div>
              <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                {state.ssa.processedTotal} total processed
              </div>
            </div>
            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4">
              <div className="text-xs text-muted-a11y">Average Wait Time</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-50 mt-1">
                {stats.avgWait} days
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                Fairness jitter ε = {state.ssa.fairnessJitter.toFixed(3)}
              </div>
            </div>
            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4">
              <div className="text-xs text-muted-a11y">Est. Deaths Averted</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-sky-400 mt-1">
                {state.ssa.deathsAverted}
              </div>
              <div className="text-xs text-slate-400 mt-0.5">
                High-risk cases expedited
              </div>
            </div>
          </div>

          {/* DYREO 60/25/10/5 Waterfall Chart & Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <div className="surface-panel lg:col-span-3 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-100">Charter 60 / 25 / 10 / 5 Allocation Framework</h3>
                <span className="text-xs font-mono tabular-nums text-muted-a11y">
                  3.5% MA Spend Ceiling {fmtUsd(state.enterprise.spendCap)}
                </span>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={waterfallData} layout="vertical" margin={{ left: 16, right: 24, top: 8, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                    <XAxis
                      type="number"
                      stroke="#94a3b8"
                      fontSize={12}
                      tickFormatter={(v) => `$${(v / 1e6).toFixed(1)}M`}
                    />
                    <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={12} width={175} />
                    <Tooltip
                      formatter={(val) => fmtUsd(Number(val ?? 0))}
                      contentStyle={{ backgroundColor: '#0d1320', borderColor: '#334155', color: '#f8fafc' }}
                    />
                    <Bar dataKey="amount" fill="#38bdf8" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-100">Annual Distribution Targets</h3>
              <p className="text-xs text-muted-a11y">
                Principal {fmtUsd(state.enterprise.corpus)} · NOI {fmtUsd(state.enterprise.noi)} · S-EROI{' '}
                {state.enterprise.sEroi.toFixed(2)} kWh/$ (target ≥ {CENTURY_CHARTER.targetSeroi})
              </p>
              <table className="w-full text-sm">
                <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                  <tr>
                    <th className="py-2 text-left font-medium">Allocation Pillar</th>
                    <th className="py-2 text-right font-medium">Share</th>
                    <th className="py-2 text-right font-medium">Annual</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {waterfallData.map((row) => (
                    <tr key={row.name}>
                      <td className="py-2.5 text-slate-200">{row.name.replace(/\s*\(\d+%\)/, '')}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-300">{row.pct}%</td>
                      <td className="py-2.5 text-right font-mono tabular-nums text-slate-50">{fmtUsd(row.amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 100-Year Anti-Depletion Projection */}
          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  100-Year Corpus Longevity: 3.5% Moving-Average Ceiling vs. 5% Drain
                </h3>
                <p className="text-xs text-muted-a11y mt-0.5">
                  Real compounding assuming 6.8% gross yield and 2.5% inflation under Charter {CENTURY_CHARTER.id}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-emerald-400">
                Year 100 (3.5% MA): {fmtUsd(centuryProjection[centuryProjection.length - 1]?.charter35 ?? 0)}
              </span>
            </div>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={centuryProjection} margin={{ top: 8, right: 20, left: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="year" stroke="#94a3b8" fontSize={12} tickFormatter={(y) => `Yr ${y}`} />
                  <YAxis stroke="#94a3b8" fontSize={12} tickFormatter={(v) => `$${(v / 1e9).toFixed(1)}B`} />
                  <Tooltip
                    formatter={(val) => fmtUsd(Number(val ?? 0))}
                    labelFormatter={(y) => `Year ${y}`}
                    contentStyle={{ backgroundColor: '#0d1320', borderColor: '#334155', color: '#f8fafc' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line type="monotone" dataKey="charter35" name="3.5% MA Spend Ceiling" stroke="#10b981" strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="legacy50" name="5.0% Fixed Spend" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Claimant Table */}
          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-100">
                Top Prioritized Claimants (showing up to 60 of {state.claimants.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID or condition"
                  aria-label="Search claimants by ID or condition"
                  className="min-h-[44px] px-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500"
                />
                {(['ALL', 'PENDING', 'APPROVED'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStatusFilter(f)}
                    className={`min-h-[44px] px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                      statusFilter === f
                        ? 'bg-slate-200 text-slate-950 font-semibold'
                        : 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {f === 'ALL' ? 'All' : f === 'PENDING' ? 'Pending' : 'Approved'}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                  <tr>
                    <th className="py-2.5 pr-3 font-medium">Claim ID</th>
                    <th className="py-2.5 px-3 font-medium">Condition</th>
                    <th className="py-2.5 px-3 font-medium text-right">Wait (d)</th>
                    <th className="py-2.5 px-3 font-medium text-right">Rm</th>
                    <th className="py-2.5 px-3 font-medium text-right">Priority</th>
                    <th className="py-2.5 px-3 font-medium">Status</th>
                    <th className="py-2.5 pl-3 font-medium text-right">COBOL Benefit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredClaimants.map((c) => {
                    const isStarvationGuard = c.waitDays > 365 || c.priority >= 99999;
                    return (
                      <tr key={c.id} className={isStarvationGuard && c.status === 'PENDING' ? 'bg-amber-500/5' : ''}>
                        <td className="py-2.5 pr-3 font-mono text-slate-200 whitespace-nowrap">{c.id}</td>
                        <td className="py-2.5 px-3 text-slate-200">{c.condition}</td>
                        <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${c.waitDays > 365 ? 'text-amber-300 font-semibold' : 'text-slate-300'}`}>
                          {c.waitDays}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                          {c.rm.toFixed(2)}
                        </td>
                        <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${isStarvationGuard ? 'text-amber-300' : 'text-slate-100'}`}>
                          {c.priority.toFixed(isStarvationGuard ? 0 : 2)}
                        </td>
                        <td className={`py-2.5 px-3 text-xs font-semibold ${c.status === 'APPROVED' ? 'text-emerald-400' : 'text-sky-300'}`}>
                          {c.status}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-slate-100">
                          {c.benefit > 0 ? fmtUsd(c.benefit) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'solvency' && (
        <ExecutiveDashboardView
          onNavigate={(view) => {
            if (view === 'dyreo') setTab('dyreo');
            else if (view === 'hiv-zinc') setTab('rnd');
            else if (view === 'osip') setTab('osip');
            else onNavigate(view);
          }}
        />
      )}

      {tab === 'dyreo' && <DyreoView />}
      {tab === 'rnd' && <HivZincRnDView />}
      {tab === 'osip' && <OsipAuditView />}
    </div>
  );
};
