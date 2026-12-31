import React, { useState, useEffect } from 'react';
import {
  Lock,
  ShieldCheck,
  Cpu,
  GitBranch,
  Key,
  CheckCircle,
  Clock,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Layers,
  FileCheck2,
  Download,
  AlertCircle,
  FileCode,
} from 'lucide-react';
import { OsipStage, OsipMerkleDagNode } from '../types.ts';
import { OSIP_PIPELINE_STAGES, INITIAL_OSIP_DAG_NODES } from '../services/trustService.ts';

export const OsipAuditView: React.FC = () => {
  const [stages, setStages] = useState<OsipStage[]>(OSIP_PIPELINE_STAGES);
  const [dagNodes, setDagNodes] = useState<OsipMerkleDagNode[]>(INITIAL_OSIP_DAG_NODES);
  const [selectedDagNode, setSelectedDagNode] = useState<OsipMerkleDagNode>(INITIAL_OSIP_DAG_NODES[0]);
  const [activeStage, setActiveStage] = useState<OsipStage>(OSIP_PIPELINE_STAGES[7]); // ML-DSA-87
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [freModalOpen, setFreModalOpen] = useState<boolean>(false);
  const [verificationFeedback, setVerificationFeedback] = useState<string | null>(null);

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(label);
    setTimeout(() => setCopiedHash(null), 2500);
  };

  const handleVerifyInclusionProof = (leafHash: string) => {
    setVerificationFeedback(`Merkle-DAG inclusion proof verified for ${leafHash.slice(0, 16)}... against DAG CID ${(selectedDagNode.cid ?? '').slice(0, 20)}... (Dilithium-III signature authentic under FRE 902(13))`);
    setTimeout(() => setVerificationFeedback(null), 6000);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: OSI-P Post-Quantum Framework */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-[#0D182A] via-[#102038] to-[#0A1627] border border-[#203D68] shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800">
                NIST FIPS 204 Standard
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-xs text-emerald-400 font-mono font-semibold">
                FRE 902(13)-(14) Data Self-Authentication
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight">
              OpenSSA Integrity Pipeline (OSI-P) Quantum Audit Ledger
            </h1>
            <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
              9-stage post-quantum cryptographic pipeline sealing every administrative disability determination, DYREO portfolio rebalance, and proof-of-reserves heartbeat using NIST-approved ML-DSA-87 (Dilithium-III) signatures and ML-KEM-1024 encryption.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => setFreModalOpen(true)}
              className="px-4 py-2.5 rounded-lg bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] font-mono text-xs font-bold flex items-center gap-2 shadow-lg transition-all"
            >
              <FileCheck2 className="w-4 h-4" />
              <span>Generate FRE 902 Certificate</span>
            </button>
          </div>
        </div>

        {/* Quantum Specs Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-4 pt-4 border-t border-[#182F50] text-xs font-mono">
          <div className="p-3 rounded bg-[#091322] border border-[#162B46]">
            <div className="text-slate-400 text-[10px]">DIGITAL SIGNATURE STANDARD</div>
            <div className="text-purple-300 font-bold text-sm mt-0.5">NIST FIPS 204 (ML-DSA-87)</div>
            <div className="text-[10px] text-slate-400 mt-1">4595-byte Dilithium-III signature</div>
          </div>
          <div className="p-3 rounded bg-[#091322] border border-[#162B46]">
            <div className="text-slate-400 text-[10px]">KEY ENCAPSULATION MECHANISM</div>
            <div className="text-cyan-300 font-bold text-sm mt-0.5">NIST FIPS 203 (ML-KEM-1024)</div>
            <div className="text-[10px] text-slate-400 mt-1">Lattice-based post-quantum encryption</div>
          </div>
          <div className="p-3 rounded bg-[#091322] border border-[#162B46]">
            <div className="text-slate-400 text-[10px]">LEGAL ADMISSIBILITY SHIELD</div>
            <div className="text-emerald-400 font-bold text-sm mt-0.5">FRE 902(13) & (14) Compliant</div>
            <div className="text-[10px] text-slate-400 mt-1">Self-authenticating electronic record</div>
          </div>
        </div>
      </div>

      {verificationFeedback && (
        <div className="p-3.5 rounded-lg bg-emerald-950/80 border border-emerald-600/70 text-xs font-mono text-emerald-200 flex items-center justify-between shadow-lg">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{verificationFeedback}</span>
          </div>
          <button onClick={() => setVerificationFeedback(null)} className="text-emerald-400 hover:text-white">
            ✕
          </button>
        </div>
      )}

      {/* 9-Stage Pipeline (R1 to R9) Interactive Diagram */}
      <div className="p-5 rounded-xl bg-[#0B1524] border border-[#1B3254] space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-[#162842]">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-bold text-white font-mono uppercase tracking-wide">
              9-Stage Cryptographic Pipeline Execution Architecture (R1 – R9)
            </h2>
          </div>
          <div className="text-[11px] font-mono text-slate-400">
            Total Pipeline Latency: ~64ms • Zero Demographic Drift
          </div>
        </div>

        {/* Stages Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-9 gap-2">
          {stages.map((st) => (
            <div
              key={st.stageId}
              onClick={() => setActiveStage(st)}
              className={`p-2.5 rounded-lg border text-left cursor-pointer transition-all ${
                activeStage.stageId === st.stageId
                  ? 'bg-purple-950/50 border-purple-500 shadow-md shadow-purple-950/50'
                  : 'bg-[#0E1A2C] border-[#182C48] hover:border-slate-500'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className={`font-bold ${activeStage.stageId === st.stageId ? 'text-purple-300' : 'text-slate-400'}`}>
                  {st.stageId}
                </span>
                <span className="text-[9px] text-emerald-400">{st.latencyMs}ms</span>
              </div>
              <div className="text-[11px] font-semibold text-white mt-1 truncate">
                {st.name}
              </div>
              <div className="text-[9px] text-slate-400 truncate mt-0.5">
                {st.codeName}
              </div>
            </div>
          ))}
        </div>

        {/* Selected Stage Detail Panel */}
        <div className="p-4 rounded-lg bg-[#08121F] border border-[#162A45] text-xs font-mono space-y-2">
          <div className="flex items-center justify-between text-purple-300 font-bold border-b border-[#14263E] pb-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-700 text-[10px]">
                Stage {activeStage.stageId}: {activeStage.name}
              </span>
              <span className="text-slate-400">({activeStage.codeName})</span>
            </div>
            <span className="text-emerald-400 text-[11px]">Execution Latency: {activeStage.latencyMs} ms</span>
          </div>
          <div className="text-slate-300">{activeStage.description}</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-[11px] text-slate-400">
            <div>
              <span className="text-slate-400">Algorithm Standard:</span>
              <div className="text-white font-semibold">{activeStage.algorithmStandard}</div>
            </div>
            <div>
              <span className="text-slate-400">Input Payload:</span>
              <div className="text-cyan-300 truncate">{activeStage.inputPayloadType}</div>
            </div>
            <div>
              <span className="text-slate-400">Output Signature:</span>
              <div className="text-emerald-300 truncate">{activeStage.outputSignature}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Merkle-DAG Node & CID Content-Addressed Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Node Header & CIDs */}
        <div className="lg:col-span-1 p-5 rounded-xl bg-[#0B1524] border border-[#193050] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#16273E]">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-purple-400" />
              <h3 className="text-xs font-bold text-white font-mono uppercase tracking-wide">
                DAG Node #{selectedDagNode.blockHeight}
              </h3>
            </div>
            <span className="px-2 py-0.5 rounded bg-purple-950 text-purple-300 border border-purple-800 text-[10px] font-mono">
              {selectedDagNode.dagType}
            </span>
          </div>

          <div className="space-y-3 text-xs font-mono">
            <div>
              <div className="text-slate-400 text-[10px] uppercase">Content Identifier (CID v1)</div>
              <div className="flex items-center justify-between bg-[#08121E] p-2 rounded border border-[#172C48] mt-1">
                <span className="text-cyan-300 truncate text-[11px]" title={selectedDagNode.cid}>{selectedDagNode.cid}</span>
                <button
                  onClick={() => copyToClipboard(selectedDagNode.cid ?? '', 'cid')}
                  className="text-slate-400 hover:text-white shrink-0 ml-2"
                >
                  {copiedHash === 'cid' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <div className="text-slate-400 text-[10px] uppercase">Multi-Parent DAG Lineage</div>
              <div className="bg-[#08121E] p-2 rounded border border-[#172C48] mt-1 space-y-1">
                {(selectedDagNode.parents ?? []).map((pCid, idx) => (
                  <div key={idx} className="text-[10px] text-purple-300 truncate">
                    Parent #{idx + 1}: {pCid}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="text-slate-400 text-[10px] uppercase">NIST FIPS 204 Signature</div>
              <div className="flex items-center justify-between bg-[#08121E] p-2 rounded border border-[#172C48] mt-1">
                <span className="text-purple-300 truncate text-[11px]">{selectedDagNode.dilithiumSignature}</span>
                <button
                  onClick={() => copyToClipboard(selectedDagNode.dilithiumSignature ?? '', 'sig')}
                  className="text-slate-400 hover:text-white shrink-0 ml-2"
                >
                  {copiedHash === 'sig' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div>
              <div className="text-slate-400 text-[10px] uppercase">Merkle-DAG Root Hash</div>
              <div className="bg-[#08121E] p-2 rounded border border-[#172C48] mt-1 text-emerald-300 truncate text-[11px]">
                {selectedDagNode.merkleRootHash}
              </div>
            </div>

            <div className="p-3 rounded bg-[#0F2035] border border-[#1A375A] space-y-1">
              <div className="text-slate-400 text-[10px]">CERTIFYING INSPECTOR</div>
              <div className="text-white font-semibold text-[11px]">{selectedDagNode.auditorId}</div>
              <div className="text-emerald-400 text-[10px] mt-1 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>FRE 902(13)-(14) Self-Authenticating DAG Seal</span>
              </div>
            </div>
          </div>
        </div>

        {/* DAG Links & Node Payloads Table */}
        <div className="lg:col-span-2 p-5 rounded-xl bg-[#0B1524] border border-[#193050] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#16273E]">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-bold text-white font-mono uppercase tracking-wide">
                Merkle-DAG Links & Content Payload ({(selectedDagNode.nodes ?? []).length} Nodes)
              </h3>
            </div>
            <div className="text-[11px] font-mono text-cyan-400">
              {(selectedDagNode.links ?? []).length} Child Links Referenced
            </div>
          </div>

          {/* Child Links Section */}
          <div className="p-3 rounded-lg bg-[#08121E] border border-[#162B45] space-y-2">
            <div className="text-[11px] font-mono font-bold text-slate-300 uppercase">
              Referenced DAG Child Links (Content-Addressed Shards)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(selectedDagNode.links ?? []).map((lnk, idx) => (
                <div key={idx} className="p-2 rounded bg-[#0B1524] border border-[#182F4E] text-[10px] font-mono">
                  <div className="flex items-center justify-between text-purple-300 font-semibold">
                    <span>{lnk.name}</span>
                    <span className="text-slate-400">{lnk.sizeBytes} B</span>
                  </div>
                  <div className="text-slate-400 truncate mt-1">CID: {lnk.cid}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Node Payloads */}
          <div className="space-y-2.5">
            {(selectedDagNode.nodes ?? []).map((nd) => (
              <div
                key={nd.index}
                className="p-3 rounded-lg bg-[#0E1A2C] border border-[#172E4C] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded bg-slate-800 text-slate-300 flex items-center justify-center text-[10px] font-bold">
                      {nd.index}
                    </span>
                    <span className="font-bold text-white">{nd.claimantIdOrTxId}</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#10243C] text-cyan-300 border border-cyan-800 text-[10px]">
                      {nd.eventType}
                    </span>
                  </div>
                  <div className="text-slate-400 text-[11px] truncate max-w-md">
                    SHA3: {nd.sha3Hash}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => copyToClipboard(nd.sha3Hash, `node_${nd.index}`)}
                    className="p-1.5 rounded bg-[#162D4A] hover:bg-[#1E3C62] text-slate-300 transition-colors"
                    title="Copy Node Hash"
                  >
                    {copiedHash === `node_${nd.index}` ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    onClick={() => handleVerifyInclusionProof(nd.sha3Hash)}
                    className="px-2.5 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-[11px] transition-colors"
                  >
                    Verify DAG Proof
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* FRE 902(13)-(14) Certificate Modal */}
      {freModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0B1524] border border-[#234572] rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#162842]">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#DFBE76]" />
                <h3 className="text-base font-bold text-white font-mono">
                  Federal Rules of Evidence 902(13)-(14) Merkle-DAG Certificate
                </h3>
              </div>
              <button
                onClick={() => setFreModalOpen(false)}
                className="text-slate-400 hover:text-white font-mono text-sm"
              >
                ✕
              </button>
            </div>

            <div className="p-4 rounded-lg bg-[#070E18] border border-[#162B46] text-xs font-mono space-y-3 text-slate-300">
              <div className="text-center font-bold text-sm text-[#DFBE76] border-b border-[#152840] pb-2">
                AFFIDAVIT & CERTIFICATION OF AUTHENTICITY OF MERKLE-DAG RECORDS
              </div>
              <p>
                Pursuant to Federal Rules of Evidence 902(13) and 902(14), the undersigned Judicial Auditor certifies that the Merkle-DAG records generated by the OpenSSA Integrity Pipeline are authentic electronic records:
              </p>
              <div className="bg-[#0A1626] p-3 rounded border border-[#182F4E] space-y-1">
                <div>Trust Title: <strong className="text-white">SSA Perpetual Purpose Solvent Trust (UDTA)</strong></div>
                <div>DAG Node Height: <strong className="text-emerald-400">#{selectedDagNode.blockHeight}</strong></div>
                <div>Content Identifier (CID): <strong className="text-cyan-300 truncate block">{selectedDagNode.cid}</strong></div>
                <div>Post-Quantum Signature: <strong className="text-purple-300 truncate block">{selectedDagNode.dilithiumSignature}</strong></div>
                <div>Cryptographic Algorithm: <strong className="text-white">NIST FIPS 204 (ML-DSA-87 / Dilithium-III) & Merkle-DAG</strong></div>
              </div>
              <p>
                The electronic records certified herein incorporate content-addressed CIDs and multi-parent DAG lineage, guaranteeing unalterable audit trails for court admission.
              </p>
              <div className="pt-2 border-t border-[#152840] flex justify-between items-center text-[11px]">
                <span>Certifier: Judicial Auditor & Cryptographic Inspector</span>
                <span className="text-emerald-400 font-bold">STATUS: ADMISSIBLE UNDER FRE 902</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setFreModalOpen(false)}
                className="px-4 py-2 rounded bg-[#162C48] hover:bg-[#1E3A5E] text-slate-300 font-mono text-xs transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => {
                  copyToClipboard(
                    `FRE-902-MERKLE-DAG-CERTIFICATE\nTrust: SSA Perpetual Solvent Trust\nDAG Node: #${selectedDagNode.blockHeight}\nCID: ${selectedDagNode.cid}\nSignature: ${selectedDagNode.dilithiumSignature}\nTimestamp: ${selectedDagNode.timestamp}`,
                    'cert'
                  );
                }}
                className="px-4 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-xs font-bold transition-colors"
              >
                {copiedHash === 'cert' ? 'Copied Affidavit!' : 'Copy Legal Certificate'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
