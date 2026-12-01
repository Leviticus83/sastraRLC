"use client";

/**
 * RLC fork: interface language switch (Lithuanian / English), next to the theme
 * toggle. The choice is stored in a cookie for this browser and the page is
 * reloaded so all text is rendered again in the chosen language.
 */
import * as React from "react";

import { Button } from "@/components/ui/button";
import { LANG_COOKIE, parseLang, type UiLang } from "@/lib/rlc-i18n/core";

const subscribe = () => () => {};
const readCookieLang = (): UiLang => {
  const m = new RegExp(`(?:^|;\\s*)${LANG_COOKIE}=([^;]*)`).exec(document.cookie);
  return parseLang(m ? decodeURIComponent(m[1]) : null);
};

export function LanguageToggle() {
  // The cookie only changes together with a page reload, so there is nothing to subscribe to.
  const lang = React.useSyncExternalStore<UiLang | null>(subscribe, readCookieLang, () => null);

  const next: UiLang = lang === "en" ? "lt" : "en";
  return (
    <Button
      variant="ghost"
      size="icon"
      translate="no"
      data-no-translate
      aria-label={lang === "en" ? "Kalba: lietuvių" : "Language: English"}
      title={lang === "en" ? "Perjungti į lietuvių kalbą" : "Switch to English"}
      className="text-xs font-semibold"
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365 * 5}; samesite=lax`;
        window.location.reload();
      }}
    >
      {lang === null ? "" : lang === "en" ? "LT" : "EN"}
    </Button>
  );
}
