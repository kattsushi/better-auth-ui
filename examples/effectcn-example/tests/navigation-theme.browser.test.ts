import { chromium } from "playwright"
import { expect, it } from "vitest"
import { startExample } from "../server/example"

it.each([
  { system: "dark", saved: undefined, expected: "dark" },
  { system: "light", saved: "Dark", expected: "dark" },
  { system: "dark", saved: "Light", expected: "light" }
] as const)(
  "paints $expected before the app bundle on navigation (system $system, choice $saved)",
  async ({ system, saved, expected }) => {
    const app = await startExample({ port: 0, database: "fixture" })
    try {
      const executablePath = process.env["CHROMIUM_PATH"]
      const browser = await chromium.launch(
        executablePath ? { executablePath } : {}
      )
      try {
        const page = await browser.newPage({ colorScheme: system })
        await page.goto(app.origin)
        if (saved) {
          await page
            .getByRole("banner")
            .getByRole("button", { name: "Account", exact: true })
            .click()
          const theme = page.getByRole("tab", { name: saved, exact: true })
          await theme.click()
          expect(await theme.getAttribute("aria-selected")).toBe("true")
        }
        const writes: string[] = []
        page.on("request", (request) => {
          if (request.method() === "POST") writes.push(request.method())
        })
        let blocked = 0
        await page.route("**/assets/index-*.js", async (route) => {
          blocked++
          await route.abort()
        })
        const signIn = await page.goto(`${app.origin}/auth/sign-in`)
        expect(signIn?.status()).toBe(200)
        expect(blocked).toBeGreaterThan(0)
        expect(await page.locator("#app form").count()).toBe(0)
        expect(await page.locator("html").getAttribute("data-mode")).toBe(
          expected
        )
        expect(
          await page
            .locator("html")
            .evaluate((root) => getComputedStyle(root).colorScheme)
        ).toBe(expected)
        expect(writes).toEqual([])
      } finally {
        await browser.close()
      }
    } finally {
      await app.close()
    }
  },
  20_000
)
