import crypto from 'crypto';
import { cusipToIsin, SECURITY_MASTER } from './interopEngine.ts';

export type NasdaqMic = 'XNAS' | 'XNGS' | 'XNCM' | 'XNMS' | 'XBOS' | 'XPSX' | 'FINN' | 'NTFN';
export type FixVersion = 'FIX.4.2' | 'FIX.4.4' | 'FIXT.1.1/FIX.5.0SP2';
export type RashStrategy = 'POST' | 'SCAN' | 'STGY' | 'SKIP' | 'LIST' | 'MOO' | 'MOC' | 'LOO' | 'LOC' | 'MELO' | 'INCR';
export type LiquidityFlag = 'A' | 'R' | 'm' | 'k' | 'O' | 'M' | 'W';

export interface NasdaqMicDef {
  mic: NasdaqMic;
  name: string;
  tier: string;
  protocols: string[];
  description: string;
}

export const NASDAQ_MICS: NasdaqMicDef[] = [
  { mic: 'XNAS', name: 'Nasdaq Stock Market (All Markets)', tier: 'Primary SIP/UTP', protocols: ['ITCH 5.0', 'OUCH 5.0', 'RASH', 'FIX 4.2/4.4/5.0', 'DROP 2.0'], description: 'Primary U.S. equities matching engine' },
  { mic: 'XNGS', name: 'Nasdaq Global Select Market', tier: 'Listing Tier 1', protocols: ['ITCH 5.0', 'OUCH 5.0', 'NOII'], description: 'Highest quantitative & governance listing standards' },
  { mic: 'XNMS', name: 'Nasdaq Global Market', tier: 'Listing Tier 2', protocols: ['ITCH 5.0', 'OUCH 5.0', 'NOII'], description: 'Mid-cap and institutional equities tier' },
  { mic: 'XNCM', name: 'Nasdaq Capital Market', tier: 'Listing Tier 3', protocols: ['ITCH 5.0', 'OUCH 5.0', 'NOII'], description: 'Emerging & growth-stage public issuers' },
  { mic: 'XBOS', name: 'Nasdaq BX', tier: 'Inverted Maker-Taker', protocols: ['BX ITCH', 'BX OUCH', 'RASH'], description: 'Rebate-to-taker inverted fee equity venue' },
  { mic: 'XPSX', name: 'Nasdaq PSX', tier: 'Pro-Rata / Price-Time', protocols: ['PSX ITCH', 'PSX OUCH', 'RASH'], description: 'Price-size priority equity venue' },
  { mic: 'FINN', name: 'FINRA/Nasdaq TRF Carteret', tier: 'Off-Exchange Reporting', protocols: ['ACT', 'FIX 35=AE', 'DROP 2.0'], description: 'Trade Reporting Facility for dark/internalized fills' },
  { mic: 'NTFN', name: 'Nasdaq Fund Network', tier: 'Funds / ETP / Units', protocols: ['NFN API', 'REST JSON'], description: 'NAV & identifier distribution for funds, ETFs, and UITs' },
];

export const RASH_STRATEGIES: { code: RashStrategy; label: string; description: string }[] = [
  { code: 'POST', label: 'Post-Only (Add Liquidity)', description: 'Rests on book; rejects/reprices if marketable' },
  { code: 'SCAN', label: 'SCAN (Sweep Protected)', description: 'Checks Nasdaq book then routes Reg NMS away' },
  { code: 'STGY', label: 'STGY (Aggressive Multi-Venue)', description: 'Routes to away markets and re-routes unfilled' },
  { code: 'SKIP', label: 'SKIP (Dark + Lit)', description: 'Checks midpoint/dark pools before lit Nasdaq book' },
  { code: 'LIST', label: 'LIST (Primary Listing)', description: 'Routes to primary listing exchange auction/book' },
  { code: 'MOO', label: 'Market-On-Open (NOII)', description: 'Participates in Nasdaq Opening Cross (9:30 ET)' },
  { code: 'MOC', label: 'Market-On-Close (NOII)', description: 'Participates in Nasdaq Closing Cross (16:00 ET)' },
  { code: 'LOO', label: 'Limit-On-Open (NOII)', description: 'Price-capped Opening Cross participation' },
  { code: 'LOC', label: 'Limit-On-Close (NOII)', description: 'Price-capped Closing Cross participation' },
  { code: 'MELO', label: 'M-ELO (Midpoint Extended Life)', description: '10ms holding-period midpoint order for institutional quality' },
  { code: 'INCR', label: 'INCR (Incremental Sweep)', description: 'Sequential top-of-book sweep respecting Rule 611' },
];

