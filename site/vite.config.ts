import { defineConfig } from "vite";

const here = new URL(".", import.meta.url).pathname;

export default defineConfig({
  root: here,
  base: "/",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2020",
    // two pages: the home page and /changelog (Cloudflare Pages serves changelog.html at /changelog)
    rollupOptions: { input: { main: `${here}index.html`, changelog: `${here}changelog.html` } },
  },
});
