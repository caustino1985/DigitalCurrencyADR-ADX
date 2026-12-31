export interface CobolVar {
  value: number;
  decimals: number;
  pic: string;
}

export type CobolStatement =
  | { type: 'IF'; cond: string; thenB: CobolStatement[]; elseB: CobolStatement[] }
  | { type: 'PERFORM'; n: number; body: CobolStatement[] }
  | { type: 'SIMPLE'; line: string };

export interface CompiledCobolProgram {
  name: string;
  vars: Record<string, CobolVar>;
  statements: CobolStatement[];
  source: string;
}

type Token =
  | { t: 'num'; v: number }
  | { t: 'id'; v: string }
  | { t: 'str'; v: string }
  | { t: 'op'; v: string };

function tokenize(s: string): Token[] {
  const o: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      o.push({ t: 'num', v: parseFloat(s.slice(i, j)) });
      i = j;
      continue;
    }
    if (/[A-Za-z]/.test(c)) {
      let j = i + 1;
      while (j < s.length && /[A-Za-z0-9-]/.test(s[j])) j++;
      o.push({ t: 'id', v: s.slice(i, j).toUpperCase() });
      i = j;
      continue;
    }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < s.length && s[j] !== c) j++;
      o.push({ t: 'str', v: s.slice(i + 1, j) });
      i = j + 1;
      continue;
    }
    if ('+-*/()'.includes(c)) {
      o.push({ t: 'op', v: c });
      i++;
      continue;
    }
    i++;
  }
  return o;
}

const tokCache = new Map<string, Token[]>();
function tokC(s: string): Token[] {
  let t = tokCache.get(s);
  if (!t) {
    t = tokenize(s);
    tokCache.set(s, t);
  }
  return t;
}

function evalExpr(tokens: Token[], vars: Record<string, CobolVar>): number {
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function expr(): number {
    let l = term();
    while (peek()?.t === 'op' && (peek().v === '+' || peek().v === '-')) {
      const op = next().v;
      const r = term();
      l = op === '+' ? l + r : l - r;
    }
    return l;
  }

  function term(): number {
    let l = factor();
    while (peek()?.t === 'op' && (peek().v === '*' || peek().v === '/')) {
      const op = next().v;
      const r = factor();
      l = op === '*' ? l * r : r !== 0 ? l / r : 0;
    }
    return l;
  }

  function factor(): number {
    const t = peek();
    if (!t) return 0;
    if (t.t === 'num') {
      next();
      return t.v;
    }
    if (t.t === 'id') {
      next();
      const v = vars[t.v];
      return v ? Number(v.value) || 0 : 0;
    }
    if (t.t === 'op' && t.v === '(') {
      next();
      const e = expr();
      if (peek()?.t === 'op' && peek().v === ')') next();
      return e;
    }
    if (t.t === 'op' && t.v === '-') {
      next();
      return -factor();
    }
    if (t.t === 'op' && t.v === '+') {
      next();
      return factor();
    }
    next();
    return 0;
  }

  const r = expr();
  return Number.isFinite(r) ? r : 0;
}

function evalCond(s: string, vars: Record<string, CobolVar>): boolean {
  const ors = s.split(/\s+OR\s+/i);
  if (ors.length > 1) return ors.some((p) => evalCond(p, vars));
  const ands = s.split(/\s+AND\s+/i);
  if (ands.length > 1) return ands.every((p) => evalCond(p, vars));
  const m = s.match(/^(.+?)\s*(<=|>=|<>|=|<|>)\s*(.+)$/);
  if (!m) return false;
  const l = evalExpr(tokC(m[1]), vars);
  const op = m[2];
  const r = evalExpr(tokC(m[3]), vars);
  if (op === '=') return Math.abs(l - r) < 1e-9;
  if (op === '<>') return Math.abs(l - r) >= 1e-9;
  if (op === '<') return l < r;
  if (op === '>') return l > r;
  if (op === '<=') return l <= r;
  if (op === '>=') return l >= r;
  return false;
}

