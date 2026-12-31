import React, { useState, useEffect } from 'react';
import { AuditLog } from '../types';
import { ShieldAlert, Database, History, RefreshCw, KeyRound, CheckCircle } from 'lucide-react';

export const AdminView: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [adminMetrics, setAdminMetrics] = useState<any>(null);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [logsRes, metricsRes] = await Promise.all([
        fetch('/api/admin/audit-logs'),
        fetch('/api/admin/metrics'),
      ]);

      if (logsRes.ok) {
        const data = await logsRes.json();
        setLogs(data.logs || []);
      }
      if (metricsRes.ok) {
        const m = await metricsRes.json();
        setAdminMetrics(m);
      }
    } catch (err) {
      console.error('Failed to fetch admin data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="space-y-6">
      <div className="p-5 rounded-lg bg-[#0F1C2E] border border-[#1E2E48] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase tracking-wider text-amber-400 font-mono font-medium">
              Chief Risk Officer (CRO) Console
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs text-slate-400 font-mono">Privileged Clearance: Level 4</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Reserve Administration & Audit Journal
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            System invariants, pool parameter enforcement, and immutable regulatory event logging.
          </p>
        </div>

        <button
          onClick={fetchData}
          disabled={isLoading}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-medium rounded bg-[#182B44] hover:bg-[#203756] border border-[#2D4568] text-white transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh Audit Trail
        </button>
      </div>

      {/* Reserve System Invariants Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
        <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
          <span className="text-xs text-slate-400 block mb-1">Total Member Claims</span>
          <span className="text-xl font-bold text-white tabular-nums">$500,000,000.00</span>
          <span className="text-[11px] text-slate-500 block mt-1">Statutory Pool Baseline</span>
        </div>

        <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
          <span className="text-xs text-slate-400 block mb-1">Seed Capital Backing</span>
          <span className="text-xl font-bold text-[#DFBE76] tabular-nums">$350,000,000.00</span>
          <span className="text-[11px] text-emerald-400 block mt-1">70.0% Initial LTV</span>
        </div>

        <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
          <span className="text-xs text-slate-400 block mb-1">Active Ledger Accounts</span>
          <span className="text-xl font-bold text-white tabular-nums">2 Accredited</span>
          <span className="text-[11px] text-slate-500 block mt-1">Institutional Whitelist</span>
        </div>

        <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
          <span className="text-xs text-slate-400 block mb-1">Compliance Engine</span>
          <span className="text-xl font-bold text-emerald-400">100% NOMINAL</span>
          <span className="text-[11px] text-slate-500 block mt-1">0 Tolerance Invariant Breaches</span>
        </div>
      </div>

      {/* Target Asset Allocation Configuration Matrix */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
        <h2 className="text-sm font-semibold text-white tracking-tight uppercase font-mono mb-3">
          Reserve Capital Deployment Matrix
        </h2>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 font-mono text-xs">
          <div className="p-3 bg-[#112035] rounded border border-[#1F334E]">
            <span className="text-slate-400 block text-[11px]">USDC/USDT Stablecoin</span>
            <span className="text-white font-bold text-base mt-1 block">42.86%</span>
            <span className="text-[10px] text-slate-500">$150,000,000.00</span>
          </div>

          <div className="p-3 bg-[#112035] rounded border border-[#1F334E]">
            <span className="text-slate-400 block text-[11px]">Tokenized T-Bills (RWA)</span>
            <span className="text-[#DFBE76] font-bold text-base mt-1 block">42.86%</span>
            <span className="text-[10px] text-slate-500">$150,000,000.00</span>
          </div>

          <div className="p-3 bg-[#112035] rounded border border-[#1F334E]">
            <span className="text-slate-400 block text-[11px]">Bitcoin (BTC)</span>
            <span className="text-white font-bold text-base mt-1 block">6.86%</span>
            <span className="text-[10px] text-slate-500">$24,000,000.00</span>
          </div>

          <div className="p-3 bg-[#112035] rounded border border-[#1F334E]">
            <span className="text-slate-400 block text-[11px]">Ethereum (ETH)</span>
            <span className="text-white font-bold text-base mt-1 block">4.57%</span>
            <span className="text-[10px] text-slate-500">$16,000,000.00</span>
          </div>

          <div className="p-3 bg-[#112035] rounded border border-[#1F334E]">
            <span className="text-slate-400 block text-[11px]">Operating Reserve</span>
            <span className="text-white font-bold text-base mt-1 block">2.85%</span>
            <span className="text-[10px] text-slate-500">$10,000,000.00</span>
          </div>
        </div>
      </div>

      {/* Immutable Audit Log Table */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#C9A961]" />
            <h2 className="text-base font-semibold text-white tracking-tight">
              Regulatory Audit Journal (WORM Compliant)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">
            {logs.length} Logged Transactions
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#1C2F49] text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="pb-3">Timestamp</th>
                <th className="pb-3">Action</th>
                <th className="pb-3">Method & Path</th>
                <th className="pb-3">User ID</th>
                <th className="pb-3 text-right">IP Address</th>
                <th className="pb-3 text-right">HTTP Status</th>
                <th className="pb-3 text-right">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#15243B]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#122238] transition-colors">
                  <td className="py-2.5 text-slate-400">
                    {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </td>
                  <td className="py-2.5 font-bold text-white">{log.action}</td>
                  <td className="py-2.5 text-slate-300">
                    <span className="text-slate-500 mr-1.5">{log.method}</span>
                    <span>{log.path}</span>
                  </td>
                  <td className="py-2.5 text-[#DFBE76]">{log.userId || 'system'}</td>
                  <td className="py-2.5 text-right text-slate-400">{log.ip}</td>
                  <td className="py-2.5 text-right">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        log.statusCode < 300
                          ? 'bg-emerald-950 text-emerald-300'
                          : 'bg-red-950 text-red-300'
                      }`}
                    >
                      {log.statusCode}
                    </span>
                  </td>
                  <td className="py-2.5 text-right text-slate-400 tabular-nums">
                    {log.durationMs}ms
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
