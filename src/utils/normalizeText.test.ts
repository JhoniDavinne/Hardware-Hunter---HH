import { describe, expect, it } from "vitest";
import { normalizeText } from "./normalizeText";

describe("normalizeText", () => {
  it("remove acentos, hífens e normaliza espaços", () => {
    expect(normalizeText("Placa-Mãe B550 NÃO LIGA")).toBe("placa mae b550 nao liga");
  });

  it("preserva modelos com letra e número", () => {
    expect(normalizeText("RTX 3060, RX6600 e B550M")).toBe("rtx 3060 rx6600 e b550m");
  });
});
