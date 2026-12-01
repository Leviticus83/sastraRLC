/**
 * RLC fork: interface translation layer (English → Lithuanian) without touching
 * Sastra's components. A dictionary of exact UI strings plus `{0}` templates is
 * applied to rendered text in the browser (see components/rlc-i18n). Pure
 * functions only — no DOM, no window — so they can be unit tested.
 *
 * Ported from RLC Vertimai `public/i18n-core.js` (LT → EN there).
 */

export type Dictionary = {
  exact: Record<string, string>;
  /** [English template, Lithuanian template]; placeholders `{0}`, `{1}`… */
  tmpl: Array<[string, string]>;
};

/**
 * `fragment`: the text is one piece of a longer sentence (other text sits next to
 * it in the same element). Then the other-first-letter-case fallback is off, so a
 * lone lowercase word like "email" inside "3 email threads" is not turned into
 * the "Email" label translation.
 */
export type Translator = (s: string, fragment?: boolean) => string;

const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const norm = (s: string) => s.replace(/[\s ]+/g, " ").trim();

type Tmpl = {
  re: RegExp;
  order: string[];
  raw: boolean[];
  v: string;
  lit: string;
  litLen: number;
  needDigit: boolean;
};

export function makeTranslator(dict: Dictionary): Translator {
  const exact = new Map<string, string>();
  for (const [k, v] of Object.entries(dict.exact || {})) if (v) exact.set(norm(k), v);

  const tmpl: Tmpl[] = [];
  for (const [k, v] of dict.tmpl || []) {
    if (!v) continue;
    const key = norm(k);
    const parts = key.split(/(\{\d+\})/);
    const lits = parts.filter((p) => p && !/^\{\d+\}$/.test(p));
    // Templates without any letters ("{0}: {1}") would match anything — skip.
    if (!lits.some((p) => /\p{L}/u.test(p))) continue;
    const order: string[] = [];
    const raw: boolean[] = [];
    // Templates whose only word is "of" ("{0} of {1}") are meant for numbers.
    const needDigit = ["of", "/"].includes(lits.join("").replace(/[^\p{L}/]/gu, "").toLowerCase());
    let re = "^";
    parts.forEach((p, i) => {
      if (!p) return;
      if (/^\{\d+\}$/.test(p)) {
        order.push(p);
        // Quoted placeholder ("{0}") — a name or user text: not translated.
        raw.push(/["“'‘]$/.test(parts[i - 1] || "") && /^["”'’]/.test(parts[i + 1] || ""));
        re += /\S$/.test(parts[i - 1] || "") ? "(.*?)" : "(.+?)";
      } else re += escRe(p);
    });
    const lit = lits.reduce((a, b) => (b.length > a.length ? b : a), "");
    tmpl.push({ re: new RegExp(re + "$", "s"), order, raw, v, lit, litLen: lits.join("").length, needDigit });
  }

  const cache = new Map<string, string>();
  const fragCache = new Map<string, string>();
  let caseVariant = true;

  function viaTemplates(t: string, depth: number): string | null {
    let best: { x: Tmpl; m: RegExpExecArray } | null = null;
    for (const x of tmpl) {
      if (x.lit && !t.includes(x.lit)) continue;
      const m = x.re.exec(t);
      if (!m) continue;
      if (x.needDigit && m.slice(1).some((c) => !/\d/.test(c))) continue;
      // A short literal must not swallow a long sentence.
      const cap = x.litLen < 10 ? 40 : 160;
      if (m.slice(1).some((c) => c.length > cap)) continue;
      if (!best || x.litLen > best.x.litLen) best = { x, m };
    }
    if (!best) return null;
    const { x, m } = best;
    let out = x.v;
    x.order.forEach((ph, i) => {
      const val = m[i + 1];
      out = out.split(ph).join(x.raw[i] || depth >= 3 ? val : core(val, depth + 1));
    });
    return out;
  }

  function core(s: string, depth = 0): string {
    const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(s)!;
    const lead = m[1];
    const t = norm(m[2]);
    const trail = m[3];
    if (!t || !/\p{L}/u.test(t)) return s;
    let r = exact.get(t) ?? null;
    if (r == null && caseVariant) {
      // Other first-letter case ("save draft" ↔ "Save draft").
      const f = t[0];
      const alt = f === f.toLowerCase() ? f.toUpperCase() + t.slice(1) : f.toLowerCase() + t.slice(1);
      const x = alt !== t ? exact.get(alt) : undefined;
      if (x) r = (f === f.toLowerCase() ? x[0].toLowerCase() : x[0].toUpperCase()) + x.slice(1);
    }
    // Leading symbols (✓, +, ←, •…): exact text without them first, then templates.
    const a = r == null ? /^([^\p{L}\p{N}"“(]+)(.+)$/u.exec(t) : null;
    if (a) {
      const x = exact.get(a[2]);
      if (x != null) r = a[1] + x;
    }
    if (r == null) r = viaTemplates(t, depth);
    if (r == null && a) {
      const x = viaTemplates(a[2], depth);
      if (x != null) r = a[1] + x;
    }
    if (r == null) {
      // Trailing punctuation ("Due date:" / "Saving…").
      const b = /^(.+?)([\s:.…!?)·]+)$/u.exec(t);
      if (b) {
        const x = exact.get(b[1]) ?? viaTemplates(b[1], depth);
        if (x != null) r = x + b[2];
      }
    }
    if (r == null && t.includes(" · ")) {
      const parts = t.split(" · ");
      const tr = parts.map((p) => core(p, depth + 1));
      if (tr.some((x, i) => x !== parts[i])) r = tr.join(" · ");
    }
    if (r == null) return s;
    return lead + r + trail;
  }

  return function translate(s: string, fragment = false): string {
    if (typeof s !== "string" || !s) return s;
    const c = fragment ? fragCache : cache;
    let r = c.get(s);
    if (r === undefined) {
      caseVariant = !fragment;
      try {
        r = core(s);
      } finally {
        caseVariant = true;
      }
      if (c.size > 20000) c.clear();
      c.set(s, r);
    }
    return r;
  };
}

/** Cookie that stores the interface language. Anything but "en" means Lithuanian. */
export const LANG_COOKIE = "sastra_lang";
export type UiLang = "lt" | "en";
export const parseLang = (v: string | null | undefined): UiLang => (v === "en" ? "en" : "lt");
