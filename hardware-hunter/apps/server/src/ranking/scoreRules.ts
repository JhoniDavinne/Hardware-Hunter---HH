export interface ScoreRule {
  id: string;
  keywords: string[];
  points: number;
  reason: string;
}

export const SCORE_RULES: ScoreRule[] = [
  { id: "nao-liga", keywords: ["não liga"], points: 30, reason: "não liga" },
  { id: "sem-video", keywords: ["sem vídeo", "sem imagem"], points: 30, reason: "sem vídeo" },
  { id: "artefato", keywords: ["artefato", "artefatos"], points: 30, reason: "artefato" },
  { id: "pinos-tortos", keywords: ["pinos tortos"], points: 25, reason: "pinos tortos" },
  { id: "defeito", keywords: ["defeito", "defeituosa", "defeituoso"], points: 20, reason: "defeito" },
  { id: "para-reparo", keywords: ["para reparo"], points: 20, reason: "para reparo" },
  { id: "nao-testado", keywords: ["não testado"], points: 10, reason: "não testado" },
  { id: "placa-mae", keywords: ["placa mãe"], points: 10, reason: "placa mãe" },
  { id: "gpu", keywords: ["rtx", "gtx", "radeon", "placa de vídeo", "gpu"], points: 10, reason: "GPU" },
  { id: "cpu", keywords: ["processador", "ryzen"], points: 8, reason: "processador" },
];

export const CATEGORY_SCORE: Record<string, { points: number; reason: string }> = {
  "placas-de-video": { points: 10, reason: "categoria GPU" },
  "pecas-de-hardware": { points: 10, reason: "peças de hardware" },
  processadores: { points: 8, reason: "categoria processador" },
  armazenamento: { points: 6, reason: "categoria armazenamento" },
  "memoria-ram": { points: 6, reason: "categoria memória" },
};

export const EXCLUSION_PENALTY = -40;
