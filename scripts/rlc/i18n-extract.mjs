// RLC fork: surenka sąsajos tekstus (anglų k.) iš app/ ir components/ — žodyno (lib/rlc-i18n/lt.json) papildymui.
// Paleidimas: node scripts/rlc/i18n-extract.mjs [--missing]   → /tmp/rlc-i18n-strings.json
// --missing: tik tie, kurių dar nėra lib/rlc-i18n/lt.json.
// Parseris: @babel/parser (yra pnpm saugykloje kaip netiesioginė priklausomybė; čia tik kūrėjo įrankis, ne programos dalis).
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { createRequire } from "node:module";

const root = new URL("../../", import.meta.url).pathname;
const store = join(root, "node_modules/.pnpm");
const babelDir = readdirSync(store).filter((d) => d.startsWith("@babel+parser@")).sort().pop();
const { parse } = createRequire(join(store, babelDir, "node_modules/@babel/parser/package.json"))("@babel/parser");

const DIRS = ["app", "components", "hooks", "lib"];
const UI_ATTR = /^(placeholder|title|aria-label|aria-description|alt|label|description|hint|helper|tooltip|text|heading|subtitle|message|summary|caption|emptyText|emptyLabel|emptyTitle|emptyDescription|confirmLabel|cancelLabel|submitLabel|actionLabel|pendingLabel|successMessage|errorMessage|[a-z]+(Label|Text|Title|Description|Message|Hint|Placeholder|Tooltip))$/;
const UI_PROP = /^(label|title|description|placeholder|message|error|hint|helper|summary|tooltip|heading|subtitle|caption|empty|emptyText|cta|confirm|cancel|success|pending|reason|text|[a-z]+(Label|Text|Title|Description|Message|Hint))$/;
const UI_CALL = /^(toast(\.(success|error|info|warning|message|loading))?|confirm|alert|setError|setMessage|fail|actionError|err|throwUserError|userError)$/;

const files = [];
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (n === "node_modules" || n.startsWith(".")) continue;
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx|ts)$/.test(n) && !/\.(test|spec|d)\.tsx?$/.test(n)) files.push(p);
  }
};
for (const d of DIRS) if (existsSync(join(root, d))) walk(join(root, d));

const norm = (s) => s.replace(/\s+/g, " ").trim();
// Kalbos tekstas: bent viena raidė, ne kodas / klasė / kelias / identifikatorius.
const looksUi = (s) => {
  if (!/[A-Za-z]/.test(s) || s.length < 2 || s.length > 600) return false;
  if (/^[a-z0-9_\-./:#@$%=&?*+[\]{}()]+$/.test(s)) return false; // klasės, keliai, id
  if (/^(https?:|mailto:|\/|#|\.|@\/)/.test(s)) return false;
  if (/^[A-Z0-9_]+$/.test(s)) return false; // KONSTANTOS
  if (/\b(flex|grid|px-|py-|text-|bg-|border|rounded|items-|justify-|gap-|w-|h-|min-|max-|hover:|dark:|sm:|md:|lg:)/.test(s) && !/[.!?]$/.test(s)) return false;
  return /[A-Za-z]{2,}/.test(s);
};

const exact = new Map(); // tekstas → Set(failai)
const tmpl = new Map();
const add = (m, s, f) => { if (!m.has(s)) m.set(s, new Set()); m.get(s).add(f); };
const addStr = (s, f) => { s = norm(s); if (looksUi(s)) add(exact, s, f); };
const addTpl = (node, f) => {
  if (!node.expressions.length) return addStr(node.quasis.map((q) => q.value.cooked).join(""), f);
  let i = 0;
  const s = norm(node.quasis.map((q, k) => q.value.cooked + (k < node.expressions.length ? `{${i++}}` : "")).join(""));
  if (/[A-Za-z]{3,}/.test(s.replace(/\{\d+\}/g, "")) && !/^[a-z0-9_\-./:{} ]+$/.test(s)) add(tmpl, s, f);
};
const strOf = (n, f) => {
  if (!n) return;
  if (n.type === "StringLiteral") addStr(n.value, f);
  else if (n.type === "TemplateLiteral") addTpl(n, f);
  else if (n.type === "ConditionalExpression") { strOf(n.consequent, f); strOf(n.alternate, f); }
  else if (n.type === "LogicalExpression") { strOf(n.left, f); strOf(n.right, f); }
};
const calleeName = (c) => (c.type === "Identifier" ? c.name : c.type === "MemberExpression" && !c.computed ? `${calleeName(c.object)}.${c.property.name}` : "");

function visit(node, f, parent) {
  if (!node || typeof node.type !== "string") return;
  switch (node.type) {
    case "JSXText": addStr(node.value, f); break;
    case "JSXExpressionContainer":
      if (parent?.type === "JSXElement" || parent?.type === "JSXFragment") strOf(node.expression, f);
      break;
    case "JSXAttribute": {
      const name = node.name.type === "JSXIdentifier" ? node.name.name : "";
      if (UI_ATTR.test(name)) {
        if (node.value?.type === "StringLiteral") addStr(node.value.value, f);
        else if (node.value?.type === "JSXExpressionContainer") strOf(node.value.expression, f);
      }
      break;
    }
    case "ObjectProperty": {
      const k = node.key.type === "Identifier" ? node.key.name : node.key.type === "StringLiteral" ? node.key.value : "";
      if (UI_PROP.test(k)) strOf(node.value, f);
      break;
    }
    case "CallExpression": {
      if (UI_CALL.test(calleeName(node.callee))) node.arguments.slice(0, 2).forEach((a) => strOf(a, f));
      break;
    }
    case "NewExpression": {
      if (/Error$/.test(calleeName(node.callee))) strOf(node.arguments[0], f);
      break;
    }
  }
  for (const k of Object.keys(node)) {
    if (k === "loc" || k === "start" || k === "end" || k === "leadingComments" || k === "trailingComments") continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === "string" && visit(c, f, node));
    else if (v && typeof v.type === "string") visit(v, f, node);
  }
}

let failed = 0;
for (const p of files) {
  const f = relative(root, p);
  try {
    const ast = parse(readFileSync(p, "utf8"), { sourceType: "module", plugins: ["typescript", "jsx"], errorRecovery: true });
    visit(ast.program, f, null);
  } catch { failed++; }
}

const dictPath = join(root, "lib/rlc-i18n/lt.json");
const have = existsSync(dictPath) ? JSON.parse(readFileSync(dictPath, "utf8")) : { exact: {}, tmpl: [] };
const haveT = new Set((have.tmpl || []).map(([k]) => k));
const missing = process.argv.includes("--missing");
const out = {
  exact: [...exact].filter(([s]) => !missing || !(s in (have.exact || {}))).map(([s, fs]) => ({ s, files: [...fs].slice(0, 3) })),
  tmpl: [...tmpl].filter(([s]) => !missing || !haveT.has(s)).map(([s, fs]) => ({ s, files: [...fs].slice(0, 3) })),
};
writeFileSync("/tmp/rlc-i18n-strings.json", JSON.stringify(out, null, 1));
console.log(`failai ${files.length} (nepavyko ${failed}); tikslūs ${out.exact.length}; šablonai ${out.tmpl.length} → /tmp/rlc-i18n-strings.json`);
