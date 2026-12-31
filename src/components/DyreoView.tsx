import React, { useState, useMemo } from 'react';
import {
  Building2,
  Zap,
  TrendingUp,
  ShieldCheck,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Activity,
  FlaskConical,
  HeartPulse,
  Home,
  DollarSign,
  Layers,
  Sparkles,
  ArrowRight,
  Info,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  BarChart,
  Bar,
} from 'recharts';
import { DyreoAssetClass } from '../types.ts';
import { DYREO_ASSET_CLASSES, DEFAULT_MORTALITY_METRICS, simulateDyreo } from '../services/trustService.ts';

export const DyreoView: React.FC = () => {
  // Asset weights state (must sum to 1.0)
  const [housingWeight, setHousingWeight] = useState<number>(0.45);
  const [hivZincWeight, setHivZincWeight] = useState<number>(0.20);
  const [fixedWeight, setFixedWeight] = useState<number>(0.25);
  const [liquidWeight, setLiquidWeight] = useState<number>(0.10);

  // DYREO Tuning parameters (alpha = return, beta = impact, gamma = risk aversion)
  const [alphaReturn, setAlphaReturn] = useState<number>(0.5);
  const [betaImpact, setBetaImpact] = useState<number>(0.3);
  const [gammaRisk, setGammaRisk] = useState<number>(0.2);
  const [horizonYears, setHorizonYears] = useState<number>(25);

  // Mortality & HIV-Zinc R&D tuning parameters
  const [hivRnDBudget, setHivRnDBudget] = useState<number>(28400000);
  const [clinicalTrialsActive, setClinicalTrialsActive] = useState<number>(4);
  const [mortalityTargetRate, setMortalityTargetRate] = useState<number>(0.001);

  // Total weight normalization check
  const totalWeight = useMemo(() => {
    return Number((housingWeight + hivZincWeight + fixedWeight + liquidWeight).toFixed(3));
  }, [housingWeight, hivZincWeight, fixedWeight, liquidWeight]);

  // Run simulation
  const simulation = useMemo(() => {
    return simulateDyreo(
      324850000,
      horizonYears,
      {
        housing: housingWeight,
        hivZincRnD: hivZincWeight,
        fixedIncome: fixedWeight,
        liquidity: liquidWeight,
      },
      alphaReturn,
      betaImpact,
      gammaRisk
    );
  }, [housingWeight, hivZincWeight, fixedWeight, liquidWeight, alphaReturn, betaImpact, gammaRisk, horizonYears]);

  // Dynamic Mortality Solvency & HIV-Zinc Impact Evaluator
  const dynamicMortalityImpact = useMemo(() => {
    const budgetFactor = hivRnDBudget / 28400000;
    const trialFactor = clinicalTrialsActive / 4;
    const projectedRate = Math.max(
      0.0001,
      Number((mortalityTargetRate / Math.max(0.5, budgetFactor * 0.6 + trialFactor * 0.4)).toFixed(4))
    );
    const reductionEfficacyPct = Number(Math.min(99.999, 100 - (projectedRate / 45.0) * 100).toFixed(3));
    const estimatedLivesSaved = Math.round(
      DEFAULT_MORTALITY_METRICS.livesSavedAnnual * (0.7 + budgetFactor * 0.15 + trialFactor * 0.15)
    );
    return {
      projectedRate,
      reductionEfficacyPct,
      estimatedLivesSaved,
      passesStandard: projectedRate <= 0.005,
    };
  }, [hivRnDBudget, clinicalTrialsActive, mortalityTargetRate]);

  const formatUSD = (val: number) =>
    `$${val.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  const chartData = useMemo(() => {
    return simulation.yearlyTrajectory.map((y: any) => ({
      year: `Yr ${y.year}`,
      corpusMillions: Number((y.corpusEnd / 1000000).toFixed(2)),
      fiveYearAvgMillions: Number((y.fiveYearAvgCorpus / 1000000).toFixed(2)),
      distributionMillions: Number((y.actualDistribution / 1000000).toFixed(2)),
      spendCapMillions: Number((y.spendLimit / 1000000).toFixed(2)),
      netNoiMillions: Number((y.netNoi / 1000000).toFixed(2)),
      retainedCompoundingMillions: Number((y.retainedCompoundedGrowth / 1000000).toFixed(2)),
      deathsAverted: y.preventableDeathsAverted,
      mortalityRate: y.actuarialMortalityRate,
    }));
  }, [simulation]);

  return (
    <div className="space-y-6">
      {/* Title & Mathematical Formulation Banner */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0C192C] to-[#0A1526] border border-[#1E3658] shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                Optimization Formulation
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-xs text-slate-400 font-mono">UPIA § 2 Fiduciary Prudence</span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              DYREO Algorithm: Dynamic Yield & Real Estate Optimization
            </h1>
            <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
              Solves the multi-period constrained portfolio optimization problem maximizing financial yield $\mu$, social utility $s$, and minimizing covariance risk $\Sigma$:
            </p>
            <div className="mt-3 p-3 rounded-lg bg-[#070F1B] border border-[#172B45] font-mono text-xs text-emerald-300 overflow-x-auto">
              <span className="text-slate-400">max_w</span> [ <span className="text-amber-300">α w^T μ</span> + <span className="text-cyan-300">β w^T s</span> - <span className="text-rose-400">γ w^T Σ w</span> ]
              <span className="text-slate-400 ml-4 font-sans text-[11px]">
                subject to: w^T s ≥ S_min, P(w^T r &lt; -δ) ≤ ε, w_i ∈ [w_min, w_max], Σ w_i = 1
              </span>
            </div>
          </div>

          <div className="bg-[#112338] p-4 rounded-xl border border-[#1F3E64] shrink-0 text-right font-mono">
            <div className="text-[11px] text-slate-400 uppercase">Blended Net Yield (NOI)</div>
            <div className="text-2xl font-extrabold text-emerald-400">{simulation.netYieldPct}%</div>
            <div className="text-[11px] text-slate-400 mt-0.5">Gross: {simulation.blendedGrossYieldPct}% • OpEx: 0.95%</div>
            <div className="text-[10px] text-cyan-300 mt-1">Downside Drawdown Risk: {simulation.downsideRiskProbabilityPct}%</div>
          </div>
        </div>
      </div>

      {/* Interactive Controls & Asset Allocation Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sliders Panel */}
        <div className="lg:col-span-2 p-5 rounded-xl bg-[#0B1626] border border-[#1B2F4C] space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[#16273E]">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-bold text-white font-mono uppercase tracking-wide">
                Asset Allocation Bounds & Portfolio Weights
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-400">Total Sum:</span>
              <span
                className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                  totalWeight === 1.0 ? 'bg-emerald-950 text-emerald-300 border border-emerald-800' : 'bg-rose-950 text-rose-300 border border-rose-800'
                }`}
              >
                {(totalWeight * 100).toFixed(1)}%
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {/* Housing Slider */}
            <div className="p-3.5 rounded-lg bg-[#0E1B2E] border border-[#182C48] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Home className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-semibold text-white">Sustainable Housing & Rowhomes</span>
                </div>
                <div className="text-xs font-mono text-emerald-400 font-bold">
                  {(housingWeight * 100).toFixed(1)}%{' '}
                  <span className="text-slate-400 font-normal">
                    ({formatUSD(324850000 * housingWeight)})
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="0.30"
                max="0.60"
                step="0.01"
                value={housingWeight}
                onChange={(e) => setHousingWeight(parseFloat(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>Statutory Bound: 40% - 50%</span>
                <span className={housingWeight >= 0.40 && housingWeight <= 0.50 ? 'text-emerald-400' : 'text-amber-400'}>
                  {housingWeight >= 0.40 && housingWeight <= 0.50 ? 'Compliant with UDTA' : 'Out of Bounds'}
                </span>
                <span>Target Yield: 6.5% - 8.5% (Current: 7.8%)</span>
              </div>
            </div>

            {/* HIV-Zinc R&D Slider */}
            <div className="p-3.5 rounded-lg bg-[#0E1B2E] border border-[#182C48] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-semibold text-white">HIV-Zinc Eradication R&D & Therapeutics</span>
                </div>
                <div className="text-xs font-mono text-cyan-400 font-bold">
                  {(hivZincWeight * 100).toFixed(1)}%{' '}
                  <span className="text-slate-400 font-normal">
                    ({formatUSD(324850000 * hivZincWeight)})
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="0.10"
                max="0.35"
                step="0.01"
                value={hivZincWeight}
                onChange={(e) => setHivZincWeight(parseFloat(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>Statutory Bound: 15% - 25%</span>
                <span className={hivZincWeight >= 0.15 && hivZincWeight <= 0.25 ? 'text-emerald-400' : 'text-amber-400'}>
                  {hivZincWeight >= 0.15 && hivZincWeight <= 0.25 ? 'Compliant with UDTA' : 'Out of Bounds'}
                </span>
                <span>Target Yield: 7.5% - 11.0% (Current: 9.4%)</span>
              </div>
            </div>

            {/* Sovereign Fixed Income Slider */}
            <div className="p-3.5 rounded-lg bg-[#0E1B2E] border border-[#182C48] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-semibold text-white">Sovereign TIPS & AAA Municipal Bonds</span>
                </div>
                <div className="text-xs font-mono text-cyan-400 font-bold">
                  {(fixedWeight * 100).toFixed(1)}%{' '}
                  <span className="text-slate-400 font-normal">
                    ({formatUSD(324850000 * fixedWeight)})
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="0.15"
                max="0.40"
                step="0.01"
                value={fixedWeight}
                onChange={(e) => setFixedWeight(parseFloat(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>Statutory Bound: 20% - 30%</span>
                <span className={fixedWeight >= 0.20 && fixedWeight <= 0.30 ? 'text-emerald-400' : 'text-amber-400'}>
                  {fixedWeight >= 0.20 && fixedWeight <= 0.30 ? 'Compliant with UDTA' : 'Out of Bounds'}
                </span>
                <span>Target Yield: 4.5% - 5.5% (Current: 5.1%)</span>
              </div>
            </div>

            {/* Liquid Reserves Slider */}
            <div className="p-3.5 rounded-lg bg-[#0E1B2E] border border-[#182C48] space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-emerald-300" />
                  <span className="text-xs font-semibold text-white">Liquid Operational Triage Reserves</span>
                </div>
                <div className="text-xs font-mono text-emerald-300 font-bold">
                  {(liquidWeight * 100).toFixed(1)}%{' '}
                  <span className="text-slate-400 font-normal">
                    ({formatUSD(324850000 * liquidWeight)})
                  </span>
                </div>
              </div>
              <input
                type="range"
                min="0.02"
                max="0.25"
                step="0.01"
                value={liquidWeight}
                onChange={(e) => setLiquidWeight(parseFloat(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] font-mono text-slate-400">
                <span>Statutory Bound: 5% - 15%</span>
                <span className={liquidWeight >= 0.05 && liquidWeight <= 0.15 ? 'text-emerald-400' : 'text-amber-400'}>
                  {liquidWeight >= 0.05 && liquidWeight <= 0.15 ? 'Compliant with UDTA' : 'Out of Bounds'}
                </span>
                <span>Target Yield: 4.0% - 4.5% (Current: 4.35%)</span>
              </div>
            </div>
          </div>

          {/* Quick Preset Buttons */}
           <div className="flex flex-wrap items-center gap-2 pt-2 text-xs font-mono">
            <span className="text-slate-400">Optimal Presets:</span>
            <button
              onClick={() => {
                setHousingWeight(0.45);
                setHivZincWeight(0.20);
                setFixedWeight(0.25);
                setLiquidWeight(0.10);
              }}
              className="px-2.5 py-1 rounded bg-[#162C47] hover:bg-[#1E3C62] text-white transition-colors"
            >
              Statutory Benchmark (45/20/25/10)
            </button>
            <button
              onClick={() => {
                setHousingWeight(0.50);
                setHivZincWeight(0.20);
                setFixedWeight(0.20);
                setLiquidWeight(0.10);
              }}
              className="px-2.5 py-1 rounded bg-[#162C47] hover:bg-[#1E3C62] text-white transition-colors"
            >
              Max Housing & Social Impact (50/20/20/10)
            </button>
            <button
              onClick={() => {
                setHousingWeight(0.40);
                setHivZincWeight(0.20);
                setFixedWeight(0.30);
                setLiquidWeight(0.10);
              }}
              className="px-2.5 py-1 rounded bg-[#162C47] hover:bg-[#1E3C62] text-white transition-colors"
            >
              Defensive Capital Preservation (40/20/30/10)
            </button>
          </div>
        </div>

        {/* Operational Constraints Checklist & Tuning Weights */}
        <div className="p-5 rounded-xl bg-[#0B1626] border border-[#1B2F4C] space-y-4">
          <div className="pb-3 border-b border-[#16273E]">
            <h3 className="text-xs font-bold text-white font-mono uppercase tracking-wide">
              Operational Constraints Audit
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Live statutory enforcement under UDTA § 105
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="p-2.5 rounded bg-[#0D1B2D] border border-[#1A314E] flex items-start gap-2.5">
              {simulation.constraintDetails.boundsRespected ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-xs font-semibold text-white">Asset Allocation Bounds</div>
                <div className="text-[11px] text-slate-400">
                  Housing [40-50%], Energy [15-25%], Fixed [20-30%], Cash [5-15%]
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded bg-[#0D1B2D] border border-[#1A314E] flex items-start gap-2.5">
              {simulation.constraintDetails.socialImpactMet ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-xs font-semibold text-white">Minimum Social Impact (S_min)</div>
                <div className="text-[11px] text-slate-400">
                  w^T s ≥ 85.0 points across environmental & housing indicators
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded bg-[#0D1B2D] border border-[#1A314E] flex items-start gap-2.5">
              {simulation.constraintDetails.capitalPreservationMet ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-xs font-semibold text-white">Capital Preservation (ε ≤ 5%)</div>
                <div className="text-[11px] text-slate-400">
                  P(w^T r &lt; -δ) = {simulation.downsideRiskProbabilityPct}% downside risk
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded bg-[#0D1B2D] border border-[#1A314E] flex items-start gap-2.5">
              {simulation.constraintDetails.fullInvestmentMet ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-xs font-semibold text-white">Full Investment Constraint</div>
                <div className="text-[11px] text-slate-400">
                  Σ w_i = 100% (Current: {(totalWeight * 100).toFixed(1)}%)
                </div>
              </div>
            </div>
          </div>

          {/* DYREO Objective Weights Tuning */}
          <div className="pt-3 border-t border-[#16273E] space-y-3">
            <div className="text-xs font-bold text-white font-mono uppercase">
              Tuning Weights (α, β, γ)
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono text-slate-300">
                <span>Return Weight (α):</span>
                <span className="text-amber-400 font-bold">{alphaReturn}</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="0.9"
                step="0.05"
                value={alphaReturn}
                onChange={(e) => setAlphaReturn(parseFloat(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono text-slate-300">
                <span>Social Impact Weight (β):</span>
                <span className="text-cyan-400 font-bold">{betaImpact}</span>
              </div>
              <input
                type="range"
                min="0.1"
                max="0.9"
                step="0.05"
                value={betaImpact}
                onChange={(e) => setBetaImpact(parseFloat(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-xs font-mono text-slate-300">
                <span>Risk Aversion Weight (γ):</span>
                <span className="text-rose-400 font-bold">{gammaRisk}</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.8"
                step="0.05"
                value={gammaRisk}
                onChange={(e) => setGammaRisk(parseFloat(e.target.value))}
                className="w-full accent-rose-500 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Actuarial Mortality Solvency & HIV-Zinc Impact Evaluator */}
      <div className="p-6 rounded-xl bg-[#091422] border border-[#193252] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#14263E]">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
              <span>Zero-Mortality Mandate · HIV-Zinc Bioinorganic Therapeutics</span>
            </div>
            <h2 className="text-lg font-bold text-white tracking-tight mt-1">
              Actuarial Mortality Reduction &amp; HIV-Zinc R&amp;D Impact Model
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Calibrates perpetual trust yield deployment toward eliminating administrative and clinical mortality:
              <span className="font-mono text-emerald-300 block mt-1">
                M_actuarial(t) = M_0 · exp(-λ · Efficacy_Zinc · t) &rarr; 0.000 per 1k
              </span>
            </p>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0F2238] border border-[#1D4068] text-right font-mono tabular-nums shrink-0">
            <div className="text-[11px] text-slate-400 uppercase">Projected Mortality Rate</div>
            <div className="text-2xl font-bold text-emerald-400">
              {dynamicMortalityImpact.projectedRate} <span className="text-xs font-normal text-slate-300">per 1k</span>
            </div>
            <div className="text-xs font-semibold mt-0.5 flex items-center justify-end gap-1 text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {dynamicMortalityImpact.passesStandard ? 'APPROACHING ZERO' : 'REQUIRES BOOST'} ({dynamicMortalityImpact.reductionEfficacyPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* Interactive HIV-Zinc & Mortality Parameters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="p-3 rounded-lg bg-[#0C192A] border border-[#182C46]">
            <label className="text-[11px] font-mono text-slate-400 block mb-1">HIV-Zinc R&amp;D Allocation ($ USD)</label>
            <input
              type="number"
              step="1000000"
              value={hivRnDBudget}
              onChange={(e) => setHivRnDBudget(Math.max(5000000, parseInt(e.target.value) || 5000000))}
              className="w-full bg-[#08121E] border border-[#1E3758] rounded p-1.5 text-xs font-mono tabular-nums text-white"
            />
            <div className="text-[10px] text-slate-400 mt-1">SAMT-19 &amp; DC Vaccine Endowment</div>
          </div>

          <div className="p-3 rounded-lg bg-[#0C192A] border border-[#182C46]">
            <label className="text-[11px] font-mono text-slate-400 block mb-1">Active Clinical Trials</label>
            <input
              type="number"
              min="1"
              max="12"
              value={clinicalTrialsActive}
              onChange={(e) => setClinicalTrialsActive(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-full bg-[#08121E] border border-[#1E3758] rounded p-1.5 text-xs font-mono tabular-nums text-white"
            />
            <div className="text-[10px] text-slate-400 mt-1">Phase I / II &amp; Preclinical Sanctuaries</div>
          </div>

          <div className="p-3 rounded-lg bg-[#0C192A] border border-[#182C46]">
            <label className="text-[11px] font-mono text-slate-400 block mb-1">Baseline Target Ceiling (/1k)</label>
            <input
              type="number"
              step="0.0005"
              min="0.0001"
              value={mortalityTargetRate}
              onChange={(e) => setMortalityTargetRate(Math.max(0.0001, parseFloat(e.target.value) || 0.0001))}
              className="w-full bg-[#08121E] border border-[#1E3758] rounded p-1.5 text-xs font-mono tabular-nums text-white"
            />
            <div className="text-[10px] text-slate-400 mt-1">Statutory Near-Zero Envelope</div>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[#0E1C2E] border border-[#1A3352] flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
          <div className="flex items-center gap-2">
            <FlaskConical className="w-4 h-4 text-cyan-400" />
            <span className="text-slate-300">
              Active Bioinorganic Protocols: <strong className="text-white">{clinicalTrialsActive} Programs (0% Host DSB)</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-emerald-400" />
            <span className="text-slate-300">
              Annual Mortality Averted: <strong className="text-emerald-400">{dynamicMortalityImpact.estimatedLivesSaved.toLocaleString()} lives/yr</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-400" />
            <span className="text-slate-300">
              Reduction Efficacy: <strong className="text-white">{dynamicMortalityImpact.reductionEfficacyPct}%</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Trajectory Simulation Chart */}
      <div className="p-6 rounded-xl bg-[#0A1422] border border-[#1B2F4A] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#16273E]">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">
              {horizonYears}-Year Multi-Period Solvency Trajectory
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulated under the 5-year smoothed 5% spend rule. Notice how excess yield above 5% retains and compounds into the preservation core.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono">
            <span className="text-slate-400">Simulation Horizon:</span>
            {[10, 25, 50].map((h) => (
              <button
                key={h}
                onClick={() => setHorizonYears(h)}
                className={`px-2.5 py-1 rounded transition-colors ${
                  horizonYears === h ? 'bg-emerald-600 text-white font-bold' : 'bg-[#122338] text-slate-400 hover:text-white'
                }`}
              >
                {h}y
              </button>
            ))}
          </div>
        </div>

        <div className="h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 10, right: 30, left: 10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#162942" />
              <XAxis dataKey="year" stroke="#64748B" tick={{ fontSize: 11, fontFamily: 'monospace' }} />
              <YAxis
                stroke="#64748B"
                tick={{ fontSize: 11, fontFamily: 'monospace' }}
                tickFormatter={(v) => `$${v}M`}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    const d = payload[0].payload;
                    return (
                      <div className="bg-[#091322]/95 border border-[#1E3858] p-3 rounded-lg shadow-2xl text-xs font-mono">
                        <div className="font-bold text-white border-b border-[#1A314E] pb-1 mb-2">{label}</div>
                        <div className="space-y-1 text-slate-300">
                          <div>Corpus: <span className="font-bold text-emerald-400">${d.corpusMillions}M</span></div>
                          <div>5-Yr Smoothed Avg: <span className="text-slate-200">${d.fiveYearAvgMillions}M</span></div>
                          <div>Distribution (5% Cap): <span className="text-amber-400">${d.distributionMillions}M</span></div>
                          <div>Net Operating Income: <span className="text-cyan-400">${d.netNoiMillions}M</span></div>
                          <div>Retained Compounding: <span className="text-emerald-300">+${d.retainedCompoundingMillions}M</span></div>
                          <div className="text-emerald-400 pt-1 border-t border-[#182C46]">
                            Lives Saved: {d.deathsAverted.toLocaleString()}
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Legend formatter={(val) => <span className="text-xs font-mono text-slate-300">{val}</span>} />
              <Line type="monotone" dataKey="corpusMillions" name="Total Corpus ($M)" stroke="#10B981" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="fiveYearAvgMillions" name="5-Yr Smoothed Corpus ($M)" stroke="#34D399" strokeDasharray="3 3" dot={false} />
              <Line type="monotone" dataKey="distributionMillions" name="Actual Spend ($M)" stroke="#F59E0B" strokeWidth={2} dot={false} />
              <Line type="monotone" dataKey="spendCapMillions" name="Statutory Spend Cap ($M)" stroke="#EF4444" strokeDasharray="5 5" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};
