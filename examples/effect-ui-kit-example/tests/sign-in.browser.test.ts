import { chromium } from "playwright"
import { expect, it } from "vitest"
import { fixture, startExample } from "../server/example"

it("denies anonymous and invalid credentials, then persists the authenticated session on reload", async () => {
  const example = await startExample({ port: 0, database: "fixture" })
  try {
    const executablePath = process.env["CHROMIUM_PATH"]
    const browser = await chromium.launch(
      executablePath ? { executablePath } : {}
    )
    try {
      const page = await browser.newPage()
      const errors: string[] = []
      const inspectorActivity: string[] = []
      page.on("pageerror", (error) => errors.push(error.name))
      page.on("websocket", () => inspectorActivity.push("websocket"))
      page.on("request", (request) => {
        if (/devtools|:4781\//iu.test(request.url()))
          inspectorActivity.push("bridge request")
      })
      const signIn = new URL("/auth/sign-in", example.origin).href
      const account = new URL("/settings/account", example.origin).href
      const denied = await page.request.get(account, { maxRedirects: 0 })
      expect(denied.status()).toBe(303)
      expect(denied.headers()["location"]).toBe("/auth/sign-in")
      await page.goto(signIn)
      await page.getByLabel("Email", { exact: true }).fill(fixture.email)
      const password = page.getByLabel("Password", { exact: true })
      await password.fill("incorrect-synthetic-password")
      await page.getByRole("button", { name: "Show password" }).click()
      expect(await password.getAttribute("type")).toBe("text")
      await page.getByRole("button", { name: "Hide password" }).click()
      expect(await password.getAttribute("type")).toBe("password")
      const rejected = page.waitForResponse((response) =>
        response.url().endsWith("/api/auth/sign-in/email")
      )
      await page.getByRole("button", { name: "Sign In", exact: true }).click()
      expect((await rejected).status()).toBe(401)
      await page
        .getByRole("alert")
        .getByText("Invalid email or password", { exact: true })
        .waitFor()
      expect(page.url()).toBe(signIn)
      expect(
        (await page.request.get(account, { maxRedirects: 0 })).status()
      ).toBe(303)
      await password.fill(fixture.password)
      await page.getByRole("checkbox", { name: "Remember me" }).check()
      await page.getByRole("button", { name: "Sign In", exact: true }).click()
      await page.waitForURL(account)
      await page
        .getByRole("heading", { name: "Account", exact: true })
        .waitFor()
      expect((await page.reload())?.status()).toBe(200)
      await page
        .getByRole("heading", { name: "Account", exact: true })
        .waitFor()
      expect(page.url()).toBe(account)
      expect(errors).toEqual([])
      expect(inspectorActivity).toEqual([])
      const freshPage = await browser.newPage()
      await freshPage.goto(account)
      expect(freshPage.url()).toBe(signIn)
    } finally {
      await browser.close()
    }
  } finally {
    await example.close()
  }
}, 30_000)
