import "./styles.css";
import { startHunter } from "./session";
import { logDebug } from "../utils/logger";

const GLOBAL_KEY = "__olxHardwareHunter";

interface HunterFlag {
  started?: boolean;
}

const scope = globalThis as typeof globalThis & { [GLOBAL_KEY]?: HunterFlag };

if (!scope[GLOBAL_KEY]?.started) {
  scope[GLOBAL_KEY] = { started: true };
  void startHunter().catch((error: unknown) => {
    logDebug("falha ao iniciar", error);
  });
}
