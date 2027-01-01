import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { computeMerkleRoot, sha3_512Hex } from '../lib/enterpriseEngine.ts';

export type CardStatus = 'PENDING_ACTIVATION' | 'ACTIVE' | 'FROZEN' | 'CANCELLED' | 'LOST_STOLEN';
export type CardForm = 'VIRTUAL' | 'PHYSICAL';
export type CardNetwork = 'VISA_DEBIT' | 'MASTERCARD_DEBIT';

export interface CardSpendControls {
  perTxLimit: number;
  dailyLimit: number;
  monthlyLimit: number;
  atmEnabled: boolean;
  onlineEnabled: boolean;
  internationalEnabled: boolean;
  contactlessEnabled: boolean;
  blockedMccs: string[];
}

export interface BancorpDebitCard {
  id: string;
  token: string;
  accountId: string;
  holderName: string;
  programId: string;
  network: CardNetwork;
  form: CardForm;
  bin: string;
  last4: string;
  expiry: string;
  status: CardStatus;
  balance: number;
  spentToday: number;
  spentMonth: number;
  kycVerified: boolean;
  pinConfigured: boolean;
  pinHash?: string;
  accessibility: {
    tactileNotch: boolean;
    largePrint: boolean;
    voiceActivation: boolean;
  };
  shippingStatus: 'NOT_APPLICABLE' | 'QUEUED' | 'PRINTED' | 'MAILED' | 'DELIVERED';
  walletTokens: { wallet: 'GOOGLE_WALLET' | 'APPLE_PAY'; tokenRef: string; status: 'ACTIVE' | 'SUSPENDED'; provisionedAt: string }[];
  controls: CardSpendControls;
  adapterStatus: 'LIVE_SENT' | 'ADAPTER_READY_NO_CREDS' | 'ERROR';
  externalCardId: string | null;
  replacedFromCardId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DebitTransaction {
  id: string;
  cardId: string;
  last4: string;
  type: 'FUNDING' | 'AUTHORIZATION' | 'REVERSAL' | 'REPLACEMENT_TRANSFER';
  merchant: string;
  mcc: string;
  channel: 'POS' | 'ONLINE' | 'ATM' | 'INTERNATIONAL' | 'ACH_SWEEP';
  amount: number;
  isoCode: string;
  decision: 'APPROVED' | 'DECLINED';
  reason: string;
  ts: string;
}

interface BancorpLedger {
  cards: BancorpDebitCard[];
  transactions: DebitTransaction[];
  auditHashes: string[];
  webhookEvents: { id: string; type: string; verified: boolean; ts: string }[];
  seq: number;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const BANCORP_FILE = path.join(DATA_DIR, 'bancorp-debit-ledger.json');

function nodeSha3(msg: string): string {
  try {
    return crypto.createHash('sha3-512').update(msg).digest('hex');
  } catch {
    return sha3_512Hex(msg);
  }
}

function hmacSign(body: string): string {
  const secret = process.env.BANCORP_WEBHOOK_SECRET || process.env.QR_SIGNING_SECRET || 'psdle-bancorp-dev-hmac';
  return crypto.createHmac('sha256', secret).update(body).digest('hex');
}

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function sanitizeCard(card: BancorpDebitCard) {
  const { pinHash: _removed, ...safe } = card;
  return safe;
}

function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const h = u.hostname.toLowerCase();
    return !(h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.startsWith('10.') || h.startsWith('192.168.'));
  } catch {
    return false;
  }
}

function loadLedger(): BancorpLedger {
  try {
    if (fs.existsSync(BANCORP_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BANCORP_FILE, 'utf-8'));
      if (parsed && Array.isArray(parsed.cards)) return parsed;
    }
  } catch {
    // ignore corrupt file
  }
  const fresh: BancorpLedger = {
    cards: [],
    transactions: [],
    auditHashes: [nodeSha3('BANCORP_DEBIT_GENESIS|PSDLEF')],
    webhookEvents: [],
    seq: 1,
  };
  saveLedger(fresh);
  return fresh;
}

function saveLedger(ledger: BancorpLedger) {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${BANCORP_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(ledger), 'utf-8');
    fs.renameSync(tmp, BANCORP_FILE);
  } catch (err) {
    console.warn('Could not persist Bancorp debit ledger:', err);
  }
}

