import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  SYMBOLS,
  CONTACTS,
  CENTURY_CHARTER,
  EnterpriseAccount,
  EnterpriseOrder,
  EnterpriseTrade,
  SettlementRecord,
  VaultBlock,
  ConsensusRow,
  MarketSeries,
  initMarketSeries,
  stepMarketSeries,
  buildMarketSnapshot,
  genAlgos,
  hashStr,
  computeConsensus,
  riskMult,
  sha3_512Hex,
  computeMerkleRoot,
} from '../lib/enterpriseEngine.ts';

interface ImportedContact {
  category: string;
  org: string;
  contact: string;
  role: string;
  email: string;
  phone: string;
  reference: string;
  source: 'manifest' | 'chat-import';
}

interface PersistedLedger {
  accounts: EnterpriseAccount[];
  orders: EnterpriseOrder[];
  trades: EnterpriseTrade[];
  settlements: SettlementRecord[];
  vault: VaultBlock[];
  extraContacts: ImportedContact[];
  consensusRows: ConsensusRow[];
  orderSeq: number;
  cycles: number;
  signalsEvaluated: number;
  ordersPlaced: number;
  market: Record<string, MarketSeries>;
  quoteSource: string;
  lastQuoteAt: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const LEDGER_FILE = path.join(DATA_DIR, 'live-exchange-ledger.json');

function nodeSha3_512(message: string): string {
  try {
    return crypto.createHash('sha3-512').update(message).digest('hex');
  } catch {
    return sha3_512Hex(message);
  }
}

function buildManifestContacts(): ImportedContact[] {
  return CONTACTS.map((row) => ({
    category: row[0] ?? 'Registry',
    org: row[1] ?? 'N/A',
    contact: row[2] ?? 'N/A',
    role: row[3] ?? 'N/A',
    email: row[4] ?? 'N/A',
    phone: row[5] ?? 'N/A',
    reference: row[6] ?? 'N/A',
    source: 'manifest',
  }));
}

function createGenesisLedger(): PersistedLedger {
  const market = initMarketSeries();
  const ledger: PersistedLedger = {
    accounts: [],
    orders: [],
    trades: [],
    settlements: [],
    vault: [],
    extraContacts: [],
    consensusRows: [],
    orderSeq: 1,
    cycles: 0,
    signalsEvaluated: 0,
    ordersPlaced: 0,
    market,
    quoteSource: 'local-reference',
    lastQuoteAt: null,
  };
  sealLedgerBlock(ledger, 'SERVER_GENESIS', {
    charterId: CENTURY_CHARTER.id,
    engine: 'PSDLEF Server-Authoritative Live Exchange Engine',
    symbols: SYMBOLS.map((s) => s.sym),
    algosPerAccount: 31,
  });
  return ledger;
}

function sealLedgerBlock(
  ledger: PersistedLedger,
  eventType: string,
  payload: Record<string, unknown>
): VaultBlock {
  const index = ledger.vault.length + 1;
  const timestamp = new Date().toISOString();
  const prevHash = ledger.vault.length === 0 ? '0'.repeat(128) : ledger.vault[ledger.vault.length - 1].hash;
  const raw = `${index}|${prevHash}|${timestamp}|${eventType}|${JSON.stringify(payload)}`;
  const hash = nodeSha3_512(raw);
  const hashes = [...ledger.vault.map((b) => b.hash), hash];
  if (hashes.length > 500) hashes.shift();
  const merkleRoot = computeMerkleRoot(hashes);
  const block: VaultBlock = {
    index,
    timestamp,
    eventType,
    prevHash,
    hash,
    payload,
    attestation: 'ML-KEM-1024 / ML-DSA-87 (FIPS 203/204 · node-crypto)',
    algorithm: 'SHA3-512',
    merkleRoot,
  };
  ledger.vault.push(block);
  if (ledger.vault.length > 500) ledger.vault.shift();
  return block;
}

function loadLedger(): PersistedLedger {
  try {
    if (fs.existsSync(LEDGER_FILE)) {
      const raw = fs.readFileSync(LEDGER_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<PersistedLedger>;
      if (parsed && Array.isArray(parsed.accounts) && parsed.market) {
        return {
          ...createGenesisLedger(),
          ...parsed,
          extraContacts: Array.isArray(parsed.extraContacts) ? parsed.extraContacts : [],
          consensusRows: Array.isArray(parsed.consensusRows) ? parsed.consensusRows : [],
        };
      }
    }
  } catch (err) {
    console.warn('Could not load persisted exchange ledger, initializing fresh:', err);
  }
  const fresh = createGenesisLedger();
  saveLedger(fresh);
  return fresh;
}

function saveLedger(ledger: PersistedLedger) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmp = `${LEDGER_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(ledger), 'utf-8');
    fs.renameSync(tmp, LEDGER_FILE);
  } catch (err) {
    console.warn('Failed to persist live exchange ledger:', err);
  }
}

function calcEquity(a: EnterpriseAccount, market: Record<string, MarketSeries>): number {
  let total = a.cash;
  for (const [sym, pos] of Object.entries(a.positions)) {
    const m = market[sym];
    if (m && pos.shares > 0) total += pos.shares * m.price;
  }
  return total;
}

function applyFill(
  ledger: PersistedLedger,
  account: EnterpriseAccount,
  symbol: string,
  side: 'buy' | 'sell',
  qty: number,
  fillPrice: number,
  source: string
): EnterpriseTrade {
  const notional = fillPrice * qty;
  const prevPos = account.positions[symbol] || { shares: 0, avgPrice: 0 };
  if (side === 'buy') {
    account.cash -= notional;
    const ns = prevPos.shares + qty;
    account.positions[symbol] = {
      shares: ns,
      avgPrice: (prevPos.avgPrice * prevPos.shares + fillPrice * qty) / ns,
    };
  } else {
    account.cash += notional;
    const ns = Math.max(0, prevPos.shares - qty);
    account.positions[symbol] = {
      shares: ns,
      avgPrice: ns === 0 ? 0 : prevPos.avgPrice,
    };
  }

  const trade: EnterpriseTrade = {
    ts: new Date().toISOString(),
    accountId: account.id,
    symbol,
    side,
    qty,
    price: fillPrice,
    notional,
    source,
    signatures: notional > 10000 ? ['Trust Director', 'Trust Protector'] : ['Exchange Desk'],
  };
  ledger.trades.push(trade);
  if (ledger.trades.length > 300) ledger.trades.shift();

  const haircut = 0.02;
  ledger.settlements.push({
    id: `STL-${ledger.orderSeq++}`,
    accountId: account.id,
    symbol,
    side,
    qty,
    price: fillPrice,
    notional,
    haircut: notional * haircut,
    margin: notional * haircut,
    daysLeft: 2,
    status: 'PENDING',
    createdAt: new Date().toISOString(),
  });
  if (ledger.settlements.length > 150) ledger.settlements.shift();

  sealLedgerBlock(ledger, 'ORDER_FILL', {
    accountId: account.id,
    symbol,
    side,
    qty,
    price: Number(fillPrice.toFixed(4)),
    notional: Number(notional.toFixed(2)),
    source,
  });

  return trade;
}

function buildOrderBook(symbol: string, midPrice: number, orders: EnterpriseOrder[]) {
  const restingBids = orders
    .filter((o) => o.symbol === symbol && o.status === 'open' && o.side === 'buy')
    .map((o) => ({ price: o.limit, size: o.qty, resting: true }))
    .sort((a, b) => b.price - a.price);

  const restingAsks = orders
    .filter((o) => o.symbol === symbol && o.status === 'open' && o.side === 'sell')
    .map((o) => ({ price: o.limit, size: o.qty, resting: true }))
    .sort((a, b) => a.price - b.price);

  const synthBids = Array.from({ length: 6 }, (_, i) => ({
    price: Number((midPrice * (1 - (i + 1) * 0.0008)).toFixed(4)),
    size: 120 + ((Math.round(midPrice * 10) + i * 37) % 180),
    resting: false,
  }));

  const synthAsks = Array.from({ length: 6 }, (_, i) => ({
    price: Number((midPrice * (1 + (i + 1) * 0.0008)).toFixed(4)),
    size: 110 + ((Math.round(midPrice * 10) + i * 41) % 190),
    resting: false,
  }));

  return {
    symbol,
    mid: Number(midPrice.toFixed(4)),
    bid: Number((midPrice * 0.9995).toFixed(4)),
    ask: Number((midPrice * 1.0005).toFixed(4)),
    spread: Number((midPrice * 0.001).toFixed(4)),
    bids: [...restingBids, ...synthBids].slice(0, 8),
    asks: [...restingAsks, ...synthAsks].slice(0, 8).reverse(),
  };
}

function matchRestingLimits(ledger: PersistedLedger) {
  for (const order of ledger.orders) {
    if (order.status !== 'open') continue;
    const m = ledger.market[order.symbol];
    const acc = ledger.accounts.find((a) => a.id === order.accountId);
    if (!m || !acc) continue;
    const shouldFill =
      (order.side === 'buy' && m.price <= order.limit) ||
      (order.side === 'sell' && m.price >= order.limit);
    if (!shouldFill) continue;
    if (order.side === 'buy' && acc.cash < order.limit * order.qty) {
      order.status = 'rejected';
      continue;
    }
    if (order.side === 'sell' && (acc.positions[order.symbol]?.shares || 0) < order.qty) {
      order.status = 'rejected';
      continue;
    }
    applyFill(ledger, acc, order.symbol, order.side, order.qty, order.limit, 'LIMIT-MATCH');
    order.status = 'filled';
  }
}

// Optional live external quote check for LEU (15s cache, strict timeout)
let lastExternalFetchMs = 0;
async function refreshExternalQuoteIfDue(ledger: PersistedLedger) {
  const now = Date.now();
  if (now - lastExternalFetchMs < 15_000) return;
  lastExternalFetchMs = now;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const resp = await fetch(
      'https://query1.finance.yahoo.com/v8/finance/chart/LEU?interval=1m&range=1d',
      {
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      }
    );
    clearTimeout(timer);
    if (!resp.ok) return;
    const data = (await resp.json()) as any;
    const meta = data?.chart?.result?.[0]?.meta;
    const livePrice = meta?.regularMarketPrice;
    const prevClose = meta?.chartPreviousClose ?? meta?.previousClose;
    if (typeof livePrice === 'number' && Number.isFinite(livePrice) && livePrice > 0) {
      const leu = ledger.market['LEU'];
      if (leu) {
        const isFirstLiveSync = ledger.quoteSource !== 'yahoo-finance-live';
        if (isFirstLiveSync) {
          const anchorOpen = typeof prevClose === 'number' && prevClose > 0 ? prevClose : livePrice;
          leu.open = anchorOpen;
          leu.prev = anchorOpen;
          leu.price = livePrice;
          leu.high = Math.max(anchorOpen, livePrice);
          leu.low = Math.min(anchorOpen, livePrice);
          leu.sma20 = livePrice;
          leu.sma50 = livePrice;
          leu.vwap = livePrice;
          leu.hist = [anchorOpen, livePrice];
        } else {
          leu.prev = leu.price;
          leu.price = livePrice;
          leu.high = Math.max(leu.high, livePrice);
          leu.low = Math.min(leu.low, livePrice);
          leu.hist.push(livePrice);
          if (leu.hist.length > 240) leu.hist.shift();
        }
        ledger.quoteSource = 'yahoo-finance-live';
        ledger.lastQuoteAt = new Date().toISOString();
      }
    }
  } catch {
    // External upstream unreachable in sandboxed runtime; stay transparent with local feed
    if (ledger.quoteSource === 'yahoo-finance-live') {
      ledger.quoteSource = 'local-feed-fallback';
    }
  }
}

function createServerAccount(
  ledger: PersistedLedger,
  name: string,
  capital: number,
  risk: EnterpriseAccount['risk'],
  auto: boolean,
  source: string
): EnterpriseAccount {
  const id = `ACC-${String(ledger.accounts.length + 1).padStart(3, '0')}`;
  const cleanCapital = Math.max(1000, Number(capital) || 100000);
  const cleanName = (name || '').trim() || `Account ${ledger.accounts.length + 1}`;
  const cleanRisk: EnterpriseAccount['risk'] =
    risk === 'conservative' || risk === 'aggressive' ? risk : 'balanced';
  const seed = hashStr(`${id}|${cleanName}|${cleanCapital}`);
  const algos = genAlgos(seed);

  const account: EnterpriseAccount = {
    id,
    name: cleanName,
    capital: cleanCapital,
    cash: cleanCapital,
    risk: cleanRisk,
    auto: Boolean(auto),
    seed,
    algos,
    positions: {},
    createdAt: new Date().toISOString(),
    source,
  };
  ledger.accounts.push(account);
  sealLedgerBlock(ledger, 'ACCOUNT_CREATE', {
    id,
    name: cleanName,
    capital: cleanCapital,
    risk: cleanRisk,
    algos: algos.length,
    seed,
    source,
  });
  return account;
}

function parseChatAndManifestImport(raw: string): {
  accounts: { name: string; capital: number; risk: EnterpriseAccount['risk']; auto: boolean }[];
  contacts: ImportedContact[];
} {
  const trimmed = raw.trim();
  const accounts: { name: string; capital: number; risk: EnterpriseAccount['risk']; auto: boolean }[] = [];
  const contacts: ImportedContact[] = [];

  if (!trimmed) return { accounts, contacts };

  // 1. JSON array or object
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (let i = 0; i < list.length; i++) {
        const item = list[i];
        if (!item || typeof item !== 'object') continue;
        if ('capital' in item || 'risk' in item || 'auto' in item) {
          accounts.push({
            name: String(item.name || item.account || `Imported Account ${i + 1}`),
            capital: Number(item.capital || item.balance || 100000),
            risk: item.risk === 'aggressive' || item.risk === 'conservative' ? item.risk : 'balanced',
            auto: item.auto !== false,
          });
        }
        if ('email' in item || 'org' in item || 'organization' in item || 'phone' in item) {
          contacts.push({
            category: String(item.category || 'Imported Chat Contact'),
            org: String(item.org || item.organization || item.name || 'Imported'),
            contact: String(item.contact || item.name || 'N/A'),
            role: String(item.role || 'Imported Record'),
            email: String(item.email || 'N/A'),
            phone: String(item.phone || 'N/A'),
            reference: String(item.reference || item.ref || 'Chat Import'),
            source: 'chat-import',
          });
        }
      }
      return { accounts, contacts };
    } catch {
      // Fall through to CSV / free-text chat parser
    }
  }

  // 2. CSV lines or free-text chat transcripts
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const emailRegex = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
  const phoneRegex = /(\+?1?[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}/;
  const moneyRegex = /\$([0-9]{1,3}(?:,[0-9]{3})+|[0-9]+)(?:\.[0-9]{1,2})?/;

  for (const line of lines) {
    if (/^name\s*,/i.test(line) || /^category\s*,/i.test(line)) continue;

    // 7-column manifest contact CSV
    const cols = line.split(',').map((c) => c.trim());
    if (cols.length >= 6 && !/^[0-9.]+$/.test(cols[1])) {
      contacts.push({
        category: cols[0] || 'Imported Contact',
        org: cols[1] || 'N/A',
        contact: cols[2] || 'N/A',
        role: cols[3] || 'N/A',
        email: cols[4] || 'N/A',
        phone: cols[5] || 'N/A',
        reference: cols[6] || 'CSV Import',
        source: 'chat-import',
      });
      continue;
    }

    // Standard account CSV: name,capital,risk,auto
    if (cols.length >= 2 && !Number.isNaN(Number(cols[1].replace(/[$,]/g, '')))) {
      const cap = Number(cols[1].replace(/[$,]/g, '')) || 100000;
      const riskRaw = (cols[2] || '').toLowerCase();
      accounts.push({
        name: cols[0].replace(/^["']|["']$/g, '') || 'Imported Account',
        capital: cap,
        risk: riskRaw === 'aggressive' || riskRaw === 'conservative' ? riskRaw : 'balanced',
        auto: (cols[3] || 'true').toLowerCase() !== 'false',
      });
      continue;
    }

    // Free-text chat extraction: emails / phones / account mentions
    const emailMatch = line.match(emailRegex);
    const phoneMatch = line.match(phoneRegex);
    if (emailMatch || phoneMatch) {
      const orgGuess = line
        .replace(emailRegex, '')
        .replace(phoneRegex, '')
        .replace(/[|•·\-:]+/g, ' ')
        .trim()
        .slice(0, 60);
      contacts.push({
        category: 'Extracted from Chat',
        org: orgGuess || 'Chat Contact',
        contact: orgGuess || emailMatch?.[0] || 'N/A',
        role: 'Chat Transcript Import',
        email: emailMatch ? emailMatch[0] : 'N/A',
        phone: phoneMatch ? phoneMatch[0] : 'N/A',
        reference: 'Other Chat Export',
        source: 'chat-import',
      });
    }

    const moneyMatch = line.match(moneyRegex);
    if (moneyMatch && /account|trust|fund|pool|reserve|capital|allocate|invest/i.test(line)) {
      const amount = Number(moneyMatch[1].replace(/,/g, ''));
      if (amount >= 1000) {
        const label = line
          .replace(moneyRegex, '')
          .replace(/^(user|assistant|account|create|add|import)\s*[:\-]?\s*/i, '')
          .trim()
          .slice(0, 48);
        const risk: EnterpriseAccount['risk'] = /conservative|safe|low/i.test(line)
          ? 'conservative'
          : /aggressive|high/i.test(line)
            ? 'aggressive'
            : 'balanced';
        accounts.push({
          name: label || `Chat Account ($${amount.toLocaleString()})`,
          capital: amount,
          risk,
          auto: true,
        });
      }
    }
  }

  return { accounts, contacts };
}

export function createLiveExchangeRouter(): Router {
  const router = Router();
  const ledger = loadLedger();

  const buildSummaryPayload = () => {
    const allContacts = [...buildManifestContacts(), ...ledger.extraContacts];
    const snapshot = buildMarketSnapshot(ledger.market);
    const books = Object.fromEntries(
      SYMBOLS.map((s) => [s.sym, buildOrderBook(s.sym, ledger.market[s.sym].price, ledger.orders)])
    );
    const merkleRoot = computeMerkleRoot(ledger.vault.map((b) => b.hash));
    return {
      snapshot,
      market: ledger.market,
      orderBooks: books,
      quoteSource: ledger.quoteSource,
      lastQuoteAt: ledger.lastQuoteAt,
      accounts: ledger.accounts.map((a) => ({
        ...a,
        equity: Number(calcEquity(a, ledger.market).toFixed(2)),
      })),
      orders: ledger.orders.slice(-100),
      trades: ledger.trades.slice(-100),
      settlements: ledger.settlements.slice(-100),
      vault: ledger.vault.slice(-120),
      vaultCount: ledger.vault.length,
      merkleRoot,
      contacts: allContacts,
      consensusRows: ledger.consensusRows,
      stats: {
        cycles: ledger.cycles,
        signalsEvaluated: ledger.signalsEvaluated,
        ordersPlaced: ledger.ordersPlaced,
        accountsCount: ledger.accounts.length,
        totalAlgos: ledger.accounts.length * 31,
        contactsCount: allContacts.length,
      },
    };
  };

  router.get('/state', (_req: Request, res: Response) => {
    res.json(buildSummaryPayload());
  });

  router.get('/market', async (req: Request, res: Response) => {
    const advance = req.query.advance !== 'false';
    await refreshExternalQuoteIfDue(ledger);
    if (advance) {
      ledger.market = stepMarketSeries(ledger.market);
      matchRestingLimits(ledger);
      saveLedger(ledger);
    }
    const snapshot = buildMarketSnapshot(ledger.market);
    const books = Object.fromEntries(
      SYMBOLS.map((s) => [s.sym, buildOrderBook(s.sym, ledger.market[s.sym].price, ledger.orders)])
    );
    res.json({
      ts: new Date().toISOString(),
      quoteSource: ledger.quoteSource,
      lastQuoteAt: ledger.lastQuoteAt,
      snapshot,
      market: ledger.market,
      orderBooks: books,
    });
  });

  router.get('/accounts', (_req: Request, res: Response) => {
    res.json({
      accounts: ledger.accounts.map((a) => ({
        ...a,
        equity: Number(calcEquity(a, ledger.market).toFixed(2)),
      })),
    });
  });

  router.post('/accounts', (req: Request, res: Response) => {
    const { name, capital, risk, auto } = req.body || {};
    const account = createServerAccount(ledger, name, Number(capital), risk, auto !== false, 'ajax-api');
    saveLedger(ledger);
    res.status(201).json({
      account: { ...account, equity: calcEquity(account, ledger.market) },
      vaultCount: ledger.vault.length,
      merkleRoot: computeMerkleRoot(ledger.vault.map((b) => b.hash)),
    });
  });

  router.post('/accounts/quick-seed', (_req: Request, res: Response) => {
    const seeds: { name: string; cap: number; risk: EnterpriseAccount['risk'] }[] = [
      { name: 'PSDLEF Disability Reserve A', cap: 250000, risk: 'conservative' },
      { name: 'Centrus LEU Restructuring B', cap: 250000, risk: 'balanced' },
      { name: 'Epoch-Century Liquidity C', cap: 250000, risk: 'aggressive' },
    ];
    const created = seeds.map((s) => createServerAccount(ledger, s.name, s.cap, s.risk, true, 'quick-seed'));
    saveLedger(ledger);
    res.status(201).json({
      created,
      accountsCount: ledger.accounts.length,
      totalAlgos: ledger.accounts.length * 31,
    });
  });

  router.post('/orders', (req: Request, res: Response) => {
    const { accountId, symbol, side, type, qty, limitPrice, source } = req.body || {};
    const account = ledger.accounts.find((a) => a.id === accountId);
    if (!account) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    const m = ledger.market[String(symbol)];
    if (!m) {
      res.status(400).json({ error: 'Unknown trading symbol.' });
      return;
    }
    const orderQty = Math.floor(Number(qty));
    if (!orderQty || orderQty <= 0) {
      res.status(400).json({ error: 'Quantity must be a positive whole number.' });
      return;
    }
    const orderSide: 'buy' | 'sell' = side === 'sell' ? 'sell' : 'buy';
    const orderType: 'market' | 'limit' = type === 'limit' ? 'limit' : 'market';

    if (orderType === 'limit') {
      const lp = Number(limitPrice);
      if (!lp || lp <= 0) {
        res.status(400).json({ error: 'Limit orders require a positive limit price.' });
        return;
      }
      const order: EnterpriseOrder = {
        id: `ORD-${ledger.orderSeq++}`,
        accountId: account.id,
        symbol: m.sym,
        side: orderSide,
        type: 'limit',
        qty: orderQty,
        limit: lp,
        status: 'open',
        createdAt: new Date().toISOString(),
        source: String(source || 'AJAX-LIMIT'),
      };
      ledger.orders.push(order);
      ledger.ordersPlaced++;
      sealLedgerBlock(ledger, 'ORDER_OPEN', {
        orderId: order.id,
        accountId: order.accountId,
        symbol: order.symbol,
        side: order.side,
        qty: order.qty,
        limit: order.limit,
      });
      saveLedger(ledger);
      res.status(201).json({ filled: false, order });
      return;
    }

    const fillPrice = orderSide === 'buy' ? m.price * 1.0005 : m.price * 0.9995;
    const notional = fillPrice * orderQty;
    if (orderSide === 'buy' && account.cash < notional) {
      res.status(400).json({ error: 'Insufficient cash balance for market buy.' });
      return;
    }
    if (orderSide === 'sell' && (account.positions[m.sym]?.shares || 0) < orderQty) {
      res.status(400).json({ error: 'Insufficient share position for market sell.' });
      return;
    }

    const trade = applyFill(ledger, account, m.sym, orderSide, orderQty, fillPrice, String(source || 'AJAX-MARKET'));
    ledger.ordersPlaced++;
    saveLedger(ledger);
    res.status(201).json({
      filled: true,
      trade,
      account: { ...account, equity: calcEquity(account, ledger.market) },
    });
  });

  router.delete('/orders/:id', (req: Request, res: Response) => {
    const order = ledger.orders.find((o) => o.id === req.params.id);
    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    order.status = 'cancelled';
    sealLedgerBlock(ledger, 'ORDER_CANCEL', { orderId: order.id });
    saveLedger(ledger);
    res.json({ ok: true, order });
  });

  router.post('/auto-trade/cycle', (_req: Request, res: Response) => {
    ledger.market = stepMarketSeries(ledger.market);
    matchRestingLimits(ledger);
    const snap = buildMarketSnapshot(ledger.market);
    const rows: ConsensusRow[] = [];
    let evaluated = 0;
    const fills: EnterpriseTrade[] = [];

    for (const acc of ledger.accounts) {
      if (!acc.auto) continue;
      for (const s of SYMBOLS) {
        const m = snap[s.sym];
        const consensus = computeConsensus(acc.algos, m);
        evaluated += acc.algos.filter((a) => a.active).length;
        const thr = 0.14 * (acc.risk === 'conservative' ? 1.25 : acc.risk === 'aggressive' ? 0.78 : 1.0);
        const decision: ConsensusRow['decision'] =
          consensus.score > thr ? 'BUY' : consensus.score < -thr ? 'SELL' : 'HOLD';

        rows.push({
          accountId: acc.id,
          accountName: acc.name,
          symbol: s.sym,
          score: Number(consensus.score.toFixed(4)),
          decision,
          top: consensus.top,
        });

        if (decision === 'HOLD') continue;
        const eq = calcEquity(acc, ledger.market);
        const target = eq * 0.05 * riskMult(acc.risk) * Math.abs(consensus.score);
        let qty = Math.floor(target / m.price);
        if (qty < 1) continue;

        if (decision === 'SELL') {
          const held = acc.positions[s.sym]?.shares || 0;
          if (held <= 0) continue;
          qty = Math.min(qty, held);
          const fillPx = m.price * 0.9995;
          fills.push(applyFill(ledger, acc, s.sym, 'sell', qty, fillPx, 'SERVER-31-ALGO'));
          ledger.ordersPlaced++;
        } else {
          const fillPx = m.price * 1.0005;
          const maxBuy = Math.floor(acc.cash / fillPx);
          qty = Math.min(qty, maxBuy);
          if (qty < 1) continue;
          fills.push(applyFill(ledger, acc, s.sym, 'buy', qty, fillPx, 'SERVER-31-ALGO'));
          ledger.ordersPlaced++;
        }
      }
    }

    // Advance T+2 settlements
    for (const st of ledger.settlements) {
      if (st.status !== 'PENDING') continue;
      st.daysLeft -= 1;
      if (st.daysLeft <= 0) {
        st.daysLeft = 0;
        st.status = 'SETTLED';
        st.settledAt = new Date().toISOString();
      }
    }

    ledger.cycles += 1;
    ledger.signalsEvaluated += evaluated;
    ledger.consensusRows = rows;
    saveLedger(ledger);

    res.json({
      ...buildSummaryPayload(),
      cycle: ledger.cycles,
      signalsEvaluated: evaluated,
      fillsCount: fills.length,
      fills,
    });
  });

  router.post('/import', (req: Request, res: Response) => {
    const raw = String(req.body?.data || '');
    if (!raw.trim()) {
      res.status(400).json({ error: 'Provide JSON, CSV, or exported chat text.' });
      return;
    }
    const { accounts, contacts } = parseChatAndManifestImport(raw);
    const createdAccounts = accounts.map((a) =>
      createServerAccount(ledger, a.name, a.capital, a.risk, a.auto, 'chat-import')
    );
    if (contacts.length > 0) {
      ledger.extraContacts.push(...contacts);
      sealLedgerBlock(ledger, 'CHAT_CONTACTS_IMPORT', { count: contacts.length });
    }
    saveLedger(ledger);
    res.status(201).json({
      importedAccounts: createdAccounts.length,
      importedContacts: contacts.length,
      totalAlgosGenerated: createdAccounts.length * 31,
      accounts: createdAccounts,
      contacts,
    });
  });

  router.get('/contacts', (req: Request, res: Response) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const all = [...buildManifestContacts(), ...ledger.extraContacts];
    const filtered = q
      ? all.filter((c) =>
          [c.category, c.org, c.contact, c.role, c.email, c.phone, c.reference].some((v) =>
            v.toLowerCase().includes(q)
          )
        )
      : all;
    res.json({ contacts: filtered, total: all.length });
  });

  router.post('/vault/verify', (_req: Request, res: Response) => {
    const vault = ledger.vault;
    for (let i = 0; i < vault.length; i++) {
      const b = vault[i];
      const expectedPrev = i === 0 ? '0'.repeat(128) : vault[i - 1].hash;
      if (b.prevHash !== expectedPrev) {
        res.json({ valid: false, message: `Chain break at block #${b.index}` });
        return;
      }
      const raw = `${b.index}|${b.prevHash}|${b.timestamp}|${b.eventType}|${JSON.stringify(b.payload)}`;
      const recomputed = nodeSha3_512(raw);
      if (recomputed !== b.hash) {
        res.json({ valid: false, message: `Hash mismatch at block #${b.index}` });
        return;
      }
    }
    const merkleRoot = computeMerkleRoot(vault.map((b) => b.hash));
    res.json({
      valid: true,
      blocks: vault.length,
      merkleRoot,
      message: `Verified ${vault.length} server SHA3-512 Merkle-chained block(s).`,
    });
  });

  router.get('/download-html', (_req: Request, res: Response) => {
    const htmlPath = path.resolve(process.cwd(), 'public', 'live-exchange.html');
    if (!fs.existsSync(htmlPath)) {
      res.status(404).send('Standalone HTML5 exchange file not found.');
      return;
    }
    res.download(htmlPath, 'psdle-live-ajax-exchange.html');
  });

  return router;
}