function fmtCob(v: CobolVar): string {
  const val = Number(v.value) || 0;
  const d = Math.min(v.decimals || 2, 6);
  return val.toFixed(d);
}

function execSimple(line: string, vars: Record<string, CobolVar>, out: string[]): void {
  const u = line.toUpperCase();
  if (u.startsWith('DISPLAY ')) {
    const rest = line.slice(8).trim();
    const re = /"(?:[^"]*)"|'(?:[^']*)'|\S+/g;
    const toks = rest.match(re) || [];
    const vals = toks.map((t) => {
      if (t.startsWith('"') || t.startsWith("'")) return t.slice(1, -1);
      if (/^-?\d+(\.\d+)?$/.test(t)) return t;
      const vn = t.toUpperCase();
      if (vars[vn]) return fmtCob(vars[vn]);
      try {
        const r = evalExpr(tokC(t), vars);
        return r.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      } catch {
        return t;
      }
    });
    out.push(vals.join(' '));
    return;
  }
  if (u.startsWith('STOP RUN')) return;
  let m = line.match(/^COMPUTE\s+([A-Z0-9-]+)\s*=\s*(.+)$/i);
  if (m) {
    const n = m[1].toUpperCase();
    const r = evalExpr(tokC(m[2]), vars);
    if (vars[n]) vars[n].value = r;
    return;
  }
  m = line.match(/^MOVE\s+(.+?)\s+TO\s+([A-Z0-9-]+)$/i);
  if (m) {
    const n = m[2].toUpperCase();
    const r = evalExpr(tokC(m[1]), vars);
    if (vars[n]) vars[n].value = r;
    return;
  }
  m = line.match(/^ADD\s+(.+?)\s+TO\s+([A-Z0-9-]+)$/i);
  if (m) {
    const n = m[2].toUpperCase();
    const r = evalExpr(tokC(m[1]), vars);
    if (vars[n]) vars[n].value += r;
    return;
  }
  m = line.match(/^SUBTRACT\s+(.+?)\s+FROM\s+([A-Z0-9-]+)$/i);
  if (m) {
    const n = m[2].toUpperCase();
    const r = evalExpr(tokC(m[1]), vars);
    if (vars[n]) vars[n].value -= r;
    return;
  }
  m = line.match(/^MULTIPLY\s+(.+?)\s+BY\s+([A-Z0-9-]+)$/i);
  if (m) {
    const n = m[2].toUpperCase();
    const r = evalExpr(tokC(m[1]), vars);
    if (vars[n]) vars[n].value *= r;
    return;
  }
  m = line.match(/^DIVIDE\s+(.+?)\s+INTO\s+([A-Z0-9-]+)$/i);
  if (m) {
    const n = m[2].toUpperCase();
    const r = evalExpr(tokC(m[1]), vars);
    if (vars[n] && r !== 0) vars[n].value /= r;
    return;
  }
}

function execStmts(stmts: CobolStatement[], vars: Record<string, CobolVar>, out: string[]): void {
  for (const st of stmts) {
    if (st.type === 'IF') {
      const c = evalCond(st.cond, vars);
      execStmts(c ? st.thenB : st.elseB, vars, out);
    } else if (st.type === 'PERFORM') {
      for (let k = 0; k < st.n; k++) execStmts(st.body, vars, out);
    } else {
      execSimple(st.line, vars, out);
    }
  }
}

