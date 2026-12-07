import { describe, expect, it } from "vitest";
import { offerSeenStatus, seenFlag, seenStatusFromFlag } from "./advertisements.ts";

describe("offerSeenStatus", () => {
  it("marca a primeira aparição como novo", () => {
    expect(offerSeenStatus(null, 100, true)).toBe("new");
  });

  it("marca queda de preço como denovo", () => {
    expect(offerSeenStatus(100, 75, false)).toBe("again");
    expect(seenFlag("again")).toBe(2);
    expect(seenStatusFromFlag(2)).toBe("again");
  });

  it("mantém alta de preço visível como novo e preço igual como visto", () => {
    expect(offerSeenStatus(75, 100, false)).toBe("new");
    expect(offerSeenStatus(100, 100, false)).toBe("seen");
    expect(seenStatusFromFlag(0)).toBe("seen");
  });
});