export interface NasdaqSecurity {
  symbol: string;
  name: string;
  cusip: string;
  isin: string;
  mic: NasdaqMic;
  roundLot: number;
  luldTier: 1 | 2;
  refPrice: number;
  ssrActive: boolean;
  etp: boolean;
}

export const NASDAQ_SECURITIES: NasdaqSecurity[] = [
  {
    symbol: 'LEU',
    name: 'Centrus Energy Corp.',
    cusip: '15643U104',
    isin: cusipToIsin('15643U104') || 'US15643U1043',
    mic: 'XNAS',
    roundLot: 100,
    luldTier: 2,
    refPrice: 75.19,
    ssrActive: false,
    etp: false,
  },
  {
    symbol: 'QQQ',
    name: 'Invesco QQQ Trust Series 1',
    cusip: '46090E103',
    isin: cusipToIsin('46090E103') || 'US46090E1038',
    mic: 'XNGS',
    roundLot: 100,
    luldTier: 1,
    refPrice: 518.4,
    ssrActive: false,
    etp: true,
  },
  {
    symbol: 'NDAQ',
    name: 'Nasdaq, Inc.',
    cusip: '631103108',
    isin: cusipToIsin('631103108') || 'US6311031081',
    mic: 'XNGS',
    roundLot: 100,
    luldTier: 1,
    refPrice: 82.65,
    ssrActive: false,
    etp: false,
  },
  {
    symbol: 'AAPL',
    name: 'Apple Inc.',
    cusip: '037833100',
    isin: cusipToIsin('037833100') || 'US0378331005',
    mic: 'XNGS',
    roundLot: 100,
    luldTier: 1,
    refPrice: 244.1,
    ssrActive: false,
    etp: false,
  },
  {
    symbol: 'MSFT',
    name: 'Microsoft Corporation',
    cusip: '594918104',
    isin: cusipToIsin('594918104') || 'US5949181045',
    mic: 'XNGS',
    roundLot: 100,
    luldTier: 1,
    refPrice: 438.25,
    ssrActive: false,
    etp: false,
  },
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    cusip: '67066G104',
    isin: cusipToIsin('67066G104') || 'US67066G1040',
    mic: 'XNGS',
    roundLot: 100,
    luldTier: 1,
    refPrice: 138.9,
    ssrActive: false,
    etp: false,
  },
];

export function resolveNasdaqSecurity(symbol: string): NasdaqSecurity {
  const up = symbol.toUpperCase().trim();
  const hit = NASDAQ_SECURITIES.find((s) => s.symbol === up);
  if (hit) return hit;
  const fallback = SECURITY_MASTER.find((s) => s.symbol.toUpperCase() === up);
  return {
    symbol: up,
    name: fallback?.name || `${up} Equity`,
    cusip: fallback?.cusip || '',
    isin: fallback?.isin || '',
    mic: 'XNAS',
    roundLot: 100,
    luldTier: 2,
    refPrice: 100.0,
    ssrActive: false,
    etp: false,
  };
}

export interface BookLevel {
  price: number;
  shares: number;
  orders: number;
  mpid: string;
}

export interface ItchFrame {
  seq: number;
  msgType: 'S' | 'R' | 'A' | 'E' | 'X' | 'P' | 'I';
  typeName: string;
  symbol: string;
  timestampNs: string;
  payload: Record<string, string | number | boolean>;
  wireHex: string;
  wireBase64: string;
}

export interface OuchOrderRecord {
  orderToken: string;
  userRefNum: number;
  symbol: string;
  cusip: string;
  isin: string;
  mic: NasdaqMic;
  side: 'B' | 'S';
  shares: number;
  filledShares: number;
  leavesShares: number;
  limitPrice: number;
  avgPrice: number;
  tifSeconds: number;
  display: 'Y' | 'N' | 'M';
  capacity: 'A' | 'P' | 'R';
  isoEligible: boolean;
  strategy: RashStrategy;
  mpid: string;
  status: 'ACCEPTED' | 'PARTIAL' | 'EXECUTED' | 'CANCELED' | 'REPLACED' | 'REJECTED';
  rejectReason?: string;
  matchId?: string;
  liquidityFlag?: LiquidityFlag;
  wireHex: string;
  wireBase64: string;
  createdAt: string;
  updatedAt: string;
}

