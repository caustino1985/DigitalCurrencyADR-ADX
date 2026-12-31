import { db, isSqlConfigured } from './index.ts';
import { orders, trades, wallets, transactions, sheetsSyncs, users } from './schema.ts';
import { eq, desc } from 'drizzle-orm';

const mockWallets: any[] = [];
const mockTransactions: any[] = [];
const mockSheetsSyncs: any[] = [];
let mockSeq = 1;

export async function recordWallet(userId: number, asset: string, address: string, network: string, balance: string) {
  if (!isSqlConfigured) {
    const existing = mockWallets.find((w) => w.userId === userId && w.asset === asset);
    if (existing) {
      existing.balance = balance;
      existing.address = address;
      return existing;
    }
    const created = { id: mockSeq++, userId, asset, address, network, balance, createdAt: new Date() };
    mockWallets.push(created);
    return created;
  }

  try {
    const existing = await db
      .select()
      .from(wallets)
      .where(eq(wallets.userId, userId));
    const matching = existing.find((w) => w.asset === asset);
    if (matching) {
      const updated = await db
        .update(wallets)
        .set({ balance, address })
        .where(eq(wallets.id, matching.id))
        .returning();
      return updated[0];
    }
    const inserted = await db
      .insert(wallets)
      .values({ userId, asset, address, network, balance })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Failed to record wallet:', error);
    throw new Error('Database wallet error', { cause: error });
  }
}

export async function getUserWallets(userId: number) {
  if (!isSqlConfigured) {
    return mockWallets.filter((w) => w.userId === userId);
  }

  try {
    return await db.select().from(wallets).where(eq(wallets.userId, userId));
  } catch (error) {
    console.error('Failed to fetch wallets:', error);
    throw new Error('Database fetch wallets error', { cause: error });
  }
}

export async function recordTransaction(
  userId: number | null,
  type: string,
  asset: string,
  amount: string,
  txHash?: string,
  status: string = 'confirmed'
) {
  if (!isSqlConfigured) {
    const created = { id: mockSeq++, userId, type, asset, amount, txHash: txHash ?? null, status, createdAt: new Date() };
    mockTransactions.unshift(created);
    return created;
  }

  try {
    const res = await db
      .insert(transactions)
      .values({
        userId,
        type,
        asset,
        amount,
        txHash,
        status,
      })
      .returning();
    return res[0];
  } catch (error) {
    console.error('Failed to record transaction in Cloud SQL:', error);
    throw new Error('Database transaction error', { cause: error });
  }
}

export async function getAllTransactions() {
  if (!isSqlConfigured) {
    return [...mockTransactions];
  }

  try {
    return await db.select().from(transactions).orderBy(desc(transactions.createdAt));
  } catch (error) {
    console.error('Failed to fetch transactions from Cloud SQL:', error);
    throw new Error('Database fetch error', { cause: error });
  }
}

export async function recordSheetsSync(
  userId: number | null,
  spreadsheetId: string,
  spreadsheetUrl: string,
  title: string,
  sheetType: string,
  syncedRows: number
) {
  if (!isSqlConfigured) {
    const created = {
      id: mockSeq++,
      userId,
      spreadsheetId,
      spreadsheetUrl,
      title,
      sheetType,
      syncedRows,
      lastSyncedAt: new Date(),
    };
    mockSheetsSyncs.unshift(created);
    return created;
  }

  try {
    const res = await db
      .insert(sheetsSyncs)
      .values({
        userId,
        spreadsheetId,
        spreadsheetUrl,
        title,
        sheetType,
        syncedRows,
      })
      .returning();
    return res[0];
  } catch (error) {
    console.error('Failed to record sheets sync in Cloud SQL:', error);
    throw new Error('Database sync error', { cause: error });
  }
}

export async function getSheetsSyncs(userId?: number) {
  if (!isSqlConfigured) {
    return userId ? mockSheetsSyncs.filter((s) => s.userId === userId) : [...mockSheetsSyncs];
  }

  try {
    if (userId) {
      return await db
        .select()
        .from(sheetsSyncs)
        .where(eq(sheetsSyncs.userId, userId))
        .orderBy(desc(sheetsSyncs.lastSyncedAt));
    }
    return await db
      .select()
      .from(sheetsSyncs)
      .orderBy(desc(sheetsSyncs.lastSyncedAt));
  } catch (error) {
    console.error('Failed to fetch sheets syncs from Cloud SQL:', error);
    throw new Error('Database fetch syncs error', { cause: error });
  }
}
