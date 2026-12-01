"use client";

/**
 * RLC fork: applies the Lithuanian interface dictionary to rendered text.
 *
 * Sastra's components stay untouched: after React has hydrated an element, its
 * UI text nodes and a few attributes (title, placeholder, aria-label, alt) are
 * translated in place; a MutationObserver handles later renders. Elements that
 * React has not hydrated yet are left alone (changing them would cause a
 * hydration mismatch) and picked up by the next rescan.
 *
 * User content is not translated: editors ([contenteditable]), form fields,
 * code, and anything marked translate="no" or [data-no-translate] are skipped;
 * elsewhere only exact dictionary matches change.
 */
import { useEffect } from "react";
import { usePathname } from "next/navigation";

import dict from "@/lib/rlc-i18n/lt.json";
import { LANG_COOKIE, makeTranslator, parseLang, type Dictionary, type Translator } from "@/lib/rlc-i18n/core";
import { PENDING_CLASS as PENDING } from "@/lib/rlc-i18n/head";

const SKIP =
  '[contenteditable]:not([contenteditable="false"]),textarea,input,select,script,style,code,pre,kbd,[translate="no"],[data-no-translate],.ProseMirror';
const ATTRS = ["title", "placeholder", "aria-label", "alt"] as const;

let tr: Translator | null = null;
let observer: MutationObserver | null = null;
/** Value this layer last wrote into (or checked in) a text node. */
const doneText = new WeakMap<Text, string>();
/** English text React last rendered into that node, so it can be translated again. */
const origText = new WeakMap<Text, string>();
const doneAttr = new WeakMap<Element, Record<string, string>>();
const hydrated = new WeakSet<Element>();

