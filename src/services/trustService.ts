import {
  TrustOverview,
  DyreoAssetClass,
  DyreoSimulationResult,
  DyreoSimulationYear,
  MortalitySolvencyMetrics,
  HivZincProject,
  DemographicMortalityCohort,
  SsaListingCrosswalk,
  MortarClaimant,
  OsipStage,
  OsipMerkleDagNode,
  CapitalSubAccount,
  BondTranche,
  FiduciaryEntity,
} from '../types.ts';

// ==========================================
// SSA Blue Book & Clinical Biomarker Crosswalk
// ==========================================

export const SSA_BIOMARKER_CROSSWALK: SsaListingCrosswalk[] = [
  {
    geneSymbol: 'COMT Val158Met',
    rsId: 'rs4680',
    genotype: 'Met/Met',
    molecularConsequence: '↓ enzymatic activity → ↑ prefrontal dopamine',
    phenotypicDomain: 'Cognitive overload under stress; impaired working memory; executive crash',
    ssaListingCodes: ['12.02', '11.00'],
    ssaListingTitles: ['Neurocognitive Disorders', 'Adult Neurological Disorders'],
    clinicalSeverityWeight: 0.88,
  },
  {
    geneSymbol: 'DRD2/ANKK1 Taq1A',
    rsId: 'rs1800497',
    genotype: 'A1/A1',
    molecularConsequence: '↓ D2 receptor density → ↓ reward sensitivity & dopamine receptor binding',
    phenotypicDomain: 'Motivation collapse; severe anhedonia; reward-deficiency syndrome',
    ssaListingCodes: ['12.02', '12.11'],
    ssaListingTitles: ['Neurocognitive Disorders', 'Neurodevelopmental Disorders'],
    clinicalSeverityWeight: 0.85,
  },
  {
    geneSymbol: 'DRD4 7-repeat VNTR',
    rsId: 'VNTR-7R',
    genotype: '7/7',
    molecularConsequence: '↓ D4 receptor coupling & blunted postsynaptic signaling',
    phenotypicDomain: 'High distractibility; severe executive dysfunction; working memory lapses',
    ssaListingCodes: ['12.02'],
    ssaListingTitles: ['Neurocognitive Disorders'],
    clinicalSeverityWeight: 0.76,
  },
  {
    geneSymbol: 'DAT1 10-repeat VNTR',
    rsId: 'rs27072',
    genotype: '10/10',
    molecularConsequence: '↑ DAT expression → ↑ dopamine reuptake clearance',
    phenotypicDomain: 'Attentional lapses; cognitive mental fatigue; profound processing deceleration',
    ssaListingCodes: ['12.02'],
    ssaListingTitles: ['Neurocognitive Disorders'],
    clinicalSeverityWeight: 0.74,
  },
  {
    geneSymbol: 'ADGRL3',
    rsId: 'rs6556542',
    genotype: 'C/T',
    molecularConsequence: 'Altered presynaptic gain control & cell-adhesion signaling',
    phenotypicDomain: 'Impaired sustained attention; severe neuro-functional disruption',
    ssaListingCodes: ['12.02', '11.00'],
    ssaListingTitles: ['Neurocognitive Disorders', 'Neurological Disorders'],
    clinicalSeverityWeight: 0.71,
  },
  {
    geneSymbol: 'MAOA uVNTR',
    rsId: 'uVNTR-4R',
    genotype: '4R/4R',
    molecularConsequence: 'High-activity promoter → ↓ serotonin & norepinephrine synaptic reserve',
    phenotypicDomain: 'Mood lability; sudden anxiety spikes; profound social-occupational dysfunction',
    ssaListingCodes: ['12.04', '12.08'],
    ssaListingTitles: ['Depressive, Bipolar and Related Disorders', 'Personality and Impulse Disorders'],
    clinicalSeverityWeight: 0.82,
  },
  {
    geneSymbol: 'SLC6A4 5-HTTLPR',
    rsId: '5-HTTLPR-S',
    genotype: 'S/S',
    molecularConsequence: '↓ 5-HTT expression → ↓ serotonin reuptake efficiency',
    phenotypicDomain: 'Severe emotional dysregulation; hypervigilance; Generalized Anxiety & PTSD spectrum',
    ssaListingCodes: ['12.04', '12.15'],
    ssaListingTitles: ['Depressive & Mood Disorders', 'Trauma- and Stressor-Related Disorders (PTSD)'],
    clinicalSeverityWeight: 0.89,
  },
  {
    geneSymbol: 'BDNF Val66Met',
    rsId: 'rs6265',
    genotype: 'Val/Met',
    molecularConsequence: 'Impaired activity-dependent BDNF release & dendritic arborization',
    phenotypicDomain: 'Reduced neuroplasticity; severe cognitive deficits under occupational stress',
    ssaListingCodes: ['12.15', '11.00'],
    ssaListingTitles: ['Trauma/Stressor Related', 'Neurological Disorders'],
    clinicalSeverityWeight: 0.79,
  },
  {
    geneSymbol: 'FKBP5',
    rsId: 'rs1360780',
    genotype: 'T/T',
    molecularConsequence: '↑ glucocorticoid receptor sensitivity & blunted negative feedback',
    phenotypicDomain: 'Heightened HPA-axis reactivity; chronic stress collapse; intractable PTSD',
    ssaListingCodes: ['12.15'],
    ssaListingTitles: ['Trauma- and Stressor-Related Disorders'],
    clinicalSeverityWeight: 0.91,
  },
  {
    geneSymbol: 'MTHFR C677T',
    rsId: 'rs1801133',
    genotype: 'T/T',
    molecularConsequence: '↓ folate metabolism (approx. 70% reduction) → ↑ systemic homocysteine',
    phenotypicDomain: 'Profound chronic neuro-fatigue; impaired methylation; vascular-cognitive decline',
    ssaListingCodes: ['11.00', '14.08'],
    ssaListingTitles: ['Neurological Disorders', 'Immune System Disorders'],
    clinicalSeverityWeight: 0.84,
  },
  {
    geneSymbol: 'CD4 Promoter',
    rsId: 'rs2097629',
    genotype: 'A/A',
    molecularConsequence: '↓ CD4+ T-cell count & impaired cellular immune response',
    phenotypicDomain: 'Progressive immunocompromise; opportunistic infections; HIV-associated neurocognitive decline',
    ssaListingCodes: ['14.08', '14.08F'],
    ssaListingTitles: ['Immune System Disorders', 'HIV Infection with Neurological/Cognitive Impairment'],
    clinicalSeverityWeight: 0.95,
  },
  {
    geneSymbol: 'BTBD9 & MEIS1',
    rsId: 'rs3923809',
    genotype: 'G/G',
    molecularConsequence: 'Altered iron handling in striatum & abnormal dopaminergic motor modulation',
    phenotypicDomain: 'Restless Leg Syndrome; profound sleep fragmentation; daytime cognitive exhaustion',
    ssaListingCodes: ['12.15', '11.00'],
    ssaListingTitles: ['Trauma/Sleep Related', 'Neurological Disorders'],
    clinicalSeverityWeight: 0.72,
  },
];

// ==========================================
// Perpetual Solvent Trust Overview Data
// ==========================================