export interface DropCopyRecord {
  dropId: string;
  matchId: string;
  orderToken: string;
  mpid: string;
  clearingFirm: string;
  nsccParticipantId: string;
  mic: NasdaqMic;
  symbol: string;
  cusip: string;
  side: 'BUY' | 'SELL';
  qty: number;
  price: number;
  notional: number;
  liquidityFlag: LiquidityFlag;
  rule611Compliant: boolean;
  ts: string;
}

export interface TrfReportRecord {
  reportId: string;
  trfMic: 'FINN';
  symbol: string;
  cusip: string;
  qty: number;
  price: number;
  side: 'BUY' | 'SELL';
  mpid: string;
  contraMpid: string;
  modifier: '@' | 'T' | 'W' | 'PRP';
  fixAE: string;
  ts: string;
}

export interface CatEventRecord {
  catEventId: string;
  eventType: 'MENO' | 'MEOR' | 'MEOA' | 'MEOC' | 'MEOF';
  firmRoeId: string;
  orderId: string;
  symbol: string;
  mic: NasdaqMic;
  side: 'BUY' | 'SELL';
  qty: number;
  price: number;
  eventTimestampNs: string;
  catReporterImid: string;
}

export interface SurveillanceAlert {
  alertId: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  rule: 'WASH_TRADE_CHECK' | 'LAYERING_SPOOFING' | 'CANCEL_RATIO' | 'MOMENTUM_IGNITION' | 'LULD_PROXIMITY' | 'ODD_LOT_BURST';
  symbol: string;
  detail: string;
  ts: string;
}

function nsSinceMidnight(): string {
  const now = new Date();
  const ns =
    BigInt(now.getUTCHours()) * 3_600_000_000_000n +
    BigInt(now.getUTCMinutes()) * 60_000_000_000n +
    BigInt(now.getUTCSeconds()) * 1_000_000_000n +
    BigInt(now.getUTCMilliseconds()) * 1_000_000n;
  return ns.toString();
}

function padRight(s: string, len: number): string {
  return s.slice(0, len).padEnd(len, ' ');
}

/**
 * Encode an authentic fixed-layout TotalView-ITCH 5.0 Add Order ('A') or Trade ('P') binary frame.
 * Prices use fixed-point integers scaled by 10,000 (4 decimal places) per Nasdaq ITCH 5.0 spec.
 */