function readLang() {
  const m = new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=([^;]*)`).exec(document.cookie);
  return parseLang(m ? decodeURIComponent(m[1]) : null);
}

// React stores its fiber on hydrated host elements under "__reactFiber$<id>".
function isHydrated(el: Element | null): boolean {
  if (!el) return false;
  if (hydrated.has(el)) return true;
  for (const k in el) {
    if (k.startsWith("__reactFiber$")) {
      hydrated.add(el);
      return true;
    }
  }
  return false;
}

const skipped = (el: Element | null) => !el || !!el.closest(SKIP);

// The English source of a text node: React's last value, even if we replaced it.
function srcOf(n: Text): string {
  const v = n.nodeValue ?? "";
  const o = origText.get(n);
  return o !== undefined && doneText.get(n) === v ? o : v;
}

function setText(n: Text, src: string, value: string) {
  if (n.nodeValue !== value) n.nodeValue = value;
  doneText.set(n, value);
  origText.set(n, src);
}

const hasText = (el: Element) => /\S/.test(el.textContent ?? "");

/**
 * A sentence that JSX split into several text nodes, e.g.
 * `{count} email {count === 1 ? "thread needs" : "threads need"} review` →
 * "3" · " email " · "threads need" · " review". Only when the element holds
 * nothing but text, comments (React's SSR separators) and text-less elements
 * (icons). Returns null for single text nodes and for mixed markup.
 */
function sentenceOf(p: Element): Text[] | null {
  const nodes: Text[] = [];
  let filled = 0;
  for (const c of Array.from(p.childNodes)) {
    if (c.nodeType === Node.TEXT_NODE) {
      nodes.push(c as Text);
      if (/\S/.test(srcOf(c as Text))) filled++;
    } else if (c.nodeType === Node.COMMENT_NODE) continue;
    else if (c.nodeType === Node.ELEMENT_NODE && !hasText(c as Element)) continue;
    else return null;
  }
  return filled >= 2 ? nodes : null;
}

// Translate the whole sentence, or leave every piece English — never a mix.
function trSentence(nodes: Text[]) {
  const src = nodes.map(srcOf);
  const whole = src.join("");
  const x = /\p{L}/u.test(whole) ? tr!(whole) : whole;
  if (x === whole) nodes.forEach((n, i) => setText(n, src[i], src[i]));
  else nodes.forEach((n, i) => setText(n, src[i], i === 0 ? x : ""));
}

// Other text with letters next to this node (inside sibling elements): it is part of a longer sentence.
function isFragment(n: Text): boolean {
  for (const c of Array.from(n.parentNode?.childNodes ?? [])) {
    if (c === n) continue;
    if (c.nodeType === Node.TEXT_NODE ? /\p{L}/u.test(srcOf(c as Text)) : c.nodeType === Node.ELEMENT_NODE && /\p{L}/u.test((c as Element).textContent ?? ""))
      return true;
  }
  return false;
}

function trText(n: Text, force = false) {
  const v = n.nodeValue;
  if (!tr || (!force && doneText.get(n) === v)) return;
  // Pieces without letters ("3", " ") only matter as part of a split sentence.
  if (!v ? !origText.has(n) : !/\p{L}/u.test(v) && !n.previousSibling && !n.nextSibling) return;
  const p = n.parentElement;
  if (!p || !isHydrated(p) || skipped(p)) return;
  const sentence = sentenceOf(p);
  if (sentence) return trSentence(sentence);
  const src = srcOf(n);
  if (!/\p{L}/u.test(src)) {
    if (src !== v) setText(n, src, src);
    return;
  }
  setText(n, src, tr(src, isFragment(n)));
}

// Children were removed: a split sentence may have changed shape, so redo its text.
function retext(p: Node) {
  if (p.nodeType !== Node.ELEMENT_NODE) return;
  for (const c of Array.from(p.childNodes)) if (c.nodeType === Node.TEXT_NODE) trText(c as Text, true);
}

function trAttr(el: Element, a: string) {
  const v = el.getAttribute(a);
  if (!v || !tr) return;
  const d = doneAttr.get(el);
  if (d && d[a] === v) return;
  const x = tr(v);
  if (x !== v) {
    el.setAttribute(a, x);
    const rec = d ?? {};
    rec[a] = x;
    if (!d) doneAttr.set(el, rec);
  }
}

function trAttrs(el: Element) {
  if (!isHydrated(el)) return;
  // Placeholders and labels of form fields are UI text even though the field value is not.
  for (const a of ATTRS) if (el.hasAttribute(a)) trAttr(el, a);
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return trText(root as Text);
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const rootEl = root as Element;
  trAttrs(rootEl);
  if (rootEl.matches(SKIP)) return;
  const w = document.createTreeWalker(rootEl, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      if (n.nodeType === Node.ELEMENT_NODE) {
        const el = n as Element;
        trAttrs(el);
        return el.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  let n: Node | null;
  while ((n = w.nextNode())) if (n.nodeType === Node.TEXT_NODE) trText(n as Text);
}

function translateTitle() {
  if (!tr) return;
  const x = tr(document.title);
  if (x !== document.title) document.title = x;
}

function start() {
  if (tr) return;
  tr = makeTranslator(dict as unknown as Dictionary);
  document.documentElement.lang = "lt";
  walk(document.body);
  translateTitle();
  observer = new MutationObserver((list) => {
    for (const m of list) {
      try {
        if (m.type === "childList") {
          m.addedNodes.forEach(walk);
          if (m.removedNodes.length) retext(m.target);
        }
        else if (m.type === "characterData") trText(m.target as Text);
        else if (m.type === "attributes" && m.attributeName) trAttr(m.target as Element, m.attributeName);
      } catch {
        /* never break the page because of a translation */
      }
    }
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: [...ATTRS],
  });
  const ti = document.querySelector("title");
  if (ti) new MutationObserver(translateTitle).observe(ti, { childList: true, characterData: true, subtree: true });
}

// Streaming/Suspense parts hydrate later without DOM mutations: rescan a few times.
function rescanSoon() {
  for (const ms of [50, 300, 1000, 2500, 6000]) window.setTimeout(() => tr && walk(document.body), ms);
}

export function LanguageLayer() {
  const pathname = usePathname();

  useEffect(() => {
    const html = document.documentElement;
    if (readLang() === "en") {
      html.classList.remove(PENDING);
      return;
    }
    start();
    rescanSoon();
    // Reveal the page after the first pass (the inline head script also reveals it after 1.5 s).
    window.setTimeout(() => html.classList.remove(PENDING), 60);
  }, []);

  useEffect(() => {
    if (tr) rescanSoon();
  }, [pathname]);

  return null;
}
