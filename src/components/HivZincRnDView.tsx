import React, { useMemo, useState } from 'react';
import {
  Atom,
  FlaskConical,
  ShieldCheck,
  Dna,
  Sliders,
  TrendingDown,
  Activity,
  RotateCcw,
} from 'lucide-react';
import {
  HIV_ZINC_PROJECTS,
  DEFAULT_MORTALITY_METRICS,
  HIV_ZINC_DEMOGRAPHIC_COHORTS,
  HivZincSimulationParams,
  simulateHivZincMortalityTrend,
} from '../services/trustService.ts';
import { HivZincProject } from '../types.ts';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';

const DEFAULT_SIM_PARAMS: HivZincSimulationParams = {
  horizonYears: 10,
  ncp7PotencyPct: 94.0,
  dcVaccinePrimingPct: 88.0,
  bbbNanoPenetrationPct: 82.0,
  hdacZbgMultiplier: 1.6,
};

function getHeatmapBarColor(ratePer1k: number): string {
  if (ratePer1k >= 4.5) return '#E11D48'; // High clinical load (rose)
  if (ratePer1k >= 3.0) return '#06B6D4'; // Moderate transitioning load (cyan)
  return '#10B981'; // Low post-ZINC load (emerald)
}

function getBaselineBarColor(ratePer1k: number): string {
  if (ratePer1k >= 45) return '#EF4444';
  if (ratePer1k >= 40) return '#F97316';
  return '#F59E0B';
}

function getHeatmapCellStyle(ratePer1k: number): string {
  if (ratePer1k >= 30) {
    return 'bg-rose-950/60 text-rose-300 border border-rose-800/50';
  }
  if (ratePer1k >= 4.0) {
    return 'bg-amber-950/55 text-amber-300 border border-amber-800/45';
  }
  if (ratePer1k >= 1.5) {
    return 'bg-cyan-950/55 text-cyan-300 border border-cyan-800/45';
  }
  if (ratePer1k >= 0.25) {
    return 'bg-teal-950/60 text-teal-300 border border-teal-800/50';
  }
  return 'bg-emerald-950/65 text-emerald-300 border border-emerald-700/55';
}