export function compileCobol(name: string, source: string): CompiledCobolProgram {
  const lines = source
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('*'));
  const vars: Record<string, CobolVar> = {};
  const proc: string[] = [];
  let sec: 'none' | 'id' | 'data' | 'ws' | 'proc' = 'none';

  for (const line of lines) {
    const u = line.toUpperCase();
    if (/^IDENTIFICATION\s+DIVISION/i.test(u)) {
      sec = 'id';
      continue;
    }
    if (/^DATA\s+DIVISION/i.test(u)) {
      sec = 'data';
      continue;
    }
    if (/^WORKING-STORAGE\s+SECTION/i.test(u)) {
      sec = 'ws';
      continue;
    }
    if (/^PROCEDURE\s+DIVISION/i.test(u)) {
      sec = 'proc';
      continue;
    }
    if (sec === 'ws') {
      const m = line.match(/^\d{2}\s+([A-Z0-9-]+)\s+PIC\s+([^\s.]+)(?:\s+VALUE\s+([+-]?\d+(?:\.\d+)?))?/i);
      if (m) {
        const n = m[1].toUpperCase();
        const pic = m[2].toUpperCase();
        const val = m[3] !== undefined ? parseFloat(m[3]) : 0;
        let dec = 0;
        const vi = pic.indexOf('V');
        if (vi >= 0) {
          const tail = pic.slice(vi + 1);
          const mm = tail.match(/9(?:\((\d+)\))?/g) || [];
          mm.forEach((x) => {
            const g = x.match(/\((\d+)\)/);
            dec += g ? parseInt(g[1], 10) : 1;
          });
        }
        vars[n] = { value: val, decimals: dec, pic };
      }
      continue;
    }
    if (sec === 'proc') proc.push(line);
  }

  let i = 0;
  const isStop = (u: string, ss: string[]) =>
    ss.some((s) => u === s || u.startsWith(s + ' ') || u.startsWith(s + '-') || u.startsWith(s + '.'));

  function block(ss: string[]): CobolStatement[] {
    const o: CobolStatement[] = [];
    while (i < proc.length) {
      const line = proc[i];
      const u = line.toUpperCase();
      if (isStop(u, ss)) break;
      if (u === 'IF' || u.startsWith('IF ')) {
        const cond = line.replace(/^IF\s+/i, '').trim();
        i++;
        const tb = block(['ELSE', 'END-IF']);
        let eb: CobolStatement[] = [];
        if (i < proc.length && proc[i].toUpperCase().startsWith('ELSE')) {
          i++;
          eb = block(['END-IF']);
        }
        if (i < proc.length && proc[i].toUpperCase().startsWith('END-IF')) i++;
        o.push({ type: 'IF', cond, thenB: tb, elseB: eb });
      } else if (/^PERFORM\s+\d+/i.test(line)) {
        const m = line.match(/^PERFORM\s+(\d+)/i);
        i++;
        const body = block(['END-PERFORM']);
        if (i < proc.length && proc[i].toUpperCase().startsWith('END-PERFORM')) i++;
        o.push({ type: 'PERFORM', n: parseInt(m?.[1] ?? '1', 10), body });
      } else {
        o.push({ type: 'SIMPLE', line });
        i++;
      }
    }
    return o;
  }

  return { name, vars, statements: block([]), source };
}

