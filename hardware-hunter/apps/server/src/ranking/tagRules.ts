export interface TagRule {
  tag: string;
  keywords: string[];
}

export function tagFromInput(value: string): TagRule | null {
  const words = value.trim().replace(/\s+/g, " ");
  if (!words || words.length > 40) return null;
  return {
    tag: words.toLocaleUpperCase("pt-BR").replace(/\s+/g, "-"),
    keywords: [words.toLocaleLowerCase("pt-BR")],
  };
}

export const TAG_RULES: TagRule[] = [
  { tag: "PLACA-MAE", keywords: ["placa mae", "motherboard"] },
  { tag: "B550", keywords: ["b550"] },
  { tag: "B450", keywords: ["b450"] },
  { tag: "B650", keywords: ["b650"] },
  { tag: "AM4", keywords: ["am4", "b450", "b550", "x570", "a320", "a520"] },
  { tag: "AM5", keywords: ["am5", "b650", "x670", "a620", "b850"] },
  { tag: "LGA1700", keywords: ["lga1700", "lga 1700", "b660", "b760", "z690", "z790"] },
  { tag: "GIGABYTE", keywords: ["gigabyte"] },
  { tag: "MSI", keywords: ["msi"] },
  { tag: "ASUS", keywords: ["asus"] },
  { tag: "GPU", keywords: ["gpu", "placa de video", "rtx", "gtx", "radeon"] },
  { tag: "RTX", keywords: ["rtx"] },
  { tag: "RTX-3060", keywords: ["rtx 3060", "rtx3060"] },
  { tag: "RTX-3070", keywords: ["rtx 3070", "rtx3070"] },
  { tag: "NVIDIA", keywords: ["nvidia", "geforce", "rtx", "gtx"] },
  { tag: "DDR4", keywords: ["ddr4"] },
  { tag: "DDR5", keywords: ["ddr5"] },
  { tag: "NVME", keywords: ["nvme"] },
  { tag: "NAO-LIGA", keywords: ["nao liga"] },
  { tag: "SEM-VIDEO", keywords: ["sem video", "sem imagem"] },
  { tag: "ARTEFATO", keywords: ["artefato", "artefatos"] },
  { tag: "PINOS-TORTOS", keywords: ["pinos tortos", "pino torto"] },
  {
    tag: "DEFEITO",
    keywords: ["defeito", "defeituosa", "defeituoso", "nao liga", "sem video", "artefato", "para reparo", "pinos tortos"],
  },
];
