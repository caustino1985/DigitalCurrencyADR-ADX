import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  CENTURY_CHARTER,
  computeMerkleRoot,
  sha3_512Hex,
} from '../lib/enterpriseEngine.ts';
import {
  SECURITY_MASTER,
  SettlementPipelineItem,
  Holding13FInput,
  verifyCusip,
  buildFix44NewOrder,
  buildIso20022Pacs008,
  buildIso20022Sese023,
  buildSec13fXml,
  buildFederalStateFilings,
  buildOpenApiSpec,
} from '../lib/interopEngine.ts';

interface WebhookSubscriber {
  id: string;
  url: string;
  events: string[];
  createdAt: string;
}

interface OrchestrationRun {
  runId: string;
  ts: string;
  cusipsChecked: number;
  cusipsValid: number;
  ordersRouted: number;
  settlementsAdvanced: number;
  filingsGenerated: number;
  merkleRoot: string;
  steps: string[];
}

interface InteropLedger {
  settlements: SettlementPipelineItem[];
  webhooks: WebhookSubscriber[];
  runs: OrchestrationRun[];
  auditHashes: string[];
  seq: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const INTEROP_FILE = path.join(DATA_DIR, 'interop-ledger.json');
const EXCHANGE_FILE = path.join(DATA_DIR, 'live-exchange-ledger.json');

const STAGES: SettlementPipelineItem['stage'][] = [
  'VALIDATED',
  'ROUTED',
  'MATCHED',
  'DVP_PENDING',
  'FED_SETTLED',
];

function hmacSign(body: string): string {
  const secret = process.env.WEBHOOK_HMAC_SECRET || process.env.QR_SIGNING_SECRET || 'psdle-local-hmac-dev';
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

function nodeSha3(msg: string): string {
  try {
    return crypto.createHash('sha3-512').update(msg).digest('hex');
  } catch {
    return sha3_512Hex(msg);
  }
}

function loadInteropLedger(): InteropLedger {
  try {
    if (fs.existsSync(INTEROP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(INTEROP_FILE, 'utf-8'));
      if (parsed && Array.isArray(parsed.settlements)) return parsed;
    }
  } catch {
    // ignore corrupt cache
  }
  const fresh: InteropLedger = {
    settlements: [],
    webhooks: [],
    runs: [],
    auditHashes: [nodeSha3(`INTEROP_GENESIS|${CENTURY_CHARTER.id}`)],
    seq: 1,
  };
  saveInteropLedger(fresh);
  return fresh;
}

function saveInteropLedger(ledger: InteropLedger) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${INTEROP_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(ledger), 'utf-8');
    fs.renameSync(tmp, INTEROP_FILE);
  } catch (err) {
    console.warn('Could not persist interop ledger:', err);
  }
}

function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function readExchangeHoldingsFor13F(): Holding13FInput[] {
  const holdingsMap = new Map<string, Holding13FInput>();
  // Default baseline reference for LEU if no exchange positions exist yet
  try {
    if (fs.existsSync(EXCHANGE_FILE)) {
      const ex = JSON.parse(fs.readFileSync(EXCHANGE_FILE, 'utf-8'));
      const market = ex?.market || {};
      const accounts = Array.isArray(ex?.accounts) ? ex.accounts : [];
      for (const acc of accounts) {
        for (const [sym, pos] of Object.entries<any>(acc.positions || {})) {
          if (!pos?.shares || pos.shares <= 0) continue;
          const sec = SECURITY_MASTER.find((s) => s.symbol === sym);
          if (!sec) continue;
          const px = market[sym]?.price || 10;
          const existing = holdingsMap.get(sec.cusip);
          if (existing) {
            existing.shares += pos.shares;
            existing.valueUsd += pos.shares * px;
          } else {
            holdingsMap.set(sec.cusip, {
              issuer: sec.name,
              titleOfClass: sec.titleOfClass,
              cusip: sec.cusip,
              shares: pos.shares,
              valueUsd: pos.shares * px,
              discretion: 'SOLE',
            });
          }
        }
      }
    }
  } catch {
    // ignore read error
  }
  if (holdingsMap.size === 0) {
    const leu = SECURITY_MASTER[0];
    holdingsMap.set(leu.cusip, {
      issuer: leu.name,
      titleOfClass: leu.titleOfClass,
      cusip: leu.cusip,
      shares: 1000,
      valueUsd: 75190,
      discretion: 'SOLE',
    });
  }
  return Array.from(holdingsMap.values());
}

