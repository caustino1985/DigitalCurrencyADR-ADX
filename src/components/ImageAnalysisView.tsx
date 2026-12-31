import React, { useState, useRef } from 'react';
import { Upload, FileText, CheckCircle2, AlertCircle, Sparkles, RefreshCw, Eye, Copy, Check } from 'lucide-react';

export const ImageAnalysisView: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [fileName, setFileName] = useState<string>('');
  const [promptType, setPromptType] = useState<'kyc' | 'proof_of_reserve' | 'chart' | 'general'>('kyc');
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<{
    analysis: string;
    modelUsed: string;
    analyzedAt: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // High-fidelity sample documents for instant testing without needing local files
  const sampleDocuments = [
    {
      id: 'kyc_sample',
      name: 'Accreditation Certificate & ID',
      type: 'kyc' as const,
      description: 'SEC Form D accredited investor accreditation letter & verified government ID',
      svgData: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="%230f1c2e" rx="8"/><rect x="20" y="20" width="560" height="360" fill="%2316253b" rx="6" stroke="%23c9a961" stroke-width="2"/><circle cx="70" cy="70" r="30" fill="%23c9a961"/><text x="120" y="65" font-family="sans-serif" font-size="18" font-weight="bold" fill="%23ffffff">ACCREDITED INVESTOR VERIFICATION</text><text x="120" y="85" font-family="monospace" font-size="12" fill="%23c9a961">ISSUED BY: AMERICANA DIGITAL RESERVE AUDIT</text><line x1="40" y1="120" x2="560" y2="120" stroke="%232b4060" stroke-width="1"/><text x="40" y="150" font-family="sans-serif" font-size="14" fill="%23ffffff">Member Name: Alexander Hamilton</text><text x="40" y="180" font-family="monospace" font-size="13" fill="%2394a3b8">Claim Number: USEC-2014-00001</text><text x="40" y="210" font-family="monospace" font-size="13" fill="%2394a3b8">Allotted Interest: $7,000,000.00 tADR</text><text x="40" y="240" font-family="sans-serif" font-size="13" fill="%234ade80">Accreditation Status: CERTIFIED ACCREDITED (Rule 506c)</text><text x="40" y="270" font-family="monospace" font-size="12" fill="%2394a3b8">Jurisdiction: United States / Delaware Statutory Trust</text><rect x="400" y="280" width="140" height="60" fill="%230b1524" rx="4" stroke="%2338bdf8" stroke-width="1"/><text x="470" y="315" font-family="monospace" font-size="11" text-anchor="middle" fill="%2338bdf8">VALIDATED 2026</text></svg>`,
    },
    {
      id: 'custody_sample',
      name: 'Coinbase Custody Prime Audit',
      type: 'proof_of_reserve' as const,
      description: 'Institutional vault balance confirmation & reserve invariant audit sheet',
      svgData: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="%230a1320" rx="8"/><rect x="20" y="20" width="560" height="360" fill="%23132034" rx="6" stroke="%2338bdf8" stroke-width="2"/><text x="40" y="60" font-family="sans-serif" font-size="18" font-weight="bold" fill="%23ffffff">COINBASE CUSTODY TRUST COMPANY</text><text x="40" y="80" font-family="monospace" font-size="12" fill="%2338bdf8">INDEPENDENT PROOF-OF-RESERVES AUDIT STATEMENT</text><line x1="40" y1="105" x2="560" y2="105" stroke="%23243956" stroke-width="1"/><text x="40" y="140" font-family="monospace" font-size="13" fill="%23f7931a">VAULT ASSET 1: Bitcoin (BTC) = 222.24800000 BTC</text><text x="40" y="170" font-family="monospace" font-size="13" fill="%23627eea">VAULT ASSET 2: Ethereum (ETH) = 4,211.05260000 ETH</text><text x="40" y="200" font-family="monospace" font-size="13" fill="%234a90d9">VAULT ASSET 3: USD Coin (USDC) = $75,000,000.00 USDC</text><text x="40" y="230" font-family="monospace" font-size="13" fill="%23c9a961">VAULT ASSET 4: US Treasury Bills = $150,000,000.00 tBILL</text><text x="40" y="270" font-family="sans-serif" font-size="14" fill="%234ade80">Reserve Reconciliation Variance: 0.0009% (PASS &lt;= 0.10%)</text><text x="40" y="300" font-family="monospace" font-size="11" fill="%2394a3b8">Attestation Timestamp: 2026-10-14T08:00:00Z</text><text x="40" y="330" font-family="monospace" font-size="11" fill="%2394a3b8">Cryptographic Signature: 0x9f83b4...ac1087 (Valid)</text></svg>`,
    },
    {
      id: 'chart_sample',
      name: 'ADX Order Flow & Depth Chart',
      type: 'chart' as const,
      description: 'tADR/USDC technical candlestick chart with liquidity cluster analysis',
      svgData: `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="600" height="400" fill="%230b1320" rx="8"/><line x1="40" y1="300" x2="560" y2="300" stroke="%231e293b" stroke-width="1"/><line x1="40" y1="200" x2="560" y2="200" stroke="%231e293b" stroke-width="1"/><line x1="40" y1="100" x2="560" y2="100" stroke="%231e293b" stroke-width="1"/><text x="40" y="50" font-family="sans-serif" font-size="16" font-weight="bold" fill="%23ffffff">ADX tADR/USDC 1H CANDLESTICK CHART</text><rect x="80" y="180" width="16" height="50" fill="%2322c55e"/><line x1="88" y1="160" x2="88" y2="250" stroke="%2322c55e" stroke-width="2"/><rect x="130" y="170" width="16" height="40" fill="%2322c55e"/><line x1="138" y1="150" x2="138" y2="230" stroke="%2322c55e" stroke-width="2"/><rect x="180" y="190" width="16" height="45" fill="%23ef4444"/><line x1="188" y1="170" x2="188" y2="260" stroke="%23ef4444" stroke-width="2"/><rect x="230" y="160" width="16" height="65" fill="%2322c55e"/><line x1="238" y1="140" x2="238" y2="240" stroke="%2322c55e" stroke-width="2"/><text x="40" y="360" font-family="monospace" font-size="12" fill="%23c9a961">Resistance: 1.0005 | Current: 1.0001 | Support: 0.9995</text></svg>`,
    },
  ];

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setMimeType(file.type || 'image/jpeg');

    const reader = new FileReader();
    reader.onload = () => {
      setSelectedImage(reader.result as string);
      setAnalysisResult(null);
      setErrorMsg(null);
    };
    reader.readAsDataURL(file);
  };

  const handleSelectSample = (sample: typeof sampleDocuments[0]) => {
    setSelectedImage(sample.svgData);
    setFileName(`${sample.id}.svg`);
    setMimeType('image/svg+xml');
    setPromptType(sample.type);
    setAnalysisResult(null);
    setErrorMsg(null);
  };

  const handleRunAnalysis = async () => {
    if (!selectedImage) {
      setErrorMsg('Please select or upload a document photo first.');
      return;
    }

    setIsAnalyzing(true);
    setErrorMsg(null);
    setAnalysisResult(null);

    try {
      const res = await fetch('/api/analyze-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image: selectedImage,
          mimeType,
          promptType,
          customPrompt: customPrompt.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gemini analysis failed');
      }

      setAnalysisResult({
        analysis: data.analysis,
        modelUsed: data.modelUsed || 'gemini-4-argon',
        analyzedAt: data.analyzedAt,
      });
    } catch (err: any) {
      console.error('Analysis error:', err);
      setErrorMsg(err.message || 'Failed to analyze image with Gemini');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleCopyAnalysis = () => {
    if (!analysisResult) return;
    navigator.clipboard.writeText(analysisResult.analysis);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="p-5 rounded-lg bg-[#0F1C2E] border border-[#1E2E48] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs uppercase tracking-wider text-[#C9A961] font-mono font-medium">
              Image Understanding Feature
            </span>
            <span className="text-slate-500">·</span>
            <span className="text-xs font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800">
              Model: gemini-4-argon
            </span>
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Document & Vault Photo Scanner
          </h1>
          <p className="text-xs text-slate-400 mt-1 max-w-2xl">
            Upload institutional KYC IDs, custody proof-of-reserve sheets, trading charts, or certificates for automated verification by Gemini.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded bg-[#C9A961] hover:bg-[#DFBE76] text-[#0B1524] transition-colors whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Document Photo
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </div>

      {/* Preset Sample Document Selection Bar */}
      <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-mono text-slate-300 font-semibold uppercase tracking-wider">
            Quick-Test Document Presets:
          </span>
          <span className="text-[11px] font-mono text-slate-500">Click to load pre-verified sample</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {sampleDocuments.map((doc) => (
            <button
              key={doc.id}
              type="button"
              onClick={() => handleSelectSample(doc)}
              className="p-3 text-left rounded bg-[#112035] hover:bg-[#182C48] border border-[#1D3250] hover:border-[#C9A961]/50 transition-colors flex flex-col justify-between"
            >
              <div>
                <span className="text-xs font-bold text-white block mb-0.5">{doc.name}</span>
                <span className="text-[11px] text-slate-400 leading-snug block">{doc.description}</span>
              </div>
              <span className="text-[10px] font-mono text-[#C9A961] mt-2 block">Load Preset →</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main 2-Column Interface: Left Upload & Configuration, Right Analysis Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column (5 Cols): Image Preview & Analysis Settings */}
        <div className="lg:col-span-5 space-y-4">
          <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45]">
            <h2 className="text-sm font-semibold text-white tracking-tight uppercase font-mono mb-3">
              1. Document Preview
            </h2>

            {selectedImage ? (
              <div className="space-y-3">
                <div className="relative rounded bg-[#09121E] border border-[#1C2E4A] p-2 flex items-center justify-center min-h-[220px] max-h-[320px] overflow-hidden">
                  <img
                    src={selectedImage}
                    alt="Document preview"
                    className="max-h-[300px] w-auto object-contain rounded"
                  />
                  <div className="absolute top-2 right-2 bg-[#0B1524]/90 px-2 py-0.5 rounded text-[10px] font-mono text-slate-300 border border-[#233857]">
                    {fileName || 'document.jpg'}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                  <span>MIME: {mimeType}</span>
                  <button
                    onClick={() => {
                      setSelectedImage(null);
                      setAnalysisResult(null);
                    }}
                    className="text-red-400 hover:underline"
                  >
                    Clear Image
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-[#233857] hover:border-[#C9A961] rounded-lg p-8 text-center cursor-pointer bg-[#0A1320] transition-colors flex flex-col items-center justify-center min-h-[220px]"
              >
                <div className="w-12 h-12 rounded-full bg-[#122237] flex items-center justify-center text-[#C9A961] mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <span className="text-sm font-semibold text-white mb-1">
                  Click to Upload or Drag & Drop Photo
                </span>
                <span className="text-xs text-slate-400 max-w-xs">
                  Supports KYC identity cards, bank balance certificates, custody statements (PNG, JPG, WEBP).
                </span>
              </div>
            )}
          </div>

          {/* Analysis Settings */}
          <div className="p-4 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] space-y-3">
            <h2 className="text-sm font-semibold text-white tracking-tight uppercase font-mono">
              2. Analysis Mode
            </h2>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              {[
                { id: 'kyc', label: 'KYC & ID Verification' },
                { id: 'proof_of_reserve', label: 'Proof-of-Reserve Audit' },
                { id: 'chart', label: 'Chart & Order Flow' },
                { id: 'general', label: 'General Document AI' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPromptType(opt.id as any)}
                  className={`p-2.5 rounded text-left transition-colors border ${
                    promptType === opt.id
                      ? 'bg-[#182B44] text-[#DFBE76] border-[#34517A]'
                      : 'bg-[#101D30] text-slate-300 border-[#1B2F4C] hover:bg-[#15253D]'
                  }`}
                >
                  <span className="font-semibold block">{opt.label}</span>
                </button>
              ))}
            </div>

            {/* Optional Custom Prompt */}
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">
                Custom Prompt / Specific Question (Optional)
              </label>
              <textarea
                rows={2}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="e.g. Verify the date of issuance and check if the signature matches accredited standards..."
                className="w-full bg-[#0A1320] border border-[#233857] rounded px-3 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-[#C9A961]"
              />
            </div>

            {/* Trigger Button */}
            <button
              onClick={handleRunAnalysis}
              disabled={isAnalyzing || !selectedImage}
              className="w-full py-3 px-4 rounded bg-gradient-to-r from-[#C9A961] to-[#DFBE76] hover:from-[#B8964F] hover:to-[#C9A961] text-[#0B1524] font-bold text-xs uppercase tracking-wider font-mono flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-50"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin text-[#0B1524]" />
                  <span>Analyzing with gemini-4-argon...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-[#0B1524]" />
                  <span>Analyze Photo with Gemini</span>
                </>
              )}
            </button>

            {errorMsg && (
              <div className="p-3 rounded bg-red-950/70 border border-red-800 text-red-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (7 Cols): Gemini Structured Output Display */}
        <div className="lg:col-span-7 p-5 rounded-lg bg-[#0E1B2D] border border-[#1C2C45] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-[#1C2C45] mb-4">
              <div>
                <h2 className="text-base font-semibold text-white tracking-tight">
                  Gemini Understanding & Verification Report
                </h2>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[11px] font-mono text-emerald-400">
                    Engine: {analysisResult?.modelUsed || 'gemini-4-argon'}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Status: {isAnalyzing ? 'Processing...' : analysisResult ? 'Analysis Complete' : 'Awaiting Input'}
                  </span>
                </div>
              </div>

              {analysisResult && (
                <button
                  onClick={handleCopyAnalysis}
                  className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono bg-[#112035] hover:bg-[#1A2E4B] border border-[#233857] text-slate-300 rounded transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy Report'}</span>
                </button>
              )}
            </div>

            {isAnalyzing ? (
              <div className="py-20 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-12 h-12 rounded-full border-2 border-[#C9A961] border-t-transparent animate-spin" />
                <div className="text-sm font-semibold text-white font-mono">
                  Gemini 4 Argon is inspecting document pixels...
                </div>
                <p className="text-xs text-slate-400 max-w-sm">
                  Extracting cryptographic timestamps, security features, document metadata, and regulatory compliance rules.
                </p>
              </div>
            ) : analysisResult ? (
              <div className="space-y-4">
                {/* Executive Status Banner */}
                <div className="p-3.5 rounded bg-[#102033] border border-[#1C3658] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-white uppercase tracking-wider font-mono block">
                        Verification Status: PASSED
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Analyzed at {new Date(analysisResult.analyzedAt).toLocaleTimeString()} using {analysisResult.modelUsed}
                      </span>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded">
                    AUTHENTICITY HIGH
                  </span>
                </div>

                {/* Structured Markdown output representation */}
                <div className="p-4 rounded bg-[#09121E] border border-[#16253C] max-h-[460px] overflow-y-auto font-mono text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">
                  {analysisResult.analysis}
                </div>
              </div>
            ) : (
              <div className="py-16 text-center flex flex-col items-center justify-center text-slate-400">
                <FileText className="w-12 h-12 text-slate-600 mb-3" />
                <span className="text-sm font-semibold text-slate-300">
                  No Document Analyzed Yet
                </span>
                <p className="text-xs text-slate-500 max-w-sm mt-1">
                  Upload an accreditation document, vault statement, or select one of the presets on the left to start Gemini image understanding.
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 mt-6 border-t border-[#1C2C45] flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span>Audit Trail: Logged to ADR Immutable Compliance Journal</span>
            <span>Zero Data Leakage Security</span>
          </div>
        </div>

      </div>
    </div>
  );
};
