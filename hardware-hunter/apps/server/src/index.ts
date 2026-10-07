import { createApp } from "./http/app";
import { getDb } from "./database/connection";
import { logger } from "./utils/logger";

const port = Number(process.env.PORT ?? 3000);
getDb();
createApp().listen(port, () => {
  logger.info(`API em http://localhost:${port}`);
});
