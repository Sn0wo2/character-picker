import { cloudflare } from "@cloudflare/vite-plugin"
import { defineConfig } from "vite"
import { define } from "./scripts/define.ts"

export default defineConfig({
  plugins: [cloudflare()],
  define,
  build: {
    minify: true,
    sourcemap: true,
  },
})
