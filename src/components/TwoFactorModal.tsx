import React, { useState } from 'react';
import { ShieldCheck, X, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react';

interface TwoFactorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TwoFactorModal: React.FC<TwoFactorModalProps> = ({ isOpen, onClose }) => {
  const [code, setCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  if (!isOpen) return null;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) {
      setStatus('error');
      setMessage('Please enter a 6-digit authenticator code.');
      return;
    }

    setIsVerifying(true);
    setStatus('idle');
    try {
      const res = await fetch('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (res.ok) {
        setStatus('success');
        setMessage('Two-factor authentication verified and active.');
        setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setStatus('error');
        setMessage(data.error || 'Verification failed');
      }
    } catch (err: any) {
      setStatus('error');
      setMessage(err.message || 'Verification error');
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-lg bg-[#0E1B2D] border border-[#253958] shadow-2xl p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-[#182B44] border border-[#2E476F] flex items-center justify-center text-[#DFBE76]">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white tracking-tight">
              Two-Factor Authentication (TOTP)
            </h2>
            <span className="text-xs text-slate-400 font-mono">
              Hardware / Authenticator Security
            </span>
          </div>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed mb-4">
          All high-value asset conversions, withdrawals, and institutional order cancellations require cryptographic 2FA verification.
        </p>

        {/* Mock QR / Key representation */}
        <div className="p-3 bg-[#09121E] rounded border border-[#19273D] text-xs font-mono mb-4 text-center">
          <span className="text-slate-500 block text-[10px] mb-1">AUTHENTICATOR SECRET KEY</span>
          <span className="text-[#C9A961] font-bold text-sm tracking-widest selection:bg-[#C9A961]/20">
            JBSWY3DPEHPK3PXP
          </span>
          <span className="text-[10px] text-slate-500 block mt-1">Google Authenticator, YubiKey, or 1Password</span>
        </div>

        <form onSubmit={handleVerify} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1.5">
              Enter 6-Digit TOTP Code
            </label>
            <input
              type="text"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="e.g. 582914"
              className="w-full bg-[#0A1320] border border-[#233857] rounded px-3 py-2 text-center text-lg font-mono tracking-widest text-white focus:outline-none focus:border-[#C9A961]"
            />
          </div>

          <button
            type="submit"
            disabled={isVerifying || code.length !== 6}
            className="w-full py-2.5 px-4 text-xs font-mono font-bold uppercase tracking-wider rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors disabled:opacity-50"
          >
            {isVerifying ? 'Verifying...' : 'Validate Code'}
          </button>
        </form>

        {status === 'success' && (
          <div className="mt-3 p-2.5 rounded bg-emerald-950/70 border border-emerald-800 text-emerald-200 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="font-mono">{message}</span>
          </div>
        )}

        {status === 'error' && (
          <div className="mt-3 p-2.5 rounded bg-red-950/70 border border-red-800 text-red-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span className="font-mono">{message}</span>
          </div>
        )}
      </div>
    </div>
  );
};