export const COBOL_DEFS: Record<string, string> = {
  'MORTAR-PRIO': `IDENTIFICATION DIVISION.
PROGRAM-ID. MORTAR-PRIO.
DATA DIVISION.
WORKING-STORAGE SECTION.
01 WS-RM     PIC 9(3)V999 VALUE 0.
01 WS-RV     PIC 9(3)V999 VALUE 0.
01 WS-RT     PIC 9(3)V999 VALUE 0.
01 WS-WAIT   PIC 9(5) VALUE 0.
01 WS-W1     PIC 9V999 VALUE 0.450.
01 WS-W2     PIC 9V999 VALUE 0.300.
01 WS-W3     PIC 9V999 VALUE 0.250.
01 WS-JITTER PIC 9V9999 VALUE 0.0100.
01 WS-PRIO   PIC 9(7)V999 VALUE 0.
PROCEDURE DIVISION.
    COMPUTE WS-PRIO = WS-W1 * WS-RM + WS-W2 * WS-RV + WS-W3 * WS-RT
    ADD WS-JITTER TO WS-PRIO
    IF WS-WAIT > 365
        MOVE 99999.000 TO WS-PRIO
    END-IF
    DISPLAY "PRIORITY: " WS-PRIO
    STOP RUN.`,
  'BENEFIT-CALC': `IDENTIFICATION DIVISION.
PROGRAM-ID. BENEFIT-CALC.
DATA DIVISION.
WORKING-STORAGE SECTION.
01 WS-AIME    PIC 9(7)V99 VALUE 2500.00.
01 WS-FACTOR  PIC 9V9999 VALUE 0.9000.
01 WS-PIA     PIC 9(7)V99 VALUE 0.
01 WS-BENEFIT PIC 9(7)V99 VALUE 0.
PROCEDURE DIVISION.
    COMPUTE WS-PIA = WS-AIME * WS-FACTOR
    IF WS-PIA > 1500
        COMPUTE WS-BENEFIT = WS-PIA * 0.85
    ELSE
        COMPUTE WS-BENEFIT = WS-PIA
    END-IF
    DISPLAY "AIME: " WS-AIME
    DISPLAY "PIA: " WS-PIA
    DISPLAY "BENEFIT: " WS-BENEFIT
    STOP RUN.`,
  'DYREO-ALLOC': `IDENTIFICATION DIVISION.
PROGRAM-ID. DYREO-ALLOC.
DATA DIVISION.
WORKING-STORAGE SECTION.
01 WS-CORPUS   PIC 9(14)V99 VALUE 1000000000.00.
01 WS-HOUSING  PIC 9(14)V99 VALUE 0.
01 WS-ENERGY   PIC 9(14)V99 VALUE 0.
01 WS-FIXED    PIC 9(14)V99 VALUE 0.
01 WS-LIQUID   PIC 9(14)V99 VALUE 0.
01 WS-NOI      PIC 9(14)V99 VALUE 0.
01 WS-SPEND    PIC 9(14)V99 VALUE 0.
01 WS-RESERVE  PIC 9(14)V99 VALUE 0.
01 WS-CIVIC    PIC 9(14)V99 VALUE 0.
01 WS-ACCESS   PIC 9(14)V99 VALUE 0.
01 WS-GOV      PIC 9(14)V99 VALUE 0.
PROCEDURE DIVISION.
    COMPUTE WS-HOUSING = WS-CORPUS * 0.45
    COMPUTE WS-ENERGY  = WS-CORPUS * 0.20
    COMPUTE WS-FIXED   = WS-CORPUS * 0.25
    COMPUTE WS-LIQUID  = WS-CORPUS * 0.10
    COMPUTE WS-NOI = WS-HOUSING * 0.075 + WS-ENERGY * 0.080 + WS-FIXED * 0.050 + WS-LIQUID * 0.0425
    COMPUTE WS-SPEND   = WS-CORPUS * 0.035
    COMPUTE WS-RESERVE = WS-SPEND * 0.60
    COMPUTE WS-CIVIC   = WS-SPEND * 0.25
    COMPUTE WS-ACCESS  = WS-SPEND * 0.10
    COMPUTE WS-GOV     = WS-SPEND * 0.05
    DISPLAY "CORPUS-PRINCIPAL: " WS-CORPUS
    DISPLAY "NOI: " WS-NOI
    DISPLAY "SPEND-CAP-3.5PCT: " WS-SPEND
    DISPLAY "RESERVE-60PCT: " WS-RESERVE
    DISPLAY "CIVIC-25PCT: " WS-CIVIC
    DISPLAY "ACCESS-10PCT: " WS-ACCESS
    DISPLAY "GOV-AUDIT-5PCT: " WS-GOV
    STOP RUN.`,
  'ACCRUAL-30-360': `IDENTIFICATION DIVISION.
PROGRAM-ID. ACCRUAL-30-360.
DATA DIVISION.
WORKING-STORAGE SECTION.
01 WS-PAR      PIC 9(14)V99 VALUE 350000000.00.
01 WS-COUPON   PIC 9V9999 VALUE 0.0663.
01 WS-DAYS     PIC 9(4) VALUE 142.
01 WS-ACCRUAL  PIC 9(14)V99 VALUE 0.
PROCEDURE DIVISION.
    COMPUTE WS-ACCRUAL = WS-PAR * WS-COUPON * WS-DAYS / 360
    DISPLAY "ACCRUED: " WS-ACCRUAL
    STOP RUN.`,
  'SETTLE-T2': `IDENTIFICATION DIVISION.
PROGRAM-ID. SETTLE-T2.
DATA DIVISION.
WORKING-STORAGE SECTION.
01 WS-NOTIONAL PIC 9(14)V99 VALUE 1000000.00.
01 WS-HAIRCUT  PIC 9V9999 VALUE 0.0200.
01 WS-MARGIN   PIC 9(14)V99 VALUE 0.
01 WS-SETTLED  PIC 9(14)V99 VALUE 0.
PROCEDURE DIVISION.
    COMPUTE WS-MARGIN = WS-NOTIONAL * WS-HAIRCUT
    COMPUTE WS-SETTLED = WS-NOTIONAL - WS-MARGIN
    DISPLAY "MARGIN: " WS-MARGIN
    DISPLAY "SETTLED: " WS-SETTLED
    STOP RUN.`,
  'BACKLOG-SWEEP': `IDENTIFICATION DIVISION.
PROGRAM-ID. BACKLOG-SWEEP.
DATA DIVISION.
WORKING-STORAGE SECTION.
01 WS-I     PIC 9(5) VALUE 0.
01 WS-SUM   PIC 9(12)V99 VALUE 0.
PROCEDURE DIVISION.
    MOVE 0 TO WS-I
    MOVE 0 TO WS-SUM
    PERFORM 10 TIMES
        ADD 1 TO WS-I
        ADD WS-I TO WS-SUM
    END-PERFORM
    DISPLAY "ITERATIONS: " WS-I
    DISPLAY "TRIANGULAR-SUM: " WS-SUM
    STOP RUN.`,
  'GENOMIC-SCORE': `IDENTIFICATION DIVISION.
PROGRAM-ID. GENOMIC-SCORE.
DATA DIVISION.
WORKING-STORAGE SECTION.
01 WS-COMT   PIC 9V999 VALUE 0.500.
01 WS-FKBP5  PIC 9V999 VALUE 0.750.
01 WS-DRD4   PIC 9V999 VALUE 0.400.
01 WS-SHANK3 PIC 9V999 VALUE 0.600.
01 WS-WCOMT  PIC 9V999 VALUE 0.250.
01 WS-WFKBP  PIC 9V999 VALUE 0.250.
01 WS-WDRD4  PIC 9V999 VALUE 0.200.
01 WS-WSHNK  PIC 9V999 VALUE 0.300.
01 WS-PRS    PIC 9V9999 VALUE 0.
PROCEDURE DIVISION.
    COMPUTE WS-PRS = WS-COMT * WS-WCOMT + WS-FKBP5 * WS-WFKBP + WS-DRD4 * WS-WDRD4 + WS-SHANK3 * WS-WSHNK
    DISPLAY "PRS: " WS-PRS
    STOP RUN.`,
};