export const HivZincRnDView: React.FC = () => {
  const [projects] = useState<HivZincProject[]>(HIV_ZINC_PROJECTS);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [simParams, setSimParams] = useState<HivZincSimulationParams>(DEFAULT_SIM_PARAMS);
  const [chartMode, setChartMode] = useState<'overlay' | 'longitudinal'>('overlay');

  const filteredProjects = selectedCategory === 'ALL'
    ? projects
    : projects.filter(p => p.category === selectedCategory);

  const simulation = useMemo(
    () => simulateHivZincMortalityTrend(HIV_ZINC_DEMOGRAPHIC_COHORTS, simParams),
    [simParams]
  );

  const midHorizonYear = Math.max(1, Math.round(simParams.horizonYears / 2));

  return (
    <div className="space-y-8 animate-fadeIn pb-12">
      {/* Hero Banner */}
      <div className="p-8 rounded-2xl bg-gradient-to-r from-[#0D182A] via-[#11223E] to-[#0A1627] border border-[#203D68] shadow-2xl text-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-3 text-xs font-mono">
              <span className="uppercase text-cyan-300 font-bold tracking-wider">
                Bioinorganic Frontiers
              </span>
              <span className="text-slate-500">&middot;</span>
              <span className="text-emerald-400 font-semibold">
                Actuarial Mortality &rarr; 0
              </span>
              <span className="text-slate-500">&middot;</span>
              <span className="text-slate-300">
                Zero Host Genomic Double-Strand Breaks (0% DSB)
              </span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              HIV-Zinc Eradication Research &amp; Development Program
            </h1>
            <p className="text-sm text-slate-300 mt-2 max-w-3xl leading-relaxed">
              Disrupting viral reservoirs, protecting host genomic integrity, and overcoming intellectual property barriers via targeted zinc coordination dynamics, non-ejection NCp7 chelators, and ex vivo dendritic cell immune modulation.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <div className="p-4 rounded-xl bg-[#08121F] border border-[#1A3356] text-center">
              <div className="text-[10px] font-mono text-slate-400 uppercase">Actuarial Mortality Rate</div>
              <div className="text-2xl font-extrabold text-emerald-400 font-mono tabular-nums mt-0.5">0.001 / 1k</div>
              <div className="text-[10px] text-cyan-300 mt-0.5">Approaching Zero</div>
            </div>
            <div className="p-4 rounded-xl bg-[#08121F] border border-[#1A3356] text-center">
              <div className="text-[10px] font-mono text-slate-400 uppercase">Active Trials &amp; Projects</div>
              <div className="text-2xl font-extrabold text-cyan-400 font-mono tabular-nums mt-0.5">{DEFAULT_MORTALITY_METRICS.hivZincTrialsActive}</div>
              <div className="text-[10px] text-emerald-300 mt-0.5">Phase II &amp; Preclinical</div>
            </div>
          </div>
        </div>
      </div>

      {/* Core Strategy Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="p-6 rounded-xl bg-[#0B1524] border border-[#193254] text-white space-y-3">
          <div className="p-3 bg-cyan-950 border border-cyan-800 rounded-lg w-fit text-cyan-400">
            <Dna className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base">0% Genomic DSB Risk</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Non-editing bioinorganic coordination mechanisms interfere with viral transcription and capsid assembly without permanently altering host DNA or risking oncogenic translocations.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-[#0B1524] border border-[#193254] text-white space-y-3">
          <div className="p-3 bg-blue-950 border border-blue-800 rounded-lg w-fit text-blue-400">
            <Atom className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base">Picomolar NCp7 Affinity</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Targeting conserved CCHC zinc-finger motifs in viral nucleocapsid protein NCp7 with Kd &asymp; 10&supmin;&sup1;&sup2; M affinity to irreversibly neutralize viral replication.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-[#0B1524] border border-[#193254] text-white space-y-3">
          <div className="p-3 bg-emerald-950 border border-emerald-800 rounded-lg w-fit text-emerald-400">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base">Ex Vivo DC Immunomodulation</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Transient intracellular zinc chelation during dendritic cell antigen pulsing maximizes MHC-I cross-presentation and durable CD8+ CTL cytotoxic priming.
          </p>
        </div>

        <div className="p-6 rounded-xl bg-[#0B1524] border border-[#193254] text-white space-y-3">
          <div className="p-3 bg-purple-950 border border-purple-800 rounded-lg w-fit text-purple-400">
            <FlaskConical className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-base">Class I HDAC ZBG Shock &amp; Kill</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Using 2-substituted benzamide Zinc Binding Groups to safely reactivate latent proviral reservoirs in resting memory CD4+ T cells.
          </p>
        </div>
      </div>

      {/* Predictive Simulation Engine & Regional Mortality Heatmap + Trend Line Overlay */}
      <div className="p-6 rounded-xl bg-[#0B1524] border border-[#1B3254] space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[#162842]">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono text-cyan-300 uppercase tracking-wider mb-1">
              <Activity className="w-4 h-4" />
              <span>Predictive Simulation Engine &middot; ZINC-Impact Actuarial Modeling</span>
            </div>
            <h2 className="text-lg font-bold text-white font-mono uppercase tracking-wide">
              Regional Mortality-Rate Heatmap &amp; Predictive Trend Overlay
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Estimates future cohort mortality trajectories M(t) = M&#8320; &middot; e&#8315;&lambda;t from current ZINC-impact telemetry, overlaid directly across regional demographic baselines.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => setChartMode('overlay')}
              className={`px-3 py-1.5 rounded-lg border text-xs font-mono whitespace-nowrap shrink-0 transition-colors ${
                chartMode === 'overlay'
                  ? 'bg-cyan-600 border-cyan-500 text-white font-bold'
                  : 'bg-[#08121F] border-[#1A3356] text-slate-300 hover:text-white'
              }`}
            >
              Heatmap + Trend Overlay
            </button>
            <button
              onClick={() => setChartMode('longitudinal')}
              className={`px-3 py-1.5 rounded-lg border text-xs font-mono whitespace-nowrap shrink-0 transition-colors ${
                chartMode === 'longitudinal'
                  ? 'bg-cyan-600 border-cyan-500 text-white font-bold'
                  : 'bg-[#08121F] border-[#1A3356] text-slate-300 hover:text-white'
              }`}
            >
              Longitudinal Decay Curve
            </button>
          </div>
        </div>

        {/* Interactive Simulation Parameter Controls */}
        <div className="p-4 rounded-xl bg-[#08121F] border border-[#172D4A] space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-mono text-slate-200 uppercase font-semibold">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>Bioinorganic Protocol Parameters</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono text-slate-400 uppercase mr-1">Horizon:</span>
              {[5, 10, 15].map((yr) => (
                <button
                  key={yr}
                  onClick={() => setSimParams((prev) => ({ ...prev, horizonYears: yr }))}
                  className={`px-2.5 py-1 rounded border text-xs font-mono tabular-nums whitespace-nowrap shrink-0 transition-colors ${
                    simParams.horizonYears === yr
                      ? 'bg-emerald-600 border-emerald-500 text-white font-bold'
                      : 'bg-[#0B1524] border-[#1D3557] text-slate-300 hover:text-white'
                  }`}
                >
                  {yr} Yr
                </button>
              ))}
              <button
                onClick={() => setSimParams(DEFAULT_SIM_PARAMS)}
                title="Reset parameters to baseline"
                className="ml-1 px-2.5 py-1 rounded border border-[#1D3557] bg-[#0B1524] text-slate-300 hover:text-white text-xs font-mono flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-mono">
            <div className="space-y-1.5">
              <div className="flex justify-between text-slate-300">
                <span>NCp7 Chelator Potency</span>
                <span className="text-cyan-300 font-bold tabular-nums">{simParams.ncp7PotencyPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={99.9}
                step={0.5}
                value={simParams.ncp7PotencyPct}
                onChange={(e) => setSimParams((p) => ({ ...p, ncp7PotencyPct: Number(e.target.value) }))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-slate-300">
                <span>DC Vaccine Priming</span>
                <span className="text-cyan-300 font-bold tabular-nums">{simParams.dcVaccinePrimingPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={40}
                max={99}
                step={1}
                value={simParams.dcVaccinePrimingPct}
                onChange={(e) => setSimParams((p) => ({ ...p, dcVaccinePrimingPct: Number(e.target.value) }))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-slate-300">
                <span>BBB Nano Penetration</span>
                <span className="text-cyan-300 font-bold tabular-nums">{simParams.bbbNanoPenetrationPct.toFixed(1)}%</span>
              </div>
              <input
                type="range"
                min={30}
                max={98}
                step={1}
                value={simParams.bbbNanoPenetrationPct}
                onChange={(e) => setSimParams((p) => ({ ...p, bbbNanoPenetrationPct: Number(e.target.value) }))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-slate-300">
                <span>HDAC ZBG Multiplier</span>
                <span className="text-emerald-300 font-bold tabular-nums">{simParams.hdacZbgMultiplier.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={1.0}
                max={2.5}
                step={0.05}
                value={simParams.hdacZbgMultiplier}
                onChange={(e) => setSimParams((p) => ({ ...p, hdacZbgMultiplier: Number(e.target.value) }))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>
          </div>

          {/* Real-time Predictive Simulation KPI Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-[#14263E]">
            <div className="p-3 rounded-lg bg-[#0B1524] border border-[#193254] flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400 uppercase">Effective Decay Constant (&lambda;)</div>
                <div className="text-lg font-bold text-cyan-300 font-mono tabular-nums mt-0.5">
                  {simulation.effectiveDecayRate} yr&#8315;&sup1;
                </div>
              </div>
              <TrendingDown className="w-5 h-5 text-cyan-400 shrink-0" />
            </div>

            <div className="p-3 rounded-lg bg-[#0B1524] border border-[#193254] flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400 uppercase">
                  Terminal Mean Mortality (Yr +{simParams.horizonYears})
                </div>
                <div className="text-lg font-bold text-emerald-400 font-mono tabular-nums mt-0.5">
                  {simulation.terminalMeanRate.toFixed(4)} / 1k
                </div>
              </div>
              <span className="text-[10px] font-mono text-emerald-300 uppercase">Approaching 0</span>
            </div>

            <div className="p-3 rounded-lg bg-[#0B1524] border border-[#193254] flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400 uppercase">Projected Lives Preserved / Yr</div>
                <div className="text-lg font-bold text-white font-mono tabular-nums mt-0.5">
                  {simulation.totalAnnualLivesPreserved.toLocaleString()}
                </div>
              </div>
              <span className="text-[10px] font-mono text-slate-400 uppercase">1.14M Cohort</span>
            </div>
          </div>
        </div>

        {/* Heatmap Severity Legend */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-300 px-1">
          <div className="flex flex-wrap items-center gap-4">
            <span className="text-slate-400 uppercase">Heatmap Scale (Mortality / 1k):</span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#EF4444] inline-block" />
              <span>Critical Baseline (&ge;45)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#F59E0B] inline-block" />
              <span>Elevated Baseline (&lt;45)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#E11D48] inline-block" />
              <span>High Active Load (&ge;4.5)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#06B6D4] inline-block" />
              <span>Moderate Load (3.0&ndash;4.4)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-[#10B981] inline-block" />
              <span>Near-Zero Target (&lt;3.0 &rarr; 0)</span>
            </span>
          </div>
        </div>

        {/* Recharts Visualization: Regional Heatmap + Overlaid Predictive Trend Lines OR Longitudinal Curve */}
        <div className="h-[360px] w-full">
          {chartMode === 'overlay' ? (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={simulation.cohortProjections}
                margin={{ top: 14, right: 24, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#162942" />
                <XAxis
                  dataKey="region"
                  stroke="#94A3B8"
                  tick={{ fontSize: 10, fontFamily: 'monospace' }}
                />
                <YAxis
                  yAxisId="baseline"
                  stroke="#F59E0B"
                  domain={[0, 55]}
                  tick={{ fontSize: 10, fontFamily: 'monospace' }}
                  label={{
                    value: 'Baseline Heatmap (/1k)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#F59E0B',
                    fontSize: 10,
                  }}
                />
                <YAxis
                  yAxisId="predicted"
                  orientation="right"
                  stroke="#34D399"
                  domain={[0, 6.5]}
                  tick={{ fontSize: 10, fontFamily: 'monospace' }}
                  label={{
                    value: 'ZINC-Impact & Predicted (/1k)',
                    angle: 90,
                    position: 'insideRight',
                    fill: '#34D399',
                    fontSize: 10,
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#091322]/95 border border-[#1E3858] p-3.5 rounded-lg shadow-2xl text-xs font-mono space-y-1.5 min-w-[250px]">
                          <div className="font-bold text-white border-b border-[#1A314E] pb-1">
                            {label} ({d.populationSize.toLocaleString()} pop.)
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Pre-ZINC Baseline:</span>
                            <span className="text-amber-400 font-bold tabular-nums">{d.baseline.toFixed(1)} / 1k</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Current ZINC-Impact:</span>
                            <span className="text-cyan-300 font-bold tabular-nums">{d.currentZincImpact.toFixed(2)} / 1k</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Predicted Yr +2 Trend:</span>
                            <span className="text-sky-300 font-bold tabular-nums">{d.year2Predicted.toFixed(3)} / 1k</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Predicted Yr +{midHorizonYear}:</span>
                            <span className="text-violet-300 font-bold tabular-nums">{d.midHorizonPredicted.toFixed(4)} / 1k</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Terminal Yr +{simParams.horizonYears}:</span>
                            <span className="text-emerald-400 font-bold tabular-nums">{d.terminalPredicted.toFixed(4)} / 1k</span>
                          </div>
                          <div className="pt-1.5 border-t border-[#182C46] flex justify-between text-cyan-200">
                            <span>Projected Reduction:</span>
                            <strong className="text-white tabular-nums">{d.projectedReductionPct}%</strong>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend formatter={(val) => <span className="text-[11px] font-mono text-slate-300">{val}</span>} />
                <Bar
                  yAxisId="baseline"
                  dataKey="baseline"
                  name="Pre-ZINC Baseline Heatmap (/1k)"
                  barSize={26}
                  radius={[4, 4, 0, 0]}
                >
                  {simulation.cohortProjections.map((entry) => (
                    <Cell key={`base-${entry.id}`} fill={getBaselineBarColor(entry.baseline ?? 0)} fillOpacity={0.78} />
                  ))}
                </Bar>
                <Bar
                  yAxisId="predicted"
                  dataKey="currentZincImpact"
                  name="Current ZINC-Impact Rate (/1k)"
                  barSize={22}
                  radius={[4, 4, 0, 0]}
                >
                  {simulation.cohortProjections.map((entry) => (
                    <Cell key={`curr-${entry.id}`} fill={getHeatmapBarColor(entry.currentZincImpact ?? 0)} />
                  ))}
                </Bar>
                <Line
                  yAxisId="predicted"
                  type="monotone"
                  dataKey="year2Predicted"
                  name="Predicted Yr +2 Trend (/1k)"
                  stroke="#38BDF8"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#38BDF8', strokeWidth: 1.5, stroke: '#08121F' }}
                />
                <Line
                  yAxisId="predicted"
                  type="monotone"
                  dataKey="midHorizonPredicted"
                  name={`Predicted Mid-Horizon Yr +${midHorizonYear} (/1k)`}
                  stroke="#A78BFA"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={{ r: 3.5, fill: '#A78BFA' }}
                />
                <Line
                  yAxisId="predicted"
                  type="monotone"
                  dataKey="terminalPredicted"
                  name={`Predicted Terminal Yr +${simParams.horizonYears} → 0 (/1k)`}
                  stroke="#34D399"
                  strokeWidth={2.5}
                  dot={{ r: 4.5, fill: '#10B981', strokeWidth: 1.5, stroke: '#08121F' }}
                />
                <ReferenceLine yAxisId="predicted" y={0.001} stroke="#10B981" strokeDasharray="2 2" />
              </ComposedChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={simulation.timeline}
                margin={{ top: 14, right: 24, left: 4, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#162942" />
                <XAxis dataKey="yearLabel" stroke="#94A3B8" tick={{ fontSize: 10, fontFamily: 'monospace' }} />
                <YAxis
                  yAxisId="control"
                  stroke="#F59E0B"
                  domain={[0, 50]}
                  tick={{ fontSize: 10, fontFamily: 'monospace' }}
                  label={{
                    value: 'Control Baseline (/1k)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#F59E0B',
                    fontSize: 10,
                  }}
                />
                <YAxis
                  yAxisId="zinc"
                  orientation="right"
                  stroke="#10B981"
                  domain={[0, 5]}
                  tick={{ fontSize: 10, fontFamily: 'monospace' }}
                  label={{
                    value: 'ZINC Predicted Rate (/1k)',
                    angle: 90,
                    position: 'insideRight',
                    fill: '#10B981',
                    fontSize: 10,
                  }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#091322]/95 border border-[#1E3858] p-3.5 rounded-lg shadow-2xl text-xs font-mono space-y-1">
                          <div className="font-bold text-white border-b border-[#1A314E] pb-1">{label}</div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">Status-Quo Control:</span>
                            <span className="text-amber-400 font-bold tabular-nums">{d.baselineControlRate.toFixed(2)} / 1k</span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-slate-400">ZINC-Impact Predicted:</span>
                            <span className="text-emerald-400 font-bold tabular-nums">{d.zincPredictedRate.toFixed(4)} / 1k</span>
                          </div>
                          <div className="flex justify-between gap-4 pt-1 border-t border-[#182C46]">
                            <span className="text-cyan-300">Cumulative Lives Saved:</span>
                            <span className="text-white font-bold tabular-nums">{d.cumulativeLivesSaved.toLocaleString()}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend formatter={(val) => <span className="text-[11px] font-mono text-slate-300">{val}</span>} />
                <Line
                  yAxisId="control"
                  type="monotone"
                  dataKey="baselineControlRate"
                  name="Status-Quo Baseline Control (/1k)"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                />
                <Line
                  yAxisId="zinc"
                  type="monotone"
                  dataKey="zincPredictedRate"
                  name="Predicted HIV-Zinc Mortality Rate → 0 (/1k)"
                  stroke="#10B981"
                  strokeWidth={3}
                  dot={{ r: 3.5, fill: '#10B981' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Discrete Cohort x Projection Horizon Mortality Heatmap Matrix */}
        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-300 font-semibold uppercase tracking-wide">
              Demographic Cohort &times; Horizon Mortality-Rate Heatmap Matrix (Deaths per 1,000)
            </span>
            <span className="text-emerald-400">Asymptotic Zero Convergence</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono border-collapse">
              <thead>
                <tr className="bg-[#070E18] text-slate-400 uppercase border-b border-[#182F4E]">
                  <th className="p-2.5 text-left">Demographic Cohort</th>
                  <th className="p-2.5 text-right">Cohort Pop.</th>
                  <th className="p-2.5 text-right">Pre-ZINC</th>
                  <th className="p-2.5 text-right">Current ZINC</th>
                  <th className="p-2.5 text-right">Yr +2 Pred.</th>
                  <th className="p-2.5 text-right">Yr +{midHorizonYear} Pred.</th>
                  <th className="p-2.5 text-right">Yr +{simParams.horizonYears} Terminal</th>
                  <th className="p-2.5 text-right">Reduction</th>
                  <th className="p-2.5 text-right">Lives Saved/Yr</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#152840]">
                {simulation.cohortProjections.map((row) => (
                  <tr key={row.id} className="hover:bg-[#0D1A2D] transition-colors">
                    <td className="p-2.5 font-semibold text-white whitespace-nowrap">{row.region}</td>
                    <td className="p-2.5 text-right text-slate-300 tabular-nums">{(row.populationSize ?? 0).toLocaleString()}</td>
                    <td className="p-1.5 text-right">
                      <span className={`inline-block px-2 py-0.5 rounded tabular-nums ${getHeatmapCellStyle(row.baseline ?? 0)}`}>
                        {(row.baseline ?? 0).toFixed(1)}
                      </span>
                    </td>
                    <td className="p-1.5 text-right">
                      <span className={`inline-block px-2 py-0.5 rounded tabular-nums ${getHeatmapCellStyle(row.currentZincImpact ?? 0)}`}>
                        {(row.currentZincImpact ?? 0).toFixed(2)}
                      </span>
                    </td>
                    <td className="p-1.5 text-right">
                      <span className={`inline-block px-2 py-0.5 rounded tabular-nums ${getHeatmapCellStyle(row.year2Predicted)}`}>
                        {row.year2Predicted.toFixed(3)}
                      </span>
                    </td>
                    <td className="p-1.5 text-right">
                      <span className={`inline-block px-2 py-0.5 rounded tabular-nums ${getHeatmapCellStyle(row.midHorizonPredicted)}`}>
                        {row.midHorizonPredicted.toFixed(4)}
                      </span>
                    </td>
                    <td className="p-1.5 text-right">
                      <span className={`inline-block px-2 py-0.5 rounded tabular-nums ${getHeatmapCellStyle(row.terminalPredicted)}`}>
                        {row.terminalPredicted.toFixed(4)}
                      </span>
                    </td>
                    <td className="p-2.5 text-right text-cyan-300 font-bold tabular-nums">{row.projectedReductionPct}%</td>
                    <td className="p-2.5 text-right text-emerald-400 font-bold tabular-nums">{row.annualLivesPreserved.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Active HIV-Zinc R&D Projects Portfolio */}
      <div className="p-6 rounded-xl bg-[#0B1524] border border-[#1B3254] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#162842]">
          <div>
            <h2 className="text-lg font-bold text-white font-mono uppercase tracking-wide">
              Active HIV-Zinc R&amp;D Portfolio &amp; Clinical Pipeline
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Targeted bioinorganic therapeutics funded directly by Perpetual Solvent Trust yield allocations.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 text-xs font-mono">
            {['ALL', 'NCp7_EJECTION', 'DC_VACCINE', 'HDAC_ZBG', 'NANO_DELIVERY'].map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                  selectedCategory === cat
                    ? 'bg-cyan-600 border-cyan-500 text-white font-bold'
                    : 'bg-[#0E1A2C] border-[#182C48] text-slate-300 hover:text-white'
                }`}
              >
                {cat.replace('_', ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredProjects.map((p) => (
            <div key={p.id} className="p-5 rounded-xl bg-[#08121F] border border-[#172D4A] space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-mono uppercase text-blue-300">
                    {p.id} &middot; {p.clinicalPhase}
                  </span>
                  <h3 className="text-base font-bold text-white mt-1.5">{p.title}</h3>
                </div>
                <span className="text-xs font-mono font-semibold tabular-nums px-2 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 shrink-0">
                  TI: {p.therapeuticIndex}x
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {p.description}
              </p>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#14263E] text-xs font-mono">
                <div>
                  <div className="text-slate-400 text-[10px]">LEAD INVESTIGATOR</div>
                  <div className="text-white font-medium mt-0.5 truncate">{p.leadInvestigator}</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[10px]">FUNDING ALLOCATION</div>
                  <div className="text-cyan-300 font-bold tabular-nums mt-0.5">${((p.fundingAllocationUsd ?? 0) / 1e6).toFixed(1)}M USD</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Comparative Matrix: Zinc Modulation vs CRISPR */}
      <div className="p-6 rounded-xl bg-[#0B1524] border border-[#1B3254] space-y-6">
        <div className="pb-4 border-b border-[#162842]">
          <h2 className="text-lg font-bold text-white font-mono uppercase tracking-wide">
            Comparative Matrix: Non-Editing Zinc Modulation vs. Genomic Gene Editing
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Why bioinorganic zinc coordination offers superior safety, off-target protection, and IP freedom over CRISPR/Cas9.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-[#070E18] text-slate-300 uppercase border-b border-[#182F4E]">
              <tr>
                <th className="p-3">Evaluation Parameter</th>
                <th className="p-3 text-cyan-300">Non-Editing Bioinorganic Zinc Modulation</th>
                <th className="p-3 text-slate-400">CRISPR / ZFN Genomic Endonucleases</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#152840] text-slate-300">
              <tr>
                <td className="p-3 font-bold text-white">Genomic Integrity</td>
                <td className="p-3 text-emerald-400">Absolute preservation; 0% double-strand breaks (DSBs)</td>
                <td className="p-3 text-red-400">Permanent host indels, translocation & oncogene risk</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-white">Target Mechanism</td>
                <td className="p-3">NCp7 Cys49 fingers, ZAP RNA degradation, HDAC catalytic Zn2+</td>
                <td className="p-3">Host CCR5 / CXCR4 locus cleavage</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-white">Viral Escape & Tropism</td>
                <td className="p-3 text-emerald-400">Hyper-conserved NCp7 domain mutations cause lethal fitness loss</td>
                <td className="p-3 text-amber-400">CCR5 knockout selects for X4-tropic viral escape strains</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-white">Intellectual Property (FTO)</td>
                <td className="p-3 text-emerald-400">High FTO outside legacy small-molecule ejector patents</td>
                <td className="p-3 text-red-400">Litigious patent thickets and restrictive licensing</td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-white">Mortality Impact</td>
                <td className="p-3 text-emerald-400">Rapid viral reservoir clearance keeping actuarial mortality &rarr; 0</td>
                <td className="p-3 text-slate-400">Standard ex vivo gene therapy delivery hurdles</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
