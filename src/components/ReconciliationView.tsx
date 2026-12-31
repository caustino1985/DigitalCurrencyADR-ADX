import React, { useState, useEffect } from 'react';
import { ReconciliationResult } from '../types';
import { ShieldCheck, AlertOctagon, RefreshCw, CheckCircle2 } from 'lucide-react';

export const ReconciliationView: React.FC = () => {
  const [results, setResults] = useState<ReconciliationResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [lastAuditTime, setLastAuditTime] = useState<string>(new Date().toISOString());
  const [simulationTriggered, setSimulationTriggered] = useState(false);

  const fetchStatus = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/reconciliation/status');
      if (res.ok) {
        const data = await res.json();
        setResults(data.results || []);
        setLastAuditTime(new Date().toISOString());
      }
    } catch (err) {
      console.error('Failed to fetch reconciliation status:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSimulateVariance = () => {
    // Demonstrates the strict breach threshold (< 0.10%)
    setResults((prev) =>
      prev.map((r) =>
        r.asset === 'BTC'
          ? {
              ...r,
              custodyBalance: 221.95,
              variancePct: 0.134,
              status: 'BREACH',
            }
          : r
      )
    );
    setSimulationTriggered(true);
  };

  const handleResolveBreach = () => {
    fetchStatus();
    setSimulationTriggered(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-lg bg-[#0F1C2E] border border-[#1E2E48]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase tracking-wider text-[#C9A961] font-mono font-medium">
              Automated Audit Engine
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs text-slate-400 font-mono">
              Tolerance: ≤ 0.10% Strict Variance
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Custody Reconciliation & Proof of Reserves
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Real-time algorithmic reconciliation between Americana Digital Reserve internal ledgers and qualified custodian cold storage (Coinbase Prime, BitGo, Fireblocks).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchStatus}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-medium rounded bg-[#182B44] hover:bg-[#203756] border border-[#2D4568] text-white transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            Run Reconciliation Audit
          </button>
          {!simulationTriggered ? (
            <button
              onClick={handleSimulateVariance}
              className="px-3 py-2 text-xs font-mono rounded bg-amber-950/70 hover:bg-amber-900 border border-amber-800 text-amber-200 transition-colors"
              title="Test the automated compliance alert engine"
            >
              Simulate Variance Alert
            </button>
          ) : (
            <button
              onClick={handleResolveBreach}
              className="px-3 py-2 text-xs font-mono rounded bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-800 text-emerald-200 transition-colors"
            >
              Resolve & Re-Audit
            </button>
          )}
        </div>
      </div>

      {/* Reconciliation Mathematical Model Box */}
      <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] font-mono text-xs">
        <span className="text-slate-400 block mb-1 uppercase tracking-wider text-[10px]">
          Algorithm 6: Custody Reconciliation Mathematical Proof
        </span>
        <div className="text-[#DFBE76] text-sm font-semibold mb-1">
          Variance_% = (|Ledger_Balance - Custody_Balance| / Ledger_Balance) × 100%
        </div>
        <p className="text-slate-400 text-[11px] font-sans">
          Invariants: Total ledger tokens must strictly match qualified custodian vaulted assets within 10 basis points. Any deviation &gt; 0.10% initiates an automated compliance freeze and issues a regulatory alert.
        </p>
      </div>

      {/* Reconciliation Table */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white tracking-tight">
            Reserve Audit Ledger
          </h2>
          <span className="text-xs font-mono text-slate-400">
            Last Audited: {new Date(lastAuditTime).toLocaleTimeString()}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#1C2F49] text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="pb-3">Asset</th>
                <th className="pb-3 text-right">Internal Ledger Balance</th>
                <th className="pb-3 text-right">Custodian Vault Balance</th>
                <th className="pb-3 text-right">Delta / Variance</th>
                <th className="pb-3 text-right">Tolerance Test</th>
                <th className="pb-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#15243B]">
              {results.map((r) => {
                const isBreach = r.status === 'BREACH';
                return (
                  <tr key={r.asset} className={`hover:bg-[#122238] transition-colors ${isBreach ? 'bg-red-950/20' : ''}`}>
                    <td className="py-3 font-bold text-white text-sm">
                      {r.asset}
                    </td>
                    <td className="py-3 text-right text-slate-200 tabular-nums">
                      {r.asset === 'BTC' || r.asset === 'ETH'
                        ? r.ledgerBalance.toFixed(4)
                        : r.ledgerBalance.toLocaleString()}
                    </td>
                    <td className="py-3 text-right text-slate-200 tabular-nums">
                      {r.asset === 'BTC' || r.asset === 'ETH'
                        ? r.custodyBalance.toFixed(4)
                        : r.custodyBalance.toLocaleString()}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      <span className={isBreach ? 'text-red-400 font-bold' : 'text-slate-300'}>
                        {r.variancePct.toFixed(4)}%
                      </span>
                    </td>
                    <td className="py-3 text-right text-slate-400">
                      ≤ 0.1000%
                    </td>
                    <td className="py-3 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                          isBreach
                            ? 'bg-red-950 text-red-300 border border-red-800'
                            : 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                        }`}
                      >
                        {isBreach ? (
                          <>
                            <AlertOctagon className="w-3 h-3 text-red-400" />
                            <span>BREACH</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            <span>RECONCILED</span>
                          </>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
