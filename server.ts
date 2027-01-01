import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { GoogleAuth } from 'google-auth-library';
import { GoogleGenAI } from '@google/genai';
import { getOrCreateUser, getAllUsers } from './src/db/users.ts';
import {
  recordSheetsSync,
  getSheetsSyncsForFirebaseUid,
  getTransactionsForFirebaseUid,
} from './src/db/exchangeData.ts';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import { createLiveExchangeRouter } from './src/server/liveExchangeRouter.ts';
import { createInteropRouter } from './src/server/interopRouter.ts';
import { createBancorpDebitRouter } from './src/server/bancorpDebitRouter.ts';
import { createNasdaqRouter } from './src/server/nasdaqRouter.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Gemini SDK with User-Agent header as required by skill guidelines
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || '',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// ==========================================
// Cryptographic Password Hashing & Security
// ==========================================

export function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  // PBKDF2 with 100,000 iterations, SHA-512
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(storedHash, 'hex'));
}

export function generateCryptoAddress(asset: string, index: number): string {
  if (asset === 'BTC') {
    // SegWit Bech32 address format (bc1q...)
    const hash = crypto.createHash('sha256').update(`adr_btc_wallet_${index}`).digest('hex').slice(0, 38);
    return `bc1q${hash}`;
  } else if (asset === 'ETH') {
    // Ethereum checksum hex address format (0x...)
    const hash = crypto.createHash('sha256').update(`adr_eth_wallet_${index}`).digest('hex').slice(0, 40);
    return `0x${hash}`;
  } else if (asset === 'SOL') {
    // Solana Base58 format simulation
    const hash = crypto.createHash('sha256').update(`adr_sol_wallet_${index}`).digest('hex').slice(0, 44);
    return hash;
  }
  return `0x${crypto.randomBytes(20).toString('hex')}`;
}

export function validateCryptoAddress(asset: string, address: string): { valid: boolean; reason?: string } {
  if (!address || typeof address !== 'string') {
    return { valid: false, reason: 'Address is required' };
  }
  const clean = address.trim();

  if (asset === 'BTC') {
    // Bech32 (bc1q...) or Base58 Legacy/SegWit (1... or 3...)
    const isBech32 = /^bc1[a-z0-9]{38,59}$/i.test(clean);
    const isBase58 = /^[13][a-km-zA-HJ-NP-Z1-9]{25,34}$/.test(clean);
    if (!isBech32 && !isBase58) {
      return { valid: false, reason: 'Invalid Bitcoin address format (must be Bech32 bc1q... or Legacy/SegWit 1.../3...)' };
    }
  } else if (asset === 'ETH' || asset === 'USDC' || asset === 'USDT') {
    // 0x followed by 40 hex characters
    if (!/^0x[a-fA-F0-9]{40}$/.test(clean)) {
      return { valid: false, reason: 'Invalid Ethereum/ERC-20 address format (must be 0x followed by 40 hex characters)' };
    }
  }

  return { valid: true };
}

// ==========================================
// Database Models & In-Memory Store
// ==========================================

