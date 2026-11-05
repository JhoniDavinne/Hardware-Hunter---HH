import { build } from "esbuild";

await build({
  entryPoints: ["apps/server/src/http/olxFunction.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  outfile: "api/olx.js",
  legalComments: "none",
  banner: {
    js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);",
  },
});
