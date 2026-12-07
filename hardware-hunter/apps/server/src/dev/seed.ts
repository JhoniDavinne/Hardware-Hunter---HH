import { initializeDatabase } from "../database/connection.ts";
import { logger } from "../utils/logger.ts";
import { seedFixtures } from "./fixtures.ts";

await initializeDatabase();
const count = await seedFixtures();
logger.info(`${count} anúncios de exemplo gravados.`);
