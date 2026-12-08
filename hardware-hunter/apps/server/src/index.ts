import { createApp } from "./http/app.ts";
import { initializeDatabase } from "./database/connection.ts";
import { createSavedSearch, listSavedSearches } from "./repositories/savedSearches.ts";
import { remoteSavedSearches } from "./dev/remoteSavedSearches.ts";
import { logger } from "./utils/logger.ts";

const port = Number(process.env.PORT ?? 3000);
await initializeDatabase();
if ((await listSavedSearches()).length === 0) {
  for (const search of remoteSavedSearches) await createSavedSearch(search.name, search.request);
  logger.info(`${remoteSavedSearches.length} pesquisas salvas importadas.`);
}
createApp().listen(port, () => logger.info(`API em http://localhost:${port}`));
