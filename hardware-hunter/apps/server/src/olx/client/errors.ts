export class OlxRefusedError extends Error {
  constructor() {
    super("A OLX recusou a requisição.");
    this.name = "OlxRefusedError";
  }
}
