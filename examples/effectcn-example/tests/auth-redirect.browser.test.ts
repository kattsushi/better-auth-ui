import { chromium, type Page } from "playwright"
import { expect, it } from "vitest"
import { fixture, startExample } from "../server/example"

const account = "/settings/account"
const signIn = "/auth/sign-in"
const redirect = "/auth/redirect"
const session = "/api/auth/get-session"
const fixtureMetaName = "effect-ui-fixture-continuation"
const fixtureMeta = `meta[name="${fixtureMetaName}"]`

const withParam = (path: string, key: string, value: string) =>
  `${path}?${new URLSearchParams({ [key]: value })}`

type Scenario = (page: Page, origin: string) => Promise<void>

async function fixturePage(scenario: Scenario) {
  const example = await startExample({ port: 0, database: "fixture" })
  try {
    const executablePath = process.env["CHROMIUM_PATH"]
    const browser = await chromium.launch(
      executablePath ? { executablePath } : {}
    )
    try {
      const page = await browser.newPage()
      const outside: string[] = []
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url())
        if (url.origin === example.origin) return route.continue()
        outside.push(url.origin)
        return route.abort()
      })
      await scenario(page, example.origin)
      expect(outside).toEqual([])
    } finally {
      await browser.close()
    }
  } finally {
    await example.close()
  }
}

async function submitSignIn(
  page: Page,
  label: "Username" | "Email" = "Username"
) {
  await page.getByLabel(label, { exact: true }).fill(fixture.email)
  await page.getByLabel("Password", { exact: true }).fill(fixture.password)
  await page.getByRole("button", { name: "Sign In", exact: true }).click()
}

it("denies Account until Sign In resumes the continuation", async () => {
  await fixturePage(async (page, origin) => {
    const destination = `${account}?tab=profile#details`
    const continuation = withParam(redirect, "next", destination)
    const denied = await page.request.get(origin + destination, {
      maxRedirects: 0
    })
    expect(denied.status()).toBe(303)
    expect(denied.headers()["location"]).toBe(signIn)
    expect(denied.headers()["cache-control"]).toBe("no-store")
    const documents: string[] = []
    const checks: string[] = []
    page.on("request", (request) => {
      const url = new URL(request.url())
      if (request.isNavigationRequest()) documents.push(url.pathname)
      if (
        url.pathname === session &&
        url.searchParams.get("disableRefresh") === "true"
      ) {
        checks.push(request.method())
      }
    })

    const initial = await page.goto(`${origin}${continuation}&unused=note`)
    const returnTo = withParam(signIn, "returnTo", continuation)
    expect(initial?.status()).toBe(200)
    await page.waitForURL(origin + returnTo)
    expect(await page.locator(fixtureMeta).getAttribute("content")).toBe(
      "enabled"
    )
    await submitSignIn(page)
    await page.waitForURL(origin + destination)
    await page.getByRole("heading", { name: "Account", exact: true }).waitFor()
    expect(documents).toEqual([redirect, signIn, redirect, account])
    expect(checks).toEqual(["GET", "GET"])
  })
}, 30_000)

it("ignores a valid return when the fixture marker is absent", async () => {
  await fixturePage(async (page, origin) => {
    const target = withParam(redirect, "next", `${account}?tab=profile#details`)
    const signInUrl = origin + withParam(signIn, "returnTo", target)
    const marker = `<meta name="${fixtureMetaName}" content="enabled">`
    let removed = false
    await page.route(signInUrl, async (route) => {
      const response = await route.fetch({ maxRedirects: 0 })
      const html = await response.text()
      const body = html.replace(marker, "")
      removed = body !== html
      await route.fulfill({ response, body })
    })

    const documents: string[] = []
    page.on("request", (request) => {
      if (request.isNavigationRequest()) {
        documents.push(new URL(request.url()).pathname)
      }
    })
    expect((await page.goto(signInUrl))?.status()).toBe(200)
    expect(removed).toBe(true)
    expect(await page.locator(fixtureMeta).count()).toBe(0)
    const email = page.getByLabel("Email", { exact: true })
    expect(await email.getAttribute("placeholder")).toBe("m@example.com")
    expect(await email.getAttribute("type")).toBe("email")
    expect(await email.getAttribute("autocomplete")).toBe("email")
    await submitSignIn(page, "Email")
    await page.getByRole("heading", { name: "Account", exact: true }).waitFor()
    expect(page.url()).toBe(origin + account)
    expect(documents).toEqual([signIn, account])
  })
}, 30_000)

it("keeps Account as the default for Sign In and redirect", async () => {
  await fixturePage(async (page, origin) => {
    await page.goto(origin + withParam(signIn, "returnTo", "/help"))
    await submitSignIn(page)
    await page.waitForURL(origin + account)

    const unallowed = withParam(redirect, "next", "/help?tab=profile#details")
    expect((await page.goto(origin + unallowed))?.status()).toBe(200)
    await page.waitForURL(origin + account)
    await page.getByRole("heading", { name: "Account", exact: true }).waitFor()
  })
}, 30_000)

it("stays on the continuation when the session is unavailable", async () => {
  await fixturePage(async (page, origin) => {
    const methods: string[] = []
    const documents: string[] = []
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) documents.push(frame.url())
    })
    const sessionUrl = (url: URL) =>
      url.origin === origin && url.pathname === session
    await page.route(sessionUrl, (route) => {
      methods.push(route.request().method())
      const json = { message: "Fixture offline" }
      return route.fulfill({ status: 503, json })
    })
    const url = origin + redirect
    expect((await page.goto(url))?.status()).toBe(200)
    const alert = page.getByRole("alert")
    await alert.waitFor()
    expect(await alert.textContent()).toBe("Could not check your session.")
    expect(await page.getByRole("status", { name: "Loading" }).count()).toBe(0)
    expect(page.url()).toBe(url)
    expect(documents).toEqual([url])
    expect(methods).toEqual(["GET"])
  })
}, 30_000)
