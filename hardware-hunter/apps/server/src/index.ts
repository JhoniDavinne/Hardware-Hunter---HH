import { createApp } from "./http/app.ts";
import { initializeDatabase } from "./database/connection.ts";
import { createSavedSearch, listSavedSearches } from "./repositories/savedSearches.ts";
import { remoteSavedSearches } from "./dev/remoteSavedSearches.ts";
import { logger } from "./utils/logger.ts";

const port = Number(process.env.PORT ?? 3000);
await initializeDatabase();
const existingSearchNames = new Set((await listSavedSearches()).map((search) => search.name));
let importedSearches = 0;
for (const search of remoteSavedSearches) {
  if (existingSearchNames.has(search.name)) continue;
  await createSavedSearch(search.name, search.request);
  existingSearchNames.add(search.name);
  importedSearches += 1;
}
if (importedSearches > 0) logger.info(`${importedSearches} pesquisas salvas importadas.`);
createApp().listen(port, () => logger.info(`API em http://localhost:${port}`));
