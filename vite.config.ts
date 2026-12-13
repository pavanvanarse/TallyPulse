import { defineConfig } from "vitest/config";
export default defineConfig({
  base: "./",
  build: { target: "es2022" },
  plugins: [
    {
      name: "private-production",
      apply: "build",
      transformIndexHtml() {
        return [
          {
            tag: "meta",
            attrs: {
              "http-equiv": "Content-Security-Policy",
              content:
                "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'none'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'",
            },
            injectTo: "head-prepend",
          },
        ];
      },
    },
  ],
  test: {
    include: ["tests/unit/**/*.test.ts"],
    coverage: { provider: "v8", include: ["src/engine/**/*.ts"] },
  },
});
