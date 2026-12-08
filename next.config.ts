import type { NextConfig } from "next";

/**
 * Content-Security-Policy。
 *
 * 外部に出ている通信は 2 つだけ:
 *   - raw.githubusercontent.com … ポケモンスプライト画像 (src/lib/pokemon.ts)
 *   - pokeapi.co                … 図鑑モーダルの fetch (src/components/PokemonDexModal.tsx)
 *
 * script-src の 'unsafe-inline' は Next.js がハイドレーション用の
 * インラインスクリプトを出力するため必要。'unsafe-eval' は dev (Turbopack) でのみ必要。
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://raw.githubusercontent.com",
  "connect-src 'self' https://pokeapi.co",
  "font-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          // グループ URL 自体が capability token なので、外部に Referer を一切送らない
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
};

export default nextConfig;