export const COBOL_PROGRAMS: Record<string, CompiledCobolProgram> = Object.fromEntries(
  Object.entries(COBOL_DEFS).map(([k, v]) => [k, compileCobol(k, v)])
);

export function runCobol(name: string, inputs?: Record<string, number>) {
  const p = COBOL_PROGRAMS[name];
  if (!p) throw new Error(`Unknown COBOL program: ${name}`);
  const vars: Record<string, CobolVar> = {};
  for (const [k, v] of Object.entries(p.vars)) vars[k] = { ...v };
  if (inputs) {
    for (const [k, v] of Object.entries(inputs)) {
      if (vars[k]) vars[k].value = v;
    }
  }
  const output: string[] = [];
  execStmts(p.statements, vars, output);
  return { vars, output };
}

export function runCobolBatch<T extends Record<string, any>>(
  name: string,
  records: T[],
  map: Record<string, keyof T>
) {
  return records.map((rec) => {
    const inp: Record<string, number> = {};
    for (const [vn, f] of Object.entries(map)) {
      inp[vn] = Number(rec[f]) || 0;
    }
    return runCobol(name, inp);
  });
}

// EBCDIC CP037 Conversion
const A2E: Record<string, number> = {
  ' ': 0x40, '.': 0x4b, '<': 0x4c, '(': 0x4d, '+': 0x4e, '|': 0x4f, '&': 0x50, '!': 0x5a,
  '$': 0x5b, '*': 0x5c, ')': 0x5d, ';': 0x5e, '-': 0x60, '/': 0x61, ',': 0x6b, '%': 0x6c,
  '_': 0x6d, '>': 0x6e, '?': 0x6f, ':': 0x7a, '#': 0x7b, '@': 0x7c, '"': 0x7f, '=': 0x7e,
  a: 0x81, b: 0x82, c: 0x83, d: 0x84, e: 0x85, f: 0x86, g: 0x87, h: 0x88, i: 0x89,
  j: 0x91, k: 0x92, l: 0x93, m: 0x94, n: 0x95, o: 0x96, p: 0x97, q: 0x98, r: 0x99,
  s: 0xa2, t: 0xa3, u: 0xa4, v: 0xa5, w: 0xa6, x: 0xa7, y: 0xa8, z: 0xa9,
  A: 0xc1, B: 0xc2, C: 0xc3, D: 0xc4, E: 0xc5, F: 0xc6, G: 0xc7, H: 0xc8, I: 0xc9,
  J: 0xd1, K: 0xd2, L: 0xd3, M: 0xd4, N: 0xd5, O: 0xd6, P: 0xd7, Q: 0xd8, R: 0xd9,
  S: 0xe2, T: 0xe3, U: 0xe4, V: 0xe5, W: 0xe6, X: 0xe7, Y: 0xe8, Z: 0xe9,
  '0': 0xf0, '1': 0xf1, '2': 0xf2, '3': 0xf3, '4': 0xf4, '5': 0xf5, '6': 0xf6, '7': 0xf7,
  '8': 0xf8, '9': 0xf9, '{': 0xc0, '}': 0xd0, '~': 0xa1,
};

