export class OlxRefusedError extends Error {
  constructor() {
    super("A OLX bloqueou esta busca (HTTP 403/429 ou página de proteção). Aguarde alguns minutos e tente novamente com um limite menor de anúncios.");
    this.name = "OlxRefusedError";
  }
}
