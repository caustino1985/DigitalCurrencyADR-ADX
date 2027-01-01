import React, { useEffect, useState, useCallback } from 'react';
import { CreditCard, ShieldCheck, Lock, Unlock, RefreshCw, Smartphone, Plus } from 'lucide-react';
import { fmtUsd } from '../lib/enterpriseEngine.ts';

interface DebitCard {
  id: string;
  token: string;
  accountId: string;
  holderName: string;
  network: 'VISA_DEBIT' | 'MASTERCARD_DEBIT';
  form: 'VIRTUAL' | 'PHYSICAL';
  bin: string;
  last4: string;
  expiry: string;
  status: 'PENDING_ACTIVATION' | 'ACTIVE' | 'FROZEN' | 'CANCELLED' | 'LOST_STOLEN';
  balance: number;
  spentToday: number;
  spentMonth: number;
  pinConfigured: boolean;
  accessibility: {
    tactileNotch: boolean;
    largePrint: boolean;
    voiceActivation: boolean;
  };
  shippingStatus: string;
  walletTokens: { wallet: string; tokenRef: string; status: string }[];
  controls: {
    perTxLimit: number;
    dailyLimit: number;
    monthlyLimit: number;
    atmEnabled: boolean;
    onlineEnabled: boolean;
    internationalEnabled: boolean;
    contactlessEnabled: boolean;
    blockedMccs: string[];
  };
  adapterStatus: string;
}

interface DebitTx {
  id: string;
  cardId: string;
  last4: string;
  type: string;
  merchant: string;
  mcc: string;
  channel: string;
  amount: number;
  isoCode: string;
  decision: 'APPROVED' | 'DECLINED';
  reason: string;
  ts: string;
}

