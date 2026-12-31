import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// Users table linked with Firebase Auth UID
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  name: text('name'),
  role: text('role').default('member'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Wallets table
export const wallets = pgTable('wallets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  asset: text('asset').notNull(),
  address: text('address').notNull(),
  network: text('network').notNull(),
  balance: text('balance').notNull().default('0'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Orders table
export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  pair: text('pair').notNull(),
  side: text('side').notNull(), // 'buy' | 'sell'
  type: text('type').notNull(), // 'limit' | 'market'
  price: text('price').notNull(),
  amount: text('amount').notNull(),
  filled: text('filled').notNull().default('0'),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Trades table
export const trades = pgTable('trades', {
  id: serial('id').primaryKey(),
  pair: text('pair').notNull(),
  price: text('price').notNull(),
  quantity: text('quantity').notNull(),
  side: text('side').notNull(),
  takerOrderId: text('taker_order_id'),
  makerOrderId: text('maker_order_id'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Transactions table (deposits, withdrawals, fees)
export const transactions = pgTable('transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  type: text('type').notNull(), // 'deposit' | 'withdrawal' | 'fee'
  asset: text('asset').notNull(),
  amount: text('amount').notNull(),
  txHash: text('tx_hash'),
  status: text('status').notNull().default('confirmed'),
  createdAt: timestamp('created_at').defaultNow(),
});

// Google Sheets Syncs table
export const sheetsSyncs = pgTable('sheets_syncs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id),
  spreadsheetId: text('spreadsheet_id').notNull(),
  spreadsheetUrl: text('spreadsheet_url').notNull(),
  title: text('title').notNull(),
  sheetType: text('sheet_type').notNull(),
  syncedRows: integer('synced_rows').default(0),
  lastSyncedAt: timestamp('last_synced_at').defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  wallets: many(wallets),
  orders: many(orders),
  transactions: many(transactions),
  sheetsSyncs: many(sheetsSyncs),
}));

export const walletsRelations = relations(wallets, ({ one }) => ({
  user: one(users, {
    fields: [wallets.userId],
    references: [users.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one }) => ({
  user: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, {
    fields: [transactions.userId],
    references: [users.id],
  }),
}));

export const sheetsSyncsRelations = relations(sheetsSyncs, ({ one }) => ({
  user: one(users, {
    fields: [sheetsSyncs.userId],
    references: [users.id],
  }),
}));