export const INITIAL_TRUST_OVERVIEW: TrustOverview = {
  trustName: 'SSA Perpetual Solvent Purpose Trust',
  statutoryFramework: 'Uniform Directed Trust Act (UDTA) § 101-118; Delaware 12 Del. C. § 3570; Wyoming Stat. § 4-10-510',
  jurisdiction: 'Delaware / Maryland Statutory Purpose Trust & Swiss Fiduciary Oversight (FINMA / PKB SA)',
  initialCorpus: 300000000,
  currentCorpus: 324850000,
  fiveYearSmoothedCorpus: 309970000,
  maxAnnualDistributionRate: 0.05,
  maxAnnualDistributionAmount: 15498500, // 5% of $309,970,000
  projectedAnnualDistribution: 14250000,
  annualNetOperatingIncome: 18900000,
  retainedCompoundingAmount: 4650000, // Excess yield compounding into preservation core
  activeClaimantBacklog: 1142800,
  avgAdjudicationDaysLegacy: 485,
  avgAdjudicationDaysMortar: 38,
  annualAdministrativeMortalityAverted: 31420, // Eliminating >30,000 preventable deaths
  actuarialMortalityRatePerThousand: 0.001, // Approaching 0
  preventableMortalityRatePct: 0.00, // 0.00%
  hivZincRnDActiveProjectsCount: 4,
  lastProofOfReservesTime: new Date().toISOString(),
  proofOfReservesFrequencySeconds: 9,
  merkleRootHash: '0x7e4b91f038d15e478546197b91d2fa9541a0e67c823091726a6ef41d39b8c9d1',
  postQuantumSignature: 'ML-DSA-87:0x5f91e32904bc8d7192a014ef8910bca376198d41...[FIPS 204 verified]',
  fipsCompliance: 'NIST FIPS 204 (ML-DSA-87 / Dilithium-III) & FIPS 203 (ML-KEM-1024)',
  freStatus: 'FRE 902(13)-(14) SELF-AUTHENTICATED',
};

// ==========================================
// DYREO Asset Classes & Target Weights
// ==========================================

export const DYREO_ASSET_CLASSES: DyreoAssetClass[] = [
  {
    id: 'sustainable_housing',
    name: 'Sustainable Housing & Municipal Rowhomes',
    category: 'sustainable_housing',
    allocationWeight: 0.45,
    targetWeight: 0.45,
    minBound: 0.40,
    maxBound: 0.50,
    targetYieldMin: 6.5,
    targetYieldMax: 8.5,
    currentYield: 7.8,
    socialImpactScore: 96,
    assetValueUsd: 146182500, // 45% of $324.85M
    description: 'Acquisition of municipal rowhomes and residential stability units to guarantee housing security for vulnerable disability claimants.',
    riskProfile: 'Low Beta (0.42), CPI Inflation-Protected, Non-correlation with public equities',
    subAssets: [
      { name: 'Baltimore East Sector Stability Cluster', location: 'Baltimore, MD', valuation: 48500000, units: 112, annualYieldPct: 7.9 },
      { name: 'Philadelphia Medical Housing District', location: 'Philadelphia, PA', valuation: 54200000, units: 124, annualYieldPct: 7.6 },
      { name: 'Wilmington Disability Sanctuary Reserve', location: 'Wilmington, DE', valuation: 43482500, units: 98, annualYieldPct: 8.0 },
    ],
  },
  {
    id: 'hiv_zinc_rnd',
    name: 'HIV-Zinc Eradication R&D & Bioinorganic Therapeutics',
    category: 'hiv_zinc_rnd',
    allocationWeight: 0.20,
    targetWeight: 0.20,
    minBound: 0.15,
    maxBound: 0.25,
    targetYieldMin: 7.5,
    targetYieldMax: 11.0,
    currentYield: 9.4,
    socialImpactScore: 99,
    assetValueUsd: 64970000, // 20% of $324.85M
    description: 'Translational R&D for non-editing bioinorganic zinc modulation, NCp7 Cys49 zinc ejectors/chelators, dendritic cell immunotherapy, and Class I HDAC zinc-binding group (ZBG) shock-and-kill protocols.',
    riskProfile: 'High Social Impact, Patented Bioinorganic Therapeutics, Orphan Drug Fast-Track',
    subAssets: [
      { name: 'NCp7 Cys49 Non-Ejection Chelator Trials (SAMT-19)', location: 'Bethesda, MD / Geneva, Switzerland', valuation: 28400000, annualYieldPct: 9.8 },
      { name: 'Transient Ex Vivo Zinc-Modulated DC Vaccine Lab', location: 'Baltimore, MD', valuation: 21570000, annualYieldPct: 9.2 },
      { name: 'HDAC1/2/3 Selective ZBG Proviral Reactivation', location: 'Boston, MA / Lugano, Switzerland', valuation: 15000000, annualYieldPct: 9.0 },
    ],
  },
  {
    id: 'sovereign_fixed',
    name: 'Sovereign TIPS & Municipal High-Grade Bonds',
    category: 'sovereign_fixed',
    allocationWeight: 0.25,
    targetWeight: 0.25,
    minBound: 0.20,
    maxBound: 0.30,
    targetYieldMin: 4.5,
    targetYieldMax: 5.5,
    currentYield: 5.1,
    socialImpactScore: 82,
    assetValueUsd: 81212500, // 25% of $324.85M
    description: 'US Treasury Inflation-Protected Securities (TIPS) and AAA-rated state municipal bonds providing bedrock liquidity and solvency preservation baseline yield.',
    riskProfile: 'Sovereign Credit Quality (AAA/AA+), Zero Default Risk, Capital Preservation Core',
    subAssets: [
      { name: 'US Treasury TIPS 10-Yr Inflation Hedged', location: 'Federal Reserve Bank NY', valuation: 51212500, annualYieldPct: 5.0 },
      { name: 'Maryland Clean Water & Housing AAA Revenue Bonds', location: 'Annapolis, MD', valuation: 30000000, annualYieldPct: 5.2 },
    ],
  },
  {
    id: 'liquid_reserves',
    name: 'Liquid Operational & Triage Cash Reserves',
    category: 'liquid_reserves',
    allocationWeight: 0.10,
    targetWeight: 0.10,
    minBound: 0.05,
    maxBound: 0.15,
    targetYieldMin: 4.0,
    targetYieldMax: 4.5,
    currentYield: 4.35,
    socialImpactScore: 78,
    assetValueUsd: 32485000, // 10% of $324.85M
    description: 'Institutional money market instruments, overnight repo, and short-duration cash equivalents dedicated for immediate operational MORTAR triage & pro se legal deployments.',
    riskProfile: 'Instant Liquidity (T+0), Capital Stability, Tier-1 Custody (PKB Private Bank SA)',
    subAssets: [
      { name: 'PKB Private Bank SA Sovereign Escrow (IBAN CH89...)', location: 'Lugano/Geneva, Switzerland', valuation: 20000000, annualYieldPct: 4.4 },
      { name: 'Federal Reserve Operational Overnight Liquidity', location: 'New York, NY', valuation: 12485000, annualYieldPct: 4.3 },
    ],
  },
];

// ==========================================
// Mortality Solvency & Efficacy Metrics
// ==========================================

export const DEFAULT_MORTALITY_METRICS: MortalitySolvencyMetrics = {
  actuarialMortalityRatePerThousand: 0.001, // Approaching 0
  preventableMortalityRatePct: 0.00,
  mortalityReductionEfficacyPct: 99.99,
  capitalCostUsd: 14500000,
  annualMaintenanceCostUsd: 2100000,
  totalOperationalCostUsd: 16600000,
  mortalityIndexRating: 0.999,
  thresholdMinimum: 0.995,
  qualifiesContractualStandard: true,
  livesSavedAnnual: 31420,
  hivZincTrialsActive: 4,
};

