export class OlxRefusedError extends Error {
  constructor() {
    super("A OLX recusou esta consulta (HTTP 403/429 ou página de proteção). A busca foi interrompida sem repetir a tentativa.");
    this.name = "OlxRefusedError";
  }
}
