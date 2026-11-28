import { hostname, startExample } from "./example.ts"

const dev = process.argv.includes("--dev")
const inspectRequested = process.argv.includes("--inspect")
const database = process.env["AUTH_DATABASE"] ?? "fixture"
if (database !== "fixture" && database !== "neon") {
  throw new Error("AUTH_DATABASE must be fixture or neon.")
}
if (inspectRequested && (!dev || database !== "fixture")) {
  throw new Error(
    "The inspector requires local development with the disposable fixture."
  )
}

const inspect =
  dev && database === "fixture" && !process.argv.includes("--no-inspect")
const port = 3100
const backend = await startExample({
  port: dev ? 0 : port,
  database,
  publicOrigin: `http://${hostname}:${String(port)}`
})

if (dev) {
  try {
    const { createServer } = await import("vite")
    const frontend = await createServer({
      mode: inspect ? "inspect" : "development",
      server: {
        host: hostname,
        port,
        strictPort: true,
        proxy: {
          "^/api/auth(?:/|$)": backend.origin,
          "^/settings/account$": backend.origin,
          // Keep the Vite SPA fallback from serving the fixture-only route.
          ...(database === "fixture"
            ? {}
            : { "^/auth/sign-out/?(?:\\?|$)": backend.origin })
        }
      }
    })
    await frontend.listen()
    frontend.printUrls()
  } catch (error) {
    await backend.close()
    throw error
  }
} else {
  process.stdout.write(`${backend.origin}/auth/sign-in\n`)
}
