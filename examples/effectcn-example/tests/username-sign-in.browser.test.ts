import { chromium } from "playwright"
import { expect, it } from "vitest"
import { fixture, startExample } from "../server/example"

const username = "fixture.account"
const routed = "/auth/sign-in"
const direct = "/auth/sign-in?view=document"

it.each([routed, direct])(
  "shows the Username or email field at %s",
  async (path) => {
    const app = await startExample({ port: 0, database: "fixture" })
    try {
      const executablePath = process.env["CHROMIUM_PATH"]
      const browser = await chromium.launch(
        executablePath ? { executablePath } : {}
      )
      try {
        const page = await browser.newPage()
        expect((await page.goto(app.origin + path))?.status()).toBe(200)
        const form = page.getByRole("form", { name: "Sign In", exact: true })
        const field = form.getByRole("textbox", { name: /^(Email|Username)$/u })
        expect(await field.getAttribute("placeholder")).toBe(
          "Username or email"
        )
        expect(await field.getAttribute("type")).toBe("text")
        expect(await field.getAttribute("autocomplete")).toBe("username")
        expect(
          await form
            .getByRole("textbox", { name: "Username", exact: true })
            .count()
        ).toBe(1)
      } finally {
        await browser.close()
      }
    } finally {
      await app.close()
    }
  }
)

it.each([
  { path: routed, identity: username, field: "username", other: "email" },
  { path: routed, identity: fixture.email, field: "email", other: "username" },
  { path: direct, identity: username, field: "username", other: "email" },
  { path: direct, identity: fixture.email, field: "email", other: "username" }
] as const)(
  "signs in with $field at $path using one matching endpoint",
  async ({ path, identity, field, other }) => {
    const app = await startExample({ port: 0, database: "fixture" })
    try {
      const executablePath = process.env["CHROMIUM_PATH"]
      const browser = await chromium.launch(
        executablePath ? { executablePath } : {}
      )
      try {
        const page = await browser.newPage()
        expect((await page.goto(app.origin + path))?.status()).toBe(200)
        const form = page.getByRole("form", { name: "Sign In", exact: true })
        await form
          .getByRole("textbox", { name: /^(Email|Username)$/u })
          .fill(`  ${identity}  `)
        await form
          .getByLabel("Password", { exact: true })
          .fill(fixture.password)
        const posts: string[] = []
        page.on("request", (request) => {
          const endpoint = new URL(request.url()).pathname
          if (
            request.method() === "POST" &&
            endpoint.startsWith("/api/auth/sign-in/")
          )
            posts.push(endpoint)
        })
        const endpoint = `/api/auth/sign-in/${field}`
        const [response] = await Promise.all([
          page.waitForResponse(
            (result) => new URL(result.url()).pathname === endpoint,
            { timeout: 4000 }
          ),
          form.getByRole("button", { name: "Sign In", exact: true }).click()
        ])
        expect(response.status()).toBe(200)
        const payload = response.request().postDataJSON() as Record<
          string,
          unknown
        >
        expect(payload[field]).toBe(identity)
        expect(payload).not.toHaveProperty(other)
        expect(payload["password"] === fixture.password).toBe(true)
        await page.waitForURL(`${app.origin}/settings/account`)
        expect(posts).toEqual([endpoint])
      } finally {
        await browser.close()
      }
    } finally {
      await app.close()
    }
  }
)
