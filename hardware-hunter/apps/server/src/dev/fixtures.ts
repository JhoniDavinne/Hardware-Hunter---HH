import { upsertAdvertisement } from "../repositories/advertisements.ts";
import { calculateOpportunityScore } from "../ranking/scoreEngine.ts";
import { buildTags } from "../ranking/tagEngine.ts";

interface Fixture {
  externalId: string;
  title: string;
  price: number;
  url: string;
  subcategory: string;
  city: string;
  state: string;
}

const FIXTURES: Fixture[] = [
  {
    externalId: "9000000001",
    title: "Placa mãe B550 Aorus não liga",
    price: 180,
    url: "https://sp.olx.com.br/sao-paulo-e-regiao/informatica/pecas-de-hardware/placa-mae-b550-aorus-nao-liga-9000000001",
    subcategory: "pecas-de-hardware",
    city: "São Paulo",
    state: "SP",
  },
  {
    externalId: "9000000002",
    title: "RTX 3060 artefatos",
    price: 500,
    url: "https://sp.olx.com.br/sao-paulo-e-regiao/informatica/placas-de-video/rtx-3060-artefatos-9000000002",
    subcategory: "placas-de-video",
    city: "Campinas",
    state: "SP",
  },
  {
    externalId: "9000000003",
    title: "Notebook Dell funcionando",
    price: 1200,
    url: "https://sp.olx.com.br/sao-paulo-e-regiao/informatica/notebooks/notebook-dell-funcionando-9000000003",
    subcategory: "notebooks",
    city: "Santos",
    state: "SP",
  },
];

export async function seedFixtures(): Promise<number> {
  let count = 0;
  for (const fixture of FIXTURES) {
    const score = calculateOpportunityScore({
      title: fixture.title,
      price: fixture.price,
      subcategory: fixture.subcategory,
      desiredKeywords: ["defeito"],
      excludedKeywords: [],
    });
    await upsertAdvertisement({
      externalId: fixture.externalId,
      title: fixture.title,
      price: fixture.price,
      url: fixture.url,
      imageUrl: null,
      category: "informatica",
      subcategory: fixture.subcategory,
      city: fixture.city,
      state: fixture.state,
      advertiserType: "private",
      score: score.total,
      scoreBreakdown: score,
      tags: buildTags(fixture.title),
      matchedKeywords: [],
      matchedRequiredKeywords: [],
      matchedExcludedKeywords: [],
      rawText: fixture.title,
    });
    count += 1;
  }
  return count;
}
