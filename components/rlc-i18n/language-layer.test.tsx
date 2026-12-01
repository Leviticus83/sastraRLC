// @vitest-environment happy-dom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));
vi.mock("@/lib/rlc-i18n/lt.json", () => ({
  default: {
    exact: { Email: "El. paštas", Review: "Peržiūra" },
    tmpl: [
      ["{0} email thread needs review", "Peržiūros laukia el. pašto gijų: {0}"],
      ["{0} email threads need review", "Peržiūros laukia el. pašto gijų: {0}"],
    ],
  },
}));

import { LanguageLayer } from "./language-layer";

// RLC fork: JSX splits a sentence into several text nodes. Translating the pieces
// one by one produced half-Lithuanian sentences ("0 el. paštas threads need peržiūra").
function Count({ n }: { n: number }) {
  return (
    <p id="count">
      {n} email {n === 1 ? "thread needs" : "threads need"} review
    </p>
  );
}

let container: HTMLDivElement;
let root: Root;
const settle = () => act(() => new Promise((r) => setTimeout(r, 0)));
const text = (id: string) => container.querySelector(`#${id}`)!.textContent;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(async () => {
  await act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

it("translates a split sentence as a whole and again after React updates a piece", async () => {
  await act(() => root.render(<><LanguageLayer /><Count n={0} /></>));
  await settle();
  expect(text("count")).toBe("Peržiūros laukia el. pašto gijų: 0");

  await act(() => root.render(<><LanguageLayer /><Count n={1} /></>));
  await settle();
  expect(text("count")).toBe("Peržiūros laukia el. pašto gijų: 1");
});

it("keeps an untranslated sentence fully English instead of translating single words", async () => {
  await act(() =>
    root.render(
      <>
        <LanguageLayer />
        <p id="split">
          {2} email {"items"} review
        </p>
        <p id="mixed">
          email <b>later</b>
        </p>
        <p id="label">Email</p>
      </>,
    ),
  );
  await settle();
  expect(text("split")).toBe("2 email items review");
  expect(text("mixed")).toBe("email later");
  expect(text("label")).toBe("El. paštas");
});
