import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Só no desenvolvimento: deixa o celular na mesma rede Wi-Fi abrir o sistema
  // pelo IP do computador (sem isso, o Next bloqueia os scripts e nenhum botão responde).
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
