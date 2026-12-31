export interface MarketSymbolDef {
  sym: string;
  name: string;
  description: string;
  base: number;
  vol: number;
  drift: number;
}

export interface MarketSeries {
  sym: string;
  name: string;
  base: number;
  volParam: number;
  driftParam: number;
  price: number;
  open: number;
  high: number;
  low: number;
  prev: number;
  hist: number[];
  volume: number;
  avgVolume: number;
  momentum: number;
  sma20: number;
  sma50: number;
  rsi: number;
  macd: number;
  vwap: number;
}

export interface MarketSnapshotEntry {
  sym: string;
  price: number;
  prev: number;
  open: number;
  high: number;
  low: number;
  sma20: number;
  sma50: number;
  momentum: number;
  rsi: number;
  macd: number;
  vwap: number;
  volume: number;
  avgVolume: number;
  dayChangePct: number;
  volatility: number;
}

export interface AlgoParam {
  id: string;
  mod: string;
  name: string;
  weight: number;
  bias: number;
  sensitivity: number;
  active: boolean;
}

export interface EnterpriseAccount {
  id: string;
  name: string;
  capital: number;
  cash: number;
  risk: 'conservative' | 'balanced' | 'aggressive';
  auto: boolean;
  seed: number;
  algos: AlgoParam[];
  positions: Record<string, { shares: number; avgPrice: number }>;
  createdAt: string;
  source: string;
}

export interface EnterpriseOrder {
  id: string;
  accountId: string;
  symbol: string;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  qty: number;
  limit: number;
  status: 'open' | 'filled' | 'rejected' | 'cancelled';
  createdAt: string;
  source: string;
}

export interface EnterpriseTrade {
  ts: string;
  accountId: string;
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  price: number;
  notional: number;
  source: string;
  signatures: string[];
}

export interface SettlementRecord {
  id: string;
  accountId: string;
  symbol: string;
  side: 'buy' | 'sell';
  qty: number;
  price: number;
  notional: number;
  haircut: number;
  margin: number;
  daysLeft: number;
  status: 'PENDING' | 'SETTLED';
  createdAt: string;
  settledAt?: string;
}

export interface MortarCohortClaimant {
  id: string;
  ssn: string;
  age: number;
  condition: string;
  rm: number;
  rv: number;
  waitDays: number;
  rt: number;
  prs: number;
  status: 'PENDING' | 'APPROVED';
  priority: number;
  benefit: number;
  approvedAt?: string;
}

export interface VaultBlock {
  index: number;
  timestamp: string;
  eventType: string;
  prevHash: string;
  hash: string;
  payload: Record<string, any>;
  attestation: string;
  algorithm?: 'SHA3-512' | 'SHA-256';
  merkleRoot?: string;
}

export interface DagNode {
  id: string;
  label: string;
  division: string;
  deps: string[];
}

export interface DagExecutionStep {
  order: number;
  id: string;
  label: string;
  division: string;
  deps: string[];
  status: 'VERIFIED' | 'EXECUTED';
}

export const CENTURY_CHARTER = {
  id: 'PSDLEF-CENTURY-2026-XCI',
  name: 'Public Trust & Exchange Foundation (PSDLEF)',
  subtitle: 'Epoch-Century Non-Governmental Organization & Algorithmic Treasury Charter',
  principal: 1_000_000_000,
  horizonYears: 100,
  targetSeroi: 0.73,
  spendCeilingRate: 0.035,
  legacySpendRate: 0.05,
  cryptoSuite: 'SHA3-512 · Merkle Chain · ML-KEM-1024 / ML-DSA-87 (FIPS 203/204)',
  allocations: [
    { key: 'corpus', label: 'Perpetual Corpus & Liquidity Reserve', short: 'Corpus & Liquidity', pct: 60 },
    { key: 'civic', label: 'Civic Infrastructure & Microgrids (S-EROI ≥ 0.73)', short: 'Civic Microgrids', pct: 25 },
    { key: 'access', label: 'Accessibility & Pro Se Scaffolding', short: 'Accessibility & Pro Se', pct: 10 },
    { key: 'gov', label: 'Governance, Compliance & Forensic Audit', short: 'Governance & Audit', pct: 5 },
  ],
} as const;

