import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    // Os testes do banco precisam do Supabase: rodam com npm run test:banco.
    exclude: ["tests/banco/**", "node_modules/**"],
  },
});
