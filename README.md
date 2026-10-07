# OLX Hardware Hunter

Extensão Manifest V3 para Chrome e Microsoft Edge. Ela lê os anúncios **já carregados** na listagem da OLX, dá uma nota e pode ocultar o que não interessa. Não faz requisições à OLX e não envia dados para lugar nenhum.

O projeto fica na raiz deste repositório. A lógica de normalização, preço, filtro e score não depende de HTML, então pode ser reaproveitada se a interface passar a usar React.

A aplicação web local, com backend e SQLite, fica em `hardware-hunter/`. Os comandos dela são `npm run dev:web`, `npm run test:web`, `npm run typecheck:web`, `npm run lint:web` e `npm run build:web`. O `npm run dev` desta raiz continua sendo o da extensão.

## Instalação

```bash
npm install
npm run build
```

O pacote carregável é a pasta `dist/`.

### Chrome

1. Abra `chrome://extensions`.
2. Ative **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione a pasta `dist/`.

### Microsoft Edge

1. Abra `edge://extensions`.
2. Ative o **Modo de desenvolvedor**.
3. Clique em **Carregar sem compactação**.
4. Selecione a mesma pasta `dist/`.

Depois abra uma busca na OLX, por exemplo `defeito`. Cada card reconhecido ganha um bloco **OLX Hunter** com o score. Anúncios que ainda não estão no histórico local aparecem como `NOVO • Score 80 • Excelente`.

## Scripts

```bash
npm install
npm run dev
npm run build
npm run typecheck
npm run test
```

`npm run dev` sobe o Vite com recarga da extensão. Os logs de diagnóstico só aparecem nesse modo. O build de produção deixa `DEBUG` desligado.

## Uso

Clique no ícone da extensão.

- **Ativar extensão** liga ou desliga a marcação sem recarregar a página.
- **Preset** preenche as três listas. Editar uma lista muda o preset para **Personalizado**.
- **Palavras desejadas**, **oportunidade/defeito** e **proibidas**: uma por linha.
- **Preço mínimo**, **preço máximo** e **score mínimo**.
- **Ocultar anúncios irrelevantes** esconde card com palavra proibida, sem palavra desejada, fora da faixa de preço ou abaixo do score mínimo.
- **Exibir score** e **mostrar motivos** controlam o bloco no card. Passe o mouse, foque ou clique no bloco para ver os motivos.
- **Salvar** grava em `chrome.storage.local` e avisa a aba aberta.
- **Restaurar padrões** volta ao preset **Hardware com defeito**.

Na primeira instalação nada é ocultado. O score mínimo padrão é 20, e o score e os motivos já aparecem.

## Score

A nota é a soma das palavras com a faixa de preço. O preço fica separado (`priceScore`) para, no futuro, entrar um preço médio de mercado no lugar da tabela fixa.

Palavras da tabela inicial:

| Sinal | Critério |
| --- | --- |
| +30 | defeito, defeituosa, defeituoso, não liga |
| +25 | sem vídeo |
| +20 | para reparo, para conserto, para concerto, placa mãe, gpu |
| +15 | rtx, gtx, radeon, ryzen |
| -70 | notebook, celular |
| -50 | tv |
| -40 | monitor |

Preço, separado das palavras:

| Faixa | Pontos |
| --- | --- |
| até R$ 100 | +30 |
| R$ 100,01 a R$ 200 | +25 |
| R$ 200,01 a R$ 300 | +20 |
| R$ 300,01 a R$ 500 | +10 |
| acima de R$ 500 | 0 |

As listas do popup também pontuam, sem repetir uma palavra que já está na tabela: oportunidade +25, desejada +15, proibida -70.

Classificação, sempre com texto:

- 80 ou mais: Excelente oportunidade
- 60 a 79: Boa oportunidade
- 40 a 59: Interessante
- 20 a 39: Baixa prioridade
- abaixo de 20: Irrelevante

Exemplos com o preset padrão:

`Gigabyte B550M Aorus Elite com defeito` a R$ 150 fica em **80** (+30 defeito, +25 com defeito, +25 preço abaixo de R$ 200).

`Notebook Lenovo com placa mãe defeituosa` a R$ 800 fica em **-20** (+30 defeituosa, +20 placa mãe, -70 notebook).

`Placa-Mãe B550 NÃO LIGA` a R$ 90 fica em **80**.

## Presets

Prontos para usar: **Hardware com defeito**, **Placas-mãe** e **GPUs**, com as listas pedidas. Placas-mãe e GPUs também recebem a lista comum de exclusão (notebook, celular, TV, eletrodomésticos), além dos termos específicos de placa de notebook.

Também dá para selecionar: Processadores, AM4, AM5, LGA1700, X99, RTX e PC completo.

## Histórico

Cada anúncio reconhecido guarda `id` (ou a URL), `firstSeen` e `lastSeen` em `chrome.storage.local`. O limite é 3000 registros; os mais antigos saem primeiro. `NOVO` permanece naquela visita à página, mesmo depois de salvar o popup de novo.

Não há painel de histórico nesta versão.

## Decisões

- Vite 5 e `@crxjs/vite-plugin` 2.0.0-beta.31 geram o Manifest V3 em `dist/`. O plugin está fixado nessa versão porque é a combinação que empacota esta base.
- O código da extensão está na raiz do repositório.
- Texto é comparado em minúsculas, sem acento e com pontuação trocada por espaço. `Placa-Mãe` equivale a `placa mae`. Modelos como `RTX3060` e `B550M` continuam casando com `rtx 3060` e `b550`. Palavras de até 3 letras (`tv`, `pc`, `rx`) não casam no meio de outra palavra.
- Preço ausente não elimina o anúncio no filtro de preço.
- Card ilegível é ignorado. Uma falha não para os demais.
- Seletores da OLX ficam em `src/content/selectors.ts`. O caminho principal é `section.olx-adcard`. O reserva sobe a partir do link do anúncio.
- Permissões: `storage`, `activeTab` e os hosts `https://www.olx.com.br/*` e `https://*.olx.com.br/*`.

## Limitações

- A OLX pode mudar o HTML. O fallback por URL cobre parte disso, mas um layout novo pode exigir ajuste em `src/content/selectors.ts`.
- Só entram anúncios que a própria OLX colocou no DOM. A extensão não rola a página nem busca a próxima página.
- Não há preço médio de mercado nem painel para revisar o histórico.
- Regras diferentes que aparecem no mesmo texto somam. `com defeito` vale +25 além do +30 de `defeito`.
- `defeituosa` e `defeituoso` têm regra própria de +30, porque não são a mesma palavra que `defeito`.

## Arquitetura

```text
parser → Ad → filter
              scoring → renderer
```

O parser não calcula score. O score não mexe no DOM. O renderer não decide regra. O storage não conhece HTML.
