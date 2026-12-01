/**
 * RLC fork: inline <head> script and style for the Lithuanian interface.
 * Hides the page briefly until the first translation pass so English text does
 * not flash; the script always reveals it again after 1.5 s.
 * Kept in a plain module (not "use client") so the root layout can inline them.
 */
import { LANG_COOKIE } from "@/lib/rlc-i18n/core";

export const PENDING_CLASS = "rlc-i18n-pending";

export const languageHeadScript = `(function(){try{var m=/(?:^|;\\s*)${LANG_COOKIE}=([^;]*)/.exec(document.cookie);if(!m||decodeURIComponent(m[1])!=='en'){var h=document.documentElement;h.classList.add('${PENDING_CLASS}');h.lang='lt';setTimeout(function(){h.classList.remove('${PENDING_CLASS}')},1500);}}catch(e){}})();`;

export const languageHeadStyle = `html.${PENDING_CLASS} body{opacity:0}`;
