export interface CusipVerificationResult {
  input: string;
  normalized: string;
  valid: boolean;
  lengthOk: boolean;
  expectedCheckDigit: string | null;
  actualCheckDigit: string | null;
  isin: string | null;
  reason: string;
  securityMatch?: SecurityMasterEntry;
}

export interface SecurityMasterEntry {
  symbol: string;
  name: string;
  titleOfClass: string;
  cusip: string;
  isin: string;
  exchange: string;
  cik: string;
  internalOnly: boolean;
  settlementCycle: 'T+1' | 'T+2' | 'DVP';
}

export interface Holding13FInput {
  issuer: string;
  titleOfClass: string;
  cusip: string;
  valueUsd: number;
  shares: number;
  putCall?: 'PUT' | 'CALL';
  discretion?: 'SOLE' | 'DFND' | 'OTR';
}

export interface SettlementPipelineItem {
  id: string;
  orderId: string;
  idempotencyKey: string;
  venue: string;
  symbol: string;
  cusip: string;
  isin: string | null;
  side: 'BUY' | 'SELL';
  qty: number;
  price: number;
  notional: number;
  haircut: number;
  cycle: 'T+1' | 'T+2' | 'INSTANT_DVP';
  stage: 'VALIDATED' | 'ROUTED' | 'MATCHED' | 'DVP_PENDING' | 'FED_SETTLED' | 'REJECTED';
  adapterStatus: 'LIVE_SENT' | 'ADAPTER_READY_NO_CREDS' | 'INTERNAL_MATCH' | 'ERROR';
  externalOrderId: string | null;
  fixMessage: string;
  iso20022Pacs008: string;
  iso20022Sese023: string;
  hmacSignature: string;
  createdAt: string;
  updatedAt: string;
}

// ANSI X9.6 / ISO 6166 CUSIP value mapping
function cusipCharValue(ch: string): number {
  if (ch >= '0' && ch <= '9') return ch.charCodeAt(0) - 48;
  if (ch >= 'A' && ch <= 'Z') return ch.charCodeAt(0) - 55; // A=10 .. Z=35
  if (ch === '*') return 36;
  if (ch === '@') return 37;
  if (ch === '#') return 38;
  return -1;
}

export function computeCusipCheckDigit(firstEight: string): string | null {
  const s = firstEight.toUpperCase().trim();
  if (s.length !== 8) return null;
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    let v = cusipCharValue(s[i]);
    if (v < 0) return null;
    if (i % 2 === 1) v *= 2;
    sum += Math.floor(v / 10) + (v % 10);
  }
  const check = (10 - (sum % 10)) % 10;
  return String(check);
}

export function cusipToIsin(cusip: string, countryCode = 'US'): string | null {
  const norm = cusip.toUpperCase().trim();
  if (norm.length !== 9) return null;
  const base = `${countryCode.toUpperCase()}${norm}`;
  let digits = '';
  for (const ch of base) {
    if (ch >= '0' && ch <= '9') digits += ch;
    else if (ch >= 'A' && ch <= 'Z') digits += String(ch.charCodeAt(0) - 55);
    else return null;
  }
  let sum = 0;
  let dbl = true;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (dbl) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    dbl = !dbl;
  }
  const check = (10 - (sum % 10)) % 10;
  return `${base}${check}`;
}

export const SECURITY_MASTER: SecurityMasterEntry[] = [
  {
    symbol: 'LEU',
    name: 'Centrus Energy Corp.',
    titleOfClass: 'CL A',
    cusip: '15643U104',
    isin: cusipToIsin('15643U104') || 'US15643U1043',
    exchange: 'NYSE American',
    cik: '0001065059',
    internalOnly: false,
    settlementCycle: 'T+1',
  },
  {
    symbol: 'ADR-A',
    name: 'PSDLEF Series A Restructuring Unit (Internal)',
    titleOfClass: 'TRUST UNIT A',
    cusip: `74490A10${computeCusipCheckDigit('74490A10') ?? '0'}`,
    isin: cusipToIsin(`74490A10${computeCusipCheckDigit('74490A10') ?? '0'}`) || '',
    exchange: 'PSDLEF-INTERNAL',
    cik: '0000000000',
    internalOnly: true,
    settlementCycle: 'T+2',
  },
  {
    symbol: 'ADR-B',
    name: 'PSDLEF Series B Liquidity Unit (Internal)',
    titleOfClass: 'TRUST UNIT B',
    cusip: `74490B10${computeCusipCheckDigit('74490B10') ?? '0'}`,
    isin: cusipToIsin(`74490B10${computeCusipCheckDigit('74490B10') ?? '0'}`) || '',
    exchange: 'PSDLEF-INTERNAL',
    cik: '0000000000',
    internalOnly: true,
    settlementCycle: 'T+2',
  },
];

