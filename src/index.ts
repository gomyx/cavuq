// cavuq: alias depth
// Measures how deeply YAML aliases chain (an alias whose anchor itself uses aliases).
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const VERSION = "0.3.6";
export const MAX_DEPTH = 3;

export type Status = "pass" | "note" | "repair";
export interface Finding { document: number; status: Status; text: string; depth: number; fixed: string }

const indentOf = (l: string) => l.length - l.trimStart().length;
function codeOf(l: string): string {
  return l.replace(/"(?:[^"\\]|\\.)*"|'[^']*'/g, '""').replace(/(^|\s)#.*$/, "");
}

/** Split a stream on `---` separator lines, dropping empty documents. */
export function splitDocs(text: string): string[] {
  const docs: string[] = [];
  let cur: string[] = [];
  for (const l of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    if (/^---(\s|$)/.test(l)) { docs.push(cur.join("\n")); cur = []; const rest = l.slice(3).trim(); if (rest) cur.push(rest); }
    else cur.push(l);
  }
  docs.push(cur.join("\n"));
  return docs.filter((d) => d.split("\n").some((l) => l.trim() && !l.trim().startsWith("#")));
}

/** Longest alias chain in a document, and whether any alias has no anchor. */
export function aliasDepth(doc: string): { depth: number; undefinedAlias: boolean } {
  const lines = doc.split("\n").map(codeOf);
  const uses = new Map<string, Set<string>>();
  const used: string[] = [];
  let bad = false;
  lines.forEach((l, i) => {
    for (const m of l.matchAll(/&([\w-]+)/g)) {
      const set = uses.get(m[1]) ?? new Set<string>();
      uses.set(m[1], set);
      for (const a of l.slice(m.index! + m[0].length).matchAll(/\*([\w-]+)/g)) set.add(a[1]);
      for (let j = i + 1; j < lines.length && (!lines[j].trim() || indentOf(lines[j]) > indentOf(l)); j++) {
        for (const a of lines[j].matchAll(/\*([\w-]+)/g)) set.add(a[1]);
      }
    }
    for (const a of l.matchAll(/\*([\w-]+)/g)) used.push(a[1]);
  });
  const memo = new Map<string, number>();
  const depth = (n: string, stack: string[]): number => {
    if (!uses.has(n)) { bad = true; return 1; }
    if (stack.includes(n)) { bad = true; return 1; }
    if (memo.has(n)) return memo.get(n)!;
    const d = 1 + Math.max(0, ...[...uses.get(n)!].map((c) => depth(c, [...stack, n])));
    memo.set(n, d);
    return d;
  };
  return { depth: Math.max(0, ...used.map((n) => depth(n, []))), undefinedAlias: bad };
}

export function analyze(text: string, limit = Infinity, failFast = false): Finding[] {
  const out: Finding[] = [];
  for (const doc of splitDocs(text)) {
    if (out.length >= limit) break;
    const { depth, undefinedAlias } = aliasDepth(doc);
    const tabs = /^\t+/m.test(doc);
    const status: Status = depth > MAX_DEPTH || undefinedAlias ? "note" : tabs ? "repair" : "pass";
    const first = doc.split("\n").find((l) => l.trim() && !l.trim().startsWith("#")) ?? "";
    out.push({ document: out.length + 1, status, text: first.trim(), depth, fixed: doc.replace(/\n+$/, "").replace(/^\t+/gm, (t) => "  ".repeat(t.length)) });
    if (failFast && status !== "pass") break;
  }
  return out;
}

export function run(argv: string[]): number {
  let stdin = false, failFast = false, write = false, limit = Infinity;
  const paths: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "-") stdin = true;
    else if (a === "--fail-fast") failFast = true;
    else if (a === "--write") write = true;
    else if (a === "--limit") {
      limit = Number(argv[++i]);
      if (!Number.isInteger(limit) || limit < 1) { console.error("cavuq: --limit needs a positive integer"); return 2; }
    } else if (a.startsWith("--")) { console.error("cavuq: unknown flag " + a); return 2; }
    else paths.push(a);
  }
  if (!stdin && paths.length !== 1) { console.error("usage: cavuq [--limit N] [--fail-fast] [--write] FILE|-"); return 2; }
  let text: string;
  try { text = readFileSync(stdin ? 0 : paths[0], "utf8"); }
  catch (e) { console.error("cavuq: cannot read input: " + (e as Error).message); return 2; }
  const found = analyze(text, limit, failFast);
  for (const f of found) console.log(`cavuq [${f.status}] document #${f.document}: ${f.text.slice(0, 70)} (depth ${f.depth})`);
  if (write && !stdin) writeFileSync(paths[0] + ".fixed", found.map((f) => f.fixed).join("\n---\n") + "\n");
  return found.some((f) => f.status !== "pass") ? 1 : 0;
}

export function selfTest(): void {
  const eq = (a: unknown, b: unknown) => { if (a !== b) throw new Error(`expected ${String(b)}, got ${String(a)}`); };
  eq(aliasDepth("a: 1\n").depth, 0);
  eq(aliasDepth("a: &x 1\nb: *x\n").depth, 1);
  eq(aliasDepth("a: &x\n  k: 1\nb: &y\n  <<: *x\nc: *y\n").depth, 2);
  eq(aliasDepth("b: *nope\n").undefinedAlias, true);
  eq(aliasDepth("a: '*x # &y'\n").depth, 0);
  eq(splitDocs("---\na: 1\n---\n# only a comment\n---\nb: 2\n").length, 2);
  eq(analyze("a:\n\tb: 1\n")[0].status, "repair");
  eq(analyze("a:\n\tb: 1\n")[0].fixed, "a:\n  b: 1");
  const deep = "a: &a 1\nb: &b [*a]\nc: &c [*b]\nd: &d [*c]\ne: [*d]\n";
  eq(analyze(deep)[0].status, "note");
  eq(analyze("a: 1\n---\nb: 2\n---\nc: 3\n", 2).length, 2);
  eq(run([]), 2);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  if (process.argv.includes("--self-test")) { selfTest(); console.log("self-test ok"); process.exit(0); }
  process.exit(run(process.argv.slice(2)));
}
