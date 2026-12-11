/**
 * FFmpeg's expression language (libavutil/eval.c), the part our filters use, compiled to a JS function. The browser
 * preview runs the very expressions the export hands to FFmpeg (zooms, shakes, beat bumps, flashes), so the two move
 * the same way. Pure: no Node imports.
 *
 * Supported: numbers, PI/E/PHI, variables, + - * / ^ (power binds tightest; a leading minus applies after it, as in
 * FFmpeg), and the functions below. Pass the raw expression (no filter-graph quoting: `\,` is undone here).
 */

type Fn = (v: Record<string, number>) => number;

/** Quote an expression for a filter graph: wrap in single quotes and escape commas (tested on FFmpeg 9). */
export const quote = (e: string) => `'${e.replace(/,/g, "\\,")}'`;

const SUM_GROUP = 8;

/**
 * Terms added up so FFmpeg reads the sum however long it is. FFmpeg 9 counts each term of a flat sum as a level of
 * nesting and refuses an expression past about a hundred, with no reason given (the filter just fails to configure),
 * so the terms go in brackets of eight, those in brackets of eight, and so on: the same value, nested a few levels
 * deep. A term may carry its own sign ("-2*clip(t-1,0,0.5)"); the others are joined with "+". "0" when there are none.
 */
export function ffSum(terms: readonly string[]): string {
  if (!terms.length) return "0";
  const join = (list: readonly string[]) => list.map((t, i) => (i && !/^[+-]/.test(t) ? `+${t}` : t)).join("");
  let level = [...terms];
  while (level.length > SUM_GROUP) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += SUM_GROUP) next.push(`(${join(level.slice(i, i + SUM_GROUP))})`);
    level = next;
  }
  return join(level);
}

const FUNCS: Record<string, (...a: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  atan2: Math.atan2,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  log: Math.log,
  abs: Math.abs,
  sqrt: Math.sqrt,
  hypot: Math.hypot,
  pow: Math.pow,
  // FFmpeg rounds toward zero for trunc, and its floor/ceil/round are C's.
  trunc: Math.trunc,
  floor: Math.floor,
  ceil: Math.ceil,
  round: (x) => (x < 0 ? -Math.round(-x) : Math.round(x)),
  min: (a, b) => (a! < b! ? a! : b!),
  max: (a, b) => (a! > b! ? a! : b!),
  // FFmpeg floors (mod(-1,3) is 2).
  mod: (a, b) => a! - b! * Math.floor(a! / b!),
  clip: (x, lo, hi) => (x! < lo! ? lo! : x! > hi! ? hi! : x!),
  lt: (a, b) => (a! < b! ? 1 : 0),
  lte: (a, b) => (a! <= b! ? 1 : 0),
  gt: (a, b) => (a! > b! ? 1 : 0),
  gte: (a, b) => (a! >= b! ? 1 : 0),
  eq: (a, b) => (a === b ? 1 : 0),
  not: (a) => (a ? 0 : 1),
  between: (x, a, b) => (x! >= a! && x! <= b! ? 1 : 0),
  squish: (x) => 1 / (1 + Math.exp(4 * x!)),
  gauss: (x) => Math.exp((-x! * x!) / 2) / Math.sqrt(2 * Math.PI),
  sgn: (x) => Math.sign(x!),
};
const CONSTS: Record<string, number> = { PI: Math.PI, E: Math.E, PHI: (1 + Math.sqrt(5)) / 2 };

class Parser {
  private i = 0;
  constructor(private readonly s: string) {}

  parse(): Fn {
    const f = this.sum();
    this.skip();
    if (this.i < this.s.length) throw new Error(`unexpected "${this.s.slice(this.i, this.i + 12)}" in expression`);
    return f;
  }

  private skip() {
    while (this.i < this.s.length && /\s/.test(this.s[this.i]!)) this.i++;
  }

  private peek() {
    this.skip();
    return this.s[this.i];
  }

  private sum(): Fn {
    let left = this.term();
    for (;;) {
      const c = this.peek();
      if (c !== "+" && c !== "-") return left;
      this.i++;
      const l = left;
      const r = this.term();
      left = c === "+" ? (v) => l(v) + r(v) : (v) => l(v) - r(v);
    }
  }

  private term(): Fn {
    let left = this.factor();
    for (;;) {
      const c = this.peek();
      if (c !== "*" && c !== "/") return left;
      this.i++;
      const l = left;
      const r = this.factor();
      left = c === "*" ? (v) => l(v) * r(v) : (v) => l(v) / r(v);
    }
  }

  /** A signed power: the sign applies to the whole power (-2^2 is -4), as FFmpeg reads it. */
  private factor(): Fn {
    const c = this.peek();
    const sign = c === "-" ? -1 : 1;
    if (c === "-" || c === "+") this.i++;
    let base = this.primary();
    // Left to right (a^b^c is (a^b)^c); an exponent may carry its own sign.
    while (this.peek() === "^") {
      this.i++;
      const c2 = this.peek();
      const neg = c2 === "-";
      if (c2 === "-" || c2 === "+") this.i++;
      const b = base;
      const e = this.primary();
      base = neg ? (v) => Math.pow(b(v), -e(v)) : (v) => Math.pow(b(v), e(v));
    }
    if (sign < 0) {
      const b = base;
      return (v) => -b(v);
    }
    return base;
  }

  private primary(): Fn {
    const c = this.peek();
    if (c === "(") {
      this.i++;
      const f = this.sum();
      this.expect(")");
      return f;
    }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(this.s.slice(this.i));
    if (num) {
      this.i += num[0].length;
      const k = Number(num[0]);
      return () => k;
    }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(this.s.slice(this.i));
    if (!id) throw new Error(`can't read "${this.s.slice(this.i, this.i + 12)}" in expression`);
    this.i += id[0].length;
    const name = id[0];
    if (this.peek() === "(") {
      this.i++;
      const args: Fn[] = [];
      if (this.peek() !== ")") {
        args.push(this.sum());
        while (this.peek() === ",") {
          this.i++;
          args.push(this.sum());
        }
      }
      this.expect(")");
      if (name === "if" || name === "ifnot") {
        const [c0, a = () => 0, b = () => 0] = args;
        if (!c0) throw new Error(`${name}() needs a condition`);
        return name === "if" ? (v) => (c0(v) ? a(v) : b(v)) : (v) => (c0(v) ? b(v) : a(v));
      }
      const fn = FUNCS[name];
      if (!fn) throw new Error(`unknown function ${name}()`);
      return (v) => fn(...args.map((a) => a(v)));
    }
    if (name in CONSTS) {
      const k = CONSTS[name]!;
      return () => k;
    }
    return (v) => {
      const x = v[name];
      if (x === undefined) throw new Error(`no value for ${name}`);
      return x;
    };
  }

  private expect(ch: string) {
    if (this.peek() !== ch) throw new Error(`expected "${ch}" in expression`);
    this.i++;
  }
}

const compiled = new Map<string, Fn>();

/** Compile an expression once (cached), then call it with its variables, e.g. ffExpr("1+0.2*t")({ t: 0.5 }). */
export function ffExpr(expression: string): Fn {
  // Quoted filter-graph form: strip the quotes and unescape commas.
  const raw = expression.replace(/^'(.*)'$/s, "$1").replace(/\\,/g, ",");
  let f = compiled.get(raw);
  if (!f) {
    f = new Parser(raw).parse();
    compiled.set(raw, f);
  }
  return f;
}
