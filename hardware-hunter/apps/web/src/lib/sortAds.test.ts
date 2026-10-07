import type { Advertisement } from "@shared/types";
import { describe, expect, it } from "vitest";
import { compareAds } from "./sortAds";

const now = new Date(2026, 9, 6, 23, 21, 0, 0);

function ad(partial: Partial<Advertisement> & Pick<Advertisement, "externalId" | "title">): Advertisement {
  return {
    price: null,
    url: "https://www.olx.com.br/anuncio",
    imageUrl: null,
    score: 0,
    tags: [],
    matchedKeywords: [],
    matchedRequiredKeywords: [],
    matchedExcludedKeywords: [],
    ...partial,
  };
}

describe("compareAds", () => {
  it("ordena Hoje pelo horário, depois Ontem e a data por extenso", () => {
    const ads = [
      ad({ externalId: "set", title: "setembro", publishedAt: "5 de set, 18:07" }),
      ad({ externalId: "tarde", title: "tarde", publishedAt: "Hoje, 20:13" }),
      ad({ externalId: "noite", title: "noite", publishedAt: "Hoje, 23:10" }),
      ad({ externalId: "ontem", title: "ontem", publishedAt: "Ontem, 23:59" }),
    ];
    const ordered = [...ads].sort((left, right) => compareAds(left, right, "recent", now));
    expect(ordered.map((item) => item.externalId)).toEqual(["noite", "tarde", "ontem", "set"]);
  });

  it("ordena preço, score e entrada no Hardware Hunter", () => {
    const cheap = ad({ externalId: "barato", title: "barato", price: 50, score: 10, firstSeenAt: "2026-10-01T12:00:00.000Z" });
    const expensive = ad({ externalId: "caro", title: "caro", price: 800, score: 90, firstSeenAt: "2026-10-06T12:00:00.000Z" });
    expect(compareAds(cheap, expensive, "price_asc", now)).toBeLessThan(0);
    expect(compareAds(cheap, expensive, "price_desc", now)).toBeGreaterThan(0);
    expect(compareAds(cheap, expensive, "score", now)).toBeGreaterThan(0);
    expect(compareAds(cheap, expensive, "newest", now)).toBeGreaterThan(0);
    expect(compareAds(cheap, expensive, "oldest", now)).toBeLessThan(0);
  });
});
