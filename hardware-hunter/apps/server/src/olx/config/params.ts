export const OLX_ORIGIN = "https://www.olx.com.br";
export const OLX_ROOT_CATEGORY = "informatica";
export const OLX_DEFAULT_RESULTS_PER_PAGE = 50;

export const OLX_PARAMS = {
  query: "q",
  benefit: "opst",
  advertiser: "f",
  sortRecent: "sf",
  sortPrice: "sp",
  minPrice: "ps",
  maxPrice: "pe",
  page: "o",
} as const;

export const OLX_BENEFITS = [
  { id: 1, label: "Pague online" },
  { id: 2, label: "Entrega" },
  { id: 3, label: "Frete grátis" },
  { id: 4, label: "Sem juros" },
] as const;

export const OLX_ADVERTISER = {
  both: "",
  private: "p",
  professional: "c",
} as const;

export const OLX_SORT = {
  relevant: {},
  recent: { [OLX_PARAMS.sortRecent]: "1" },
  price_asc: { [OLX_PARAMS.sortPrice]: "1" },
  price_desc: { [OLX_PARAMS.sortPrice]: "5" },
} as const;
