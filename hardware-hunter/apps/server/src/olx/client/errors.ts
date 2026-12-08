export const OLX_AUTOMATION_PAUSED_MESSAGE =
  "A busca automática está pausada porque a OLX bloqueou as consultas deste serviço. Reduzir o limite não remove o bloqueio do servidor. Abra a URL gerada para pesquisar diretamente na OLX. A automação só poderá voltar com autorização da OLX ou uma fonte de dados licenciada.";

export class OlxSearchUnavailableError extends Error {
  constructor() {
    super(OLX_AUTOMATION_PAUSED_MESSAGE);
    this.name = "OlxSearchUnavailableError";
  }
}