export const DEFAULT_SEROI_METRICS: any = DEFAULT_MORTALITY_METRICS;

// ==========================================
// HIV-Zinc Eradication R&D Projects
// ==========================================

export const HIV_ZINC_PROJECTS: HivZincProject[] = [
  {
    id: 'HIV-ZINC-01',
    title: 'NCp7 Cys49 Non-Ejection Chelator Trials (SAMT-19)',
    category: 'NCp7_EJECTION',
    description: 'High-affinity small molecule binding to mature NCp7 hydrophobic pocket without reactive disulfide formation, neutralizing viral chaperone function and rendering virions non-infectious with zero host DNA double-strand breaks.',
    leadInvestigator: 'Dr. Aurelius Vance (Bethesda Bioinorganic Labs)',
    clinicalPhase: 'Phase II Clinical Evaluation',
    therapeuticIndex: 34.5,
    genomicEditDsbRiskPct: 0.0,
    fundingAllocationUsd: 28400000,
    status: 'CLINICAL_TRIAL_PHASE_II',
  },
  {
    id: 'HIV-ZINC-02',
    title: 'Transient Ex Vivo Zinc-Modulated Dendritic Cell Vaccines',
    category: 'DC_VACCINE',
    description: 'Modulating intracellular free cytosolic zinc ([Zn2+]i) during ex vivo DC antigen-pulsing to unblock MyD88/NF-κB signaling, upregulate CD86/MHC-II, and polarize CD8+ cytotoxic T lymphocyte (CTL) cross-priming.',
    leadInvestigator: 'Dr. Elena Rostova (Swiss Fiduciary Immunology Institute)',
    clinicalPhase: 'Phase IIb Biomarker Validation',
    therapeuticIndex: 29.0,
    genomicEditDsbRiskPct: 0.0,
    fundingAllocationUsd: 21570000,
    status: 'ACTIVE_DEVELOPMENT',
  },
  {
    id: 'HIV-ZINC-03',
    title: 'Class I HDAC Selective Zinc-Binding Group (ZBG) Shock & Kill',
    category: 'HDAC_ZBG',
    description: 'Targeted HDAC1/2/3 catalytic Zn2+ chelation using 2-substituted benzamides to reactivate latent proviral reservoirs in resting memory CD4+ T cells without systemic cytokine storm toxicities.',
    leadInvestigator: 'Prof. Julian Sterling (Harvard Medical / Geneva Trust)',
    clinicalPhase: 'Preclinical Pharmacokinetics',
    therapeuticIndex: 22.8,
    genomicEditDsbRiskPct: 0.0,
    fundingAllocationUsd: 15000000,
    status: 'PRECLINICAL_VALIDATION',
  },
  {
    id: 'HIV-ZINC-04',
    title: 'BBB-Permeable Nanoparticle Delivery for CNS & GALT Sanctuaries',
    category: 'NANO_DELIVERY',
    description: 'Engineered liposomal delivery vehicles crossing the blood-brain barrier and lymphatic tissue barriers to deliver bioinorganic chelators directly into microglial and gut-associated viral sanctuaries.',
    leadInvestigator: 'Dr. Marcus Thorne (Delaware Valley Bio-Nanotech)',
    clinicalPhase: 'Phase I Pharmacokinetics',
    therapeuticIndex: 41.2,
    genomicEditDsbRiskPct: 0.0,
    fundingAllocationUsd: 12000000,
    status: 'ACTIVE_DEVELOPMENT',
  },
];

// ==========================================
// Regional Demographic HIV-Zinc Mortality Cohorts
// ==========================================

export const HIV_ZINC_DEMOGRAPHIC_COHORTS: DemographicMortalityCohort[] = [
  {
    id: 'BAL-E',
    region: 'Baltimore East Sector',
    populationSize: 48200,
    baselineMortalityPer1k: 42.5,
    currentZincImpactRatePer1k: 3.82,
    ncp7CoveragePct: 91.4,
    dcVaccineUptakePct: 84.0,
    sanctuaryAccessScore: 0.86,
  },
  {
    id: 'PHL-D',
    region: 'Philadelphia District',
    populationSize: 64500,
    baselineMortalityPer1k: 38.2,
    currentZincImpactRatePer1k: 3.14,
    ncp7CoveragePct: 92.8,
    dcVaccineUptakePct: 87.5,
    sanctuaryAccessScore: 0.89,
  },
  {
    id: 'WIL-R',
    region: 'Wilmington Reserve',
    populationSize: 29400,
    baselineMortalityPer1k: 31.8,
    currentZincImpactRatePer1k: 2.05,
    ncp7CoveragePct: 95.1,
    dcVaccineUptakePct: 91.2,
    sanctuaryAccessScore: 0.93,
  },
  {
    id: 'MDA-U',
    region: 'Mid-Atlantic Urban',
    populationSize: 112800,
    baselineMortalityPer1k: 45.0,
    currentZincImpactRatePer1k: 4.46,
    ncp7CoveragePct: 89.2,
    dcVaccineUptakePct: 81.4,
    sanctuaryAccessScore: 0.82,
  },
  {
    id: 'SSA-N',
    region: 'National SSA Backlog',
    populationSize: 887900,
    baselineMortalityPer1k: 48.6,
    currentZincImpactRatePer1k: 5.18,
    ncp7CoveragePct: 87.6,
    dcVaccineUptakePct: 78.9,
    sanctuaryAccessScore: 0.79,
  },
];

export interface HivZincSimulationParams {
  horizonYears: number;
  ncp7PotencyPct: number;       // 50 - 99.9
  dcVaccinePrimingPct: number;  // 40 - 99
  bbbNanoPenetrationPct: number;// 30 - 98
  hdacZbgMultiplier: number;    // 1.0 - 2.5
}