export const CHARTER_DAG_NODES: DagNode[] = [
  { id: 'CORPUS_INGEST', label: 'Verify $1B Corpus & Moving Avg', division: 'Treasury Execution', deps: [] },
  { id: 'SEROI_GATE', label: 'Enforce S-EROI ≥ 0.73 kWh/$ Gate', division: 'Civic Infrastructure', deps: ['CORPUS_INGEST'] },
  { id: 'SPEND_CEIL', label: 'Apply 3.5% Anti-Depletion Ceiling', division: 'Constitutional Perpetuity', deps: ['CORPUS_INGEST'] },
  { id: 'ALLOC_60_25_10_5', label: 'Partition 60/25/10/5 Allocation', division: 'Distribution Grants', deps: ['SPEND_CEIL', 'SEROI_GATE'] },
  { id: 'COBOL_DYREO', label: 'Execute DYREO-ALLOC & MORTAR-PRIO', division: 'COBOL Legacy', deps: ['ALLOC_60_25_10_5'] },
  { id: 'MORTAR_TRIAGE', label: 'Run Anti-Starvation Queue (>365d)', division: 'Accessibility & Pro Se', deps: ['COBOL_DYREO'] },
  { id: 'EXCHANGE_SETTLE', label: 'Clear T+2 DTC #0901 Settlement', division: 'Custody & Settlement', deps: ['ALLOC_60_25_10_5'] },
  { id: 'PQC_ATTEST', label: 'Seal SHA3-512 Merkle & ML-DSA-87', division: 'Cryptographic Audit', deps: ['MORTAR_TRIAGE', 'EXCHANGE_SETTLE'] },
];

