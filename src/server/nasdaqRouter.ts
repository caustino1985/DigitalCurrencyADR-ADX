import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { CENTURY_CHARTER, computeMerkleRoot, sha3_512Hex } from '../lib/enterpriseEngine.ts';
import { verifyCusip } from '../lib/interopEngine.ts';
import {
  BookLevel,
  CatEventRecord,
  DropCopyRecord,
  FixVersion,
  ItchFrame,
  NASDAQ_GRAPHQL_SDL,
  NASDAQ_MICS,
  NASDAQ_PROTO_SPEC,
  NASDAQ_SECURITIES,
  NasdaqMic,
  OuchOrderRecord,
  RASH_STRATEGIES,
  RashStrategy,
  SurveillanceAlert,
  TrfReportRecord,
  buildFixMessage,
  buildItchFrame,
  buildNasdaqAsyncApiSpec,
  buildOuchEnterFrame,
  computeLuldAndNbbo,
  evaluateListingCompliance,
  parseRawFix,
  resolveNasdaqSecurity,
  solveCrossAuction,
} from '../lib/nasdaqEngine.ts';

interface WebhookSub {
  id: string;
  url: string;
  events: string[];
  createdAt: string;
}

interface NasdaqLedger {
  seq: number;
  userRefSeq: number;
  matchSeq: number;
  orders: OuchOrderRecord[];
  itchFrames: ItchFrame[];
  dropCopies: DropCopyRecord[];
  trfReports: TrfReportRecord[];
  catEvents: CatEventRecord[];
  alerts: SurveillanceAlert[];
  webhooks: WebhookSub[];
  auditHashes: string[];
  lastPrices: Record<string, number>;
  runs: { runId: string; ts: string; merkleRoot: string; steps: string[] }[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const LEDGER_FILE = path.join(DATA_DIR, 'nasdaq-ledger.json');

function nodeSha3(msg: string): string {
  try {
    return crypto.createHash('sha3-512').update(msg).digest('hex');
  } catch {
    return sha3_512Hex(msg);
  }
}

function hmacSign(body: string): string {
  const secret = process.env.NASDAQ_WEBHOOK_SECRET || process.env.WEBHOOK_HMAC_SECRET || 'psdle-nasdaq-hmac-dev';
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return !(
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.')
    );
  } catch {
    return false;
  }
}

function loadLedger(): NasdaqLedger {
  try {
    if (fs.existsSync(LEDGER_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LEDGER_FILE, 'utf-8'));
      if (parsed && Array.isArray(parsed.orders)) return parsed;
    }
  } catch {
    // ignore corrupt cache
  }
  const initialPrices: Record<string, number> = {};
  for (const s of NASDAQ_SECURITIES) initialPrices[s.symbol] = s.refPrice;
  const fresh: NasdaqLedger = {
    seq: 1001,
    userRefSeq: 500001,
    matchSeq: 900001,
    orders: [],
    itchFrames: [
      buildItchFrame({ seq: 1000, msgType: 'S', symbol: 'XNAS', eventCode: 'Q' }),
      buildItchFrame({ seq: 1001, msgType: 'R', symbol: 'LEU', eventCode: 'T' }),
    ],
    dropCopies: [],
    trfReports: [],
    catEvents: [],
    alerts: [],
    webhooks: [],
    auditHashes: [nodeSha3(`NASDAQ_INTEROP_GENESIS|${CENTURY_CHARTER.id}`)],
    lastPrices: initialPrices,
    runs: [],
  };
  saveLedger(fresh);
  return fresh;
}