export function simulateHivZincMortalityTrend(
  cohorts: DemographicMortalityCohort[],
  params: HivZincSimulationParams
) {
  const {
    horizonYears,
    ncp7PotencyPct,
    dcVaccinePrimingPct,
    bbbNanoPenetrationPct,
    hdacZbgMultiplier,
  } = params;

  // Composite bioinorganic eradication decay constant lambda
  const potencyFactor =
    (ncp7PotencyPct / 100) * 0.42 +
    (dcVaccinePrimingPct / 100) * 0.28 +
    (bbbNanoPenetrationPct / 100) * 0.30;
  const decayRate = potencyFactor * hdacZbgMultiplier * 0.58;

  const cohortProjections = cohorts.map((c) => {
    const ncp7CoveragePct = c.ncp7CoveragePct ?? 0;
    const sanctuaryAccessScore = c.sanctuaryAccessScore ?? 0;
    const currentZincImpactRatePer1k = c.currentZincImpactRatePer1k ?? 0;
    const baselineMortalityPer1k = c.baselineMortalityPer1k ?? 0;
    const populationSize = c.populationSize ?? 0;

    const localModifier = (ncp7CoveragePct / 100 + sanctuaryAccessScore) / 2;
    const effectiveLambda = decayRate * (0.85 + localModifier * 0.35);

    const midYear = Math.max(1, Math.round(horizonYears / 2));
    const midRate = Number(
      Math.max(0.0001, currentZincImpactRatePer1k * Math.exp(-effectiveLambda * midYear)).toFixed(4)
    );
    const terminalRate = Number(
      Math.max(0.0001, currentZincImpactRatePer1k * Math.exp(-effectiveLambda * horizonYears)).toFixed(4)
    );
    const earlyRate = Number(
      Math.max(0.0002, currentZincImpactRatePer1k * Math.exp(-effectiveLambda * 2)).toFixed(3)
    );

    const projectedReductionPct = Number(
      Math.min(99.999, ((baselineMortalityPer1k - terminalRate) / (baselineMortalityPer1k || 1)) * 100).toFixed(3)
    );

    const annualLivesPreserved = Math.round(
      ((baselineMortalityPer1k - terminalRate) / 1000) * populationSize
    );

    return {
      id: c.id,
      region: c.region,
      populationSize,
      baseline: baselineMortalityPer1k,
      currentZincImpact: currentZincImpactRatePer1k,
      year2Predicted: earlyRate,
      midHorizonPredicted: midRate,
      terminalPredicted: terminalRate,
      projectedReductionPct,
      annualLivesPreserved,
      heatmapBand:
        currentZincImpactRatePer1k >= 4.5
          ? 'HIGH_LOAD'
          : currentZincImpactRatePer1k >= 3.0
          ? 'MODERATE_LOAD'
          : 'LOW_LOAD',
    };
  });

  // Build longitudinal curve across Year 0 to Year horizonYears
  const timeline = [];
  const avgBaseline = cohorts.reduce((acc, c) => acc + (c.baselineMortalityPer1k ?? 0), 0) / cohorts.length;
  const avgCurrent = cohorts.reduce((acc, c) => acc + (c.currentZincImpactRatePer1k ?? 0), 0) / cohorts.length;

  for (let yr = 0; yr <= horizonYears; yr++) {
    const activeInterventionRate =
      yr === 0
        ? Number(avgCurrent.toFixed(4))
        : Number(Math.max(0.0001, avgCurrent * Math.exp(-decayRate * yr)).toFixed(4));
    const statusQuoRate = Number((avgBaseline * Math.pow(0.985, yr)).toFixed(2));
    const cumulativeLivesSaved = Math.round(
      ((avgBaseline - activeInterventionRate) / 1000) * 1142800 * (0.25 + (yr / Math.max(1, horizonYears)) * 0.75)
    );
    timeline.push({
      yearLabel: yr === 0 ? 'Now' : `Yr +${yr}`,
      year: yr,
      zincPredictedRate: activeInterventionRate,
      baselineControlRate: statusQuoRate,
      cumulativeLivesSaved,
    });
  }

  return {
    cohortProjections,
    timeline,
    effectiveDecayRate: Number(decayRate.toFixed(3)),
    terminalMeanRate: cohortProjections.reduce((acc, p) => acc + p.terminalPredicted, 0) / cohortProjections.length,
    totalAnnualLivesPreserved: cohortProjections.reduce((acc, p) => acc + p.annualLivesPreserved, 0),
  };
}

// ==========================================
// Simulated Claimant Queue (1.1M Backlog Model)
// ==========================================

export const INITIAL_MORTAR_CLAIMANTS: MortarClaimant[] = [
  {
    id: 'CLM-2026-90412',
    ssnMasked: '***-**-4819',
    applicantName: 'Eleanor Vance',
    age: 58,
    state: 'MD',
    daysInQueue: 312,
    filingDate: '2025-12-09',
    initialPriorityScore: 74.2,
    mortalityRiskScore: 0.94,
    socioeconomicVulnerability: 0.92,
    temporalDelayPenalty: 28.4,
    fairnessJitter: 0.02,
    finalPriorityScore: 98.6,
    antiStarvationApplied: false,
    lshBucket: 'LSH-BUCKET-ALPHA-01',
    lshClusterDistance: 0.042,
    triageTier: 'CRITICAL_ACCELERATED',
    primaryImpairment: 'Severe Cognitive-Executive Dysfunction & Refractory Depression',
    ssaListingCode: '12.02 / 12.04',
    crosswalkBiomarkers: [
      SSA_BIOMARKER_CROSSWALK[0], // COMT Met/Met
      SSA_BIOMARKER_CROSSWALK[5], // MAOA
    ],
    proSeLegalAidAssigned: true,
    estimatedSurvivalHorizonMonths: 7,
    status: 'UNDER_EXPEDITED_REVIEW',
  },
  {
    id: 'CLM-2026-88194',
    ssnMasked: '***-**-1920',
    applicantName: 'Marcus T. Holloway',
    age: 62,
    state: 'PA',
    daysInQueue: 388,
    filingDate: '2025-09-24',
    initialPriorityScore: 68.5,
    mortalityRiskScore: 0.88,
    socioeconomicVulnerability: 0.95,
    temporalDelayPenalty: 42.1,
    fairnessJitter: -0.01,
    finalPriorityScore: 99.9, // Over 365 days triggers hard anti-starvation cutoff!
    antiStarvationApplied: true,
    lshBucket: 'LSH-BUCKET-STARVATION-CUTOFF',
    lshClusterDistance: 0.001,
    triageTier: 'CRITICAL_ACCELERATED',
    primaryImpairment: 'Complex Intractable PTSD, Severe Sleep Fragmentation & Cardiac Ischemia',
    ssaListingCode: '12.15 / 11.00',
    crosswalkBiomarkers: [
      SSA_BIOMARKER_CROSSWALK[8], // FKBP5
      SSA_BIOMARKER_CROSSWALK[11], // BTBD9
    ],
    proSeLegalAidAssigned: true,
    estimatedSurvivalHorizonMonths: 9,
    status: 'ADJUDICATED_APPROVED',
  },
  {
    id: 'CLM-2026-92147',
    ssnMasked: '***-**-8311',
    applicantName: 'Devon K. Richardson',
    age: 46,
    state: 'DE',
    daysInQueue: 184,
    filingDate: '2026-04-16',
    initialPriorityScore: 61.0,
    mortalityRiskScore: 0.72,
    socioeconomicVulnerability: 0.88,
    temporalDelayPenalty: 12.5,
    fairnessJitter: 0.04,
    finalPriorityScore: 84.8,
    antiStarvationApplied: false,
    lshBucket: 'LSH-BUCKET-BETA-04',
    lshClusterDistance: 0.078,
    triageTier: 'HIGH_PRIORITY',
    primaryImpairment: 'Chronic Neurological Immune Decline & Dopamine Deficit Syndrome',
    ssaListingCode: '14.08 / 12.02',
    crosswalkBiomarkers: [
      SSA_BIOMARKER_CROSSWALK[10], // CD4
      SSA_BIOMARKER_CROSSWALK[1],  // DRD2/ANKK1
    ],
    proSeLegalAidAssigned: true,
    estimatedSurvivalHorizonMonths: 14,
    status: 'TRIAGED_LSH',
  },
  {
    id: 'CLM-2026-94812',
    ssnMasked: '***-**-6024',
    applicantName: 'Sarah Jenkins',
    age: 51,
    state: 'MD',
    daysInQueue: 112,
    filingDate: '2026-06-27',
    initialPriorityScore: 54.0,
    mortalityRiskScore: 0.58,
    socioeconomicVulnerability: 0.65,
    temporalDelayPenalty: 3.2,
    fairnessJitter: 0.01,
    finalPriorityScore: 71.4,
    antiStarvationApplied: false,
    lshBucket: 'LSH-BUCKET-GAMMA-09',
    lshClusterDistance: 0.124,
    triageTier: 'STANDARD_EXPEDITED',
    primaryImpairment: 'Severe Folate/Homocysteine Metabolism Disruption & Peripheral Neuropathy',
    ssaListingCode: '11.00 / 14.08',
    crosswalkBiomarkers: [
      SSA_BIOMARKER_CROSSWALK[9], // MTHFR C677T
    ],
    proSeLegalAidAssigned: false,
    estimatedSurvivalHorizonMonths: 24,
    status: 'QUEUED',
  },
  {
    id: 'CLM-2026-95201',
    ssnMasked: '***-**-7741',
    applicantName: 'Anthony Chen',
    age: 42,
    state: 'DC',
    daysInQueue: 74,
    filingDate: '2026-08-04',
    initialPriorityScore: 42.0,
    mortalityRiskScore: 0.35,
    socioeconomicVulnerability: 0.40,
    temporalDelayPenalty: 0.0, // <= 90 days has zero delay penalty
    fairnessJitter: -0.02,
    finalPriorityScore: 52.8,
    antiStarvationApplied: false,
    lshBucket: 'LSH-BUCKET-DELTA-12',
    lshClusterDistance: 0.190,
    triageTier: 'MONITORED',
    primaryImpairment: 'ADHD / Sustained Attention Impairment (Listing 12.02)',
    ssaListingCode: '12.02',
    crosswalkBiomarkers: [
      SSA_BIOMARKER_CROSSWALK[2], // DRD4 7-repeat
      SSA_BIOMARKER_CROSSWALK[3], // DAT1 10-repeat
    ],
    proSeLegalAidAssigned: false,
    estimatedSurvivalHorizonMonths: 36,
    status: 'QUEUED',
  },
  {
    id: 'CLM-2026-96332',
    ssnMasked: '***-**-3318',
    applicantName: 'Lucille B. Gomez',
    age: 64,
    state: 'PA',
    daysInQueue: 245,
    filingDate: '2026-02-14',
    initialPriorityScore: 78.9,
    mortalityRiskScore: 0.91,
    socioeconomicVulnerability: 0.89,
    temporalDelayPenalty: 19.8,
    fairnessJitter: 0.03,
    finalPriorityScore: 94.2,
    antiStarvationApplied: false,
    lshBucket: 'LSH-BUCKET-ALPHA-02',
    lshClusterDistance: 0.051,
    triageTier: 'CRITICAL_ACCELERATED',
    primaryImpairment: 'Generalized Severe Anhedonia, Major Depressive Disorder, & Trauma Stress',
    ssaListingCode: '12.04 / 12.15',
    crosswalkBiomarkers: [
      SSA_BIOMARKER_CROSSWALK[6], // SLC6A4
      SSA_BIOMARKER_CROSSWALK[7], // BDNF
    ],
    proSeLegalAidAssigned: true,
    estimatedSurvivalHorizonMonths: 8,
    status: 'UNDER_EXPEDITED_REVIEW',
  },
];

