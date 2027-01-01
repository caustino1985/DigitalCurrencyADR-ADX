import React, { useMemo, useState, useEffect } from 'react';
import { ShieldCheck, Trash2, AlertTriangle, Search, Upload, X } from 'lucide-react';
import { useEnterprise, StressEventId } from './EnterpriseProvider.tsx';
import { CONTACTS, CONTINGENCY_MATRIX, CENTURY_CHARTER, VaultBlock } from '../lib/enterpriseEngine.ts';
import { ReconciliationView } from './ReconciliationView.tsx';
import { StatementsView } from './StatementsView.tsx';
import { ImageAnalysisView } from './ImageAnalysisView.tsx';
import { InteropHubView } from './InteropHubView.tsx';
import { BaltimoreStackPortalView } from './BaltimoreStackPortalView.tsx';
import { NasdaqInteropView } from './NasdaqInteropView.tsx';
import { Activity, Holding, Order, Statement, Trade } from '../types';

type VaultTab = 'audit' | 'interop' | 'nasdaq' | 'portal' | 'risk' | 'registry' | 'custody';

interface VaultGovernanceViewProps {
  initialTab?: string;
  statements: Statement[];
  activity: Activity[];
  orders: Order[];
  trades: Trade[];
  holdings: Holding[];
  onOpen2FA?: () => void;
  onOpenAuth?: () => void;
}

const VALID_TABS: VaultTab[] = ['audit', 'interop', 'nasdaq', 'portal', 'risk', 'registry', 'custody'];

const EXAMPLE_IMPORT = `name,capital,risk,auto
Accessible Disability Pool,200000,conservative,true
Survivor Solvency Reserve,350000,balanced,true`;