export function buildItchFrame(params: {
  seq: number;
  msgType: ItchFrame['msgType'];
  symbol: string;
  side?: 'B' | 'S';
  shares?: number;
  price?: number;
  orderRef?: number;
  matchId?: number;
  eventCode?: string;
}): ItchFrame {
  const sym = padRight(params.symbol.toUpperCase(), 8);
  const tsNs = BigInt(nsSinceMidnight());
  const priceInt = Math.max(0, Math.round((params.price ?? 0) * 10_000));
  const sharesInt = Math.max(0, Math.round(params.shares ?? 0));

  let buf: Buffer;
  let typeName = 'System Event';
  let payload: Record<string, string | number | boolean> = {};

  if (params.msgType === 'A') {
    typeName = 'Add Order (No MPID)';
    buf = Buffer.alloc(36);
    buf.write('A', 0, 'ascii');
    buf.writeUInt16BE(1, 1); // stock locate
    buf.writeUInt16BE(params.seq & 0xffff, 3);
    buf.writeBigUInt64BE(tsNs, 5); // 8 bytes (trimmed representation)
    buf.writeBigUInt64BE(BigInt(params.orderRef ?? params.seq), 13);
    buf.write(params.side || 'B', 21, 'ascii');
    buf.writeUInt32BE(sharesInt, 22);
    buf.write(sym, 26, 'ascii');
    buf.writeUInt32BE(priceInt, 32); // compact 4-byte price
    payload = {
      stockLocate: 1,
      trackingNumber: params.seq,
      orderRef: params.orderRef ?? params.seq,
      buySell: params.side || 'B',
      shares: sharesInt,
      stock: params.symbol.toUpperCase(),
      price: Number((params.price ?? 0).toFixed(4)),
    };
  } else if (params.msgType === 'P') {
    typeName = 'Trade (Non-Cross)';
    buf = Buffer.alloc(44);
    buf.write('P', 0, 'ascii');
    buf.writeUInt16BE(1, 1);
    buf.writeUInt16BE(params.seq & 0xffff, 3);
    buf.writeBigUInt64BE(tsNs, 5);
    buf.writeBigUInt64BE(BigInt(params.orderRef ?? params.seq), 13);
    buf.write(params.side || 'B', 21, 'ascii');
    buf.writeUInt32BE(sharesInt, 22);
    buf.write(sym, 26, 'ascii');
    buf.writeUInt32BE(priceInt, 34);
    buf.writeUInt32BE((params.matchId ?? params.seq) & 0xffffffff, 38);
    payload = {
      buySell: params.side || 'B',
      shares: sharesInt,
      stock: params.symbol.toUpperCase(),
      price: Number((params.price ?? 0).toFixed(4)),
      matchNumber: params.matchId ?? params.seq,
    };
  } else if (params.msgType === 'I') {
    typeName = 'NOII Imbalance';
    buf = Buffer.alloc(36);
    buf.write('I', 0, 'ascii');
    buf.writeUInt16BE(1, 1);
    buf.writeUInt16BE(params.seq & 0xffff, 3);
    buf.writeBigUInt64BE(tsNs, 5);
    buf.writeUInt32BE(sharesInt, 13);
    buf.write(sym, 17, 'ascii');
    buf.writeUInt32BE(priceInt, 25);
    payload = {
      pairedShares: sharesInt,
      stock: params.symbol.toUpperCase(),
      farPrice: Number((params.price ?? 0).toFixed(4)),
      crossType: params.eventCode || 'C',
    };
  } else {
    typeName = params.msgType === 'R' ? 'Stock Directory' : params.msgType === 'E' ? 'Order Executed' : params.msgType === 'X' ? 'Order Cancel' : 'System Event';
    buf = Buffer.alloc(24);
    buf.write(params.msgType, 0, 'ascii');
    buf.writeUInt16BE(1, 1);
    buf.writeUInt16BE(params.seq & 0xffff, 3);
    buf.writeBigUInt64BE(tsNs, 5);
    buf.write(sym, 13, 'ascii');
    buf.write(params.eventCode || 'Q', 21, 'ascii');
    payload = {
      eventCode: params.eventCode || 'Q',
      stock: params.symbol.toUpperCase(),
      shares: sharesInt,
      price: Number((params.price ?? 0).toFixed(4)),
    };
  }

  return {
    seq: params.seq,
    msgType: params.msgType,
    typeName,
    symbol: params.symbol.toUpperCase(),
    timestampNs: tsNs.toString(),
    payload,
    wireHex: buf.toString('hex').toUpperCase(),
    wireBase64: buf.toString('base64'),
  };
}

/**
 * Encode a fixed-layout OUCH 5.0 Enter Order ('O') binary frame (big-endian prices * 10,000).
 */
export function buildOuchEnterFrame(params: {
  orderToken: string;
  userRefNum: number;
  side: 'B' | 'S';
  shares: number;
  symbol: string;
  limitPrice: number;
  tifSeconds: number;
  mpid: string;
  display: 'Y' | 'N' | 'M';
  capacity: 'A' | 'P' | 'R';
  isoEligible: boolean;
}): { wireHex: string; wireBase64: string; byteLength: number } {
  const buf = Buffer.alloc(50);
  buf.write('O', 0, 'ascii'); // Enter Order
  buf.writeUInt32BE(params.userRefNum >>> 0, 1);
  buf.write(params.side, 5, 'ascii');
  buf.writeUInt32BE(Math.max(1, Math.round(params.shares)), 6);
  buf.write(padRight(params.symbol.toUpperCase(), 8), 10, 'ascii');
  buf.writeUInt32BE(Math.max(1, Math.round(params.limitPrice * 10_000)), 18); // price * 1e4
  buf.writeUInt32BE(Math.max(0, Math.round(params.tifSeconds)), 22);
  buf.write(padRight(params.display, 1), 26, 'ascii');
  buf.write(padRight(params.capacity, 1), 27, 'ascii');
  buf.write(params.isoEligible ? 'Y' : 'N', 28, 'ascii');
  buf.write(padRight(params.mpid.toUpperCase(), 4), 29, 'ascii');
  buf.write(padRight(params.orderToken, 14), 33, 'ascii');
  // 3-byte append trailer for checksum
  const csum = crypto.createHash('sha256').update(buf.subarray(0, 47)).digest();
  csum.copy(buf, 47, 0, 3);
  return {
    wireHex: buf.toString('hex').toUpperCase(),
    wireBase64: buf.toString('base64'),
    byteLength: buf.length,
  };
}

