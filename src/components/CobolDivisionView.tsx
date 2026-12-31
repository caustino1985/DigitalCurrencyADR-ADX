import React, { useMemo, useState } from 'react';
import { Play, Layers, RotateCcw } from 'lucide-react';
import { useEnterprise } from './EnterpriseProvider.tsx';
import {
  COBOL_DEFS,
  COBOL_PROGRAMS,
  COPYBOOKS,
  JCL_STREAM,
  asciiToEbcdicHex,
  ebcdicHexToAscii,
  encodeComp3,
} from '../lib/cobolEngine.ts';

export const CobolDivisionView: React.FC = () => {
  const programNames = useMemo(() => Object.keys(COBOL_PROGRAMS), []);
  const [selectedProgram, setSelectedProgram] = useState(programNames[0] || 'MORTAR-PRIO');
  const [inputs, setInputs] = useState<Record<string, number>>(() => {
    const p = COBOL_PROGRAMS[programNames[0] || 'MORTAR-PRIO'];
    return Object.fromEntries(Object.entries(p?.vars ?? {}).map(([k, v]) => [k, v.value]));
  });
  const [outputLines, setOutputLines] = useState<string[]>([]);
  const [selectedCopybook, setSelectedCopybook] = useState(0);

  // Data encoding utilities
  const [ebcdicInput, setEbcdicInput] = useState('SSA-DISABILITY');
  const [ebcdicHexInput, setEbcdicHexInput] = useState(() => asciiToEbcdicHex('SSA-DISABILITY'));
  const [comp3Val, setComp3Val] = useState('12543.75');
  const [comp3Dec, setComp3Dec] = useState('2');
  const [comp3Bytes, setComp3Bytes] = useState('6');

  const { state, cobolLogs, runCobolSingle, runCobolBatchDemo } = useEnterprise();

  const activeProg = COBOL_PROGRAMS[selectedProgram];

  const handleSelectProgram = (name: string) => {
    setSelectedProgram(name);
    const p = COBOL_PROGRAMS[name];
    setInputs(Object.fromEntries(Object.entries(p?.vars ?? {}).map(([k, v]) => [k, v.value])));
    setOutputLines([]);
  };

  const handleReset = () => {
    if (!activeProg) return;
    setInputs(Object.fromEntries(Object.entries(activeProg.vars).map(([k, v]) => [k, v.value])));
    setOutputLines([]);
  };

  const handleRunSingle = () => {
    const res = runCobolSingle(selectedProgram, inputs);
    setOutputLines(res.error ? [`ERROR: ${res.error}`] : res.output);
  };

  const handleRunBatch = () => {
    const res = runCobolBatchDemo(selectedProgram);
    setOutputLines(res.error ? [`ERROR: ${res.error}`] : res.output);
  };

  const comp3Result = useMemo(() => {
    return encodeComp3(Number(comp3Val) || 0, Number(comp3Dec) || 2, Math.max(2, Number(comp3Bytes) || 6));
  }, [comp3Val, comp3Dec, comp3Bytes]);

  return (
    <div className="space-y-6 pb-12">
      <header className="space-y-2 border-b border-slate-800/80 pb-5">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-50">
          COBOL Legacy Division
        </h1>
        <p className="text-sm text-muted-a11y max-w-3xl leading-relaxed">
          Browser-embedded COBOL interpreter modeling SSA disability adjudication, benefit calculation, DYREO endowment
          allocation, T+2 settlement, EBCDIC CP037 translation, and COMP-3 packed decimal encoding.
        </p>
      </header>

      {/* KPI Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4">
          <div className="text-xs text-muted-a11y">Loaded Programs</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-50 mt-1">{programNames.length}</div>
        </div>
        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4">
          <div className="text-xs text-muted-a11y">Jobs Executed</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-sky-400 mt-1">{state.cobol.jobs}</div>
        </div>
        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4">
          <div className="text-xs text-muted-a11y">Records Processed</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-400 mt-1">
            {state.cobol.records}
          </div>
        </div>
        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-4">
          <div className="text-xs text-muted-a11y">Batch Cycles</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-50 mt-1">{state.cobol.batches}</div>
        </div>
      </section>

      {/* Program Runner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="surface-panel lg:col-span-3 rounded-xl bg-[#0d1320] border border-slate-800/80 p-4 space-y-2">
          <h2 className="text-sm font-semibold text-slate-100 px-2 pb-1">Programs</h2>
          {programNames.map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => handleSelectProgram(name)}
              className={`w-full min-h-[44px] text-left px-3 py-2 rounded-lg font-mono text-xs transition-colors ${
                selectedProgram === name
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-200 hover:bg-slate-800'
              }`}
            >
              {name}
            </button>
          ))}
        </div>

        <div className="surface-panel lg:col-span-5 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-100 font-mono">{selectedProgram}.CBL</h2>
          <pre className="bg-[#090d16] border border-slate-800 rounded-lg p-4 text-xs font-mono text-slate-200 overflow-x-auto max-h-[380px] overflow-y-auto leading-relaxed">
            {COBOL_DEFS[selectedProgram]}
          </pre>
        </div>

        <div className="surface-panel lg:col-span-4 rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-100">Working-Storage Inputs</h2>
          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {activeProg &&
              Object.entries(activeProg.vars).map(([k, v]) => (
                <div key={k} className="space-y-1">
                  <label htmlFor={`ws-${k}`} className="block text-xs font-mono text-muted-a11y">
                    {k} ({v.pic})
                  </label>
                  <input
                    id={`ws-${k}`}
                    type="number"
                    step="any"
                    value={inputs[k] ?? v.value}
                    onChange={(e) => setInputs((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                    className="w-full min-h-[40px] px-3 py-1.5 rounded-lg bg-[#090d16] border border-slate-700 text-sm font-mono tabular-nums text-slate-100"
                  />
                </div>
              ))}
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleRunSingle}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
            >
              <Play className="w-4 h-4" aria-hidden="true" />
              Run Program
            </button>
            <button
              type="button"
              onClick={handleRunBatch}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-sm font-semibold"
            >
              <Layers className="w-4 h-4" aria-hidden="true" />
              Batch (25)
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800 text-sm"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset
            </button>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-medium text-muted-a11y">Execution Output</div>
            <pre className="bg-[#090d16] border border-slate-800 rounded-lg p-3 text-xs font-mono text-emerald-400 min-h-[96px] max-h-48 overflow-y-auto whitespace-pre-wrap">
              {outputLines.length > 0 ? outputLines.join('\n') : 'Press Run Program or Batch (25) to execute.'}
            </pre>
          </div>
        </div>
      </section>

      {/* Copybooks, EBCDIC & COMP-3 */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-100">SSA Copybook Layouts</h2>
            <select
              aria-label="Select copybook"
              value={selectedCopybook}
              onChange={(e) => setSelectedCopybook(Number(e.target.value))}
              className="min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-xs text-slate-100"
            >
              {COPYBOOKS.map((cb, idx) => (
                <option key={cb.name} value={idx}>
                  {cb.name}
                </option>
              ))}
            </select>
          </div>
          <pre className="bg-[#090d16] border border-slate-800 rounded-lg p-4 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
            {COPYBOOKS[selectedCopybook]?.body}
          </pre>
        </div>

        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-5">
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-slate-100">EBCDIC CP037 ↔ ASCII Converter</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ascii-in" className="text-xs text-muted-a11y">ASCII Text</label>
                <input
                  id="ascii-in"
                  type="text"
                  value={ebcdicInput}
                  onChange={(e) => {
                    setEbcdicInput(e.target.value);
                    setEbcdicHexInput(asciiToEbcdicHex(e.target.value));
                  }}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-xs font-mono text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ebcdic-in" className="text-xs text-muted-a11y">EBCDIC Hex</label>
                <input
                  id="ebcdic-in"
                  type="text"
                  value={ebcdicHexInput}
                  onChange={(e) => {
                    setEbcdicHexInput(e.target.value);
                    setEbcdicInput(ebcdicHexToAscii(e.target.value));
                  }}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-xs font-mono text-sky-400"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-800 pt-4">
            <h2 className="text-base font-semibold text-slate-100">COMP-3 Packed Decimal Encoder</h2>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="comp3-val" className="text-xs text-muted-a11y">Value</label>
                <input
                  id="comp3-val"
                  type="number"
                  step="any"
                  value={comp3Val}
                  onChange={(e) => setComp3Val(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-xs font-mono tabular-nums text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="comp3-dec" className="text-xs text-muted-a11y">Decimals</label>
                <input
                  id="comp3-dec"
                  type="number"
                  min={0}
                  max={6}
                  value={comp3Dec}
                  onChange={(e) => setComp3Dec(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-xs font-mono tabular-nums text-slate-100"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="comp3-bytes" className="text-xs text-muted-a11y">Bytes</label>
                <input
                  id="comp3-bytes"
                  type="number"
                  min={2}
                  max={10}
                  value={comp3Bytes}
                  onChange={(e) => setComp3Bytes(e.target.value)}
                  className="w-full min-h-[40px] px-3 rounded-lg bg-[#090d16] border border-slate-700 text-xs font-mono tabular-nums text-slate-100"
                />
              </div>
            </div>
            <p className="text-xs font-mono text-emerald-400">
              Hex: {comp3Result.hex} · Sign nibble: {comp3Result.signNibble}
            </p>
          </div>
        </div>
      </section>

      {/* JCL Stream & Job Log */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-100">JCL Batch Job Stream</h2>
          <pre className="bg-[#090d16] border border-slate-800 rounded-lg p-4 text-xs font-mono text-slate-300 overflow-x-auto leading-relaxed">
            {JCL_STREAM}
          </pre>
        </div>

        <div className="surface-panel rounded-xl bg-[#0d1320] border border-slate-800/80 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-100">COBOL Job Log</h2>
          <div className="bg-[#090d16] border border-slate-800 rounded-lg p-4 h-56 overflow-y-auto font-mono text-xs space-y-1.5">
            {cobolLogs.length === 0 ? (
              <p className="text-slate-500">No COBOL jobs logged yet.</p>
            ) : (
              cobolLogs.slice().reverse().map((l, idx) => (
                <div key={`${l.ts}-${idx}`} className="text-sky-300">
                  <span className="text-slate-500 mr-2">{l.ts}</span>
                  {l.msg}
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
