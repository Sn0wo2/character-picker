import { spawnSync } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import { PNG } from "pngjs"

const publicDir = new URL("../public/", import.meta.url)

const measure = (name: string) => {
  const { width, height, data } = PNG.sync.read(readFileSync(new URL(encodeURIComponent(name), publicDir)))
  let [left, top, right, bottom] = [width, height, -1, -1]
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x)
      bottom = Math.max(bottom, y)
    }
  }
  return {
    width,
    height,
    content:
      right < left
        ? { x: 0, y: 0, width, height }
        : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 },
  }
}

export const characters: Record<string, ReturnType<typeof measure>> = {}
for (const name of readdirSync(publicDir).sort()) {
  if (!name.toLowerCase().endsWith(".png")) continue
  try {
    characters[name] = measure(name)
  } catch (error) {
    console.warn(`Skipped ${name}: ${error instanceof Error ? error.message : error}`)
  }
}

export const define = {
  "import.meta.env.VERSION": JSON.stringify(
    spawnSync("git", ["rev-parse", "--short", "HEAD"], {
      cwd: new URL("..", import.meta.url),
      encoding: "utf8",
    }).stdout?.trim() || "unknown",
  ),
  "import.meta.env.CHARACTERS": JSON.stringify(characters),
}