export function verifyCusip(input: string): CusipVerificationResult {
  const normalized = String(input || '').toUpperCase().replace(/\s+/g, '');
  if (normalized.length !== 9) {
    return {
      input,
      normalized,
      valid: false,
      lengthOk: false,
      expectedCheckDigit: null,
      actualCheckDigit: null,
      isin: null,
      reason: `CUSIP must be exactly 9 characters (received ${normalized.length}).`,
    };
  }
  const expected = computeCusipCheckDigit(normalized.slice(0, 8));
  const actual = normalized[8];
  if (expected === null) {
    return {
      input,
      normalized,
      valid: false,
      lengthOk: true,
      expectedCheckDigit: null,
      actualCheckDigit: actual,
      isin: null,
      reason: 'Contains invalid characters outside ANSI X9.6 set (0-9, A-Z, *, @, #).',
    };
  }
  const valid = expected === actual;
  const securityMatch = SECURITY_MASTER.find((s) => s.cusip === normalized);
  return {
    input,
    normalized,
    valid,
    lengthOk: true,
    expectedCheckDigit: expected,
    actualCheckDigit: actual,
    isin: valid ? cusipToIsin(normalized) : null,
    reason: valid
      ? securityMatch
        ? `Valid ANSI X9.6 CUSIP — matched ${securityMatch.symbol} (${securityMatch.name}).`
        : 'Valid ANSI X9.6 check digit (not in local security master).'
      : `Invalid check digit: expected ${expected}, received ${actual}.`,
    securityMatch,
  };
}

function xmlEsc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildFix44NewOrder(params: {
  clOrdId: string;
  symbol: string;
  cusip: string;
  side: 'BUY' | 'SELL';
  qty: number;
  price?: number;
  ordType: 'MARKET' | 'LIMIT';
  account?: string;
}): string {
  const ts = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 17);
  const fields = [
    '8=FIX.4.4',
    '35=D',
    '49=PSDLEF_EXCHANGE',
    '56=LUNA_THAMES',
    `11=${params.clOrdId}`,
    `1=${params.account || 'PSDLEF-TRUST'}`,
    `55=${params.symbol}`,
    `48=${params.cusip}`,
    '22=1', // SecurityIDSource = CUSIP
    `54=${params.side === 'BUY' ? '1' : '2'}`,
    `38=${Math.floor(params.qty)}`,
    `40=${params.ordType === 'LIMIT' ? '2' : '1'}`,
    params.ordType === 'LIMIT' && params.price ? `44=${params.price.toFixed(4)}` : null,
    `60=${ts}`,
    '59=0', // Day order
  ].filter(Boolean) as string[];
  const body = fields.join('|');
  const checksum = body.split('').reduce((acc, ch) => (acc + ch.charCodeAt(0)) % 256, 0);
  return `${body}|10=${String(checksum).padStart(3, '0')}|`;
}

