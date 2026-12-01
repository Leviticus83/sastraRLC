import { describe, expect, it } from "vitest";

import { makeTranslator, parseLang } from "./core";

// RLC fork: the Lithuanian layer rewrites rendered text in place, so a wrong match
// would silently change what people see (including their own content).
const tr = makeTranslator({
  exact: { "Save draft": "Išsaugoti juodraštį", Tasks: "Užduotys", "Due date": "Terminas" },
  tmpl: [
    ["{0} of {1}", "{0} iš {1}"],
    ["{0} tasks overdue", "Vėluojančių užduočių: {0}"],
    ['Delete "{0}"?', "Ištrinti „{0}“?"],
  ],
});

describe("rlc-i18n translator", () => {
  it("translates exact UI strings, keeping surrounding whitespace, case variants and trailing punctuation", () => {
    expect(tr("  Save draft ")).toBe("  Išsaugoti juodraštį ");
    expect(tr("save draft")).toBe("išsaugoti juodraštį");
    expect(tr("Due date:")).toBe("Terminas:");
    // A piece of a longer sentence gets no case variant ("tasks" ≠ the "Tasks" label).
    expect(tr("tasks", true)).toBe("tasks");
    expect(tr("Tasks", true)).toBe("Užduotys");
  });

  it("fills templates and translates the captured parts", () => {
    expect(tr("3 tasks overdue")).toBe("Vėluojančių užduočių: 3");
    expect(tr("2 of 5")).toBe("2 iš 5");
  });

  it("leaves user text alone: unknown text, quoted names and non-numeric 'of' phrases", () => {
    expect(tr("Chapter One. What Is Providence?")).toBe("Chapter One. What Is Providence?");
    expect(tr('Delete "Tasks"?')).toBe("Ištrinti „Tasks“?");
    expect(tr("The Doctrine of Grace")).toBe("The Doctrine of Grace");
  });

  it("treats only an explicit 'en' cookie as English", () => {
    expect(parseLang("en")).toBe("en");
    expect(parseLang(null)).toBe("lt");
    expect(parseLang("de")).toBe("lt");
  });
});
