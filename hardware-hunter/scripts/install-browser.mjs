import { spawnSync } from "node:child_process";

const result = spawnSync(
  process.execPath,
  ["node_modules/playwright-core/cli.js", "install", "chromium"],
  {
    env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: "0" },
    stdio: "inherit",
  },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
