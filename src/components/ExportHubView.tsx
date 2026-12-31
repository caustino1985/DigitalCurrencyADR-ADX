import React, { useState, useEffect } from 'react';
import {
  FileSpreadsheet,
  Download,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  CheckCircle,
  Clock,
  Layers,
  Database,
  RefreshCw,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { initAuth, googleSignIn, logoutGoogle, getAccessToken, db } from '../lib/firebase.ts';
import { exportTransactionsToGoogleSheet, SheetExportResult } from '../services/sheetsService.ts';
import { User as FirebaseUser } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';

export const ExportHubView: React.FC = () => {
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleToken, setGoogleToken] = useState<string | null>(null);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);
  const [isExportingSheet, setIsExportingSheet] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [lastSheetResult, setLastSheetResult] = useState<SheetExportResult | null>(null);
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [sheetSyncList, setSheetSyncList] = useState<any[]>([]);

  // Listen to Google Auth state
  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        if (token) setGoogleToken(token);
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

  const loadSheetsSyncs = () => {
    fetch('/api/cloudsql/sheets-syncs')
      .then((res) => res.json())
      .then((data) => setSheetSyncList(data.syncs || []))
      .catch((err) => console.warn('Failed to load sheets syncs:', err));
  };

  useEffect(() => {
    loadSheetsSyncs();
  }, []);

  const handleGoogleSignIn = async () => {
    setIsConnectingGoogle(true);
    try {
      const res = await googleSignIn();
      if (res) {
        setGoogleUser(res.user);
        setGoogleToken(res.accessToken);
        setExportNotice(`Signed in with Google as ${res.user.email}. Ready for Google Sheets export.`);
        setTimeout(() => setExportNotice(null), 4000);
      }
    } catch (err: any) {
      console.error('Failed to sign in with Google:', err);
      setExportNotice(`Google Sign-In failed: ${err.message || 'Cancelled'}`);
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

  // Google Sheets Export Handler
  const handleExportToGoogleSheets = async (exportType: 'claimants' | 'dyreo' | 'capital') => {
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
        setExportNotice(`Google Auth error: ${authErr.message}`);
        setTimeout(() => setExportNotice(null), 4000);
        return;
      } finally {
        setIsConnectingGoogle(false);
      }
    }

    setIsExportingSheet(true);
    try {
      const validToken = token || (await getAccessToken());
      if (!validToken) throw new Error('No valid Google OAuth token available.');

      let title = '';
      let headers: string[] = [];
      let rows: any[][] = [];

      if (exportType === 'claimants') {
        title = `SSA MORTAR Claimant Triage Queue (${new Date().toISOString().slice(0, 10)})`;
        headers = [
          'Claimant ID',
          'Applicant Name',
          'Age',
          'State',
          'Days in Queue',
          'Mortality Risk Rm',
          'Socioeconomic Vuln Rv',
          'Priority Score P(ci)',
          'Triage Tier',
          'SSA Listing Code',
          'LSH Bucket',
          'Pro Se Aid Assigned',
          'Status',
        ];
        const res = await fetch('/api/trust/claimants');
        const data = await res.json();
        rows = (data.claimants || []).map((c: any) => [
          c.id,
          c.applicantName,
          c.age,
          c.state,
          c.daysInQueue,
          c.mortalityRiskScore,
          c.socioeconomicVulnerability,
          c.finalPriorityScore,
          c.triageTier,
          c.ssaListingCode,
          c.lshBucket,
          c.proSeLegalAidAssigned ? 'YES' : 'NO',
          c.status,
        ]);
      } else if (exportType === 'dyreo') {
        title = `DYREO 25-Year Multi-Period Solvency Projection (${new Date().toISOString().slice(0, 10)})`;
        headers = [
          'Year',
          'Corpus Start USD',
          'Corpus End USD',
          'Gross Yield USD',
          'Gross Yield %',
          'Net Operating Income USD',
          '5-Yr Smoothed Corpus USD',
          '5% Spend Cap USD',
          'Actual Distribution USD',
          'Retained Compounded Growth USD',
          'Claimants Accelerated',
          'Lives Saved',
          'Actuarial Mortality Rate (/1k)',
        ];
        const res = await fetch('/api/trust/dyreo-simulate?horizon=25');
        const data = await res.json();
        rows = (data.yearlyTrajectory || []).map((y: any) => [
          y.year,
          y.corpusStart,
          y.corpusEnd,
          y.grossYieldAmount,
          `${y.grossYieldPct}%`,
          y.netNoi,
          y.fiveYearAvgCorpus,
          y.spendLimit,
          y.actualDistribution,
          y.retainedCompoundedGrowth,
          y.claimantsAccelerated,
          y.preventableDeathsAverted,
          y.actuarialMortalityRate,
        ]);
      } else {
        title = `Perpetual Trust Capital & Bond Tranches (${new Date().toISOString().slice(0, 10)})`;
        headers = ['Issuer', 'Description', 'CUSIP', 'Par Value USD', 'Interest Rate %', 'Settlement Terms', 'Perpetual Replacement Asset'];
        const res = await fetch('/api/trust/capital-tranches');
        const data = await res.json();
        rows = (data.bondTranches || []).map((b: any) => [
          b.issuer,
          b.description,
          b.cusip,
          b.parValueUsd,
          `${b.interestRatePct}%`,
          b.settlementTerms,
          b.perpetualReplacementAsset,
        ]);
      }

      // Create Google Sheet using Google Sheets API v4
      const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${validToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          properties: { title },
          sheets: [{ properties: { title: 'Report Data', gridProperties: { rowCount: rows.length + 10, columnCount: headers.length + 2 } } }],
        }),
      });

      if (!createRes.ok) {
        const errJson = await createRes.json();
        throw new Error(errJson.error?.message || 'Failed to create Google Spreadsheet');
      }

      const createData = await createRes.json();
      const spreadsheetId = createData.spreadsheetId;
      const spreadsheetUrl = createData.spreadsheetUrl;

      // Populate values
      const allValues = [headers, ...rows];
      await fetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Report Data!A1:append?valueInputOption=USER_ENTERED`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${validToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ values: allValues }),
        }
      );

      const result: SheetExportResult = {
        spreadsheetId,
        spreadsheetUrl,
        title,
        rowCount: rows.length,
        exportedAt: new Date().toISOString(),
      };

      setLastSheetResult(result);

      // Persist to Cloud SQL
      await fetch('/api/cloudsql/sheets-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: 1,
          spreadsheetId,
          spreadsheetUrl,
          title,
          sheetType: exportType,
          syncedRows: rows.length,
        }),
      }).catch((e) => console.warn('Cloud SQL sheets sync log:', e));

      // Persist to Firestore
      if (user?.uid) {
        try {
          await setDoc(doc(db, 'users', user.uid, 'sheets', spreadsheetId), {
            id: spreadsheetId,
            userId: user.uid,
            spreadsheetId,
            spreadsheetUrl,
            title,
            sheetType: exportType,
            syncedRows: rows.length,
            createdAt: new Date().toISOString(),
          });
        } catch (fsErr) {
          console.warn('Firestore doc write:', fsErr);
        }
      }

      loadSheetsSyncs();
      setExportNotice(`Successfully exported to Google Sheets: ${title}`);
      setTimeout(() => setExportNotice(null), 5000);
    } catch (err: any) {
      console.error('Google Sheets export failed:', err);
      setExportNotice(`Export error: ${err.message || 'Operation failed'}`);
      setTimeout(() => setExportNotice(null), 5000);
    } finally {
      setIsExportingSheet(false);
    }
  };

  const handleDownloadCSV = (type: string) => {
    window.location.href = `/api/trust/export-csv?type=${type}`;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0C1729] via-[#0E1E34] to-[#0A1627] border border-[#1E375A] shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                Institutional Data Dispersal
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-xs text-[#DFBE76] font-mono font-semibold">
                Google Sheets v4 API & CSV Exporter
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Export Hub: Google Sheets Integration & Certified Ledgers
            </h1>
            <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
              Export real-time SSA MORTAR claimant triage queues, 25-year DYREO multi-period actuarial forecasts, and $300M capital restructuring ledgers directly to authenticated Google Drive spreadsheets and downloadable certified CSVs.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {googleUser ? (
              <div className="flex items-center gap-3 bg-[#112035] border border-[#1E3456] px-3.5 py-2 rounded-lg text-xs font-mono">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-white font-medium">{googleUser.email}</span>
                </div>
                <button
                  onClick={handleGoogleSignOut}
                  className="text-slate-400 hover:text-rose-400 underline text-[11px]"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <button
                onClick={handleGoogleSignIn}
                disabled={isConnectingGoogle}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 text-xs font-mono font-bold shadow-md transition-all disabled:opacity-50"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>{isConnectingGoogle ? 'Connecting...' : 'Sign in with Google'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {exportNotice && (
        <div className="p-3.5 rounded-lg bg-emerald-950/80 border border-emerald-600/70 text-xs font-mono text-emerald-200 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{exportNotice}</span>
          </div>
          <button onClick={() => setExportNotice(null)} className="text-emerald-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {lastSheetResult && (
        <div className="p-4 rounded-xl bg-[#0B1F34] border border-emerald-500/60 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xl">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-900/60 border border-emerald-600 flex items-center justify-center text-emerald-300">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-white font-mono">{lastSheetResult.title}</div>
              <div className="text-[11px] text-emerald-300 font-mono">
                {lastSheetResult.rowCount} rows successfully synchronized to Google Drive!
              </div>
            </div>
          </div>
          <a
            href={lastSheetResult.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
          >
            <span>Open in Google Sheets</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      )}

      {/* 3 Main Export Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Card 1: MORTAR Queue */}
        <div className="p-5 rounded-xl bg-[#0B1524] border border-[#193050] space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-cyan-950 border border-cyan-800 flex items-center justify-center text-cyan-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white font-mono">
              SSA MORTAR Claimant Triage Queue
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Complete active claimant queue formatted with 6-month mortality risk $R_m(c_i)$, socioeconomic vulnerability $R_v(c_i)$, LSH hash bucket clusters, and SSA Blue Book Listing crosswalks.
            </p>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#16273E]">
            <button
              onClick={() => handleExportToGoogleSheets('claimants')}
              disabled={isExportingSheet || isConnectingGoogle}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export to Google Sheets</span>
            </button>
            <button
              onClick={() => handleDownloadCSV('claimants')}
              className="w-full py-2 rounded-lg bg-[#14263E] hover:bg-[#1C3556] text-slate-200 border border-[#203D66] font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4 text-cyan-400" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {/* Card 2: DYREO 25-Year Projection */}
        <div className="p-5 rounded-xl bg-[#0B1524] border border-[#193050] space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-amber-950 border border-amber-800 flex items-center justify-center text-amber-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white font-mono">
              DYREO 25-Year Multi-Period Solvency
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Actuarial year-by-year trajectory modeling corpus preservation, 5% 5-year smoothed dispersal ceilings, excess yield compounding, lives saved, and clean energy GWh generated.
            </p>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#16273E]">
            <button
              onClick={() => handleExportToGoogleSheets('dyreo')}
              disabled={isExportingSheet || isConnectingGoogle}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export to Google Sheets</span>
            </button>
            <button
              onClick={() => handleDownloadCSV('dyreo')}
              className="w-full py-2 rounded-lg bg-[#14263E] hover:bg-[#1C3556] text-slate-200 border border-[#203D66] font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>

        {/* Card 3: Capital & Bond Tranches */}
        <div className="p-5 rounded-xl bg-[#0B1524] border border-[#193050] space-y-4 flex flex-col justify-between">
          <div className="space-y-2">
            <div className="w-9 h-9 rounded-lg bg-purple-950 border border-purple-800 flex items-center justify-center text-purple-400">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white font-mono">
              Capital Portfolio & Bond Tranches
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              $300,000,000 dual sub-account structure (Sub-Account A Sovereign Liquidity & Sub-Account B Infrastructure), CUSIP numbers, settlement terms, and pro rata equity replacement assets.
            </p>
          </div>

          <div className="space-y-2 pt-2 border-t border-[#16273E]">
            <button
              onClick={() => handleExportToGoogleSheets('capital')}
              disabled={isExportingSheet || isConnectingGoogle}
              className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold flex items-center justify-center gap-2 shadow-md transition-all disabled:opacity-50"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>Export to Google Sheets</span>
            </button>
            <button
              onClick={() => handleDownloadCSV('capital')}
              className="w-full py-2 rounded-lg bg-[#14263E] hover:bg-[#1C3556] text-slate-200 border border-[#203D66] font-mono text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4 text-purple-400" />
              <span>Download CSV</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cloud SQL Synchronization Audit History */}
      {sheetSyncList.length > 0 && (
        <div className="p-5 rounded-xl bg-[#09121F] border border-[#192F4D] space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-[#16273E]">
            <Database className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-bold text-white font-mono uppercase tracking-wide">
              Cloud SQL & Firestore Persistent Spreadsheets Ledger
            </h3>
          </div>
          <div className="divide-y divide-[#14263E]">
            {sheetSyncList.map((s, idx) => (
              <div key={idx} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono">
                <div>
                  <span className="font-semibold text-white">{s.title}</span>
                  <div className="text-[11px] text-slate-400">
                    Type: {s.sheetType} • Synced Rows: {s.syncedRows} • {new Date(s.lastSyncedAt).toLocaleString()}
                  </div>
                </div>
                <a
                  href={s.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-400 hover:underline flex items-center gap-1 shrink-0"
                >
                  <span>Open Sheet</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
