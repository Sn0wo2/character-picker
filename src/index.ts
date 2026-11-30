import { Hono } from "hono"
import { html } from "hono/html"
import { uint8ArrayToBase64 } from "uint8array-extras"

const characters = new Map(Object.entries(import.meta.env.CHARACTERS))
const names = [...characters.keys()]

export default new Hono<{
  Bindings: { ASSETS: { fetch: (request: Request) => Response | Promise<Response> } }
}>()
  .onError((err, ctx) => {
    const header = ctx.req.header()
    for (const name of ["authorization", "proxy-authorization", "cookie", "x-api-key"]) {
      if (name in header) header[name] = "[REDACTED]"
    }
    const req = { traceID: ctx.res.headers.get("x-trace-id"), method: ctx.req.method, url: ctx.req.url, header }

    console.error("Global Error Handler Caught Exception", err, req)

    return ctx.json(
      {
        msg: "oops, something went wrong",
        data: {
          req,
          error: {
            name: err.name,
            message: err.message,
            stack: import.meta.env.DEV ? err.stack : undefined,
            cause: import.meta.env.DEV ? err.cause : undefined,
          },
        },
      },
      500,
    )
  })
  .use(async (ctx, next) => {
    const start = Date.now()
    const { method, url } = ctx.req
    const traceID = crypto.randomUUID()

    ctx.header("x-trace-id", traceID)
    ctx.header("x-version", import.meta.env.VERSION)
    ctx.header("x-project", "https://github.com/Sn0wo2/character-picker")
    ctx.header("Cache-Control", "no-store, no-cache, max-age=0")
    ctx.header("Access-Control-Allow-Origin", "*")
    ctx.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
    ctx.header("Access-Control-Allow-Headers", "Content-Type, Authorization")
    ctx.header("Access-Control-Max-Age", "86400")

    console.info({ msg: "Incoming request", method, url, traceID })
    await next()
    console.info({
      msg: "Request completed",
      method,
      url,
      status: ctx.res.status,
      responseTime: Date.now() - start,
      traceID,
    })
  })
  .options("*", (ctx) => ctx.json({ msg: "success" }))
  .get("/v0/error", () => {
    const error = new Error("Intentional debug error triggered")
    error.name = "DebugError"
    throw error
  })
  .get("/v1/characters", (ctx) => ctx.json({ msg: "/:image", data: { characters: names } }))
  .all("*", async (ctx) => {
    const {
      custom,
      resolution,
      gradientCX,
      gradientStartCY,
      gradientR,
      stopOffset1,
      stopColor1,
      stopOffset2,
      stopColor2,
      stopOffset3,
      stopColor3,
      begin,
      fromColor,
      toColor,
      colorChangeDuration,
      keySplines1,
      gradientEndCY,
      moveBegin,
      gradientMoveDuration,
      keySplines2,
    } = ctx.req.query()
    const pool = custom?.split(",") ?? names
    const name = pool[Math.floor(Math.random() * pool.length)] ?? ""
    const character = characters.get(name)
    if (!character) return ctx.json({ msg: "character not found" }, 404)

    const asset = await ctx.env.ASSETS.fetch(new Request(new URL(`/${name}`, ctx.req.url)))
    if (!asset.ok) return ctx.json({ msg: "assets not found" }, 404)

    const size = resolution?.toLowerCase() === "4k" ? 4096 : 2048
    const { width, height, content } = character
    const scale = (size * 0.9) / Math.max(content.width, content.height)
    const canvasWidth = content.width >= content.height ? size : Math.ceil(content.width * scale + size * 0.1)
    const canvasHeight = content.height >= content.width ? size : Math.ceil(content.height * scale + size * 0.1)

    return ctx.body(
      String(html`<?xml version="1.0" encoding="utf-8"?>
<svg
  xmlns="http://www.w3.org/2000/svg"
  width="${canvasWidth}"
  height="${canvasHeight}"
  viewBox="0 0 ${canvasWidth} ${canvasHeight}"
  preserveAspectRatio="xMidYMid meet"
>
  <defs>
    <radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${gradientCX || "50%"}" cy="${gradientStartCY || "-100%"}" r="${gradientR || "55%"}">
      <stop offset="${stopOffset1 || "0%"}" stop-color="${stopColor1 || "#ffffff"}" />
      <stop offset="${stopOffset2 || "35%"}" stop-color="${stopColor2 || "#ffffff"}" />
      <stop offset="${stopOffset3 || "100%"}" stop-color="${stopColor3 || "#000000"}">
        <animate
          attributeName="stop-color"
          begin="${begin || "cyMove.end"}"
          from="${fromColor || "#000000"}"
          to="${toColor || "#ffffff"}"
          dur="${Number.parseFloat(colorChangeDuration ?? "") || 2.5}s"
          fill="freeze"
          calcMode="spline"
          keyTimes="0;1"
          keySplines="${keySplines1 || "0.25 0.1 0.25 1"}"
        />
      </stop>
      <animate
        id="cyMove"
        attributeName="cy"
        from="${gradientStartCY || "-100%"}"
        to="${gradientEndCY || "50%"}"
        begin="${moveBegin || "0s"}"
        dur="${Number.parseFloat(gradientMoveDuration ?? "") || 4}s"
        fill="freeze"
        calcMode="spline"
        keyTimes="0;1"
        keySplines="${keySplines2 || "0.25 0.1 0.25 1"}"
      />
    </radialGradient>
    <mask id="m">
      <rect width="100%" height="100%" fill="url(#g)" />
    </mask>
  </defs>
  <image
    x="${(canvasWidth - content.width * scale) / 2 - content.x * scale}"
    y="${(canvasHeight - content.height * scale) / 2 - content.y * scale}"
    width="${width * scale}"
    height="${height * scale}"
    href="data:image/png;base64,${uint8ArrayToBase64(await asset.arrayBuffer())}"
    mask="url(#m)"
  />
</svg>`),
      200,
      { "content-type": "image/svg+xml; charset=utf-8", "x-character": encodeURIComponent(name) },
    )
  })