// ==========================================
// OSI-P 9-Stage Cryptographic Pipeline (R1-R9)
// ==========================================

export const OSIP_PIPELINE_STAGES: OsipStage[] = [
  {
    stageId: 'R1',
    stageNumber: 1,
    name: 'Clinical Feature & Genomic Ingestion',
    codeName: 'OSIP_INGEST_CANONICAL',
    description: 'Autonomous ingestion of SSA 8001/8002 clinical claims, eDIB records, and genomic biomarker crosswalk data.',
    algorithmStandard: 'JSON-LD / HL7 FHIR v4 / RFC 8259 Canonical Format',
    latencyMs: 14,
    inputPayloadType: 'Raw Medical Records & VCF Assays',
    outputSignature: 'Canonical Claim Vector ci ∈ R^d',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 4000).toISOString(),
  },
  {
    stageId: 'R2',
    stageNumber: 2,
    name: 'LSH Hash Bucket & Vector Projection',
    codeName: 'MORTAR_LSH_PROJECTION',
    description: 'Cosine locality-sensitive hashing projects high-dimensional clinical vectors into O(n log m) priority buckets.',
    algorithmStandard: 'Cosine-LSH (Random Hyperplanes, k=16, L=8)',
    latencyMs: 8,
    inputPayloadType: 'Normalized Claim Vector',
    outputSignature: 'Hash Bucket ID: 0x9f4a... [Collisions < 0.002%]',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 4000).toISOString(),
  },
  {
    stageId: 'R3',
    stageNumber: 3,
    name: 'Mortality & Vulnerability Weighting',
    codeName: 'MORTAR_RISK_EVAL',
    description: 'Computes objective 6-month mortality risk Rm(ci), socioeconomic vulnerability Rv(ci), and temporal delay Rt(ci).',
    algorithmStandard: 'Nonlinear Actuarial Staging P(ci) = αRm + βRv + γRt',
    latencyMs: 6,
    inputPayloadType: 'LSH Bucket Cohort',
    outputSignature: 'Unadjusted Score: P0(ci) ∈ [0.0, 100.0]',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 3500).toISOString(),
  },
  {
    stageId: 'R4',
    stageNumber: 4,
    name: 'Demographic Bias & Fairness Jitter',
    codeName: 'FAIRNESS_JITTER_R8',
    description: 'Continuous R8 anomaly detection audits queue dispersion; dynamically injects zero-mean fairness jitter εi ~ U(0, η).',
    algorithmStandard: 'Demographic Parity Audit (p-rule >= 0.95)',
    latencyMs: 4,
    inputPayloadType: 'Score Distribution',
    outputSignature: 'Debiased Score + Jitter εi',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 3000).toISOString(),
  },
  {
    stageId: 'R5',
    stageNumber: 5,
    name: 'Anti-Starvation Enforcement',
    codeName: 'HARD_CUTOFF_GUARD',
    description: 'Enforces statutory anti-starvation cutoffs: if ti > Tmax (365 days), sets P(ci) = ∞ for immediate mandatory triage.',
    algorithmStandard: 'Hard Temporal Barrier Guard ti > Tmax',
    latencyMs: 2,
    inputPayloadType: 'Priority Score + Wait Time ti',
    outputSignature: 'Final Priority Score P(ci)',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 2500).toISOString(),
  },
  {
    stageId: 'R6',
    stageNumber: 6,
    name: 'SHA3-256 Leaf Hash Generation',
    codeName: 'CRYPTO_LEAF_HASH',
    description: 'Encapsulates all administrative triage actions, asset rebalances, and claimant states into cryptographic leaf hashes.',
    algorithmStandard: 'NIST FIPS 202 SHA3-256(Block_i)',
    latencyMs: 3,
    inputPayloadType: 'Triage Event Payload',
    outputSignature: 'H_leaf = 0x4d8a1c97f... [256-bit]',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 2000).toISOString(),
  },
  {
    stageId: 'R7',
    stageNumber: 7,
    name: 'Merkle Root Tree Aggregation',
    codeName: 'MERKLE_TREE_AGGREGATE',
    description: 'Aggregates all leaf transactions into binary Merkle Tree with logarithmic inclusion proof generation.',
    algorithmStandard: 'Binary Merkle Tree (RFC 6962 / FIPS 202)',
    latencyMs: 9,
    inputPayloadType: 'Leaf Hash Batch (n=128)',
    outputSignature: 'H_root = 0x7e4b91f038... [Depth=7]',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 1500).toISOString(),
  },
  {
    stageId: 'R8',
    stageNumber: 8,
    name: 'Post-Quantum Attestation (ML-DSA-87)',
    codeName: 'POST_QUANTUM_SIGN',
    description: 'Cryptographically signs Merkle root using NIST FIPS 204 (ML-DSA-87 / Dilithium-III) to eliminate harvest-now decrypt-later risks.',
    algorithmStandard: 'NIST FIPS 204 (ML-DSA-87) & FIPS 203 (ML-KEM-1024)',
    latencyMs: 18,
    inputPayloadType: 'H_root + Fiduciary Committee Header',
    outputSignature: 'Signature: ML-DSA-87 [4595 Bytes Verified]',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 1000).toISOString(),
  },
  {
    stageId: 'R9',
    stageNumber: 9,
    name: 'FRE 902(13)-(14) Self-Authenticating Evidence',
    codeName: 'EVIDENTIARY_SEAL',
    description: 'Generates self-authenticating legal evidentiary record admissible in federal court under Federal Rules of Evidence 902(13)-(14).',
    algorithmStandard: 'FRE 902(13)-(14) Qualified Person Certification Hash',
    latencyMs: 5,
    inputPayloadType: 'Signed Merkle Root + Fiduciary Seal',
    outputSignature: 'FRE-CERT-2026-UDTA-SSA-00918',
    verificationStatus: 'VERIFIED',
    lastExecutedAt: new Date(Date.now() - 500).toISOString(),
  },
];