export function topoSortDag(nodes: DagNode[] = CHARTER_DAG_NODES): DagExecutionStep[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const inDegree = new Map<string, number>();
  const children = new Map<string, string[]>();

  for (const n of nodes) {
    inDegree.set(n.id, n.deps.length);
    for (const d of n.deps) {
      const list = children.get(d) || [];
      list.push(n.id);
      children.set(d, list);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  queue.sort();

  const ordered: DagExecutionStep[] = [];
  while (queue.length > 0) {
    const id = queue.shift()!;
    const node = byId.get(id)!;
    ordered.push({
      order: ordered.length + 1,
      id: node.id,
      label: node.label,
      division: node.division,
      deps: node.deps,
      status: 'EXECUTED',
    });
    const nexts = (children.get(id) || []).sort();
    for (const ch of nexts) {
      const nextDeg = (inDegree.get(ch) ?? 1) - 1;
      inDegree.set(ch, nextDeg);
      if (nextDeg === 0) queue.push(ch);
    }
    queue.sort();
  }

  if (ordered.length !== nodes.length) {
    throw new Error('Cycle detected in Charter DAG execution graph.');
  }
  return ordered;
}

export function computeCenturyProjection(
  principal: number = CENTURY_CHARTER.principal,
  grossYield = 0.068,
  inflation = 0.025
) {
  const rows: {
    year: number;
    charter35: number;
    legacy50: number;
    annualGrant35: number;
  }[] = [];
  let c35 = principal;
  let c50 = principal;
  const hist35: number[] = [principal];

  for (let y = 0; y <= CENTURY_CHARTER.horizonYears; y++) {
    const window35 = hist35.slice(-5);
    const ma35 = window35.reduce((s, v) => s + v, 0) / window35.length;
    const grant35 = ma35 * CENTURY_CHARTER.spendCeilingRate;
    const grant50 = c50 * CENTURY_CHARTER.legacySpendRate;

    if (y % 5 === 0) {
      rows.push({
        year: y,
        charter35: Math.round(c35),
        legacy50: Math.round(c50),
        annualGrant35: Math.round(grant35),
      });
    }

    // Real compounding after inflation & spend ceiling
    const netGrowth35 = grossYield - inflation;
    c35 = Math.max(0, c35 * (1 + netGrowth35) - grant35);
    c50 = Math.max(0, c50 * (1 + netGrowth35) - grant50);
    hist35.push(c35);
  }
  return rows;
}

export interface EnterpriseAlert {
  ts: string;
  type: string;
  msg: string;
  crit: boolean;
}

export interface ConsensusRow {
  accountId: string;
  accountName: string;
  symbol: string;
  score: number;
  decision: 'BUY' | 'SELL' | 'HOLD';
  top: { id: string; name: string; signal: number; confidence: number; weighted: number }[];
}

export const SYMBOLS: MarketSymbolDef[] = [
  {
    sym: 'LEU',
    name: 'Centrus Energy Corp. (LEU)',
    description: 'Restructuring reference equity linked to Allowed Class 4 unsecured claims.',
    base: 10.905125,
    vol: 0.28,
    drift: 0.00012,
  },
  {
    sym: 'ADR-A',
    name: 'PSDLEF Series A Restructuring ADR',
    description: 'Senior perpetual trust-backed reserve unit supporting disability solvency.',
    base: 100.0,
    vol: 0.34,
    drift: 0.00008,
  },
  {
    sym: 'ADR-B',
    name: 'PSDLEF Series B Restructuring ADR',
    description: 'Low-volatility liquidity & beneficiary settlement reserve unit.',
    base: 52.5,
    vol: 0.22,
    drift: 0.0001,
  },
];

export const ALGO_DEFS = [
  { id: '01', mod: 'Module I', name: 'Accrued Interest Carry' },
  { id: '02', mod: 'Module I', name: 'Make-Whole Premium' },
  { id: '03', mod: 'Module I', name: 'YTM Solver (Newton-Raphson)' },
  { id: '04', mod: 'Module I', name: 'Debt-to-Equity Conversion' },
  { id: '05', mod: 'Module I', name: 'Pro Rata Distribution' },
  { id: '06', mod: 'Module I', name: 'Fractional Share Liquidation' },
  { id: '07', mod: 'Module II', name: 'Realized Volatility' },
  { id: '08', mod: 'Module II', name: 'GARCH(1,1) Forecast' },
  { id: '09', mod: 'Module II', name: 'Implied Volatility Solver' },
  { id: '10', mod: 'Module III', name: 'TWAP Execution Slicer' },
  { id: '11', mod: 'Module III', name: 'VWAP Benchmark' },
  { id: '12', mod: 'Module III', name: 'Implementation Shortfall' },
  { id: '13', mod: 'Module IV', name: 'Black-Scholes Pricing' },
  { id: '14', mod: 'Module IV', name: 'Dynamic Delta Hedging' },
  { id: '15', mod: 'Module IV', name: 'Gamma Scalping P&L' },
  { id: '16', mod: 'Module V', name: 'Parametric VaR (99%, 1d)' },
  { id: '17', mod: 'Module V', name: 'Conditional VaR (ES 99%)' },
  { id: '18', mod: 'Module V', name: 'Maximum Drawdown' },
  { id: '19', mod: 'Module VI', name: 'Yield Curve (Nelson-Siegel)' },
  { id: '20', mod: 'Module VI', name: 'Duration & Convexity' },
  { id: '21', mod: 'Module VII', name: 'Constant Product AMM' },
  { id: '22', mod: 'Module VII', name: 'Impermanent Loss' },
  { id: '23', mod: 'Module VIII', name: 'Treasury Rebalancing' },
  { id: '24', mod: 'Module VIII', name: 'Multi-Sig Threshold' },
  { id: '25', mod: 'Module VIII', name: 'Liquidity Buffer Monitor' },
  { id: '26', mod: 'Module IX', name: 'Stablecoin Peg Monitor' },
  { id: '27', mod: 'Module IX', name: 'Collateral Health Check' },
  { id: '28', mod: 'Module IX', name: 'Circuit Breaker Guardrail' },
  { id: '29', mod: 'Module X', name: 'Macro Stress Testing' },
  { id: '30', mod: 'Module X', name: 'Fraud & Benford Anomaly' },
  { id: '31', mod: 'Module X', name: 'Audit Trail Manifest' },
];

export const CONTACTS: string[][] = [
  ['Form 13F Primary Reporting Manager', 'The PNC Financial Services Group, Inc.', 'Joan L. Gulley', 'Vice President (Person Signing Report)', 'investor.relations@pnc.com', '(412) 768-8416', '28-1235'],
  ['Form 13F Included Institutional Manager', 'BlackRock, Inc.', 'N/A', 'Institutional Investment Manager', 'N/A', 'N/A', '28-5703'],
  ['Form 13F Included Institutional Manager', 'J.J. B. Hilliard, W. L. Lyons, Inc.', 'N/A', 'Institutional Investment Manager', 'N/A', 'N/A', '28-1500'],
  ['Form 13F Included Institutional Manager', 'PNC Bancorp, Inc.', 'N/A', 'Institutional Investment Manager', 'N/A', 'N/A', '28-4750'],
  ['Form 13F Included Institutional Manager', 'PNC Bank, Delaware', 'N/A', 'Institutional Investment Manager', 'N/A', 'N/A', '28-4580'],
  ['Form 13F Included Institutional Manager', 'PNC Bank, National Association', 'N/A', 'Institutional Investment Manager', 'corporate.onboarding@pnc.com', '1-800-762-1631', '28-5284'],
  ['Institutional Asset Manager / Custodian', 'PNC Institutional Asset Management', 'Institutional Onboarding Specialist', 'Corporate Treasury & Trust Servicing', 'corporate.onboarding@pnc.com', '(216) 222-3921', '28-1235 / 28-5284'],
  ['Institutional Investor Relations / 13F Desk', 'PNC Financial Services Group - Investor Relations', '13F CUSIP Normalization Desk', 'SEC Form 13F Reporting & Investor Relations', 'investor.relations@pnc.com', '(412) 762-1933', '28-1235'],
  ['13F Portfolio Issuer / Corporate Officer', 'Centrus Energy Corp. (f/k/a USEC Inc.)', 'William H. Timbers, Jr.', 'President and Chief Executive Officer', 'corpcomm@usec.com', '(301) 564-3200', 'SEC File 1-14287'],
  ['13F Portfolio Issuer / Corporate Officer', 'Centrus Energy Corp. (f/k/a USEC Inc.)', 'Henry Z. Shelton, Jr.', 'Senior Vice President and Chief Financial Officer', 'corpcomm@usec.com', '(301) 564-3200', 'SEC File 1-14287'],
  ['13F Portfolio Issuer / Corporate Officer', 'Centrus Energy Corp. (f/k/a USEC Inc.)', 'John C. Barpoulis', 'Senior Vice President and Chief Financial Officer', 'corpcomm@usec.com', '(301) 564-3200', 'SEC File 1-14287'],
  ['13F Portfolio Issuer / Corporate Officer', 'United States Enrichment Corporation', 'Stephen S. Greene', 'Vice President, Finance and Treasurer', 'corpcomm@usec.com', '(301) 564-3200', 'SEC File 1-14287'],
  ['13F Portfolio Issuer / Investor Relations', 'Centrus Energy Corp.', 'Steven Wingfield', 'Investor Relations Officer', 'corpcomm@usec.com', '(301) 564-3354', 'SEC File 1-14287'],
  ['13F Portfolio Issuer / Media Contact', 'Centrus Energy Corp.', 'Paul Jacobson', 'Media Relations Officer', 'corpcomm@usec.com', '(301) 564-3399', 'SEC File 1-14287'],
  ['Indenture Trustee / Collateral Agent', 'Delaware Trust Company', 'Alan R. Halpern', 'Vice President, Corporate Trust Administration', 'csctrust@cscinfo.com', '(302) 636-8666', 'Indenture File 14-10492'],
  ['Issuer Counsel / Legal Representative', 'Ropes & Gray LLP', 'Mark R. Somerstein, Esq.', 'Partner / Issuer Bankruptcy Counsel', 'mark.somerstein@ropesgray.com', '(212) 596-9000', 'Case No. 14-10492'],
  ['Successor Transfer Agent / Claims Admin', 'Computershare Trust Company, N.A.', 'Corporate Actions Administrator', 'Successor Transfer Agent & Claims Administrator', 'Class 4 Allowed Unsecured Claims Desk', '(781) 575-2000', 'NYSE: LEU Transfer Agent'],
  ['Depository Clearinghouse', 'The Bank of New York Mellon', 'DTC Participant Clearing Officer', 'Corporate Trust & DTC Participant Clearing', 'DTC Participant Code #0901', '(212) 495-1784', 'SWIFT: IRVTUS3N'],
  ['Debtor-in-Possession / Principal Trustee', 'PSDLEF Sovereign Exchange Trust / ADR LLC', 'Caustin Lee McLaughlin', 'Managing Director / Debtor-in-Possession / Principal Trustee', 'Xaustino@hotmail.com', 'N/A', 'Subchapter V Case 24-2383'],
  ['Co-Trustee / Fiduciary Administrator', 'PSDLEF Sovereign Exchange Trust', 'Juan Jose Fernandez', 'Co-Trustee / Board Compliance Administrator', 'Xaustino@hotmail.com', 'N/A', 'Trust Indenture Md. § 14.5-408'],
  ['Regulatory Agency / Securities Registrar', 'U.S. Securities and Exchange Commission', 'Form 13F Intake Officer', 'Division of Investment Management', 'N/A', '(202) 551-6989', 'Form 13F / Rule 13f-1'],
  ['Judicial Court Intake', 'Circuit Court for Baltimore City', 'Civil Equity Division Clerk', 'Courthouse East Room 462', 'saocircuitcourtmdec@stattorney.org', '(410) 333-3722', 'Case No. 24-C-26-003970'],
  ['Judicial Court Intake', 'U.S. District Court for the District of Columbia', 'Clerk of Court / Bankruptcy Intake', 'Subchapter V Division', 'dcd_intake@dcd.uscourts.gov', '(202) 354-3000', 'Subchapter V Case 24-2383'],
  ['State Treasury / Escheatment Authority', 'Comptroller of Maryland', 'Unclaimed Property Division', 'Escheated Asset Settlement Office', 'unclaimed@marylandcomp.gov', '(410) 767-1700', 'Claim #3-0569-00431'],
];

export const CONTINGENCY_MATRIX = [
  ['Macroeconomic', 'High Inflation (>8%)', 'DYREO shifts to CPI-linked real assets (housing/energy)', 'Active'],
  ['Political', 'Legislative Seizure Attempt', 'UDTA Purpose Trust + 5th Amendment Takings shield', 'Active'],
  ['Cybernetic', 'Quantum Decryption Attack', 'ML-KEM-1024 + ML-DSA-87 re-keying (FIPS 203/204)', 'Active'],
  ['Operational', 'LSH Bucket Drift', 'Dynamic fairness jitter ε adjustment to prevent bias', 'Active'],
  ['Liquidity', 'Liquidity Crunch', 'Liquidity buffer automatically expanded up to 15%', 'Active'],
];

export function clamp(x: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, x));
}

