import type { NextConfig } from "next";

const api = process.env.API_URL ?? "http://localhost:8000";

const nextConfig: NextConfig = {
  output: "standalone",
  // O navegador fala só com o Next, que repassa /api ao FastAPI: sem CORS e sem URL pública da API.
  rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
  experimental: {
    // Um modelo local em CPU pode levar minutos para responder uma pergunta.
    proxyTimeout: 15 * 60 * 1000,
    proxyClientMaxBodySize: "200mb",
  },
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