function computeSettlementDate(cycle: 'T+1' | 'T+2' | 'INSTANT_DVP'): string {
  const d = new Date();
  if (cycle === 'T+1') d.setUTCDate(d.getUTCDate() + 1);
  else if (cycle === 'T+2') d.setUTCDate(d.getUTCDate() + 2);
  return d.toISOString().slice(0, 10);
}

async function dispatchLunaThamesOrder(payload: Record<string, unknown>, idempotencyKey: string): Promise<{
  adapterStatus: SettlementPipelineItem['adapterStatus'];
  externalOrderId: string | null;
}> {
  const url = process.env.LUNA_THAMES_API_URL || '';
  const apiKey = process.env.LUNA_THAMES_API_KEY || '';
  if (!url || !apiKey || !isSafeHttpsUrl(url)) {
    return { adapterStatus: 'ADAPTER_READY_NO_CREDS', externalOrderId: null };
  }
  try {
    const body = JSON.stringify(payload);
    const sig = hmacSign(body);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(`${url.replace(/\/$/, '')}/v1/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'Idempotency-Key': idempotencyKey,
        'X-PSDLEF-Signature': sig,
      },
      body,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return { adapterStatus: 'ERROR', externalOrderId: null };
    }
    const data = (await resp.json()) as any;
    return {
      adapterStatus: 'LIVE_SENT',
      externalOrderId: String(data.orderId || data.id || `LT-${Date.now()}`),
    };
  } catch {
    return { adapterStatus: 'ERROR', externalOrderId: null };
  }
}

export function createInteropRouter(): Router {
  const router = Router();
  const ledger = loadInteropLedger();

  const routeOrderInternal = async (input: {
    symbol?: string;
    cusip?: string;
    side?: string;
    qty?: number;
    price?: number;
    ordType?: string;
    cycle?: string;
    accountId?: string;
    idempotencyKey?: string;
  }) => {
    const sym = String(input.symbol || 'LEU').toUpperCase();
    const sec = SECURITY_MASTER.find((s) => s.symbol === sym);
    const cusipToCheck = String(input.cusip || sec?.cusip || '').toUpperCase();
    const check = verifyCusip(cusipToCheck);
    if (!check.valid) {
      return { ok: false as const, status: 400, error: `CUSIP verification failed: ${check.reason}`, cusipCheck: check };
    }

    const idemKey = String(input.idempotencyKey || `IDEM-${Date.now()}-${ledger.seq}`);
    const existing = ledger.settlements.find((s) => s.idempotencyKey === idemKey);
    if (existing) {
      return { ok: true as const, deduplicated: true, item: existing, cusipCheck: check };
    }

    const qty = Math.floor(Number(input.qty) || 0);
    if (qty <= 0) {
      return { ok: false as const, status: 400, error: 'Order quantity must be a positive whole number.' };
    }
    const price = Number(input.price) > 0 ? Number(input.price) : 75.19;
    const side: 'BUY' | 'SELL' = String(input.side).toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
    const ordType: 'MARKET' | 'LIMIT' = String(input.ordType).toUpperCase() === 'LIMIT' ? 'LIMIT' : 'MARKET';
    const cycle: SettlementPipelineItem['cycle'] =
      input.cycle === 'T+1' || input.cycle === 'INSTANT_DVP' ? input.cycle : 'T+2';

    const orderId = `LT-ORD-${String(ledger.seq).padStart(5, '0')}`;
    const stlId = `FDW-${String(ledger.seq++).padStart(5, '0')}`;
    const notional = Number((qty * price).toFixed(2));
    const haircut = Number((notional * 0.02).toFixed(2));
    const settlementDate = computeSettlementDate(cycle);

    const fixMessage = buildFix44NewOrder({
      clOrdId: orderId,
      symbol: sym,
      cusip: check.normalized,
      side,
      qty,
      price,
      ordType,
      account: input.accountId || 'PSDLEF-CENTURY-TRUST',
    });

    const iso20022Pacs008 = buildIso20022Pacs008({
      msgId: stlId,
      endToEndId: orderId,
      amount: notional,
      debtorName: side === 'BUY' ? 'PSDLEF Sovereign Exchange Trust' : 'Luna Thames Counterparty',
      creditorName: side === 'BUY' ? 'Luna Thames Counterparty' : 'PSDLEF Sovereign Exchange Trust',
      cusip: check.normalized,
      settlementDate,
    });

    const iso20022Sese023 = buildIso20022Sese023({
      txId: stlId,
      cusip: check.normalized,
      isin: check.isin,
      qty,
      amount: notional,
      side,
      settlementDate,
    });

    const dispatchPayload = {
      orderId,
      symbol: sym,
      cusip: check.normalized,
      isin: check.isin,
      side,
      qty,
      price,
      ordType,
      settlementCycle: cycle,
      settlementDate,
      fixMessage,
    };

    const dispatch = await dispatchLunaThamesOrder(dispatchPayload, idemKey);
    const hmacSignature = hmacSign(JSON.stringify(dispatchPayload));
    const now = new Date().toISOString();

    const item: SettlementPipelineItem = {
      id: stlId,
      orderId,
      idempotencyKey: idemKey,
      venue: 'LUNA_THAMES',
      symbol: sym,
      cusip: check.normalized,
      isin: check.isin,
      side,
      qty,
      price,
      notional,
      haircut,
      cycle,
      stage: dispatch.adapterStatus === 'ERROR' ? 'REJECTED' : 'ROUTED',
      adapterStatus: dispatch.adapterStatus,
      externalOrderId: dispatch.externalOrderId,
      fixMessage,
      iso20022Pacs008,
      iso20022Sese023,
      hmacSignature,
      createdAt: now,
      updatedAt: now,
    };

    ledger.settlements.push(item);
    if (ledger.settlements.length > 200) ledger.settlements.shift();
    ledger.auditHashes.push(nodeSha3(`ROUTE|${item.id}|${item.cusip}|${item.notional}|${item.hmacSignature}`));
    saveInteropLedger(ledger);
    return { ok: true as const, deduplicated: false, item, cusipCheck: check };
  };

  router.get('/status', (_req: Request, res: Response) => {
    const lunaConfigured = Boolean(process.env.LUNA_THAMES_API_URL && process.env.LUNA_THAMES_API_KEY);
    const fedConfigured = Boolean(process.env.FED_SETTLEMENT_API_URL);
    const secAgentConfigured = Boolean(process.env.SEC_EDGAR_USER_AGENT);
    res.json({
      charterId: CENTURY_CHARTER.id,
      adapters: {
        lunaThames: {
          configured: lunaConfigured,
          mode: lunaConfigured ? 'LIVE_HTTPS' : 'ADAPTER_READY_NO_CREDS',
          envVars: ['LUNA_THAMES_API_URL', 'LUNA_THAMES_API_KEY'],
        },
        fedwire: {
          configured: fedConfigured,
          mode: fedConfigured ? 'LIVE_GATEWAY' : 'ISO_20022_PACKET_READY',
          envVars: ['FED_SETTLEMENT_API_URL'],
        },
        secEdgar: {
          configured: secAgentConfigured,
          mode: secAgentConfigured ? 'LIVE_PROXY' : 'DEFAULT_AGENT_PROXY',
          envVars: ['SEC_EDGAR_USER_AGENT'],
        },
      },
      counts: {
        settlements: ledger.settlements.length,
        pendingSettlements: ledger.settlements.filter((s) => s.stage !== 'FED_SETTLED' && s.stage !== 'REJECTED').length,
        settled: ledger.settlements.filter((s) => s.stage === 'FED_SETTLED').length,
        webhooks: ledger.webhooks.length,
        orchestrationRuns: ledger.runs.length,
      },
      merkleRoot: computeMerkleRoot(ledger.auditHashes),
      lastRun: ledger.runs[ledger.runs.length - 1] || null,
    });
  });

  router.get('/openapi.json', (_req: Request, res: Response) => {
    res.json(buildOpenApiSpec());
  });

  router.get('/securities', (_req: Request, res: Response) => {
    res.json({ securities: SECURITY_MASTER });
  });

  router.post('/cusip/verify', (req: Request, res: Response) => {
    const { cusip, cusips } = req.body || {};
    if (Array.isArray(cusips)) {
      res.json({ results: cusips.map((c) => verifyCusip(String(c))) });
      return;
    }
    const result = verifyCusip(String(cusip || ''));
    res.status(result.valid ? 200 : 400).json(result);
  });

  router.post('/orders/route', async (req: Request, res: Response) => {
    const result = await routeOrderInternal(req.body || {});
    if (!result.ok) {
      res.status(result.status).json({ error: result.error, cusipCheck: result.cusipCheck });
      return;
    }
    res.status(result.deduplicated ? 200 : 201).json(result);
  });

  router.post('/orders/basket', async (req: Request, res: Response) => {
    const legs = Array.isArray(req.body?.legs) ? req.body.legs : [];
    if (!legs.length || legs.length > 25) {
      res.status(400).json({ error: 'Provide between 1 and 25 basket order legs.' });
      return;
    }
    // Atomic CUSIP pre-validation across all legs
    for (const leg of legs) {
      const sym = String(leg.symbol || 'LEU').toUpperCase();
      const sec = SECURITY_MASTER.find((s) => s.symbol === sym);
      const check = verifyCusip(String(leg.cusip || sec?.cusip || ''));
      if (!check.valid) {
        res.status(400).json({ error: `Basket rejected — invalid CUSIP on ${sym}: ${check.reason}` });
        return;
      }
    }
    const routed = [];
    for (const leg of legs) {
      routed.push(await routeOrderInternal(leg));
    }
    res.status(201).json({ count: routed.length, results: routed });
  });

  router.post('/orders/:id/cancel-replace', (req: Request, res: Response) => {
    const item = ledger.settlements.find((s) => s.orderId === req.params.id || s.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Routed order not found.' });
      return;
    }
    if (item.stage === 'FED_SETTLED') {
      res.status(400).json({ error: 'Cannot cancel/replace an already Fed-settled instruction.' });
      return;
    }
    if (typeof req.body?.qty === 'number' && req.body.qty > 0) item.qty = Math.floor(req.body.qty);
    if (typeof req.body?.price === 'number' && req.body.price > 0) item.price = Number(req.body.price);
    item.notional = Number((item.qty * item.price).toFixed(2));
    item.haircut = Number((item.notional * 0.02).toFixed(2));
    item.updatedAt = new Date().toISOString();
    ledger.auditHashes.push(nodeSha3(`CANCEL_REPLACE|${item.id}|${item.qty}|${item.price}`));
    saveInteropLedger(ledger);
    res.json({ ok: true, item });
  });

  router.get('/settlements', (_req: Request, res: Response) => {
    res.json({
      settlements: ledger.settlements.slice().reverse(),
      merkleRoot: computeMerkleRoot(ledger.auditHashes),
    });
  });

  router.post('/settlements/:id/advance', (req: Request, res: Response) => {
    const item = ledger.settlements.find((s) => s.id === req.params.id || s.orderId === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Settlement instruction not found.' });
      return;
    }
    const idx = STAGES.indexOf(item.stage);
    if (idx >= 0 && idx < STAGES.length - 1) {
      item.stage = STAGES[idx + 1];
      item.updatedAt = new Date().toISOString();
      ledger.auditHashes.push(nodeSha3(`SETTLE_STAGE|${item.id}|${item.stage}|${item.updatedAt}`));
      saveInteropLedger(ledger);
    }
    res.json({ ok: true, item });
  });

  router.get('/filings/13f.xml', (_req: Request, res: Response) => {
    const holdings = readExchangeHoldingsFor13F();
    const { xml } = buildSec13fXml(holdings);
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="psdle-form-13f-information-table.xml"');
    res.send(xml);
  });

  router.get('/filings/packets', (_req: Request, res: Response) => {
    const holdings = readExchangeHoldingsFor13F();
    const sec13f = buildSec13fXml(holdings);
    const pendingSettlements = ledger.settlements.filter(
      (s) => s.stage !== 'FED_SETTLED' && s.stage !== 'REJECTED'
    ).length;
    const spendCap = CENTURY_CHARTER.principal * CENTURY_CHARTER.spendCeilingRate;
    const packets = buildFederalStateFilings({
      charterId: CENTURY_CHARTER.id,
      corpusPrincipal: CENTURY_CHARTER.principal,
      spendCap,
      sec13fValueThousands: sec13f.totalValueThousands,
      sec13fRows: sec13f.rowCount,
      pendingSettlements,
      merkleRoot: computeMerkleRoot(ledger.auditHashes),
    });
    res.json({
      generatedAt: new Date().toISOString(),
      holdings,
      sec13fSummary: {
        totalValueThousands: sec13f.totalValueThousands,
        rowCount: sec13f.rowCount,
      },
      packets,
    });
  });

  router.get('/sec/lookup/:cik', async (req: Request, res: Response) => {
    const cleanCik = String(req.params.cik || '').replace(/\D/g, '').padStart(10, '0');
    if (cleanCik.length !== 10 || cleanCik === '0000000000') {
      res.status(400).json({ error: 'Provide a valid numeric SEC CIK (e.g., 0001065059 for Centrus Energy).' });
      return;
    }
    try {
      const userAgent = process.env.SEC_EDGAR_USER_AGENT || 'PSDLEF-Trust-Audit/2.0 contact@psdle.org';
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const resp = await fetch(`https://data.sec.gov/submissions/CIK${cleanCik}.json`, {
        headers: { 'User-Agent': userAgent, Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!resp.ok) {
        res.status(resp.status).json({ error: `SEC EDGAR returned HTTP ${resp.status}.` });
        return;
      }
      const data = (await resp.json()) as any;
      const recent = data?.filings?.recent;
      const recentList = [];
      const len = Math.min(8, recent?.form?.length || 0);
      for (let i = 0; i < len; i++) {
        recentList.push({
          form: recent.form[i],
          filingDate: recent.filingDate[i],
          accessionNumber: recent.accessionNumber[i],
        });
      }
      res.json({
        cik: cleanCik,
        name: data.name,
        tickers: data.tickers || [],
        exchanges: data.exchanges || [],
        recentFilings: recentList,
      });
    } catch (err: any) {
      res.status(502).json({ error: err?.message || 'Unable to reach SEC EDGAR upstream.' });
    }
  });

  router.post('/webhooks/register', (req: Request, res: Response) => {
    const rawUrl = String(req.body?.url || '').trim();
    if (!isSafeHttpsUrl(rawUrl)) {
      res.status(400).json({ error: 'Webhook URL must be a valid public https:// endpoint.' });
      return;
    }
    const events = Array.isArray(req.body?.events) && req.body.events.length
      ? req.body.events.map(String)
      : ['order.routed', 'settlement.advanced', 'filing.generated'];
    const sub: WebhookSubscriber = {
      id: `WH-${String(ledger.webhooks.length + 1).padStart(3, '0')}`,
      url: rawUrl,
      events,
      createdAt: new Date().toISOString(),
    };
    ledger.webhooks.push(sub);
    saveInteropLedger(ledger);
    res.status(201).json({ subscriber: sub });
  });

  router.post('/orchestrate/run', async (_req: Request, res: Response) => {
    const steps: string[] = [];
    // 1. CUSIP verification across security master
    const checks = SECURITY_MASTER.map((s) => verifyCusip(s.cusip));
    const validCount = checks.filter((c) => c.valid).length;
    steps.push(`1. Verified ${validCount}/${checks.length} ANSI X9.6 CUSIPs in Security Master.`);

    // 2. Advance every open settlement instruction one stage
    let advanced = 0;
    for (const s of ledger.settlements) {
      const idx = STAGES.indexOf(s.stage);
      if (idx >= 0 && idx < STAGES.length - 1) {
        s.stage = STAGES[idx + 1];
        s.updatedAt = new Date().toISOString();
        advanced++;
      }
    }
    steps.push(`2. Advanced ${advanced} Fedwire DvP settlement instruction(s).`);

    // 3. Generate a sample automated rebalance leg only when explicitly none exist yet
    let routed = 0;
    if (ledger.settlements.length === 0) {
      const resRoute = await routeOrderInternal({
        symbol: 'LEU',
        cusip: '15643U104',
        side: 'BUY',
        qty: 10,
        price: 75.19,
        ordType: 'MARKET',
        cycle: 'T+1',
        accountId: 'PSDLEF-AUTO-TREASURY',
      });
      if (resRoute.ok) routed = 1;
    }
    steps.push(`3. Luna Thames routing pass complete (${routed} new instruction(s)).`);

    // 4. Build Federal/State/SEC 13F filing packets
    const holdings = readExchangeHoldingsFor13F();
    const sec13f = buildSec13fXml(holdings);
    const packets = buildFederalStateFilings({
      charterId: CENTURY_CHARTER.id,
      corpusPrincipal: CENTURY_CHARTER.principal,
      spendCap: CENTURY_CHARTER.principal * CENTURY_CHARTER.spendCeilingRate,
      sec13fValueThousands: sec13f.totalValueThousands,
      sec13fRows: sec13f.rowCount,
      pendingSettlements: ledger.settlements.filter((s) => s.stage !== 'FED_SETTLED').length,
      merkleRoot: computeMerkleRoot(ledger.auditHashes),
    });
    steps.push(`4. Compiled ${packets.length} Federal/State/SEC 13F filing packet(s) ($${sec13f.totalValueThousands.toLocaleString()}K).`);

    // 5. Seal orchestration run into SHA3-512 Merkle audit ledger
    const runId = `AUTO-${String(ledger.runs.length + 1).padStart(4, '0')}`;
    const hash = nodeSha3(`ORCH|${runId}|${validCount}|${advanced}|${packets.length}|${Date.now()}`);
    ledger.auditHashes.push(hash);
    const merkleRoot = computeMerkleRoot(ledger.auditHashes);
    steps.push(`5. Sealed orchestration digest into SHA3-512 Merkle root ${merkleRoot.slice(0, 20)}….`);

    const run: OrchestrationRun = {
      runId,
      ts: new Date().toISOString(),
      cusipsChecked: checks.length,
      cusipsValid: validCount,
      ordersRouted: routed,
      settlementsAdvanced: advanced,
      filingsGenerated: packets.length,
      merkleRoot,
      steps,
    };
    ledger.runs.push(run);
    if (ledger.runs.length > 50) ledger.runs.shift();
    saveInteropLedger(ledger);

    res.json({ run, packets, settlements: ledger.settlements.slice().reverse() });
  });

  return router;
}
