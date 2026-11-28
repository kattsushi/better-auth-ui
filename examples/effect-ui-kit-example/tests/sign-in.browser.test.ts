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
      const email = page.getByLabel("Email", { exact: true })
      const password = page.getByLabel("Password", { exact: true })
      const submit = page.getByRole("button", { name: "Sign In", exact: true })
      await page
        .locator('[data-slot="input-group-addon"]')
        .click({ position: { x: 1, y: 1 } })
      expect(
        await password.evaluate((field) => field === document.activeElement)
      ).toBe(true)
      await submit.click()
      expect(
        await email.evaluate((field) => field === document.activeElement)
      ).toBe(true)
      expect(await page.getByRole("alert").count()).toBe(0)
      const rememberMe = page.getByRole("checkbox", { name: "Remember me" })
      const indicator = rememberMe.locator('[data-slot="checkbox-indicator"]')
      expect(await rememberMe.isChecked()).toBe(false)
      expect(await indicator.isVisible()).toBe(false)
      expect(await rememberMe.getAttribute("data-slot")).toBe("checkbox")
      await email.fill("invalid-email")
      const invalidEmail = page.getByText(
        "Please enter a valid email address",
        { exact: true }
      )
      await invalidEmail.waitFor({ timeout: 4000 })
      await password.focus()
      expect(await invalidEmail.isVisible()).toBe(true)
      await email.fill(fixture.email)
      await invalidEmail.waitFor({ state: "hidden" })
      await submit.click()
      expect(
        await password.evaluate((field) => field === document.activeElement)
      ).toBe(true)
      await password.fill("x")
      const shortPassword = page.getByText("Must be at least 8 characters", {
        exact: true
      })
      await shortPassword.waitFor({ timeout: 4000 })
      await password.fill("incorrect-synthetic-password")
      await shortPassword.waitFor({ state: "hidden" })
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
      await rememberMe.check()
      expect(await indicator.isVisible()).toBe(true)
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

it("matches the real Nova shell, mobile gutter, and dark palette", async () => {
  const example = await startExample({ port: 0, database: "fixture" })
  try {
    const executablePath = process.env["CHROMIUM_PATH"]
    const browser = await chromium.launch(
      executablePath ? { executablePath } : {}
    )
    try {
      const page = await browser.newPage({
        viewport: { width: 375, height: 812 },
        colorScheme: "dark"
      })
      await page.goto(new URL("/auth/sign-in", example.origin).href)
      const card = page.locator('[data-slot="card"]')
      await card.waitFor()
      expect(
        await card.evaluate((element) => ({
          width: element.getBoundingClientRect().width,
          background: getComputedStyle(element).backgroundColor,
          pageBackground: getComputedStyle(document.body).backgroundColor,
          mode: document.documentElement.dataset["mode"]
        }))
      ).toEqual({
        width: 343,
        background: "oklch(0.205 0 0)",
        pageBackground: "oklch(0.145 0 0)",
        mode: "dark"
      })
      const header = page.getByRole("banner")
      expect(await header.innerText()).toBe("BETTER-AUTH. UI")
      const [cardBox, headerBox] = await Promise.all([
        card.boundingBox(),
        header.boundingBox()
      ])
      expect(cardBox).not.toBeNull()
      expect(headerBox).not.toBeNull()
      if (cardBox && headerBox) {
        expect(headerBox.height).toBe(75)
        expect(
          Math.abs(
            cardBox.y + cardBox.height / 2 - (812 + headerBox.height) / 2
          )
        ).toBeLessThan(1)
      }
    } finally {
      await browser.close()
    }
  } finally {
    await example.close()
  }
})