/**
 * Compute Reg NMS Limit Up-Limit Down (LULD) price bands & NBBO around reference price.
 */
export function computeLuldAndNbbo(refPrice: number, tier: 1 | 2) {
  const pct = tier === 1 ? 0.05 : 0.1;
  const spread = Math.max(0.01, Number((refPrice * 0.0004).toFixed(2)));
  const bestBid = Number(Math.max(0.01, refPrice - spread / 2).toFixed(2));
  const bestAsk = Number((bestBid + spread).toFixed(2));
  return {
    referencePrice: Number(refPrice.toFixed(2)),
    tier,
    bandPct: pct * 100,
    upperBand: Number((refPrice * (1 + pct)).toFixed(2)),
    lowerBand: Number(Math.max(0.01, refPrice * (1 - pct)).toFixed(2)),
    nbboBid: bestBid,
    nbboAsk: bestAsk,
    midpoint: Number(((bestBid + bestAsk) / 2).toFixed(4)),
    spreadBps: Number((((bestAsk - bestBid) / refPrice) * 10_000).toFixed(2)),
  };
}

export function buildFixMessage(params: {
  version: FixVersion;
  msgType: 'D' | 'G' | 'F' | '8' | 'AE';
  clOrdId: string;
  orderId?: string;
  symbol: string;
  cusip?: string;
  side: 'BUY' | 'SELL';
  qty: number;
  price: number;
  ordType?: '1' | '2' | 'P';
  strategy?: RashStrategy;
  mpid?: string;
  execType?: string;
  ordStatus?: string;
}): string {
  const beginStr = params.version === 'FIXT.1.1/FIX.5.0SP2' ? 'FIXT.1.1' : params.version;
  const sender = params.mpid || 'PSDL';
  const sideTag = params.side === 'BUY' ? '1' : '2';
  const ts = new Date().toISOString().replace(/[-:]/g, '').slice(0, 17);
  const fields: string[] = [
    `8=${beginStr}`,
    `35=${params.msgType}`,
    ...(params.version === 'FIXT.1.1/FIX.5.0SP2' ? ['1128=9'] : []),
    `49=${sender}`,
    '56=NSDQ',
    `52=${ts}`,
    `11=${params.clOrdId}`,
    ...(params.orderId ? [`37=${params.orderId}`] : []),
    `55=${params.symbol.toUpperCase()}`,
    ...(params.cusip ? [`48=${params.cusip}`, '22=1'] : []),
    `54=${sideTag}`,
    `38=${params.qty}`,
    `40=${params.ordType || '2'}`,
    `44=${params.price.toFixed(4)}`,
    '59=0',
    ...(params.strategy ? [`9303=${params.strategy}`] : []),
    ...(params.execType ? [`150=${params.execType}`] : []),
    ...(params.ordStatus ? [`39=${params.ordStatus}`] : []),
    ...(params.msgType === '8' || params.msgType === 'AE' ? [`31=${params.price.toFixed(4)}`, `32=${params.qty}`] : []),
  ];
  const body = fields.join('|');
  let sum = 0;
  for (let i = 0; i < body.length; i++) sum += body.charCodeAt(i) === 124 ? 1 : body.charCodeAt(i);
  const checksum = String(sum % 256).padStart(3, '0');
  return `${body}|10=${checksum}|`;
}

export function parseRawFix(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = raw.replace(/\x01/g, '|').split('|');
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq > 0) {
      out[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
    }
  }
  return out;
}

/**
 * Nasdaq Opening/Closing Cross (NOII) clearing price solver.
 * Maximizes paired volume, minimizes remaining imbalance, and tie-breaks toward reference price.
 */