// ==========================================
// Sample OSI-P Merkle-DAG Nodes & CID Chains
// ==========================================

export const INITIAL_OSIP_DAG_NODES: OsipMerkleDagNode[] = [
  {
    cid: 'bafybeicv537k6q3n6x3v7k2q3n6x3v7k2q3n6x3v7k2q3n6x3v7k2q3n6x',
    blockHeight: 184920,
    timestamp: new Date(Date.now() - 9000).toISOString(),
    parents: ['bafyrei2a9b4c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3'],
    links: [
      { name: 'claimant-triage-shard-a', cid: 'bafyreih738291048201938475610293847561029384756102938475610', sizeBytes: 14280 },
      { name: 'dyreo-state-delta', cid: 'bafyreig837264810293847561029384756102938475610293847561029', sizeBytes: 8940 },
    ],
    merkleRootHash: '0x7e4b91f038d15e478546197b91d2fa9541a0e67c823091726a6ef41d39b8c9d1',
    dagType: 'CLAIMANT_DAG_ROOT',
    dilithiumSignature: 'ML-DSA-87:0x5f91e32904bc8d7192a014ef8910bca376198d41e729a8...[Verified FIPS 204]',
    mlKemEncapsulation: 'ML-KEM-1024:0x9812af4109ca887123ef...[Ciphertext Key 1568B]',
    nodePayloadCount: 4,
    nodes: [
      {
        index: 0,
        claimantIdOrTxId: 'CLM-2026-90412',
        eventType: 'CLAIMANT_TRIAGE',
        sha3Hash: '0x9a812bc4f91038e712a014829bcdef1829304812a78192038475819203948571',
        witnessProof: ['0x12ab...', '0x34cd...'],
      },
      {
        index: 1,
        claimantIdOrTxId: 'CLM-2026-88194',
        eventType: 'CLAIMANT_TRIAGE',
        sha3Hash: '0x8b7c6d5e4f3a210987654321fedcba0987654321abcdef0123456789abcdef01',
        witnessProof: ['0x56ef...', '0x78ab...'],
      },
      {
        index: 2,
        claimantIdOrTxId: 'DYREO-REBAL-Q4',
        eventType: 'DYREO_REBALANCE',
        sha3Hash: '0x1029384756102938475610293847561029384756102938475610293847561029',
        witnessProof: ['0x90cd...', '0xef12...'],
      },
      {
        index: 3,
        claimantIdOrTxId: 'PROOF-OF-RESERVES-9S',
        eventType: 'PROOF_OF_RESERVES',
        sha3Hash: '0xfeedbeef0123456789abcdef0123456789abcdef0123456789abcdef01234567',
        witnessProof: ['0x3456...', '0x7890...'],
      },
    ],
    auditorId: 'AUDITOR-JUDICIAL-INSPECTOR-GENEVA-01',
    freAuthenticationSeal: 'FRE-902(13)-(14)-HASH-0x7e4b91f038d15e478546197b91d2fa9541a0e67c823091726a6ef41d39b8c9d1',
  },
  {
    cid: 'bafyrei2a9b4c8d7e6f5a4b3c2d1e0f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3',
    blockHeight: 184919,
    timestamp: new Date(Date.now() - 18000).toISOString(),
    parents: ['bafyrei102938475610293847561029384756102938475610293847561029384756'],
    links: [
      { name: 'pro-se-aid-shard', cid: 'bafyreis837264810293847561029384756102938475610293847561029', sizeBytes: 11200 },
    ],
    merkleRootHash: '0x3a91c84f9018274d619902bcfa7102834b910e198273645019a8b7c6d5e4f3a2',
    dagType: 'SPEND_TRANS_DAG',
    dilithiumSignature: 'ML-DSA-87:0x12a9bc83940182ef0192847561029384...[Verified FIPS 204]',
    mlKemEncapsulation: 'ML-KEM-1024:0x49182bc810293847...[Ciphertext Key 1568B]',
    nodePayloadCount: 2,
    nodes: [
      {
        index: 0,
        claimantIdOrTxId: 'DISTRIB-PROSE-AID-09',
        eventType: 'SPEND_DISTRIBUTION',
        sha3Hash: '0x1284910283471029384756102938475610293847561029384756102938475610',
        witnessProof: ['0xaa11...', '0xbb22...'],
      },
      {
        index: 1,
        claimantIdOrTxId: 'CLM-2026-92147',
        eventType: 'CLAIMANT_TRIAGE',
        sha3Hash: '0x7788990011223344556677889900112233445566778899001122334455667788',
        witnessProof: ['0xcc33...', '0xdd44...'],
      },
    ],
    auditorId: 'AUDITOR-JUDICIAL-INSPECTOR-GENEVA-01',
    freAuthenticationSeal: 'FRE-902(13)-(14)-HASH-0x3a91c84f9018274d619902bcfa7102834b910e198273645019a8b7c6d5e4f3a2',
  },
];

// ==========================================
// $300M Capital Restructuring Master Portfolio
// ==========================================

export const CAPITAL_SUB_ACCOUNTS: CapitalSubAccount[] = [
  {
    accountName: 'Sovereign Liquidity Reserve (Sub-Account A)',
    code: 'SUB-ACCT-A-SOVEREIGN-LIQUIDITY',
    capitalAmount: 150000000,
    allocationPct: 50.0,
    custodianBank: 'PKB Private Bank SA (Lugano/Geneva, Switzerland)',
    regulatoryJurisdiction: 'Switzerland (FINMA Banking Supervision)',
    governanceLaw: 'Swiss Trust Law & UDTA Purpose Trust Joint Charter',
    investmentFocus: 'US Treasury Inflation-Protected Securities (TIPS), AAA Municipal Bonds, Money Market Resiliency Reserves',
    liquidityTier: 'IMMEDIATE_T0',
    annualTargetYieldPct: 5.15,
    currentAnnualYieldUsd: 7725000,
  },
  {
    accountName: 'Infrastructure & Development Fund (Sub-Account B)',
    code: 'SUB-ACCT-B-INFRASTRUCTURE-NOI',
    capitalAmount: 150000000,
    allocationPct: 50.0,
    custodianBank: 'Delaware Trust Company / Wilmington Escrow',
    regulatoryJurisdiction: 'Delaware / Maryland Statutory Purpose Trust',
    governanceLaw: 'Uniform Directed Trust Act (UDTA) 12 Del. C. § 3570',
    investmentFocus: 'Acquisition & clinical-stability retrofits of municipal rowhomes (Baltimore, Philadelphia, Wilmington), disability sanctuary housing & HIV-Zinc R&D facilities',
    liquidityTier: 'REAL_ASSET_NOI',
    annualTargetYieldPct: 7.45,
    currentAnnualYieldUsd: 11175000,
  },
];

