import { describe, expect, it } from "vitest";
import { normalizeText } from "./normalizeText.ts";

describe("normalizeText", () => {
  it("remove acento e pontuação sem quebrar o modelo", () => {
    expect(normalizeText("PLACA-MÃE B550 NÃO LIGA")).toBe("placa mae b550 nao liga");
    expect(normalizeText("RTX 3060, RX 6600 XT, LGA1700, AM5, NVMe, DDR5")).toBe(
      "rtx 3060 rx 6600 xt lga1700 am5 nvme ddr5",
    );
  });
});
