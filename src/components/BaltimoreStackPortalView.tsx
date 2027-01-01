import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  GitBranch,
  Zap,
  CreditCard,
  Download,
  ExternalLink,
  Copy,
  Check,
  RotateCcw,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';

type PortalTab = 'org' | 'dag' | 'infra' | 'wallet';
type ClaimRegister = 'LAW' | 'PROP' | 'SIM' | 'CITE';
type DivisionId = 'trust' | 'pqc' | 'bio' | 'infra' | 'counsel';
type WalletTrack = 'google' | 'apple' | 'bancorp';

interface AuditClaim {
  id: string;
  reg: ClaimRegister;
  title: string;
  req: string;
  ok: boolean;
}

interface PortalState {
  claims: AuditClaim[];
}

const STORAGE_KEY = 'baltimore_stack_psdleff_portal_v1';

const DIVISIONS: Record<
  DivisionId,
  { name: string; summary: string; mandate: string }
> = {
  trust: {
    name: 'Office of Trust Custody & Exchange (PSDLEF)',
    summary: 'Vault A/B partitioning, non-leveraged settlement, anti-release safeguards',
    mandate:
      'MANDATE: PSDLEF Sovereign Exchange Trust\nTIER: Tier 1 (Constitutional)\nCONTROLS: Vault A/B segregation, multi-sig quorum, no non-consensual third-party releases.',
  },
  pqc: {
    name: 'Post-Quantum & Provenance Engineering',
    summary: 'ML-KEM, ML-DSA, SLH-DSA, SHA3-256 DAGs, Nix/OCI, W3C PROV-O',
    mandate:
      'MANDATE: Post-Quantum & Provenance Engineering\nTIER: Tier 2 (Operational)\nCONTROLS: FIPS 203/204/205, SHA3-256 DAGs, clean-tree Nix/OCI builds, FRE 902(13)-(14).',
  },
  bio: {
    name: 'Bioinformatics & Cognitive Accessibility',
    summary: 'GRCh38 pipelines, GPRS scoring, MORTAR LSH triage, ADA/504',
    mandate:
      'MANDATE: Bioinformatics & Cognitive Accessibility\nTIER: Tier 2 (Operational)\nCONTROLS: Ancestry calibration, human-in-the-loop review, zero automated denials.',
  },
  infra: {
    name: 'Subterranean Grid & Canal Infrastructure',
    summary: 'Glen Burnie BESS (100 MW / 400 MWh), dual-loop canal cooling, Cascade Canal',
    mandate:
      'MANDATE: Subterranean Grid & Canal Infrastructure\nTIER: Tier 2 (Operational)\nCONTROLS: NFPA 855 / UL 9540A, <2.0°C canal delta, <4 ms GOOSE islanding.',
  },
  counsel: {
    name: 'Constitutional & Administrative Counsel',
    summary: 'Dual-forum docket tracking, pin-cite verification, citation gate',
    mandate:
      'MANDATE: Constitutional & Administrative Counsel\nTIER: Tier 1/2\nCONTROLS: Mandatory pin-cite verification prior to court or custodial filing.',
  },
};

const DEFAULT_STATE: PortalState = {
  claims: [
    {
      id: 'C-01',
      reg: 'LAW',
      title: 'Mullane / Mennonite ascertainability notice floor',
      req: 'Verify reporter pin cites',
      ok: false,
    },
    {
      id: 'C-02',
      reg: 'LAW',
      title: 'Harrington v. Purdue Pharma third-party release bar',
      req: 'Confirm official citation & docket',
      ok: true,
    },
    {
      id: 'C-07',
      reg: 'CITE',
      title: 'AUTH-DA-VIII-000 beneficial-holder error rate',
      req: 'Attach Vol. VIII methodology page/line',
      ok: false,
    },
    {
      id: 'ART-01',
      reg: 'SIM',
      title: 'Settlement & Wallet Signer Build Pin',
      req: 'Record clean-tree SHA-256 release tag',
      ok: false,
    },
  ],
};

const REGISTER_STYLES: Record<ClaimRegister, string> = {
  LAW: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
  PROP: 'text-sky-300 border-sky-500/40 bg-sky-500/10',
  SIM: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
  CITE: 'text-rose-300 border-rose-500/40 bg-rose-500/10',
};

