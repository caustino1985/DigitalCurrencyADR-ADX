import { eq, desc } from 'drizzle-orm';
import { db } from './index.ts';
import { wallets, transactions, sheetsSyncs, users } from './schema.ts';

export async function recordWallet(
  userId: number,
  asset: string,
  address: string,
  network: string,
  balance: string
) {
  try {
    const existing = await db.select().from(wallets).where(eq(wallets.userId, userId));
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
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getUserWallets(userId: number) {
  try {
    return await db.select().from(wallets).where(eq(wallets.userId, userId));
  } catch (error) {
    console.error('Failed to fetch wallets:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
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
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getAllTransactions() {
  try {
    return await db.select().from(transactions).orderBy(desc(transactions.createdAt));
  } catch (error) {
    console.error('Failed to fetch transactions from Cloud SQL:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getTransactionsForFirebaseUid(uid: string) {
  try {
    return await db
      .select({
        id: transactions.id,
        type: transactions.type,
        asset: transactions.asset,
        amount: transactions.amount,
        txHash: transactions.txHash,
        status: transactions.status,
        createdAt: transactions.createdAt,
      })
      .from(transactions)
      .innerJoin(users, eq(transactions.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(transactions.createdAt));
  } catch (error) {
    console.error('Failed to fetch user transactions from Cloud SQL:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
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
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getSheetsSyncs(userId?: number) {
  try {
    if (userId) {
      return await db
        .select()
        .from(sheetsSyncs)
        .where(eq(sheetsSyncs.userId, userId))
        .orderBy(desc(sheetsSyncs.lastSyncedAt));
    }
    return await db.select().from(sheetsSyncs).orderBy(desc(sheetsSyncs.lastSyncedAt));
  } catch (error) {
    console.error('Failed to fetch sheets syncs from Cloud SQL:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getSheetsSyncsForFirebaseUid(uid: string) {
  try {
    return await db
      .select({
        id: sheetsSyncs.id,
        spreadsheetId: sheetsSyncs.spreadsheetId,
        spreadsheetUrl: sheetsSyncs.spreadsheetUrl,
        title: sheetsSyncs.title,
        sheetType: sheetsSyncs.sheetType,
        syncedRows: sheetsSyncs.syncedRows,
        lastSyncedAt: sheetsSyncs.lastSyncedAt,
      })
      .from(sheetsSyncs)
      .innerJoin(users, eq(sheetsSyncs.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(sheetsSyncs.lastSyncedAt));
  } catch (error) {
    console.error('Failed to fetch user sheets syncs from Cloud SQL:', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}
