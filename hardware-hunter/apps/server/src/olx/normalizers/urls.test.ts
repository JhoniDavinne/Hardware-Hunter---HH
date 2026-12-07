import { describe, expect, it } from "vitest";
import { extractOlxAdvertisementId } from "./urls.ts";

describe("extractOlxAdvertisementId", () => {
  it("extrai o id numérico do final da URL", () => {
    expect(
      extractOlxAdvertisementId(
        "https://es.olx.com.br/norte-do-espirito-santo/informatica/pecas-de-hardware/placa-mae-msi-b840m-wifi6e-am5-amd-b840-matx-nova-porem-os-pinos-da-placa-estao-tortos-1530657408",
      ),
    ).toBe("1530657408");
  });

  it("usa hash quando a URL não tem id", () => {
    expect(extractOlxAdvertisementId("https://www.olx.com.br/anuncio/sem-identificador")).toMatch(/^url:/);
  });
});
