import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Testes que acessam o Supabase de verdade: rodam só com npm run test:banco.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/banco/**/*.test.ts"],
    testTimeout: 20_000,
  },
});
