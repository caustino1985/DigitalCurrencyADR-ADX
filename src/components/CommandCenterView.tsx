import React from 'react';
import {
  Play,
  Square,
  StepForward,
  ArrowRight,
  ShieldCheck,
  Building2,
  HeartHandshake,
  TrendingUp,
  Lock,
  Cpu,
  FileSearch,
  AlertTriangle,
} from 'lucide-react';
import { useEnterprise } from './EnterpriseProvider.tsx';
import { fmtUsd, CENTURY_CHARTER } from '../lib/enterpriseEngine.ts';
import { COBOL_PROGRAMS } from '../lib/cobolEngine.ts';

interface CommandCenterViewProps {
  onNavigate: (view: string, subTab?: string) => void;
}

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({ onNavigate }) => {
  const {
    state,
    market,
    enterpriseRunning,
    startEnterprise,
    stopEnterprise,
    runEnterpriseCycle,
    accountEquity,
    a11y,
  } = useEnterprise();

  const pendingClaims = state.claimants.filter((c) => c.status === 'PENDING').length;
  const approvedClaims = state.claimants.filter((c) => c.status === 'APPROVED').length;
  const totalEquity = state.accounts.reduce((sum, a) => sum + accountEquity(a), 0);
  const pendingSettlements = state.settlements.filter((s) => s.status === 'PENDING').length;
  const cobolProgramCount = Object.keys(COBOL_PROGRAMS).length;
  const totalVetoes = Object.values(state.board).reduce((s, m) => s + m.vetoes, 0);

  const divisions = [
    {
      id: 'treasury',
      name: 'Treasury & DYREO',
      icon: Building2,
      metric: fmtUsd(state.enterprise.corpus),
      detail: `NOI ${fmtUsd(state.enterprise.noi)} · 3.5% cap ${fmtUsd(state.enterprise.spendCap)}`,
      action: () => onNavigate('ssa', 'solvency'),
      cta: 'View solvency model',
    },
    {
      id: 'ssa',
      name: 'SSA Public Utility',
      icon: HeartHandshake,
      metric: `${pendingClaims} pending`,
      detail: `${approvedClaims} approved · ${state.ssa.deathsAverted} deaths averted`,
      action: () => onNavigate('ssa', 'mortar'),
      cta: 'Open MORTAR queue',
    },
    {
      id: 'trading',
      name: 'Accessible Exchange',
      icon: TrendingUp,
      metric: `${state.accounts.length} accounts`,
      detail: `Equity ${fmtUsd(totalEquity)} · ${state.accounts.length * 31} active algos`,
      action: () => onNavigate('exchange', 'guided'),
      cta: 'Open Guided Trade',
    },
    {
      id: 'custody',
      name: 'Custody & Settlement',
      icon: Lock,
      metric: `PoR/PoL ${state.custody.collateralRatio.toFixed(3)}`,
      detail: `${state.custody.dtc} · ${pendingSettlements} pending T+2`,
      action: () => onNavigate('vault', 'interop'),
      cta: 'Fedwire, CUSIP & 13F API',
    },
    {
      id: 'cobol',
      name: 'COBOL Legacy Division',
      icon: Cpu,
      metric: `${cobolProgramCount} programs`,
      detail: `${state.cobol.jobs} jobs · ${state.cobol.records} records run`,
      action: () => onNavigate('cobol'),
      cta: 'Open COBOL runner',
    },
    {
      id: 'vault',
      name: 'Audit Vault',
      icon: FileSearch,
      metric: `${state.vault.length} blocks`,
      detail: 'SHA3-512 Merkle · ML-KEM-1024 / ML-DSA-87',
      action: () => onNavigate('vault', 'audit'),
      cta: 'Inspect vault chain',
    },
    {
      id: 'risk',
      name: 'Risk & Governance',
      icon: AlertTriangle,
      metric: state.breakers.tripped ? 'Breakers tripped' : 'Breakers armed',
      detail: `${totalVetoes} trust vetoes · 5 stress scenarios`,
      action: () => onNavigate('vault', 'risk'),
      cta: 'Manage safeguards',
    },
    {
      id: 'portal',
      name: 'Baltimore Stack Portal',
      icon: ShieldCheck,
      metric: '5 trusts · 3 tiers',
      detail: 'Glen Burnie BESS, citation gate & wallet interop',
      action: () => onNavigate('vault', 'portal'),
      cta: 'Open Organization Portal',
    },
    {
      id: 'nasdaq',
      name: 'Nasdaq Interconnect',
      icon: TrendingUp,
      metric: '15 protocols',
      detail: 'ITCH 5.0, OUCH 5.0, FIX, DROP, TRF, CAT & CNS',
      action: () => onNavigate('vault', 'nasdaq'),
      cta: 'Open Nasdaq Suite',
    },
  ];

  const avgLeu = market['LEU']?.price ?? 10.91;

  return (
    <div className="space-y-8 pb-12">
      {/* Mission Header */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-800/80 pb-6">
        <div className="max-w-3xl space-y-2">
          <p className="text-sm font-medium text-sky-400">
            Charter {CENTURY_CHARTER.id} · {CENTURY_CHARTER.horizonYears}-Year Horizon · S-EROI ≥ {CENTURY_CHARTER.targetSeroi} kWh/$
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-50 leading-tight">
            Epoch-Century Trust Charter &amp; Accessible Exchange
          </h1>
          <p className="text-sm sm:text-base text-muted-a11y leading-relaxed">
            {CENTURY_CHARTER.name} pairs a $1B perpetual treasury governed by a 3.5% moving-average spend ceiling and
            60/25/10/5 allocation framework with a calm, dignified digital currency exchange built for disabled
            participants and SSA disability solvency.
          </p>
          <p className="text-xs text-slate-400 pt-1">
            Simulation notice: Market prices, trading, DAG execution, SSA claimant cohorts, COBOL batch runs, and FIPS
            203/204 attestations execute locally in your browser with no live external connections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!enterpriseRunning ? (
            <button
              type="button"
              onClick={startEnterprise}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors whitespace-nowrap"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Start Enterprise Loop
            </button>
          ) : (
            <button
              type="button"
              onClick={stopEnterprise}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold text-sm transition-colors whitespace-nowrap"
            >
              <Square className="w-4 h-4" aria-hidden="true" />
              Pause Loop
            </button>
          )}
          <button
            type="button"
            onClick={runEnterpriseCycle}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 font-medium text-sm transition-colors whitespace-nowrap"
          >
            <StepForward className="w-4 h-4" aria-hidden="true" />
            Run One Cycle
          </button>
        </div>
      </section>

      {a11y.plainLanguage && (
        <section className="surface-panel rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#101724] border border-slate-800">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="text-sm text-slate-200 leading-relaxed">
              <strong className="text-white">How to use this workspace:</strong> Use{' '}
              <span className="font-medium text-sky-300">SSA Solvency</span> to inspect the MORTAR disability queue and
              multi-decade trust model. Use <span className="font-medium text-sky-300">Exchange</span> for Guided Trade
              with plain-language cost previews and spending safeguards. Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 font-mono text-xs">Alt+A</kbd>{' '}
              anytime for text size, high contrast, or reduced motion.
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('exchange', 'guided')}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors whitespace-nowrap"
            >
              Guided Trade
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ssa', 'mortar')}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-slate-100 font-medium text-sm transition-colors whitespace-nowrap"
            >
              SSA Backlog
            </button>
          </div>
        </section>
      )}

      {/* Primary KPI Row */}
      <section aria-label="Key enterprise indicators" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-1.5">
          <div className="text-xs font-medium text-muted-a11y">Endowment Corpus</div>
          <div className="text-2xl font-semibold text-slate-50 tabular-nums font-mono">
            {fmtUsd(state.enterprise.corpus)}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            NOI {fmtUsd(state.enterprise.noi)} · 3.5% MA cap {fmtUsd(state.enterprise.spendCap)}
          </div>
        </div>

        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-1.5">
          <div className="text-xs font-medium text-muted-a11y">SSA Disability Backlog</div>
          <div className="text-2xl font-semibold text-slate-50 tabular-nums font-mono">
            {pendingClaims.toLocaleString()}
          </div>
          <div className="text-xs text-emerald-400 tabular-nums">
            {approvedClaims.toLocaleString()} approved · {state.ssa.deathsAverted} deaths averted
          </div>
        </div>

        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-1.5">
          <div className="text-xs font-medium text-muted-a11y">Exchange Equity</div>
          <div className="text-2xl font-semibold text-slate-50 tabular-nums font-mono">
            {fmtUsd(totalEquity)}
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {state.accounts.length} account(s) · LEU ${avgLeu.toFixed(2)}
          </div>
        </div>

        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-1.5">
          <div className="text-xs font-medium text-muted-a11y">Audit Vault & COBOL</div>
          <div className="text-2xl font-semibold text-slate-50 tabular-nums font-mono">
            {state.vault.length} blocks
          </div>
          <div className="text-xs text-slate-400 tabular-nums">
            {cobolProgramCount} programs · {state.cobol.records} records processed
          </div>
        </div>
      </section>

      {/* Seven Divisions */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-semibold text-slate-100">Enterprise Divisions</h2>
          <p className="text-xs text-muted-a11y tabular-nums">
            Cycle {state.cycles} · {enterpriseRunning ? 'Autonomous loop active (3s)' : 'Paused — manual control'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {divisions.map((div) => {
            const Icon = div.icon;
            return (
              <button
                key={div.id}
                type="button"
                onClick={div.action}
                className="surface-panel group text-left rounded-xl bg-[#0d1320] border border-slate-800/80 hover:border-sky-500/60 p-5 flex flex-col justify-between gap-4 transition-colors min-h-[140px]"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-slate-300">
                    <span className="text-sm font-semibold text-slate-100">{div.name}</span>
                    <Icon className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                  </div>
                  <div className="text-xl font-semibold text-slate-50 font-mono tabular-nums">
                    {div.metric}
                  </div>
                  <p className="text-xs text-muted-a11y leading-relaxed">{div.detail}</p>
                </div>
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 group-hover:text-sky-300">
                  {div.cta}
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Governance & Alerts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-100">Polycentric Governance &amp; Separation of Powers</h2>
            <span className="text-xs text-muted-a11y">4 independent fiduciary powers</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                <tr>
                  <th className="py-2 pr-3 font-medium">Committee</th>
                  <th className="py-2 px-3 font-medium">Status</th>
                  <th className="py-2 pl-3 font-medium text-right">Vetoes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {Object.entries(state.board).map(([key, member]) => (
                  <tr key={key}>
                    <td className="py-3 pr-3 text-slate-200">{member.name}</td>
                    <td className="py-3 px-3 text-xs font-medium text-emerald-400">
                      {member.online ? 'Online' : 'Offline'}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums text-slate-100">
                      {member.vetoes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold text-slate-100">Alerts & Stress Events</h2>
            <button
              type="button"
              onClick={() => onNavigate('vault', 'risk')}
              className="text-xs font-medium text-sky-400 hover:text-sky-300"
            >
              Run stress tests
            </button>
          </div>
          {state.alerts.length === 0 ? (
            <p className="text-sm text-muted-a11y py-6">
              No active stress alerts. Circuit breakers are armed and collateral health is within target range.
            </p>
          ) : (
            <ul className="divide-y divide-slate-800/60 max-h-64 overflow-y-auto">
              {state.alerts.slice(0, 12).map((alert, idx) => (
                <li key={`${alert.ts}-${idx}`} className="py-2.5 flex items-start justify-between gap-4 text-sm">
                  <div className="space-y-0.5">
                    <span className={`text-xs font-semibold ${alert.crit ? 'text-rose-400' : 'text-amber-300'}`}>
                      {alert.type}
                    </span>
                    <p className="text-slate-200">{alert.msg}</p>
                  </div>
                  <time className="text-xs text-slate-400 font-mono tabular-nums shrink-0">
                    {alert.ts.slice(11, 19)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Operational Telemetry Strip */}
      <section className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4 text-sm">
          <div>
            <div className="text-xs text-muted-a11y">Cycles</div>
            <div className="font-mono font-semibold text-slate-100 tabular-nums mt-0.5">{state.cycles}</div>
          </div>
          <div>
            <div className="text-xs text-muted-a11y">Signals</div>
            <div className="font-mono font-semibold text-slate-100 tabular-nums mt-0.5">{state.signalsEvaluated}</div>
          </div>
          <div>
            <div className="text-xs text-muted-a11y">Orders</div>
            <div className="font-mono font-semibold text-slate-100 tabular-nums mt-0.5">{state.ordersPlaced}</div>
          </div>
          <div>
            <div className="text-xs text-muted-a11y">Pending T+2</div>
            <div className="font-mono font-semibold text-slate-100 tabular-nums mt-0.5">{pendingSettlements}</div>
          </div>
          <div>
            <div className="text-xs text-muted-a11y">COBOL Jobs</div>
            <div className="font-mono font-semibold text-slate-100 tabular-nums mt-0.5">{state.cobol.jobs}</div>
          </div>
          <div>
            <div className="text-xs text-muted-a11y">3.5% MA Ceiling</div>
            <div className="font-mono font-semibold text-slate-100 tabular-nums mt-0.5">{fmtUsd(state.enterprise.spendCap)}</div>
          </div>
          <div>
            <div className="text-xs text-muted-a11y">S-EROI (≥0.73)</div>
            <div className="font-mono font-semibold text-emerald-400 tabular-nums mt-0.5">{state.enterprise.sEroi.toFixed(2)} kWh/$</div>
          </div>
          <div>
            <div className="text-xs text-muted-a11y">PoR / PoL</div>
            <div className="font-mono font-semibold text-slate-100 tabular-nums mt-0.5">{state.custody.collateralRatio.toFixed(3)}</div>
          </div>
        </div>
      </section>
    </div>
  );
};