export const VaultGovernanceView: React.FC<VaultGovernanceViewProps> = ({
  initialTab,
  statements,
  activity,
  orders,
  trades,
  holdings,
  onOpen2FA,
  onOpenAuth,
}) => {
  const [tab, setTab] = useState<VaultTab>(
    initialTab && VALID_TABS.includes(initialTab as VaultTab) ? (initialTab as VaultTab) : 'audit'
  );
  const [inspectedBlock, setInspectedBlock] = useState<VaultBlock | null>(null);
  const [contactSearch, setContactSearch] = useState('');
  const [importText, setImportText] = useState('');
  const [importStatus, setImportStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (initialTab && VALID_TABS.includes(initialTab as VaultTab)) {
      setTab(initialTab as VaultTab);
    }
  }, [initialTab]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && inspectedBlock) setInspectedBlock(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inspectedBlock]);

  const {
    state,
    vaultStatus,
    stressLogs,
    importLogs,
    verifyVault,
    purgeVault,
    resetToCharter,
    tripBreaker,
    resetBreakers,
    triggerStressEvent,
    importAccountsFromText,
  } = useEnterprise();

  const filteredContacts = useMemo(() => {
    const q = contactSearch.trim().toLowerCase();
    if (!q) return CONTACTS;
    return CONTACTS.filter((row) => row.some((cell) => cell.toLowerCase().includes(q)));
  }, [contactSearch]);

  const handleImport = async () => {
    const raw = importText.trim();
    if (!raw) {
      setImportStatus({ ok: false, msg: 'Paste JSON, CSV, or exported chat text first.' });
      return;
    }
    try {
      const serverRes = await fetch('/api/live-exchange/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: raw }),
      });
      const serverData = await serverRes.json();
      if (!serverRes.ok) {
        setImportStatus({ ok: false, msg: serverData.error || 'Import failed.' });
        return;
      }
      // Also mirror account rows into client-side EnterpriseProvider when applicable
      await importAccountsFromText(raw).catch(() => null);
      setImportStatus({
        ok: true,
        msg: `Saved to server: ${serverData.importedAccounts} account(s) (${serverData.totalAlgosGenerated} algos) and ${serverData.importedContacts} contact(s).`,
      });
      setImportText('');
    } catch {
      const res = await importAccountsFromText(raw);
      if (res.ok) {
        setImportStatus({ ok: true, msg: `Imported ${res.count} account(s) locally with 31 algorithms each.` });
        setImportText('');
      } else {
        setImportStatus({ ok: false, msg: res.error || 'Import failed.' });
      }
    }
  };

  const stressButtons: { id: StressEventId; label: string }[] = [
    { id: 'INFLATION', label: 'Inflation > 8%' },
    { id: 'SEIZURE', label: 'Legislative Seizure' },
    { id: 'QUANTUM', label: 'Quantum Attack' },
    { id: 'LSH_DRIFT', label: 'LSH Bucket Drift' },
    { id: 'LIQUIDITY', label: 'Liquidity Crunch' },
  ];

  const tabs: { id: VaultTab; label: string }[] = [
    { id: 'audit', label: 'Audit Vault' },
    { id: 'interop', label: 'API & Fed / 13F' },
    { id: 'nasdaq', label: 'Nasdaq Interconnect' },
    { id: 'portal', label: 'Organization Portal' },
    { id: 'risk', label: 'Risk & Stress Tests' },
    { id: 'registry', label: '13F Registry & Import' },
    { id: 'custody', label: 'Custody & Reports' },
  ];

  return (
    <div className="space-y-6 pb-12">
      <header className="space-y-2 border-b border-slate-800/80 pb-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
              Audit Vault, Risk Governance & Registry
            </h1>
            <p className="text-sm text-muted-a11y max-w-3xl leading-relaxed">
              Charter {CENTURY_CHARTER.id} · SHA3-512 Merkle audit chains, FIPS 203/204 post-quantum attestation
              (ML-KEM-1024 / ML-DSA-87 · simulated), DAG topological execution, circuit breakers, and 13F registry.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            {onOpen2FA && (
              <button
                type="button"
                onClick={onOpen2FA}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium whitespace-nowrap"
              >
                2FA Security
              </button>
            )}
            {onOpenAuth && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium whitespace-nowrap"
              >
                Member Account
              </button>
            )}
          </div>
        </div>

        <nav aria-label="Vault and Governance sections" className="flex flex-wrap gap-2 pt-3">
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

      {/* AUDIT VAULT */}
      {tab === 'audit' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-sm text-slate-200">
              Chain status:{' '}
              <strong
                className={
                  vaultStatus === 'Verified'
                    ? 'text-emerald-400'
                    : vaultStatus === 'Error'
                      ? 'text-rose-400'
                      : 'text-slate-300'
                }
              >
                {vaultStatus}
              </strong>{' '}
              <span className="text-muted-a11y font-mono tabular-nums">
                · {state.vault.length} block(s) · SHA3-512 · ML-KEM-1024 / ML-DSA-87 (simulated)
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={verifyVault}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                Verify Merkle Chain
              </button>
              <button
                type="button"
                onClick={resetToCharter}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-sky-500/50 bg-slate-900 hover:bg-slate-800 text-sky-300 text-sm font-medium"
              >
                Reset to $1B Charter
              </button>
              <button
                type="button"
                onClick={purgeVault}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 text-sm font-medium"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Purge Vault
              </button>
            </div>
          </div>

          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4 space-y-1">
            <div className="text-xs font-medium text-muted-a11y">Current SHA3-512 Merkle Root</div>
            <div className="font-mono text-xs text-sky-300 break-all">{state.merkleRoot}</div>
          </div>

          {/* DAG Topological Execution Sequence */}
          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-100">
                DAG Topological Execution Graph (Deterministic Kahn Order)
              </h2>
              <span className="text-xs text-muted-a11y font-mono">{state.dagSteps.length} acyclic nodes</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Order</th>
                    <th className="py-2 px-3 font-medium">Node</th>
                    <th className="py-2 px-3 font-medium">Fiduciary Division</th>
                    <th className="py-2 px-3 font-medium">Dependencies</th>
                    <th className="py-2 pl-3 font-medium text-right">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {state.dagSteps.map((step) => (
                    <tr key={step.id}>
                      <td className="py-2 pr-3 font-mono tabular-nums text-sky-400">#{step.order}</td>
                      <td className="py-2 px-3 text-slate-100">{step.label}</td>
                      <td className="py-2 px-3 text-xs text-muted-a11y">{step.division}</td>
                      <td className="py-2 px-3 font-mono text-xs text-slate-400">
                        {step.deps.length > 0 ? step.deps.join(', ') : 'ROOT'}
                      </td>
                      <td className="py-2 pl-3 text-right text-xs font-semibold text-emerald-400">{step.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5">
            {state.vault.length === 0 ? (
              <p className="text-sm text-muted-a11y py-6">
                Audit vault is empty. New enterprise actions will start a fresh SHA-256 chain.
              </p>
            ) : (
              <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-800 text-xs text-muted-a11y sticky top-0 bg-[#0d1320]">
                    <tr>
                      <th className="py-2.5 pr-3 font-medium">#</th>
                      <th className="py-2.5 px-3 font-medium">Event</th>
                      <th className="py-2.5 px-3 font-medium">Timestamp</th>
                      <th className="py-2.5 px-3 font-medium">SHA3-512 Hash</th>
                      <th className="py-2.5 pl-3 font-medium text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {state.vault.slice().reverse().slice(0, 80).map((b) => (
                      <tr key={`${b.index}-${b.hash}`}>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-300">{b.index}</td>
                        <td className="py-2.5 px-3 font-mono text-xs text-sky-400 font-semibold">{b.eventType}</td>
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-300 tabular-nums whitespace-nowrap">
                          {b.timestamp.replace('T', ' ').slice(0, 19)}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-400">
                          {b.hash.slice(0, 20)}…
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => setInspectedBlock(b)}
                            className="text-xs font-medium text-sky-400 hover:text-sky-300"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* API INTEROPERABILITY, LUNA THAMES, FEDWIRE & 13F */}
      {tab === 'interop' && <InteropHubView />}

      {/* RISK & STRESS TESTS */}
      {tab === 'risk' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-slate-100">Circuit Breakers</h2>
                <button
                  type="button"
                  onClick={resetBreakers}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  Reset All Breakers
                </button>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Guardrail</th>
                    <th className="py-2 px-3 font-medium">Status</th>
                    <th className="py-2 pl-3 font-medium text-right">Test</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  <tr>
                    <td className="py-3 pr-3 text-slate-200">Volatility Spike Guard</td>
                    <td className={`py-3 px-3 text-xs font-semibold ${state.breakers.tripped ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {state.breakers.tripped ? 'Tripped' : 'Armed'}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => tripBreaker('Volatility spike (>5%)')}
                        className="text-xs font-medium text-amber-300 hover:text-amber-200"
                      >
                        Trip
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 text-slate-200">Collateral PoR / PoL (≥ 1.02)</td>
                    <td className="py-3 px-3 font-mono text-xs text-emerald-400 tabular-nums">
                      {state.custody.collateralRatio.toFixed(3)}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => tripBreaker('Collateral ratio below 1.02')}
                        className="text-xs font-medium text-amber-300 hover:text-amber-200"
                      >
                        Trip
                      </button>
                    </td>
                  </tr>
                  <tr>
                    <td className="py-3 pr-3 text-slate-200">Vault Chain Integrity</td>
                    <td className={`py-3 px-3 text-xs font-semibold ${vaultStatus === 'Error' ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {vaultStatus}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={verifyVault}
                        className="text-xs font-medium text-sky-400 hover:text-sky-300"
                      >
                        Verify
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
              {state.breakers.tripped && (
                <p className="text-xs text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Trading halted: {state.breakers.reason}
                </p>
              )}
            </div>

            <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
              <h2 className="text-lg font-semibold text-slate-100">Execute Stress Test</h2>
              <div className="flex flex-wrap gap-2">
                {stressButtons.map((sb) => (
                  <button
                    key={sb.id}
                    type="button"
                    onClick={() => triggerStressEvent(sb.id)}
                    className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium"
                  >
                    {sb.label}
                  </button>
                ))}
              </div>
              <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3 h-40 overflow-y-auto font-mono text-xs space-y-1">
                {stressLogs.length === 0 ? (
                  <p className="text-slate-500">Trigger any scenario above to test automated trust responses.</p>
                ) : (
                  stressLogs.slice().reverse().map((l, i) => (
                    <div
                      key={`${l.ts}-${i}`}
                      className={l.level === 'err' ? 'text-rose-400' : l.level === 'warn' ? 'text-amber-300' : 'text-emerald-400'}
                    >
                      <span className="text-slate-500 mr-2">{l.ts}</span>
                      {l.msg}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
            <h2 className="text-lg font-semibold text-slate-100">Contingency Response Matrix</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-800 text-xs text-muted-a11y">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Domain</th>
                    <th className="py-2 px-3 font-medium">Scenario</th>
                    <th className="py-2 px-3 font-medium">Automated Mitigation</th>
                    <th className="py-2 pl-3 font-medium text-right">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {CONTINGENCY_MATRIX.map((row) => (
                    <tr key={row[1]}>
                      <td className="py-2.5 pr-3 font-medium text-slate-100">{row[0]}</td>
                      <td className="py-2.5 px-3 text-slate-200">{row[1]}</td>
                      <td className="py-2.5 px-3 text-muted-a11y">{row[2]}</td>
                      <td className="py-2.5 pl-3 text-right text-xs font-semibold text-emerald-400">{row[3]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 13F REGISTRY & IMPORT */}
      {tab === 'registry' && (
        <div className="space-y-6">
          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-semibold text-slate-100">Import Accounts &amp; Other Chats (JSON / CSV / Text)</h2>
              <button
                type="button"
                onClick={() =>
                  setImportText(
                    `Allocate $250,000 conservative trust pool for SSA disability housing\nPNC Custody Desk, institutional.desk@pnc.com, (412) 768-8416\n${EXAMPLE_IMPORT}`
                  )
                }
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Fill Example
              </button>
            </div>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              rows={4}
              aria-label="Paste JSON, CSV, or exported chat text"
              placeholder="Paste JSON array, CSV (name,capital,risk,auto), or exported chat transcripts with contacts/allocations..."
              className="w-full rounded-lg bg-[#090d16] border border-slate-700 p-3 text-xs font-mono text-slate-100"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleImport}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Import & Generate 31 Algos
              </button>
              {importStatus && (
                <span className={`text-sm ${importStatus.ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {importStatus.msg}
                </span>
              )}
            </div>
            {importLogs.length > 0 && (
              <div className="bg-[#090d16] border border-slate-800 rounded-lg p-3 font-mono text-xs text-emerald-400 max-h-32 overflow-y-auto space-y-1">
                {importLogs.slice().reverse().map((l, i) => (
                  <div key={`${l.ts}-${i}`}>
                    <span className="text-slate-500 mr-2">{l.ts}</span>
                    {l.msg}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-100">
                13F & Institutional Contact Registry ({filteredContacts.length} / {CONTACTS.length})
              </h2>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="search"
                  value={contactSearch}
                  onChange={(e) => setContactSearch(e.target.value)}
                  placeholder="Search entity, role, or filing..."
                  aria-label="Search institutional registry"
                  className="min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100 w-full sm:w-72"
                />
              </div>
            </div>
            <div className="overflow-x-auto max-h-[440px] overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-800 text-xs text-muted-a11y sticky top-0 bg-[#0d1320]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Category</th>
                    <th className="py-2 px-3 font-medium">Organization</th>
                    <th className="py-2 px-3 font-medium">Contact</th>
                    <th className="py-2 px-3 font-medium">Email / Phone</th>
                    <th className="py-2 pl-3 font-medium">Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredContacts.map((r, i) => (
                    <tr key={`${r[1]}-${i}`}>
                      <td className="py-2.5 pr-3 text-xs text-slate-300">{r[0]}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-100">{r[1]}</td>
                      <td className="py-2.5 px-3 text-slate-200">{r[2]}</td>
                      <td className="py-2.5 px-3 text-xs font-mono text-slate-300">
                        {r[4] !== 'N/A' ? r[4] : ''} {r[5] !== 'N/A' ? `· ${r[5]}` : ''}
                      </td>
                      <td className="py-2.5 pl-3 text-xs font-mono text-sky-400">{r[6]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* NASDAQ INTERCONNECT */}
      {tab === 'nasdaq' && <NasdaqInteropView />}

      {/* ORGANIZATION PORTAL */}
      {tab === 'portal' && <BaltimoreStackPortalView />}

      {/* CUSTODY & REPORTS */}
      {tab === 'custody' && (
        <div className="space-y-8">
          <ReconciliationView />
          <StatementsView
            statements={statements}
            activity={activity}
            orders={orders}
            trades={trades}
            holdings={holdings}
          />
          <ImageAnalysisView />
        </div>
      )}

      {/* Block Inspector Modal */}
      {inspectedBlock && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="block-modal-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4"
        >
          <div className="surface-panel max-w-2xl w-full rounded-xl bg-[#101724] border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2 id="block-modal-title" className="text-lg font-semibold text-slate-50 font-mono">
                Vault Block #{inspectedBlock.index} — {inspectedBlock.eventType}
              </h2>
              <button
                type="button"
                onClick={() => setInspectedBlock(null)}
                aria-label="Close block inspector"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <pre className="bg-[#090d16] border border-slate-800 rounded-lg p-4 text-xs font-mono text-slate-200 overflow-auto max-h-96">
              {JSON.stringify(inspectedBlock, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