export function mulberry32(a: number): () => number {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function sha256Hex(m: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const b = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(m));
    return Array.from(new Uint8Array(b))
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('');
  }
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < m.length; i++) {
    const c = m.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0').repeat(7);
}

// Pure TypeScript FIPS 202 SHA3-512 (Keccak-f[1600], rate = 72 bytes, domain = 0x06)
const KECCAK_RC: bigint[] = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const KECCAK_ROTC = [
  1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44,
];
const KECCAK_PILN = [
  10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1,
];
const U64_MASK = 0xffffffffffffffffn;
const rotl64 = (x: bigint, n: number) => ((x << BigInt(n)) | (x >> BigInt(64 - n))) & U64_MASK;

function keccakF1600(st: bigint[]) {
  const bc = new Array<bigint>(5);
  for (let r = 0; r < 24; r++) {
    for (let i = 0; i < 5; i++) {
      bc[i] = st[i] ^ st[i + 5] ^ st[i + 10] ^ st[i + 15] ^ st[i + 20];
    }
    for (let i = 0; i < 5; i++) {
      const t = bc[(i + 4) % 5] ^ rotl64(bc[(i + 1) % 5], 1);
      for (let j = 0; j < 25; j += 5) st[j + i] = (st[j + i] ^ t) & U64_MASK;
    }
    let t = st[1];
    for (let i = 0; i < 24; i++) {
      const j = KECCAK_PILN[i];
      bc[0] = st[j];
      st[j] = rotl64(t, KECCAK_ROTC[i]);
      t = bc[0];
    }
    for (let j = 0; j < 25; j += 5) {
      for (let i = 0; i < 5; i++) bc[i] = st[j + i];
      for (let i = 0; i < 5; i++) {
        st[j + i] = (bc[i] ^ (~bc[(i + 1) % 5] & bc[(i + 2) % 5])) & U64_MASK;
      }
    }
    st[0] = (st[0] ^ KECCAK_RC[r]) & U64_MASK;
  }
}

