export interface User {
  id: string;
  email: string;
  name: string;
  role: 'member' | 'admin' | 'compliance' | 'treasury';
  status: 'active' | 'suspended';
  kycStatus: 'pending' | 'approved' | 'rejected';
  emailVerified: boolean;
  totpEnabled: boolean;
  failedLoginAttempts: number;
  lockedUntil?: string | null;
  lastLoginAt: string;
  memberId: string;
}

export interface Member {
  id: string;
  userId: string;
  claimNumber: string;
  claimAmount: number;
  tADRBalance: number;
  allocationDate: string;
  accreditationStatus: 'accredited' | 'pending' | 'institutional';
}

export interface Holding {
  id: string;
  memberId: string;
  asset: string;
  quantity: number;
  priceUsd: number;
  valueUsd: number;
  custodian: string;
  allocation?: number;
  updatedAt: string;
}

export interface Order {
  id: string;
  memberId: string;
  pair: string;
  side: 'buy' | 'sell';
  type: 'limit' | 'market' | 'stop-loss' | 'stop-limit';
  price: number | null;
  quantity: number;
  filled: number;
  status: 'open' | 'partial' | 'filled' | 'cancelled';
  createdAt: string;
}

export interface Trade {
  id: string;
  pair: string;
  price: number;
  quantity: number;
  takerOrderId: string;
  makerOrderId: string;
  takerSide: 'buy' | 'sell';
  timestamp: string;
}

export interface Activity {
  id: string;
  memberId: string;
  type: 'allocation' | 'deposit' | 'trade' | 'conversion' | 'reconciliation' | 'security';
  description: string;
  amount: string;
  timestamp: string;
}

export interface Statement {
  id: string;
  memberId: string;
  period: string;
  type: 'monthly' | 'quarterly' | 'annual' | 'tax';
  generatedAt: string;
  fileUrl: string;
}

export interface ReconciliationResult {
  asset: string;
  ledgerBalance: number;
  custodyBalance: number;
  variancePct: number;
  status: 'RECONCILED' | 'BREACH';
  lastAudit: string;
}

export interface AuditLog {
  id: string;
  userId: string | null;
  action: string;
  method: string;
  path: string;
  ip: string;
  statusCode: number;
  durationMs: number;
  metadata: string;
  timestamp: string;
}

export interface ConversionQuote {
  quoteId: string;
  amount: number;
  target: string;
  rate: number;
  feeUsd: number;
  outputAmount: number;
  expiresAt: string;
}

export interface CryptoWallet {
  asset: string;
  name: string;
  symbol: string;
  network: string;
  address: string;
  legacyAddress?: string;
  memo?: string;
  totalBalance: number;
  availableBalance: number;
  lockedBalance: number;
  hotBalance: number;
  coldBalance: number;
  minDeposit: number;
  minWithdrawal: number;
  withdrawalFee: number;
  feeUnit: string;
}

export interface WalletTransaction {
  id: string;
  userId: string;
  type: 'deposit' | 'withdrawal';
  asset: string;
  amount: number;
  fee: number;
  address: string;
  fromAddress?: string;
  txHash: string;
  network: string;
  confirmations: number;
  requiredConfirmations: number;
  status: 'pending' | 'confirming' | 'completed' | 'failed' | 'rejected';
  timestamp: string;
}

export interface PortfolioSnapshot {
  id: string;
  timestamp: string;
  date: string;
  totalValue: number;
  tADRValue: number;
  stablecoinValue: number;
  cryptoValue: number;
  rwaValue: number;
  btcPrice?: number;
  ethPrice?: number;
  change24h?: number;
  change24hPct?: number;
}

export interface GoogleWalletXfer {
  xferId: string;
  direction: 'to_google_wallet' | 'from_google_wallet';
  asset: string;
  amount: number;
  usdValue: number;
  feeUsd: number;
  recipientEmail: string;
  passObjectId: string;
  classId: string;
  signingMode: 'rs256_production' | 'sandbox_preview';
  status: 'issued_to_wallet' | 'settled_from_wallet';
  memo: string;
  saveUrl: string;
  genericObject?: Record<string, any>;
  createdAt: string;
}

export interface HfSpaceFile {
  filename: string;
  language: string;
  description: string;
  content: string;
  bytes: number;
}

export interface TrustOverview {
  totalCorpusUsd?: number;
  smoothedCorpusUsd?: number;
  annualDistributionCapUsd?: number;
  distributionRatePct?: number;
  actuarialSolvencyRatio?: number;
  mortalityIndex?: number;
  activeSsaClaimants?: number;
  hivZincEradicationFundUsd?: number;
  [key: string]: any;
}

export interface DyreoAssetClass {
  id?: string;
  name?: string;
  category?: string;
  allocationPct?: number;
  targetPct?: number;
  currentValueUsd?: number;
  netYieldPct?: number;
  carbonOffsetTons?: number;
  occupancyRatePct?: number;
  [key: string]: any;
}