async function callSponsorBankApi(endpoint: string, payload: Record<string, unknown>, idempotencyKey: string): Promise<{
  adapterStatus: BancorpDebitCard['adapterStatus'];
  externalId: string | null;
}> {
  const url = process.env.BANCORP_API_URL || '';
  const apiKey = process.env.BANCORP_API_KEY || '';
  const programId = process.env.BANCORP_PROGRAM_ID || '';
  if (!url || !apiKey || !programId || !isSafeHttpsUrl(url)) {
    return { adapterStatus: 'ADAPTER_READY_NO_CREDS', externalId: null };
  }
  try {
    const body = JSON.stringify({ programId, ...payload });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const resp = await fetch(`${url.replace(/\/$/, '')}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        'Idempotency-Key': idempotencyKey,
        'X-Bancorp-Signature': hmacSign(body),
      },
      body,
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) return { adapterStatus: 'ERROR', externalId: null };
    const data = (await resp.json()) as any;
    return { adapterStatus: 'LIVE_SENT', externalId: String(data.cardId || data.id || `BNC-${Date.now()}`) };
  } catch {
    return { adapterStatus: 'ERROR', externalId: null };
  }
}

function generateExpiry(yearsAhead = 4): string {
  const d = new Date();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yy = String((d.getUTCFullYear() + yearsAhead) % 100).padStart(2, '0');
  return `${mm}/${yy}`;
}

export function createBancorpDebitRouter(): Router {
  const router = Router();
  const ledger = loadLedger();

  const programInfo = () => {
    const configured = Boolean(
      process.env.BANCORP_API_URL && process.env.BANCORP_API_KEY && process.env.BANCORP_PROGRAM_ID
    );
    return {
      sponsorBank: 'The Bancorp Bank, N.A.',
      programId: process.env.BANCORP_PROGRAM_ID || 'PSDLEF-ACCESS-DEBIT-01',
      bin: process.env.BANCORP_BIN || '424242',
      routingConfigured: Boolean(process.env.BANCORP_ROUTING_NUMBER),
      routingLast4: process.env.BANCORP_ROUTING_NUMBER
        ? process.env.BANCORP_ROUTING_NUMBER.slice(-4)
        : null,
      networks: ['VISA_DEBIT', 'MASTERCARD_DEBIT'],
      mode: configured ? 'LIVE_HTTPS' : 'ADAPTER_READY_NO_CREDS',
      envVars: [
        'BANCORP_API_URL',
        'BANCORP_API_KEY',
        'BANCORP_PROGRAM_ID',
        'BANCORP_BIN',
        'BANCORP_ROUTING_NUMBER',
        'BANCORP_WEBHOOK_SECRET',
      ],
      accessibilityFeatures: ['Tactile Braille Notch', 'Large-Print Numerals', 'Voice Activation Flow'],
    };
  };

  router.get('/status', (_req: Request, res: Response) => {
    const totalBalance = ledger.cards
      .filter((c) => c.status !== 'CANCELLED' && c.status !== 'LOST_STOLEN')
      .reduce((s, c) => s + c.balance, 0);
    res.json({
      program: programInfo(),
      counts: {
        totalCards: ledger.cards.length,
        activeCards: ledger.cards.filter((c) => c.status === 'ACTIVE').length,
        frozenCards: ledger.cards.filter((c) => c.status === 'FROZEN').length,
        transactions: ledger.transactions.length,
        webhooks: ledger.webhookEvents.length,
      },
      totalCardFloat: Number(totalBalance.toFixed(2)),
      merkleRoot: computeMerkleRoot(ledger.auditHashes),
    });
  });

  router.get('/program', (_req: Request, res: Response) => {
    res.json(programInfo());
  });

  router.get('/cards', (_req: Request, res: Response) => {
    res.json({ cards: ledger.cards.map(sanitizeCard) });
  });

  router.post('/cards/issue', async (req: Request, res: Response) => {
    const body = req.body || {};
    const holderName = String(body.holderName || '').trim();
    if (holderName.length < 2) {
      res.status(400).json({ error: 'Valid cardholder name is required.' });
      return;
    }
    if (!body.kycVerified) {
      res.status(400).json({ error: 'CIP / KYC verification attestation is required before issuing a debit card.' });
      return;
    }
    const form: CardForm = body.form === 'PHYSICAL' ? 'PHYSICAL' : 'VIRTUAL';
    const network: CardNetwork = body.network === 'MASTERCARD_DEBIT' ? 'MASTERCARD_DEBIT' : 'VISA_DEBIT';
    const initialFunding = Math.max(0, Number(body.initialFunding) || 0);
    const dailyLimit = Math.max(100, Number(body.dailyLimit) || 2500);
    const perTxLimit = Math.max(25, Math.min(dailyLimit, Number(body.perTxLimit) || 1000));
    const monthlyLimit = Math.max(dailyLimit, Number(body.monthlyLimit) || 15000);
    const accountId = String(body.accountId || 'PSDLEF-ACCESS-POOL');

    const bin = process.env.BANCORP_BIN || '424242';
    const last4 = String(crypto.randomInt(1000, 9999));
    const id = `CRD-${String(ledger.seq++).padStart(5, '0')}`;
    const token = `tok_bnc_${crypto.randomBytes(8).toString('hex')}`;
    const now = new Date().toISOString();

    const sponsor = await callSponsorBankApi(
      '/v1/cards/issue',
      { accountId, holderName, form, network, bin, last4, initialFunding, dailyLimit },
      `ISSUE-${id}`
    );

    const card: BancorpDebitCard = {
      id,
      token,
      accountId,
      holderName,
      programId: process.env.BANCORP_PROGRAM_ID || 'PSDLEF-ACCESS-DEBIT-01',
      network,
      form,
      bin,
      last4,
      expiry: generateExpiry(4),
      status: form === 'VIRTUAL' ? 'ACTIVE' : 'PENDING_ACTIVATION',
      balance: Number(initialFunding.toFixed(2)),
      spentToday: 0,
      spentMonth: 0,
      kycVerified: true,
      pinConfigured: false,
      accessibility: {
        tactileNotch: Boolean(body.tactileNotch ?? true),
        largePrint: Boolean(body.largePrint ?? true),
        voiceActivation: Boolean(body.voiceActivation ?? true),
      },
      shippingStatus: form === 'PHYSICAL' ? 'QUEUED' : 'NOT_APPLICABLE',
      walletTokens: [],
      controls: {
        perTxLimit,
        dailyLimit,
        monthlyLimit,
        atmEnabled: Boolean(body.atmEnabled ?? true),
        onlineEnabled: Boolean(body.onlineEnabled ?? true),
        internationalEnabled: Boolean(body.internationalEnabled ?? false),
        contactlessEnabled: true,
        blockedMccs: Array.isArray(body.blockedMccs) ? body.blockedMccs.map(String) : ['7995'], // block gambling MCC by default
      },
      adapterStatus: sponsor.adapterStatus,
      externalCardId: sponsor.externalId,
      createdAt: now,
      updatedAt: now,
    };

    ledger.cards.unshift(card);
    if (initialFunding > 0) {
      ledger.transactions.unshift({
        id: `DTX-${String(ledger.seq++).padStart(6, '0')}`,
        cardId: card.id,
        last4: card.last4,
        type: 'FUNDING',
        merchant: 'PSDLEF Treasury ACH Sweep',
        mcc: '6012',
        channel: 'ACH_SWEEP',
        amount: initialFunding,
        isoCode: '00',
        decision: 'APPROVED',
        reason: 'Initial debit card funding settled.',
        ts: now,
      });
    }
    ledger.auditHashes.push(nodeSha3(`ISSUE|${card.id}|${card.token}|${card.last4}|${card.balance}`));
    saveLedger(ledger);
    res.status(201).json({ card: sanitizeCard(card) });
  });

  router.post('/cards/:id/status', (req: Request, res: Response) => {
    const card = ledger.cards.find((c) => c.id === req.params.id);
    if (!card) {
      res.status(404).json({ error: 'Card not found.' });
      return;
    }
    const action = String(req.body?.action || '').toUpperCase();
    const map: Record<string, CardStatus> = {
      ACTIVATE: 'ACTIVE',
      FREEZE: 'FROZEN',
      UNFREEZE: 'ACTIVE',
      CANCEL: 'CANCELLED',
      REPORT_LOST_STOLEN: 'LOST_STOLEN',
    };
    const nextStatus = map[action];
    if (!nextStatus) {
      res.status(400).json({ error: 'Invalid status action.' });
      return;
    }
    if (card.status === 'CANCELLED' || card.status === 'LOST_STOLEN') {
      res.status(400).json({ error: 'Cancelled or lost/stolen cards cannot be reactivated. Issue a replacement.' });
      return;
    }
    card.status = nextStatus;
    if (nextStatus === 'ACTIVE' && card.form === 'PHYSICAL' && card.shippingStatus === 'QUEUED') {
      card.shippingStatus = 'DELIVERED';
    }
    card.updatedAt = new Date().toISOString();
    ledger.auditHashes.push(nodeSha3(`STATUS|${card.id}|${nextStatus}|${card.updatedAt}`));
    saveLedger(ledger);
    res.json({ card: sanitizeCard(card) });
  });

  router.post('/cards/:id/replace', (req: Request, res: Response) => {
    const oldCard = ledger.cards.find((c) => c.id === req.params.id);
    if (!oldCard) {
      res.status(404).json({ error: 'Original card not found.' });
      return;
    }
    const transferBal = oldCard.balance;
    oldCard.balance = 0;
    oldCard.status = 'LOST_STOLEN';
    oldCard.walletTokens = oldCard.walletTokens.map((t) => ({ ...t, status: 'SUSPENDED' }));
    oldCard.updatedAt = new Date().toISOString();

    const now = new Date().toISOString();
    const newCard: BancorpDebitCard = {
      ...oldCard,
      id: `CRD-${String(ledger.seq++).padStart(5, '0')}`,
      token: `tok_bnc_${crypto.randomBytes(8).toString('hex')}`,
      last4: String(crypto.randomInt(1000, 9999)),
      expiry: generateExpiry(4),
      status: oldCard.form === 'VIRTUAL' ? 'ACTIVE' : 'PENDING_ACTIVATION',
      balance: transferBal,
      spentToday: 0,
      walletTokens: [],
      shippingStatus: oldCard.form === 'PHYSICAL' ? 'QUEUED' : 'NOT_APPLICABLE',
      replacedFromCardId: oldCard.id,
      createdAt: now,
      updatedAt: now,
    };
    ledger.cards.unshift(newCard);
    if (transferBal > 0) {
      ledger.transactions.unshift({
        id: `DTX-${String(ledger.seq++).padStart(6, '0')}`,
        cardId: newCard.id,
        last4: newCard.last4,
        type: 'REPLACEMENT_TRANSFER',
        merchant: `Balance transfer from ${oldCard.id}`,
        mcc: '6012',
        channel: 'ACH_SWEEP',
        amount: transferBal,
        isoCode: '00',
        decision: 'APPROVED',
        reason: 'Atomic replacement card balance transfer.',
        ts: now,
      });
    }
    ledger.auditHashes.push(nodeSha3(`REPLACE|${oldCard.id}|${newCard.id}|${transferBal}`));
    saveLedger(ledger);
    res.status(201).json({ oldCard: sanitizeCard(oldCard), newCard: sanitizeCard(newCard) });
  });

  router.patch('/cards/:id/controls', (req: Request, res: Response) => {
    const card = ledger.cards.find((c) => c.id === req.params.id);
    if (!card) {
      res.status(404).json({ error: 'Card not found.' });
      return;
    }
    const b = req.body || {};
    if (typeof b.perTxLimit === 'number' && b.perTxLimit > 0) card.controls.perTxLimit = b.perTxLimit;
    if (typeof b.dailyLimit === 'number' && b.dailyLimit > 0) card.controls.dailyLimit = b.dailyLimit;
    if (typeof b.monthlyLimit === 'number' && b.monthlyLimit > 0) card.controls.monthlyLimit = b.monthlyLimit;
    if (typeof b.atmEnabled === 'boolean') card.controls.atmEnabled = b.atmEnabled;
    if (typeof b.onlineEnabled === 'boolean') card.controls.onlineEnabled = b.onlineEnabled;
    if (typeof b.internationalEnabled === 'boolean') card.controls.internationalEnabled = b.internationalEnabled;
    if (typeof b.contactlessEnabled === 'boolean') card.controls.contactlessEnabled = b.contactlessEnabled;
    if (Array.isArray(b.blockedMccs)) card.controls.blockedMccs = b.blockedMccs.map((x: any) => String(x).trim()).filter(Boolean);
    card.updatedAt = new Date().toISOString();
    ledger.auditHashes.push(nodeSha3(`CONTROLS|${card.id}|${JSON.stringify(card.controls)}`));
    saveLedger(ledger);
    res.json({ card: sanitizeCard(card) });
  });

  router.post('/cards/:id/pin/set', (req: Request, res: Response) => {
    const card = ledger.cards.find((c) => c.id === req.params.id);
    if (!card) {
      res.status(404).json({ error: 'Card not found.' });
      return;
    }
    const pin = String(req.body?.pin || '');
    if (!/^\d{4}$/.test(pin)) {
      res.status(400).json({ error: 'PIN must be exactly 4 digits.' });
      return;
    }
    card.pinHash = hashPin(pin);
    card.pinConfigured = true;
    card.updatedAt = new Date().toISOString();
    ledger.auditHashes.push(nodeSha3(`PIN_SET|${card.id}|${card.updatedAt}`));
    saveLedger(ledger);
    res.json({ ok: true, card: sanitizeCard(card) });
  });

  router.post('/cards/:id/fund', (req: Request, res: Response) => {
    const card = ledger.cards.find((c) => c.id === req.params.id);
    if (!card) {
      res.status(404).json({ error: 'Card not found.' });
      return;
    }
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100000) {
      res.status(400).json({ error: 'Funding amount must be between $0.01 and $100,000.00.' });
      return;
    }
    card.balance = Number((card.balance + amount).toFixed(2));
    card.updatedAt = new Date().toISOString();
    const tx: DebitTransaction = {
      id: `DTX-${String(ledger.seq++).padStart(6, '0')}`,
      cardId: card.id,
      last4: card.last4,
      type: 'FUNDING',
      merchant: String(req.body?.source || 'PSDLEF Reserve Sweep'),
      mcc: '6012',
      channel: 'ACH_SWEEP',
      amount,
      isoCode: '00',
      decision: 'APPROVED',
      reason: 'Funds loaded onto Bancorp debit ledger.',
      ts: card.updatedAt,
    };
    ledger.transactions.unshift(tx);
    ledger.auditHashes.push(nodeSha3(`FUND|${card.id}|${amount}|${card.balance}`));
    saveLedger(ledger);
    res.status(201).json({ card: sanitizeCard(card), transaction: tx });
  });

  router.post('/cards/:id/wallet-token', (req: Request, res: Response) => {
    const card = ledger.cards.find((c) => c.id === req.params.id);
    if (!card) {
      res.status(404).json({ error: 'Card not found.' });
      return;
    }
    const wallet: 'GOOGLE_WALLET' | 'APPLE_PAY' =
      req.body?.wallet === 'APPLE_PAY' ? 'APPLE_PAY' : 'GOOGLE_WALLET';
    const tokenEntry = {
      wallet,
      tokenRef: `dpan_${crypto.randomBytes(6).toString('hex')}`,
      status: 'ACTIVE' as const,
      provisionedAt: new Date().toISOString(),
    };
    card.walletTokens.push(tokenEntry);
    card.updatedAt = tokenEntry.provisionedAt;
    ledger.auditHashes.push(nodeSha3(`WALLET_TOKEN|${card.id}|${wallet}|${tokenEntry.tokenRef}`));
    saveLedger(ledger);
    res.status(201).json({ token: tokenEntry, card: sanitizeCard(card) });
  });

  router.post('/cards/:id/authorize', (req: Request, res: Response) => {
    const card = ledger.cards.find((c) => c.id === req.params.id);
    if (!card) {
      res.status(404).json({ error: 'Card not found.' });
      return;
    }
    const amount = Number(req.body?.amount);
    const merchant = String(req.body?.merchant || 'General Merchant').trim();
    const mcc = String(req.body?.mcc || '5411').trim();
    const channelRaw = String(req.body?.channel || 'POS').toUpperCase();
    const channel: DebitTransaction['channel'] =
      channelRaw === 'ONLINE' || channelRaw === 'ATM' || channelRaw === 'INTERNATIONAL' ? channelRaw : 'POS';

    if (!Number.isFinite(amount) || amount <= 0) {
      res.status(400).json({ error: 'Enter a positive authorization amount.' });
      return;
    }

    let isoCode = '00';
    let decision: 'APPROVED' | 'DECLINED' = 'APPROVED';
    let reason = 'Approved within spend controls and balance.';

    if (card.status !== 'ACTIVE') {
      isoCode = '62';
      decision = 'DECLINED';
      reason = `Card is ${card.status}.`;
    } else if (card.controls.blockedMccs.includes(mcc)) {
      isoCode = '57';
      decision = 'DECLINED';
      reason = `Merchant category ${mcc} is blocked by card controls.`;
    } else if (channel === 'ATM' && !card.controls.atmEnabled) {
      isoCode = '57';
      decision = 'DECLINED';
      reason = 'ATM withdrawals disabled on this card.';
    } else if (channel === 'ONLINE' && !card.controls.onlineEnabled) {
      isoCode = '57';
      decision = 'DECLINED';
      reason = 'Online transactions disabled on this card.';
    } else if (channel === 'INTERNATIONAL' && !card.controls.internationalEnabled) {
      isoCode = '57';
      decision = 'DECLINED';
      reason = 'International spending disabled on this card.';
    } else if (amount > card.controls.perTxLimit) {
      isoCode = '61';
      decision = 'DECLINED';
      reason = `Exceeds per-transaction limit ($${card.controls.perTxLimit.toFixed(2)}).`;
    } else if (card.spentToday + amount > card.controls.dailyLimit) {
      isoCode = '61';
      decision = 'DECLINED';
      reason = `Exceeds daily limit ($${card.controls.dailyLimit.toFixed(2)}).`;
    } else if (card.spentMonth + amount > card.controls.monthlyLimit) {
      isoCode = '61';
      decision = 'DECLINED';
      reason = `Exceeds monthly limit ($${card.controls.monthlyLimit.toFixed(2)}).`;
    } else if (amount > card.balance) {
      isoCode = '51';
      decision = 'DECLINED';
      reason = `Insufficient card balance ($${card.balance.toFixed(2)}).`;
    } else {
      card.balance = Number((card.balance - amount).toFixed(2));
      card.spentToday = Number((card.spentToday + amount).toFixed(2));
      card.spentMonth = Number((card.spentMonth + amount).toFixed(2));
      card.updatedAt = new Date().toISOString();
    }

    const tx: DebitTransaction = {
      id: `DTX-${String(ledger.seq++).padStart(6, '0')}`,
      cardId: card.id,
      last4: card.last4,
      type: 'AUTHORIZATION',
      merchant,
      mcc,
      channel,
      amount,
      isoCode,
      decision,
      reason,
      ts: new Date().toISOString(),
    };
    ledger.transactions.unshift(tx);
    if (ledger.transactions.length > 300) ledger.transactions.pop();
    ledger.auditHashes.push(nodeSha3(`AUTH|${tx.id}|${card.id}|${amount}|${isoCode}|${decision}`));
    saveLedger(ledger);
    res.json({ transaction: tx, card: sanitizeCard(card) });
  });

  router.get('/transactions', (_req: Request, res: Response) => {
    res.json({ transactions: ledger.transactions.slice(0, 120) });
  });

  router.get('/settlement-batch', (_req: Request, res: Response) => {
    const approved = ledger.transactions.filter((t) => t.decision === 'APPROVED');
    const fundedTotal = approved.filter((t) => t.type === 'FUNDING').reduce((s, t) => s + t.amount, 0);
    const spendTotal = approved.filter((t) => t.type === 'AUTHORIZATION').reduce((s, t) => s + t.amount, 0);
    res.json({
      batchDate: new Date().toISOString().slice(0, 10),
      sponsorBank: 'The Bancorp Bank, N.A.',
      format: 'NACHA_CCD_SUMMARY',
      recordCount: approved.length,
      fundedTotal: Number(fundedTotal.toFixed(2)),
      authorizedSpendTotal: Number(spendTotal.toFixed(2)),
      estimatedInterchange: Number((spendTotal * 0.0115).toFixed(2)),
      merkleRoot: computeMerkleRoot(ledger.auditHashes),
    });
  });

  router.post('/webhooks/bancorp', (req: Request, res: Response) => {
    const sigHeader = String(req.headers['x-bancorp-signature'] || '');
    const expected = hmacSign(JSON.stringify(req.body || {}));
    const verified = sigHeader.length > 0 && crypto.timingSafeEqual(
      Buffer.from(sigHeader.padEnd(64, '0').slice(0, 64)),
      Buffer.from(expected.padEnd(64, '0').slice(0, 64))
    );
    const evt = {
      id: `BWH-${ledger.seq++}`,
      type: String(req.body?.type || 'unknown'),
      verified,
      ts: new Date().toISOString(),
    };
    ledger.webhookEvents.unshift(evt);
    saveLedger(ledger);
    res.status(verified ? 200 : 202).json({ received: true, event: evt });
  });

  return router;
}