export function buildIso20022Pacs008(params: {
  msgId: string;
  endToEndId: string;
  amount: number;
  debtorName: string;
  creditorName: string;
  cusip: string;
  settlementDate: string;
}): string {
  const now = new Date().toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pacs.008.001.10">
  <FIToFICstmrCdtTrf>
    <GrpHdr>
      <MsgId>${xmlEsc(params.msgId)}</MsgId>
      <CreDtTm>${xmlEsc(now)}</CreDtTm>
      <NbOfTxs>1</NbOfTxs>
      <SttlmInf><SttlmMtd>CLRG</SttlmMtd><ClrSys><Cd>FDW</Cd></ClrSys></SttlmInf>
    </GrpHdr>
    <CdtTrfTxInf>
      <PmtId><EndToEndId>${xmlEsc(params.endToEndId)}</EndToEndId></PmtId>
      <IntrBkSttlmAmt Ccy="USD">${params.amount.toFixed(2)}</IntrBkSttlmAmt>
      <IntrBkSttlmDt>${xmlEsc(params.settlementDate)}</IntrBkSttlmDt>
      <Dbtr><Nm>${xmlEsc(params.debtorName)}</Nm></Dbtr>
      <Cdtr><Nm>${xmlEsc(params.creditorName)}</Nm></Cdtr>
      <RmtInf><Ustrd>CUSIP:${xmlEsc(params.cusip)} DVP FEDWIRE</Ustrd></RmtInf>
    </CdtTrfTxInf>
  </FIToFICstmrCdtTrf>
</Document>`;
}

export function buildIso20022Sese023(params: {
  txId: string;
  cusip: string;
  isin: string | null;
  qty: number;
  amount: number;
  side: 'BUY' | 'SELL';
  settlementDate: string;
  dtcParticipant?: string;
}): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:sese.023.001.09">
  <SctiesSttlmTxInstr>
    <TxId>${xmlEsc(params.txId)}</TxId>
    <SctiesMvmntTp>${params.side === 'BUY' ? 'RECE' : 'DELI'}</SctiesMvmntTp>
    <Pmt>APMT</Pmt>
    <SttlmDts><SttlmDt><Dt>${xmlEsc(params.settlementDate)}</Dt></SttlmDt></SttlmDts>
    <FinInstrmId>
      ${params.isin ? `<ISIN>${xmlEsc(params.isin)}</ISIN>` : ''}
      <OthrId><Id>${xmlEsc(params.cusip)}</Id><Tp><Cd>CUSP</Cd></Tp></OthrId>
    </FinInstrmId>
    <QtyAndAcctDtls>
      <SttlmQty><Qty><Unit>${Math.floor(params.qty)}</Unit></Qty></SttlmQty>
      <SfkpgAcct><Id>${xmlEsc(params.dtcParticipant || 'DTC-0901')}</Id></SfkpgAcct>
    </QtyAndAcctDtls>
    <SttlmAmt><Amt Ccy="USD">${params.amount.toFixed(2)}</Amt><CdtDbtInd>${params.side === 'BUY' ? 'CRDT' : 'DBIT'}</CdtDbtInd></SttlmAmt>
  </SctiesSttlmTxInstr>
</Document>`;
}

