// Seletores isolados da listagem OLX.
// A ordem de parsing prefere JSON (__NEXT_DATA__ e JSON-LD) antes destes CSS.
export const OLX_SELECTORS = {
  nextData: "script#__NEXT_DATA__",
  jsonLd: 'script[type="application/ld+json"]',
  adLink: "a[href]",
  card: "section, article, li",
  image: "img",
} as const;