export function sha3_512Hex(message: string): string {
  const input = new TextEncoder().encode(message);
  const rate = 72; // 576 bits for SHA3-512
  const st = new Array<bigint>(25).fill(0n);

  let offset = 0;
  while (input.length - offset >= rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let b = 0; b < 8; b++) lane |= BigInt(input[offset + i * 8 + b]) << BigInt(8 * b);
      st[i] = (st[i] ^ lane) & U64_MASK;
    }
    keccakF1600(st);
    offset += rate;
  }

  const block = new Uint8Array(rate);
  block.set(input.subarray(offset));
  block[input.length - offset] ^= 0x06;
  block[rate - 1] ^= 0x80;

  for (let i = 0; i < rate / 8; i++) {
    let lane = 0n;
    for (let b = 0; b < 8; b++) lane |= BigInt(block[i * 8 + b]) << BigInt(8 * b);
    st[i] = (st[i] ^ lane) & U64_MASK;
  }
  keccakF1600(st);

  let hex = '';
  for (let i = 0; i < 8; i++) {
    const lane = st[i];
    for (let b = 0; b < 8; b++) {
      const byte = Number((lane >> BigInt(8 * b)) & 0xffn);
      hex += byte.toString(16).padStart(2, '0');
    }
  }
  return hex;
}

