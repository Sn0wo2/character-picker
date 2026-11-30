import { serve } from "@hono/node-server"
import { serveStatic } from "@hono/node-server/serve-static"
import { Hono } from "hono"
import app from "./index.ts"

const assets = new Hono()
  .use(async (ctx, next) => (ctx.req.path.includes("/.") ? ctx.notFound() : next()))
  .use(serveStatic({ root: "./public" }))

serve(
  {
    fetch: async (request) => {
      const response = await assets.fetch(request)
      return response.status === 404 ? app.fetch(request, { ASSETS: assets }) : response
    },
    port: 3030,
  },
  (info) => console.log(`Server is running on http://localhost:${info.port}`),
)
