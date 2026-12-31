import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  MarketSeries,
  EnterpriseAccount,
  EnterpriseOrder,
  EnterpriseTrade,
  SettlementRecord,
  MortarCohortClaimant,
  VaultBlock,
  EnterpriseAlert,
  ConsensusRow,
  SYMBOLS,
  initMarketSeries,
  stepMarketSeries,
  buildMarketSnapshot,
  genAlgos,
  hashStr,
  computeConsensus,
  riskMult,
  generateClaimantCohort,
  sha3_512Hex,
  computeMerkleRoot,
  topoSortDag,
  DagExecutionStep,
  CENTURY_CHARTER,
  verifyVaultChain,
} from '../lib/enterpriseEngine.ts';
import { runCobol, runCobolBatch, COBOL_PROGRAMS } from '../lib/cobolEngine.ts';

export type TextScale = 'std' | 'lg' | 'xl';

export interface AccessibilitySettings {
  textScale: TextScale;
  highContrast: boolean;
  reducedMotion: boolean;
  plainLanguage: boolean;
  confirmLargeTrades: boolean;
}

export interface LogEntry {
  ts: string;
  msg: string;
  level: 'info' | 'ok' | 'warn' | 'err' | 'cobol';
}

export type StressEventId = 'INFLATION' | 'SEIZURE' | 'QUANTUM' | 'LSH_DRIFT' | 'LIQUIDITY';

interface BoardMember {
  name: string;
  online: boolean;
  vetoes: number;
}

interface EnterpriseState {
  accounts: EnterpriseAccount[];
  orders: EnterpriseOrder[];
  trades: EnterpriseTrade[];
  settlements: SettlementRecord[];
  vault: VaultBlock[];
  claimants: MortarCohortClaimant[];
  cycles: number;
  signalsEvaluated: number;
  ordersPlaced: number;
  orderSeq: number;
  claimSeq: number;
  ssa: {
    fairnessJitter: number;
    deathsAverted: number;
    processedTotal: number;
    cohortScale: number;
  };
  enterprise: {
    corpus: number;
    allocation: { housing: number; energy: number; fixed: number; liquidity: number };
    yields: { housing: number; energy: number; fixed: number; liquidity: number };
    noi: number;
    spendCap: number;
    distributions: { backlog: number; solar: number; proSe: number; legal: number };
    corpusHistory: number[];
    sEroi: number;
  };
  custody: {
    collateralRatio: number;
    haircut: number;
    dtc: string;
  };
  board: Record<string, BoardMember>;
  breakers: {
    tripped: boolean;
    reason: string;
  };
  alerts: EnterpriseAlert[];
  cobol: {
    jobs: number;
    records: number;
    batches: number;
  };
  charterId: string;
  horizonYears: number;
  movingAverageCorpus: number;
  merkleRoot: string;
  dagSteps: DagExecutionStep[];
  stressLog: { ts: string; id: string; label: string }[];
}

const STORE_KEY = 'PSDLEF_ENTERPRISE_V2_CENTURY';
const A11Y_KEY = 'PSDLEF_A11Y_V1';

const DEFAULT_A11Y: AccessibilitySettings = {
  textScale: 'std',
  highContrast: false,
  reducedMotion: false,
  plainLanguage: true,
  confirmLargeTrades: true,
};

function computeMovingAvg(history: number[], fallback: number): number {
  const window = history.slice(-5);
  if (window.length === 0) return fallback;
  return window.reduce((s, v) => s + v, 0) / window.length;
}

function createInitialState(): EnterpriseState {
  const { claimants, nextSeq } = generateClaimantCohort(500, 1);
  const corpus = CENTURY_CHARTER.principal;
  const dyreo = runCobol('DYREO-ALLOC', { 'WS-CORPUS': corpus });
  const noi = dyreo.vars['WS-NOI']?.value ?? 64583333.33;
  const spendCap = corpus * CENTURY_CHARTER.spendCeilingRate;
  const dagSteps = topoSortDag();

  return {
    accounts: [],
    orders: [],
    trades: [],
    settlements: [],
    vault: [],
    claimants,
    cycles: 0,
    signalsEvaluated: 0,
    ordersPlaced: 0,
    orderSeq: 1,
    claimSeq: nextSeq,
    ssa: {
      fairnessJitter: 0.01,
      deathsAverted: 0,
      processedTotal: 0,
      cohortScale: 500,
    },
    enterprise: {
      corpus,
      allocation: { housing: 0.45, energy: 0.2, fixed: 0.25, liquidity: 0.1 },
      yields: { housing: 0.075, energy: 0.08, fixed: 0.05, liquidity: 0.0425 },
      noi,
      spendCap,
      distributions: {
        backlog: spendCap * 0.6,
        solar: spendCap * 0.25,
        proSe: spendCap * 0.1,
        legal: spendCap * 0.05,
      },
      corpusHistory: [corpus],
      sEroi: 0.78,
    },
    custody: {
      collateralRatio: 1.045,
      haircut: 0.02,
      dtc: 'DTC #0901',
    },
    board: {
      trustDirector: { name: 'Treasury Execution Committee (DYREO · $1B Corpus)', online: true, vetoes: 0 },
      distributionCommittee: { name: 'Distribution Grants Committee (60/25/10/5)', online: true, vetoes: 0 },
      trustProtector: { name: 'Constitutional Perpetuity Protector (3.5% Ceiling)', online: true, vetoes: 0 },
      judicialAuditor: { name: 'Cryptographic Audit Officer (SHA3-512 · ML-DSA-87)', online: true, vetoes: 0 },
    },
    breakers: {
      tripped: false,
      reason: '',
    },
    alerts: [],
    cobol: {
      jobs: 0,
      records: 0,
      batches: 0,
    },
    charterId: CENTURY_CHARTER.id,
    horizonYears: CENTURY_CHARTER.horizonYears,
    movingAverageCorpus: corpus,
    merkleRoot: '0'.repeat(128),
    dagSteps,
    stressLog: [],
  };
}