const E2A: Record<number, string> = Object.fromEntries(
  Object.entries(A2E).map(([k, v]) => [v, k])
);

export function asciiToEbcdicHex(text: string): string {
  return Array.from(text)
    .map((c) => (A2E[c] !== undefined ? A2E[c] : 0x40))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

export function ebcdicHexToAscii(hex: string): string {
  const bytes = hex
    .trim()
    .split(/\s+/)
    .map((x) => parseInt(x, 16))
    .filter((x) => !Number.isNaN(x));
  return bytes.map((b) => (E2A[b] !== undefined ? E2A[b] : '?')).join('');
}

export function encodeComp3(numVal: number, decimals: number, bytes: number): { hex: string; signNibble: string } {
  const neg = numVal < 0;
  let d = Math.abs(numVal).toFixed(decimals).replace('.', '');
  const cap = bytes * 2 - 1;
  d = d.padStart(cap, '0').slice(-cap);
  const nib: number[] = Array.from(d).map((c) => parseInt(c, 10));
  nib.push(neg ? 0xd : 0xc);
  let hex = '';
  for (let i = 0; i < nib.length; i += 2) {
    hex += nib[i].toString(16).toUpperCase() + nib[i + 1].toString(16).toUpperCase();
  }
  return { hex, signNibble: neg ? 'D' : 'C' };
}

export const COPYBOOKS = [
  {
    name: 'SSA-831 Record',
    body: `01  SSA-831-RECORD.
    05  SSA-831-CLAIM-ID        PIC X(12).
    05  SSA-831-SSN             PIC 9(9).
    05  SSA-831-CLAIMANT-NAME   PIC X(40).
    05  SSA-831-DOB             PIC 9(8).
    05  SSA-831-DOD             PIC 9(8).
    05  SSA-831-DISABILITY      PIC X(60).
    05  SSA-831-ONSET-DATE      PIC 9(8).
    05  SSA-831-STATUS          PIC X.
    05  SSA-831-PRIORITY        PIC 9(5)V999.
    05  SSA-831-PRS             PIC 9V999.`,
  },
  {
    name: 'MBR Master Beneficiary Record',
    body: `01  MBR-RECORD.
    05  MBR-SSN                 PIC 9(9).
    05  MBR-BIC                 PIC X(3).
    05  MBR-PIA                 PIC 9(7)V99.
    05  MBR-BENEFIT             PIC 9(7)V99.
    05  MBR-DOB                 PIC 9(8).
    05  MBR-ENTITLEMENT-DATE    PIC 9(8).
    05  MBR-TERMINATION-DATE    PIC 9(8).
    05  MBR-PAYMENT-STATUS      PIC X.
    05  MBR-LAST-PAYMENT        PIC 9(7)V99.`,
  },
  {
    name: 'DIB Disability Insurance Benefit',
    body: `01  DIB-RECORD.
    05  DIB-SSN                 PIC 9(9).
    05  DIB-CLAIM-ID            PIC X(12).
    05  DIB-ONSET               PIC 9(8).
    05  DIB-WAIT-DAYS           PIC 9(5).
    05  DIB-RM                  PIC 9(3)V999.
    05  DIB-RV                  PIC 9(3)V999.
    05  DIB-RT                  PIC 9(3)V999.
    05  DIB-PRIORITY            PIC 9(7)V999.
    05  DIB-STATUS              PIC X.`,
  },
  {
    name: 'PSDLEF Trust Corpus',
    body: `01  PSDLEF-CORPUS-RECORD.
    05  PSDLEF-CORPUS           PIC 9(14)V99.
    05  PSDLEF-HOUSING          PIC 9(14)V99.
    05  PSDLEF-ENERGY           PIC 9(14)V99.
    05  PSDLEF-FIXED            PIC 9(14)V99.
    05  PSDLEF-LIQUID           PIC 9(14)V99.
    05  PSDLEF-NOI              PIC 9(14)V99.
    05  PSDLEF-SPEND-CAP        PIC 9(14)V99.
    05  PSDLEF-SEROI            PIC 9V9999.`,
  },
];

export const JCL_STREAM = `//SSA001   JOB (ACCT),'MORTAR BATCH',CLASS=A,MSGCLASS=X,NOTIFY=&SYSUID
//STEP010  EXEC PGM=MORTAR-PRIO
//INPUT    DD DSN=SSA.CLAIMS.DIB,DISP=SHR
//OUTPUT   DD DSN=SSA.CLAIMS.PRIO,DISP=(NEW,CATLG,DELETE)
//STEP020  EXEC PGM=BENEFIT-CALC
//INPUT    DD DSN=SSA.CLAIMS.APPROVED,DISP=SHR
//OUTPUT   DD DSN=SSA.MBR.PAYMENTS,DISP=(NEW,CATLG,DELETE)
//STEP030  EXEC PGM=DYREO-ALLOC
//CORPUS   DD DSN=PSDLEF.TRUST.CORPUS,DISP=SHR
//STEP040  EXEC PGM=SETTLE-T2
//TRADES   DD DSN=EXCHANGE.TRADES.OPEN,DISP=SHR
//STEP050  EXEC PGM=ACCRUAL-30-360
//HOLDINGS DD DSN=EXCHANGE.POSITIONS,DISP=SHR
//STEP060  EXEC PGM=GENOMIC-SCORE
//GENO     DD DSN=SSA.GENO.PRS,DISP=SHR
//*
//* PSDLEF SOVEREIGN EXCHANGE — SSA LEGACY BACKBONE BATCH
//* EBCDIC CP037 · COMP-3 · VSAM KSDS · DB2 TABLESPACE
//*`;