export const BOND_TRANCHES: BondTranche[] = [
  {
    issuer: 'USEC Inc. (now Centrus Energy Corp.)',
    description: 'Senior Unsecured Notes due 2009',
    cusip: '90333E-LEG-09',
    parValueUsd: 150000000,
    settlementTerms: 'Redeemable at principal plus accrued interest & make-whole premium discounted at Adjusted Treasury Rate + 50 bps.',
    restructuringStatus: 'Pledged to Purpose Trust Foundation; Real Asset Conversion into Sub-Account A',
    interestRatePct: 6.75,
    perpetualReplacementAsset: 'UDTA Sub-Account A Sovereign TIPS Allocation ($75M)',
  },
  {
    issuer: 'USEC Inc.',
    description: 'Senior Unsecured Notes due 2006',
    cusip: '90333E-LEG-06',
    parValueUsd: 150000000,
    settlementTerms: 'Redeemable at par plus accrued interest; semi-annual coupons on Jan 20 & July 20.',
    restructuringStatus: 'Restructured under Chapter 11 Plan of Reorganization; Transferred to Sub-Account B',
    interestRatePct: 6.625,
    perpetualReplacementAsset: 'UDTA Sub-Account B Municipal Rowhome Real Estate ($75M)',
  },
  {
    issuer: 'Centrus Energy Corp. (LEU)',
    description: '8.0% PIK Toggle Notes due 2019/2024 (New Notes)',
    cusip: '15643U-PIK-24',
    parValueUsd: 50000000,
    settlementTerms: 'Redeemable at 100% principal plus accrued interest; PIK toggle option allowed for 3.0% to 5.5%.',
    restructuringStatus: 'Active Successor Settlement Asset via DTC to Banco Santander, S.A.',
    interestRatePct: 8.0,
    perpetualReplacementAsset: 'HIV-Zinc Eradication R&D Clinical Pipeline (SAMT-19 & DC Vaccines) ($50M)',
  },
  {
    issuer: 'USEC Inc.',
    description: '3.0% Convertible Senior Notes due 2014',
    cusip: '90333EAC2',
    parValueUsd: 75000000,
    settlementTerms: 'Triparty Pledge; Cancelled in exchange for cash and New Reorganized Equity under Plan.',
    restructuringStatus: 'Reorganized Common Stock (LEU) Pro Rata Senior Debt Conversion',
    interestRatePct: 3.0,
    perpetualReplacementAsset: 'Municipal Disability Sanctuary Rowhomes & Zero-Mortality Triage Reserve ($50M)',
  },
  {
    issuer: 'Centrus Energy Corp.',
    description: 'Series B-1 12.75% Convertible Preferred Stock & Common',
    cusip: '90333E108',
    parValueUsd: 75000000,
    settlementTerms: 'Cancelled in exchange for New Class A Common Stock & Subordinated Cash Equivalents.',
    restructuringStatus: 'Converted to Perpetual Purpose Equity Reserve under 5th Amendment Takings Protection',
    interestRatePct: 12.75,
    perpetualReplacementAsset: 'Perpetual Purpose Trust Reserve Endowment ($50M)',
  },
];

// ==========================================
// Governance Committees under UDTA
// ==========================================

export const FIDUCIARY_ENTITIES: FiduciaryEntity[] = [
  {
    committeeId: 'INVESTMENT_COMMITTEE',
    title: 'Trust Director (Investment Committee)',
    statutoryRole: 'Fiduciary Authority over Asset Allocation & DYREO Optimization',
    primaryResponsibilities: [
      'Executes multi-period constrained portfolio optimization via the DYREO algorithm.',
      'Maintains adherence to the Uniform Prudent Investor Act (UPIA) fiduciary standard.',
      'Enforces asset allocation constraints: Housing [40-50%], HIV-Zinc R&D [15-25%], Fixed Income [20-30%], Liquidity [5-15%].',
      'Monitors contractual actuarial mortality & solvency threshold compliance (Mortality Rate -> 0, Efficacy >= 99.5%).',
    ],
    legalStandard: 'Uniform Prudent Investor Act (UPIA) & UDTA § 105',
    votingThreshold: 'Simple Majority (3 of 5 Fiduciary Trustees)',
    currentMembersCount: 5,
    activeProtections: ['Fiduciary Indemnification', 'Real-time Mark-to-Market Audit', 'Downside Value-at-Risk Caps'],
  },
  {
    committeeId: 'DISTRIBUTION_COMMITTEE',
    title: 'Administrative Oversight Committee (Distribution Committee)',
    statutoryRole: 'Directs Income Distributions for SSA Backlog & MORTAR Infrastructure',
    primaryResponsibilities: [
      'Allocates trust net income exclusively to SSA adjudication acceleration and claimant backlogs.',
      'Directs funding for MORTAR Locality-Sensitive Hashing compute infrastructure.',
      'Funds pro se legal aid and scaffolding for vulnerable applicants awaiting disability determinations.',
      'Guarantees non-diversion of purpose funds toward general federal expenditure.',
    ],
    legalStandard: 'Statutory Purpose Mandate & UDTA § 108',
    votingThreshold: 'Two-Thirds Supermajority (4 of 6 Fiduciaries)',
    currentMembersCount: 6,
    activeProtections: ['Beneficiary Class Representation', 'Quarterly Dispersal Audits', 'Conflict-of-Interest Barriers'],
  },
  {
    committeeId: 'TRUST_PROTECTOR',
    title: 'Trust Protector (Perpetuity & Veto Authority)',
    statutoryRole: 'Enforces Perpetuity Constraint & Spend-Rate Smoothing Rules',
    primaryResponsibilities: [
      'Holds absolute veto power over any structural amendments or attempts to invade principal.',
      'Enforces the Perpetuity Constraint: under no circumstance may trust principal be invaded.',
      'Monitors Spend-Rate Rule: Annual distribution D(t) <= 0.05 * (1/5) * sum_{k=1}^5 Corpus(t-k).',
      'Protects trust assets under 5th Amendment Takings Clause jurisprudence against legislative seizure.',
    ],
    legalStandard: 'UDTA § 103 & Delaware Purpose Trust Statutory Shield',
    votingThreshold: 'Unanimous Protector Consent Required for Any Charter Rule Change',
    currentMembersCount: 3,
    activeProtections: ['Absolute Veto Power', '5th Amendment Constitutional Defense', '5% Smoothed Distribution Ceiling'],
  },
  {
    committeeId: 'JUDICIAL_AUDITOR',
    title: 'Judicial Auditor & Independent Cryptographic Inspector',
    statutoryRole: 'Continuous Merkle Audit & FRE 902(13)-(14) Authentication',
    primaryResponsibilities: [
      'Maintains real-time cryptographic audit access to the 9-stage OSI-P pipeline.',
      'Validates NIST FIPS 204 (ML-DSA-87) post-quantum digital signatures on every 9-second block.',
      'Issues Federal Rules of Evidence 902(13)-(14) data self-authentication certifications for court filings.',
      'Audits demographic parity and fairness jitter (εi) in MORTAR queue priority scores.',
    ],
    legalStandard: 'Federal Rules of Evidence 902(13)-(14) & Swiss Banking Standards',
    votingThreshold: 'Independent Autonomous Oversight (Unilateral Veto upon Cryptographic Anomaly)',
    currentMembersCount: 2,
    activeProtections: ['NIST FIPS 204 Quantum Cryptographic Signatures', 'Immutable Merkle Proofs', 'Continuous Anomaly Detection'],
  },
];