const TRACK_ENDPOINTS: Record<WalletTrack, string> = {
  google: 'POST /api/wallet/google/save-jwt  ->  https://pay.google.com/gp/v/save/{RS256_JWT}',
  apple: 'GET  /api/wallet/apple/pkpass    ->  Content-Type: application/vnd.apple.pkpass (PKCS#7 DER)',
  bancorp: 'POST /api/bancorp/debit/cards/{cardId}/tokenize  ->  Processor VTS/MDES encrypted OPC / PKAddPaymentPass',
};

function loadInitialState(): PortalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as PortalState;
    if (Array.isArray(parsed?.claims)) return parsed;
    return DEFAULT_STATE;
  } catch {
    return DEFAULT_STATE;
  }
}

async function computeSha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const BaltimoreStackPortalView: React.FC = () => {
  const [tab, setTab] = useState<PortalTab>('org');
  const [selectedDiv, setSelectedDiv] = useState<DivisionId>('trust');
  const [state, setState] = useState<PortalState>(loadInitialState);
  const [orgStatus, setOrgStatus] = useState<string>('');

  // DAG & Citation Gate
  const [dagSearch, setDagSearch] = useState('');
  const [dagRegister, setDagRegister] = useState<'ALL' | ClaimRegister>('ALL');
  const [newTitle, setNewTitle] = useState('');
  const [newReq, setNewReq] = useState('');
  const [newReg, setNewReg] = useState<ClaimRegister>('CITE');

  // Infrastructure
  const [bessMw, setBessMw] = useState(65);

  // Wallet & Bancorp Builder
  const [holderName, setHolderName] = useState('Caustin Lee McLaughlin');
  const [trustRef, setTrustRef] = useState('T-001');
  const [track, setTrack] = useState<WalletTrack>('google');
  const [passJson, setPassJson] = useState('');
  const [passOutput, setPassOutput] = useState(
    'Click "Compute SHA-256 Digest" to compile manifest digest and verify track headers.'
  );
  const [walletStatus, setWalletStatus] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota failures
    }
  }, [state]);

  useEffect(() => {
    const payload = {
      passId: 'psdleff-cred-0001',
      organization: 'PSDLEF Sovereign Exchange Trust',
      holderName,
      trustRef,
      track,
      bancorp: { network: 'VISA', programId: 'bancorp_psdleff_01', last4: '4242' },
    };
    setPassJson(JSON.stringify(payload, null, 2));
  }, [holderName, trustRef, track]);

  const filteredClaims = useMemo(() => {
    const q = dagSearch.trim().toLowerCase();
    return state.claims.filter(
      (c) =>
        (dagRegister === 'ALL' || c.reg === dagRegister) &&
        (!q || `${c.id} ${c.title} ${c.req}`.toLowerCase().includes(q))
    );
  }, [state.claims, dagSearch, dagRegister]);

  const verifiedCount = useMemo(
    () => state.claims.filter((c) => c.ok).length,
    [state.claims]
  );

  const toggleClaim = (id: string) => {
    setState((prev) => ({
      claims: prev.claims.map((c) => (c.id === id ? { ...c, ok: !c.ok } : c)),
    }));
  };

  const addClaim = () => {
    setState((prev) => {
      let n = prev.claims.length + 1;
      while (prev.claims.some((c) => c.id === `AUD-${n}`)) n += 1;
      const item: AuditClaim = {
        id: `AUD-${n}`,
        reg: newReg,
        title: newTitle.trim() || 'Custom pre-filing verification item',
        req: newReq.trim() || 'Attach source hash & counsel sign-off',
        ok: false,
      };
      return { claims: [...prev.claims, item] };
    });
    setNewTitle('');
    setNewReq('');
  };

  const exportStateJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'baltimore-stack-psdleff-state.json';
    a.click();
    URL.revokeObjectURL(url);
    setOrgStatus('Exported state JSON.');
  };

  const resetState = () => {
    setState(DEFAULT_STATE);
    setOrgStatus('Restored default charter state.');
  };

  const handleHashPass = async () => {
    const digest = await computeSha256Hex(passJson);
    setPassOutput(
      `TRACK: ${track.toUpperCase()}\nCANONICAL SHA-256: ${digest}\nBACKEND CONTRACT: ${TRACK_ENDPOINTS[track]}`
    );
    setWalletStatus('Computed real WebCrypto SHA-256 digest.');
  };

  const handleCopyPayload = async () => {
    await navigator.clipboard.writeText(passJson);
    setCopied(true);
    setWalletStatus('Copied canonical JSON to clipboard.');
    setTimeout(() => setCopied(false), 1800);
  };

  const thermalMw = (bessMw * 0.12).toFixed(2);
  const deltaT = (bessMw * 0.018).toFixed(2);
  const socHours = bessMw > 0 ? (400 / bessMw).toFixed(1) : '∞';
  const deltaExceeds = Number(deltaT) >= 2.0;

  const portalTabs: { id: PortalTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'org', label: 'Organization & Charter', icon: Building2 },
    { id: 'dag', label: 'DAG & Citation Gate', icon: GitBranch },
    { id: 'infra', label: 'Glen Burnie BESS & Corridor', icon: Zap },
    { id: 'wallet', label: 'Google / Apple / Bancorp Interop', icon: CreditCard },
  ];

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-xl bg-[#101724] border border-slate-800 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-400">
            The Baltimore Stack &amp; PSDLEF Sovereign Exchange Trust
          </p>
          <h2 className="text-2xl font-semibold text-slate-50">
            Dual-Chassis Civic &amp; Fiduciary Organization Portal
          </h2>
          <p className="text-sm text-muted-a11y leading-relaxed">
            Purpose-trust custody segregation, pre-filing citation gate ({verifiedCount}/{state.claims.length} verified),
            Glen Burnie BESS thermal envelope simulator, and canonical Google / Apple / Bancorp digest builder.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <a
            href="/Baltimore_Stack_PSDLEF_Organization_Portal.html"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm transition-colors"
          >
            <ExternalLink className="w-4 h-4" />
            Open Standalone HTML
          </a>
          <a
            href="/Baltimore_Stack_PSDLEF_Organization_Portal.html"
            download="Baltimore_Stack_PSDLEF_Organization_Portal.html"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-100 font-medium text-sm transition-colors"
          >
            <Download className="w-4 h-4" />
            Download HTML
          </a>
        </div>
      </div>

      {/* Sub-navigation */}
      <nav aria-label="Organization Portal sections" className="flex flex-wrap gap-2">
        {portalTabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-teal-500 text-slate-950 font-semibold'
                  : 'bg-[#101724] border border-slate-800 text-slate-200 hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: ORGANIZATION & CHARTER */}
      {tab === 'org' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { val: '5 Trusts', lbl: 'Purpose-Trust Custody Architecture' },
              { val: '3 Tiers', lbl: 'Constitutional / Operational / Tactical' },
              { val: '4 Registers', lbl: 'Law · Proposal · Model · Cite Required' },
              { val: '0 Solar', lbl: 'Subterranean & Canal-Cooled Spine' },
            ].map((k) => (
              <div key={k.val} className="rounded-xl bg-[#101724] border border-slate-800 p-4">
                <div className="text-2xl font-bold text-teal-400 tabular-nums">{k.val}</div>
                <div className="text-xs text-muted-a11y mt-1">{k.lbl}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-3">
              <h3 className="text-base font-semibold text-slate-50">Division Hierarchy</h3>
              {(Object.keys(DIVISIONS) as DivisionId[]).map((divId) => {
                const div = DIVISIONS[divId];
                const isSelected = selectedDiv === divId;
                return (
                  <button
                    key={divId}
                    type="button"
                    onClick={() => setSelectedDiv(divId)}
                    className={`w-full text-left rounded-lg border border-l-4 p-4 transition-colors ${
                      isSelected
                        ? 'bg-slate-800/80 border-sky-400 border-l-teal-400'
                        : 'bg-[#0b1322] border-slate-800 border-l-teal-500/70 hover:border-slate-600'
                    }`}
                  >
                    <div className="font-semibold text-sm text-slate-100">{div.name}</div>
                    <div className="text-xs text-muted-a11y mt-1">{div.summary}</div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-6">
              <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-3">
                <h3 className="text-base font-semibold text-slate-50">Active Division Mandate</h3>
                <pre className="bg-[#050912] border border-slate-800 rounded-lg p-4 text-xs font-mono text-sky-200 whitespace-pre-wrap">
                  {DIVISIONS[selectedDiv].mandate}
                </pre>
              </div>

              <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-4">
                <h3 className="text-base font-semibold text-slate-50">Decision Tiers &amp; State Persistence</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="text-xs uppercase text-sky-400 border-b border-slate-800">
                      <tr>
                        <th className="py-2 pr-3">Tier</th>
                        <th className="py-2 pr-3">Authority</th>
                        <th className="py-2">Gate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70 text-slate-200">
                      <tr>
                        <td className="py-2.5 pr-3 font-semibold">Tier 1</td>
                        <td className="py-2.5 pr-3">Constitutional / Immutable</td>
                        <td className="py-2.5">Supermajority + Enforcer Veto</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-3 font-semibold">Tier 2</td>
                        <td className="py-2.5 pr-3">Operational / Systems</td>
                        <td className="py-2.5">Quorum + Cryptographic Attestation</td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-3 font-semibold">Tier 3</td>
                        <td className="py-2.5 pr-3">Tactical / Execution</td>
                        <td className="py-2.5">Delegated Lead + DAG Log</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={exportStateJson}
                    className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm"
                  >
                    <Download className="w-4 h-4" />
                    Export State JSON
                  </button>
                  <button
                    type="button"
                    onClick={resetState}
                    className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-sm"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset Local State
                  </button>
                </div>
                {orgStatus && <p className="text-xs text-emerald-400">{orgStatus}</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DAG & CITATION GATE */}
      {tab === 'dag' && (
        <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h3 className="text-lg font-semibold text-slate-50">
              Epistemic Register &amp; Pre-Filing Citation Gate
            </h3>
            <span className="text-xs font-medium text-emerald-300 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              {verifiedCount} of {state.claims.length} verified
            </span>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={dagSearch}
                onChange={(e) => setDagSearch(e.target.value)}
                placeholder="Search claim, statute, or hash pin..."
                className="w-full min-h-[40px] pl-9 pr-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500"
              />
            </div>
            <select
              value={dagRegister}
              onChange={(e) => setDagRegister(e.target.value as 'ALL' | ClaimRegister)}
              className="min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
            >
              <option value="ALL">All Registers</option>
              <option value="LAW">Adopted Law</option>
              <option value="PROP">Proposal</option>
              <option value="SIM">Model / Simulation</option>
              <option value="CITE">Cite Required</option>
            </select>
          </div>

          {/* Add new audit item */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2 rounded-lg bg-[#090d16] border border-slate-800 p-3">
            <select
              value={newReg}
              onChange={(e) => setNewReg(e.target.value as ClaimRegister)}
              className="md:col-span-2 min-h-[38px] px-2.5 rounded-lg bg-[#101724] border border-slate-700 text-sm text-slate-100"
            >
              <option value="CITE">CITE</option>
              <option value="LAW">LAW</option>
              <option value="PROP">PROP</option>
              <option value="SIM">SIM</option>
            </select>
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Claim or artifact title"
              className="md:col-span-4 min-h-[38px] px-3 rounded-lg bg-[#101724] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <input
              type="text"
              value={newReq}
              onChange={(e) => setNewReq(e.target.value)}
              placeholder="Verification requirement"
              className="md:col-span-4 min-h-[38px] px-3 rounded-lg bg-[#101724] border border-slate-700 text-sm text-slate-100 placeholder:text-slate-500"
            />
            <button
              type="button"
              onClick={addClaim}
              className="md:col-span-2 min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm"
            >
              <Plus className="w-4 h-4" />
              Log Item
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-sky-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 pr-3">ID</th>
                  <th className="py-2.5 pr-3">Register</th>
                  <th className="py-2.5 pr-3">Claim / Artifact</th>
                  <th className="py-2.5 pr-3">Verification Requirement</th>
                  <th className="py-2.5 text-center">Verified</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-200">
                {filteredClaims.map((c) => (
                  <tr key={c.id}>
                    <td className="py-3 pr-3 font-mono font-semibold text-slate-100 whitespace-nowrap">
                      {c.id}
                    </td>
                    <td className="py-3 pr-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold border ${REGISTER_STYLES[c.reg]}`}
                      >
                        {c.reg}
                      </span>
                    </td>
                    <td className="py-3 pr-3">{c.title}</td>
                    <td className="py-3 pr-3 text-muted-a11y">{c.req}</td>
                    <td className="py-3 text-center">
                      <input
                        type="checkbox"
                        checked={c.ok}
                        onChange={() => toggleClaim(c.id)}
                        aria-label={`Mark ${c.id} verified`}
                        className="w-4 h-4 accent-teal-400 cursor-pointer"
                      />
                    </td>
                  </tr>
                ))}
                {filteredClaims.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-muted-a11y">
                      No matching audit items.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: GLEN BURNIE BESS & CORRIDOR */}
      {tab === 'infra' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-4">
            <h3 className="text-lg font-semibold text-slate-50">Glen Burnie BESS &amp; Canal Envelope</h3>
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="bess-load-slider" className="text-sm text-muted-a11y">
                Dispatch Load (MW)
              </label>
              <span className="text-lg font-bold text-teal-400 tabular-nums">{bessMw} MW</span>
            </div>
            <input
              id="bess-load-slider"
              type="range"
              min={0}
              max={100}
              value={bessMw}
              onChange={(e) => setBessMw(Number(e.target.value))}
              className="w-full accent-teal-400"
            />
            <pre
              className={`bg-[#050912] border rounded-lg p-4 text-xs font-mono whitespace-pre-wrap ${
                deltaExceeds ? 'border-amber-500/50 text-amber-200' : 'border-slate-800 text-sky-200'
              }`}
            >
{`DISPATCH: ${bessMw} MW / 400 MWh LFP
EST. AUTONOMY: ${socHours} hrs
THERMAL REJECTION: ${thermalMw} MW (Dual-Loop Titanium HX)
CANAL DELTA-T: +${deltaT}°C (Guardrail: <2.0°C)
GOOSE TRIP: <4 ms (34.5 kV / 120 MVA)`}
            </pre>
          </div>

          <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-4">
            <h3 className="text-lg font-semibold text-slate-50">Baltimore Corridor Scope</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs uppercase text-sky-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3">Subsystem</th>
                    <th className="py-2 pr-3">Rating / Scope</th>
                    <th className="py-2">Guardrail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-200">
                  <tr>
                    <td className="py-2.5 pr-3 font-medium">Glen Burnie BESS</td>
                    <td className="py-2.5 pr-3">100 MW / 400 MWh LFP</td>
                    <td className="py-2.5 text-muted-a11y">NFPA 855, UL 9540A, gas scrubbing</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium">Dual-Loop Canal HX</td>
                    <td className="py-2.5 pr-3">12 MW thermal rejection</td>
                    <td className="py-2.5 text-muted-a11y">ΔT &lt; 2.0°C, positive ΔP</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium">34.5 kV Uplink</td>
                    <td className="py-2.5 pr-3">120 MVA bank</td>
                    <td className="py-2.5 text-muted-a11y">IEEE 1547-2018, IEC 61850 (&lt;4 ms)</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium">BF-PCA Fiber Corridor</td>
                    <td className="py-2.5 pr-3">DAG PQC transport</td>
                    <td className="py-2.5 text-muted-a11y">EO 14412, OMB M-26-15</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 pr-3 font-medium">Cascade Canal / Rt. 40</td>
                    <td className="py-2.5 pr-3">8k–12k housing target</td>
                    <td className="py-2.5 text-muted-a11y">Stormwater &amp; VPP integration</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: GOOGLE / APPLE / BANCORP INTEROP */}
      {tab === 'wallet' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-4">
            <h3 className="text-lg font-semibold text-slate-50">Canonical Pass &amp; Bancorp Token Builder</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="Holder Name"
                className="min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
              />
              <input
                type="text"
                value={trustRef}
                onChange={(e) => setTrustRef(e.target.value)}
                placeholder="Trust Ref"
                className="min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
              />
              <select
                value={track}
                onChange={(e) => setTrack(e.target.value as WalletTrack)}
                className="min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-sm text-slate-100"
              >
                <option value="google">Google Wallet (RS256 JWT)</option>
                <option value="apple">Apple Wallet (.pkpass Manifest)</option>
                <option value="bancorp">The Bancorp Push Provisioning</option>
              </select>
            </div>
            <textarea
              value={passJson}
              onChange={(e) => setPassJson(e.target.value)}
              rows={10}
              className="w-full rounded-lg bg-[#050912] border border-slate-700 p-3 font-mono text-xs text-slate-100"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleHashPass}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-sm"
              >
                Compute SHA-256 Digest
              </button>
              <button
                type="button"
                onClick={handleCopyPayload}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-sm"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy Payload'}
              </button>
            </div>
            {walletStatus && <p className="text-xs text-emerald-400">{walletStatus}</p>}
          </div>

          <div className="rounded-xl bg-[#101724] border border-slate-800 p-5 space-y-4">
            <h3 className="text-lg font-semibold text-slate-50">Compiled Output &amp; Custody Boundaries</h3>
            <pre className="bg-[#050912] border border-slate-800 rounded-lg p-4 text-xs font-mono text-sky-200 whitespace-pre-wrap break-all">
              {passOutput}
            </pre>
            <p className="text-sm text-muted-a11y leading-relaxed">
              <strong className="text-slate-200">Security Boundary:</strong> Browser code computes canonical
              digests and previews payloads only. RS256 Google service keys, Apple WWDR/PassKit PKCS#7 signing,
              and Bancorp/VTS/MDES push-provisioning tokens must execute on the server backend.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