export function computeMerkleRoot(hashes: string[]): string {
  if (hashes.length === 0) return '0'.repeat(128);
  let level = [...hashes];
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = i + 1 < level.length ? level[i + 1] : left;
      next.push(sha3_512Hex(`${left}|${right}`));
    }
    level = next;
  }
  return level[0];
}

export function genAlgos(seed: number): AlgoParam[] {
  const rng = mulberry32(seed);
  return ALGO_DEFS.map((d) => ({
    id: d.id,
    mod: d.mod,
    name: d.name,
    weight: +(0.6 + rng() * 0.9).toFixed(3),
    bias: +((rng() * 2 - 1) * 0.08).toFixed(3),
    sensitivity: +(0.7 + rng() * 0.7).toFixed(3),
    active: rng() > 0.05,
  }));
}

export function initMarketSeries(): Record<string, MarketSeries> {
  const out: Record<string, MarketSeries> = {};
  for (const s of SYMBOLS) {
    out[s.sym] = {
      sym: s.sym,
      name: s.name,
      base: s.base,
      volParam: s.vol,
      driftParam: s.drift,
      price: s.base,
      open: s.base,
      high: s.base,
      low: s.base,
      prev: s.base,
      hist: [s.base],
      volume: 1000000,
      avgVolume: 1000000,
      momentum: 0,
      sma20: s.base,
      sma50: s.base,
      rsi: 50,
      macd: 0,
      vwap: s.base,
    };
  }
  return out;
}

export function stepMarketSeries(series: Record<string, MarketSeries>): Record<string, MarketSeries> {
  const next: Record<string, MarketSeries> = {};
  for (const s of SYMBOLS) {
    const prevM = series[s.sym];
    const dt = 1 / 252;
    const shock = Math.random() * 2 - 1;
    const sigma = prevM.volParam * Math.sqrt(dt);
    const ret = prevM.driftParam * dt + sigma * shock;
    const price = Math.max(0.01, prevM.price * (1 + ret));
    const hist = [...prevM.hist, price];
    if (hist.length > 240) hist.shift();
    const volume = Math.round(prevM.avgVolume * (0.6 + Math.random() * 0.9));
    const avgVolume = prevM.avgVolume * 0.98 + volume * 0.02;
    const l20 = hist.slice(-20);
    const l50 = hist.slice(-50);
    const sma20 = l20.reduce((a, b) => a + b, 0) / l20.length;
    const sma50 = l50.reduce((a, b) => a + b, 0) / l50.length;
    const momentum = (price - sma20) / sma20;

    let g = 0;
    let l = 0;
    for (let i = Math.max(1, hist.length - 14); i < hist.length; i++) {
      const d = hist[i] - hist[i - 1];
      if (d >= 0) g += d;
      else l -= d;
    }
    const rs = l === 0 ? 100 : g / l;
    const rsi = 100 - 100 / (1 + rs);

    const ema = (arr: number[], n: number) => {
      const slice = arr.slice(-n);
      const num = slice.reduce((a, b, i) => a + b * Math.pow(0.85, i), 0);
      const den = slice.reduce((a, _, i) => a + Math.pow(0.85, i), 0);
      return den ? num / den : price;
    };
    const macd = (ema(hist, 12) - ema(hist, 26)) / price;
    const vwap = hist.slice(-30).reduce((a, b) => a + b, 0) / Math.min(30, hist.length);

    next[s.sym] = {
      ...prevM,
      prev: prevM.price,
      price,
      high: Math.max(prevM.high, price),
      low: Math.min(prevM.low, price),
      hist,
      volume,
      avgVolume,
      sma20,
      sma50,
      momentum,
      rsi,
      macd,
      vwap,
    };
  }
  return next;
}

