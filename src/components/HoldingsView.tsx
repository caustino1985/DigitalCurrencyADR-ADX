import React from 'react';
import { Holding } from '../types';
import { ShieldCheck, ExternalLink, ArrowDownLeft, ArrowUpRight } from 'lucide-react';

interface HoldingsViewProps {
  holdings: Holding[];
  onRefresh: () => void;
  onNavigate: (view: string) => void;
}

export const HoldingsView: React.FC<HoldingsViewProps> = ({
  holdings,
  onRefresh,
  onNavigate,
}) => {
  const totalValue = holdings.reduce((sum, h) => sum + h.valueUsd, 0) || 1;

  const formatUSD = (val: number) =>
    `$${val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-lg bg-[#0F1C2E] border border-[#1E2E48]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase tracking-wider text-[#C9A961] font-mono font-medium">
              Custody Registry
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs text-slate-400 font-mono">Total Valuation: {formatUSD(totalValue)}</span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Asset Holdings & Custodian Breakdown
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Segregated multi-custodian digital asset and real-world asset (RWA) allocations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onRefresh}
            className="px-3.5 py-2 text-xs font-mono font-medium rounded bg-[#182B44] hover:bg-[#203756] border border-[#2D4568] text-white transition-colors"
          >
            Refresh Balances
          </button>
          <button
            onClick={() => onNavigate('reconciliation')}
            className="px-3.5 py-2 text-xs font-mono font-semibold rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors"
          >
            Audit Reconciliation →
          </button>
        </div>
      </div>

      {/* Holdings Table */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#1C2F49] text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="pb-3">Asset</th>
                <th className="pb-3">Type</th>
                <th className="pb-3 text-right">Quantity</th>
                <th className="pb-3 text-right">Spot Price (USD)</th>
                <th className="pb-3 text-right">Total Value (USD)</th>
                <th className="pb-3 text-right">Weight</th>
                <th className="pb-3 text-right">Qualified Custodian</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#15243B]">
              {holdings.map((h) => {
                const weight = ((h.valueUsd / totalValue) * 100).toFixed(2);
                return (
                  <tr key={h.id} className="hover:bg-[#122238] transition-colors">
                    <td className="py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded bg-[#182A43] border border-[#263E63] flex items-center justify-center font-bold text-[10px] text-[#DFBE76]">
                          {h.asset.slice(0, 3)}
                        </span>
                        <div>
                          <span className="font-bold text-white text-sm block">{h.asset}</span>
                          <span className="text-[10px] text-slate-400 font-sans">
                            {h.asset === 'BTC' ? 'Bitcoin Native' :
                             h.asset === 'ETH' ? 'Ethereum Mainnet' :
                             h.asset === 'USDC' ? 'USD Coin (Centre Consortium)' :
                             h.asset === 'USDT' ? 'Tether USD (Tether Ltd)' :
                             h.asset === 'tBILL' ? 'Short-Term US Treasuries (RWA)' :
                             h.asset === 'tBOND' ? 'Tokenized Yield Bond' : 'Reserve Interest'}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 text-slate-300">
                      {h.asset === 'BTC' || h.asset === 'ETH' ? 'Digital Commodity' :
                       h.asset === 'USDC' || h.asset === 'USDT' ? 'Fiat Stablecoin' :
                       h.asset === 'tBILL' || h.asset === 'tBOND' ? 'Tokenized RWA' : 'Reserve Token'}
                    </td>
                    <td className="py-3.5 text-right font-medium text-white tabular-nums">
                      {h.asset === 'BTC' || h.asset === 'ETH' ? h.quantity.toFixed(4) : h.quantity.toLocaleString()}
                    </td>
                    <td className="py-3.5 text-right text-slate-300 tabular-nums">
                      ${h.priceUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3.5 text-right font-bold text-[#DFBE76] tabular-nums">
                      {formatUSD(h.valueUsd)}
                    </td>
                    <td className="py-3.5 text-right">
                      <span className="px-2 py-0.5 rounded text-[11px] bg-[#12243A] border border-[#1E3758] text-slate-200 tabular-nums">
                        {weight}%
                      </span>
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5 text-slate-300">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        <span>{h.custodian}</span>
                      </div>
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