function loadState(): EnterpriseState {
  const base = createInitialState();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      ssa: { ...base.ssa, ...(parsed.ssa || {}) },
      enterprise: { ...base.enterprise, ...(parsed.enterprise || {}) },
      custody: { ...base.custody, ...(parsed.custody || {}) },
      board: { ...base.board, ...(parsed.board || {}) },
      breakers: { ...base.breakers, ...(parsed.breakers || {}) },
      cobol: { ...base.cobol, ...(parsed.cobol || {}) },
      claimants: Array.isArray(parsed.claimants) && parsed.claimants.length > 0 ? parsed.claimants : base.claimants,
    };
  } catch {
    return base;
  }
}

function loadA11y(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(A11Y_KEY);
    if (!raw) return DEFAULT_A11Y;
    return { ...DEFAULT_A11Y, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_A11Y;
  }
}

interface EnterpriseContextValue {
  state: EnterpriseState;
  market: Record<string, MarketSeries>;
  consensusRows: ConsensusRow[];
  selectedAccountId: string | null;
  setSelectedAccountId: (id: string | null) => void;
  feedRunning: boolean;
  enterpriseRunning: boolean;
  autoTradingEnabled: boolean;
  vaultStatus: string;
  toastMessage: string | null;
  liveAnnouncement: string;
  autoLogs: LogEntry[];
  cobolLogs: LogEntry[];
  stressLogs: LogEntry[];
  importLogs: LogEntry[];
  a11y: AccessibilitySettings;
  updateA11y: (patch: Partial<AccessibilitySettings>) => void;
  showToast: (msg: string) => void;
  accountEquity: (a: EnterpriseAccount) => number;
  startFeed: () => void;
  stopFeed: () => void;
  pollMarketOnce: () => void;
  startEnterprise: () => void;
  stopEnterprise: () => void;
  runEnterpriseCycle: () => void;
  toggleAutoTrading: (enabled: boolean) => void;
  runAutoTradeOnce: () => void;
  createAccount: (name: string, capital: number, risk: EnterpriseAccount['risk'], auto: boolean, source?: string) => Promise<EnterpriseAccount>;
  quickCreateThreeAccounts: () => Promise<void>;
  importAccountsFromText: (raw: string) => Promise<{ ok: boolean; count: number; error?: string }>;
  placeOrder: (
    accountId: string,
    symbol: string,
    side: 'buy' | 'sell',
    type: 'market' | 'limit',
    qty: number,
    limitPrice: number,
    source?: string
  ) => { ok: boolean; error?: string; filled?: boolean; price?: number };
  cancelOrder: (orderId: string) => void;
  clearBlotter: () => void;
  runMortarCycle: () => void;
  regenerateCohort: () => void;
  runCobolSingle: (program: string, inputs: Record<string, number>) => { output: string[]; error?: string };
  runCobolBatchDemo: (program: string) => { output: string[]; error?: string };
  tripBreaker: (reason: string) => void;
  resetBreakers: () => void;
  triggerStressEvent: (id: StressEventId) => void;
  verifyVault: () => Promise<{ valid: boolean; message: string; merkleRoot: string }>;
  purgeVault: () => void;
  resetToCharter: () => void;
}

const EnterpriseContext = createContext<EnterpriseContextValue | null>(null);

export const useEnterprise = () => {
  const ctx = useContext(EnterpriseContext);
  if (!ctx) throw new Error('useEnterprise must be used inside EnterpriseProvider');
  return ctx;
};

const nowTime = () => new Date().toISOString().split('T')[1].replace('Z', '').slice(0, 8);

