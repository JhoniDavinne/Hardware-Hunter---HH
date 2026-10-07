import { getDb } from "../database/connection";
import { logger } from "../utils/logger";
import { seedFixtures } from "./fixtures";

getDb();
const count = seedFixtures();
logger.info(`${count} anúncios de exemplo gravados.`);