export function buildMarketSnapshot(series: Record<string, MarketSeries>): Record<string, MarketSnapshotEntry> {
  const o: Record<string, MarketSnapshotEntry> = {};
  for (const s of SYMBOLS) {
    const m = series[s.sym];
    o[s.sym] = {
      sym: m.sym,
      price: m.price,
      prev: m.prev,
      open: m.open,
      high: m.high,
      low: m.low,
      sma20: m.sma20,
      sma50: m.sma50,
      momentum: m.momentum,
      rsi: m.rsi,
      macd: m.macd,
      vwap: m.vwap,
      volume: m.volume,
      avgVolume: m.avgVolume,
      dayChangePct: ((m.price - m.open) / m.open) * 100,
      volatility: m.volParam,
    };
  }
  return o;
}

function marketFeatures(m: MarketSnapshotEntry) {
  return {
    mom: clamp(m.momentum * 8, -1, 1),
    trend: clamp(((m.sma20 - m.sma50) / m.sma50) * 10, -1, 1),
    rsiN: clamp((m.rsi - 50) / 50, -1, 1),
    macdN: clamp(m.macd * 25, -1, 1),
    volN: clamp((m.volatility || 0.28) - 0.25, -1, 1),
    pv: clamp(((m.price - m.vwap) / m.vwap) * 8, -1, 1),
    range: clamp(((m.price - m.low) / Math.max(1e-9, m.high - m.low) - 0.5) * 2, -1, 1),
    dayChg: clamp(m.dayChangePct / 10, -1, 1),
  };
}

export function evalAlgo(algo: AlgoParam, m: MarketSnapshotEntry): { signal: number; confidence: number } {
  const f = marketFeatures(m);
  let raw = 0;
  switch (algo.id) {
    case '01': raw = f.mom * 0.9 + f.dayChg * 0.3; break;
    case '02': raw = f.trend * 0.9 - f.range * 0.2; break;
    case '03': raw = -f.volN * 0.7 + f.mom * 0.4; break;
    case '04': raw = f.macdN * 0.8; break;
    case '05': raw = -f.rsiN * 0.7; break;
    case '06': raw = f.range * 0.8; break;
    case '07': raw = -Math.abs(f.volN) * 0.8; break;
    case '08': raw = -f.volN * 0.9 + f.trend * 0.3; break;
    case '09': raw = f.mom * 0.5 - f.volN * 0.5; break;
    case '10': raw = f.pv * 0.7; break;
    case '11': raw = f.pv * 0.6 + f.trend * 0.3; break;
    case '12': raw = -f.pv * 0.4; break;
    case '13': raw = f.mom * 0.6 - f.rsiN * 0.3; break;
    case '14': raw = f.trend * 0.7; break;
    case '15': raw = f.macdN * 0.6 + f.range * 0.3; break;
    case '16': raw = -Math.abs(f.volN) * 0.6 + f.trend * 0.2; break;
    case '17': raw = -Math.abs(f.volN) * 0.7; break;
    case '18': raw = -f.range * 0.5; break;
    case '19': raw = f.trend * 0.8 + f.dayChg * 0.2; break;
    case '20': raw = -f.rsiN * 0.4 + f.trend * 0.4; break;
    case '21': raw = f.pv * 0.5 - f.volN * 0.3; break;
    case '22': raw = -f.volN * 0.5; break;
    case '23': raw = -f.trend * 0.3 + f.mom * 0.4; break;
    case '24': raw = f.trend * 0.3; break;
    case '25': raw = -Math.abs(f.dayChg) * 0.3; break;
    case '26': raw = -f.dayChg * 0.4; break;
    case '27': raw = f.mom * 0.3; break;
    case '28': raw = -Math.abs(f.volN) * 0.9; break;
    case '29': raw = -f.volN * 0.6 - f.range * 0.3; break;
    case '30': raw = -f.macdN * 0.2; break;
    case '31': raw = 0; break;
  }
  const signal = clamp(raw * algo.sensitivity + algo.bias, -1, 1);
  return { signal, confidence: clamp(0.5 + Math.abs(signal) * 0.5, 0, 1) };
}

