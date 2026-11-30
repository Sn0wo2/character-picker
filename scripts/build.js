import { build } from "bun"
import { define } from "./define.ts"

await build({
  entrypoints: ["./src/entry-node.ts"],
  outdir: "./build",
  naming: "index.js",
  target: "node",
  sourcemap: "external",
  define: { ...define, "import.meta.env.DEV": "false" },
})