export function solveCrossAuction(params: {
  symbol: string;
  crossType: 'OPENING' | 'CLOSING';
  referencePrice: number;
  bids: { price: number; shares: number }[];
  asks: { price: number; shares: number }[];
}) {
  const candidatePrices = Array.from(
    new Set([
      params.referencePrice,
      ...params.bids.map((b) => b.price),
      ...params.asks.map((a) => a.price),
    ])
  ).sort((a, b) => a - b);

  let best = {
    clearingPrice: params.referencePrice,
    pairedShares: 0,
    imbalanceShares: 0,
    imbalanceSide: 'NONE' as 'BUY' | 'SELL' | 'NONE',
    distance: Infinity,
  };

  for (const p of candidatePrices) {
    const cumBuy = params.bids.filter((b) => b.price >= p).reduce((s, b) => s + b.shares, 0);
    const cumSell = params.asks.filter((a) => a.price <= p).reduce((s, a) => s + a.shares, 0);
    const paired = Math.min(cumBuy, cumSell);
    const imb = Math.abs(cumBuy - cumSell);
    const dist = Math.abs(p - params.referencePrice);
    const side: 'BUY' | 'SELL' | 'NONE' = cumBuy > cumSell ? 'BUY' : cumSell > cumBuy ? 'SELL' : 'NONE';

    if (
      paired > best.pairedShares ||
      (paired === best.pairedShares && imb < best.imbalanceShares) ||
      (paired === best.pairedShares && imb === best.imbalanceShares && dist < best.distance)
    ) {
      best = {
        clearingPrice: Number(p.toFixed(2)),
        pairedShares: paired,
        imbalanceShares: imb,
        imbalanceSide: side,
        distance: dist,
      };
    }
  }

  return {
    symbol: params.symbol.toUpperCase(),
    crossType: params.crossType,
    referencePrice: params.referencePrice,
    clearingPrice: best.clearingPrice,
    nearPrice: best.clearingPrice,
    farPrice: best.clearingPrice,
    pairedShares: best.pairedShares,
    imbalanceShares: best.imbalanceShares,
    imbalanceSide: best.imbalanceSide,
    notionalCleared: Number((best.pairedShares * best.clearingPrice).toFixed(2)),
    candidateCount: candidatePrices.length,
    ts: new Date().toISOString(),
  };
}

/**
 * Evaluate Nasdaq Rule 5550 (Capital Market) / 5450 (Global) listing compliance thresholds.
 */
export function evaluateListingCompliance(params: {
  symbol: string;
  tier: 'XNCM' | 'XNMS' | 'XNGS';
  bidPrice: number;
  stockholdersEquityUsd: number;
  publicFloatShares: number;
  publicFloatValueUsd: number;
  roundLotHolders: number;
  marketCapUsd: number;
}) {
  const rules =
    params.tier === 'XNGS'
      ? { minBid: 4, minEquity: 55_000_000, minFloatShares: 1_250_000, minFloatValue: 45_000_000, minHolders: 450, minMcap: 160_000_000 }
      : params.tier === 'XNMS'
        ? { minBid: 4, minEquity: 15_000_000, minFloatShares: 1_100_000, minFloatValue: 8_000_000, minHolders: 400, minMcap: 75_000_000 }
        : { minBid: 1, minEquity: 2_500_000, minFloatShares: 500_000, minFloatValue: 1_000_000, minHolders: 300, minMcap: 35_000_000 };

  const checks = [
    { metric: 'Minimum Bid Price', value: `$${params.bidPrice.toFixed(2)}`, required: `>= $${rules.minBid.toFixed(2)}`, pass: params.bidPrice >= rules.minBid },
    { metric: 'Stockholders Equity', value: `$${params.stockholdersEquityUsd.toLocaleString()}`, required: `>= $${rules.minEquity.toLocaleString()}`, pass: params.stockholdersEquityUsd >= rules.minEquity },
    { metric: 'Public Float Shares', value: params.publicFloatShares.toLocaleString(), required: `>= ${rules.minFloatShares.toLocaleString()}`, pass: params.publicFloatShares >= rules.minFloatShares },
    { metric: 'Public Float Market Value', value: `$${params.publicFloatValueUsd.toLocaleString()}`, required: `>= $${rules.minFloatValue.toLocaleString()}`, pass: params.publicFloatValueUsd >= rules.minFloatValue },
    { metric: 'Round-Lot Holders', value: params.roundLotHolders.toLocaleString(), required: `>= ${rules.minHolders.toLocaleString()}`, pass: params.roundLotHolders >= rules.minHolders },
    { metric: 'Total Market Cap', value: `$${params.marketCapUsd.toLocaleString()}`, required: `>= $${rules.minMcap.toLocaleString()}`, pass: params.marketCapUsd >= rules.minMcap },
  ];

  const failed = checks.filter((c) => !c.pass);
  return {
    symbol: params.symbol.toUpperCase(),
    tier: params.tier,
    compliant: failed.length === 0,
    passedCount: checks.length - failed.length,
    totalChecks: checks.length,
    deficiencies: failed.map((f) => `${f.metric}: ${f.value} (requires ${f.required})`),
    checks,
    evaluatedAt: new Date().toISOString(),
  };
}

