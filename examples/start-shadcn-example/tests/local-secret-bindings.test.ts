import { expect, it } from "vitest"
import { localWorkerOptions } from "../vite.config"

it("declares names only for the development Worker, never preview or build", () => {
  expect(
    localWorkerOptions({ command: "serve", isPreview: false })
  ).toMatchObject({
    viteEnvironment: { name: "ssr" },
    config: {
      env: {
        DATABASE_URL: { type: "secret" },
        BETTER_AUTH_SECRET: { type: "secret" }
      }
    }
  })
  expect(localWorkerOptions({ command: "serve", isPreview: true })).toEqual({
    viteEnvironment: { name: "ssr" }
  })
  expect(localWorkerOptions({ command: "build" })).toEqual({
    viteEnvironment: { name: "ssr" }
  })
})
