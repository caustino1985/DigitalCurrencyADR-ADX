import React, { useState, useEffect, useCallback } from 'react';
import { Navbar } from './components/Navbar.tsx';
import { EnterpriseProvider, useEnterprise } from './components/EnterpriseProvider.tsx';
import { AccessibilityDrawer } from './components/AccessibilityDrawer.tsx';
import { CommandCenterView } from './components/CommandCenterView.tsx';
import { SsaUtilityView } from './components/SsaUtilityView.tsx';
import { AccessibleExchangeView } from './components/AccessibleExchangeView.tsx';
import { CobolDivisionView } from './components/CobolDivisionView.tsx';
import { VaultGovernanceView } from './components/VaultGovernanceView.tsx';
import { TwoFactorModal } from './components/TwoFactorModal.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { User, Member, Holding, Order, Trade, Activity, Statement } from './types';
import { testFirestoreConnection } from './lib/firebase.ts';

function AppShell() {
  const [currentView, setCurrentView] = useState<string>('command');
  const [subTab, setSubTab] = useState<string | undefined>(undefined);
  const [isA11yOpen, setIsA11yOpen] = useState<boolean>(false);
  const [is2FAOpen, setIs2FAOpen] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);

  // Legacy backend API state so mounted Wallet/Conversion/Reserve/Statements views remain live
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [statements, setStatements] = useState<Statement[]>([]);

  const { enterpriseRunning, startEnterprise, stopEnterprise } = useEnterprise();

  const loadState = useCallback(async () => {
    try {
      const [userRes, summaryRes, holdingsRes, activityRes, ordersRes, tradesRes, statementsRes] =
        await Promise.all([
          fetch('/api/auth/me'),
          fetch('/api/member/summary'),
          fetch('/api/member/holdings'),
          fetch('/api/member/activity'),
          fetch('/api/trading/orders'),
          fetch('/api/trading/trades'),
          fetch('/api/member/statements'),
        ]);

      if (userRes.ok) {
        const u = await userRes.json();
        setCurrentUser(u.user);
      }
      if (summaryRes.ok) {
        const s = await summaryRes.json();
        setMember(s.member);
      }
      if (holdingsRes.ok) {
        const h = await holdingsRes.json();
        setHoldings(h.holdings || []);
      }
      if (activityRes.ok) {
        const a = await activityRes.json();
        setActivity(a.items || []);
      }
      if (ordersRes.ok) {
        const o = await ordersRes.json();
        setOrders(o.orders || []);
      }
      if (tradesRes.ok) {
        const t = await tradesRes.json();
        setTrades(t.trades || []);
      }
      if (statementsRes.ok) {
        const st = await statementsRes.json();
        setStatements(st.statements || []);
      }
    } catch (err) {
      console.error('Error fetching state:', err);
    }
  }, []);

  useEffect(() => {
    loadState();
    testFirestoreConnection();
  }, [loadState]);

  const handleNavigate = useCallback((view: string, nextSubTab?: string) => {
    if (view === 'wallets' || view === 'conversion') {
      setCurrentView('exchange');
      setSubTab('wallets');
    } else if (view === 'trading' || view === 'holdings') {
      setCurrentView('exchange');
      setSubTab('reserve');
    } else if (view === 'statements' || view === 'reconciliation' || view === 'image-ai') {
      setCurrentView('vault');
      setSubTab('custody');
    } else if (view === 'dyreo' || view === 'hiv-zinc' || view === 'osip') {
      setCurrentView('ssa');
      setSubTab(view === 'hiv-zinc' ? 'rnd' : view);
    } else {
      setCurrentView(view);
      setSubTab(nextSubTab);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Global keyboard shortcuts (Alt+1..5, Alt+A, Alt+S, Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isA11yOpen) setIsA11yOpen(false);
        if (is2FAOpen) setIs2FAOpen(false);
        if (isAuthOpen) setIsAuthOpen(false);
        return;
      }
      if (!e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === '1') {
        e.preventDefault();
        handleNavigate('command');
      } else if (k === '2') {
        e.preventDefault();
        handleNavigate('ssa');
      } else if (k === '3') {
        e.preventDefault();
        handleNavigate('exchange');
      } else if (k === '4') {
        e.preventDefault();
        handleNavigate('cobol');
      } else if (k === '5') {
        e.preventDefault();
        handleNavigate('vault');
      } else if (k === 'a') {
        e.preventDefault();
        setIsA11yOpen((prev) => !prev);
      } else if (k === 's') {
        e.preventDefault();
        if (enterpriseRunning) stopEnterprise();
        else startEnterprise();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [enterpriseRunning, handleNavigate, is2FAOpen, isA11yOpen, isAuthOpen, startEnterprise, stopEnterprise]);

  const handleUserAuthenticated = (user: User) => {
    setCurrentUser(user);
    loadState();
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col selection:bg-sky-500/30 selection:text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[120] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-sky-500 focus:text-slate-950 focus:font-semibold"
      >
        Skip to main content
      </a>

      <Navbar
        currentView={currentView}
        onSelectView={(v) => handleNavigate(v)}
        onOpenAccessibility={() => setIsA11yOpen(true)}
      />

      <main id="main-content" className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-8 pb-6">
        {currentView === 'command' && <CommandCenterView onNavigate={handleNavigate} />}

        {currentView === 'ssa' && <SsaUtilityView initialTab={subTab} onNavigate={handleNavigate} />}

        {currentView === 'exchange' && (
          <AccessibleExchangeView
            initialTab={subTab}
            tadrBalance={member?.tADRBalance || 7000000}
            holdings={holdings}
            orders={orders}
            trades={trades}
            onRefreshState={loadState}
            onNavigate={handleNavigate}
            onOpenAuth={() => setIsAuthOpen(true)}
          />
        )}

        {currentView === 'cobol' && <CobolDivisionView />}

        {currentView === 'vault' && (
          <VaultGovernanceView
            initialTab={subTab}
            statements={statements}
            activity={activity}
            orders={orders}
            trades={trades}
            holdings={holdings}
            onOpen2FA={() => setIs2FAOpen(true)}
            onOpenAuth={() => setIsAuthOpen(true)}
          />
        )}
      </main>

      <footer className="mt-auto border-t border-slate-800/80 bg-[#080b13] py-6 text-xs text-slate-400">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            Public Trust &amp; Exchange Foundation (PSDLEF) · Charter PSDLEF-CENTURY-2026-XCI · $1B Principal · 100-Year Horizon
          </p>
          <p>
            Local simulation sandbox · SHA3-512 Merkle &amp; FIPS 203/204 attestation
          </p>
        </div>
      </footer>

      <AccessibilityDrawer isOpen={isA11yOpen} onClose={() => setIsA11yOpen(false)} />

      <TwoFactorModal isOpen={is2FAOpen} onClose={() => setIs2FAOpen(false)} />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        currentUser={currentUser}
        onUserAuthenticated={handleUserAuthenticated}
      />
    </div>
  );
}

export default function App() {
  return (
    <EnterpriseProvider>
      <AppShell />
    </EnterpriseProvider>
  );
}