function saveLedger(ledger: NasdaqLedger) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (ledger.itchFrames.length > 300) ledger.itchFrames = ledger.itchFrames.slice(0, 300);
    if (ledger.catEvents.length > 500) ledger.catEvents = ledger.catEvents.slice(0, 500);
    if (ledger.dropCopies.length > 500) ledger.dropCopies = ledger.dropCopies.slice(0, 500);
    if (ledger.trfReports.length > 500) ledger.trfReports = ledger.trfReports.slice(0, 500);
    if (ledger.alerts.length > 200) ledger.alerts = ledger.alerts.slice(0, 200);
    if (ledger.auditHashes.length > 500) ledger.auditHashes = ledger.auditHashes.slice(-500);
    const tmp = `${LEDGER_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(ledger), 'utf-8');
    fs.renameSync(tmp, LEDGER_FILE);
  } catch (err) {
    console.warn('Could not persist Nasdaq ledger:', err);
  }
}

function csvCell(v: unknown): string {
  const s = String(v ?? '');
  return s.includes(',') || s.includes('"') || s.includes('\n') ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildBookSnapshot(ledger: NasdaqLedger, symbol: string, mic: NasdaqMic = 'XNAS') {
  const sec = resolveNasdaqSecurity(symbol);
  const refPrice = ledger.lastPrices[sec.symbol] ?? sec.refPrice;
  const nbbo = computeLuldAndNbbo(refPrice, sec.luldTier);

  const restingBids = ledger.orders.filter(
    (o) => o.symbol === sec.symbol && o.side === 'B' && o.leavesShares > 0 && ['ACCEPTED', 'PARTIAL', 'REPLACED'].includes(o.status)
  );
  const restingAsks = ledger.orders.filter(
    (o) => o.symbol === sec.symbol && o.side === 'S' && o.leavesShares > 0 && ['ACCEPTED', 'PARTIAL', 'REPLACED'].includes(o.status)
  );

  const bids: BookLevel[] = restingBids.map((o) => ({
    price: o.limitPrice,
    shares: o.leavesShares,
    orders: 1,
    mpid: o.mpid,
  }));
  const asks: BookLevel[] = restingAsks.map((o) => ({
    price: o.limitPrice,
    shares: o.leavesShares,
    orders: 1,
    mpid: o.mpid,
  }));

  const mpids = ['NSDQ', 'PSDL', 'GSCO', 'MSCO', 'CITD', 'VIRT'];
  for (let i = 0; i < 8; i++) {
    const step = Number((0.01 * (i + 1) * (refPrice > 200 ? 3 : 1)).toFixed(2));
    bids.push({
      price: Number(Math.max(0.01, nbbo.nbboBid - step).toFixed(2)),
      shares: (i + 1) * sec.roundLot * 2,
      orders: 1 + (i % 4),
      mpid: mpids[i % mpids.length],
    });
    asks.push({
      price: Number((nbbo.nbboAsk + step).toFixed(2)),
      shares: (i + 1) * sec.roundLot * 2,
      orders: 1 + ((i + 2) % 4),
      mpid: mpids[(i + 1) % mpids.length],
    });
  }

  bids.sort((a, b) => b.price - a.price);
  asks.sort((a, b) => a.price - b.price);

  return {
    glimpseSequence: ledger.seq,
    mic,
    security: sec,
    ...nbbo,
    ssrActive: sec.ssrActive,
    bids: bids.slice(0, 10),
    asks: asks.slice(0, 10),
    noii: {
      pairedShares: Math.min(
        bids.slice(0, 3).reduce((s, b) => s + b.shares, 0),
        asks.slice(0, 3).reduce((s, a) => s + a.shares, 0)
      ),
      imbalanceShares: Math.abs(
        bids.slice(0, 3).reduce((s, b) => s + b.shares, 0) -
          asks.slice(0, 3).reduce((s, a) => s + a.shares, 0)
      ),
      imbalanceSide: bids[0].shares >= asks[0].shares ? 'BUY' : 'SELL',
      nearPrice: nbbo.midpoint,
      farPrice: nbbo.referencePrice,
    },
    ts: new Date().toISOString(),
  };
}

function runSurveillanceChecks(ledger: NasdaqLedger, order?: OuchOrderRecord): SurveillanceAlert[] {
  const created: SurveillanceAlert[] = [];
  const targets = order ? [order] : ledger.orders.slice(0, 25);

  for (const o of targets) {
    const sec = resolveNasdaqSecurity(o.symbol);
    const ref = ledger.lastPrices[sec.symbol] ?? sec.refPrice;
    const nbbo = computeLuldAndNbbo(ref, sec.luldTier);

    // 1. Wash trade check (opposite side, same MPID, same symbol, crossing price within 60s)
    const wash = ledger.orders.find(
      (other) =>
        other.orderToken !== o.orderToken &&
        other.symbol === o.symbol &&
        other.mpid === o.mpid &&
        other.side !== o.side &&
        Math.abs(new Date(other.createdAt).getTime() - new Date(o.createdAt).getTime()) < 60_000 &&
        ((o.side === 'B' && o.limitPrice >= other.limitPrice) || (o.side === 'S' && o.limitPrice <= other.limitPrice))
    );
    if (wash) {
      created.push({
        alertId: `SMARTS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        severity: 'HIGH',
        rule: 'WASH_TRADE_CHECK',
        symbol: o.symbol,
        detail: `Potential self-cross detected between ${o.orderToken} and ${wash.orderToken} under MPID ${o.mpid}.`,
        ts: new Date().toISOString(),
      });
    }

    // 2. LULD proximity check
    if (o.limitPrice >= nbbo.upperBand * 0.99 || o.limitPrice <= nbbo.lowerBand * 1.01) {
      created.push({
        alertId: `SMARTS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        severity: 'MEDIUM',
        rule: 'LULD_PROXIMITY',
        symbol: o.symbol,
        detail: `Order ${o.orderToken} limit $${o.limitPrice.toFixed(2)} within 1% of LULD band [$${nbbo.lowerBand.toFixed(2)} – $${nbbo.upperBand.toFixed(2)}].`,
        ts: new Date().toISOString(),
      });
    }

    // 3. Odd-lot burst check
    if (o.shares < sec.roundLot && o.shares > 0) {
      const recentOdd = ledger.orders.filter(
        (x) => x.symbol === o.symbol && x.shares < sec.roundLot && Date.now() - new Date(x.createdAt).getTime() < 60_000
      ).length;
      if (recentOdd >= 4) {
        created.push({
          alertId: `SMARTS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          severity: 'LOW',
          rule: 'ODD_LOT_BURST',
          symbol: o.symbol,
          detail: `${recentOdd} odd-lot orders submitted for ${o.symbol} within 60 seconds.`,
          ts: new Date().toISOString(),
        });
      }
    }
  }

  // 4. Excessive cancel ratio check
  const canceled = ledger.orders.filter((x) => x.status === 'CANCELED').length;
  const total = ledger.orders.length;
  if (total >= 6 && canceled / total > 0.6) {
    created.push({
      alertId: `SMARTS-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      severity: 'HIGH',
      rule: 'CANCEL_RATIO',
      symbol: 'ALL',
      detail: `Order-to-cancel ratio ${(canceled / total * 100).toFixed(1)}% exceeds 60% threshold (${canceled}/${total}).`,
      ts: new Date().toISOString(),
    });
  }

  if (created.length > 0) {
    ledger.alerts.unshift(...created);
  }
  return created;
}

function executeOrderLifecycle(
  ledger: NasdaqLedger,
  input: {
    symbol: string;
    cusip?: string;
    mic?: NasdaqMic;
    side: 'B' | 'S';
    shares: number;
    limitPrice: number;
    tifSeconds?: number;
    display?: 'Y' | 'N' | 'M';
    capacity?: 'A' | 'P' | 'R';
    isoEligible?: boolean;
    strategy?: RashStrategy;
    mpid?: string;
  }
): { order: OuchOrderRecord; drop?: DropCopyRecord; trf?: TrfReportRecord; itch: ItchFrame[]; cat: CatEventRecord[]; alerts: SurveillanceAlert[] } {
  const sec = resolveNasdaqSecurity(input.symbol);
  const cusipToCheck = (input.cusip || sec.cusip).trim();
  const cusipCheck = cusipToCheck ? verifyCusip(cusipToCheck) : null;
  const mic: NasdaqMic = NASDAQ_MICS.some((m) => m.mic === input.mic) ? (input.mic as NasdaqMic) : sec.mic;
  const mpid = (input.mpid || process.env.NASDAQ_MPID || 'PSDL').toUpperCase().slice(0, 4);
  const strategy: RashStrategy = RASH_STRATEGIES.some((s) => s.code === input.strategy)
    ? (input.strategy as RashStrategy)
    : 'SCAN';
  const orderToken = `NSDQ${ledger.userRefSeq}`;
  const userRefNum = ledger.userRefSeq++;
  const now = new Date().toISOString();
  const shares = Math.max(1, Math.round(input.shares));
  const limitPrice = Number(Math.max(0.01, input.limitPrice).toFixed(4));
  const wire = buildOuchEnterFrame({
    orderToken,
    userRefNum,
    side: input.side,
    shares,
    symbol: sec.symbol,
    limitPrice,
    tifSeconds: input.tifSeconds ?? 99999,
    mpid,
    display: input.display || 'Y',
    capacity: input.capacity || 'A',
    isoEligible: Boolean(input.isoEligible),
  });

  if (cusipToCheck && cusipCheck && !cusipCheck.valid) {
    const rejected: OuchOrderRecord = {
      orderToken,
      userRefNum,
      symbol: sec.symbol,
      cusip: cusipToCheck,
      isin: sec.isin,
      mic,
      side: input.side,
      shares,
      filledShares: 0,
      leavesShares: 0,
      limitPrice,
      avgPrice: 0,
      tifSeconds: input.tifSeconds ?? 99999,
      display: input.display || 'Y',
      capacity: input.capacity || 'A',
      isoEligible: Boolean(input.isoEligible),
      strategy,
      mpid,
      status: 'REJECTED',
      rejectReason: `Invalid ANSI X9.6 CUSIP: ${cusipCheck.reason}`,
      wireHex: wire.wireHex,
      wireBase64: wire.wireBase64,
      createdAt: now,
      updatedAt: now,
    };
    ledger.orders.unshift(rejected);
    ledger.auditHashes.push(nodeSha3(`OUCH_REJECT|${orderToken}|${cusipToCheck}`));
    return { order: rejected, itch: [], cat: [], alerts: [] };
  }

  const refPrice = ledger.lastPrices[sec.symbol] ?? sec.refPrice;
  const nbbo = computeLuldAndNbbo(refPrice, sec.luldTier);
  const marketable =
    strategy !== 'POST' &&
    ((input.side === 'B' && limitPrice >= nbbo.nbboAsk) ||
      (input.side === 'S' && limitPrice <= nbbo.nbboBid) ||
      strategy === 'MELO');

  const execPrice = marketable
    ? strategy === 'MELO'
      ? nbbo.midpoint
      : input.side === 'B'
        ? nbbo.nbboAsk
        : nbbo.nbboBid
    : limitPrice;

  const itch: ItchFrame[] = [];
  const cat: CatEventRecord[] = [];
  const tsNs = `${Date.now()}000000`;
  const order: OuchOrderRecord = {
    orderToken,
    userRefNum,
    symbol: sec.symbol,
    cusip: cusipToCheck || sec.cusip,
    isin: cusipCheck?.isin || sec.isin,
    mic,
    side: input.side,
    shares,
    filledShares: marketable ? shares : 0,
    leavesShares: marketable ? 0 : shares,
    limitPrice,
    avgPrice: marketable ? execPrice : 0,
    tifSeconds: input.tifSeconds ?? 99999,
    display: input.display || 'Y',
    capacity: input.capacity || 'A',
    isoEligible: Boolean(input.isoEligible),
    strategy,
    mpid,
    status: marketable ? 'EXECUTED' : 'ACCEPTED',
    liquidityFlag: marketable ? (strategy === 'MELO' ? 'm' : 'R') : 'A',
    wireHex: wire.wireHex,
    wireBase64: wire.wireBase64,
    createdAt: now,
    updatedAt: now,
  };

  // CAT New Order & Route events
  cat.push(
    {
      catEventId: `CAT-${ledger.seq}-N`,
      eventType: 'MENO',
      firmRoeId: `ROE-${orderToken}-N`,
      orderId: orderToken,
      symbol: sec.symbol,
      mic,
      side: input.side === 'B' ? 'BUY' : 'SELL',
      qty: shares,
      price: limitPrice,
      eventTimestampNs: tsNs,
      catReporterImid: mpid,
    },
    {
      catEventId: `CAT-${ledger.seq}-R`,
      eventType: 'MEOR',
      firmRoeId: `ROE-${orderToken}-R`,
      orderId: orderToken,
      symbol: sec.symbol,
      mic,
      side: input.side === 'B' ? 'BUY' : 'SELL',
      qty: shares,
      price: limitPrice,
      eventTimestampNs: tsNs,
      catReporterImid: mpid,
    }
  );

  // ITCH Add Order frame
  const addFrame = buildItchFrame({
    seq: ++ledger.seq,
    msgType: 'A',
    symbol: sec.symbol,
    side: input.side,
    shares,
    price: limitPrice,
    orderRef: userRefNum,
  });
  itch.push(addFrame);
  ledger.itchFrames.unshift(addFrame);

  let drop: DropCopyRecord | undefined;
  let trf: TrfReportRecord | undefined;

  if (marketable) {
    const matchNum = ledger.matchSeq++;
    const matchId = `M-${matchNum}`;
    order.matchId = matchId;
    ledger.lastPrices[sec.symbol] = execPrice;

    const tradeFrame = buildItchFrame({
      seq: ++ledger.seq,
      msgType: 'P',
      symbol: sec.symbol,
      side: input.side,
      shares,
      price: execPrice,
      orderRef: userRefNum,
      matchId: matchNum,
    });
    itch.push(tradeFrame);
    ledger.itchFrames.unshift(tradeFrame);

    drop = {
      dropId: `DRP-${matchNum}`,
      matchId,
      orderToken,
      mpid,
      clearingFirm: 'DTC #0901 / PSDLEF Clearing',
      nsccParticipantId: '0901',
      mic,
      symbol: sec.symbol,
      cusip: order.cusip,
      side: input.side === 'B' ? 'BUY' : 'SELL',
      qty: shares,
      price: execPrice,
      notional: Number((shares * execPrice).toFixed(2)),
      liquidityFlag: order.liquidityFlag || 'R',
      rule611Compliant: true,
      ts: now,
    };
    ledger.dropCopies.unshift(drop);

    const fixAE = buildFixMessage({
      version: 'FIX.4.4',
      msgType: 'AE',
      clOrdId: orderToken,
      orderId: matchId,
      symbol: sec.symbol,
      cusip: order.cusip,
      side: input.side === 'B' ? 'BUY' : 'SELL',
      qty: shares,
      price: execPrice,
      mpid: process.env.NASDAQ_TRF_MPID || mpid,
    });
    trf = {
      reportId: `TRF-${matchNum}`,
      trfMic: 'FINN',
      symbol: sec.symbol,
      cusip: order.cusip,
      qty: shares,
      price: execPrice,
      side: input.side === 'B' ? 'BUY' : 'SELL',
      mpid: process.env.NASDAQ_TRF_MPID || mpid,
      contraMpid: 'NSDQ',
      modifier: strategy === 'MELO' ? 'PRP' : '@',
      fixAE,
      ts: now,
    };
    ledger.trfReports.unshift(trf);

    cat.push({
      catEventId: `CAT-${ledger.seq}-F`,
      eventType: 'MEOF',
      firmRoeId: `ROE-${orderToken}-F`,
      orderId: orderToken,
      symbol: sec.symbol,
      mic,
      side: input.side === 'B' ? 'BUY' : 'SELL',
      qty: shares,
      price: execPrice,
      eventTimestampNs: tsNs,
      catReporterImid: mpid,
    });
  } else {
    cat.push({
      catEventId: `CAT-${ledger.seq}-A`,
      eventType: 'MEOA',
      firmRoeId: `ROE-${orderToken}-A`,
      orderId: orderToken,
      symbol: sec.symbol,
      mic,
      side: input.side === 'B' ? 'BUY' : 'SELL',
      qty: shares,
      price: limitPrice,
      eventTimestampNs: tsNs,
      catReporterImid: mpid,
    });
  }

  ledger.catEvents.unshift(...cat);
  ledger.orders.unshift(order);
  const alerts = runSurveillanceChecks(ledger, order);
  ledger.auditHashes.push(nodeSha3(`OUCH|${orderToken}|${sec.symbol}|${order.status}|${shares}|${execPrice}`));
  return { order, drop, trf, itch, cat, alerts };
}

function buildCnsBatch(ledger: NasdaqLedger) {
  const bySymbol = new Map<string, { symbol: string; cusip: string; netShares: number; grossNotional: number; netCashUsd: number; fills: number }>();
  for (const d of ledger.dropCopies) {
    const existing = bySymbol.get(d.symbol) || {
      symbol: d.symbol,
      cusip: d.cusip,
      netShares: 0,
      grossNotional: 0,
      netCashUsd: 0,
      fills: 0,
    };
    const signedShares = d.side === 'BUY' ? d.qty : -d.qty;
    const signedCash = d.side === 'BUY' ? -d.notional : d.notional;
    existing.netShares += signedShares;
    existing.grossNotional += d.notional;
    existing.netCashUsd += signedCash;
    existing.fills += 1;
    bySymbol.set(d.symbol, existing);
  }
  const obligations = Array.from(bySymbol.values()).map((o) => ({
    ...o,
    grossNotional: Number(o.grossNotional.toFixed(2)),
    netCashUsd: Number(o.netCashUsd.toFixed(2)),
    direction: o.netShares > 0 ? 'RECEIVE_SHARES_PAY_CASH' : o.netShares < 0 ? 'DELIVER_SHARES_RECEIVE_CASH' : 'FLAT_NETTED',
  }));
  const netCashUsd = Number(obligations.reduce((s, o) => s + o.netCashUsd, 0).toFixed(2));
  const settlementDate = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  return {
    batchId: `NSCC-CNS-${settlementDate.replace(/-/g, '')}`,
    clearingHouse: 'NSCC / DTCC Continuous Net Settlement',
    participantId: '0901',
    cycle: 'T+1',
    settlementDate,
    fillCount: ledger.dropCopies.length,
    netCashUsd,
    obligations,
    merkleRoot: computeMerkleRoot(ledger.auditHashes),
  };
}

export function createNasdaqRouter(): Router {
  const router = Router();
  const ledger = loadLedger();

  router.get('/status', (_req: Request, res: Response) => {
    const merkleRoot = computeMerkleRoot(ledger.auditHashes);
    res.json({
      ready: true,
      exchange: 'Nasdaq Interoperability Suite',
      mpid: (process.env.NASDAQ_MPID || 'PSDL').toUpperCase(),
      trfMpid: (process.env.NASDAQ_TRF_MPID || 'PSDL').toUpperCase(),
      credentials: {
        dataLinkKeyConfigured: Boolean(process.env.NASDAQ_DATA_LINK_API_KEY),
        ouchHostConfigured: Boolean(process.env.NASDAQ_OUCH_HOST),
        fixTargetConfigured: Boolean(process.env.NASDAQ_FIX_TARGET_COMP_ID),
        webhookSecretConfigured: Boolean(process.env.NASDAQ_WEBHOOK_SECRET || process.env.WEBHOOK_HMAC_SECRET),
      },
      protocols: [
        { name: 'TotalView-ITCH 5.0', transport: 'Binary Hex/Base64 + SSE', status: 'ACTIVE' },
        { name: 'OUCH 5.0 Order Entry', transport: 'Binary 50B Frame + REST', status: 'ACTIVE' },
        { name: 'RASH Routing (SCAN/STGY/M-ELO)', transport: 'Strategy Engine', status: 'ACTIVE' },
        { name: 'FIX 4.2 / 4.4 / 5.0 SP2', transport: 'Pipe-delimited + Parser', status: 'ACTIVE' },
        { name: 'DROP Copy 2.0', transport: 'JSON / CSV / FIX Feed', status: 'ACTIVE' },
        { name: 'GLIMPSE Book Snapshot', transport: 'REST Seq Sync', status: 'ACTIVE' },
        { name: 'NOII Opening/Closing Cross', transport: 'Auction Solver', status: 'ACTIVE' },
        { name: 'UTP SIP NBBO & LULD Bands', transport: 'Tier 1/2 Price Bands', status: 'ACTIVE' },
        { name: 'FINRA/Nasdaq TRF (ACT)', transport: 'FIX 35=AE Log', status: 'ACTIVE' },
        { name: 'Consolidated Audit Trail (CAT)', transport: 'MENO/MEOR/MEOA/MEOC/MEOF', status: 'ACTIVE' },
        { name: 'NSCC/DTCC CNS T+1 Batch', transport: 'Net Obligation Ledger', status: 'ACTIVE' },
        { name: 'SMARTS Surveillance Engine', transport: 'Real-Time Rule Scanner', status: 'ACTIVE' },
        { name: 'Rule 5550/5450 Listing Gate', transport: 'Compliance Evaluator', status: 'ACTIVE' },
        { name: 'Nasdaq Data Link Proxy', transport: 'REST (Env Key or Live Quote)', status: 'ACTIVE' },
        { name: 'gRPC / GraphQL / AsyncAPI 3.0', transport: 'Contract Endpoints', status: 'ACTIVE' },
      ],
      metrics: {
        sequence: ledger.seq,
        orders: ledger.orders.length,
        fills: ledger.dropCopies.length,
        trfReports: ledger.trfReports.length,
        catEvents: ledger.catEvents.length,
        alerts: ledger.alerts.length,
        webhooks: ledger.webhooks.length,
        runs: ledger.runs.length,
      },
      merkleRoot,
    });
  });

  router.get('/mics', (_req: Request, res: Response) => {
    res.json({ mics: NASDAQ_MICS, strategies: RASH_STRATEGIES, securities: NASDAQ_SECURITIES });
  });

  router.get('/book/:symbol', (req: Request, res: Response) => {
    const micParam = String(req.query.mic || 'XNAS').toUpperCase() as NasdaqMic;
    const mic: NasdaqMic = NASDAQ_MICS.some((m) => m.mic === micParam) ? micParam : 'XNAS';
    res.json(buildBookSnapshot(ledger, req.params.symbol, mic));
  });

  router.get('/itch/frames', (req: Request, res: Response) => {
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const symbol = String(req.query.symbol || '').toUpperCase().trim();
    const frames = symbol
      ? ledger.itchFrames.filter((f) => f.symbol === symbol).slice(0, limit)
      : ledger.itchFrames.slice(0, limit);
    res.json({ sequence: ledger.seq, frames });
  });

  // Real-time Server-Sent Events ITCH 5.0 feed
  router.get('/itch/stream', (req: Request, res: Response) => {
    const symbol = String(req.query.symbol || 'LEU').toUpperCase().trim();
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendFrame = () => {
      const sec = resolveNasdaqSecurity(symbol);
      const base = ledger.lastPrices[sec.symbol] ?? sec.refPrice;
      const jitter = (Math.random() - 0.5) * 0.08;
      const price = Number(Math.max(0.01, base + jitter).toFixed(2));
      const frame = buildItchFrame({
        seq: ++ledger.seq,
        msgType: Math.random() > 0.35 ? 'A' : 'P',
        symbol: sec.symbol,
        side: Math.random() > 0.5 ? 'B' : 'S',
        shares: sec.roundLot * (1 + Math.floor(Math.random() * 5)),
        price,
      });
      ledger.itchFrames.unshift(frame);
      res.write(`data: ${JSON.stringify(frame)}\n\n`);
    };

    sendFrame();
    const timer = setInterval(sendFrame, 2000);
    req.on('close', () => {
      clearInterval(timer);
      res.end();
    });
  });

  router.get('/orders', (_req: Request, res: Response) => {
    res.json({ orders: ledger.orders.slice(0, 100) });
  });

  router.post('/ouch/enter', (req: Request, res: Response) => {
    const { symbol = 'LEU', cusip, mic, side = 'B', shares = 100, limitPrice, tifSeconds, display, capacity, isoEligible, strategy, mpid } = req.body || {};
    const parsedSide: 'B' | 'S' = String(side).toUpperCase().startsWith('S') ? 'S' : 'B';
    const parsedShares = Number(shares);
    const parsedPrice = Number(limitPrice ?? resolveNasdaqSecurity(String(symbol)).refPrice);
    if (!Number.isFinite(parsedShares) || parsedShares <= 0 || !Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      return res.status(400).json({ error: 'Positive numeric shares and limitPrice are required.' });
    }
    const result = executeOrderLifecycle(ledger, {
      symbol: String(symbol),
      cusip: cusip ? String(cusip) : undefined,
      mic,
      side: parsedSide,
      shares: parsedShares,
      limitPrice: parsedPrice,
      tifSeconds: tifSeconds !== undefined ? Number(tifSeconds) : undefined,
      display,
      capacity,
      isoEligible,
      strategy,
      mpid,
    });
    saveLedger(ledger);
    const signature = hmacSign(JSON.stringify(result.order));
    res.status(result.order.status === 'REJECTED' ? 422 : 201).json({
      ...result,
      hmacSignature: signature,
      merkleRoot: computeMerkleRoot(ledger.auditHashes),
    });
  });

  router.post('/ouch/:orderToken/replace', (req: Request, res: Response) => {
    const order = ledger.orders.find((o) => o.orderToken === req.params.orderToken);
    if (!order) return res.status(404).json({ error: 'Order token not found.' });
    if (['EXECUTED', 'CANCELED', 'REJECTED'].includes(order.status)) {
      return res.status(400).json({ error: `Order cannot be replaced in state ${order.status}.` });
    }
    const newShares = req.body?.shares !== undefined ? Math.max(1, Math.round(Number(req.body.shares))) : order.shares;
    const newPrice = req.body?.limitPrice !== undefined ? Number(Math.max(0.01, Number(req.body.limitPrice)).toFixed(4)) : order.limitPrice;
    order.shares = newShares;
    order.leavesShares = Math.max(0, newShares - order.filledShares);
    order.limitPrice = newPrice;
    order.status = 'REPLACED';
    order.updatedAt = new Date().toISOString();
    const wire = buildOuchEnterFrame({
      orderToken: order.orderToken,
      userRefNum: order.userRefNum,
      side: order.side,
      shares: order.shares,
      symbol: order.symbol,
      limitPrice: order.limitPrice,
      tifSeconds: order.tifSeconds,
      mpid: order.mpid,
      display: order.display,
      capacity: order.capacity,
      isoEligible: order.isoEligible,
    });
    order.wireHex = wire.wireHex;
    order.wireBase64 = wire.wireBase64;
    ledger.catEvents.unshift({
      catEventId: `CAT-${++ledger.seq}-RPL`,
      eventType: 'MEOA',
      firmRoeId: `ROE-${order.orderToken}-RPL`,
      orderId: order.orderToken,
      symbol: order.symbol,
      mic: order.mic,
      side: order.side === 'B' ? 'BUY' : 'SELL',
      qty: newShares,
      price: newPrice,
      eventTimestampNs: `${Date.now()}000000`,
      catReporterImid: order.mpid,
    });
    ledger.auditHashes.push(nodeSha3(`OUCH_REPLACE|${order.orderToken}|${newShares}|${newPrice}`));
    saveLedger(ledger);
    res.json({ order, merkleRoot: computeMerkleRoot(ledger.auditHashes) });
  });

  router.post('/ouch/:orderToken/cancel', (req: Request, res: Response) => {
    const order = ledger.orders.find((o) => o.orderToken === req.params.orderToken);
    if (!order) return res.status(404).json({ error: 'Order token not found.' });
    if (['EXECUTED', 'CANCELED', 'REJECTED'].includes(order.status)) {
      return res.status(400).json({ error: `Order cannot be canceled in state ${order.status}.` });
    }
    order.status = 'CANCELED';
    order.leavesShares = 0;
    order.updatedAt = new Date().toISOString();
    const cancelFrame = buildItchFrame({
      seq: ++ledger.seq,
      msgType: 'X',
      symbol: order.symbol,
      shares: order.shares,
      orderRef: order.userRefNum,
    });
    ledger.itchFrames.unshift(cancelFrame);
    ledger.catEvents.unshift({
      catEventId: `CAT-${ledger.seq}-CXL`,
      eventType: 'MEOC',
      firmRoeId: `ROE-${order.orderToken}-CXL`,
      orderId: order.orderToken,
      symbol: order.symbol,
      mic: order.mic,
      side: order.side === 'B' ? 'BUY' : 'SELL',
      qty: order.shares,
      price: order.limitPrice,
      eventTimestampNs: `${Date.now()}000000`,
      catReporterImid: order.mpid,
    });
    runSurveillanceChecks(ledger, order);
    ledger.auditHashes.push(nodeSha3(`OUCH_CANCEL|${order.orderToken}`));
    saveLedger(ledger);
    res.json({ order, itchFrame: cancelFrame, merkleRoot: computeMerkleRoot(ledger.auditHashes) });
  });

  router.post('/fix/submit', (req: Request, res: Response) => {
    const version: FixVersion =
      req.body?.version === 'FIX.4.2' || req.body?.version === 'FIXT.1.1/FIX.5.0SP2'
        ? req.body.version
        : 'FIX.4.4';

    let symbol = String(req.body?.symbol || 'LEU');
    let side: 'B' | 'S' = String(req.body?.side || 'BUY').toUpperCase().startsWith('S') ? 'S' : 'B';
    let shares = Number(req.body?.shares ?? 100);
    let limitPrice = Number(req.body?.limitPrice ?? resolveNasdaqSecurity(symbol).refPrice);
    let cusip = req.body?.cusip ? String(req.body.cusip) : undefined;
    let strategy = req.body?.strategy as RashStrategy | undefined;
    let parsedTags: Record<string, string> = {};

    if (req.body?.rawFix && typeof req.body.rawFix === 'string') {
      parsedTags = parseRawFix(req.body.rawFix);
      if (parsedTags['55']) symbol = parsedTags['55'];
      if (parsedTags['54']) side = parsedTags['54'] === '2' ? 'S' : 'B';
      if (parsedTags['38']) shares = Number(parsedTags['38']);
      if (parsedTags['44']) limitPrice = Number(parsedTags['44']);
      if (parsedTags['48']) cusip = parsedTags['48'];
      if (parsedTags['9303']) strategy = parsedTags['9303'] as RashStrategy;
    }

    if (!Number.isFinite(shares) || shares <= 0 || !Number.isFinite(limitPrice) || limitPrice <= 0) {
      return res.status(400).json({ error: 'FIX order requires valid positive qty (38) and price (44).' });
    }

    const inboundFix =
      req.body?.rawFix && typeof req.body.rawFix === 'string'
        ? req.body.rawFix
        : buildFixMessage({
            version,
            msgType: 'D',
            clOrdId: `FIX-${ledger.userRefSeq}`,
            symbol,
            cusip,
            side: side === 'B' ? 'BUY' : 'SELL',
            qty: shares,
            price: limitPrice,
            strategy: strategy || 'SCAN',
          });

    const result = executeOrderLifecycle(ledger, {
      symbol,
      cusip,
      side,
      shares,
      limitPrice,
      strategy: strategy || 'SCAN',
    });
    saveLedger(ledger);

    const execReport = buildFixMessage({
      version,
      msgType: '8',
      clOrdId: result.order.orderToken,
      orderId: result.order.matchId || result.order.orderToken,
      symbol: result.order.symbol,
      cusip: result.order.cusip,
      side: result.order.side === 'B' ? 'BUY' : 'SELL',
      qty: result.order.shares,
      price: result.order.avgPrice || result.order.limitPrice,
      execType: result.order.status === 'EXECUTED' ? 'F' : result.order.status === 'REJECTED' ? '8' : '0',
      ordStatus: result.order.status === 'EXECUTED' ? '2' : result.order.status === 'REJECTED' ? '8' : '0',
    });

    res.status(result.order.status === 'REJECTED' ? 422 : 201).json({
      version,
      parsedTags,
      inboundFix,
      executionReport: execReport,
      order: result.order,
      drop: result.drop,
      trf: result.trf,
    });
  });

  router.post('/orders/basket', (req: Request, res: Response) => {
    const legs = Array.isArray(req.body?.legs) ? req.body.legs : [];
    if (legs.length === 0) return res.status(400).json({ error: 'Provide at least one order leg in legs[].' });
    if (legs.length > 50) return res.status(400).json({ error: 'Basket limited to 50 legs per request.' });

    const results: ReturnType<typeof executeOrderLifecycle>[] = legs.map((leg: any) =>
      executeOrderLifecycle(ledger, {
        symbol: String(leg.symbol || 'LEU'),
        cusip: leg.cusip ? String(leg.cusip) : undefined,
        mic: leg.mic,
        side: String(leg.side || 'B').toUpperCase().startsWith('S') ? 'S' : 'B',
        shares: Math.max(1, Number(leg.shares || 100)),
        limitPrice: Math.max(0.01, Number(leg.limitPrice ?? resolveNasdaqSecurity(String(leg.symbol || 'LEU')).refPrice)),
        strategy: leg.strategy || 'SCAN',
        mpid: leg.mpid,
      })
    );
    saveLedger(ledger);
    res.status(201).json({
      basketId: `BSK-${Date.now()}`,
      legCount: results.length,
      executed: results.filter((r) => r.order.status === 'EXECUTED').length,
      accepted: results.filter((r) => r.order.status === 'ACCEPTED').length,
      rejected: results.filter((r) => r.order.status === 'REJECTED').length,
      orders: results.map((r) => r.order),
      merkleRoot: computeMerkleRoot(ledger.auditHashes),
    });
  });

  router.post('/cross/run', (req: Request, res: Response) => {
    const symbol = String(req.body?.symbol || 'LEU').toUpperCase();
    const crossType: 'OPENING' | 'CLOSING' = req.body?.crossType === 'OPENING' ? 'OPENING' : 'CLOSING';
    const book = buildBookSnapshot(ledger, symbol, 'XNAS');
    const customBids = Array.isArray(req.body?.bids) ? req.body.bids : book.bids.map((b) => ({ price: b.price, shares: b.shares }));
    const customAsks = Array.isArray(req.body?.asks) ? req.body.asks : book.asks.map((a) => ({ price: a.price, shares: a.shares }));
    const solved = solveCrossAuction({
      symbol,
      crossType,
      referencePrice: book.referencePrice,
      bids: customBids,
      asks: customAsks,
    });
    const noiiFrame = buildItchFrame({
      seq: ++ledger.seq,
      msgType: 'I',
      symbol,
      shares: solved.pairedShares,
      price: solved.clearingPrice,
      eventCode: crossType === 'OPENING' ? 'O' : 'C',
    });
    ledger.itchFrames.unshift(noiiFrame);
    ledger.auditHashes.push(nodeSha3(`NOII_CROSS|${symbol}|${crossType}|${solved.clearingPrice}|${solved.pairedShares}`));
    saveLedger(ledger);
    res.json({ ...solved, itchNoiiFrame: noiiFrame });
  });

  router.get('/drop-copy', (req: Request, res: Response) => {
    const format = String(req.query.format || 'json').toLowerCase();
    if (format === 'csv') {
      const header = 'dropId,matchId,orderToken,mpid,mic,symbol,cusip,side,qty,price,notional,liquidityFlag,rule611Compliant,ts';
      const rows = ledger.dropCopies.map((d) =>
        [d.dropId, d.matchId, d.orderToken, d.mpid, d.mic, d.symbol, d.cusip, d.side, d.qty, d.price, d.notional, d.liquidityFlag, d.rule611Compliant, d.ts]
          .map(csvCell)
          .join(',')
      );
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="nasdaq_drop_copy_2_0.csv"');
      return res.send([header, ...rows].join('\n'));
    }
    if (format === 'fix') {
      const fixLines = ledger.dropCopies.map((d) =>
        buildFixMessage({
          version: 'FIX.4.4',
          msgType: '8',
          clOrdId: d.orderToken,
          orderId: d.matchId,
          symbol: d.symbol,
          cusip: d.cusip,
          side: d.side,
          qty: d.qty,
          price: d.price,
          mpid: d.mpid,
          execType: 'F',
          ordStatus: '2',
        })
      );
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return res.send(fixLines.join('\n'));
    }
    res.json({ count: ledger.dropCopies.length, records: ledger.dropCopies });
  });

  router.get('/trf/reports', (_req: Request, res: Response) => {
    res.json({ count: ledger.trfReports.length, reports: ledger.trfReports });
  });

  router.get('/cat/events', (_req: Request, res: Response) => {
    res.json({ count: ledger.catEvents.length, events: ledger.catEvents });
  });

  router.get('/cns/batch', (_req: Request, res: Response) => {
    res.json(buildCnsBatch(ledger));
  });

  router.get('/surveillance/alerts', (_req: Request, res: Response) => {
    res.json({ count: ledger.alerts.length, alerts: ledger.alerts });
  });

  router.post('/surveillance/scan', (_req: Request, res: Response) => {
    const found = runSurveillanceChecks(ledger);
    saveLedger(ledger);
    res.json({ scannedOrders: ledger.orders.length, newAlerts: found.length, alerts: found });
  });

  router.post('/listing/check', (req: Request, res: Response) => {
    const tier =
      req.body?.tier === 'XNGS' || req.body?.tier === 'XNMS' ? req.body.tier : 'XNCM';
    const evaluation = evaluateListingCompliance({
      symbol: String(req.body?.symbol || 'LEU'),
      tier,
      bidPrice: Number(req.body?.bidPrice ?? 75.19),
      stockholdersEquityUsd: Number(req.body?.stockholdersEquityUsd ?? 18_500_000),
      publicFloatShares: Number(req.body?.publicFloatShares ?? 12_500_000),
      publicFloatValueUsd: Number(req.body?.publicFloatValueUsd ?? 940_000_000),
      roundLotHolders: Number(req.body?.roundLotHolders ?? 2400),
      marketCapUsd: Number(req.body?.marketCapUsd ?? 1_150_000_000),
    });
    res.json(evaluation);
  });

  // Live quote proxy: Nasdaq Data Link (if env key set) -> Yahoo Finance fallback for real live prices
  router.get('/datalink/quote/:symbol', async (req: Request, res: Response) => {
    const symbol = String(req.params.symbol || 'LEU').toUpperCase().replace(/[^A-Z0-9.-]/g, '');
    const apiKey = (process.env.NASDAQ_DATA_LINK_API_KEY || '').trim();
    if (apiKey) {
      try {
        const url = `https://data.nasdaq.com/api/v3/datatables/QUOTEMEDIA/PRICES.json?ticker=${encodeURIComponent(symbol)}&api_key=${encodeURIComponent(apiKey)}&qopts.per_page=1`;
        const resp = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (resp.ok) {
          const data = await resp.json();
          return res.json({ source: 'nasdaq-data-link-live', symbol, data });
        }
      } catch {
        // fall through to Yahoo Finance quote
      }
    }

    try {
      const yUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
      const yRes = await fetch(yUrl, {
        headers: { 'User-Agent': 'PSDLEF-Nasdaq-Interop/1.0' },
        signal: AbortSignal.timeout(5000),
      });
      if (yRes.ok) {
        const json: any = await yRes.json();
        const meta = json?.chart?.result?.[0]?.meta;
        if (meta && typeof meta.regularMarketPrice === 'number') {
          ledger.lastPrices[symbol] = meta.regularMarketPrice;
          saveLedger(ledger);
          return res.json({
            source: apiKey ? 'yahoo-finance-fallback' : 'yahoo-finance-live',
            symbol,
            price: meta.regularMarketPrice,
            previousClose: meta.chartPreviousClose ?? meta.previousClose ?? meta.regularMarketPrice,
            currency: meta.currency || 'USD',
            exchangeName: meta.exchangeName || 'NASDAQ',
            nbbo: computeLuldAndNbbo(meta.regularMarketPrice, resolveNasdaqSecurity(symbol).luldTier),
          });
        }
      }
    } catch {
      // fall back to last cached reference price
    }

    const sec = resolveNasdaqSecurity(symbol);
    const ref = ledger.lastPrices[symbol] ?? sec.refPrice;
    return res.json({
      source: 'cached-reference',
      symbol,
      price: ref,
      previousClose: ref,
      currency: 'USD',
      exchangeName: sec.mic,
      nbbo: computeLuldAndNbbo(ref, sec.luldTier),
    });
  });

  // Machine-readable contracts
  router.get('/contracts/proto', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(NASDAQ_PROTO_SPEC);
  });

  router.get('/contracts/graphql', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(NASDAQ_GRAPHQL_SDL);
  });

  router.get('/contracts/asyncapi.json', (_req: Request, res: Response) => {
    res.json(buildNasdaqAsyncApiSpec());
  });

  router.post('/webhooks/register', (req: Request, res: Response) => {
    const url = String(req.body?.url || '').trim();
    if (!isSafeHttpsUrl(url)) {
      return res.status(400).json({ error: 'Webhook URL must be a valid public HTTPS endpoint.' });
    }
    const events = Array.isArray(req.body?.events) ? req.body.events.map(String) : ['ouch.exec', 'drop.copy', 'trf.report', 'smarts.alert'];
    const sub: WebhookSub = {
      id: `WH-${Date.now()}`,
      url,
      events,
      createdAt: new Date().toISOString(),
    };
    ledger.webhooks.push(sub);
    saveLedger(ledger);
    res.status(201).json({
      subscriber: sub,
      signingHeader: 'X-Nasdaq-Interop-Signature-256',
      sampleHmac: hmacSign(JSON.stringify({ event: 'webhook.verify', id: sub.id })),
    });
  });

  // Full end-to-end automated Nasdaq interconnect cycle
  router.post('/orchestrate/run', (_req: Request, res: Response) => {
    const steps: string[] = [];
    const runId = `NSDQ-RUN-${Date.now()}`;

    const book = buildBookSnapshot(ledger, 'LEU', 'XNAS');
    steps.push(`GLIMPSE snapshot seq #${book.glimpseSequence} (NBBO $${book.nbboBid.toFixed(2)} × $${book.nbboAsk.toFixed(2)})`);

    const cross = solveCrossAuction({
      symbol: 'LEU',
      crossType: 'CLOSING',
      referencePrice: book.referencePrice,
      bids: book.bids.map((b) => ({ price: b.price, shares: b.shares })),
      asks: book.asks.map((a) => ({ price: a.price, shares: a.shares })),
    });
    steps.push(`NOII Closing Cross solved: ${cross.pairedShares} sh @ $${cross.clearingPrice.toFixed(2)}`);

    const ord = executeOrderLifecycle(ledger, {
      symbol: 'LEU',
      cusip: '15643U104',
      mic: 'XNAS',
      side: 'B',
      shares: 100,
      limitPrice: book.nbboAsk,
      strategy: 'SCAN',
    });
    steps.push(`OUCH 5.0 ${ord.order.orderToken} ${ord.order.status} (50B wire frame, CUSIP verified)`);
    if (ord.drop) steps.push(`DROP Copy 2.0 emitted: ${ord.drop.dropId}`);
    if (ord.trf) steps.push(`FINRA/Nasdaq TRF (ACT) 35=AE reported: ${ord.trf.reportId}`);
    steps.push(`CAT ROE events logged: ${ord.cat.length}`);

    const cns = buildCnsBatch(ledger);
    steps.push(`NSCC/DTCC CNS T+1 batch ${cns.batchId}: net cash $${cns.netCashUsd.toLocaleString()}`);

    const alerts = runSurveillanceChecks(ledger, ord.order);
    steps.push(`SMARTS surveillance scan complete: ${alerts.length} new alert(s)`);

    const merkleRoot = computeMerkleRoot(ledger.auditHashes);
    steps.push(`SHA3-512 Merkle seal: ${merkleRoot.slice(0, 20)}…`);

    const record = { runId, ts: new Date().toISOString(), merkleRoot, steps };
    ledger.runs.unshift(record);
    saveLedger(ledger);
    res.json(record);
  });

  return router;
}
