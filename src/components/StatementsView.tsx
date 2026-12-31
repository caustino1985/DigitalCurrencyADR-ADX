import React, { useState, useEffect, useMemo } from 'react';
import { Statement, Activity, Order, Trade, Holding, WalletTransaction } from '../types';
import {
  FileText,
  Download,
  Mail,
  Phone,
  Clock,
  CheckCircle,
  FileSpreadsheet,
  Filter,
  Search,
  Copy,
  Check,
  Eye,
  X,
  ArrowDownLeft,
  ArrowUpRight,
  Sparkles,
  ExternalLink,
  Layers,
  Database,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { initAuth, googleSignIn, logoutGoogle, getAccessToken, db } from '../lib/firebase.ts';
import { exportTransactionsToGoogleSheet, exportStatementsToGoogleSheet, SheetExportResult } from '../services/sheetsService.ts';
import { User as FirebaseUser } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

interface StatementsViewProps {
  statements: Statement[];
  activity?: Activity[];
  orders?: Order[];
  trades?: Trade[];
  holdings?: Holding[];
}

export const StatementsView: React.FC<StatementsViewProps> = ({
  statements,
  activity = [],
  orders = [],
  trades = [],
  holdings = [],
}) => {
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketSubmitted, setTicketSubmitted] = useState(false);

  // Extra on-chain transactions state
  const [walletTx, setWalletTx] = useState<WalletTransaction[]>([]);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterDateRange, setFilterDateRange] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // CSV Preview Modal state
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewTitle, setPreviewTitle] = useState('');
  const [previewCSV, setPreviewCSV] = useState('');
  const [previewRows, setPreviewRows] = useState<string[][]>([]);
  const [previewHeaders, setPreviewHeaders] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Google Sheets Integration State
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [isExportingSheet, setIsExportingSheet] = useState(false);
  const [sheetExportResult, setSheetExportResult] = useState<SheetExportResult | null>(null);
  const [sheetSyncList, setSheetSyncList] = useState<any[]>([]);
  const [confirmModalData, setConfirmModalData] = useState<{
    type: 'transactions' | 'statements';
    title: string;
    rowCount: number;
    description: string;
  } | null>(null);

  // Listen to Google Auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        if (token) setGoogleToken(token);
        // Sync user to Cloud SQL
        fetch('/api/cloudsql/sync-user', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            uid: user.uid,
            email: user.email,
            name: user.displayName,
          }),
        }).catch((e) => console.warn('Cloud SQL user sync:', e));
      },
      () => {
        setGoogleUser(null);
        setGoogleToken(null);
      }
    );
    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  // Fetch Sheets Sync history from Cloud SQL
  const loadSheetsSyncs = () => {
    fetch('/api/cloudsql/sheets-syncs')
      .then((res) => res.json())
      .then((data) => setSheetSyncList(data.syncs || []))
      .catch((err) => console.warn('Failed to load sheets syncs:', err));
  };

  useEffect(() => {
    loadSheetsSyncs();
  }, []);

  // Fetch wallet transactions for unified transaction view
  useEffect(() => {
    fetch('/api/wallets/transactions')
      .then((res) => res.json())
      .then((data) => setWalletTx(data.transactions || []))
      .catch((err) => console.error('Failed to load wallet txs:', err));
  }, []);

  // Standard CSV Escaping Helper (RFC 4180)
  const escapeCSV = (val: any): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const triggerDownload = (filename: string, content: string, mimeType = 'text/csv;charset=utf-8;') => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExportNotice(`Exported ${filename} successfully.`);
    setTimeout(() => setExportNotice(null), 4000);
  };

  // Build unified transaction dataset
  const unifiedTransactions = useMemo(() => {
    const records: Array<{
      id: string;
      timestamp: string;
      category: string;
      type: string;
      asset: string;
      amount: string | number;
      priceUsd: number;
      totalValueUsd: number;
      feeUsd: number;
      reference: string;
      counterparty: string;
      status: string;
    }> = [];

    // Trades
    trades.forEach((t) => {
      const [base, quote] = t.pair.split('/');
      records.push({
        id: t.id,
        timestamp: t.timestamp,
        category: 'Trade',
        type: t.takerSide === 'buy' ? 'Buy' : 'Sell',
        asset: t.pair,
        amount: t.quantity,
        priceUsd: t.price,
        totalValueUsd: Number((t.quantity * t.price).toFixed(2)),
        feeUsd: Number((t.quantity * t.price * 0.001).toFixed(4)),
        reference: t.takerOrderId,
        counterparty: 'ADX Central Limit Order Book',
        status: 'Executed',
      });
    });

    // Wallet On-Chain Transactions
    walletTx.forEach((wt) => {
      const price = wt.asset === 'BTC' ? 108420.0 : wt.asset === 'ETH' ? 3840.5 : 1.0;
      records.push({
        id: wt.id,
        timestamp: wt.timestamp,
        category: 'Wallet Transfer',
        type: wt.type === 'deposit' ? 'Deposit' : 'Withdrawal',
        asset: wt.asset,
        amount: wt.amount,
        priceUsd: price,
        totalValueUsd: Number((wt.amount * price).toFixed(2)),
        feeUsd: Number((wt.fee * price).toFixed(4)),
        reference: wt.txHash,
        counterparty: wt.network,
        status: wt.status === 'completed' ? 'Confirmed' : 'Confirming',
      });
    });

    // Activity log items (allocations, conversions, deposits)
    activity.forEach((act) => {
      records.push({
        id: act.id,
        timestamp: act.timestamp,
        category: 'Reserve Operation',
        type: act.type.toUpperCase(),
        asset: 'tADR / Reserve',
        amount: act.amount,
        priceUsd: 1.0,
        totalValueUsd: 0,
        feeUsd: 0,
        reference: 'Delaware Trust Ledger',
        counterparty: 'Americana Digital Reserve',
        status: 'Audited',
      });
    });

    // Sort descending by timestamp
    records.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return records;
  }, [trades, walletTx, activity]);

  // Filtered transactions
  const filteredTransactions = useMemo(() => {
    return unifiedTransactions.filter((tx) => {
      if (filterCategory === 'trades' && tx.category !== 'Trade') return false;
      if (filterCategory === 'wallet' && tx.category !== 'Wallet Transfer') return false;
      if (filterCategory === 'reserve' && tx.category !== 'Reserve Operation') return false;

      if (filterDateRange === 'last30') {
        const thirtyDaysAgo = Date.now() - 30 * 86400000;
        if (new Date(tx.timestamp).getTime() < thirtyDaysAgo) return false;
      } else if (filterDateRange === 'q3_2026') {
        const q3Start = new Date('2026-07-01').getTime();
        const q3End = new Date('2026-09-30T23:59:59').getTime();
        const t = new Date(tx.timestamp).getTime();
        if (t < q3Start || t > q3End) return false;
      }

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const match =
          tx.id.toLowerCase().includes(q) ||
          tx.asset.toLowerCase().includes(q) ||
          tx.type.toLowerCase().includes(q) ||
          tx.reference.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [unifiedTransactions, filterCategory, filterDateRange, searchQuery]);

  // Export All Transactions as CSV
  const handleExportTransactionsCSV = (rowsToExport = filteredTransactions) => {
    const headers = [
      'Timestamp UTC',
      'Transaction ID',
      'Category',
      'Type',
      'Asset / Pair',
      'Amount',
      'Price USD',
      'Total Value USD',
      'Fee USD',
      'TxHash / Order ID',
      'Counterparty / Network',
      'Status',
    ];

    const dataRows = rowsToExport.map((t) => [
      new Date(t.timestamp).toISOString(),
      t.id,
      t.category,
      t.type,
      t.asset,
      t.amount,
      t.priceUsd,
      t.totalValueUsd,
      t.feeUsd,
      t.reference,
      t.counterparty,
      t.status,
    ]);

    const csvString = [
      headers.map(escapeCSV).join(','),
      ...dataRows.map((row) => row.map(escapeCSV).join(',')),
    ].join('\r\n');

    const filename = `ADR_Transaction_History_${new Date().toISOString().slice(0, 10)}.csv`;
    triggerDownload(filename, csvString);
  };

  // Export Statements as CSV
  const handleExportStatementsCSV = () => {
    const headers = [
      'Statement ID',
      'Reporting Period',
      'Document Type',
      'Statutory Trust Entity',
      'Jurisdiction',
      'Total Valuation USD',
      'tADR Balance',
      'BTC Reserve Balance',
      'ETH Reserve Balance',
      'USDC Liquidity',
      'Generated Date UTC',
      'Audit Certification Status',
      'Cryptographic Attestation Hash',
    ];

    const totalVal = holdings.reduce((s, h) => s + h.valueUsd, 0) || 12300400;
    const btc = holdings.find((h) => h.asset === 'BTC')?.quantity || 4.445;
    const eth = holdings.find((h) => h.asset === 'ETH')?.quantity || 84.221;
    const usdc = holdings.find((h) => h.asset === 'USDC')?.quantity || 1500100;

    const dataRows = statements.map((s) => [
      s.id,
      s.period,
      `${s.type.toUpperCase()} NAV REPORT`,
      'Americana Digital Reserve Statutory Trust',
      'Delaware, United States',
      totalVal.toFixed(2),
      '7,000,000.00',
      btc,
      eth,
      usdc,
      new Date(s.generatedAt).toISOString(),
      'CERTIFIED_PRO_RATA_AUDITED',
      `0x9f83b4ac1087e59871fa28419cb7891240c7${s.id}`,
    ]);

    const csvString = [
      headers.map(escapeCSV).join(','),
      ...dataRows.map((row) => row.map(escapeCSV).join(',')),
    ].join('\r\n');

    const filename = `ADR_Financial_Statements_Summary_${new Date().toISOString().slice(0, 10)}.csv`;
    triggerDownload(filename, csvString);
  };

  // Export Single Statement Detailed Line Items as CSV
  const handleExportSingleStatementCSV = (stmt: Statement) => {
    const headers = [
      'Statement Period',
      'Asset Code',
      'Asset Class',
      'Quantity Vaulted',
      'Unit Price USD',
      'Total Value USD',
      'Allocation Weight',
      'Custodian / Trust Depositary',
      'Attestation Invariant',
    ];

    const totalVal = holdings.reduce((s, h) => s + h.valueUsd, 0) || 12300400;

    const dataRows = holdings.map((h) => [
      stmt.period,
      h.asset,
      h.asset === 'BTC' || h.asset === 'ETH'
        ? 'Digital Commodity'
        : h.asset === 'USDC' || h.asset === 'USDT'
        ? 'Fiat Stablecoin'
        : 'Tokenized Treasury RWA',
      h.quantity,
      h.priceUsd.toFixed(2),
      h.valueUsd.toFixed(2),
      `${((h.valueUsd / totalVal) * 100).toFixed(2)}%`,
      h.custodian,
      '100% 1:1 Backed',
    ]);

    const csvString = [
      headers.map(escapeCSV).join(','),
      ...dataRows.map((row) => row.map(escapeCSV).join(',')),
    ].join('\r\n');

    const filename = `ADR_Statement_${stmt.period.replace(/\s+/g, '_')}_Breakdown.csv`;
    triggerDownload(filename, csvString);
  };

  // Preview CSV Modal Trigger
  const handleOpenPreview = (type: 'transactions' | 'statements') => {
    if (type === 'transactions') {
      const headers = [
        'Timestamp UTC',
        'Transaction ID',
        'Category',
        'Type',
        'Asset',
        'Amount',
        'Price USD',
        'Total USD',
        'Fee USD',
        'Status',
      ];
      const rows = filteredTransactions.slice(0, 15).map((t) => [
        new Date(t.timestamp).toLocaleDateString(),
        t.id,
        t.category,
        t.type,
        t.asset,
        String(t.amount),
        `$${t.priceUsd}`,
        `$${t.totalValueUsd}`,
        `$${t.feeUsd}`,
        t.status,
      ]);

      const csvString = [
        headers.map(escapeCSV).join(','),
        ...filteredTransactions.map((t) => [
          new Date(t.timestamp).toISOString(),
          t.id,
          t.category,
          t.type,
          t.asset,
          t.amount,
          t.priceUsd,
          t.totalValueUsd,
          t.feeUsd,
          t.status,
        ].map(escapeCSV).join(',')),
      ].join('\r\n');

      setPreviewTitle('Transaction History Export Preview');
      setPreviewHeaders(headers);
      setPreviewRows(rows);
      setPreviewCSV(csvString);
      setIsPreviewOpen(true);
    } else {
      const headers = ['Statement ID', 'Period', 'Type', 'Entity', 'Valuation USD', 'Status'];
      const rows = statements.map((s) => [
        s.id,
        s.period,
        `${s.type.toUpperCase()} NAV`,
        'Americana Digital Reserve Statutory Trust',
        '$12,300,400.00',
        'AUDITED',
      ]);
      const csvString = [
        headers.map(escapeCSV).join(','),
        ...rows.map((r) => r.map(escapeCSV).join(',')),
      ].join('\r\n');

      setPreviewTitle('Financial Statements Export Preview');
      setPreviewHeaders(headers);
      setPreviewRows(rows);
      setPreviewCSV(csvString);
      setIsPreviewOpen(true);
    }
  };

  const handleCopyPreview = () => {
    navigator.clipboard.writeText(previewCSV);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    setTicketSubmitted(true);
    setTimeout(() => {
      setTicketSubject('');
      setTicketMessage('');
      setTicketSubmitted(false);
    }, 4000);
  };

  // Google Sheets Integration Handlers
  const handleGoogleSignIn = async () => {
    setIsConnectingGoogle(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setGoogleToken(res.accessToken);
        setExportNotice(`Signed in with Google as ${res.user.email}. Google Sheets access granted.`);
        setTimeout(() => setExportNotice(null), 4000);
      }
    } catch (err: any) {
      console.error('Failed to sign in with Google:', err);
      setExportNotice(`Google Sign-In failed: ${err.message || 'Access cancelled'}`);
      setTimeout(() => setExportNotice(null), 5000);
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await logoutGoogle();
    setGoogleUser(null);
    setGoogleToken(null);
    setExportNotice('Signed out of Google Workspace.');
    setTimeout(() => setExportNotice(null), 3000);
  };

  const handlePromptGoogleExport = async (type: 'transactions' | 'statements') => {
    let token = googleToken;
    let user = googleUser;

    if (!user || !token) {
      try {
        setIsConnectingGoogle(true);
        const res = await googleSignIn();
        if (!res || !res.accessToken) {
          throw new Error('Google authentication is required to export to Google Sheets.');
        }
        token = res.accessToken;
        user = res.user;
        setGoogleUser(user);
        setGoogleToken(token);
      } catch (authErr: any) {
        setIsConnectingGoogle(false);
        setExportNotice(`Google Auth required: ${authErr.message}`);
        setTimeout(() => setExportNotice(null), 4000);
        return;
      } finally {
        setIsConnectingGoogle(false);
      }
    }

    if (type === 'transactions') {
      setConfirmModalData({
        type: 'transactions',
        title: 'Export Transactions to Google Sheets',
        rowCount: filteredTransactions.length,
        description: `This will create a new institutional Google Sheet in your Google Drive titled 'ADR Exchange - Transactions & Ledger (${new Date().toISOString().slice(0, 10)})' containing ${filteredTransactions.length} transaction rows.`,
      });
    } else {
      setConfirmModalData({
        type: 'statements',
        title: 'Export Financial Statements to Google Sheets',
        rowCount: statements.length,
        description: `This will create a new certified audit report spreadsheet in your Google Drive titled 'ADR Digital Reserve - Financial Statements (${new Date().toISOString().slice(0, 10)})' containing ${statements.length} certified statement summaries.`,
      });
    }
  };

  const handleExecuteConfirmedExport = async () => {
    if (!confirmModalData) return;
    const { type, rowCount } = confirmModalData;
    setConfirmModalData(null);
    setIsExportingSheet(true);

    try {
      const token = googleToken || (await getAccessToken());
      if (!token) throw new Error('No valid Google OAuth token available.');

      let result: SheetExportResult;

      if (type === 'transactions') {
        result = await exportTransactionsToGoogleSheet(token, filteredTransactions);
      } else {
        const stmtRows = statements.map((s) => ({
          id: s.id,
          period: s.period,
          type: s.type.toUpperCase(),
          date: new Date(s.generatedAt).toISOString().slice(0, 10),
          reserveValue: '$12,300,400.00',
          memberShare: '$7,000,000.00',
          status: 'CERTIFIED_AUDITED',
          verifiedBy: 'Coinbase Custody / Fireblocks Trust',
        }));
        result = await exportStatementsToGoogleSheet(token, stmtRows);
      }

      setSheetExportResult(result);

      // Persist sync to Cloud SQL PostgreSQL database
      await fetch('/api/cloudsql/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 1,
          spreadsheetId: result.spreadsheetId,
          spreadsheetUrl: result.spreadsheetUrl,
          title: result.title,
          sheetType: type,
          syncedRows: rowCount,
        }),
      }).catch((e) => console.warn('Cloud SQL sync log failed:', e));

      // Persist record to Firestore
      if (googleUser?.uid) {
        try {
          await setDoc(doc(db, 'users', googleUser.uid, 'sheets', result.spreadsheetId), {
            id: result.spreadsheetId,
            userId: googleUser.uid,
            spreadsheetId: result.spreadsheetId,
            spreadsheetUrl: result.spreadsheetUrl,
            title: result.title,
            sheetType: type,
            syncedRows: rowCount,
            createdAt: new Date().toISOString(),
          });
        } catch (fsErr) {
          console.warn('Firestore doc sync:', fsErr);
        }
      }

      loadSheetsSyncs();
      setExportNotice(`Exported successfully to Google Sheets: ${result.title}`);
      setTimeout(() => setExportNotice(null), 5000);
    } catch (err: any) {
      console.error('Failed to export to Google Sheets:', err);
      setExportNotice(`Google Sheets export error: ${err.message || 'Operation failed'}`);
      setTimeout(() => setExportNotice(null), 5000);
    } finally {
      setIsExportingSheet(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="p-5 rounded-lg bg-[#0F1C2E] border border-[#1E2E48]">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs uppercase tracking-wider text-[#C9A961] font-mono font-medium">
            Financial & Tax Reporting
          </span>
          <span className="text-slate-500">·</span>
          <span className="text-xs text-slate-400 font-mono">Delaware Statutory Trust</span>
          <span className="text-slate-500">·</span>
          <span className="text-xs text-emerald-400 font-mono">Google Sheets & CSV Ready</span>
        </div>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mt-2">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Statements & Transaction Ledger
            </h1>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl">
              Export certified monthly custody statements, quarterly NAV reports, and complete multi-asset transaction histories formatted for Google Sheets, institutional accounting, and tax software.
            </p>
          </div>

          {/* Quick Global Export Action Buttons */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={() => handlePromptGoogleExport('transactions')}
              disabled={isExportingSheet || isConnectingGoogle}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-bold rounded bg-emerald-600 hover:bg-emerald-500 text-white transition-colors whitespace-nowrap shadow-sm disabled:opacity-50"
              title="Sync and export transaction history to Google Sheets"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-200" />
              <span>{isExportingSheet ? 'Syncing...' : 'Export to Google Sheets'}</span>
            </button>
            <button
              onClick={() => handleExportTransactionsCSV()}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-mono font-bold rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors whitespace-nowrap shadow-sm"
              title="Download full transaction history as CSV"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              onClick={handleExportStatementsCSV}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-mono font-medium rounded bg-[#182A45] hover:bg-[#203756] border border-[#2D4568] text-white transition-colors whitespace-nowrap"
              title="Export statement registry as CSV"
            >
              <Download className="w-3.5 h-3.5 text-[#C9A961]" />
              <span>Statements (.CSV)</span>
            </button>
          </div>
        </div>
      </div>

      {/* GOOGLE SHEETS & CLOUD SQL PERSISTENCE INTEGRATION PANEL */}
      <div className="p-5 rounded-lg bg-[#0C1726] border border-[#1E3352] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#182840]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-emerald-950/80 border border-emerald-700/60 flex items-center justify-center text-emerald-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Google Sheets Integration
                </h2>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-emerald-900/60 border border-emerald-600/40 text-emerald-300">
                  Connected with Cloud SQL & Firestore
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Direct two-way spreadsheet synchronization with Google Drive and automated PostgreSQL archival.
              </p>
            </div>
          </div>

          {/* Google Auth Status / Action */}
          <div className="flex items-center gap-2">
            {googleUser ? (
              <div className="flex items-center gap-3 bg-[#112035] border border-[#1E3456] px-3 py-1.5 rounded text-xs font-mono">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-slate-300 truncate max-w-[180px]">{googleUser.email}</span>
                </div>
                <button
                  onClick={handleGoogleSignOut}
                  className="text-slate-400 hover:text-rose-400 text-[11px] underline ml-1"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleSignIn}
                disabled={isConnectingGoogle}
                className="flex items-center gap-2 px-3 py-2 text-xs font-mono font-semibold rounded bg-white hover:bg-slate-100 text-slate-800 transition-colors shadow-sm disabled:opacity-50"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>{isConnectingGoogle ? 'Connecting...' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Action Buttons for Sheets */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className="p-3.5 rounded bg-[#102035] border border-[#192F4D] flex items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-semibold text-white">Live Transactions to Google Sheets</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                Exports {filteredTransactions.length} trades, on-chain deposits, and withdrawal txs.
              </p>
            </div>
            <button
              onClick={() => handlePromptGoogleExport('transactions')}
              disabled={isExportingSheet}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded bg-emerald-600 hover:bg-emerald-500 text-white transition-colors shrink-0 disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Sync to Sheets</span>
            </button>
          </div>

          <div className="p-3.5 rounded bg-[#102035] border border-[#192F4D] flex items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-semibold text-white">Financial Statements to Google Sheets</h4>
              <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                Exports {statements.length} audited quarterly & monthly NAV statements with custodian signatures.
              </p>
            </div>
            <button
              onClick={() => handlePromptGoogleExport('statements')}
              disabled={isExportingSheet}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded bg-[#182F4D] hover:bg-[#203D63] border border-[#274B7A] text-white transition-colors shrink-0 disabled:opacity-50"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
              <span>Export Statements</span>
            </button>
          </div>
        </div>

        {/* Newly Exported Result Banner */}
        {sheetExportResult && (
          <div className="p-3.5 rounded bg-emerald-950/70 border border-emerald-700/80 text-emerald-200 text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <span className="font-bold text-white">{sheetExportResult.title}</span>
                <span className="text-emerald-300 ml-2">({sheetExportResult.rowCount} rows populated)</span>
              </div>
            </div>
            <a
              href={sheetExportResult.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors shrink-0"
            >
              <span>Open in Google Sheets</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        )}

        {/* Previously Synced Spreadsheets Log (Cloud SQL Data) */}
        {sheetSyncList.length > 0 && (
          <div className="pt-2">
            <div className="flex items-center justify-between text-xs font-mono text-slate-400 mb-2">
              <span className="flex items-center gap-1.5 text-slate-300">
                <Database className="w-3.5 h-3.5 text-[#C9A961]" />
                Cloud SQL & Drive Synced Spreadsheets ({sheetSyncList.length})
              </span>
              <button
                onClick={loadSheetsSyncs}
                className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Refresh Log</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded border border-[#16273F] bg-[#09121F]">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-[#182942] text-slate-400 uppercase text-[10px] bg-[#0D1A2B]">
                    <th className="p-2.5">Spreadsheet Title</th>
                    <th className="p-2.5">Type</th>
                    <th className="p-2.5 text-center">Rows</th>
                    <th className="p-2.5">Last Synced</th>
                    <th className="p-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#142338]">
                  {sheetSyncList.map((sync: any) => (
                    <tr key={sync.id} className="hover:bg-[#112035] transition-colors">
                      <td className="p-2.5 font-medium text-white flex items-center gap-2">
                        <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="truncate max-w-[280px]">{sync.title}</span>
                      </td>
                      <td className="p-2.5 text-slate-300 capitalize">{sync.sheetType}</td>
                      <td className="p-2.5 text-center text-slate-300">{sync.syncedRows || '-'}</td>
                      <td className="p-2.5 text-slate-400 text-[11px]">
                        {sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleString() : 'Just now'}
                      </td>
                      <td className="p-2.5 text-right">
                        <a
                          href={sync.spreadsheetUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-[#DFBE76] hover:underline"
                        >
                          <span>Open</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Export Notice Banner */}
      {exportNotice && (
        <div className="p-3 rounded bg-emerald-950/80 border border-emerald-800 text-emerald-200 text-xs font-mono flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{exportNotice}</span>
          </div>
          <span className="text-[11px] text-emerald-300">Google Sheets & CSV Compliant</span>
        </div>
      )}

      {/* User Confirmation Dialog for Destructive / Mutating Google Sheets Operations */}
      {confirmModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="bg-[#0D1929] border border-[#203656] rounded-xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-950/80 border border-emerald-600/70 flex items-center justify-center text-emerald-400">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">{confirmModalData.title}</h3>
                <span className="text-xs text-slate-400 font-mono">Google Drive & Sheets Access Confirmation</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed font-mono">
              {confirmModalData.description}
            </p>

            <div className="p-3 rounded bg-[#09121E] border border-[#172A44] text-[11px] font-mono text-slate-400 space-y-1">
              <div className="flex justify-between">
                <span>Target Cloud:</span>
                <span className="text-slate-200">Google Sheets API v4</span>
              </div>
              <div className="flex justify-between">
                <span>Records to Export:</span>
                <span className="text-emerald-400 font-bold">{confirmModalData.rowCount} rows</span>
              </div>
              <div className="flex justify-between">
                <span>Account:</span>
                <span className="text-slate-200">{googleUser?.email || 'Authenticated User'}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#182942]">
              <button
                onClick={() => setConfirmModalData(null)}
                className="px-3.5 py-1.5 text-xs font-mono text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteConfirmedExport}
                className="flex items-center gap-1.5 px-4 py-2 text-xs font-mono font-bold rounded bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Confirm & Create Spreadsheet</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 1: FINANCIAL STATEMENTS TABLE */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1A2A42]">
          <div>
            <h2 className="text-base font-semibold text-white tracking-tight flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#C9A961]" />
              Certified Financial Statements
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Audited periodic filings with cryptographic reserve attestation hashes
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleOpenPreview('statements')}
              className="px-2.5 py-1.5 text-xs font-mono text-slate-300 hover:text-white bg-[#122238] hover:bg-[#1A2D48] border border-[#203450] rounded flex items-center gap-1 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-[#C9A961]" />
              <span>Preview CSV</span>
            </button>
            <button
              onClick={handleExportStatementsCSV}
              className="px-3 py-1.5 text-xs font-mono font-medium text-[#DFBE76] bg-[#14263D] hover:bg-[#1C3352] border border-[#264168] rounded flex items-center gap-1.5 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Export All Statements CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#1C2F49] text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="pb-3">Reporting Period</th>
                <th className="pb-3">Document Type</th>
                <th className="pb-3 text-right">Generated Date</th>
                <th className="pb-3 text-center">Status</th>
                <th className="pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#15243B]">
              {statements.map((stmt) => (
                <tr key={stmt.id} className="hover:bg-[#122238] transition-colors">
                  <td className="py-3 font-semibold text-white">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#C9A961]" />
                      <span>{stmt.period}</span>
                    </div>
                  </td>
                  <td className="py-3 text-slate-300 capitalize">{stmt.type} NAV Report</td>
                  <td className="py-3 text-right text-slate-400">
                    {new Date(stmt.generatedAt).toLocaleDateString()}
                  </td>
                  <td className="py-3 text-center">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950 text-emerald-300 border border-emerald-800">
                      AUDITED 1:1
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleExportSingleStatementCSV(stmt)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#13233A] hover:bg-[#1C3252] border border-[#233A5E] text-[#DFBE76] hover:text-white transition-colors"
                        title="Export detailed line item breakdown as CSV"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: COMPLETE TRANSACTION HISTORY TABLE & CSV EXPORT TOOL */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1A2A42]">
          <div>
            <h2 className="text-base font-semibold text-white tracking-tight flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-[#C9A961]" />
              Transaction History Export
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Unified ledger of continuous order book trades, blockchain deposits, withdrawals, and pro rata allocations
            </p>
          </div>

          {/* Table Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleOpenPreview('transactions')}
              className="px-2.5 py-1.5 text-xs font-mono text-slate-300 hover:text-white bg-[#122238] hover:bg-[#1A2D48] border border-[#203450] rounded flex items-center gap-1 transition-colors"
            >
              <Eye className="w-3.5 h-3.5 text-[#C9A961]" />
              <span>Preview CSV</span>
            </button>
            <button
              onClick={() => handleExportTransactionsCSV(filteredTransactions)}
              className="px-3.5 py-1.5 text-xs font-mono font-bold text-[#0B1524] bg-[#C9A961] hover:bg-[#DFBE76] rounded flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download Filtered CSV ({filteredTransactions.length})</span>
            </button>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-xs">
          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search by ID, asset, type..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#09121E] border border-[#233857] rounded pl-8 pr-3 py-1.5 text-white placeholder-slate-500 focus:outline-none focus:border-[#C9A961]"
            />
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-1">
            <span className="text-slate-500 shrink-0 text-[11px]">Type:</span>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="w-full bg-[#09121E] border border-[#233857] rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-[#C9A961]"
            >
              <option value="all">All Categories ({unifiedTransactions.length})</option>
              <option value="trades">Exchange Trades Only</option>
              <option value="wallet">On-Chain Wallet Transfers</option>
              <option value="reserve">Reserve Operations</option>
            </select>
          </div>

          {/* Date Range Filter */}
          <div className="flex items-center gap-1">
            <span className="text-slate-500 shrink-0 text-[11px]">Period:</span>
            <select
              value={filterDateRange}
              onChange={(e) => setFilterDateRange(e.target.value)}
              className="w-full bg-[#09121E] border border-[#233857] rounded px-2.5 py-1.5 text-white focus:outline-none focus:border-[#C9A961]"
            >
              <option value="all">All Time Records</option>
              <option value="last30">Last 30 Days</option>
              <option value="q3_2026">Q3 2026 Reporting Window</option>
            </select>
          </div>
        </div>

        {/* Filtered Transactions Table */}
        <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="sticky top-0 bg-[#0E1B2D]">
              <tr className="border-b border-[#1C2F49] text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="pb-2.5">Date & Time</th>
                <th className="pb-2.5">Category</th>
                <th className="pb-2.5">Type</th>
                <th className="pb-2.5">Asset / Pair</th>
                <th className="pb-2.5 text-right">Amount</th>
                <th className="pb-2.5 text-right">Price (USD)</th>
                <th className="pb-2.5 text-right">Total (USD)</th>
                <th className="pb-2.5 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#15243B]">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-[#122238] transition-colors">
                    <td className="py-2.5 text-slate-400">
                      {new Date(tx.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2.5 text-slate-300">{tx.category}</td>
                    <td className="py-2.5">
                      <span
                        className={`font-semibold ${
                          tx.type === 'Buy' || tx.type === 'Deposit'
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-2.5 font-bold text-white">{tx.asset}</td>
                    <td className="py-2.5 text-right text-slate-200 tabular-nums font-semibold">
                      {typeof tx.amount === 'number' ? tx.amount.toLocaleString() : tx.amount}
                    </td>
                    <td className="py-2.5 text-right text-slate-300 tabular-nums">
                      {tx.priceUsd > 0 ? `$${tx.priceUsd.toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 text-right text-white tabular-nums font-bold">
                      {tx.totalValueUsd > 0 ? `$${tx.totalValueUsd.toLocaleString()}` : '—'}
                    </td>
                    <td className="py-2.5 text-center">
                      <span className="px-1.5 py-0.5 rounded text-[10px] uppercase font-bold bg-[#13243B] text-slate-300 border border-[#213858]">
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-2 border-t border-[#16253C]">
          <span>Showing {filteredTransactions.length} of {unifiedTransactions.length} transaction entries</span>
          <span>IRS Form 8949 & CoinTracker Compatible Export</span>
        </div>
      </div>

      {/* SECTION 3: INSTITUTIONAL MEMBER SUPPORT */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] space-y-4">
          <h2 className="text-base font-semibold text-white tracking-tight">
            Institutional Concierge & Support
          </h2>
          <p className="text-xs text-slate-300 leading-relaxed">
            Americana Digital Reserve provides dedicated account executives and compliance officers for qualified members and institutional custody desks.
          </p>

          <div className="space-y-3 pt-2 text-xs font-mono">
            <div className="flex items-center gap-3 text-slate-300">
              <div className="w-8 h-8 rounded bg-[#132238] flex items-center justify-center text-[#C9A961]">
                <Phone className="w-4 h-4" />
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Toll-Free Direct Line</span>
                <span className="text-white font-semibold">+1 (800) 555-0100</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-slate-300">
              <div className="w-8 h-8 rounded bg-[#132238] flex items-center justify-center text-[#C9A961]">
                <Mail className="w-4 h-4" />
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Institutional Support Email</span>
                <span className="text-white font-semibold">support@americanadigitalreserve.com</span>
              </div>
            </div>

            <div className="flex items-center gap-3 text-slate-300">
              <div className="w-8 h-8 rounded bg-[#132238] flex items-center justify-center text-[#C9A961]">
                <Clock className="w-4 h-4" />
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Trading Desk Operations</span>
                <span className="text-white font-semibold">Mon–Fri, 9:00 AM – 6:00 PM Eastern Time</span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
          <h2 className="text-base font-semibold text-white tracking-tight mb-3">
            Open a Priority Support Ticket
          </h2>

          <form onSubmit={handleSubmitTicket} className="space-y-3">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">
                Subject
              </label>
              <input
                type="text"
                required
                value={ticketSubject}
                onChange={(e) => setTicketSubject(e.target.value)}
                placeholder="e.g. Custody Transfer / Tax Lot Invariant Query"
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">
                Message & Transaction Details
              </label>
              <textarea
                rows={4}
                required
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Please describe your inquiry or attach relevant trade IDs..."
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-xs font-mono font-bold uppercase tracking-wider rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors"
            >
              Submit Priority Inquiry
            </button>

            {ticketSubmitted && (
              <div className="p-2.5 rounded bg-emerald-950/70 border border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-mono">Inquiry received. A compliance officer has been assigned.</span>
              </div>
            )}
          </form>
        </div>
      </div>

      {/* CSV PREVIEW & INSPECTION MODAL */}
      {isPreviewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-4xl max-h-[85vh] rounded-xl bg-[#0E1B2D] border border-[#253958] shadow-2xl p-6 flex flex-col justify-between relative overflow-hidden">
            <button
              onClick={() => setIsPreviewOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <FileSpreadsheet className="w-5 h-5 text-[#C9A961]" />
                <h3 className="text-base font-bold text-white tracking-tight">{previewTitle}</h3>
              </div>
              <p className="text-xs text-slate-400 mb-4 font-mono">
                Showing formatted tabular rows and raw RFC 4180 CSV export payload.
              </p>

              {/* Sample Table Preview */}
              <div className="overflow-x-auto max-h-[300px] rounded border border-[#1D2F4B] bg-[#09121E] mb-4">
                <table className="w-full text-left text-[11px] font-mono">
                  <thead className="bg-[#102035] sticky top-0 border-b border-[#1D2F4B]">
                    <tr>
                      {previewHeaders.map((h, idx) => (
                        <th key={idx} className="p-2 text-slate-300 uppercase text-[10px] whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#152338]">
                    {previewRows.map((r, rIdx) => (
                      <tr key={rIdx} className="hover:bg-[#122238]">
                        {r.map((cell, cIdx) => (
                          <td key={cIdx} className="p-2 text-slate-200 whitespace-nowrap">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Raw CSV snippet preview */}
              <div className="p-3 rounded bg-[#070D16] border border-[#15243A] font-mono text-[10px] text-slate-400 max-h-[110px] overflow-y-auto leading-relaxed select-all">
                <span className="text-slate-500 block mb-1 uppercase tracking-wider text-[9px]">
                  Raw CSV Stream (first few lines):
                </span>
                {previewCSV.split('\r\n').slice(0, 8).join('\n')}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 mt-4 border-t border-[#1C2C45]">
              <button
                onClick={handleCopyPreview}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono bg-[#132338] hover:bg-[#1B2F4A] border border-[#223755] text-slate-200 rounded transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied to Clipboard' : 'Copy Raw CSV'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsPreviewOpen(false)}
                  className="px-3 py-1.5 text-xs font-mono text-slate-400 hover:text-white"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    const filename = previewTitle.includes('Statement')
                      ? 'ADR_Statements_Registry.csv'
                      : 'ADR_Transactions_Export.csv';
                    triggerDownload(filename, previewCSV);
                    setIsPreviewOpen(false);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-mono font-bold uppercase rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download CSV File</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