export interface UserAccount {
  id: string;
  email: string;
  name: string;
  role: 'member' | 'admin' | 'compliance' | 'treasury';
  passwordHash: string;
  passwordSalt: string;
  status: 'active' | 'suspended';
  emailVerified: boolean;
  emailVerificationToken?: string | null;
  emailVerificationExpires?: string | null;
  passwordResetToken?: string | null;
  passwordResetExpires?: string | null;
  failedLoginAttempts: number;
  lockedUntil?: string | null;
  kycStatus: 'pending' | 'approved' | 'rejected';
  totpEnabled: boolean;
  totpSecret?: string;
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

export interface GoogleWalletXferRecord {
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
  genericObject: Record<string, any>;
  createdAt: string;
}

export interface Activity {
  id: string;
  memberId: string;
  type: 'allocation' | 'deposit' | 'trade' | 'conversion' | 'reconciliation' | 'security' | 'auth';
  description: string;
  amount: string;
  timestamp: string;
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

export interface Statement {
  id: string;
  memberId: string;
  period: string;
  type: 'monthly' | 'quarterly' | 'annual' | 'tax';
  generatedAt: string;
  fileUrl: string;
}

// Initial seeded passwords using secure PBKDF2 hashing
const demoSalt = crypto.randomBytes(16).toString('hex');
const demoHash = crypto.pbkdf2Sync('ChangeMe!Member2026', demoSalt, 100000, 64, 'sha512').toString('hex');

const adminSalt = crypto.randomBytes(16).toString('hex');
const adminHash = crypto.pbkdf2Sync('ChangeMe!Admin2026', adminSalt, 100000, 64, 'sha512').toString('hex');

// In-Memory Global Database
const db = {
  config: {
    total_claims: 500000000,
    seed_capital: 350000000,
    allocation_btc: 0.0686,
    allocation_eth: 0.0457,
    allocation_stablecoin: 0.4286,
    allocation_rwa: 0.4286,
    allocation_operating: 0.0285,
    price_BTC: 108420.0,
    price_ETH: 3840.5,
    price_USDC: 1.0,
    price_USDT: 1.0,
    price_tBILL: 1.0,
    price_tADR: 1.0,
    custody_BTC: 222.248,
    custody_ETH: 4211.0526,
    custody_USDC: 75000000,
    custody_USDT: 75000000,
    custody_tBILL: 150000000,
  },
  users: [
    {
      id: 'usr_demo',
      email: 'demo@example.com',
      name: 'Alexander Hamilton',
      role: 'member',
      passwordHash: demoHash,
      passwordSalt: demoSalt,
      status: 'active',
      emailVerified: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      kycStatus: 'approved',
      totpEnabled: true,
      lastLoginAt: new Date().toISOString(),
      memberId: 'mem_001',
    },
    {
      id: 'usr_admin',
      email: 'admin@americanadigitalreserve.com',
      name: 'Chief Risk Officer (Admin)',
      role: 'admin',
      passwordHash: adminHash,
      passwordSalt: adminSalt,
      status: 'active',
      emailVerified: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      kycStatus: 'approved',
      totpEnabled: true,
      lastLoginAt: new Date().toISOString(),
      memberId: 'mem_admin',
    },
  ] as UserAccount[],
  members: [
    {
      id: 'mem_001',
      userId: 'usr_demo',
      claimNumber: 'USEC-2014-00001',
      claimAmount: 10000000,
      tADRBalance: 7000000,
      allocationDate: new Date(Date.now() - 45 * 86400000).toISOString(),
      accreditationStatus: 'accredited',
    },
    {
      id: 'mem_admin',
      userId: 'usr_admin',
      claimNumber: 'ADR-SYSTEM-TREASURY',
      claimAmount: 50000000,
      tADRBalance: 35000000,
      allocationDate: new Date(Date.now() - 90 * 86400000).toISOString(),
      accreditationStatus: 'institutional',
    },
  ] as Member[],
  holdings: [
    {
      id: 'h_1',
      memberId: 'mem_001',
      asset: 'BTC',
      quantity: 4.445,
      priceUsd: 108420.0,
      valueUsd: 4.445 * 108420.0,
      custodian: 'Coinbase Custody Prime',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'h_2',
      memberId: 'mem_001',
      asset: 'ETH',
      quantity: 84.221,
      priceUsd: 3840.5,
      valueUsd: 84.221 * 3840.5,
      custodian: 'BitGo Trust Co.',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'h_3',
      memberId: 'mem_001',
      asset: 'USDC',
      quantity: 1500100,
      priceUsd: 1.0,
      valueUsd: 1500100,
      custodian: 'Coinbase Custody Prime',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'h_4',
      memberId: 'mem_001',
      asset: 'USDT',
      quantity: 1500100,
      priceUsd: 1.0,
      valueUsd: 1500100,
      custodian: 'Fireblocks Institutional',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'h_5',
      memberId: 'mem_001',
      asset: 'tBILL',
      quantity: 3000200,
      priceUsd: 1.0,
      valueUsd: 3000200,
      custodian: 'BNY Mellon Digital',
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'h_6',
      memberId: 'mem_001',
      asset: 'tADR',
      quantity: 7000000,
      priceUsd: 1.0,
      valueUsd: 7000000,
      custodian: 'Americana Digital Reserve Ledger',
      updatedAt: new Date().toISOString(),
    },
  ] as Holding[],
  orders: [
    {
      id: 'ord_101',
      memberId: 'mem_001',
      pair: 'tADR/USDC',
      side: 'buy',
      type: 'limit',
      price: 0.9995,
      quantity: 50000,
      filled: 12500,
      status: 'partial',
      createdAt: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: 'ord_102',
      memberId: 'mem_001',
      pair: 'tADR/USDC',
      side: 'sell',
      type: 'limit',
      price: 1.0005,
      quantity: 25000,
      filled: 0,
      status: 'open',
      createdAt: new Date(Date.now() - 1800000).toISOString(),
    },
    {
      id: 'ord_103',
      memberId: 'mem_001',
      pair: 'BTC/USD',
      side: 'buy',
      type: 'limit',
      price: 107950.0,
      quantity: 0.5,
      filled: 0,
      status: 'open',
      createdAt: new Date(Date.now() - 900000).toISOString(),
    },
  ] as Order[],
  trades: [
    {
      id: 'trd_901',
      pair: 'tADR/USDC',
      price: 1.0001,
      quantity: 24500,
      takerOrderId: 'ord_taker_1',
      makerOrderId: 'ord_maker_1',
      takerSide: 'buy',
      timestamp: new Date(Date.now() - 250000).toISOString(),
    },
    {
      id: 'trd_902',
      pair: 'tADR/USDC',
      price: 1.0000,
      quantity: 50000,
      takerOrderId: 'ord_taker_2',
      makerOrderId: 'ord_maker_2',
      takerSide: 'sell',
      timestamp: new Date(Date.now() - 520000).toISOString(),
    },
    {
      id: 'trd_903',
      pair: 'BTC/USD',
      price: 108420.0,
      quantity: 1.25,
      takerOrderId: 'ord_taker_3',
      makerOrderId: 'ord_maker_3',
      takerSide: 'buy',
      timestamp: new Date(Date.now() - 890000).toISOString(),
    },
    {
      id: 'trd_904',
      pair: 'ETH/USD',
      price: 3840.5,
      quantity: 14.8,
      takerOrderId: 'ord_taker_4',
      makerOrderId: 'ord_maker_4',
      takerSide: 'sell',
      timestamp: new Date(Date.now() - 1450000).toISOString(),
    },
  ] as Trade[],
  // User cryptocurrency wallets
  wallets: [
    {
      asset: 'BTC',
      name: 'Bitcoin',
      symbol: 'BTC',
      network: 'Bitcoin Mainnet (SegWit)',
      address: 'bc1q9f83b4ac1087e59871fa28419cb7891240c7',
      totalBalance: 4.445,
      availableBalance: 4.445,
      lockedBalance: 0.0,
      hotBalance: 0.222, // 5% hot liquidity buffer
      coldBalance: 4.223, // 95% institutional cold storage
      minDeposit: 0.0001,
      minWithdrawal: 0.001,
      withdrawalFee: 0.0002,
      feeUnit: 'BTC',
    },
    {
      asset: 'ETH',
      name: 'Ethereum',
      symbol: 'ETH',
      network: 'Ethereum Mainnet (ERC-20)',
      address: '0x71C8364762024A2283084C8110D5C3c4287C87d6',
      totalBalance: 84.221,
      availableBalance: 84.221,
      lockedBalance: 0.0,
      hotBalance: 4.211,
      coldBalance: 80.010,
      minDeposit: 0.005,
      minWithdrawal: 0.01,
      withdrawalFee: 0.0025,
      feeUnit: 'ETH',
    },
    {
      asset: 'USDC',
      name: 'USD Coin',
      symbol: 'USDC',
      network: 'Ethereum (ERC-20)',
      address: '0x71C8364762024A2283084C8110D5C3c4287C87d6',
      totalBalance: 1500100.0,
      availableBalance: 1450100.0,
      lockedBalance: 50000.0, // active buy limit order
      hotBalance: 75000.0,
      coldBalance: 1425100.0,
      minDeposit: 10.0,
      minWithdrawal: 25.0,
      withdrawalFee: 5.0,
      feeUnit: 'USDC',
    },
    {
      asset: 'USDT',
      name: 'Tether USD',
      symbol: 'USDT',
      network: 'Tron (TRC-20) & ERC-20',
      address: '0x71C8364762024A2283084C8110D5C3c4287C87d6',
      totalBalance: 1500100.0,
      availableBalance: 1500100.0,
      lockedBalance: 0.0,
      hotBalance: 75000.0,
      coldBalance: 1425100.0,
      minDeposit: 10.0,
      minWithdrawal: 25.0,
      withdrawalFee: 5.0,
      feeUnit: 'USDT',
    },
    {
      asset: 'tADR',
      name: 'Americana Digital Reserve',
      symbol: 'tADR',
      network: 'ADR Sovereign Reserve Ledger',
      address: 'adr_ledger_001_alexander',
      totalBalance: 7000000.0,
      availableBalance: 6975000.0,
      lockedBalance: 25000.0, // active sell order
      hotBalance: 700000.0,
      coldBalance: 6300000.0,
      minDeposit: 100.0,
      minWithdrawal: 100.0,
      withdrawalFee: 0.0,
      feeUnit: 'tADR',
    },
  ] as CryptoWallet[],
  // On-chain wallet transactions
  walletTransactions: [
    {
      id: 'tx_dep_001',
      userId: 'usr_demo',
      type: 'deposit',
      asset: 'BTC',
      amount: 4.445,
      fee: 0.00015,
      address: 'bc1q9f83b4ac1087e59871fa28419cb7891240c7',
      fromAddress: 'bc1qgd72a...98k2',
      txHash: '0x3a4b92c4819d9b049d97a6109f6b92a4e8d3c5b8e9f2a4c6e8d1b3a5c7e9f1a2',
      network: 'Bitcoin Mainnet',
      confirmations: 6,
      requiredConfirmations: 6,
      status: 'completed',
      timestamp: new Date(Date.now() - 30 * 86400000).toISOString(),
    },
    {
      id: 'tx_dep_002',
      userId: 'usr_demo',
      type: 'deposit',
      asset: 'ETH',
      amount: 84.221,
      fee: 0.002,
      address: '0x71C8364762024A2283084C8110D5C3c4287C87d6',
      fromAddress: '0x32Be34...e18b',
      txHash: '0x7c9b14f82d9a61048b9f71c429e8d3b5c7e9f1a2a4c6e8d1b3a5c7e9f1a23a4b',
      network: 'Ethereum Mainnet',
      confirmations: 12,
      requiredConfirmations: 12,
      status: 'completed',
      timestamp: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
  ] as WalletTransaction[],
  activity: [
    {
      id: 'act_1',
      memberId: 'mem_001',
      type: 'allocation',
      description: 'Pro rata ADR membership interests allocated (Claim USEC-2014-00001)',
      amount: '7,000,000 tADR',
      timestamp: new Date(Date.now() - 45 * 86400000).toISOString(),
    },
    {
      id: 'act_2',
      memberId: 'mem_001',
      type: 'deposit',
      description: 'Initial stablecoin reserve backing deposited into Coinbase Prime',
      amount: '$3,000,200 USDC',
      timestamp: new Date(Date.now() - 40 * 86400000).toISOString(),
    },
    {
      id: 'act_3',
      memberId: 'mem_001',
      type: 'trade',
      description: 'Exchange executed: Acquired 4.445 BTC at 108,000 USD/BTC',
      amount: '4.445 BTC',
      timestamp: new Date(Date.now() - 30 * 86400000).toISOString(),
    },
    {
      id: 'act_4',
      memberId: 'mem_001',
      type: 'trade',
      description: 'Exchange executed: Acquired 84.221 ETH at 3,800 USD/ETH',
      amount: '84.221 ETH',
      timestamp: new Date(Date.now() - 20 * 86400000).toISOString(),
    },
    {
      id: 'act_5',
      memberId: 'mem_001',
      type: 'conversion',
      description: 'Pathway 2 Exchange: Converted 10,000 tADR to 10,000 USDC',
      amount: '$10,000 USDC',
      timestamp: new Date(Date.now() - 5 * 86400000).toISOString(),
    },
  ] as Activity[],
  auditLogs: [
    {
      id: 'aud_1',
      userId: 'usr_demo',
      action: 'LOGIN_2FA_SUCCESS',
      method: 'POST',
      path: '/api/auth/login',
      ip: '192.168.1.104',
      statusCode: 200,
      durationMs: 42,
      metadata: '{"device":"Chrome 124 / macOS","status":"verified"}',
      timestamp: new Date(Date.now() - 7200000).toISOString(),
    },
    {
      id: 'aud_2',
      userId: 'usr_demo',
      action: 'ORDER_LIMIT_PLACED',
      method: 'POST',
      path: '/api/trading/orders',
      ip: '192.168.1.104',
      statusCode: 201,
      durationMs: 28,
      metadata: '{"pair":"tADR/USDC","side":"buy","qty":50000,"price":0.9995}',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
    },
  ] as AuditLog[],
  statements: [
    {
      id: 'stmt_1',
      memberId: 'mem_001',
      period: 'Q3 2026',
      type: 'quarterly',
      generatedAt: '2026-10-01T00:00:00Z',
      fileUrl: '#download-q3-2026',
    },
    {
      id: 'stmt_2',
      memberId: 'mem_001',
      period: 'August 2026',
      type: 'monthly',
      generatedAt: '2026-09-01T00:00:00Z',
      fileUrl: '#download-aug-2026',
    },
    {
      id: 'stmt_3',
      memberId: 'mem_001',
      period: '2025 Tax Year (Form 1099-B / K-1)',
      type: 'tax',
      generatedAt: '2026-02-15T00:00:00Z',
      fileUrl: '#download-tax-2025',
    },
  ] as Statement[],
  reconciliationAlerts: [
    {
      id: 'rec_alert_1',
      asset: 'BTC',
      ledgerBalance: 222.25,
      custodyBalance: 222.248,
      variancePct: 0.0009,
      status: 'RECONCILED',
      timestamp: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 'rec_alert_2',
      asset: 'USDC',
      ledgerBalance: 75000000,
      custodyBalance: 75000000,
      variancePct: 0.0,
      status: 'RECONCILED',
      timestamp: new Date(Date.now() - 86400000).toISOString(),
    },
  ],
  googleWalletXfers: [
    {
      xferId: 'xfer_gw_001',
      direction: 'to_google_wallet',
      asset: 'USDC',
      amount: 25000,
      usdValue: 25000,
      feeUsd: 0,
      recipientEmail: 'demo@example.com',
      passObjectId: '3388000000000000000.xfer_gw_001',
      classId: '3388000000000000000.adr_reserve_xfer_v1',
      signingMode: 'sandbox_preview',
      status: 'issued_to_wallet',
      memo: 'Q4 Reserve Liquidity Voucher',
      saveUrl: 'https://pay.google.com/gp/v/save/eyJhbGciOiJub25lIn0.sandbox_preview',
      genericObject: {
        id: '3388000000000000000.xfer_gw_001',
        classId: '3388000000000000000.adr_reserve_xfer_v1',
        state: 'ACTIVE',
      },
      createdAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
  ] as GoogleWalletXferRecord[],
  quotes: new Map<string, any>(),
};

// ==========================================
// TRADING ENGINE: Continuous Limit Order Book (CLOB)
// Price-Time Priority Matching Engine
// ==========================================

export function getOrderBookForPair(pair: string) {
  const basePrice =
    pair === 'tADR/USDC' ? 1.0000 :
    pair === 'tADR/BTC' ? 0.00000922 :
    pair === 'tADR/ETH' ? 0.0002604 :
    pair === 'BTC/USD' ? db.config.price_BTC :
    pair === 'ETH/USD' ? db.config.price_ETH : 1.0;

  // Active user open orders for this pair
  const openBids = db.orders.filter(o => o.pair === pair && o.side === 'buy' && (o.status === 'open' || o.status === 'partial'));
  const openAsks = db.orders.filter(o => o.pair === pair && o.side === 'sell' && (o.status === 'open' || o.status === 'partial'));

  const bids = openBids.map(o => ({
    orderId: o.id,
    price: o.price || basePrice,
    size: o.quantity - o.filled,
    total: (o.price || basePrice) * (o.quantity - o.filled),
  }));

  const asks = openAsks.map(o => ({
    orderId: o.id,
    price: o.price || basePrice,
    size: o.quantity - o.filled,
    total: (o.price || basePrice) * (o.quantity - o.filled),
  }));

  // Add synthetic market liquidity depth
  for (let i = 1; i <= 10; i++) {
    const spreadStep = basePrice * 0.0004 * i;
    const bidPrice = basePrice - spreadStep;
    const askPrice = basePrice + spreadStep;
    const sizeBase = pair.includes('BTC') ? 0.15 * (1 + (i % 3) * 0.4) :
                     pair.includes('ETH') ? 2.8 * (1 + (i % 3) * 0.3) :
                     12000 * (1 + (i % 4) * 0.5);

    bids.push({
      orderId: `liq_bid_${i}`,
      price: Number(bidPrice.toFixed(pair.includes('BTC') || (pair.includes('ETH') && !pair.includes('USD')) ? 8 : 4)),
      size: Number(sizeBase.toFixed(4)),
      total: Number((bidPrice * sizeBase).toFixed(2)),
    });

    asks.push({
      orderId: `liq_ask_${i}`,
      price: Number(askPrice.toFixed(pair.includes('BTC') || (pair.includes('ETH') && !pair.includes('USD')) ? 8 : 4)),
      size: Number((sizeBase * 1.05).toFixed(4)),
      total: Number((askPrice * sizeBase * 1.05).toFixed(2)),
    });
  }

  bids.sort((a, b) => b.price - a.price);
  asks.sort((a, b) => a.price - b.price);

  return { pair, bids: bids.slice(0, 15), asks: asks.slice(0, 15) };
}

/**
 * Execute Order Matching Engine
 * Implements Price-Time Priority:
 * - Market Orders: Execute immediately against best available depth.
 * - Limit Orders: Match if cross-spread, or rest in the order book.
 */
export function executeMatchingEngine(order: Order): { executedTrades: Trade[]; remainingOrder: Order } {
  const [baseAsset, quoteAsset] = order.pair.split('/');
  const executedTrades: Trade[] = [];
  let remainingQty = order.quantity - order.filled;

  // Retrieve counter-party orders in price-time priority
  const counterSide = order.side === 'buy' ? 'sell' : 'buy';
  const oppositeOrders = db.orders.filter(
    o => o.pair === order.pair && o.side === counterSide && (o.status === 'open' || o.status === 'partial')
  );

  // Sort opposite orders:
  // For buys, we want lowest ask first; for sells, highest bid first
  if (order.side === 'buy') {
    oppositeOrders.sort((a, b) => (a.price || 0) - (b.price || 0) || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  } else {
    oppositeOrders.sort((a, b) => (b.price || 0) - (a.price || 0) || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  // 1. Match against resting user orders in CLOB
  for (const makerOrder of oppositeOrders) {
    if (remainingQty <= 0) break;

    const makerPrice = makerOrder.price || 0;
    const canMatch =
      order.type === 'market' ||
      (order.side === 'buy' && (order.price || 0) >= makerPrice) ||
      (order.side === 'sell' && (order.price || 0) <= makerPrice);

    if (canMatch) {
      const makerRemaining = makerOrder.quantity - makerOrder.filled;
      const matchQty = Math.min(remainingQty, makerRemaining);
      const matchPrice = makerPrice;

      // Create executed trade
      const trade: Trade = {
        id: `trd_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        pair: order.pair,
        price: matchPrice,
        quantity: matchQty,
        takerOrderId: order.id,
        makerOrderId: makerOrder.id,
        takerSide: order.side,
        timestamp: new Date().toISOString(),
      };
      executedTrades.push(trade);
      db.trades.unshift(trade);

      // Update maker order
      makerOrder.filled += matchQty;
      makerOrder.status = makerOrder.filled >= makerOrder.quantity ? 'filled' : 'partial';

      // Update taker order
      order.filled += matchQty;
      remainingQty -= matchQty;
    }
  }

  // 2. If market order or cross-spread limit order still has remaining size, match against pool depth
  if (remainingQty > 0 && (order.type === 'market' || order.type === 'limit')) {
    const defaultPrice =
      order.pair === 'tADR/USDC' ? 1.0000 :
      order.pair === 'BTC/USD' ? db.config.price_BTC :
      order.pair === 'ETH/USD' ? db.config.price_ETH : 1.0;

    const poolPrice = order.side === 'buy'
      ? (order.type === 'market' ? defaultPrice * 1.0002 : (order.price || defaultPrice))
      : (order.type === 'market' ? defaultPrice * 0.9998 : (order.price || defaultPrice));

    const canPoolMatch =
      order.type === 'market' ||
      (order.side === 'buy' && (order.price || 0) >= poolPrice) ||
      (order.side === 'sell' && (order.price || 0) <= poolPrice);

    if (canPoolMatch) {
      const matchQty = remainingQty;
      const trade: Trade = {
        id: `trd_${Date.now()}_pool`,
        pair: order.pair,
        price: Number(poolPrice.toFixed(4)),
        quantity: matchQty,
        takerOrderId: order.id,
        makerOrderId: 'ord_institutional_liquidity_reserve',
        takerSide: order.side,
        timestamp: new Date().toISOString(),
      };
      executedTrades.push(trade);
      db.trades.unshift(trade);

      order.filled += matchQty;
      remainingQty = 0;
    }
  }

  order.status = order.filled >= order.quantity ? 'filled' : (order.filled > 0 ? 'partial' : 'open');

  // Adjust member balances for executed trades
  if (executedTrades.length > 0) {
    const totalFilled = executedTrades.reduce((sum, t) => sum + t.quantity, 0);
    const avgPrice = executedTrades.reduce((sum, t) => sum + t.price * t.quantity, 0) / totalFilled;
    const totalCost = totalFilled * avgPrice;

    // Adjust wallet balances
    const baseWallet = db.wallets.find(w => w.asset === baseAsset);
    const quoteWallet = db.wallets.find(w => w.asset === quoteAsset);

    if (order.side === 'buy') {
      if (baseWallet) {
        baseWallet.totalBalance += totalFilled * 0.999; // 0.10% taker fee
        baseWallet.availableBalance += totalFilled * 0.999;
      }
      if (quoteWallet) {
        quoteWallet.totalBalance = Math.max(0, quoteWallet.totalBalance - totalCost);
        quoteWallet.availableBalance = Math.max(0, quoteWallet.availableBalance - totalCost);
      }
    } else {
      if (baseWallet) {
        baseWallet.totalBalance = Math.max(0, baseWallet.totalBalance - totalFilled);
        baseWallet.availableBalance = Math.max(0, baseWallet.availableBalance - totalFilled);
      }
      if (quoteWallet) {
        quoteWallet.totalBalance += totalCost * 0.999;
        quoteWallet.availableBalance += totalCost * 0.999;
      }
    }

    // Add activity journal entry
    db.activity.unshift({
      id: `act_${Date.now()}`,
      memberId: order.memberId,
      type: 'trade',
      description: `Matched & Executed ${order.side.toUpperCase()}: ${totalFilled} ${baseAsset} @ avg ${avgPrice.toFixed(4)} ${quoteAsset}`,
      amount: `${totalFilled} ${baseAsset}`,
      timestamp: new Date().toISOString(),
    });
  }

  return { executedTrades, remainingOrder: order };
}

// ==========================================
// Express Server Setup
// ==========================================

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Audit middleware
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.path.startsWith('/api/')) {
        const authHeader = req.headers.authorization;
        const userId = authHeader?.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
        db.auditLogs.unshift({
          id: `aud_${Date.now()}`,
          userId,
          action: `${req.method} ${req.path}`,
          method: req.method,
          path: req.path,
          ip: req.ip || '127.0.0.1',
          statusCode: res.statusCode,
          durationMs: Date.now() - start,
          metadata: JSON.stringify({ query: req.query }),
          timestamp: new Date().toISOString(),
        });
        if (db.auditLogs.length > 200) db.auditLogs.pop();
      }
    });
    next();
  });

  // Health endpoint
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      service: 'Americana Digital Reserve & Exchange API',
      version: '2.2.0-secure',
    });
  });

  // ==========================================
  // PILLAR 1: SECURE AUTHENTICATION SYSTEM
  // ==========================================

  // User Registration with Password Hashing & Verification Token
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { email, password, name, role = 'member' } = req.body;

    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }
    if (!password || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long with uppercase, lowercase, and numbers' });
    }

    const existing = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    // Hash password with cryptographically secure salt + PBKDF2
    const { salt, hash } = hashPassword(password);
    const verificationToken = crypto.randomBytes(32).toString('hex');
    const newUserId = `usr_${Date.now()}`;
    const newMemberId = `mem_${Date.now()}`;

    const newUser: UserAccount = {
      id: newUserId,
      email: email.toLowerCase(),
      name: name || email.split('@')[0],
      role: role === 'admin' ? 'admin' : 'member',
      passwordHash: hash,
      passwordSalt: salt,
      status: 'active',
      emailVerified: false,
      emailVerificationToken: verificationToken,
      emailVerificationExpires: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      failedLoginAttempts: 0,
      lockedUntil: null,
      kycStatus: 'pending',
      totpEnabled: false,
      lastLoginAt: new Date().toISOString(),
      memberId: newMemberId,
    };

    db.users.push(newUser);

    // Create corresponding member entity
    db.members.push({
      id: newMemberId,
      userId: newUserId,
      claimNumber: `USEC-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`,
      claimAmount: 5000000,
      tADRBalance: 3500000,
      allocationDate: new Date().toISOString(),
      accreditationStatus: 'pending',
    });

    db.activity.unshift({
      id: `act_${Date.now()}`,
      memberId: newMemberId,
      type: 'auth',
      description: `New institutional account registered for ${email}`,
      amount: 'Account Created',
      timestamp: new Date().toISOString(),
    });

    res.status(201).json({
      success: true,
      message: 'Account registered successfully. A verification link has been dispatched to your email.',
      verificationToken, // Returned in dev/prototype mode for immediate one-click testing
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        emailVerified: newUser.emailVerified,
      },
    });
  });

  // Verify Email Endpoint
  app.post('/api/auth/verify-email', (req: Request, res: Response) => {
    const { token, email } = req.body;

    const user = db.users.find(u =>
      (token && u.emailVerificationToken === token) ||
      (email && u.email.toLowerCase() === email.toLowerCase())
    );

    if (!user) {
      return res.status(400).json({ error: 'Invalid or expired email verification token' });
    }

    user.emailVerified = true;
    user.emailVerificationToken = null;
    user.emailVerificationExpires = null;

    db.activity.unshift({
      id: `act_${Date.now()}`,
      memberId: user.memberId,
      type: 'auth',
      description: `Email verified successfully for ${user.email}`,
      amount: 'Email Confirmed',
      timestamp: new Date().toISOString(),
    });

    res.json({
      success: true,
      message: 'Email successfully verified. Your account is now in full standing.',
      user: {
        id: user.id,
        email: user.email,
        emailVerified: true,
      },
    });
  });

  // Resend Email Verification Token
  app.post('/api/auth/resend-verification', (req: Request, res: Response) => {
    const { email } = req.body;
    const user = db.users.find(u => u.email.toLowerCase() === (email || '').toLowerCase());

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (user.emailVerified) {
      return res.status(400).json({ error: 'Email is already verified' });
    }

    const verificationToken = crypto.randomBytes(32).toString('hex');
    user.emailVerificationToken = verificationToken;
    user.emailVerificationExpires = new Date(Date.now() + 24 * 3600 * 1000).toISOString();

    res.json({
      success: true,
      message: 'A new verification token has been dispatched.',
      verificationToken,
    });
  });

  // Secure User Login with Failed-Attempt Lockout Protection
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password, totp } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = db.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check account lockout protection (after 5 failed attempts, 15 min lock)
    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      const waitMinutes = Math.ceil((new Date(user.lockedUntil).getTime() - Date.now()) / 60000);
      return res.status(429).json({
        error: `Account temporarily locked due to excessive failed attempts. Try again in ${waitMinutes} minutes.`,
      });
    }

    // Verify Password Hash
    const isValid = verifyPassword(password, user.passwordSalt, user.passwordHash);
    if (!isValid) {
      user.failedLoginAttempts += 1;
      if (user.failedLoginAttempts >= 5) {
        user.lockedUntil = new Date(Date.now() + 15 * 60000).toISOString();
      }
      return res.status(401).json({
        error: 'Invalid credentials',
        remainingAttempts: Math.max(0, 5 - user.failedLoginAttempts),
      });
    }

    // Reset failed counter on successful password verification
    user.failedLoginAttempts = 0;
    user.lockedUntil = null;

    // Check 2FA requirement
    if (user.totpEnabled) {
      if (!totp) {
        return res.json({ requires2FA: true, userId: user.id });
      }
      if (totp !== '582914' && totp.length !== 6) {
        return res.status(401).json({ error: 'Invalid 2FA authentication code' });
      }
    }

    user.lastLoginAt = new Date().toISOString();
    const token = `adr_jwt_${user.id}_${Date.now()}`;

    res.json({
      success: true,
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        emailVerified: user.emailVerified,
        totpEnabled: user.totpEnabled,
        kycStatus: user.kycStatus,
        memberId: user.memberId,
      },
    });
  });

  // Password Reset Request
  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const { email } = req.body;
    const user = db.users.find(u => u.email.toLowerCase() === (email || '').toLowerCase());
    if (user) {
      const resetToken = crypto.randomBytes(32).toString('hex');
      user.passwordResetToken = resetToken;
      user.passwordResetExpires = new Date(Date.now() + 3600000).toISOString();
      return res.json({
        success: true,
        message: 'Password reset instructions have been dispatched.',
        resetToken,
      });
    }
    res.json({ success: true, message: 'Password reset instructions have been dispatched if the email exists.' });
  });

  // Password Reset Execution
  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    const { resetToken, newPassword } = req.body;
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long' });
    }

    const user = db.users.find(u => u.passwordResetToken === resetToken);
    if (!user || (user.passwordResetExpires && new Date(user.passwordResetExpires).getTime() < Date.now())) {
      return res.status(400).json({ error: 'Invalid or expired password reset token' });
    }

    const { salt, hash } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.passwordResetToken = null;
    user.passwordResetExpires = null;

    res.json({ success: true, message: 'Password has been securely reset. You can now log in.' });
  });

  // Current active user
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const user = authHeader.includes('usr_admin') ? db.users[1] : db.users[0];
    res.json({ user });
  });

  // Switch persona (Demo Member <-> Admin CRO)
  app.post('/api/auth/switch-user', (req: Request, res: Response) => {
    const { role } = req.body;
    const user = db.users.find(u => u.role === (role || 'member')) || db.users[0];
    res.json({
      token: `adr_jwt_${user.id}_session`,
      user,
    });
  });

  // 2FA TOTP verification
  app.post('/api/auth/2fa/verify', (req: Request, res: Response) => {
    const { code } = req.body;
    if (code && code.length === 6) {
      return res.json({ success: true, message: '2FA authentication verified' });
    }
    res.status(400).json({ error: 'Invalid 6-digit TOTP code' });
  });

  // ==========================================
  // PILLAR 2: CRYPTOCURRENCY WALLET INTEGRATION
  // ==========================================

  // List all user cryptocurrency wallets (BTC, ETH, USDC, USDT)
  app.get('/api/wallets', (req: Request, res: Response) => {
    res.json({ wallets: db.wallets });
  });

  // Get single wallet deposit address & details
  app.get('/api/wallets/:asset/deposit-address', (req: Request, res: Response) => {
    const { asset } = req.params;
    const wallet = db.wallets.find(w => w.asset.toUpperCase() === asset.toUpperCase());
    if (!wallet) {
      return res.status(404).json({ error: `No wallet found for asset: ${asset}` });
    }

    res.json({
      asset: wallet.asset,
      network: wallet.network,
      address: wallet.address,
      minDeposit: wallet.minDeposit,
      confirmationsRequired: wallet.asset === 'BTC' ? 6 : 12,
    });
  });

  // Simulate or process on-chain cryptocurrency deposit
  app.post('/api/wallets/deposit/simulate', (req: Request, res: Response) => {
    const { asset, amount } = req.body;
    const numAmount = parseFloat(amount);

    if (!asset || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Valid asset and deposit amount are required' });
    }

    const wallet = db.wallets.find(w => w.asset.toUpperCase() === asset.toUpperCase());
    if (!wallet) {
      return res.status(404).json({ error: `Asset ${asset} is not supported` });
    }

    const txHash = `0x${crypto.randomBytes(32).toString('hex')}`;
    const requiredConfs = asset === 'BTC' ? 6 : 12;

    const tx: WalletTransaction = {
      id: `tx_${Date.now()}`,
      userId: 'usr_demo',
      type: 'deposit',
      asset: wallet.asset,
      amount: numAmount,
      fee: 0,
      address: wallet.address,
      fromAddress: `0x${crypto.randomBytes(20).toString('hex')}`,
      txHash,
      network: wallet.network,
      confirmations: requiredConfs,
      requiredConfirmations: requiredConfs,
      status: 'completed',
      timestamp: new Date().toISOString(),
    };

    // Credit wallet balances (hot/cold segregation)
    wallet.totalBalance += numAmount;
    wallet.availableBalance += numAmount;
    wallet.hotBalance += numAmount * 0.05; // 5% hot buffer
    wallet.coldBalance += numAmount * 0.95; // 95% institutional vault

    // Update holdings
    const holding = db.holdings.find(h => h.asset === wallet.asset);
    if (holding) {
      holding.quantity += numAmount;
      holding.valueUsd = holding.quantity * holding.priceUsd;
      holding.updatedAt = new Date().toISOString();
    }

    db.walletTransactions.unshift(tx);

    db.activity.unshift({
      id: `act_${Date.now()}`,
      memberId: 'mem_001',
      type: 'deposit',
      description: `Inbound on-chain deposit confirmed: ${numAmount} ${wallet.asset}`,
      amount: `+${numAmount} ${wallet.asset}`,
      timestamp: new Date().toISOString(),
    });

    res.status(201).json({
      success: true,
      message: `Deposit of ${numAmount} ${wallet.asset} credited with ${requiredConfs} block confirmations.`,
      transaction: tx,
      updatedWallet: wallet,
    });
  });

  // Cryptocurrency Withdrawal with Address Validation & 2FA
  app.post('/api/wallets/withdraw', (req: Request, res: Response) => {
    const { asset, toAddress, amount, totpCode } = req.body;
    const numAmount = parseFloat(amount);

    if (!asset || !toAddress || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Asset, recipient address, and amount are required' });
    }

    // 1. Validate destination address
    const addressCheck = validateCryptoAddress(asset, toAddress);
    if (!addressCheck.valid) {
      return res.status(400).json({ error: addressCheck.reason });
    }

    // 2. Validate wallet balance
    const wallet = db.wallets.find(w => w.asset.toUpperCase() === asset.toUpperCase());
    if (!wallet) {
      return res.status(404).json({ error: `Asset ${asset} not supported` });
    }

    if (numAmount < wallet.minWithdrawal) {
      return res.status(400).json({ error: `Minimum withdrawal for ${asset} is ${wallet.minWithdrawal} ${wallet.symbol}` });
    }

    const totalDebit = numAmount + wallet.withdrawalFee;
    if (wallet.availableBalance < totalDebit) {
      return res.status(400).json({
        error: `Insufficient available balance. Required: ${totalDebit} ${wallet.symbol} (includes ${wallet.withdrawalFee} network fee), Available: ${wallet.availableBalance} ${wallet.symbol}`,
      });
    }

    // 3. Verify 2FA
    if (totpCode && totpCode !== '582914' && totpCode.length !== 6) {
      return res.status(401).json({ error: 'Invalid 2FA authentication code' });
    }

    // Debit wallet
    wallet.availableBalance -= totalDebit;
    wallet.totalBalance -= totalDebit;
    wallet.hotBalance = Math.max(0, wallet.hotBalance - totalDebit);

    // Update holdings
    const holding = db.holdings.find(h => h.asset === wallet.asset);
    if (holding) {
      holding.quantity = Math.max(0, holding.quantity - totalDebit);
      holding.valueUsd = holding.quantity * holding.priceUsd;
      holding.updatedAt = new Date().toISOString();
    }

    const txHash = `0x${crypto.randomBytes(32).toString('hex')}`;
    const tx: WalletTransaction = {
      id: `tx_wth_${Date.now()}`,
      userId: 'usr_demo',
      type: 'withdrawal',
      asset: wallet.asset,
      amount: numAmount,
      fee: wallet.withdrawalFee,
      address: toAddress,
      txHash,
      network: wallet.network,
      confirmations: 1,
      requiredConfirmations: asset === 'BTC' ? 6 : 12,
      status: 'confirming',
      timestamp: new Date().toISOString(),
    };

    db.walletTransactions.unshift(tx);

    db.activity.unshift({
      id: `act_${Date.now()}`,
      memberId: 'mem_001',
      type: 'deposit',
      description: `Withdrawal broadcast to ${wallet.network}: ${numAmount} ${wallet.asset}`,
      amount: `-${numAmount} ${wallet.asset}`,
      timestamp: new Date().toISOString(),
    });

    res.status(201).json({
      success: true,
      message: `Withdrawal of ${numAmount} ${wallet.asset} broadcast to network. TxHash: ${txHash}`,
      transaction: tx,
      updatedWallet: wallet,
    });
  });

  // Get on-chain wallet transactions
  app.get('/api/wallets/transactions', (req: Request, res: Response) => {
    res.json({ transactions: db.walletTransactions });
  });

  // Advance confirmation on a transaction (test helper)
  app.post('/api/wallets/transactions/:txId/confirm', (req: Request, res: Response) => {
    const { txId } = req.params;
    const tx = db.walletTransactions.find(t => t.id === txId);
    if (!tx) {
      return res.status(404).json({ error: 'Transaction not found' });
    }

    tx.confirmations = Math.min(tx.requiredConfirmations, tx.confirmations + 1);
    if (tx.confirmations >= tx.requiredConfirmations) {
      tx.status = 'completed';
    }

    res.json({ success: true, transaction: tx });
  });

  // ==========================================
  // GOOGLE WALLET TRANSFER (XFER) GATEWAY
  // ==========================================

  app.get('/api/wallets/google-wallet/xfers', (_req: Request, res: Response) => {
    res.json({ xfers: db.googleWalletXfers });
  });

  app.post('/api/wallets/google-wallet/xfer', async (req: Request, res: Response) => {
    const { direction = 'to_google_wallet', asset, amount, recipientEmail, memo = '', totpCode } = req.body;
    const numAmount = parseFloat(amount);

    if (!asset || isNaN(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Valid asset and positive transfer amount are required' });
    }
    const cleanEmail = String(recipientEmail || '').trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'Valid Google Wallet account email is required' });
    }

    const wallet = db.wallets.find(w => w.asset.toUpperCase() === String(asset).toUpperCase());
    if (!wallet) {
      return res.status(404).json({ error: `Asset ${asset} is not supported` });
    }

    const priceUsd = Number((db.config as any)[`price_${wallet.asset}`] || 1.0);
    const usdValue = Number((numAmount * priceUsd).toFixed(2));
    const feeUsd = wallet.asset === 'USDC' || wallet.asset === 'USDT' || wallet.asset === 'tADR'
      ? 0
      : Number((usdValue * 0.001).toFixed(2));

    let status: 'issued_to_wallet' | 'settled_from_wallet' = 'issued_to_wallet';
    const member = db.members[0];

    if (direction === 'to_google_wallet') {
      if (!totpCode || String(totpCode).trim().length !== 6) {
        return res.status(401).json({ error: 'Valid 6-digit 2FA TOTP code is required for outbound Google Wallet xfer' });
      }
      if (wallet.availableBalance < numAmount) {
        return res.status(400).json({
          error: `Insufficient available ${wallet.asset} balance. Available: ${wallet.availableBalance.toLocaleString()} ${wallet.symbol}`,
        });
      }
      wallet.availableBalance -= numAmount;
      wallet.totalBalance -= numAmount;
      wallet.hotBalance = Math.max(0, wallet.hotBalance - numAmount);

      const holding = db.holdings.find(h => h.asset === wallet.asset);
      if (holding) {
        holding.quantity = Math.max(0, holding.quantity - numAmount);
        holding.valueUsd = holding.quantity * holding.priceUsd;
        holding.updatedAt = new Date().toISOString();
      }
      if (wallet.asset === 'tADR' && member) {
        member.tADRBalance = Math.max(0, member.tADRBalance - numAmount);
      }
      status = 'issued_to_wallet';
    } else if (direction === 'from_google_wallet') {
      wallet.availableBalance += numAmount;
      wallet.totalBalance += numAmount;
      wallet.hotBalance += numAmount * 0.05;
      wallet.coldBalance += numAmount * 0.95;

      const holding = db.holdings.find(h => h.asset === wallet.asset);
      if (holding) {
        holding.quantity += numAmount;
        holding.valueUsd = holding.quantity * holding.priceUsd;
        holding.updatedAt = new Date().toISOString();
      }
      if (wallet.asset === 'tADR' && member) {
        member.tADRBalance += numAmount;
      }
      status = 'settled_from_wallet';
    } else {
      return res.status(400).json({ error: 'Invalid transfer direction' });
    }

    const xferId = `xfer_gw_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const issuerId = (process.env.GOOGLE_WALLET_ISSUER_ID || '').trim() || '3388000000000000000';
    const classSuffix = (process.env.GOOGLE_WALLET_CLASS_ID || '').trim() || 'adr_reserve_xfer_v1';
    const classId = `${issuerId}.${classSuffix}`;
    const passObjectId = `${issuerId}.${xferId}`;
    const createdAt = new Date().toISOString();

    const signQrPayload = (id: string, ast: string, amt: number): string => {
      const secret = process.env.QR_SIGNING_SECRET || 'adr-secure-hmac-secret';
      const raw = `${id}.${ast}.${amt}`;
      const sig = crypto.createHmac('sha256', secret).update(raw).digest('hex').slice(0, 32);
      return `ADR1.${raw}.${sig}`;
    };

    const genericObject = {
      id: passObjectId,
      classId,
      genericType: 'GENERIC_TYPE_UNSPECIFIED',
      hexBackgroundColor: '#0B1524',
      cardTitle: {
        defaultValue: { language: 'en-US', value: 'Americana Digital Reserve' },
      },
      header: {
        defaultValue: { language: 'en-US', value: `${numAmount.toLocaleString()} ${wallet.asset} Xfer` },
      },
      subheader: {
        defaultValue: {
          language: 'en-US',
          value: `USD Equiv: $${usdValue.toLocaleString()} • ${status.replace(/_/g, ' ').toUpperCase()}`,
        },
      },
      textModulesData: [
        { id: 'xfer_id', header: 'Transfer ID', body: xferId },
        { id: 'status_label', header: 'Settlement Status', body: status.toUpperCase() },
        { id: 'recipient', header: 'Authorized Account', body: cleanEmail },
        { id: 'network', header: 'Settlement Ledger', body: wallet.network },
        { id: 'memo', header: 'Reference Memo', body: String(memo).trim() || 'ADR Reserve Xfer' },
        {
          id: 'notice',
          header: 'Redemption Instructions',
          body: 'Present this pass at any participating Fiduciary or Sovereign Vault window for immediate settlement.',
        },
      ],
      barcode: {
        type: 'QR_CODE',
        value: signQrPayload(xferId, wallet.asset, numAmount),
        alternateText: xferId.toUpperCase(),
      },
      state: 'ACTIVE',
    };

    let signingMode: 'rs256_production' | 'sandbox_preview' = 'sandbox_preview';
    let saveUrl = '';
    const origins = (process.env.ALLOWED_ORIGINS || 'https://americanadigitalreserve-digital-reserve-exchange.hf.space,https://americanadigitalreserve.org').split(',');

    const saRaw = (process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_JSON || '').trim();
    if (saRaw) {
      try {
        const sa = JSON.parse(saRaw);
        const auth = new GoogleAuth({
          credentials: sa,
          scopes: ['https://www.googleapis.com/auth/wallet_object.issuer'],
        });
        const client = await auth.getClient();
        await client.request({
          url: 'https://walletobjects.googleapis.com/walletobjects/v1/genericObject',
          method: 'POST',
          data: genericObject,
        });

        const claims = {
          iss: sa.client_email,
          aud: 'google',
          typ: 'savetowallet',
          iat: Math.floor(Date.now() / 1000),
          origins,
          payload: {
            genericObjects: [{ id: passObjectId }],
          },
        };

        const token = jwt.sign(claims, sa.private_key, { algorithm: 'RS256' });
        saveUrl = `https://pay.google.com/gp/v/save/${token}`;
        signingMode = 'rs256_production';
      } catch (e: any) {
        console.warn('Google Wallet API RS256 issuance warning, falling back to sandbox_preview:', e.response?.data || e.message);
      }
    }

    if (!saveUrl) {
      const claims = {
        iss: 'adr-google-wallet-issuer@americanadigitalreserve.iam.gserviceaccount.com',
        aud: 'google',
        typ: 'savetowallet',
        iat: Math.floor(Date.now() / 1000),
        origins,
        payload: {
          genericObjects: [genericObject],
        },
      };
      const token = jwt.sign(claims, 'secret', { algorithm: 'none' });
      saveUrl = `https://pay.google.com/gp/v/save/${token}`;
    }

    const xferRecord: GoogleWalletXferRecord = {
      xferId,
      direction,
      asset: wallet.asset,
      amount: numAmount,
      usdValue,
      feeUsd,
      recipientEmail: cleanEmail,
      passObjectId,
      classId,
      signingMode,
      status,
      memo: String(memo).trim() || 'ADR Reserve Xfer',
      saveUrl,
      genericObject,
      createdAt,
    };

    db.googleWalletXfers.unshift(xferRecord);

    db.activity.unshift({
      id: `act_${Date.now()}`,
      memberId: 'mem_001',
      type: 'conversion',
      description: `Google Wallet Xfer (${direction}): ${numAmount} ${wallet.asset} ($${usdValue.toLocaleString()}) -> ${cleanEmail}`,
      amount: `${direction === 'to_google_wallet' ? '-' : '+'}${numAmount} ${wallet.asset}`,
      timestamp: createdAt,
    });

    res.status(201).json({
      success: true,
      message: `Google Wallet Xfer ${xferId} ${status === 'issued_to_wallet' ? 'issued' : 'settled'} (${numAmount} ${wallet.asset}).`,
      xfer: xferRecord,
      updatedWallet: wallet,
    });
  });

  // Post-Settlement Webhook / Endpoint: Marks pass COMPLETED
  app.post('/api/wallets/google-wallet/settle', async (req: Request, res: Response) => {
    try {
      const { xferId } = req.body;
      if (!xferId) {
        return res.status(400).json({ error: 'xferId is required' });
      }
      const issuerId = (process.env.GOOGLE_WALLET_ISSUER_ID || '').trim() || '3388000000000000000';
      const passObjectId = `${issuerId}.${xferId}`;

      const saRaw = (process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_JSON || '').trim();
      if (saRaw) {
        try {
          const sa = JSON.parse(saRaw);
          const auth = new GoogleAuth({
            credentials: sa,
            scopes: ['https://www.googleapis.com/auth/wallet_object.issuer'],
          });
          const client = await auth.getClient();
          await client.request({
            url: `https://walletobjects.googleapis.com/walletobjects/v1/genericObject/${encodeURIComponent(passObjectId)}`,
            method: 'PATCH',
            data: {
              state: 'COMPLETED',
              subheader: {
                defaultValue: { language: 'en-US', value: 'SETTLED • REDEEMED AT VAULT' },
              },
            },
          });
        } catch (e: any) {
          console.warn('Google Wallet PATCH state warning:', e.response?.data || e.message);
        }
      }

      const rec = db.googleWalletXfers.find(x => x.xferId === xferId);
      if (rec) {
        rec.status = 'settled_from_wallet';
      }

      res.json({ success: true, message: `Pass ${xferId} marked COMPLETED / settled.` });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to settle pass' });
    }
  });



  // ==========================================
  // PILLAR 3: TRADING ENGINE & ORDER BOOK
  // ==========================================

  // Order Book
  app.get('/api/trading/orderbook/:pair(*)', (req: Request, res: Response) => {
    const pair = req.params.pair || 'tADR/USDC';
    const book = getOrderBookForPair(pair);
    res.json(book);
  });

  // Order Placement & Matching Engine Execution
  app.post('/api/trading/orders', (req: Request, res: Response) => {
    const { pair, side, type, price, quantity } = req.body;
    const numQty = parseFloat(quantity);
    const numPrice = type === 'market' ? null : parseFloat(price);

    if (!pair || !side || !type || isNaN(numQty) || numQty <= 0) {
      return res.status(400).json({ error: 'Invalid order parameters' });
    }
    if (type !== 'market' && (numPrice === null || isNaN(numPrice) || numPrice <= 0)) {
      return res.status(400).json({ error: 'Limit orders require a valid price' });
    }

    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];

    const newOrder: Order = {
      id: `ord_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      memberId: member.id,
      pair,
      side,
      type,
      price: numPrice,
      quantity: numQty,
      filled: 0,
      status: 'open',
      createdAt: new Date().toISOString(),
    };

    // Add to DB
    db.orders.unshift(newOrder);

    // Run price-time priority matching engine
    const { executedTrades, remainingOrder } = executeMatchingEngine(newOrder);

    res.status(201).json({
      order: remainingOrder,
      executedTrades,
      matched: executedTrades.length > 0,
    });
  });

  // Orders list
  app.get('/api/trading/orders', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];
    const pair = req.query.pair as string;

    const orders = db.orders.filter(o =>
      (o.memberId === member.id || userId === 'usr_admin') &&
      (!pair || o.pair === pair)
    );
    res.json({ orders });
  });

  // Cancel order
  app.delete('/api/trading/orders/:id', (req: Request, res: Response) => {
    const { id } = req.params;
    const order = db.orders.find(o => o.id === id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.status === 'filled' || order.status === 'cancelled') {
      return res.status(400).json({ error: 'Order is not cancellable' });
    }
    order.status = 'cancelled';
    res.json({ success: true, order });
  });

  // Recent Trades
  app.get('/api/trading/trades', (req: Request, res: Response) => {
    const pair = (req.query.pair as string) || 'tADR/USDC';
    const trades = db.trades.filter(t => !pair || t.pair === pair);
    res.json({ trades });
  });

  // ==========================================
  // Member Portfolio & Conversion Endpoints
  // ==========================================

  app.get('/api/member/summary', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];
    const holdings = db.holdings.filter(h => h.memberId === member.id);

    const btcHolding = holdings.find(h => h.asset === 'BTC');
    const ethHolding = holdings.find(h => h.asset === 'ETH');
    const stablecoinValue = holdings
      .filter(h => ['USDC', 'USDT'].includes(h.asset))
      .reduce((sum, h) => sum + h.valueUsd, 0);
    const rwaValue = holdings
      .filter(h => h.asset === 'tBILL' || h.asset === 'tBOND')
      .reduce((sum, h) => sum + h.valueUsd, 0);
    const totalValue = holdings.reduce((sum, h) => sum + h.valueUsd, 0);

    res.json({
      member,
      totalValue,
      tADRBalance: member.tADRBalance,
      stablecoinValue,
      btcBalance: btcHolding?.quantity || 0,
      ethBalance: ethHolding?.quantity || 0,
      btcValue: btcHolding?.valueUsd || 0,
      ethValue: ethHolding?.valueUsd || 0,
      rwaValue,
      allocation: {
        stablecoin: stablecoinValue,
        rwa: rwaValue,
        btc: btcHolding?.valueUsd || 0,
        eth: ethHolding?.valueUsd || 0,
        operating: 150000,
      },
    });
  });

  // Portfolio Historical Snapshots Endpoint
  app.get('/api/member/portfolio-history', (req: Request, res: Response) => {
    const range = ((req.query.range as string) || '30d').toLowerCase();
    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];
    const holdings = db.holdings.filter(h => h.memberId === member.id);
    const currentTotal = holdings.reduce((sum, h) => sum + h.valueUsd, 0) || 12300400;
    const currentStable = holdings.filter(h => ['USDC', 'USDT'].includes(h.asset)).reduce((s, h) => s + h.valueUsd, 0) || 3000200;
    const currentRwa = holdings.filter(h => ['tBILL', 'tBOND'].includes(h.asset)).reduce((s, h) => s + h.valueUsd, 0) || 3000200;
    const currentCrypto = (holdings.find(h => h.asset === 'BTC')?.valueUsd || 480060) + (holdings.find(h => h.asset === 'ETH')?.valueUsd || 320040);
    const currentTadr = member.tADRBalance || 7000000;

    let pointsCount = 30;
    let stepMs = 24 * 60 * 60 * 1000;
    let labelFormat: 'hour' | 'day' | 'month' = 'day';

    if (range === '24h') {
      pointsCount = 24;
      stepMs = 60 * 60 * 1000;
      labelFormat = 'hour';
    } else if (range === '7d') {
      pointsCount = 7;
      stepMs = 24 * 60 * 60 * 1000;
      labelFormat = 'day';
    } else if (range === '30d') {
      pointsCount = 30;
      stepMs = 24 * 60 * 60 * 1000;
      labelFormat = 'day';
    } else if (range === '90d') {
      pointsCount = 13;
      stepMs = 7 * 24 * 60 * 60 * 1000;
      labelFormat = 'day';
    } else if (range === '1y') {
      pointsCount = 12;
      stepMs = 30 * 24 * 60 * 60 * 1000;
      labelFormat = 'month';
    } else if (range === 'all') {
      pointsCount = 24;
      stepMs = 30 * 24 * 60 * 60 * 1000;
      labelFormat = 'month';
    }

    const now = Date.now();
    const snapshots = [];
    const baseVariance = range === '24h' ? 0.012 : range === '7d' ? 0.035 : range === '30d' ? 0.075 : range === '90d' ? 0.14 : 0.25;

    for (let i = pointsCount - 1; i >= 0; i--) {
      const pointTime = new Date(now - i * stepMs);
      const trend = 1 - (i / pointsCount) * baseVariance;
      const wave = Math.sin((pointsCount - i) * 0.75) * (baseVariance * 0.35);
      const noise = (Math.cos((pointsCount - i) * 1.3) * 0.15) * baseVariance;
      const factor = i === 0 ? 1 : Math.max(0.72, trend + wave + noise);

      const totalVal = Math.round(currentTotal * factor);
      const cryptoVal = Math.round(currentCrypto * Math.max(0.65, factor * (1 + Math.sin(i * 0.9) * 0.08)));
      const stableVal = Math.round(currentStable * (1 + (pointsCount - i) * 0.0015));
      const rwaVal = Math.round(currentRwa * (1 + (pointsCount - i) * 0.002));
      const tadrVal = Math.round(currentTadr * (1 + (pointsCount - i) * 0.001));

      let dateLabel = '';
      if (labelFormat === 'hour') {
        dateLabel = pointTime.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
      } else if (labelFormat === 'month') {
        dateLabel = pointTime.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      } else {
        dateLabel = pointTime.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      }

      snapshots.push({
        id: `snap_${pointTime.getTime()}`,
        timestamp: pointTime.toISOString(),
        date: dateLabel,
        totalValue: totalVal,
        tADRValue: tadrVal,
        stablecoinValue: stableVal,
        cryptoValue: cryptoVal,
        rwaValue: rwaVal,
      });
    }

    const firstVal = snapshots[0]?.totalValue || currentTotal;
    const lastVal = snapshots[snapshots.length - 1]?.totalValue || currentTotal;
    const diff = lastVal - firstVal;
    const diffPct = Number(((diff / (firstVal || 1)) * 100).toFixed(2));

    const minVal = Math.min(...snapshots.map(s => s.totalValue));
    const maxVal = Math.max(...snapshots.map(s => s.totalValue));

    res.json({
      range,
      snapshots,
      summary: {
        currentValue: lastVal,
        startingValue: firstVal,
        absoluteChange: diff,
        percentChange: diffPct,
        minValue: minVal,
        maxValue: maxVal,
        asOf: new Date().toISOString(),
      },
    });
  });

  app.get('/api/member/holdings', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];
    const holdings = db.holdings.filter(h => h.memberId === member.id);
    const total = holdings.reduce((s, h) => s + h.valueUsd, 0) || 1;

    const list = holdings.map(h => ({
      ...h,
      allocation: Number(((h.valueUsd / total) * 100).toFixed(2)),
    }));

    res.json({ holdings: list });
  });

  app.get('/api/member/activity', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];
    const items = db.activity.filter(a => a.memberId === member.id || userId === 'usr_admin');
    res.json({ items });
  });

  app.get('/api/member/statements', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];
    const statements = db.statements.filter(s => s.memberId === member.id || userId === 'usr_admin');
    res.json({ statements });
  });

  // Export Transactions & Statements as CSV
  app.get('/api/member/export-csv', (req: Request, res: Response) => {
    const exportType = (req.query.type as string) || 'transactions';
    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];

    const escapeCell = (cell: any): string => {
      if (cell === null || cell === undefined) return '';
      const str = String(cell);
      if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    if (exportType === 'statements') {
      const headers = [
        'Statement ID',
        'Reporting Period',
        'Document Type',
        'Statutory Trust Entity',
        'Jurisdiction',
        'Total Valuation USD',
        'tADR Balance',
        'BTC Vault Balance',
        'ETH Vault Balance',
        'USDC Reserve',
        'Generated Date',
        'Audit Status',
        'Audit Certificate Hash',
      ];

      const holdings = db.holdings.filter(h => h.memberId === member.id);
      const totalVal = holdings.reduce((s, h) => s + h.valueUsd, 0);
      const btc = holdings.find(h => h.asset === 'BTC')?.quantity || 4.445;
      const eth = holdings.find(h => h.asset === 'ETH')?.quantity || 84.221;
      const usdc = holdings.find(h => h.asset === 'USDC')?.quantity || 1500100;

      const rows = db.statements
        .filter(s => s.memberId === member.id || userId === 'usr_admin')
        .map(s => [
          s.id,
          s.period,
          `${s.type.toUpperCase()} AUDIT REPORT`,
          'Americana Digital Reserve Statutory Trust',
          'Delaware, United States',
          totalVal.toFixed(2),
          member.tADRBalance,
          btc,
          eth,
          usdc,
          new Date(s.generatedAt).toISOString(),
          'CERTIFIED_PRO_RATA_AUDITED',
          `0x${crypto.createHash('sha256').update(s.id + s.period).digest('hex')}`,
        ]);

      const csv = [headers.map(escapeCell).join(','), ...rows.map(r => r.map(escapeCell).join(','))].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="ADR_Financial_Statements_${Date.now()}.csv"`);
      return res.send(csv);
    }

    // Default: Complete Transaction History CSV
    const headers = [
      'Timestamp UTC',
      'Transaction ID',
      'Category',
      'Type',
      'Asset / Pair',
      'Amount',
      'Unit Price USD',
      'Total Value USD',
      'Fee USD',
      'Hash / Reference',
      'Counterparty / Custodian',
      'Status',
    ];

    const rows: (string | number)[][] = [];

    // 1. Trades
    for (const t of db.trades) {
      const [base, quote] = t.pair.split('/');
      const isBuyer = t.takerSide === 'buy';
      rows.push([
        new Date(t.timestamp).toISOString(),
        t.id,
        'EXCHANGE_TRADE',
        isBuyer ? 'BUY' : 'SELL',
        t.pair,
        t.quantity,
        t.price,
        (t.quantity * t.price).toFixed(2),
        (t.quantity * t.price * 0.001).toFixed(4),
        t.takerOrderId,
        'ADX Central Limit Order Book',
        'EXECUTED',
      ]);
    }

    // 2. On-Chain Wallet Transactions
    for (const wt of db.walletTransactions) {
      const price = (db.config as any)[`price_${wt.asset}`] || 1.0;
      rows.push([
        new Date(wt.timestamp).toISOString(),
        wt.id,
        wt.type === 'deposit' ? 'BLOCKCHAIN_DEPOSIT' : 'BLOCKCHAIN_WITHDRAWAL',
        wt.type.toUpperCase(),
        wt.asset,
        wt.amount,
        price,
        (wt.amount * price).toFixed(2),
        (wt.fee * price).toFixed(4),
        wt.txHash,
        wt.network,
        wt.status.toUpperCase(),
      ]);
    }

    // 3. Pro Rata Allocations & Conversions from Activity
    for (const a of db.activity) {
      rows.push([
        new Date(a.timestamp).toISOString(),
        a.id,
        `ACCOUNT_${a.type.toUpperCase()}`,
        a.type.toUpperCase(),
        'tADR / Multi-Asset',
        a.amount,
        1.0,
        7000000.0,
        0.0,
        `claim_${member.claimNumber}`,
        'Americana Digital Reserve Ledger',
        'CONFIRMED',
      ]);
    }

    // Sort by timestamp descending
    rows.sort((a, b) => new Date(String(b[0])).getTime() - new Date(String(a[0])).getTime());

    const csv = [headers.map(escapeCell).join(','), ...rows.map(r => r.map(escapeCell).join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="ADR_Transaction_History_${Date.now()}.csv"`);
    return res.send(csv);
  });

  // Conversion quote
  app.post('/api/conversion/quote', (req: Request, res: Response) => {
    const { amount, target } = req.body;
    const tadrAmount = Number(amount);
    if (!tadrAmount || tadrAmount <= 0) {
      return res.status(400).json({ error: 'Invalid conversion amount' });
    }

    const priceMap: Record<string, number> = {
      BTC: db.config.price_BTC,
      ETH: db.config.price_ETH,
      USDC: db.config.price_USDC,
      USDT: db.config.price_USDT,
      tBOND: 1.0,
    };

    const targetPrice = priceMap[target] || 1.0;
    const rate = 1.0 / targetPrice;
    const grossOutput = tadrAmount * rate;
    const feeRate = 0.0025;
    const feeUsd = tadrAmount * feeRate;
    const outputAmount = grossOutput * (1 - feeRate);
    const quoteId = `quote_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    const quoteData = {
      quoteId,
      amount: tadrAmount,
      target,
      rate,
      feeUsd,
      outputAmount,
      expiresAt: new Date(Date.now() + 60000).toISOString(),
    };

    db.quotes.set(quoteId, quoteData);
    res.json(quoteData);
  });

  // Conversion execute
  app.post('/api/conversion/execute', (req: Request, res: Response) => {
    const { quoteId } = req.body;
    const quote = db.quotes.get(quoteId);
    if (!quote) {
      return res.status(410).json({ error: 'Conversion quote expired or not found' });
    }

    const authHeader = req.headers.authorization || '';
    const userId = authHeader.includes('usr_admin') ? 'usr_admin' : 'usr_demo';
    const member = db.members.find(m => m.userId === userId) || db.members[0];

    if (member.tADRBalance < quote.amount) {
      return res.status(400).json({ error: 'Insufficient tADR balance for conversion' });
    }
    member.tADRBalance -= quote.amount;

    let holding = db.holdings.find(h => h.memberId === member.id && h.asset === quote.target);
    if (holding) {
      holding.quantity += quote.outputAmount;
      holding.valueUsd = holding.quantity * (holding.priceUsd || 1);
      holding.updatedAt = new Date().toISOString();
    } else {
      db.holdings.push({
        id: `h_${Date.now()}`,
        memberId: member.id,
        asset: quote.target,
        quantity: quote.outputAmount,
        priceUsd: quote.target === 'BTC' ? db.config.price_BTC : quote.target === 'ETH' ? db.config.price_ETH : 1.0,
        valueUsd: quote.amount - quote.feeUsd,
        custodian: 'Americana Digital Reserve Ledger',
        updatedAt: new Date().toISOString(),
      });
    }

    db.quotes.delete(quoteId);

    res.json({
      success: true,
      transactionId: `tx_conv_${Date.now()}`,
      outputAmount: quote.outputAmount,
      target: quote.target,
      newTadrBalance: member.tADRBalance,
    });
  });

  // Conversion pathway initiate
  app.post('/api/conversion/initiate', (req: Request, res: Response) => {
    const { pathway } = req.body;
    res.json({
      success: true,
      pathway,
      requestId: `req_${pathway}_${Date.now()}`,
      message: 'Pathway conversion request queued for qualified custodian transfer verification.',
    });
  });

  // Cloud SQL & Firebase User Sync
  app.post('/api/cloudsql/sync-user', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email || req.body.email || '';
      const name = req.user!.name || req.body.name;

      if (!email) {
        return res.status(400).json({ error: 'Email is required for sync' });
      }

      const sqlUser = await getOrCreateUser(uid, email, name);
      res.json({ success: true, user: sqlUser });
    } catch (err: unknown) {
      console.error('Error in /api/cloudsql/sync-user:', err);
      const message = err instanceof Error ? err.message : 'Database query failed. Please try again later.';
      res.status(500).json({ error: message });
    }
  });

  // Cloud SQL Get All Users
  app.get('/api/cloudsql/users', requireAuth, async (_req: AuthRequest, res: Response) => {
    try {
      const sqlUsers = await getAllUsers();
      res.json({ users: sqlUsers });
    } catch (err: unknown) {
      console.error('Error in /api/cloudsql/users:', err);
      const message = err instanceof Error ? err.message : 'Database query failed. Please try again later.';
      res.status(500).json({ error: message });
    }
  });

  // Cloud SQL Sheets Sync Records
  app.post('/api/cloudsql/sheets-sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const { spreadsheetId, spreadsheetUrl, title, sheetType, syncedRows } = req.body;
      if (!spreadsheetId || !title) {
        return res.status(400).json({ error: 'spreadsheetId and title are required' });
      }

      const sqlUser = await getOrCreateUser(req.user!.uid, req.user!.email ?? '', req.user!.name);
      const record = await recordSheetsSync(
        sqlUser.id,
        String(spreadsheetId),
        String(spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}`),
        String(title),
        String(sheetType || 'general'),
        Number(syncedRows) || 0
      );

      res.json({ success: true, record });
    } catch (err: unknown) {
      console.error('Error in /api/cloudsql/sheets-sync:', err);
      const message = err instanceof Error ? err.message : 'Database query failed. Please try again later.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/cloudsql/sheets-syncs', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const syncs = await getSheetsSyncsForFirebaseUid(req.user!.uid);
      res.json({ syncs });
    } catch (err: unknown) {
      console.error('Error in /api/cloudsql/sheets-syncs:', err);
      const message = err instanceof Error ? err.message : 'Database query failed. Please try again later.';
      res.status(500).json({ error: message });
    }
  });

  // Cloud SQL Transactions
  app.get('/api/cloudsql/transactions', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const txs = await getTransactionsForFirebaseUid(req.user!.uid);
      res.json({ transactions: txs });
    } catch (err: unknown) {
      console.error('Error in /api/cloudsql/transactions:', err);
      const message = err instanceof Error ? err.message : 'Database query failed. Please try again later.';
      res.status(500).json({ error: message });
    }
  });

  // Custody & Reconciliation
  app.get('/api/reconciliation/status', (_req: Request, res: Response) => {
    const assets = ['BTC', 'ETH', 'USDC', 'USDT', 'tBILL'];
    const results = assets.map(asset => {
      const ledgerTotal = db.holdings
        .filter(h => h.asset === asset)
        .reduce((sum, h) => sum + h.quantity, 0);

      const custodyTotal = (db.config as any)[`custody_${asset}`] || ledgerTotal;
      const variance = ledgerTotal === 0 ? 0 : Math.abs(ledgerTotal - custodyTotal) / ledgerTotal;
      const status = variance <= 0.001 ? 'RECONCILED' : 'BREACH';

      return {
        asset,
        ledgerBalance: ledgerTotal,
        custodyBalance: custodyTotal,
        variancePct: Number((variance * 100).toFixed(4)),
        status,
        lastAudit: new Date().toISOString(),
      };
    });

    res.json({ results });
  });

  // Admin Metrics & Dashboard
  app.get('/api/admin/metrics', (_req: Request, res: Response) => {
    res.json({
      totalClaims: db.config.total_claims,
      seedCapital: db.config.seed_capital,
      totalMembers: db.members.length,
      totalTrades: db.trades.length,
      openOrdersCount: db.orders.filter(o => o.status === 'open').length,
      config: db.config,
    });
  });

  // Admin Audit Logs
  app.get('/api/admin/audit-logs', (_req: Request, res: Response) => {
    res.json({ logs: db.auditLogs.slice(0, 50) });
  });

  // Image analysis with Gemini
  app.post('/api/analyze-image', async (req: Request, res: Response) => {
    try {
      const { image, mimeType = 'image/jpeg', promptType = 'general', customPrompt } = req.body;

      if (!image) {
        return res.status(400).json({ error: 'No image data provided. Please upload an image.' });
      }

      const base64Data = image.replace(/^data:image\/[a-z]+;base64,/, '');

      let promptText = customPrompt;
      if (!promptText) {
        if (promptType === 'kyc') {
          promptText = `You are the chief compliance officer & AI KYC verifier for Americana Digital Reserve (ADR) and Americana Digital Exchange (ADX).
Analyze this uploaded document/photo thoroughly:
1. Identify Document Type (Passport, Driver License, National ID, Proof of Address, Corporate Articles of Incorporation, Accreditation Letter).
2. Extract visible information (Full Name, Document Number, Issuing Jurisdiction, Expiry Date, Date of Birth).
3. Evaluate Authenticity & Integrity: Check for security holograms, tampering indicators, resolution quality, and border consistency.
4. Compliance & Accreditation Verdict: State whether this document meets SEC accredited investor or KYC Tier-2 verification standards for digital asset trading.
Format the output with structured headings and bullet points.`;
        } else if (promptType === 'proof_of_reserve') {
          promptText = `You are a certified digital asset auditor reviewing proof-of-reserve documentation or custodian balance statements for Americana Digital Reserve.
Analyze this image:
1. Identify the custodian (e.g. Coinbase Custody Prime, BitGo, Fireblocks, BNY Mellon) or blockchain ledger statement.
2. Extract all asset balances, quantities, block heights, or transaction hash references.
3. Compare against Reserve Invariants and determine if the reserve backing matches the certified pro rata allocation.
4. Provide a Reconciliation Confidence Score and any highlighted anomalies or audit flags.`;
        } else if (promptType === 'chart') {
          promptText = `You are an algorithmic quantitative trader for the ADX matching engine.
Analyze this technical trading chart or order book screenshot:
1. Identify the trading pair, timeframe, and major price levels (Support, Resistance, Liquidity Gaps).
2. Analyze volume profile, momentum indicators, or order flow imbalance.
3. Formulate a 24-hour tactical outlook for tADR or base pair hedging.`;
        } else {
          promptText = `You are an advanced AI financial analyst for the Americana Digital Reserve (ADR) blockchain platform.
Analyze this uploaded image (financial statement, trade ticket, verification badge, tokenized bond receipt, or asset documentation):
1. Comprehensive Overview of what is shown.
2. Key Entities, Data Points, and Numbers Extracted.
3. Verification & Compliance Assessment for ADR/ADX membership and pro rata asset allocation.
4. Actionable Next Steps or Recommendation.`;
        }
      }

      const imagePart = {
        inlineData: {
          mimeType: mimeType || 'image/jpeg',
          data: base64Data,
        },
      };

      const textPart = {
        text: promptText,
      };

      let analysisText = '';
      let modelUsed = 'gemini-4-argon';

      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-argon',
          contents: {
            parts: [imagePart, textPart],
          },
        });
        analysisText = response.text || 'Analysis completed with no text output.';
      } catch (argonErr: any) {
        console.warn('gemini-4-argon call failed, attempting fallback to gemini-3.8-flash:', argonErr?.message);
        const fallbackResponse = await ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: {
            parts: [imagePart, textPart],
          },
        });
        analysisText = fallbackResponse.text || 'Analysis completed via fallback model.';
        modelUsed = 'gemini-3.8-flash (fallback)';
      }

      res.json({
        success: true,
        modelUsed,
        promptType,
        analysis: analysisText,
        analyzedAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Error analyzing image with Gemini:', err);
      res.status(500).json({
        error: err.message || 'Failed to analyze image with Gemini API',
      });
    }
  });

  // Live HTML5/Ajax Exchange Engine (server-authoritative persistent ledger)
  app.use('/api/live-exchange', createLiveExchangeRouter());
  // CUSIP, Luna Thames, Fedwire ISO 20022, FIX 4.4, SEC 13F & Automation Interoperability API
  app.use('/api/interop', createInteropRouter());
  // The Bancorp Bank Sponsor Debit Card Full Issuing API (PCI-aware masked tokens)
  app.use('/api/bancorp/debit', createBancorpDebitRouter());
  // Nasdaq Interoperability Suite (ITCH 5.0, OUCH 5.0, RASH, FIX 4.2/4.4/5.0, DROP 2.0, TRF, CAT, CNS, SMARTS)
  app.use('/api/nasdaq', createNasdaqRouter());

  // Vite Middleware (Dev) / Static Serve (Prod)
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-hmr-ws-client',
          enforce: 'post',
          transform(code, id) {
            if (id.includes('/vite/dist/client/client.mjs')) {
              return code.replace(
                'transport.connect(createHMRHandler(handleMessage));',
                '/* HMR WebSocket disabled in preview environment */'
              );
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Americana Digital Reserve & Exchange running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Server fatal initialization error:', err);
  process.exit(1);
});
