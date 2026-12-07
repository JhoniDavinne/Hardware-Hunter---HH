import { afterEach, describe, expect, it } from "vitest";
import { openDatabase, setDbForTests } from "../database/connection.ts";
import { tagFromInput } from "../ranking/tagRules.ts";
import { clearTagRuleCache, createTagRule, deleteTagRule, listTagRules } from "./tagRules.ts";

afterEach(() => {
  clearTagRuleCache();
});

describe("tagFromInput", () => {
  it("grava a tag em maiúsculas e usa o texto como palavra-chave", () => {
    expect(tagFromInput("  rtx 4060  ")).toEqual({ tag: "RTX-4060", keywords: ["rtx 4060"] });
    expect(tagFromInput("   ")).toBeNull();
  });
});

describe("tag rules", () => {
  it("começa com as tags padrão e aceita incluir e excluir", () => {
    setDbForTests(openDatabase(":memory:"));
    clearTagRuleCache();
    const initial = listTagRules();
    expect(initial.some((rule) => rule.tag === "GPU")).toBe(true);

    const created = createTagRule("fonte 650w");
    expect(created).toEqual({ ok: true, rule: { tag: "FONTE-650W", keywords: ["fonte 650w"] } });
    expect(listTagRules().some((rule) => rule.tag === "FONTE-650W")).toBe(true);
    expect(createTagRule("fonte 650w")).toMatchObject({ ok: false, status: 409 });

    expect(deleteTagRule("GPU")).toBe(true);
    expect(listTagRules().some((rule) => rule.tag === "GPU")).toBe(false);
    expect(deleteTagRule("GPU")).toBe(false);
  });
});