export interface DyreoSimulationYear {
  year?: number;
  corpusStart?: number;
  corpusEnd?: number;
  housingValueUsd?: number;
  cleanEnergyValueUsd?: number;
  fixedIncomeValueUsd?: number;
  liquidityValueUsd?: number;
  totalPortfolioUsd?: number;
  netOperatingIncomeUsd?: number;
  annualDistributionUsd?: number;
  actuarialBufferUsd?: number;
  [key: string]: any;
}

export interface DyreoSimulationResult {
  horizonYears?: number;
  years?: DyreoSimulationYear[];
  finalCorpusUsd?: number;
  totalDistributedUsd?: number;
  averageAnnualYieldPct?: number;
  weights?: any;
  [key: string]: any;
}

export interface MortalitySolvencyMetrics {
  year?: number;
  mortalityRatePer100k?: number;
  actuarialSolvencyIndex?: number;
  hivZincEradicationProgressPct?: number;
  mortalityApproachingZeroIndex?: number;
  hivZincTrialsActive?: number;
  actuarialMortalityRatePerThousand?: number;
  [key: string]: any;
}

export interface HivZincProject {
  id?: string;
  code?: string;
  title?: string;
  leadResearcher?: string;
  institution?: string;
  phase?: string;
  budgetUsd?: number;
  mortalityReductionImpactPct?: number;
  zincEfficacyScore?: number;
  status?: string;
  clinicalPhase?: string;
  therapeuticIndex?: number;
  description?: string;
  leadInvestigator?: string;
  fundingAllocationUsd?: number;
  [key: string]: any;
}

export interface DemographicMortalityCohort {
  id?: string;
  region?: string;
  populationSize?: number;
  baselineMortalityPer1k?: number;
  currentZincImpactRatePer1k?: number;
  ncp7CoveragePct?: number;
  sanctuaryAccessScore?: number;
  baselineMortalityRate?: number;
  postInterventionMortalityRate?: number;
  reductionPct?: number;
  populationCovered?: number;
  riskIndex?: number;
  dcVaccineUptakePct?: number;
  [key: string]: any;
}

export interface SsaListingCrosswalk {
  geneSymbol?: string;
  rsId?: string;
  genotype?: string;
  molecularConsequence?: string;
  phenotypicDomain?: string;
  ssaListingCodes?: string[];
  ssaListingTitles?: string[];
  clinicalSeverityWeight?: number;
  [key: string]: any;
}

export interface MortarClaimant {
  id?: string;
  ssnMasked?: string;
  applicantName?: string;
  claimNumber?: string;
  age?: number;
  state?: string;
  daysInQueue?: number;
  waitDays?: number;
  filingDate?: string;
  initialPriorityScore?: number;
  mortalityRiskScore?: number;
  socioeconomicVulnerability?: number;
  temporalDelayPenalty?: number;
  fairnessJitter?: number;
  finalPriorityScore?: number;
  antiStarvationApplied?: boolean;
  lshBucket?: string;
  lshClusterDistance?: number;
  primaryImpairment?: string;
  ssaListingCode?: string;
  clinicalBiomarker?: string;
  geneticBiomarker?: string;
  status?: string;
  triageTier?: string;
  [key: string]: any;
}

export interface OsipStage {
  stageId?: string;
  stageNumber?: number;
  name?: string;
  codeName?: string;
  description?: string;
  algorithmStandard?: string;
  latencyMs?: number;
  inputPayloadType?: string;
  outputSignature?: string;
  verificationStatus?: string;
  lastExecutedAt?: string;
  [key: string]: any;
}

export interface OsipMerkleDagNode {
  cid?: string;
  parents?: string[];
  blockHeight?: number;
  timestamp?: string;
  payloadSummary?: string;
  postQuantumSignature?: string;
  consensusCommittee?: string;
  merkleRootHash?: string;
  verified?: boolean;
  stage?: string;
  dagType?: string;
  dilithiumSignature?: string;
  auditorId?: string;
  nodes?: any[];
  links?: any[];
  [key: string]: any;
}

export interface CapitalSubAccount {
  id?: string;
  accountName?: string;
  name?: string;
  code?: string;
  cusip?: string;
  parValueUsd?: number;
  parValue?: number;
  couponRatePct?: number;
  couponRate?: number;
  replacementAsset?: string;
  targetAllocationUsd?: number;
  currentValuationUsd?: number;
  valuationUsd?: number;
  status?: string;
  [key: string]: any;
}

export interface BondTranche {
  id?: string;
  name?: string;
  issuer?: string;
  cusip?: string;
  originalParUsd?: number;
  notionalUsd?: number;
  couponRatePct?: number;
  couponRate?: number;
  maturityYear?: number;
  maturityDate?: string;
  restructuringStatus?: string;
  assignedSubAccount?: string;
  yieldPct?: number;
  description?: string;
  [key: string]: any;
}

export interface FiduciaryEntity {
  committeeId?: string;
  id?: string;
  name?: string;
  title?: string;
  mandate?: string;
  role?: string;
  chairperson?: string;
  votingMembers?: number;
  udtaAuthorityLevel?: string;
  vetoPower?: boolean;
  meetingFrequency?: string;
  jurisdiction?: string;
  oversightStandard?: string;
  [key: string]: any;
}