export const BancorpDebitView: React.FC = () => {
  const [status, setStatus] = useState<any>(null);
  const [cards, setCards] = useState<DebitCard[]>([]);
  const [txs, setTxs] = useState<DebitTx[]>([]);
  const [batch, setBatch] = useState<any>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Issue form
  const [holderName, setHolderName] = useState('');
  const [formType, setFormType] = useState<'VIRTUAL' | 'PHYSICAL'>('VIRTUAL');
  const [network, setNetwork] = useState<'VISA_DEBIT' | 'MASTERCARD_DEBIT'>('VISA_DEBIT');
  const [initialFunding, setInitialFunding] = useState('500');
  const [dailyLimit, setDailyLimit] = useState('2500');
  const [perTxLimit, setPerTxLimit] = useState('1000');
  const [tactileNotch, setTactileNotch] = useState(true);
  const [largePrint, setLargePrint] = useState(true);
  const [kycVerified, setKycVerified] = useState(false);

  // Controls / Funding / Auth Tester
  const [fundAmount, setFundAmount] = useState('250');
  const [newPin, setNewPin] = useState('');
  const [authMerchant, setAuthMerchant] = useState('Accessible Pharmacy');
  const [authAmount, setAuthAmount] = useState('42.50');
  const [authMcc, setAuthMcc] = useState('5912');
  const [authChannel, setAuthChannel] = useState<'POS' | 'ONLINE' | 'ATM' | 'INTERNATIONAL'>('POS');

  const loadAll = useCallback(async () => {
    try {
      const [sRes, cRes, tRes, bRes] = await Promise.all([
        fetch('/api/bancorp/debit/status'),
        fetch('/api/bancorp/debit/cards'),
        fetch('/api/bancorp/debit/transactions'),
        fetch('/api/bancorp/debit/settlement-batch'),
      ]);
      if (sRes.ok) setStatus(await sRes.json());
      if (cRes.ok) {
        const d = await cRes.json();
        const list: DebitCard[] = d.cards || [];
        setCards(list);
        if (!selectedCardId && list.length > 0) setSelectedCardId(list[0].id);
      }
      if (tRes.ok) {
        const td = await tRes.json();
        setTxs(td.transactions || []);
      }
      if (bRes.ok) setBatch(await bRes.json());
    } catch {
      // ignore transient network error
    }
  }, [selectedCardId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeCard = cards.find((c) => c.id === selectedCardId) || cards[0] || null;

  const notify = (ok: boolean, text: string) => setFeedback({ ok, text });

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/bancorp/debit/cards/issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        holderName,
        form: formType,
        network,
        initialFunding: Number(initialFunding),
        dailyLimit: Number(dailyLimit),
        perTxLimit: Number(perTxLimit),
        tactileNotch,
        largePrint,
        voiceActivation: true,
        kycVerified,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setHolderName('');
      setSelectedCardId(data.card.id);
      notify(true, `Issued ${data.card.form} ${data.card.network} •••• ${data.card.last4} (${data.card.adapterStatus}).`);
      loadAll();
    } else {
      notify(false, data.error || 'Could not issue card.');
    }
  };

  const handleStatusAction = async (id: string, action: string) => {
    const res = await fetch(`/api/bancorp/debit/cards/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    notify(res.ok, res.ok ? `Card ${id} status updated to ${data.card.status}.` : data.error || 'Update failed.');
    loadAll();
  };

  const handleReplace = async (id: string) => {
    const res = await fetch(`/api/bancorp/debit/cards/${encodeURIComponent(id)}/replace`, { method: 'POST' });
    const data = await res.json();
    if (res.ok) {
      setSelectedCardId(data.newCard.id);
      notify(true, `Replaced ${id} with new card •••• ${data.newCard.last4} (balance transferred).`);
      loadAll();
    } else {
      notify(false, data.error || 'Replacement failed.');
    }
  };

  const handleWalletToken = async (id: string, wallet: 'GOOGLE_WALLET' | 'APPLE_PAY') => {
    const res = await fetch(`/api/bancorp/debit/cards/${encodeURIComponent(id)}/wallet-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wallet }),
    });
    const data = await res.json();
    notify(res.ok, res.ok ? `Provisioned ${wallet} DPAN ${data.token.tokenRef}.` : data.error || 'Tokenization failed.');
    loadAll();
  };

  const handleFund = async () => {
    if (!activeCard) return;
    const res = await fetch(`/api/bancorp/debit/cards/${encodeURIComponent(activeCard.id)}/fund`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: Number(fundAmount) }),
    });
    const data = await res.json();
    notify(res.ok, res.ok ? `Loaded ${fmtUsd(Number(fundAmount))} onto •••• ${activeCard.last4}.` : data.error || 'Funding failed.');
    loadAll();
  };

  const handleSetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCard) return;
    const res = await fetch(`/api/bancorp/debit/cards/${encodeURIComponent(activeCard.id)}/pin/set`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: newPin }),
    });
    const data = await res.json();
    if (res.ok) {
      setNewPin('');
      notify(true, `PIN securely stored (scrypt hash) for •••• ${activeCard.last4}.`);
      loadAll();
    } else {
      notify(false, data.error || 'PIN update failed.');
    }
  };

  const handleToggleControl = async (field: 'atmEnabled' | 'onlineEnabled' | 'internationalEnabled' | 'contactlessEnabled') => {
    if (!activeCard) return;
    await fetch(`/api/bancorp/debit/cards/${encodeURIComponent(activeCard.id)}/controls`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ [field]: !activeCard.controls[field] }),
    });
    loadAll();
  };

  const handleAuthorize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCard) return;
    const res = await fetch(`/api/bancorp/debit/cards/${encodeURIComponent(activeCard.id)}/authorize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchant: authMerchant,
        amount: Number(authAmount),
        mcc: authMcc,
        channel: authChannel,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      const t = data.transaction;
      notify(t.decision === 'APPROVED', `ISO ${t.isoCode} ${t.decision}: ${t.reason}`);
      loadAll();
    } else {
      notify(false, data.error || 'Authorization error.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Program Readiness Banner */}
      <section className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">
              The Bancorp Bank, N.A. — Accessible Debit Card Issuing
            </h2>
            <p className="text-xs text-muted-a11y mt-0.5">
              PCI-aware masked tokenization (no raw PAN or CVV stored), tactile Braille notch &amp; large-print card
              options, scrypt PIN hashing, ISO 8583 authorization controls, and NACHA settlement summary.
            </p>
          </div>
          {status && (
            <div className="text-xs font-mono tabular-nums text-right">
              <div className={status.program.mode === 'LIVE_HTTPS' ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                {status.program.mode}
              </div>
              <div className="text-muted-a11y">
                {status.counts.activeCards} active · Float {fmtUsd(status.totalCardFloat)}
              </div>
            </div>
          )}
        </div>
        {feedback && (
          <div
            role="status"
            className={`text-sm font-medium ${feedback.ok ? 'text-emerald-400' : 'text-rose-400'}`}
          >
            {feedback.text}
          </div>
        )}
      </section>

      {/* Issue Form & Card Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <form
          onSubmit={handleIssue}
          className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4"
        >
          <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            <Plus className="w-4 h-4 text-sky-400" aria-hidden="true" />
            Issue New Debit Card
          </h3>
          <div>
            <label htmlFor="bnc-holder" className="text-xs text-muted-a11y block mb-1">Cardholder Name</label>
            <input
              id="bnc-holder"
              required
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="Caustin Lee McLaughlin"
              className="w-full min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bnc-form" className="text-xs text-muted-a11y block mb-1">Card Type</label>
              <select
                id="bnc-form"
                value={formType}
                onChange={(e) => setFormType(e.target.value as 'VIRTUAL' | 'PHYSICAL')}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
              >
                <option value="VIRTUAL">Virtual (Instant)</option>
                <option value="PHYSICAL">Physical (Mailed)</option>
              </select>
            </div>
            <div>
              <label htmlFor="bnc-net" className="text-xs text-muted-a11y block mb-1">Network</label>
              <select
                id="bnc-net"
                value={network}
                onChange={(e) => setNetwork(e.target.value as 'VISA_DEBIT' | 'MASTERCARD_DEBIT')}
                className="w-full min-h-[44px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
              >
                <option value="VISA_DEBIT">Visa Debit</option>
                <option value="MASTERCARD_DEBIT">Mastercard Debit</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="bnc-fund" className="text-xs text-muted-a11y block mb-1">Load ($)</label>
              <input
                id="bnc-fund"
                type="number"
                min={0}
                value={initialFunding}
                onChange={(e) => setInitialFunding(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="bnc-daily" className="text-xs text-muted-a11y block mb-1">Daily ($)</label>
              <input
                id="bnc-daily"
                type="number"
                min={100}
                value={dailyLimit}
                onChange={(e) => setDailyLimit(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label htmlFor="bnc-tx" className="text-xs text-muted-a11y block mb-1">Per Tx ($)</label>
              <input
                id="bnc-tx"
                type="number"
                min={25}
                value={perTxLimit}
                onChange={(e) => setPerTxLimit(e.target.value)}
                className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-xs text-slate-100"
              />
            </div>
          </div>
          <div className="space-y-2 text-xs text-slate-200">
            <label className="flex items-center gap-2 min-h-[32px]">
              <input type="checkbox" checked={tactileNotch} onChange={(e) => setTactileNotch(e.target.checked)} className="accent-sky-500" />
              Tactile Braille notch (blind/low-vision orientation)
            </label>
            <label className="flex items-center gap-2 min-h-[32px]">
              <input type="checkbox" checked={largePrint} onChange={(e) => setLargePrint(e.target.checked)} className="accent-sky-500" />
              High-contrast large-print card layout
            </label>
            <label className="flex items-center gap-2 min-h-[32px] font-medium text-sky-300">
              <input type="checkbox" checked={kycVerified} onChange={(e) => setKycVerified(e.target.checked)} className="accent-emerald-500" />
              CIP / KYC identity verification completed
            </label>
          </div>
          <button
            type="submit"
            className="w-full min-h-[48px] rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
          >
            Issue Bancorp Debit Card
          </button>
        </form>

        <div className="surface-panel lg:col-span-3 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
          <h3 className="text-base font-semibold text-slate-100">Issued Cards ({cards.length})</h3>
          {cards.length === 0 ? (
            <p className="text-sm text-muted-a11y py-8">
              No debit cards issued yet. Complete the CIP/KYC attestation and issue a virtual or physical card.
            </p>
          ) : (
            <div className="space-y-3">
              {cards.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedCardId(c.id)}
                  className={`cursor-pointer rounded-xl border p-4 space-y-3 transition-colors ${
                    activeCard?.id === c.id
                      ? 'bg-sky-500/10 border-sky-500/60'
                      : 'bg-[#090d16] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <CreditCard className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
                      <div>
                        <div className="text-sm font-semibold text-slate-100">
                          {c.holderName} · <span className="font-mono">•••• {c.last4}</span>
                        </div>
                        <div className="text-xs text-muted-a11y font-mono">
                          {c.form} · {c.network.replace('_', ' ')} · Exp {c.expiry} · {c.shippingStatus}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-semibold text-slate-50 tabular-nums">{fmtUsd(c.balance)}</div>
                      <div
                        className={`text-xs font-semibold ${
                          c.status === 'ACTIVE'
                            ? 'text-emerald-400'
                            : c.status === 'FROZEN'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {c.status}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs">
                    {c.status === 'PENDING_ACTIVATION' && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleStatusAction(c.id, 'ACTIVATE'); }}
                        className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-md bg-emerald-600 text-white font-semibold"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" /> Activate
                      </button>
                    )}
                    {c.status === 'ACTIVE' && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleStatusAction(c.id, 'FREEZE'); }}
                        className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-md border border-amber-500/60 text-amber-300"
                      >
                        <Lock className="w-3.5 h-3.5" /> Freeze
                      </button>
                    )}
                    {c.status === 'FROZEN' && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); handleStatusAction(c.id, 'UNFREEZE'); }}
                        className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-md bg-emerald-600 text-white"
                      >
                        <Unlock className="w-3.5 h-3.5" /> Unfreeze
                      </button>
                    )}
                    {c.status !== 'CANCELLED' && c.status !== 'LOST_STOLEN' && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleReplace(c.id); }}
                          className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-md border border-slate-700 text-slate-200 hover:bg-slate-800"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Replace
                        </button>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleWalletToken(c.id, 'GOOGLE_WALLET'); }}
                          className="min-h-[36px] inline-flex items-center gap-1 px-3 rounded-md border border-sky-500/60 text-sky-300 hover:bg-sky-500/10"
                        >
                          <Smartphone className="w-3.5 h-3.5" /> Google Wallet DPAN
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Selected Card Controls & ISO 8583 Tester */}
      {activeCard && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-100">
              Controls, Funding &amp; PIN — •••• {activeCard.last4}
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(['atmEnabled', 'onlineEnabled', 'internationalEnabled', 'contactlessEnabled'] as const).map((field) => (
                <button
                  key={field}
                  type="button"
                  onClick={() => handleToggleControl(field)}
                  className={`min-h-[40px] px-3 rounded-lg border text-left font-medium ${
                    activeCard.controls[field]
                      ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-700 bg-[#090d16] text-slate-400'
                  }`}
                >
                  {field.replace('Enabled', '').toUpperCase()}: {activeCard.controls[field] ? 'ON' : 'OFF'}
                </button>
              ))}
            </div>

            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                value={fundAmount}
                onChange={(e) => setFundAmount(e.target.value)}
                aria-label="Funding amount"
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
              />
              <button
                type="button"
                onClick={handleFund}
                className="min-h-[40px] px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
              >
                Load Funds
              </button>
            </div>

            <form onSubmit={handleSetPin} className="flex gap-2">
              <input
                type="password"
                maxLength={4}
                pattern="\d{4}"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="4-digit PIN (scrypt hashed)"
                aria-label="Set 4-digit PIN"
                className="flex-1 min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
              />
              <button
                type="submit"
                className="min-h-[40px] px-4 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 text-sm font-medium"
              >
                {activeCard.pinConfigured ? 'Reset PIN' : 'Set PIN'}
              </button>
            </form>
          </div>

          <form
            onSubmit={handleAuthorize}
            className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4"
          >
            <h3 className="text-base font-semibold text-slate-100">
              ISO 8583 Authorization Test — •••• {activeCard.last4}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="auth-m" className="text-xs text-muted-a11y block mb-1">Merchant</label>
                <input
                  id="auth-m"
                  value={authMerchant}
                  onChange={(e) => setAuthMerchant(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="auth-amt" className="text-xs text-muted-a11y block mb-1">Amount ($)</label>
                <input
                  id="auth-amt"
                  type="number"
                  step="0.01"
                  value={authAmount}
                  onChange={(e) => setAuthAmount(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="auth-mcc" className="text-xs text-muted-a11y block mb-1">MCC (7995 blocked)</label>
                <input
                  id="auth-mcc"
                  value={authMcc}
                  onChange={(e) => setAuthMcc(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 font-mono text-sm text-slate-100"
                />
              </div>
              <div>
                <label htmlFor="auth-ch" className="text-xs text-muted-a11y block mb-1">Channel</label>
                <select
                  id="auth-ch"
                  value={authChannel}
                  onChange={(e) => setAuthChannel(e.target.value as 'POS' | 'ONLINE' | 'ATM' | 'INTERNATIONAL')}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
                >
                  <option value="POS">POS</option>
                  <option value="ONLINE">Online</option>
                  <option value="ATM">ATM</option>
                  <option value="INTERNATIONAL">International</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm"
            >
              Run Authorization Decision
            </button>
          </form>
        </div>
      )}

      {/* Transaction Ledger & NACHA Settlement Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="surface-panel lg:col-span-2 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
          <h3 className="text-base font-semibold text-slate-100">Debit Card Ledger ({txs.length})</h3>
          {txs.length === 0 ? (
            <p className="text-sm text-muted-a11y py-3">No card transactions yet.</p>
          ) : (
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className="w-full text-sm text-left">
                <thead className="border-b border-slate-800 text-xs text-muted-a11y sticky top-0 bg-[#0d1320]">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Card</th>
                    <th className="py-2 px-3 font-medium">Merchant</th>
                    <th className="py-2 px-3 font-medium text-right">Amount</th>
                    <th className="py-2 pl-3 font-medium text-right">ISO Decision</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {txs.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 pr-3 font-mono text-xs text-slate-300">•••• {t.last4}</td>
                      <td className="py-2 px-3 text-slate-200">{t.merchant} <span className="text-xs text-muted-a11y">({t.channel})</span></td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-100">{fmtUsd(t.amount)}</td>
                      <td className={`py-2 pl-3 text-right font-mono text-xs font-semibold ${t.decision === 'APPROVED' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {t.isoCode} {t.decision}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
          <h3 className="text-base font-semibold text-slate-100">NACHA Settlement Batch</h3>
          {batch && (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-a11y">Sponsor Bank</dt>
                <dd className="text-slate-100 font-medium">{batch.sponsorBank}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-a11y">Funded Total</dt>
                <dd className="font-mono tabular-nums text-emerald-400">{fmtUsd(batch.fundedTotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-a11y">Authorized Spend</dt>
                <dd className="font-mono tabular-nums text-slate-100">{fmtUsd(batch.authorizedSpendTotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-a11y">Est. Interchange</dt>
                <dd className="font-mono tabular-nums text-sky-400">{fmtUsd(batch.estimatedInterchange)}</dd>
              </div>
              <div className="pt-2 border-t border-slate-800">
                <dt className="text-xs text-muted-a11y">SHA3-512 Merkle Root</dt>
                <dd className="font-mono text-[11px] text-slate-300 break-all mt-0.5">{batch.merkleRoot}</dd>
              </div>
            </dl>
          )}
        </section>
      </div>
    </div>
  );
};