export const EnterpriseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<EnterpriseState>(() => loadState());
  const [market, setMarket] = useState<Record<string, MarketSeries>>(() => initMarketSeries());
  const [consensusRows, setConsensusRows] = useState<ConsensusRow[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);
  const [feedRunning, setFeedRunning] = useState<boolean>(true);
  const [enterpriseRunning, setEnterpriseRunning] = useState<boolean>(false);
  const [autoTradingEnabled, setAutoTradingEnabled] = useState<boolean>(false);
  const [vaultStatus, setVaultStatus] = useState<string>('Ready');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');
  const [a11y, setA11y] = useState<AccessibilitySettings>(() => loadA11y());

  const [autoLogs, setAutoLogs] = useState<LogEntry[]>([
    { ts: nowTime(), msg: 'Exchange initialized. Create an account or use Guided Trade.', level: 'ok' },
  ]);
  const [cobolLogs, setCobolLogs] = useState<LogEntry[]>([]);
  const [stressLogs, setStressLogs] = useState<LogEntry[]>([]);
  const [importLogs, setImportLogs] = useState<LogEntry[]>([]);

  const stateRef = useRef(state);
  const marketRef = useRef(market);
  const autoRef = useRef(autoTradingEnabled);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    stateRef.current = state;
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    marketRef.current = market;
  }, [market]);

  useEffect(() => {
    autoRef.current = autoTradingEnabled;
  }, [autoTradingEnabled]);

  // Apply Accessibility settings to document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('a11y-scale-lg', 'a11y-scale-xl', 'a11y-high-contrast', 'a11y-reduced-motion');
    if (a11y.textScale === 'lg') root.classList.add('a11y-scale-lg');
    if (a11y.textScale === 'xl') root.classList.add('a11y-scale-xl');
    if (a11y.highContrast) root.classList.add('a11y-high-contrast');
    if (a11y.reducedMotion) root.classList.add('a11y-reduced-motion');
    try {
      localStorage.setItem(A11Y_KEY, JSON.stringify(a11y));
    } catch {
      // ignore
    }
  }, [a11y]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setLiveAnnouncement(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 3800);
  }, []);

  const pushLog = useCallback((setter: React.Dispatch<React.SetStateAction<LogEntry[]>>, msg: string, level: LogEntry['level'] = 'info') => {
    setter((prev) => [...prev.slice(-79), { ts: nowTime(), msg, level }]);
  }, []);

  const updateA11y = useCallback((patch: Partial<AccessibilitySettings>) => {
    setA11y((prev) => ({ ...prev, ...patch }));
  }, []);

  const accountEquity = useCallback((a: EnterpriseAccount) => {
    const curMarket = marketRef.current;
    let total = a.cash;
    for (const [sym, pos] of Object.entries(a.positions)) {
      const m = curMarket[sym];
      if (m && pos.shares > 0) total += pos.shares * m.price;
    }
    return total;
  }, []);

  const sealVault = useCallback(async (eventType: string, payload: Record<string, any>) => {
    const current = stateRef.current;
    const index = current.vault.length + 1;
    const timestamp = new Date().toISOString();
    const prevHash = current.vault.length === 0 ? '0'.repeat(128) : current.vault[current.vault.length - 1].hash;
    const hash = sha3_512Hex(`${index}|${prevHash}|${timestamp}|${eventType}|${JSON.stringify(payload)}`);
    const nextHashes = [...current.vault.map((b) => b.hash), hash];
    if (nextHashes.length > 500) nextHashes.shift();
    const merkleRoot = computeMerkleRoot(nextHashes);
    const block: VaultBlock = {
      index,
      timestamp,
      eventType,
      prevHash,
      hash,
      payload,
      attestation: 'ML-KEM-1024 / ML-DSA-87 (FIPS 203/204 · simulated)',
      algorithm: 'SHA3-512',
      merkleRoot,
    };
    setState((prev) => {
      const nextVault = [...prev.vault, block];
      if (nextVault.length > 500) nextVault.shift();
      return { ...prev, vault: nextVault, merkleRoot };
    });
    return block;
  }, []);

  // Boot genesis block once
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    if (stateRef.current.accounts.length > 0) {
      setSelectedAccountId(stateRef.current.accounts[0].id);
    }
    if (stateRef.current.vault.length === 0) {
      sealVault('CHARTER_GENESIS', {
        charterId: CENTURY_CHARTER.id,
        system: CENTURY_CHARTER.name,
        principal: CENTURY_CHARTER.principal,
        horizonYears: CENTURY_CHARTER.horizonYears,
        spendCeilingRate: CENTURY_CHARTER.spendCeilingRate,
        targetSeroi: CENTURY_CHARTER.targetSeroi,
        cryptoSuite: CENTURY_CHARTER.cryptoSuite,
        dagNodes: topoSortDag().length,
        cobolPrograms: Object.keys(COBOL_PROGRAMS).length,
      }).then(() => setVaultStatus('Verified'));
    } else {
      verifyVaultChain(stateRef.current.vault).then((res) => {
        setVaultStatus(res.valid ? 'Verified' : 'Error');
        setState((prev) => ({ ...prev, merkleRoot: res.merkleRoot }));
      });
    }
  }, [sealVault]);

  const canTradeCheck = useCallback(
    (s: EnterpriseState, mkt: Record<string, MarketSeries>, a: EnterpriseAccount, symbol: string, side: 'buy' | 'sell', qty: number) => {
      if (s.breakers.tripped) return { ok: false, reason: `Circuit breaker active: ${s.breakers.reason}` };
      if (s.custody.collateralRatio < 1.02) return { ok: false, reason: 'Collateral ratio below 1.02 minimum.' };
      const m = mkt[symbol];
      if (!m) return { ok: false, reason: 'Unknown symbol.' };
      const notional = m.price * qty;
      if (notional > 10000) {
        if (!s.board.trustDirector?.online) return { ok: false, reason: 'Trust Director HSM offline.' };
        if (!s.board.trustProtector?.online) return { ok: false, reason: 'Trust Protector HSM offline.' };
      }
      if (side === 'buy') {
        const eq = a.cash + Object.entries(a.positions).reduce((acc, [sy, p]) => acc + (mkt[sy]?.price || 0) * p.shares, 0);
        const cur = (a.positions[symbol]?.shares || 0) * m.price;
        if ((cur + notional) / Math.max(1, eq) > 0.2) {
          return { ok: false, reason: 'Position concentration limit (20% of equity) exceeded.' };
        }
      }
      return { ok: true };
    },
    []
  );

  const applyFillToState = useCallback(
    (
      s: EnterpriseState,
      accountId: string,
      symbol: string,
      side: 'buy' | 'sell',
      qty: number,
      price: number,
      source: string
    ): { nextState: EnterpriseState; trade: EnterpriseTrade } => {
      const notional = price * qty;
      const sigs = notional > 10000 ? ['Trust Director', 'Trust Protector'] : ['Desk'];
      const accounts = s.accounts.map((acc) => {
        if (acc.id !== accountId) return acc;
        const prevPos = acc.positions[symbol] || { shares: 0, avgPrice: 0 };
        const nextPos = { ...prevPos };
        let cash = acc.cash;
        if (side === 'buy') {
          cash -= notional;
          const ns = prevPos.shares + qty;
          nextPos.avgPrice = (prevPos.avgPrice * prevPos.shares + price * qty) / ns;
          nextPos.shares = ns;
        } else {
          cash += notional;
          nextPos.shares = Math.max(0, prevPos.shares - qty);
          if (nextPos.shares === 0) nextPos.avgPrice = 0;
        }
        return {
          ...acc,
          cash,
          positions: { ...acc.positions, [symbol]: nextPos },
        };
      });

      const trade: EnterpriseTrade = {
        ts: new Date().toISOString(),
        accountId,
        symbol,
        side,
        qty,
        price,
        notional,
        source,
        signatures: sigs,
      };
      const trades = [...s.trades, trade].slice(-200);
      const haircut = s.custody.haircut;
      const settlement: SettlementRecord = {
        id: `STL-${s.orderSeq}`,
        accountId,
        symbol,
        side,
        qty,
        price,
        notional,
        haircut: notional * haircut,
        margin: notional * haircut,
        daysLeft: 2,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      };
      return {
        nextState: {
          ...s,
          orderSeq: s.orderSeq + 1,
          accounts,
          trades,
          settlements: [...s.settlements, settlement].slice(-120),
        },
        trade,
      };
    },
    []
  );

  const placeOrder = useCallback(
    (
      accountId: string,
      symbol: string,
      side: 'buy' | 'sell',
      type: 'market' | 'limit',
      qtyRaw: number,
      limitPrice: number,
      source = 'MANUAL'
    ) => {
      const s = stateRef.current;
      const mkt = marketRef.current;
      const a = s.accounts.find((x) => x.id === accountId);
      if (!a) return { ok: false, error: 'Account not found. Create an account first.' };
      const m = mkt[symbol];
      if (!m) return { ok: false, error: 'Symbol not found.' };
      const qty = Math.floor(Number(qtyRaw));
      if (!qty || qty <= 0) return { ok: false, error: 'Enter a valid whole-share quantity.' };

      if (type === 'limit') {
        const lp = Number(limitPrice);
        if (!lp || lp <= 0) return { ok: false, error: 'Enter a valid limit price.' };
        const order: EnterpriseOrder = {
          id: `ORD-${s.orderSeq}`,
          accountId,
          symbol,
          side,
          type,
          qty,
          limit: lp,
          status: 'open',
          createdAt: new Date().toISOString(),
          source,
        };
        setState((prev) => ({
          ...prev,
          orderSeq: prev.orderSeq + 1,
          orders: [...prev.orders, order],
        }));
        return { ok: true, filled: false };
      }

      const bid = m.price * (1 - 0.0005);
      const ask = m.price * (1 + 0.0005);
      const fillPx = side === 'buy' ? ask : bid;
      const notional = fillPx * qty;
      if (side === 'buy' && a.cash < notional) return { ok: false, error: 'Insufficient cash balance.' };
      if (side === 'sell') {
        const p = a.positions[symbol];
        if (!p || p.shares < qty) return { ok: false, error: 'Insufficient shares to sell.' };
      }
      const chk = canTradeCheck(s, mkt, a, symbol, side, qty);
      if (!chk.ok) return { ok: false, error: chk.reason };

      const { nextState, trade } = applyFillToState(s, accountId, symbol, side, qty, fillPx, source);
      stateRef.current = nextState;
      setState(nextState);
      sealVault('ORDER_FILL', {
        accountId,
        symbol,
        side,
        qty,
        price: fillPx,
        source,
        sigs: trade.signatures,
      });
      return { ok: true, filled: true, price: fillPx };
    },
    [applyFillToState, canTradeCheck, sealVault]
  );

  const cancelOrder = useCallback(
    (orderId: string) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o)),
      }));
      showToast(`Order ${orderId} cancelled.`);
    },
    [showToast]
  );

  const clearBlotter = useCallback(() => {
    setState((prev) => ({ ...prev, trades: [] }));
    showToast('Trade blotter cleared.');
  }, [showToast]);

  const createAccount = useCallback(
    async (name: string, capital: number, risk: EnterpriseAccount['risk'], auto: boolean, source = 'manual') => {
      const id = `ACC-${String(stateRef.current.accounts.length + 1).padStart(3, '0')}`;
      const cap = Math.max(1000, Number(capital) || 100000);
      const seed = hashStr(`${id}|${name}|${cap}`);
      const algos = genAlgos(seed);
      const acc: EnterpriseAccount = {
        id,
        name: name.trim() || `Account ${stateRef.current.accounts.length + 1}`,
        capital: cap,
        cash: cap,
        risk,
        auto,
        seed,
        algos,
        positions: {},
        createdAt: new Date().toISOString(),
        source,
      };
      setState((prev) => ({ ...prev, accounts: [...prev.accounts, acc] }));
      setSelectedAccountId(id);
      await sealVault('ACCOUNT_CREATE', { id, name: acc.name, capital: cap, risk, algos: algos.length, seed });
      pushLog(setAutoLogs, `Account ${id} created — 31 algorithms generated (seed ${seed}).`, 'ok');
      return acc;
    },
    [pushLog, sealVault]
  );

  const quickCreateThreeAccounts = useCallback(async () => {
    const names: { name: string; cap: number; risk: EnterpriseAccount['risk'] }[] = [
      { name: 'McLaughlin Trust A', cap: 250000, risk: 'balanced' },
      { name: 'Disability Support Pool B', cap: 250000, risk: 'conservative' },
      { name: 'PSDLEF Solar Reserve C', cap: 250000, risk: 'balanced' },
    ];
    for (const item of names) {
      await createAccount(item.name, item.cap, item.risk, true, 'quick');
    }
    showToast('Created 3 accounts, each with 31 deterministic algorithms.');
  }, [createAccount, showToast]);

  const importAccountsFromText = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return { ok: false, count: 0, error: 'Paste JSON or CSV data first.' };
      let rows: { name: string; capital: number; risk: EnterpriseAccount['risk']; auto: boolean }[] = [];
      try {
        if (trimmed.startsWith('[')) {
          const parsed = JSON.parse(trimmed);
          rows = parsed.map((r: any, idx: number) => ({
            name: String(r.name || `Imported ${idx + 1}`),
            capital: Number(r.capital) || 100000,
            risk: r.risk === 'aggressive' || r.risk === 'conservative' ? r.risk : 'balanced',
            auto: r.auto !== false,
          }));
        } else {
          const lines = trimmed
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
          for (const line of lines) {
            if (line.toLowerCase().startsWith('name')) continue;
            const p = line.split(',').map((x) => x.trim());
            rows.push({
              name: p[0] || 'Imported Account',
              capital: Number(p[1]) || 100000,
              risk: p[2] === 'aggressive' || p[2] === 'conservative' ? p[2] : 'balanced',
              auto: (p[3] || 'true').toLowerCase() !== 'false',
            });
          }
        }
      } catch (e: any) {
        return { ok: false, count: 0, error: `Parse error: ${e.message}` };
      }
      if (!rows.length) return { ok: false, count: 0, error: 'No valid account rows found.' };
      for (const r of rows) {
        const a = await createAccount(r.name, r.capital, r.risk, r.auto, 'import');
        pushLog(setImportLogs, `Imported ${a.id} — ${a.name} ($${a.capital.toLocaleString()}) with 31 algorithms.`, 'ok');
      }
      showToast(`Imported ${rows.length} account(s).`);
      return { ok: true, count: rows.length };
    },
    [createAccount, pushLog, showToast]
  );

  const runMortarStepInternal = useCallback(() => {
    const s = stateRef.current;
    const pending = s.claimants.filter((c) => c.status === 'PENDING');
    if (pending.length === 0) return;

    const sample = pending.slice(0, 50);
    const results = runCobolBatch('MORTAR-PRIO', sample, {
      'WS-RM': 'rm',
      'WS-RV': 'rv',
      'WS-RT': 'rt',
      'WS-WAIT': 'waitDays',
    });

    const scoredMap = new Map<string, number>();
    sample.forEach((c, i) => {
      scoredMap.set(c.id, results[i].vars['WS-PRIO']?.value ?? 0);
    });

    const updated = s.claimants.map((c) => (scoredMap.has(c.id) ? { ...c, priority: scoredMap.get(c.id)! } : c));
    const sortedPending = updated.filter((c) => c.status === 'PENDING').sort((a, b) => b.priority - a.priority);
    const batchIds = new Set<string>();
    const benefits = new Map<string, number>();
    let newlyAverted = 0;

    for (const c of sortedPending.slice(0, 20)) {
      batchIds.add(c.id);
      const aime = 1500 + c.prs * 2500;
      const calc = runCobol('BENEFIT-CALC', { 'WS-AIME': aime });
      benefits.set(c.id, calc.vars['WS-BENEFIT']?.value ?? 0);
      if (c.rm > 0.6 && c.waitDays > 180) newlyAverted++;
    }

    const finalClaimants = updated.map((c) =>
      batchIds.has(c.id)
        ? { ...c, status: 'APPROVED' as const, benefit: benefits.get(c.id) ?? 0, approvedAt: new Date().toISOString() }
        : c
    );

    const dyreo = runCobol('DYREO-ALLOC', { 'WS-CORPUS': s.enterprise.corpus });
    const noi = dyreo.vars['WS-NOI']?.value ?? s.enterprise.noi;
    const nextHistory = [...s.enterprise.corpusHistory, s.enterprise.corpus].slice(-5);
    const movingAvgCorpus = computeMovingAvg(nextHistory, s.enterprise.corpus);
    const spendCap = movingAvgCorpus * CENTURY_CHARTER.spendCeilingRate;
    const dagSteps = topoSortDag();

    setState((prev) => ({
      ...prev,
      claimants: finalClaimants,
      movingAverageCorpus: movingAvgCorpus,
      dagSteps,
      ssa: {
        ...prev.ssa,
        deathsAverted: prev.ssa.deathsAverted + newlyAverted,
        processedTotal: prev.ssa.processedTotal + batchIds.size,
      },
      cobol: {
        ...prev.cobol,
        records: prev.cobol.records + sample.length,
        jobs: prev.cobol.jobs + 2,
      },
      enterprise: {
        ...prev.enterprise,
        noi,
        spendCap,
        corpusHistory: nextHistory,
        distributions: {
          backlog: spendCap * 0.6,
          solar: spendCap * 0.25,
          proSe: spendCap * 0.1,
          legal: spendCap * 0.05,
        },
      },
    }));
  }, []);

  const runMortarCycle = useCallback(() => {
    runMortarStepInternal();
    sealVault('MORTAR_CYCLE', {
      pendingRemaining: Math.max(0, stateRef.current.claimants.filter((c) => c.status === 'PENDING').length - 20),
      noi: stateRef.current.enterprise.noi,
    });
    showToast('MORTAR priority cycle processed with COBOL benefit calculation.');
  }, [runMortarStepInternal, sealVault, showToast]);

  const regenerateCohort = useCallback(() => {
    const { claimants, nextSeq } = generateClaimantCohort(500, stateRef.current.claimSeq);
    setState((prev) => ({
      ...prev,
      claimants,
      claimSeq: nextSeq,
      ssa: { ...prev.ssa, deathsAverted: 0, processedTotal: 0 },
    }));
    showToast('Regenerated 500-claimant SSA disability cohort.');
  }, [showToast]);

  const runCobolSingle = useCallback(
    (program: string, inputs: Record<string, number>) => {
      try {
        const res = runCobol(program, inputs);
        setState((prev) => ({
          ...prev,
          cobol: { ...prev.cobol, jobs: prev.cobol.jobs + 1, records: prev.cobol.records + 1 },
        }));
        pushLog(setCobolLogs, `${program} executed (${res.output.length} output lines).`, 'cobol');
        sealVault('COBOL_RUN', { program, inputs, output: res.output });
        return { output: res.output };
      } catch (e: any) {
        return { output: [], error: e.message };
      }
    },
    [pushLog, sealVault]
  );

  const runCobolBatchDemo = useCallback(
    (program: string) => {
      const p = COBOL_PROGRAMS[program];
      if (!p) return { output: [], error: 'Unknown program' };
      const numVars = Object.entries(p.vars);
      const recs: Record<string, number>[] = [];
      for (let i = 0; i < 25; i++) {
        const rec: Record<string, number> = {};
        numVars.forEach(([k, v]) => {
          rec[k] = +(v.value * (0.8 + Math.random() * 0.4)).toFixed(4);
        });
        recs.push(rec);
      }
      const map: Record<string, string> = {};
      numVars.forEach(([k]) => (map[k] = k));
      const results = runCobolBatch(program, recs, map);
      const lines: string[] = [];
      results.slice(0, 8).forEach((r, idx) => {
        lines.push(`Record ${idx + 1}: ${r.output.join(' | ')}`);
      });
      lines.push('... (25 records processed)');
      setState((prev) => ({
        ...prev,
        cobol: { ...prev.cobol, jobs: prev.cobol.jobs + 25, records: prev.cobol.records + 25 },
      }));
      pushLog(setCobolLogs, `Batch ${program}: 25 records processed.`, 'cobol');
      sealVault('COBOL_BATCH', { program, records: 25 });
      return { output: lines };
    },
    [pushLog, sealVault]
  );

  const addAlert = useCallback((type: string, msg: string, crit = false) => {
    setState((prev) => ({
      ...prev,
      alerts: [{ ts: new Date().toISOString(), type, msg, crit }, ...prev.alerts].slice(0, 60),
    }));
  }, []);

  const tripBreaker = useCallback(
    (reason: string) => {
      if (stateRef.current.breakers.tripped) return;
      setState((prev) => ({ ...prev, breakers: { tripped: true, reason } }));
      addAlert('BREAKER', `Circuit breaker tripped: ${reason}`, true);
      sealVault('BREAKER_TRIP', { reason });
      showToast(`Circuit breaker tripped: ${reason}`);
    },
    [addAlert, sealVault, showToast]
  );

  const resetBreakers = useCallback(() => {
    setState((prev) => ({ ...prev, breakers: { tripped: false, reason: '' } }));
    addAlert('BREAKER', 'Circuit breakers reset and armed.', false);
    sealVault('BREAKER_RESET', {});
    showToast('Circuit breakers reset.');
  }, [addAlert, sealVault, showToast]);

  const triggerStressEvent = useCallback(
    (id: StressEventId) => {
      const labels: Record<StressEventId, string> = {
        INFLATION: 'High Inflation (>8%)',
        SEIZURE: 'Legislative Seizure Attempt',
        QUANTUM: 'Quantum Decryption Attack',
        LSH_DRIFT: 'LSH Hash Bucket Drift',
        LIQUIDITY: 'Liquidity Crunch',
      };
      if (id === 'INFLATION') {
        setState((prev) => ({
          ...prev,
          enterprise: { ...prev.enterprise, allocation: { housing: 0.5, energy: 0.25, fixed: 0.2, liquidity: 0.05 } },
        }));
        addAlert('INFLATION', 'DYREO shifted to CPI-linked real assets (housing 50%, energy 25%).');
        pushLog(setStressLogs, 'Inflation (>8%): allocation shifted to real assets.', 'warn');
      } else if (id === 'SEIZURE') {
        setState((prev) => ({
          ...prev,
          board: {
            ...prev.board,
            trustProtector: { ...prev.board.trustProtector, vetoes: prev.board.trustProtector.vetoes + 1 },
          },
        }));
        addAlert('SEIZURE', 'UDTA Purpose Trust + 5th Amendment Takings shield invoked; Trust Protector veto logged.', true);
        pushLog(setStressLogs, 'Legislative seizure blocked by Trust Protector veto.', 'err');
      } else if (id === 'QUANTUM') {
        addAlert('QUANTUM', 'ML-KEM-1024 + ML-DSA-87 re-key simulated; no data exposed.');
        pushLog(setStressLogs, 'Quantum attack test: FIPS 203/204 re-key completed.', 'ok');
        sealVault('QUANTUM_REKEY', { algs: ['ML-KEM-1024', 'ML-DSA-87'] });
      } else if (id === 'LSH_DRIFT') {
        setState((prev) => ({
          ...prev,
          ssa: { ...prev.ssa, fairnessJitter: Math.min(0.05, +(prev.ssa.fairnessJitter + 0.02).toFixed(3)) },
        }));
        addAlert('LSH', 'Fairness jitter increased to prevent demographic clustering drift.');
        pushLog(setStressLogs, 'LSH drift detected: fairness jitter increased.', 'warn');
      } else if (id === 'LIQUIDITY') {
        setState((prev) => ({
          ...prev,
          enterprise: {
            ...prev.enterprise,
            allocation: {
              ...prev.enterprise.allocation,
              liquidity: Math.min(0.15, +(prev.enterprise.allocation.liquidity + 0.05).toFixed(2)),
            },
          },
        }));
        addAlert('LIQUIDITY', 'Liquidity buffer expanded toward 15% safety threshold.');
        pushLog(setStressLogs, 'Liquidity crunch: cash buffer expanded.', 'warn');
      }
      setState((prev) => ({
        ...prev,
        stressLog: [{ ts: new Date().toISOString(), id, label: labels[id] }, ...prev.stressLog].slice(0, 40),
      }));
      sealVault('STRESS_EVENT', { id, label: labels[id] });
      showToast(`Stress test executed: ${labels[id]}`);
    },
    [addAlert, pushLog, sealVault, showToast]
  );

  const runAutoTradeCycleInternal = useCallback(() => {
    const s = stateRef.current;
    const snap = buildMarketSnapshot(marketRef.current);
    const rows: ConsensusRow[] = [];
    let evaluated = 0;
    let ordersCount = 0;

    for (const a of s.accounts) {
      if (!a.auto) continue;
      for (const symDef of SYMBOLS) {
        const m = snap[symDef.sym];
        const c = computeConsensus(a.algos, m);
        evaluated += a.algos.filter((x) => x.active).length;
        const thr = 0.15 * (a.risk === 'conservative' ? 1.3 : a.risk === 'aggressive' ? 0.8 : 1.0);
        const dec: ConsensusRow['decision'] = c.score > thr ? 'BUY' : c.score < -thr ? 'SELL' : 'HOLD';
        rows.push({
          accountId: a.id,
          accountName: a.name,
          symbol: symDef.sym,
          score: c.score,
          decision: dec,
          top: c.top,
        });
        if (dec === 'HOLD') continue;
        const eq = accountEquity(a);
        const target = eq * 0.05 * riskMult(a.risk) * Math.abs(c.score);
        let qty = Math.floor(target / m.price);
        if (qty < 1) continue;
        if (dec === 'SELL') {
          const p = a.positions[symDef.sym];
          if (!p || p.shares <= 0) continue;
          qty = Math.min(qty, p.shares);
        } else {
          const maxA = Math.floor(a.cash / (m.price * 1.001));
          qty = Math.min(qty, maxA);
          if (qty < 1) continue;
        }
        const res = placeOrder(a.id, symDef.sym, dec === 'BUY' ? 'buy' : 'sell', 'market', qty, 0, 'AUTO-31-ALGO');
        if (res.ok) {
          ordersCount++;
          pushLog(setAutoLogs, `${a.id} ${dec} ${qty} ${symDef.sym} @ $${m.price.toFixed(2)} (score ${c.score.toFixed(3)})`, 'ok');
        } else {
          pushLog(setAutoLogs, `Skipped ${a.id} ${dec} ${symDef.sym}: ${res.error}`, 'warn');
        }
      }
    }

    setConsensusRows(rows);
    setState((prev) => ({
      ...prev,
      signalsEvaluated: prev.signalsEvaluated + evaluated,
      ordersPlaced: prev.ordersPlaced + ordersCount,
    }));
  }, [accountEquity, placeOrder, pushLog]);

  const processOpenLimitsAndSettlements = useCallback((nextMarket: Record<string, MarketSeries>) => {
    setState((prev) => {
      let s = { ...prev };
      const remainingOrders = s.orders.map((o) => {
        if (o.status !== 'open') return o;
        const m = nextMarket[o.symbol];
        const a = s.accounts.find((x) => x.id === o.accountId);
        if (!m || !a) return o;
        const shouldFill = (o.side === 'buy' && m.price <= o.limit) || (o.side === 'sell' && m.price >= o.limit);
        if (!shouldFill) return o;
        if (o.side === 'buy' && a.cash < o.limit * o.qty) return { ...o, status: 'rejected' as const };
        if (o.side === 'sell' && (a.positions[o.symbol]?.shares || 0) < o.qty) return { ...o, status: 'rejected' as const };
        const filled = applyFillToState(s, o.accountId, o.symbol, o.side, o.qty, o.limit, o.source || 'LIMIT');
        s = filled.nextState;
        return { ...o, status: 'filled' as const };
      });
      return { ...s, orders: remainingOrders };
    });
  }, [applyFillToState]);

  const runEnterpriseCycle = useCallback(() => {
    const nextMarket = stepMarketSeries(marketRef.current);
    marketRef.current = nextMarket;
    setMarket(nextMarket);
    processOpenLimitsAndSettlements(nextMarket);

    setState((prev) => ({
      ...prev,
      cycles: prev.cycles + 1,
      settlements: prev.settlements.map((st) => {
        if (st.status !== 'PENDING') return st;
        const nextDays = st.daysLeft - 1;
        return nextDays <= 0
          ? { ...st, daysLeft: 0, status: 'SETTLED', settledAt: new Date().toISOString() }
          : { ...st, daysLeft: nextDays };
      }),
    }));

    if (autoRef.current) runAutoTradeCycleInternal();
    runMortarStepInternal();

    const nextCycle = stateRef.current.cycles + 1;
    if (nextCycle % 5 === 0) {
      const acc = runCobol('ACCRUAL-30-360', { 'WS-PAR': 350000000, 'WS-DAYS': 142 });
      const stl = runCobol('SETTLE-T2', { 'WS-NOTIONAL': 1000000 });
      setState((prev) => ({
        ...prev,
        cobol: { ...prev.cobol, batches: prev.cobol.batches + 1, jobs: prev.cobol.jobs + 2 },
      }));
      pushLog(
        setCobolLogs,
        `Batch cycle: Accrued $${(acc.vars['WS-ACCRUAL']?.value ?? 0).toLocaleString()} · Settled $${(stl.vars['WS-SETTLED']?.value ?? 0).toLocaleString()}`,
        'cobol'
      );
    }
  }, [processOpenLimitsAndSettlements, pushLog, runAutoTradeCycleInternal, runMortarStepInternal]);

  const pollMarketOnce = useCallback(() => {
    const nextMarket = stepMarketSeries(marketRef.current);
    marketRef.current = nextMarket;
    setMarket(nextMarket);
    processOpenLimitsAndSettlements(nextMarket);
  }, [processOpenLimitsAndSettlements]);

  // Live 1s market feed timer
  useEffect(() => {
    if (!feedRunning) return;
    const id = window.setInterval(pollMarketOnce, 1000);
    return () => window.clearInterval(id);
  }, [feedRunning, pollMarketOnce]);

  // Autonomous 3s enterprise loop
  useEffect(() => {
    if (!enterpriseRunning) return;
    const id = window.setInterval(runEnterpriseCycle, 3000);
    return () => window.clearInterval(id);
  }, [enterpriseRunning, runEnterpriseCycle]);

  const startFeed = useCallback(() => {
    setFeedRunning(true);
    showToast('Live market feed started.');
  }, [showToast]);

  const stopFeed = useCallback(() => {
    setFeedRunning(false);
    showToast('Live market feed paused.');
  }, [showToast]);

  const startEnterprise = useCallback(() => {
    setEnterpriseRunning(true);
    sealVault('ENTERPRISE_START', {
      accounts: stateRef.current.accounts.length,
      claimants: stateRef.current.claimants.length,
    });
    showToast('Autonomous enterprise loop started (3s cycle).');
  }, [sealVault, showToast]);

  const stopEnterprise = useCallback(() => {
    setEnterpriseRunning(false);
    sealVault('ENTERPRISE_STOP', { cycles: stateRef.current.cycles });
    showToast('Autonomous enterprise loop paused.');
  }, [sealVault, showToast]);

  const toggleAutoTrading = useCallback(
    (enabled: boolean) => {
      setAutoTradingEnabled(enabled);
      if (enabled && !enterpriseRunning) setEnterpriseRunning(true);
      pushLog(setAutoLogs, enabled ? 'Auto-trading enabled in enterprise loop.' : 'Auto-trading paused.', enabled ? 'ok' : 'warn');
      showToast(enabled ? 'Auto-trading started.' : 'Auto-trading paused.');
    },
    [enterpriseRunning, pushLog, showToast]
  );

  const runAutoTradeOnce = useCallback(() => {
    pollMarketOnce();
    runAutoTradeCycleInternal();
    setState((prev) => ({ ...prev, cycles: prev.cycles + 1 }));
    showToast('Auto-trading cycle completed.');
  }, [pollMarketOnce, runAutoTradeCycleInternal, showToast]);

  const verifyVault = useCallback(async () => {
    const res = await verifyVaultChain(stateRef.current.vault);
    setVaultStatus(res.valid ? 'Verified' : 'Error');
    setState((prev) => ({ ...prev, merkleRoot: res.merkleRoot }));
    showToast(res.message);
    return res;
  }, [showToast]);

  const purgeVault = useCallback(() => {
    setState((prev) => ({ ...prev, vault: [], merkleRoot: '0'.repeat(128) }));
    setVaultStatus('Empty');
    showToast('Audit vault cleared.');
  }, [showToast]);

  const resetToCharter = useCallback(() => {
    const fresh = createInitialState();
    stateRef.current = fresh;
    setState(fresh);
    setSelectedAccountId(null);
    sealVault('CHARTER_RESET', {
      charterId: CENTURY_CHARTER.id,
      principal: CENTURY_CHARTER.principal,
      spendCeilingRate: CENTURY_CHARTER.spendCeilingRate,
      targetSeroi: CENTURY_CHARTER.targetSeroi,
    });
    showToast(`Reset to Charter ${CENTURY_CHARTER.id} ($1B principal, 3.5% ceiling).`);
  }, [sealVault, showToast]);

  return (
    <EnterpriseContext.Provider
      value={{
        state,
        market,
        consensusRows,
        selectedAccountId,
        setSelectedAccountId,
        feedRunning,
        enterpriseRunning,
        autoTradingEnabled,
        vaultStatus,
        toastMessage,
        liveAnnouncement,
        autoLogs,
        cobolLogs,
        stressLogs,
        importLogs,
        a11y,
        updateA11y,
        showToast,
        accountEquity,
        startFeed,
        stopFeed,
        pollMarketOnce,
        startEnterprise,
        stopEnterprise,
        runEnterpriseCycle,
        toggleAutoTrading,
        runAutoTradeOnce,
        createAccount,
        quickCreateThreeAccounts,
        importAccountsFromText,
        placeOrder,
        cancelOrder,
        clearBlotter,
        runMortarCycle,
        regenerateCohort,
        runCobolSingle,
        runCobolBatchDemo,
        tripBreaker,
        resetBreakers,
        triggerStressEvent,
        verifyVault,
        purgeVault,
        resetToCharter,
      }}
    >
      {children}
      {/* Screen-reader live region for announcements */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
      {/* Visible accessible toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[90] max-w-md px-4 py-3 rounded-lg bg-[#101724] border border-sky-500/60 text-sm text-slate-100 shadow-2xl"
        >
          {toastMessage}
        </div>
      )}
    </EnterpriseContext.Provider>
  );
};