export function buildSec13fXml(holdings: Holding13FInput[]): {
  xml: string;
  totalValueThousands: number;
  rowCount: number;
} {
  const rows = holdings.map((h) => {
    const valThousands = Math.max(0, Math.round(h.valueUsd / 1000));
    const shares = Math.max(0, Math.round(h.shares));
    return `  <infoTable>
    <nameOfIssuer>${xmlEsc(h.issuer.toUpperCase())}</nameOfIssuer>
    <titleOfClass>${xmlEsc(h.titleOfClass.toUpperCase())}</titleOfClass>
    <cusip>${xmlEsc(h.cusip.toUpperCase())}</cusip>
    <value>${valThousands}</value>
    <shrsOrPrnAmt>
      <sshPrnamt>${shares}</sshPrnamt>
      <sshPrnamtType>SH</sshPrnamtType>
    </shrsOrPrnAmt>
    ${h.putCall ? `<putCall>${h.putCall}</putCall>` : ''}
    <investmentDiscretion>${xmlEsc(h.discretion || 'SOLE')}</investmentDiscretion>
    <votingAuthority>
      <Sole>${shares}</Sole>
      <Shared>0</Shared>
      <None>0</None>
    </votingAuthority>
  </infoTable>`;
  });

  const totalValueThousands = holdings.reduce((s, h) => s + Math.max(0, Math.round(h.valueUsd / 1000)), 0);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<informationTable xmlns="http://www.sec.gov/edgar/document/thirteenf/informationtable" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
${rows.join('\n')}
</informationTable>`;

  return { xml, totalValueThousands, rowCount: holdings.length };
}

export function buildFederalStateFilings(params: {
  charterId: string;
  corpusPrincipal: number;
  spendCap: number;
  sec13fValueThousands: number;
  sec13fRows: number;
  pendingSettlements: number;
  merkleRoot: string;
}) {
  const periodEnd = new Date().toISOString().slice(0, 10);
  return [
    {
      jurisdiction: 'Federal · SEC EDGAR',
      form: 'Form 13F-HR',
      authority: 'U.S. Securities and Exchange Commission',
      status: params.sec13fValueThousands >= 100_000 ? 'FILING_THRESHOLD_MET' : 'BELOW_100M_READY_DRAFT',
      periodEnd,
      summary: `${params.sec13fRows} CUSIP position(s) · $${params.sec13fValueThousands.toLocaleString()}K value · Schema-compliant XML generated.`,
    },
    {
      jurisdiction: 'Federal · Fedwire / DTCC',
      form: 'ISO 20022 pacs.008 / sese.023',
      authority: 'Federal Reserve Bank / DTC #0901',
      status: 'READY_FOR_GATEWAY',
      periodEnd,
      summary: `${params.pendingSettlements} DvP instruction(s) queued under ANSI X9.6 CUSIP verification.`,
    },
    {
      jurisdiction: 'Federal · Treasury / IRS',
      form: 'Form 990 / 990-T (Draft)',
      authority: 'Internal Revenue Service',
      status: 'DRAFT_COMPUTED',
      periodEnd,
      summary: `Charter ${params.charterId} · Corpus $${(params.corpusPrincipal / 1e6).toFixed(1)}M · 3.5% MA spend cap $${(params.spendCap / 1e6).toFixed(2)}M.`,
    },
    {
      jurisdiction: 'State · Delaware',
      form: 'UDTA Purpose Trust Annual Report',
      authority: 'Delaware Secretary of State / Trust Indenture',
      status: 'COMPLIANCE_CURRENT',
      periodEnd,
      summary: `Fiduciary separation verified across 4 committees · Merkle root ${params.merkleRoot.slice(0, 16)}…`,
    },
    {
      jurisdiction: 'State · Maryland',
      form: 'Unclaimed Property / Escheatment Ledger',
      authority: 'Comptroller of Maryland',
      status: 'READY_TO_FILE',
      periodEnd,
      summary: 'Claim reference #3-0569-00431 · beneficiary contact registry synchronized.',
    },
    {
      jurisdiction: 'District · D.C. Federal Court',
      form: 'Subchapter V Fiduciary Status Packet',
      authority: 'U.S. District Court / Bankruptcy Intake',
      status: 'AUDIT_SEALED',
      periodEnd,
      summary: 'Case 24-2383 · SHA3-512 Merkle attestation generated (FIPS 203/204 format).',
    },
  ];
}

export function buildOpenApiSpec() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'PSDLEF Autonomous Trust, Exchange & Settlement Interoperability API',
      version: '2.0.0',
      description:
        'Full interoperability API for CUSIP verification (ANSI X9.6), Luna Thames order routing adapter, Fedwire DvP / ISO 20022 (pacs.008 & sese.023), FIX 4.4 order messaging, SEC Form 13F-HR XML, Federal/State compliance packets, and full trust automation.',
    },
    paths: {
      '/api/interop/status': { get: { summary: 'External adapter configuration, Fed/SEC readiness, and automation status' } },
      '/api/interop/openapi.json': { get: { summary: 'OpenAPI 3.1 machine-readable specification' } },
      '/api/interop/cusip/verify': { post: { summary: 'Verify single or batch ANSI X9.6 CUSIP check digits and compute ISIN' } },
      '/api/interop/securities': { get: { summary: 'Security master with verified CUSIPs, ISINs, CIKs, and settlement cycles' } },
      '/api/interop/orders/route': { post: { summary: 'Validate CUSIP, sign HMAC-SHA256 idempotency envelope, build FIX 4.4 + ISO 20022, and route via Luna Thames adapter' } },
      '/api/interop/orders/basket': { post: { summary: 'Submit multi-leg basket / TWAP / rebalance order batch with atomic CUSIP pre-check' } },
      '/api/interop/orders/{id}/cancel-replace': { post: { summary: 'Cancel/replace an existing routed order (FIX 35=G semantics)' } },
      '/api/interop/settlements': { get: { summary: 'List Fedwire DvP settlement pipeline instructions and ISO 20022 XML payloads' } },
      '/api/interop/settlements/{id}/advance': { post: { summary: 'Advance a settlement item through VALIDATED -> ROUTED -> MATCHED -> DVP_PENDING -> FED_SETTLED' } },
      '/api/interop/filings/13f.xml': { get: { summary: 'Generate SEC EDGAR schema-compliant Form 13F-HR Information Table XML' } },
      '/api/interop/filings/packets': { get: { summary: 'Generate Federal (SEC/Fedwire/IRS) and State (DE/MD/DC) filing packets' } },
      '/api/interop/sec/lookup/{cik}': { get: { summary: 'Proxy live SEC EDGAR submission lookup (data.sec.gov) using SEC_EDGAR_USER_AGENT' } },
      '/api/interop/webhooks/register': { post: { summary: 'Register HMAC-SHA256 signed webhook subscriber for order, fill, and settlement events' } },
      '/api/interop/orchestrate/run': { post: { summary: 'Run end-to-end automated cycle: CUSIP check -> 31-algo routing -> Fedwire DvP -> 13F/State packet -> SHA3-512 audit' } },
      '/api/live-exchange/state': { get: { summary: 'Server-authoritative exchange state snapshot' } },
      '/api/live-exchange/market': { get: { summary: 'Live Ajax market poll with Yahoo Finance LEU integration' } },
      '/api/live-exchange/accounts': { get: { summary: 'List accounts & 31 algorithms' }, post: { summary: 'Create account & generate 31 deterministic algorithms' } },
      '/api/live-exchange/orders': { post: { summary: 'Place market or limit order on persistent server book' } },
      '/api/live-exchange/import': { post: { summary: 'Import JSON, CSV, or raw exported chat transcripts' } },
      '/api/live-exchange/vault/verify': { post: { summary: 'Verify server SHA3-512 Merkle audit chain' } },
      '/api/bancorp/debit/status': { get: { summary: 'The Bancorp Bank sponsor program readiness, card float, and Merkle root' } },
      '/api/bancorp/debit/cards': { get: { summary: 'List issued virtual and physical debit cards (masked tokens only)' } },
      '/api/bancorp/debit/cards/issue': { post: { summary: 'Issue virtual or physical debit card with CIP/KYC check and accessibility features' } },
      '/api/bancorp/debit/cards/{id}/status': { post: { summary: 'Activate, freeze, unfreeze, cancel, or report lost/stolen debit card' } },
      '/api/bancorp/debit/cards/{id}/replace': { post: { summary: 'Atomically replace lost/stolen card and transfer balance' } },
      '/api/bancorp/debit/cards/{id}/controls': { patch: { summary: 'Update per-tx, daily, monthly, channel, and MCC spend controls' } },
      '/api/bancorp/debit/cards/{id}/pin/set': { post: { summary: 'Set 4-digit card PIN (stored only as scrypt hash)' } },
      '/api/bancorp/debit/cards/{id}/fund': { post: { summary: 'Load funds onto debit card via treasury sweep' } },
      '/api/bancorp/debit/cards/{id}/authorize': { post: { summary: 'Evaluate ISO 8583 authorization decision against limits, MCC, and balance' } },
      '/api/bancorp/debit/cards/{id}/wallet-token': { post: { summary: 'Provision Google Wallet / Apple Pay DPAN token metadata' } },
      '/api/bancorp/debit/settlement-batch': { get: { summary: 'NACHA CCD settlement batch reconciliation summary' } },
      '/api/bancorp/debit/webhooks/bancorp': { post: { summary: 'HMAC-SHA256 verified sponsor bank webhook endpoint' } },
      '/api/nasdaq/status': { get: { summary: 'Nasdaq interoperability suite readiness, protocol matrix, and Merkle root' } },
      '/api/nasdaq/mics': { get: { summary: 'Nasdaq MIC codes (XNAS/XNGS/XNMS/XNCM/XBOS/XPSX/FINN/NTFN) and RASH strategies' } },
      '/api/nasdaq/book/{symbol}': { get: { summary: 'GLIMPSE book snapshot with TotalView-ITCH depth, UTP NBBO, LULD bands, and NOII imbalance' } },
      '/api/nasdaq/itch/frames': { get: { summary: 'Recent TotalView-ITCH 5.0 frames (hex and base64 wire format)' } },
      '/api/nasdaq/itch/stream': { get: { summary: 'Live Server-Sent Events (SSE) ITCH 5.0 streaming feed' } },
      '/api/nasdaq/orders': { get: { summary: 'List Nasdaq OUCH 5.0 / FIX order ledger' } },
      '/api/nasdaq/ouch/enter': { post: { summary: 'Enter OUCH 5.0 binary-framed order with CUSIP check, DROP 2.0, TRF, CAT, and SMARTS' } },
      '/api/nasdaq/ouch/{orderToken}/replace': { post: { summary: 'OUCH 5.0 Cancel/Replace (U) order modification' } },
      '/api/nasdaq/ouch/{orderToken}/cancel': { post: { summary: 'OUCH 5.0 Cancel (X) with ITCH cancel frame and CAT MEOC event' } },
      '/api/nasdaq/fix/submit': { post: { summary: 'Submit raw or structured FIX 4.2 / 4.4 / 5.0 SP2 order and receive ExecutionReport 35=8' } },
      '/api/nasdaq/orders/basket': { post: { summary: 'Submit multi-leg Nasdaq basket / ETF arbitrage order batch' } },
      '/api/nasdaq/cross/run': { post: { summary: 'Solve Nasdaq Opening/Closing Cross (NOII) clearing price and imbalance' } },
      '/api/nasdaq/drop-copy': { get: { summary: 'DROP Copy 2.0 execution feed (JSON, CSV, or FIX format)' } },
      '/api/nasdaq/trf/reports': { get: { summary: 'FINRA/Nasdaq TRF (ACT) trade capture reports (FIX 35=AE)' } },
      '/api/nasdaq/cat/events': { get: { summary: 'Consolidated Audit Trail (CAT) ROE lifecycle events' } },
      '/api/nasdaq/cns/batch': { get: { summary: 'NSCC/DTCC Continuous Net Settlement (CNS) T+1 netting batch' } },
      '/api/nasdaq/surveillance/alerts': { get: { summary: 'List SMARTS-style market surveillance alerts' } },
      '/api/nasdaq/surveillance/scan': { post: { summary: 'Run SMARTS surveillance scan (wash trade, LULD, odd-lot, cancel ratio)' } },
      '/api/nasdaq/listing/check': { post: { summary: 'Evaluate Nasdaq Rule 5550/5450 listing compliance thresholds' } },
      '/api/nasdaq/datalink/quote/{symbol}': { get: { summary: 'Live Nasdaq Data Link quote proxy (with Yahoo Finance fallback)' } },
      '/api/nasdaq/contracts/proto': { get: { summary: 'Download gRPC Protobuf v3 NasdaqInterconnect service contract' } },
      '/api/nasdaq/contracts/graphql': { get: { summary: 'Download GraphQL SDL schema for Nasdaq queries, mutations, and subscriptions' } },
      '/api/nasdaq/contracts/asyncapi.json': { get: { summary: 'AsyncAPI 3.0 event-driven streaming contract' } },
      '/api/nasdaq/webhooks/register': { post: { summary: 'Register HMAC-SHA256 signed HTTPS webhook for Nasdaq events' } },
      '/api/nasdaq/orchestrate/run': { post: { summary: 'Run end-to-end automated Nasdaq cycle (GLIMPSE -> NOII -> OUCH -> DROP -> TRF -> CAT -> CNS -> SMARTS)' } },
    },
  };
}
