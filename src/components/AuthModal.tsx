import React, { useState } from 'react';
import { User } from '../types';
import { X, Lock, Mail, UserPlus, CheckCircle2, AlertCircle, Key, ShieldCheck, RefreshCw } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onUserAuthenticated: (user: User) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onUserAuthenticated,
}) => {
  const [tab, setTab] = useState<'signin' | 'register' | 'verify' | 'forgot'>('signin');

  // Sign In state
  const [signInEmail, setSignInEmail] = useState('demo@example.com');
  const [signInPassword, setSignInPassword] = useState('ChangeMe!Member2026');
  const [signInTotp, setSignInTotp] = useState('582914');
  const [requires2FA, setRequires2FA] = useState(false);

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regRole, setRegRole] = useState<'member' | 'admin'>('member');
  const [latestToken, setLatestToken] = useState<string | null>(null);

  // Email Verify state
  const [verifyToken, setVerifyToken] = useState('');
  const [verifyEmail, setVerifyEmail] = useState('');

  // Password reset state
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Feedback & Loading
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!isOpen) return null;

  // Handle Login
  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: signInEmail.trim(),
          password: signInPassword,
          totp: requires2FA ? signInTotp : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      if (data.requires2FA) {
        setRequires2FA(true);
        setMessage({ type: 'success', text: 'Password verified. Enter your 6-digit TOTP code.' });
        return;
      }

      setMessage({ type: 'success', text: `Welcome back, ${data.user.name}. Signed in securely.` });
      onUserAuthenticated(data.user);
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Login failed' });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Registration
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          role: regRole,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      setLatestToken(data.verificationToken);
      setVerifyToken(data.verificationToken);
      setVerifyEmail(data.user.email);
      setMessage({
        type: 'success',
        text: 'Account created! Please verify your email using the token provided below.',
      });
      setTab('verify');
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Registration failed' });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Email Verification
  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: verifyToken.trim(),
          email: verifyEmail.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');

      setMessage({ type: 'success', text: data.message });
      setTimeout(() => {
        setTab('signin');
      }, 1500);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Verification failed' });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Password Reset Request
  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail.trim() }),
      });

      const data = await res.json();
      if (data.resetToken) {
        setResetToken(data.resetToken);
        setMessage({ type: 'success', text: 'Reset token generated! Enter your new password below.' });
      } else {
        setMessage({ type: 'success', text: data.message });
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Request failed' });
    } finally {
      setIsLoading(false);
    }
  };

  // Handle Reset Execution
  const handleResetExecute = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setMessage(null);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetToken, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset failed');

      setMessage({ type: 'success', text: 'Password reset successfully. You can now log in.' });
      setTimeout(() => setTab('signin'), 1500);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Reset failed' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-xl bg-[#0E1B2D] border border-[#253958] shadow-2xl p-6 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-[#DFBE76] to-[#A38038] flex items-center justify-center font-bold text-[#0B1524] text-sm">
            ADR
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">
              Institutional Security & Authentication
            </h2>
            <span className="text-xs text-slate-400 font-mono">
              PBKDF2 SHA-512 · 2FA TOTP · Cryptographic Tokens
            </span>
          </div>
        </div>

        {/* Tab Controls */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-[#09121E] rounded-lg border border-[#18263D] mb-5 text-xs font-mono">
          <button
            onClick={() => { setTab('signin'); setMessage(null); }}
            className={`py-1.5 rounded transition-colors ${tab === 'signin' ? 'bg-[#182A45] text-[#DFBE76] font-bold' : 'text-slate-400 hover:text-white'}`}
          >
            Sign In
          </button>
          <button
            onClick={() => { setTab('register'); setMessage(null); }}
            className={`py-1.5 rounded transition-colors ${tab === 'register' ? 'bg-[#182A45] text-[#DFBE76] font-bold' : 'text-slate-400 hover:text-white'}`}
          >
            Register
          </button>
          <button
            onClick={() => { setTab('verify'); setMessage(null); }}
            className={`py-1.5 rounded transition-colors ${tab === 'verify' ? 'bg-[#182A45] text-[#DFBE76] font-bold' : 'text-slate-400 hover:text-white'}`}
          >
            Verify
          </button>
          <button
            onClick={() => { setTab('forgot'); setMessage(null); }}
            className={`py-1.5 rounded transition-colors ${tab === 'forgot' ? 'bg-[#182A45] text-[#DFBE76] font-bold' : 'text-slate-400 hover:text-white'}`}
          >
            Reset
          </button>
        </div>

        {/* Feedback Alert */}
        {message && (
          <div
            className={`mb-4 p-3 rounded text-xs font-mono flex items-center gap-2 ${
              message.type === 'success'
                ? 'bg-emerald-950/70 border border-emerald-800 text-emerald-200'
                : 'bg-red-950/70 border border-red-800 text-red-200'
            }`}
          >
            {message.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            )}
            <span>{message.text}</span>
          </div>
        )}

        {/* TAB 1: SIGN IN */}
        {tab === 'signin' && (
          <form onSubmit={handleSignIn} className="space-y-3.5">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={signInEmail}
                onChange={(e) => setSignInEmail(e.target.value)}
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Master Password</label>
              <input
                type="password"
                required
                value={signInPassword}
                onChange={(e) => setSignInPassword(e.target.value)}
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            {requires2FA && (
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">
                  6-Digit TOTP Authenticator Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={signInTotp}
                  onChange={(e) => setSignInTotp(e.target.value)}
                  placeholder="582914"
                  className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-center text-sm font-mono tracking-widest text-white focus:outline-none focus:border-[#C9A961]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] font-mono font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Verifying Credentials...' : requires2FA ? 'Validate 2FA & Sign In' : 'Sign In Securely'}
            </button>

            <div className="pt-2 flex justify-between text-[11px] font-mono text-slate-400">
              <button
                type="button"
                onClick={() => {
                  setSignInEmail('demo@example.com');
                  setSignInPassword('ChangeMe!Member2026');
                }}
                className="hover:text-white underline"
              >
                Fill Member Preset
              </button>
              <button
                type="button"
                onClick={() => {
                  setSignInEmail('admin@americanadigitalreserve.com');
                  setSignInPassword('ChangeMe!Admin2026');
                }}
                className="hover:text-white underline"
              >
                Fill Admin Preset
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: REGISTER */}
        {tab === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Full Legal Name</label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="e.g. Thomas Jefferson"
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Institutional Email</label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="investor@fund.com"
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Create Password (min. 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
              <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                Stored using cryptographic salt + PBKDF2 (100,000 iterations).
              </span>
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Account Role</label>
              <select
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as any)}
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              >
                <option value="member">Accredited Member (Investor / Claimant)</option>
                <option value="admin">Institutional Compliance / Admin</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-mono font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Creating Account...' : 'Register Secure Account'}
            </button>
          </form>
        )}

        {/* TAB 3: VERIFY EMAIL */}
        {tab === 'verify' && (
          <form onSubmit={handleVerifyEmail} className="space-y-3.5">
            <p className="text-xs text-slate-300">
              Enter your cryptographic verification token below to verify ownership of your institutional inbox.
            </p>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Account Email</label>
              <input
                type="email"
                value={verifyEmail}
                onChange={(e) => setVerifyEmail(e.target.value)}
                placeholder="user@example.com"
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Verification Token</label>
              <input
                type="text"
                required
                value={verifyToken}
                onChange={(e) => setVerifyToken(e.target.value)}
                placeholder="32-byte hex token"
                className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-2.5 rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] font-mono font-bold text-xs uppercase tracking-wider transition-colors disabled:opacity-50"
            >
              {isLoading ? 'Confirming Token...' : 'Verify Email Address'}
            </button>
          </form>
        )}

        {/* TAB 4: PASSWORD RESET */}
        {tab === 'forgot' && (
          <div className="space-y-4">
            {!resetToken ? (
              <form onSubmit={handleForgotRequest} className="space-y-3">
                <p className="text-xs text-slate-300">
                  Enter your registered email to generate a secure password reset token.
                </p>
                <div>
                  <label className="block text-xs font-mono text-slate-400 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="demo@example.com"
                    className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 rounded bg-[#182A45] hover:bg-[#203756] border border-[#2D4568] text-white font-mono font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  Request Reset Token
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetExecute} className="space-y-3">
                <p className="text-xs text-slate-300">
                  Reset token found. Enter your new master password.
                </p>
                <div>
                  <label className="block text-xs font-mono text-slate-400 mb-1">New Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New secure password"
                    className="w-full bg-[#09121E] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-[#C9A961]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-2.5 rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] font-mono font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  Save New Password
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