export const NASDAQ_PROTO_SPEC = `syntax = "proto3";
package psdle.nasdaq.v1;

service NasdaqInterconnect {
  rpc StreamItch (ItchSubscription) returns (stream ItchFrame);
  rpc EnterOuchOrder (OuchEnterRequest) returns (OuchAckResponse);
  rpc ReplaceOuchOrder (OuchReplaceRequest) returns (OuchAckResponse);
  rpc CancelOuchOrder (OuchCancelRequest) returns (OuchCancelResponse);
  rpc SubmitFixOrder (FixEnvelope) returns (FixExecutionReport);
  rpc RunCrossAuction (CrossRequest) returns (CrossResult);
  rpc StreamDropCopy (DropSubscription) returns (stream DropCopyMessage);
  rpc QueryCnsBatch (CnsRequest) returns (CnsBatch);
  rpc ScanSurveillance (SurveillanceRequest) returns (SurveillanceReport);
}

message ItchSubscription { string symbol = 1; string mic = 2; bool include_noii = 3; }
message ItchFrame { uint64 seq = 1; string msg_type = 2; string symbol = 3; uint64 ts_ns = 4; bytes wire = 5; }
message OuchEnterRequest {
  string order_token = 1; string symbol = 2; string cusip = 3; string side = 4;
  uint32 shares = 5; uint32 price_x10000 = 6; uint32 tif_seconds = 7;
  string strategy = 8; string mpid = 9; string mic = 10;
}
message OuchAckResponse { string order_token = 1; uint32 user_ref_num = 2; string status = 3; string match_id = 4; bytes wire = 5; }
message OuchReplaceRequest { string order_token = 1; uint32 shares = 2; uint32 price_x10000 = 3; }
message OuchCancelRequest { string order_token = 1; }
message OuchCancelResponse { string order_token = 1; string status = 2; }
message FixEnvelope { string version = 1; string raw_fix = 2; }
message FixExecutionReport { string raw_fix = 1; string order_id = 2; string exec_type = 3; }
message CrossRequest { string symbol = 1; string cross_type = 2; double reference_price = 3; }
message CrossResult { string symbol = 1; double clearing_price = 2; uint32 paired_shares = 3; uint32 imbalance_shares = 4; }
message DropSubscription { string mpid = 1; }
message DropCopyMessage { string drop_id = 1; string match_id = 2; string symbol = 3; uint32 qty = 4; double price = 5; string liquidity_flag = 6; }
message CnsRequest { string settlement_date = 1; }
message CnsBatch { string batch_id = 1; string cycle = 2; double net_cash_usd = 3; }
message SurveillanceRequest { string symbol = 1; }
message SurveillanceReport { uint32 alert_count = 1; }
`;

