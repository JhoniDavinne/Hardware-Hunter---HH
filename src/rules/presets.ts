import type { FilterSettings } from "../domain/FilterSettings";

export interface Preset {
  id: string;
  name: string;
  desiredKeywords: string[];
  opportunityKeywords: string[];
  forbiddenKeywords: string[];
}

export const DEFAULT_PRESET_ID = "hardware-defeito";

const COMMON_FORBIDDEN = [
  "notebook",
  "celular",
  "iphone",
  "smartphone",
  "televisão",
  "televisao",
  "tv",
  "geladeira",
  "microondas",
  "máquina de lavar",
  "maquina de lavar",
];

const DEFECT_OPPORTUNITY = [
  "defeito",
  "defeituosa",
  "defeituoso",
  "com defeito",
  "não liga",
  "nao liga",
  "sem vídeo",
  "sem video",
  "não dá vídeo",
  "nao da video",
  "para conserto",
  "para concerto",
  "para reparo",
  "retirada de peças",
  "retirada de pecas",
  "no estado",
  "não testado",
  "nao testado",
];

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const key = value.toLocaleLowerCase("pt-BR");
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}

export const PRESETS: Preset[] = [
  {
    id: "hardware-defeito",
    name: "Hardware com defeito",
    desiredKeywords: [
      "placa mãe",
      "placa mae",
      "motherboard",
      "processador",
      "ryzen",
      "intel",
      "gpu",
      "placa de vídeo",
      "placa de video",
      "rtx",
      "gtx",
      "radeon",
      "rx",
      "memória",
      "memoria",
      "ddr4",
      "ddr5",
      "fonte",
      "pc",
      "computador",
    ],
    opportunityKeywords: DEFECT_OPPORTUNITY,
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
  {
    id: "placas-mae",
    name: "Placas-mãe",
    desiredKeywords: [
      "placa mãe",
      "placa mae",
      "motherboard",
      "b450",
      "b550",
      "x570",
      "a320",
      "a520",
      "b650",
      "x670",
      "x99",
      "h610",
      "b660",
      "b760",
      "z690",
      "z790",
    ],
    opportunityKeywords: ["não liga", "nao liga", "sem vídeo", "sem video", "socket", "pino", "bios", "defeito"],
    forbiddenKeywords: unique(["notebook", "placa mãe notebook", "celular", ...COMMON_FORBIDDEN]),
  },
  {
    id: "gpus",
    name: "GPUs",
    desiredKeywords: [
      "placa de vídeo",
      "placa de video",
      "gpu",
      "rtx",
      "gtx",
      "radeon",
      "rx 570",
      "rx 580",
      "rx 6600",
      "rx 6700",
      "rx 7600",
      "rtx 2060",
      "rtx 3060",
      "rtx 3070",
      "rtx 4060",
      "rtx 4070",
    ],
    opportunityKeywords: [
      "artefato",
      "artefatos",
      "sem vídeo",
      "sem video",
      "não dá vídeo",
      "nao da video",
      "liga sem imagem",
      "defeito",
      "para reparo",
    ],
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
  {
    id: "processadores",
    name: "Processadores",
    desiredKeywords: [
      "processador",
      "cpu",
      "ryzen",
      "intel",
      "core i3",
      "core i5",
      "core i7",
      "core i9",
      "xeon",
      "athlon",
    ],
    opportunityKeywords: DEFECT_OPPORTUNITY,
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
  {
    id: "am4",
    name: "AM4",
    desiredKeywords: ["am4", "a320", "a520", "b450", "b550", "x570", "ryzen", "socket am4"],
    opportunityKeywords: DEFECT_OPPORTUNITY,
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
  {
    id: "am5",
    name: "AM5",
    desiredKeywords: ["am5", "a620", "b650", "x670", "x870", "ryzen", "socket am5"],
    opportunityKeywords: DEFECT_OPPORTUNITY,
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
  {
    id: "lga1700",
    name: "LGA1700",
    desiredKeywords: ["lga1700", "lga 1700", "h610", "b660", "b760", "z690", "z790"],
    opportunityKeywords: DEFECT_OPPORTUNITY,
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
  {
    id: "x99",
    name: "X99",
    desiredKeywords: ["x99", "lga2011", "lga 2011", "xeon"],
    opportunityKeywords: DEFECT_OPPORTUNITY,
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
  {
    id: "rtx",
    name: "RTX",
    desiredKeywords: ["rtx", "rtx 2060", "rtx 3060", "rtx 3070", "rtx 3080", "rtx 4060", "rtx 4070", "rtx 4090"],
    opportunityKeywords: [
      "artefato",
      "artefatos",
      "sem vídeo",
      "sem video",
      "não dá vídeo",
      "defeito",
      "para reparo",
    ],
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
  {
    id: "pc-completo",
    name: "PC completo",
    desiredKeywords: ["pc", "computador", "desktop", "gabinete", "completo", "computador completo"],
    opportunityKeywords: DEFECT_OPPORTUNITY,
    forbiddenKeywords: COMMON_FORBIDDEN,
  },
];

export function listPresets(): Preset[] {
  return PRESETS;
}

export function getPreset(id: string): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

export function createSettingsFromPreset(
  preset: Preset,
  overrides?: Partial<FilterSettings>,
): FilterSettings {
  return {
    enabled: true,
    presetId: preset.id,
    desiredKeywords: [...preset.desiredKeywords],
    opportunityKeywords: [...preset.opportunityKeywords],
    forbiddenKeywords: [...preset.forbiddenKeywords],
    minScore: 20,
    hideIrrelevant: false,
    showScore: true,
    showReasons: true,
    ...overrides,
  };
}

export function createDefaultSettings(): FilterSettings {
  const preset = getPreset(DEFAULT_PRESET_ID);
  if (!preset) {
    throw new Error("Preset padrão não encontrado.");
  }
  return createSettingsFromPreset(preset);
}
