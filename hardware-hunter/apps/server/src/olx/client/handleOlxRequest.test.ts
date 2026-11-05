import { describe, expect, it } from "vitest";
import { assertOlxListingUrl } from "./handleOlxRequest";

describe("assertOlxListingUrl", () => {
  it("aceita listagem de informática", () => {
    const url = assertOlxListingUrl("https://www.olx.com.br/informatica/estado-sp?q=rtx");
    expect(url.hostname).toBe("www.olx.com.br");
    expect(url.search).toBe("?q=rtx");
  });

  it("recusa outro site, http e caminho fora de informática", () => {
    expect(() => assertOlxListingUrl("https://example.com/informatica")).toThrow(/Informática/);
    expect(() => assertOlxListingUrl("http://www.olx.com.br/informatica")).toThrow(/Informática/);
    expect(() => assertOlxListingUrl("https://www.olx.com.br/autos")).toThrow(/Informática/);
    expect(() => assertOlxListingUrl("não é url")).toThrow(/inválida/);
  });
});
