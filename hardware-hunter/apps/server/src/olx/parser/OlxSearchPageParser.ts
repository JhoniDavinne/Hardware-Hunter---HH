import { logger } from "../../utils/logger.ts";
import { enrichFromCards, parserStrategies } from "./strategies.ts";
import type { ParseContext, ParseOutcome } from "./types.ts";

export class OlxSearchPageParser {
  parse(html: string, context: ParseContext = {}): ParseOutcome {
    for (const strategy of parserStrategies) {
      if (!strategy.canParse(html)) continue;
      try {
        const ads = enrichFromCards(html, strategy.parse(html, context));
        if (ads.length > 0) return { ads };
      } catch (error) {
        logger.warn(`parser ${strategy.name} falhou`, error instanceof Error ? error.message : error);
      }
    }

    const warning = "Possível alteração no HTML da OLX.";
    logger.warn(warning);
    return { ads: [], warning };
  }
}
