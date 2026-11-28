import { chromium } from "playwright"
import { expect, it } from "vitest"
import { startExample } from "../server/example"

it("registers from the fixture form and keeps only its browser authorized after reload", async () => {
  const example = await startExample({ port: 0, database: "fixture" })
  try {
    const executablePath = process.env["CHROMIUM_PATH"]
    const browser = await chromium.launch(
      executablePath ? { executablePath } : {}
    )
    try {
      const page = await browser.newPage()
      const signUp = new URL("/auth/sign-up", example.origin).href
      const account = new URL("/settings/account", example.origin).href
      const endpoint = new URL("/api/auth/sign-up/email", example.origin).href
      const posts: string[] = []
      page.on("request", (request) => {
        if (request.method() === "POST") posts.push(request.url())
      })

      expect((await page.goto(signUp))?.status()).toBe(200)
      const form = page.getByRole("form", { name: "Sign Up" })
      const submit = form.getByRole("button", { name: "Sign Up" })
      const inputs = form.locator("input")
      const names = await inputs.evaluateAll((elements) => {
        return elements.map((input) => input.getAttribute("name"))
      })
      expect(names).toEqual(["name", "email", "username", "password"])
      const prefix = form.locator('[data-align="inline-start"]')
      expect(await prefix.textContent()).toBe("@")
      const name = form.getByLabel("Name", { exact: true })
      await submit.click()
      expect(
        await name.evaluate((input) => input === document.activeElement)
      ).toBe(true)
      expect(posts).toEqual([])
      const email = "browser-registration@example.test"
      const username = "browser.registration"
      await name.fill("Browser registration")
      await form.getByLabel("Email", { exact: true }).fill(email)
      await form.getByLabel("Username", { exact: true }).fill(username)
      await form
        .getByLabel("Password", { exact: true })
        .fill(" synthetic-browser-password ")
      await submit.click()
      await page.waitForURL(account)
      expect((await page.reload())?.status()).toBe(200)
      await page
        .getByRole("heading", { name: "Account", exact: true })
        .waitFor()

      const session = await page.request.get(
        new URL(
          "/api/auth/get-session?disableCookieCache=true&disableRefresh=true",
          example.origin
        ).href
      )
      expect(session.status()).toBe(200)
      const { user } = (await session.json()) as {
        user?: { email?: unknown; username?: unknown; emailVerified?: unknown }
      }
      expect(
        user?.email === email &&
          user.username === username &&
          user.emailVerified === false
      ).toBe(true)
      expect(posts).toEqual([endpoint])

      const fresh = await browser.newPage()
      const denied = await fresh.request.get(account, { maxRedirects: 0 })
      expect(denied.status()).toBe(303)
      expect(denied.headers()["location"]).toBe("/auth/sign-in")
      await fresh.goto(account)
      expect(new URL(fresh.url()).pathname).toBe("/auth/sign-in")
    } finally {
      await browser.close()
    }
  } finally {
    await example.close()
  }
}, 30_000)