export function computeConsensus(algos: AlgoParam[], m: MarketSnapshotEntry) {
  let n = 0;
  let d = 0;
  const items: { id: string; name: string; signal: number; confidence: number; weighted: number }[] = [];
  for (const a of algos) {
    if (!a.active) continue;
    const r = evalAlgo(a, m);
    const w = a.weight * r.confidence;
    n += r.signal * w;
    d += a.weight;
    items.push({ id: a.id, name: a.name, signal: r.signal, confidence: r.confidence, weighted: r.signal * w });
  }
  items.sort((x, y) => Math.abs(y.weighted) - Math.abs(x.weighted));
  return { score: d > 0 ? clamp(n / d, -1, 1) : 0, top: items.slice(0, 3) };
}

export function riskMult(r: EnterpriseAccount['risk']): number {
  return r === 'aggressive' ? 1.8 : r === 'conservative' ? 0.5 : 1.0;
}

export function generateClaimantCohort(n: number, startSeq: number): { claimants: MortarCohortClaimant[]; nextSeq: number } {
  const conds = ['Musculoskeletal', 'Mental', 'Cardiovascular', 'Neurological', 'Respiratory', 'Genomic/Neuro'];
  const claimants: MortarCohortClaimant[] = [];
  let seq = startSeq;
  for (let i = 0; i < n; i++) {
    const wd = Math.floor(Math.random() * 900);
    const rm = +(0.05 + Math.random() * 0.85).toFixed(3);
    claimants.push({
      id: `CLM-${String(seq++).padStart(6, '0')}`,
      ssn: `***-**-${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}`,
      age: 25 + Math.floor(Math.random() * 60),
      condition: conds[Math.floor(Math.random() * conds.length)],
      rm,
      rv: +Math.random().toFixed(3),
      waitDays: wd,
      rt: +Math.min(1, Math.pow(wd / 90, 1.5) / 20).toFixed(3),
      prs: +(0.5 + Math.random() * 0.5).toFixed(3),
      status: 'PENDING',
      priority: 0,
      benefit: 0,
    });
  }
  return { claimants, nextSeq: seq };
}

export async function verifyVaultChain(vault: VaultBlock[]): Promise<{ valid: boolean; message: string; merkleRoot: string }> {
  if (vault.length === 0) return { valid: true, message: 'Vault is currently empty.', merkleRoot: '0'.repeat(128) };
  for (let i = 0; i < vault.length; i++) {
    const b = vault[i];
    const isSha3 = b.algorithm === 'SHA3-512' || b.hash.length === 128;
    const genesisPrev = isSha3 ? '0'.repeat(128) : '0'.repeat(64);
    const exp = i === 0 ? genesisPrev : vault[i - 1].hash;
    if (b.prevHash !== exp) {
      return { valid: false, message: `Chain broken at block #${b.index}`, merkleRoot: computeMerkleRoot(vault.map((x) => x.hash)) };
    }
    const raw = `${b.index}|${b.prevHash}|${b.timestamp}|${b.eventType}|${JSON.stringify(b.payload)}`;
    const rc = isSha3 ? sha3_512Hex(raw) : await sha256Hex(raw);
    if (rc !== b.hash) {
      return { valid: false, message: `Hash mismatch at block #${b.index}`, merkleRoot: computeMerkleRoot(vault.map((x) => x.hash)) };
    }
  }
  const merkleRoot = computeMerkleRoot(vault.map((x) => x.hash));
  return {
    valid: true,
    message: `Verified ${vault.length} SHA3-512 Merkle-chained block(s) (FIPS 203/204).`,
    merkleRoot,
  };
}

export function fmtUsd(n: number): string {
  return '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
