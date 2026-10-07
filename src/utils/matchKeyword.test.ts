import { describe, expect, it } from "vitest";
import { textContainsKeyword } from "./matchKeyword";

describe("textContainsKeyword", () => {
  it("compara frases sem acento e com hífen", () => {
    expect(textContainsKeyword("Placa-Mãe B550 NÃO LIGA", "placa mãe")).toBe(true);
    expect(textContainsKeyword("Placa-Mãe B550 NÃO LIGA", "não liga")).toBe(true);
  });

  it("aceita modelo colado ou com sufixo de letra", () => {
    expect(textContainsKeyword("RTX3060", "rtx 3060")).toBe(true);
    expect(textContainsKeyword("Gigabyte B550M", "b550")).toBe(true);
    expect(textContainsKeyword("RX 5700", "rx 570")).toBe(false);
  });

  it("não deixa palavra curta casar no meio de outra", () => {
    expect(textContainsKeyword("Smart TV 50", "tv")).toBe(true);
    expect(textContainsKeyword("PCI Express", "pc")).toBe(false);
    expect(textContainsKeyword("notebook gamer", "pc")).toBe(false);
  });
});
