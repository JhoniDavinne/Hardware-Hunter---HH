/// <reference types="node" />
import { crx, type ManifestV3Export } from "@crxjs/vite-plugin";
import { defineConfig } from "vitest/config";
import manifest from "./manifest.json";

export default defineConfig({
  plugins: process.env.VITEST ? [] : [crx({ manifest: manifest as ManifestV3Export })],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
