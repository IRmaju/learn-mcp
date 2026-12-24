import { bindings, defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "learn-mcp-step-03",
    compatibilityDate: "2026-12-22",
    entrypoint: "src/index.ts",
    env: {
      NOTES: bindings.kv({
        id: "d8a2cd8776944d8bb94369781e071cfc",
      }),
    },
  },
});