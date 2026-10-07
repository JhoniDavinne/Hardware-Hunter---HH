export interface OlxLocation {
  id: string;
  slug: string;
  label: string;
  state: string | null;
}

const STATES: Array<[string, string]> = [
  ["AC", "Acre"],
  ["AL", "Alagoas"],
  ["AM", "Amazonas"],
  ["AP", "Amapá"],
  ["BA", "Bahia"],
  ["CE", "Ceará"],
  ["DF", "Distrito Federal"],
  ["ES", "Espírito Santo"],
  ["GO", "Goiás"],
  ["MA", "Maranhão"],
  ["MG", "Minas Gerais"],
  ["MS", "Mato Grosso do Sul"],
  ["MT", "Mato Grosso"],
  ["PA", "Pará"],
  ["PB", "Paraíba"],
  ["PE", "Pernambuco"],
  ["PI", "Piauí"],
  ["PR", "Paraná"],
  ["RJ", "Rio de Janeiro"],
  ["RN", "Rio Grande do Norte"],
  ["RO", "Rondônia"],
  ["RR", "Roraima"],
  ["RS", "Rio Grande do Sul"],
  ["SC", "Santa Catarina"],
  ["SE", "Sergipe"],
  ["SP", "São Paulo"],
  ["TO", "Tocantins"],
];

export const OLX_LOCATIONS: OlxLocation[] = [
  { id: "brasil", slug: "brasil", label: "Brasil", state: null },
  ...STATES.map(([state, label]) => ({
    id: `estado-${state.toLowerCase()}`,
    slug: `estado-${state.toLowerCase()}`,
    label,
    state,
  })),
];

export function resolveLocation(value: string): OlxLocation | undefined {
  return OLX_LOCATIONS.find((location) => location.id === value || location.slug === value);
}