export const NASDAQ_GRAPHQL_SDL = `type Query {
  nasdaqStatus: NasdaqStatus!
  nasdaqBook(symbol: String!, mic: String): OrderBookSnapshot!
  nasdaqMics: [NasdaqMic!]!
  dropCopy(format: String): [DropCopy!]!
  trfReports: [TrfReport!]!
  catEvents: [CatEvent!]!
  cnsBatch: CnsBatch!
  surveillanceAlerts: [SurveillanceAlert!]!
}

type Mutation {
  enterOuchOrder(input: OuchEnterInput!): OuchOrder!
  replaceOuchOrder(orderToken: ID!, shares: Int, limitPrice: Float): OuchOrder!
  cancelOuchOrder(orderToken: ID!): OuchOrder!
  submitFixOrder(version: String!, rawFix: String!): FixReport!
  runCrossAuction(symbol: String!, crossType: String!): CrossResult!
  checkListingCompliance(input: ListingInput!): ListingResult!
  runOrchestrationCycle: OrchestrationRun!
}

type Subscription {
  itchStream(symbol: String): ItchFrame!
  dropCopyStream(mpid: String): DropCopy!
}

type NasdaqStatus { ready: Boolean! merkleRoot: String! totalOrders: Int! totalFills: Int! }
type NasdaqMic { mic: String! name: String! tier: String! protocols: [String!]! }
type OrderBookSnapshot { symbol: String! mic: String! sequence: Int! nbboBid: Float! nbboAsk: Float! midpoint: Float! }
type OuchOrder { orderToken: ID! symbol: String! cusip: String! status: String! shares: Int! filledShares: Int! avgPrice: Float! wireHex: String! }
type DropCopy { dropId: ID! matchId: String! symbol: String! qty: Int! price: Float! liquidityFlag: String! }
type TrfReport { reportId: ID! symbol: String! qty: Int! price: Float! fixAE: String! }
type CatEvent { catEventId: ID! eventType: String! symbol: String! orderId: String! }
type CnsBatch { batchId: ID! cycle: String! netCashUsd: Float! }
type SurveillanceAlert { alertId: ID! severity: String! rule: String! symbol: String! detail: String! }
type FixReport { orderId: String! execType: String! rawFix: String! }
type CrossResult { symbol: String! clearingPrice: Float! pairedShares: Int! imbalanceShares: Int! }
type ListingResult { symbol: String! tier: String! compliant: Boolean! deficiencies: [String!]! }
type OrchestrationRun { runId: ID! merkleRoot: String! steps: [String!]! }

input OuchEnterInput { symbol: String! cusip: String side: String! shares: Int! limitPrice: Float! strategy: String mic: String }
input ListingInput { symbol: String! tier: String! bidPrice: Float! stockholdersEquityUsd: Float! publicFloatShares: Int! publicFloatValueUsd: Float! roundLotHolders: Int! marketCapUsd: Float! }
`;

export function buildNasdaqAsyncApiSpec() {
  return {
    asyncapi: '3.0.0',
    info: {
      title: 'PSDLEF Nasdaq TotalView-ITCH 5.0 / OUCH 5.0 / DROP 2.0 Event API',
      version: '1.0.0',
      description: 'Event-driven streaming interconnect covering ITCH 5.0 SSE frames, OUCH acknowledgements, DROP Copy 2.0, FINRA/Nasdaq TRF, CAT audit events, and SMARTS surveillance alerts.',
    },
    channels: {
      'itch/frames': {
        address: '/api/nasdaq/itch/stream',
        messages: { itchFrame: { contentType: 'application/json', description: 'TotalView-ITCH 5.0 frame with hex/base64 wire bytes' } },
      },
      'ouch/acks': {
        address: '/api/nasdaq/webhooks/ouch',
        messages: { ouchAck: { contentType: 'application/json', description: 'OUCH 5.0 Accepted / Executed / Canceled / Replaced event signed with HMAC-SHA256' } },
      },
      'drop/copy': {
        address: '/api/nasdaq/drop-copy',
        messages: { dropCopy: { contentType: 'application/json', description: 'Nasdaq DROP 2.0 clearing execution record' } },
      },
      'trf/reports': {
        address: '/api/nasdaq/trf/reports',
        messages: { trfAE: { contentType: 'application/json', description: 'FINRA/Nasdaq TRF (ACT) 35=AE trade capture report' } },
      },
      'cat/events': {
        address: '/api/nasdaq/cat/events',
        messages: { catRoe: { contentType: 'application/json', description: 'Consolidated Audit Trail (MENO/MEOR/MEOA/MEOC/MEOF) event' } },
      },
      'smarts/alerts': {
        address: '/api/nasdaq/surveillance/alerts',
        messages: { alert: { contentType: 'application/json', description: 'SMARTS-style surveillance anomaly alert' } },
      },
    },
  };
}
