import { describe, expect, it } from "vitest";
import { OlxSearchPageParser } from "./OlxSearchPageParser.ts";

const html = `<!doctype html><html><head></head><body>
<script id="__NEXT_DATA__" type="application/json">
{"props":{"pageProps":{"ads":[
  {"listId":1530657408,"subject":"Placa mãe MSI B840M","price":"R$ 250","url":"https://es.olx.com.br/norte-do-espirito-santo/informatica/pecas-de-hardware/placa-mae-msi-1530657408","images":[{"original":"https://img.olx.com.br/a.jpg"}],"location":{"city":"Vitória","neighbourhood":"Jardim Camburi","uf":"ES"},"origListTime":1759796460000,"professionalAd":false},
  {"listId":1530657408,"subject":"duplicado","price":"R$ 250","url":"https://es.olx.com.br/norte-do-espirito-santo/informatica/pecas-de-hardware/placa-mae-msi-1530657408"}
]}}}
</script>
</body></html>`;

describe("OlxSearchPageParser", () => {
  it("lê anúncios do estado JSON e deduplica", () => {
    const result = new OlxSearchPageParser().parse(html);
    expect(result.warning).toBeUndefined();
    expect(result.ads).toHaveLength(1);
    expect(result.ads[0]).toMatchObject({
      externalId: "1530657408",
      title: "Placa mãe MSI B840M",
      price: 250,
      state: "ES",
      city: "Vitória",
      neighbourhood: "Jardim Camburi",
      publishedAt: "2025-10-07T00:21:00.000Z",
    });
  });

  it("completa bairro e horário a partir do card da OLX", () => {
    const page = `<!doctype html><html><body>
<script id="__NEXT_DATA__" type="application/json">
{"props":{"pageProps":{"ads":[
  {"listId":123456789,"subject":"SSD 1TB","price":"R$ 100","url":"https://sp.olx.com.br/sao-paulo-e-regiao/informatica/ssd-123456789","location":{"municipality":"São Paulo","uf":"SP"}}
]}}}
</script>
<section class="olx-adcard">
  <a href="https://sp.olx.com.br/sao-paulo-e-regiao/informatica/ssd-123456789">SSD 1TB</a>
  <div class="olx-adcard__location-date">
    <p class="olx-adcard__location">São Paulo, Parque da Mooca</p>
    <p class="olx-adcard__date">Hoje, 21:20</p>
  </div>
</section>
</body></html>`;
    const result = new OlxSearchPageParser().parse(page);
    expect(result.ads[0]).toMatchObject({
      city: "São Paulo",
      neighbourhood: "Parque da Mooca",
      publishedAt: "Hoje, 21:20",
    });
  });

  it("lê cidade, bairro e horário direto do card", () => {
    const page = `<!doctype html><html><body>
<section class="olx-adcard">
  <a class="olx-adcard__link" href="https://sp.olx.com.br/sao-paulo-e-regiao/informatica/ssd-123456789"><h2 class="olx-adcard__title">SSD 1TB</h2></a>
  <p class="olx-adcard__location">São Paulo, Parque da Mooca</p>
  <p class="olx-adcard__date">Hoje, 21:20</p>
</section>
</body></html>`;
    const result = new OlxSearchPageParser().parse(page);
    expect(result.ads[0]).toMatchObject({
      city: "São Paulo",
      neighbourhood: "Parque da Mooca",
      publishedAt: "Hoje, 21:20",
    });
  });

  it("lê horário e cidade colados no texto do card", () => {
    const page = `<!doctype html><html><body>
<section class="olx-adcard">
  <a href="https://sp.olx.com.br/grande-campinas/informatica/memoria-ram/memoria-1541991998">Memória ram 16GB DDR4</a>
  Hoje, 20:13Itaquaquecetuba - SP
</section>
</body></html>`;
    const result = new OlxSearchPageParser().parse(page);
    expect(result.ads[0]).toMatchObject({
      city: "Itaquaquecetuba",
      publishedAt: "Hoje, 20:13",
    });
  });

  it("lê bairro e data no formato dia de mês", () => {
    const page = `<!doctype html><html><body>
<section class="olx-adcard">
  <a href="https://sp.olx.com.br/sao-paulo-e-regiao/informatica/ssd-123456789">SSD 1TB</a>
  São Paulo, Parque da Mooca5 de set, 18:07
</section>
</body></html>`;
    const result = new OlxSearchPageParser().parse(page);
    expect(result.ads[0]).toMatchObject({
      city: "São Paulo",
      neighbourhood: "Parque da Mooca",
      publishedAt: "5 de set, 18:07",
    });
  });

  it("ignora texto de preço colado na cidade", () => {
    const page = `<!doctype html><html><body>
<section class="olx-adcard">
  <a href="https://sp.olx.com.br/sao-paulo-e-regiao/informatica/ssd-123456789">SSD 1TB</a>
  Hoje, 22:08sem juros São Paulo, Vila Carmosina - SP
</section>
</body></html>`;
    const result = new OlxSearchPageParser().parse(page);
    expect(result.ads[0]).toMatchObject({
      city: "São Paulo",
      neighbourhood: "Vila Carmosina",
      publishedAt: "Hoje, 22:08",
    });
  });

  it("avisa quando o HTML não tem anúncios", () => {
    const result = new OlxSearchPageParser().parse("<html><body><p>vazio</p></body></html>");
    expect(result.ads).toHaveLength(0);
    expect(result.warning).toBe("Possível alteração no HTML da OLX.");
  });
});
