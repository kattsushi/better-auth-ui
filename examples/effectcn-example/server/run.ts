import { readFile } from "node:fs/promises"
import { fixtureContinuationMeta } from "../src/auth-redirect.ts"
import { passwordRecoveryOtpPath } from "../src/password-recovery-otp-route.ts"
import {
  addPublicNavigationMarker,
  isPublicNavigationPath
} from "../src/public-navigation-meta.ts"
import { verifyEmailLinkPath } from "../src/verify-email-link-route.ts"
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
      plugins: [
        {
          name: "effect-ui-direct-fixture-pages",
          configureServer(server) {
            // Do not let the SPA fallback serve private direct-fixture pages.
            server.middlewares.use((request, response, next) => {
              const path = request.url?.split("?", 1)[0]
              if (
                path !== verifyEmailLinkPath &&
                path !== `${verifyEmailLinkPath}/` &&
                path !== passwordRecoveryOtpPath &&
                path !== `${passwordRecoveryOtpPath}/`
              ) {
                next()
                return
              }
              response
                .writeHead(404, {
                  "Cache-Control": "no-store",
                  "Referrer-Policy": "no-referrer"
                })
                .end()
            })
          }
        },
        database === "fixture" && {
          name: "effect-ui-fixture-continuation",
          configureServer(server) {
            server.middlewares.use((request, response, next) => {
              const path = request.url
              if (
                request.method !== "GET" ||
                !path ||
                !isPublicNavigationPath(path)
              ) {
                next()
                return
              }
              const headers = new Headers()
              if (request.headers.cookie)
                headers.set("Cookie", request.headers.cookie)
              void (async () => {
                try {
                  if (!(await backend.canUsePublicNavigation(headers))) {
                    next()
                    return
                  }
                  const index = await readFile(
                    new URL("../index.html", import.meta.url),
                    "utf8"
                  )
                  const html = await server.transformIndexHtml(
                    path,
                    addPublicNavigationMarker(index)
                  )
                  response.writeHead(200, {
                    "Content-Type": "text/html; charset=utf-8",
                    "Cache-Control": "no-store"
                  })
                  response.end(html)
                } catch (error) {
                  next(error)
                }
              })()
            })
          },
          transformIndexHtml: () => [
            {
              tag: "meta",
              attrs: fixtureContinuationMeta,
              injectTo: "head"
            }
          ]
        }
      ],
      server: {
        host: hostname,
        port,
        strictPort: true,
        proxy: {
          "^/api/auth(?:/|$)": backend.origin,
          "^/settings/account(?:\\?|$)": backend.origin,
          // Keep the Vite SPA fallback from serving fixture-only routes.
          ...(database === "fixture"
            ? {}
            : {
                "^/auth/(?:sign-out|redirect|sign-up|verify-email)/?(?:\\?|$)":
                  backend.origin
              })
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