// ==========================================
// Simulation Helper: DYREO Multi-Period
// ==========================================

export function simulateDyreo(
  startCorpus: number = 324850000,
  horizonYears: number = 10,
  weights: { housing: number; hivZincRnD: number; fixedIncome: number; liquidity: number } = {
    housing: 0.45,
    hivZincRnD: 0.20,
    fixedIncome: 0.25,
    liquidity: 0.10,
  },
  alpha: number = 0.5,
  beta: number = 0.3,
  gamma: number = 0.2
): DyreoSimulationResult {
  // Yield rates
  const yieldHousing = 0.078;
  const yieldHivZinc = 0.094;
  const yieldFixed = 0.051;
  const yieldLiquidity = 0.0435;

  const blendedGrossYield =
    weights.housing * yieldHousing +
    weights.hivZincRnD * yieldHivZinc +
    weights.fixedIncome * yieldFixed +
    weights.liquidity * yieldLiquidity;

  const operatingExpenses = 0.0095;
  const netYield = blendedGrossYield - operatingExpenses;

  // Downside risk estimate
  const downsideRiskPct = Math.max(0.2, Number((gamma * 3.0 + (weights.housing - 0.45) * 3.5).toFixed(2)));

  const socialImpactMet = weights.housing * 96 + weights.hivZincRnD * 99 + weights.fixedIncome * 82 + weights.liquidity * 78 >= 88;
  const boundsRespected =
    weights.housing >= 0.40 && weights.housing <= 0.50 &&
    weights.hivZincRnD >= 0.15 && weights.hivZincRnD <= 0.25 &&
    weights.fixedIncome >= 0.20 && weights.fixedIncome <= 0.30 &&
    weights.liquidity >= 0.05 && weights.liquidity <= 0.15;
  const fullInvestmentMet = Math.abs(weights.housing + weights.hivZincRnD + weights.fixedIncome + weights.liquidity - 1.0) < 0.001;
  const capitalPreservationMet = downsideRiskPct <= 5.0;

  const trajectory: DyreoSimulationYear[] = [];
  let currentCorpus = startCorpus;
  const pastCorpora: number[] = [startCorpus * 0.94, startCorpus * 0.96, startCorpus * 0.98, startCorpus * 0.99, startCorpus];

  for (let yr = 1; yr <= horizonYears; yr++) {
    const grossYieldAmount = Math.round(currentCorpus * blendedGrossYield);
    const netNoi = Math.round(currentCorpus * netYield);

    // 5-year smoothed corpus calculation
    const fiveYearAvg = Math.round(pastCorpora.slice(-5).reduce((a, b) => a + b, 0) / 5);
    const maxSpendLimit = Math.round(fiveYearAvg * 0.05);

    // Target spend: distribute up to 4.6% or capped by limit
    const actualDistribution = Math.min(maxSpendLimit, Math.round(currentCorpus * 0.046));
    const retainedGrowth = netNoi - actualDistribution;

    const corpusEnd = currentCorpus + retainedGrowth;

    // Beneficiary impact metrics & mortality metrics approaching 0
    const claimantsAccelerated = Math.round((actualDistribution / 14250000) * 114280 * (1 + yr * 0.05));
    const deathsAverted = Math.round((actualDistribution / 14250000) * 31420 * (1 + yr * 0.08));
    const actuarialMortalityRate = Number(Math.max(0.0001, 0.001 / Math.pow(1.25, yr)).toFixed(5));

    trajectory.push({
      year: yr,
      corpusStart: currentCorpus,
      corpusEnd,
      grossYieldAmount,
      grossYieldPct: Number((blendedGrossYield * 100).toFixed(2)),
      netNoi,
      fiveYearAvgCorpus: fiveYearAvg,
      spendLimit: maxSpendLimit,
      actualDistribution,
      retainedCompoundedGrowth: retainedGrowth,
      claimantsAccelerated,
      preventableDeathsAverted: deathsAverted,
      actuarialMortalityRate,
    });

    pastCorpora.push(corpusEnd);
    currentCorpus = corpusEnd;
  }

  return {
    horizonYears,
    weights,
    alphaReturn: alpha,
    betaSocialImpact: beta,
    gammaRiskAversion: gamma,
    blendedGrossYieldPct: Number((blendedGrossYield * 100).toFixed(2)),
    netYieldPct: Number((netYield * 100).toFixed(2)),
    downsideRiskProbabilityPct: downsideRiskPct,
    capitalPreservationEpsilon: 0.05,
    meetsConstraints: socialImpactMet && boundsRespected && fullInvestmentMet && capitalPreservationMet,
    constraintDetails: {
      socialImpactMet,
      capitalPreservationMet,
      boundsRespected,
      fullInvestmentMet,
    },
    yearlyTrajectory: trajectory,
  };
}

// ==========================================
// MORTAR Priority Calculator Helper
// ==========================================

export function calculateMortarPriority(
  mortalityRisk: number, // Rm in [0, 1]
  socioeconomicVuln: number, // Rv in [0, 1]
  waitDays: number, // t in days
  alpha: number = 40.0,
  beta: number = 30.0,
  gamma: number = 30.0,
  fairnessJitterMax: number = 0.05
): {
  finalScore: number;
  temporalPenalty: number;
  fairnessJitter: number;
  antiStarvationApplied: boolean;
  tier: 'CRITICAL_ACCELERATED' | 'HIGH_PRIORITY' | 'STANDARD_EXPEDITED' | 'MONITORED';
} {
  // Hard anti-starvation cutoff after 365 days
  if (waitDays > 365) {
    return {
      finalScore: 100.0,
      temporalPenalty: 50.0,
      fairnessJitter: 0.0,
      antiStarvationApplied: true,
      tier: 'CRITICAL_ACCELERATED',
    };
  }

  // Super-linear temporal delay after 90 days: Rt = ((t - 90)^1.6) / 250
  let temporalPenalty = 0;
  if (waitDays > 90) {
    temporalPenalty = Math.min(30.0, Math.pow(waitDays - 90, 1.6) / 250);
  }

  const jitter = Number(((Math.random() - 0.5) * 2 * fairnessJitterMax).toFixed(3));
  const rawScore =
    (mortalityRisk * alpha) +
    (socioeconomicVuln * beta) +
    temporalPenalty +
    jitter;

  const finalScore = Number(Math.min(99.9, Math.max(1.0, rawScore)).toFixed(1));

  let tier: 'CRITICAL_ACCELERATED' | 'HIGH_PRIORITY' | 'STANDARD_EXPEDITED' | 'MONITORED' = 'MONITORED';
  if (finalScore >= 90) tier = 'CRITICAL_ACCELERATED';
  else if (finalScore >= 75) tier = 'HIGH_PRIORITY';
  else if (finalScore >= 60) tier = 'STANDARD_EXPEDITED';

  return {
    finalScore,
    temporalPenalty: Number(temporalPenalty.toFixed(1)),
    fairnessJitter: jitter,
    antiStarvationApplied: false,
    tier,
  };
}
