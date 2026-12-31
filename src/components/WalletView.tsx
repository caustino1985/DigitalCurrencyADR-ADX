import React, { useState, useEffect } from 'react';
import { CryptoWallet, WalletTransaction, GoogleWalletXfer } from '../types';
import { saveGoogleWalletXferToFirestore } from '../services/googleWalletService';
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  Copy,
  Check,
  Shield,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  Layers,
  Sparkles,
  CreditCard,
  QrCode,
  Send,
} from 'lucide-react';

interface WalletViewProps {
  onBalanceChange: () => void;
}

export const WalletView: React.FC<WalletViewProps> = ({ onBalanceChange }) => {
  const [wallets, setWallets] = useState<CryptoWallet[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [googleWalletXfers, setGoogleWalletXfers] = useState<GoogleWalletXfer[]>([]);
  const [selectedAsset, setSelectedAsset] = useState<string>('BTC');
  const [activeTab, setActiveTab] = useState<'overview' | 'deposit' | 'withdraw' | 'google-wallet'>('overview');

  // Deposit Simulation Form state
  const [depositAmount, setDepositAmount] = useState<string>('0.25');
  const [isDepositing, setIsDepositing] = useState<boolean>(false);
  const [depositSuccess, setDepositSuccess] = useState<string | null>(null);

  // Withdrawal Form state
  const [withdrawAddress, setWithdrawAddress] = useState<string>('');
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [withdrawTotp, setWithdrawTotp] = useState<string>('582914');
  const [isWithdrawing, setIsWithdrawing] = useState<boolean>(false);
  const [withdrawFeedback, setWithdrawFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Google Wallet Xfer Form state
  const [gwDirection, setGwDirection] = useState<'to_google_wallet' | 'from_google_wallet'>('to_google_wallet');
  const [gwAmount, setGwAmount] = useState<string>('5000');
  const [gwEmail, setGwEmail] = useState<string>('demo@example.com');
  const [gwMemo, setGwMemo] = useState<string>('Institutional Settlement Xfer');
  const [gwTotp, setGwTotp] = useState<string>('582914');
  const [isCreatingXfer, setIsCreatingXfer] = useState<boolean>(false);
  const [latestXfer, setLatestXfer] = useState<GoogleWalletXfer | null>(null);
  const [gwFeedback, setGwFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showPassJson, setShowPassJson] = useState<boolean>(false);
  const [showWalletModal, setShowWalletModal] = useState<boolean>(false);

  // Address copy state
  const [copied, setCopied] = useState<boolean>(false);

  const fetchWallets = async () => {
    try {
      const [wRes, txRes, gwRes] = await Promise.all([
        fetch('/api/wallets'),
        fetch('/api/wallets/transactions'),
        fetch('/api/wallets/google-wallet/xfers'),
      ]);
      if (wRes.ok) {
        const data = await wRes.json();
        setWallets(data.wallets || []);
      }
      if (txRes.ok) {
        const data = await txRes.json();
        setTransactions(data.transactions || []);
      }
      if (gwRes.ok) {
        const data = await gwRes.json();
        setGoogleWalletXfers(data.xfers || []);
        if (!latestXfer && data.xfers?.length > 0) {
          setLatestXfer(data.xfers[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load wallet data:', err);
    }
  };

  useEffect(() => {
    fetchWallets();
  }, []);

  const activeWallet = wallets.find((w) => w.asset === selectedAsset) || wallets[0];

  const handleCopyAddress = (addr: string) => {
    navigator.clipboard.writeText(addr);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Simulate on-chain deposit
  const handleSimulateDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsDepositing(true);
    setDepositSuccess(null);

    try {
      const res = await fetch('/api/wallets/deposit/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          asset: selectedAsset,
          amount: parseFloat(depositAmount),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Deposit failed');

      setDepositSuccess(data.message);
      fetchWallets();
      onBalanceChange();
    } catch (err: any) {
      alert(err.message || 'Deposit simulation failed');
    } finally {
      setIsDepositing(false);
    }
  };

  // Execute withdrawal
  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsWithdrawing(true);
    setWithdrawFeedback(null);

    try {
      const res = await fetch('/api/wallets/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          asset: selectedAsset,
          toAddress: withdrawAddress.trim(),
          amount: parseFloat(withdrawAmount),
          totpCode: withdrawTotp.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Withdrawal failed');

      setWithdrawFeedback({
        type: 'success',
        message: data.message,
      });
      setWithdrawAddress('');
      setWithdrawAmount('');
      fetchWallets();
      onBalanceChange();
    } catch (err: any) {
      setWithdrawFeedback({
        type: 'error',
        message: err.message || 'Withdrawal request failed',
      });
    } finally {
      setIsWithdrawing(false);
    }
  };

  // Create Google Wallet Xfer
  const handleCreateGoogleWalletXfer = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreatingXfer(true);
    setGwFeedback(null);

    try {
      const res = await fetch('/api/wallets/google-wallet/xfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          direction: gwDirection,
          asset: selectedAsset,
          amount: parseFloat(gwAmount),
          recipientEmail: gwEmail.trim(),
          memo: gwMemo.trim(),
          totpCode: gwTotp.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Google Wallet xfer failed');

      const createdXfer: GoogleWalletXfer = data.xfer;
      setLatestXfer(createdXfer);

      let syncedFirestore = false;
      try {
        syncedFirestore = await saveGoogleWalletXferToFirestore(createdXfer);
      } catch (fsErr) {
        console.warn('Firestore Google Wallet Xfer sync skipped:', fsErr);
      }

      setGwFeedback({
        type: 'success',
        message: `${data.message}${syncedFirestore ? ' (Synced to Firestore)' : ''}`,
      });
      fetchWallets();
      onBalanceChange();
    } catch (err: any) {
      setGwFeedback({
        type: 'error',
        message: err.message || 'Failed to create Google Wallet xfer',
      });
    } finally {
      setIsCreatingXfer(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-lg bg-[#0F1C2E] border border-[#1E2E48]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase tracking-wider text-[#C9A961] font-mono font-medium">
              Multi-Asset Custody Engine
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs text-slate-400 font-mono">
              Cold Vault / Hot Wallet Segregation
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Cryptocurrency Wallets & Transfer Gateway
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Segregated institutional on-chain addresses for Bitcoin (BTC), Ethereum (ETH), and digital dollar reserves with multi-sig security.
          </p>
        </div>

        {/* Action Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#09121E] rounded border border-[#18263D]">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-3 py-1.5 text-xs font-mono font-semibold rounded transition-colors ${
              activeTab === 'overview'
                ? 'bg-[#182A45] text-[#DFBE76] border border-[#2B456E]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('deposit')}
            className={`px-3 py-1.5 text-xs font-mono font-semibold rounded transition-colors flex items-center gap-1 ${
              activeTab === 'deposit'
                ? 'bg-[#182A45] text-emerald-400 border border-[#2B456E]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ArrowDownLeft className="w-3.5 h-3.5" />
            Deposit
          </button>
          <button
            onClick={() => setActiveTab('withdraw')}
            className={`px-3 py-1.5 text-xs font-mono font-semibold rounded transition-colors flex items-center gap-1 ${
              activeTab === 'withdraw'
                ? 'bg-[#182A45] text-amber-400 border border-[#2B456E]'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ArrowUpRight className="w-3.5 h-3.5" />
            Withdraw
          </button>
          <button
            onClick={() => setActiveTab('google-wallet')}
            className={`px-3 py-1.5 text-xs font-mono font-semibold rounded transition-colors flex items-center gap-1.5 ${
              activeTab === 'google-wallet'
                ? 'bg-[#201D13] text-[#DFBE76] border border-[#C9A961]'
                : 'text-slate-300 hover:text-[#DFBE76]'
            }`}
          >
            <CreditCard className="w-3.5 h-3.5" />
            Google Wallet Xfer
          </button>
        </div>
      </div>

      {/* Asset Selector Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {wallets.map((w) => {
          const isSelected = selectedAsset === w.asset;
          return (
            <button
              key={w.asset}
              type="button"
              onClick={() => {
                setSelectedAsset(w.asset);
                setWithdrawFeedback(null);
                setDepositSuccess(null);
              }}
              className={`p-3.5 rounded-lg text-left transition-all border ${
                isSelected
                  ? 'bg-[#142338] border-[#C9A961] shadow-sm'
                  : 'bg-[#0E1B2D] border-[#1C2C45] hover:border-[#2A4269]'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold font-mono text-white">{w.symbol}</span>
                <span className="text-[10px] font-mono text-slate-400">{w.name}</span>
              </div>
              <div className="text-sm font-bold font-mono text-white tabular-nums">
                {w.asset === 'BTC' || w.asset === 'ETH' ? w.totalBalance.toFixed(4) : w.totalBalance.toLocaleString()}
              </div>
              <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                Avail: {w.asset === 'BTC' || w.asset === 'ETH' ? w.availableBalance.toFixed(4) : w.availableBalance.toLocaleString()}
              </div>
            </button>
          );
        })}
      </div>

      {/* Main View Port based on Tab */}
      {activeTab === 'overview' && activeWallet && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left Column (7 cols): Wallet Deep Dive & Hot/Cold Architecture */}
          <div className="lg:col-span-7 space-y-4">
            <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
              <div className="flex items-center justify-between pb-3 border-b border-[#1C2C45] mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded bg-[#182942] border border-[#2E4770] flex items-center justify-center font-bold text-xs text-[#DFBE76]">
                    {activeWallet.symbol}
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-white tracking-tight">
                      {activeWallet.name} ({activeWallet.symbol}) Custody Details
                    </h2>
                    <span className="text-xs text-slate-400 font-mono">{activeWallet.network}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveTab('deposit')}
                    className="px-3 py-1.5 text-xs font-mono font-medium rounded bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-800 text-emerald-200"
                  >
                    Deposit
                  </button>
                  <button
                    onClick={() => setActiveTab('withdraw')}
                    className="px-3 py-1.5 text-xs font-mono font-medium rounded bg-[#182A45] hover:bg-[#203756] border border-[#2D4568] text-white"
                  >
                    Withdraw
                  </button>
                  <button
                    onClick={() => setActiveTab('google-wallet')}
                    className="px-3 py-1.5 text-xs font-mono font-semibold rounded bg-[#201D13] hover:bg-[#2C2719] border border-[#C9A961]/70 text-[#DFBE76]"
                  >
                    Google Wallet Xfer
                  </button>
                </div>
              </div>

              {/* Balances Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 font-mono text-xs mb-5">
                <div className="p-3 bg-[#0A1320] rounded border border-[#16253C]">
                  <span className="text-slate-400 block text-[11px]">Total Balance</span>
                  <span className="text-white font-bold text-sm block mt-0.5 tabular-nums">
                    {activeWallet.totalBalance.toLocaleString()} {activeWallet.symbol}
                  </span>
                </div>

                <div className="p-3 bg-[#0A1320] rounded border border-[#16253C]">
                  <span className="text-slate-400 block text-[11px]">Available to Trade</span>
                  <span className="text-emerald-400 font-bold text-sm block mt-0.5 tabular-nums">
                    {activeWallet.availableBalance.toLocaleString()} {activeWallet.symbol}
                  </span>
                </div>

                <div className="p-3 bg-[#0A1320] rounded border border-[#16253C]">
                  <span className="text-slate-400 block text-[11px]">Locked in Orders</span>
                  <span className="text-amber-400 font-bold text-sm block mt-0.5 tabular-nums">
                    {activeWallet.lockedBalance.toLocaleString()} {activeWallet.symbol}
                  </span>
                </div>
              </div>

              {/* Hot vs Cold Storage Segregation Architecture */}
              <div className="p-4 rounded bg-[#09121E] border border-[#18263D] space-y-3">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#C9A961]" />
                    Storage Segregation Model
                  </span>
                  <span className="text-emerald-400">95% Cold Vault / 5% Hot Buffer</span>
                </div>

                {/* Progress bar */}
                <div className="w-full h-2.5 rounded-full bg-[#142338] overflow-hidden flex">
                  <div style={{ width: '95%' }} className="bg-[#C9A961]" title="Multi-Sig Cold Storage (95%)" />
                  <div style={{ width: '5%' }} className="bg-emerald-500" title="Hot Liquidity Buffer (5%)" />
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs font-mono pt-1">
                  <div className="p-2 rounded bg-[#101F33]">
                    <span className="text-slate-400 block text-[10px]">Cold Storage (Multi-Sig Vault)</span>
                    <span className="text-[#DFBE76] font-semibold">
                      {activeWallet.coldBalance.toLocaleString()} {activeWallet.symbol} (95%)
                    </span>
                    <span className="text-[10px] text-slate-500 block">Coinbase Custody & BitGo Trust</span>
                  </div>
                  <div className="p-2 rounded bg-[#101F33]">
                    <span className="text-slate-400 block text-[10px]">Hot Wallet (Instant Settlement)</span>
                    <span className="text-emerald-400 font-semibold">
                      {activeWallet.hotBalance.toLocaleString()} {activeWallet.symbol} (5%)
                    </span>
                    <span className="text-[10px] text-slate-500 block">Fireblocks MPC Insured Liquidity</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (5 cols): Address & Chain Specification */}
          <div className="lg:col-span-5 p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] flex flex-col justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white tracking-tight uppercase font-mono mb-3">
                Designated Deposit Address
              </h2>

              <div className="p-4 rounded bg-[#09121E] border border-[#1C2E4A] mb-4">
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-1">
                  Network: {activeWallet.network}
                </span>
                <div className="font-mono text-xs text-[#DFBE76] break-all select-all font-semibold my-2">
                  {activeWallet.address}
                </div>

                <button
                  onClick={() => handleCopyAddress(activeWallet.address)}
                  className="w-full py-2 px-3 text-xs font-mono rounded bg-[#132338] hover:bg-[#1A2E49] border border-[#243956] text-slate-200 flex items-center justify-center gap-1.5 transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied to Clipboard' : 'Copy Public Address'}</span>
                </button>
              </div>

              <div className="space-y-2 text-xs font-mono text-slate-400">
                <div className="flex justify-between py-1 border-b border-[#152338]">
                  <span>Minimum Deposit:</span>
                  <span className="text-white font-semibold">{activeWallet.minDeposit} {activeWallet.symbol}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#152338]">
                  <span>Confirmations Required:</span>
                  <span className="text-white font-semibold">{activeWallet.asset === 'BTC' ? '6 blocks' : '12 blocks'}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-[#152338]">
                  <span>Standard Withdrawal Fee:</span>
                  <span className="text-white font-semibold">{activeWallet.withdrawalFee} {activeWallet.symbol}</span>
                </div>
              </div>
            </div>

            <div className="pt-4 mt-4 border-t border-[#1C2C45]">
              <button
                onClick={() => setActiveTab('deposit')}
                className="w-full py-2.5 text-xs font-mono font-bold uppercase rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors"
              >
                Simulate Inbound Test Deposit →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab: DEPOSIT SIMULATION & ADDRESS */}
      {activeTab === 'deposit' && activeWallet && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] space-y-4">
            <h2 className="text-base font-bold text-white tracking-tight">
              Deposit {activeWallet.name} ({activeWallet.symbol})
            </h2>

            <div className="p-4 rounded bg-[#09121E] border border-[#18263D] text-xs font-mono">
              <span className="text-slate-400 block text-[10px] uppercase tracking-wider mb-1">
                Your Segregated {activeWallet.symbol} Address
              </span>
              <div className="text-sm font-bold text-[#DFBE76] break-all my-2">
                {activeWallet.address}
              </div>
              <button
                onClick={() => handleCopyAddress(activeWallet.address)}
                className="py-1.5 px-3 rounded bg-[#132238] hover:bg-[#1A2E49] border border-[#243956] text-white flex items-center gap-1.5 text-xs"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Address'}</span>
              </button>
            </div>

            <div className="p-3 bg-[#112035] rounded border border-[#1C3252] text-xs text-slate-300 leading-relaxed">
              <span className="text-[#C9A961] font-bold block mb-1">Important Notice:</span>
              Send only {activeWallet.symbol} to this address. Sending unsupported tokens or utilizing incorrect networks may result in delayed recovery or asset forfeiture.
            </div>
          </div>

          <div className="lg:col-span-6 p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C9A961]" />
              <h2 className="text-base font-bold text-white tracking-tight">
                Simulate Inbound Blockchain Deposit
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              For evaluation and integration testing, simulate a validated transaction confirmed on the {activeWallet.network}.
            </p>

            <form onSubmit={handleSimulateDeposit} className="space-y-4">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Deposit Amount ({activeWallet.symbol})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-[#C9A961]"
                />
              </div>

              <button
                type="submit"
                disabled={isDepositing}
                className="w-full py-2.5 px-4 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
              >
                {isDepositing ? 'Processing Blockchain Blocks...' : `Confirm & Credit ${depositAmount} ${activeWallet.symbol}`}
              </button>
            </form>

            {depositSuccess && (
              <div className="p-3 rounded bg-emerald-950/70 border border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="font-mono">{depositSuccess}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab: WITHDRAWAL GATEWAY */}
      {activeTab === 'withdraw' && activeWallet && (
        <div className="p-6 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] max-w-2xl mx-auto space-y-5">
          <div className="border-b border-[#1C2C45] pb-3">
            <h2 className="text-lg font-bold text-white tracking-tight">
              Withdraw {activeWallet.name} ({activeWallet.symbol})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Available Balance: {activeWallet.availableBalance.toLocaleString()} {activeWallet.symbol}
            </p>
          </div>

          <form onSubmit={handleWithdraw} className="space-y-4">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">
                Recipient {activeWallet.symbol} Address ({activeWallet.network})
              </label>
              <input
                type="text"
                required
                value={withdrawAddress}
                onChange={(e) => setWithdrawAddress(e.target.value)}
                placeholder={
                  activeWallet.asset === 'BTC'
                    ? 'bc1q...'
                    : activeWallet.asset === 'ETH' || activeWallet.asset === 'USDC'
                    ? '0x...'
                    : 'Recipient public address'
                }
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
              <span className="text-[10px] text-slate-500 font-mono mt-1 block">
                Address format is strictly verified against cryptographic checksum rules.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Amount to Send
                </label>
                <input
                  type="number"
                  step="any"
                  min={activeWallet.minWithdrawal}
                  required
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  placeholder={`Min ${activeWallet.minWithdrawal}`}
                  className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  Two-Factor Authentication (TOTP)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={withdrawTotp}
                  onChange={(e) => setWithdrawTotp(e.target.value)}
                  placeholder="6-digit code"
                  className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-center text-white tracking-widest focus:outline-none focus:border-[#C9A961]"
                />
              </div>
            </div>

            {/* Fee summary */}
            <div className="p-3 bg-[#0A1320] rounded border border-[#18263D] text-xs font-mono space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Network Mining Fee:</span>
                <span className="text-slate-200">{activeWallet.withdrawalFee} {activeWallet.symbol}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Total Debit:</span>
                <span className="text-white font-bold">
                  {(parseFloat(withdrawAmount || '0') + activeWallet.withdrawalFee).toFixed(4)} {activeWallet.symbol}
                </span>
              </div>
            </div>

            <button
              type="submit"
              disabled={isWithdrawing}
              className="w-full py-2.5 text-xs font-mono font-bold uppercase tracking-wider rounded bg-amber-600 hover:bg-amber-500 text-white transition-colors disabled:opacity-50"
            >
              {isWithdrawing ? 'Broadcasting Transaction...' : `Request & Broadcast ${activeWallet.symbol} Withdrawal`}
            </button>
          </form>

          {withdrawFeedback && (
            <div
              className={`p-3 rounded text-xs flex items-center gap-2 ${
                withdrawFeedback.type === 'success'
                  ? 'bg-emerald-950/70 border border-emerald-800 text-emerald-200'
                  : 'bg-red-950/70 border border-red-800 text-red-200'
              }`}
            >
              {withdrawFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span className="font-mono">{withdrawFeedback.message}</span>
            </div>
          )}
        </div>
      )}

      {/* Tab: GOOGLE WALLET XFER */}
      {activeTab === 'google-wallet' && activeWallet && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 6 cols: Xfer Creation Form */}
            <div className="lg:col-span-6 p-6 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between border-b border-[#1C2C45] pb-3 gap-2">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-[#C9A961]" />
                  <div>
                    <h2 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                      Create Xfer with Google Wallet
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#201D13] border border-[#C9A961] text-[#DFBE76]">
                        Merchant: BCR2DN6DWKTYD5CF
                      </span>
                    </h2>
                    <p className="text-[11px] font-mono text-slate-400">
                      Issue a Google Wallet Generic Pass or settle inbound wallet funding ({activeWallet.symbol})
                    </p>
                  </div>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#142338] border border-[#243956] text-[#DFBE76]">
                  Avail: {activeWallet.availableBalance.toLocaleString()} {activeWallet.symbol}
                </span>
              </div>

              <form onSubmit={handleCreateGoogleWalletXfer} className="space-y-4">
                <div>
                  <label className="block text-xs font-mono text-slate-400 mb-1.5">
                    Transfer Pathway
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setGwDirection('to_google_wallet')}
                      className={`p-2.5 rounded border text-xs font-mono text-left transition-colors ${
                        gwDirection === 'to_google_wallet'
                          ? 'bg-[#201D13] border-[#C9A961] text-[#DFBE76]'
                          : 'bg-[#09121E] border-[#1E2E48] text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="font-bold block">Send to Google Wallet</span>
                      <span className="text-[10px] text-slate-400">Issue Reserve Pass JWT</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setGwDirection('from_google_wallet')}
                      className={`p-2.5 rounded border text-xs font-mono text-left transition-colors ${
                        gwDirection === 'from_google_wallet'
                          ? 'bg-emerald-950/50 border-emerald-600 text-emerald-300'
                          : 'bg-[#09121E] border-[#1E2E48] text-slate-400 hover:text-white'
                      }`}
                    >
                      <span className="font-bold block">Fund via Google Wallet</span>
                      <span className="text-[10px] text-slate-400">Instant ADR Ledger Credit</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1">
                      Asset ({activeWallet.symbol})
                    </label>
                    <select
                      value={selectedAsset}
                      onChange={(e) => setSelectedAsset(e.target.value)}
                      className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
                    >
                      {wallets.map((w) => (
                        <option key={w.asset} value={w.asset}>
                          {w.symbol} — {w.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1">
                      Transfer Amount
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.0001"
                      required
                      value={gwAmount}
                      onChange={(e) => setGwAmount(e.target.value)}
                      className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-mono text-slate-400 mb-1">
                      Google Wallet Account Email
                    </label>
                    <input
                      type="email"
                      required
                      value={gwEmail}
                      onChange={(e) => setGwEmail(e.target.value)}
                      placeholder="member@gmail.com"
                      className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
                    />
                  </div>

                  {gwDirection === 'to_google_wallet' && (
                    <div>
                      <label className="block text-xs font-mono text-slate-400 mb-1">
                        2FA TOTP Verification
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        required
                        value={gwTotp}
                        onChange={(e) => setGwTotp(e.target.value)}
                        className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-center tracking-widest text-white focus:outline-none focus:border-[#C9A961]"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-mono text-slate-400 mb-1">
                    Reference Memo
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={gwMemo}
                    onChange={(e) => setGwMemo(e.target.value)}
                    placeholder="Reserve distribution / settlement note"
                    className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isCreatingXfer}
                  className="w-full py-2.5 px-4 rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] font-mono font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isCreatingXfer ? 'Signing Google Wallet Pass...' : 'Create Xfer with Google Wallet'}</span>
                </button>
              </form>

              {gwFeedback && (
                <div
                  className={`p-3 rounded text-xs flex items-center gap-2 ${
                    gwFeedback.type === 'success'
                      ? 'bg-emerald-950/70 border border-emerald-800 text-emerald-200'
                      : 'bg-red-950/70 border border-red-800 text-red-200'
                  }`}
                >
                  {gwFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  )}
                  <span className="font-mono">{gwFeedback.message}</span>
                </div>
              )}
            </div>

            {/* Right 6 cols: Live Google Wallet Pass Card Preview */}
            <div className="lg:col-span-6 p-6 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] flex flex-col justify-between space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-mono font-semibold text-white uppercase tracking-wider">
                  Google Wallet Pass Preview
                </h3>
                {latestXfer && (
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded border ${
                      latestXfer.signingMode === 'rs256_production'
                        ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                        : 'bg-amber-950/70 text-amber-300 border-amber-800'
                    }`}
                  >
                    {latestXfer.signingMode === 'rs256_production' ? 'RS256 SIGNED' : 'SANDBOX JWT PREVIEW'}
                  </span>
                )}
              </div>

              {latestXfer ? (
                <div className="rounded-xl p-5 bg-gradient-to-br from-[#0B1524] via-[#11233C] to-[#173053] border border-[#C9A961]/70 shadow-lg space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-widest text-[#C9A961] block">
                        Americana Digital Reserve
                      </span>
                      <div className="text-2xl font-bold font-mono text-white mt-1 tabular-nums">
                        {latestXfer.amount.toLocaleString()} {latestXfer.asset}
                      </div>
                      <span className="text-xs font-mono text-slate-300">
                        USD Equiv: ${latestXfer.usdValue.toLocaleString()} · {latestXfer.status.replace(/_/g, ' ').toUpperCase()}
                      </span>
                    </div>
                    <div className="w-12 h-12 rounded-lg bg-white p-1.5 flex items-center justify-center text-[#0B1524]" title="Pass QR Verification">
                      <QrCode className="w-9 h-9" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#243956] text-[11px] font-mono">
                    <div>
                      <span className="text-slate-400 block">Transfer ID</span>
                      <span className="text-slate-100 break-all">{latestXfer.xferId}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Google Account</span>
                      <span className="text-slate-100 break-all">{latestXfer.recipientEmail}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Pass Object ID</span>
                      <span className="text-[#DFBE76] break-all">{latestXfer.passObjectId}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Memo</span>
                      <span className="text-slate-100">{latestXfer.memo}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2">
                    <a
                      href={latestXfer.saveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-full bg-black hover:bg-slate-900 border border-slate-700 text-white text-xs font-semibold flex items-center gap-2 transition-colors"
                    >
                      <CreditCard className="w-3.5 h-3.5 text-[#DFBE76]" />
                      <span>Save to Google Wallet</span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setShowWalletModal(true)}
                      className="px-4 py-2 rounded-full bg-[#201D13] hover:bg-[#2C2719] border border-[#C9A961] text-[#DFBE76] text-xs font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#DFBE76]" />
                      <span>Simulate Pass In-App</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyAddress(latestXfer.saveUrl)}
                      className="px-3 py-2 rounded bg-[#132338] hover:bg-[#1B3250] border border-[#243956] text-xs font-mono text-slate-200 flex items-center gap-1.5"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copy Save JWT URL</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPassJson((v) => !v)}
                      className="px-3 py-2 rounded bg-[#09121E] hover:bg-[#112035] border border-[#1E2E48] text-xs font-mono text-[#C9A961]"
                    >
                      {showPassJson ? 'Hide Pass JSON' : 'Inspect Pass JSON'}
                    </button>
                  </div>

                  {showPassJson && latestXfer.genericObject && (
                    <pre className="p-3 rounded bg-[#060D17] border border-[#18263D] text-[10px] font-mono text-emerald-300 overflow-x-auto max-h-48">
                      {JSON.stringify(latestXfer.genericObject, null, 2)}
                    </pre>
                  )}
                </div>
              ) : (
                <div className="p-8 text-center text-xs font-mono text-slate-400 border border-dashed border-[#243956] rounded-lg">
                  Submit a transfer to issue a Google Wallet Generic Pass.
                </div>
              )}
            </div>
          </div>

          {/* Google Wallet Xfer History Table */}
          <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-white tracking-tight">
                Google Wallet Xfer Ledger
              </h3>
              <span className="text-xs font-mono text-slate-400">
                {googleWalletXfers.length} Passes / Transfers
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-[#1C2F49] text-slate-400 uppercase text-[10px] tracking-wider">
                    <th className="pb-2.5">Xfer ID</th>
                    <th className="pb-2.5">Direction</th>
                    <th className="pb-2.5">Asset</th>
                    <th className="pb-2.5 text-right">Amount</th>
                    <th className="pb-2.5 text-right">USD Equiv</th>
                    <th className="pb-2.5">Google Account</th>
                    <th className="pb-2.5 text-center">Status</th>
                    <th className="pb-2.5 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#15243B]">
                  {googleWalletXfers.map((xf) => (
                    <tr
                      key={xf.xferId}
                      onClick={() => setLatestXfer(xf)}
                      className="hover:bg-[#122238] cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 text-[#DFBE76]">{xf.xferId}</td>
                      <td className="py-2.5 text-slate-300">
                        {xf.direction === 'to_google_wallet' ? '→ Google Wallet' : '← Google Wallet'}
                      </td>
                      <td className="py-2.5 font-bold text-white">{xf.asset}</td>
                      <td className="py-2.5 text-right text-white tabular-nums">{xf.amount.toLocaleString()}</td>
                      <td className="py-2.5 text-right text-emerald-400 tabular-nums">${xf.usdValue.toLocaleString()}</td>
                      <td className="py-2.5 text-slate-300">{xf.recipientEmail}</td>
                      <td className="py-2.5 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] uppercase bg-emerald-950 text-emerald-300 border border-emerald-800">
                          {xf.status}
                        </span>
                      </td>
                      <td className="py-2.5 text-right text-slate-400">
                        {new Date(xf.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Transaction History Section */}
      <div className="p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-white tracking-tight">
            On-Chain Wallet Activity & Block Confirmations
          </h2>
          <span className="text-xs font-mono text-slate-400">
            {transactions.length} Transactions Recorded
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#1C2F49] text-slate-400 uppercase text-[10px] tracking-wider">
                <th className="pb-3">Type</th>
                <th className="pb-3">Asset</th>
                <th className="pb-3 text-right">Amount</th>
                <th className="pb-3">Tx Hash</th>
                <th className="pb-3 text-right">Confirmations</th>
                <th className="pb-3 text-center">Status</th>
                <th className="pb-3 text-right">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#15243B]">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-[#122238] transition-colors">
                  <td className="py-3">
                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        tx.type === 'deposit' ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {tx.type === 'deposit' ? (
                        <ArrowDownLeft className="w-3.5 h-3.5" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      )}
                      <span className="capitalize">{tx.type}</span>
                    </span>
                  </td>
                  <td className="py-3 font-bold text-white">{tx.asset}</td>
                  <td className="py-3 text-right text-white font-semibold tabular-nums">
                    {tx.type === 'deposit' ? '+' : '-'}{tx.amount} {tx.asset}
                  </td>
                  <td className="py-3 text-slate-400">
                    <span className="text-slate-300 mr-1" title={tx.txHash}>
                      {tx.txHash.slice(0, 10)}...{tx.txHash.slice(-8)}
                    </span>
                  </td>
                  <td className="py-3 text-right tabular-nums text-slate-300">
                    {tx.confirmations} / {tx.requiredConfirmations}
                  </td>
                  <td className="py-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold ${
                        tx.status === 'completed'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                          : tx.status === 'confirming'
                          ? 'bg-blue-950 text-blue-300 border border-blue-800'
                          : 'bg-amber-950 text-amber-300 border border-amber-800'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </td>
                  <td className="py-3 text-right text-slate-400">
                    {new Date(tx.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Google Wallet Mobile Simulator Modal */}
      {showWalletModal && latestXfer && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0A1320] border border-[#C9A961]/70 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-6 relative">
            <div className="flex items-center justify-between border-b border-[#1C2C45] pb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#201D13] border border-[#C9A961] flex items-center justify-center text-[#DFBE76]">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                    Google Wallet In-App Simulator
                  </h3>
                  <p className="text-[11px] font-mono text-slate-400">
                    Merchant ID: <span className="text-[#DFBE76]">BCR2DN6DWKTYD5CF</span> (Issuer ID: 3388000000000000000)
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowWalletModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg bg-[#142236] border border-[#233857] text-xs font-mono px-2.5 py-1"
              >
                Close [ESC]
              </button>
            </div>

            {/* Diagnostic Alert regarding "Something went wrong" */}
            <div className="p-3 rounded-lg bg-amber-950/40 border border-amber-800/60 text-amber-200 text-xs font-mono space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Why Google Wallet Shows "Something went wrong"</span>
              </div>
              <p className="text-[11px] text-amber-300/90 leading-relaxed">
                Google Wallet production links require an authorized RS256 Service Account registered in the Google Pay & Wallet Console for Merchant ID <b>BCR2DN6DWKTYD5CF</b>. When running in sandbox preview mode (unsigned JWT), remote Google servers reject external direct save requests. Use this secure in-app simulator for immediate verification.
              </p>
            </div>

            {/* Mobile Wallet Pass Card Mockup */}
            <div className="rounded-xl p-6 bg-gradient-to-br from-[#0B1524] via-[#122540] to-[#1B355A] border border-[#C9A961]/60 shadow-xl space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-[#C9A961] block font-semibold">
                    Americana Digital Reserve & Exchange
                  </span>
                  <div className="text-3xl font-extrabold font-mono text-white mt-1.5 tabular-nums">
                    {latestXfer.amount.toLocaleString()} {latestXfer.asset}
                  </div>
                  <span className="text-xs font-mono text-emerald-300 font-medium">
                    USD Equiv: ${latestXfer.usdValue.toLocaleString()} · {latestXfer.status.replace(/_/g, ' ').toUpperCase()}
                  </span>
                </div>
                <div className="w-14 h-14 rounded-xl bg-white p-2 flex items-center justify-center shadow-md">
                  <QrCode className="w-10 h-10 text-[#0B1524]" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#243956] text-xs font-mono">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Transfer ID</span>
                  <span className="text-slate-100">{latestXfer.xferId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Google Wallet Account</span>
                  <span className="text-slate-100">{latestXfer.recipientEmail}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Pass Object ID</span>
                  <span className="text-[#DFBE76]">{latestXfer.passObjectId}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase">Merchant ID</span>
                  <span className="text-emerald-300 font-bold">BCR2DN6DWKTYD5CF</span>
                </div>
              </div>

              <div className="pt-2 border-t border-[#243956] flex items-center justify-between text-[11px] font-mono text-slate-300">
                <span>Signing Mode: <strong className="text-white uppercase">{latestXfer.signingMode}</strong></span>
                <span className="text-emerald-400 font-bold">● Pass Active & Verified</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  handleCopyAddress(latestXfer.saveUrl);
                  setShowWalletModal(false);
                }}
                className="px-4 py-2 rounded bg-[#132338] hover:bg-[#1B3250] border border-[#243956] text-xs font-mono text-slate-200 flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy JWT Save URL</span>
              </button>
              <button
                type="button"
                onClick={() => setShowWalletModal(false)}
                className="px-5 py-2 rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] text-xs font-mono font-bold tracking-wider uppercase transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
