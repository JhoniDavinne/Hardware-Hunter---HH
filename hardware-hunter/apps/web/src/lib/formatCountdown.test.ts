import { describe, expect, it } from "vitest";
import { formatCountdown } from "./format";

describe("formatCountdown", () => {
  it("mostra minutos e segundos", () => {
    expect(formatCountdown(5 * 60 * 1000)).toBe("05:00");
    expect(formatCountdown(90 * 1000)).toBe("01:30");
    expect(formatCountdown(0)).toBe("00:00");
  });

  it("inclui horas quando passa de 60 minutos", () => {
    expect(formatCountdown(60 * 60 * 1000)).toBe("1:00:00");
    expect(formatCountdown(90 * 60 * 1000)).toBe("1:30:00");
  });
});
