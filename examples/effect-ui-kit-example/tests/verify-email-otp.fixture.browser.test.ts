import { type APIRequestContext, type APIResponse, request } from "playwright"
import { expect, it, vi } from "vitest"
import { startExample } from "../server/example"

const prefix = "/api/auth"
const sendPath = `${prefix}/email-otp/send-verification-otp`
const verifyPath = `${prefix}/email-otp/verify-email`
const sessionPath = `${prefix}/get-session?disableRefresh=true&disableCookieCache=true`
const purpose = "email-verification"
const genericError = { error: "Verification request not confirmed" }
const registration = {
  name: "Fixture verification",
  email: "verification@example.test",
  username: "fixture.verification",
  password: "synthetic-verification-password"
}
const otherEmail = "other-verification@example.test"

async function withFixture(
  run: (fixture: {
    newCaller: () => Promise<APIRequestContext>
    captures: number
    takeCode: () => string
  }) => Promise<void>,
  capture: boolean | (() => void | Promise<void>) = true
) {
  let code: string | undefined
  let captures = 0
  const example = await startExample({
    port: 0,
    database: "fixture",
    ...(capture && {
      captureVerificationOtp:
        typeof capture === "function"
          ? capture
          : (otp: string) => {
              code = otp
              captures++
            }
    })
  })
  const callers: APIRequestContext[] = []
  try {
    await run({
      async newCaller() {
        const caller = await request.newContext({
          baseURL: example.origin,
          extraHTTPHeaders: { Origin: example.origin },
          maxRedirects: 0
        })
        callers.push(caller)
        return caller
      },
      get captures() {
        return captures
      },
      takeCode() {
        if (!code) throw new Error("No private verification capture")
        const taken = code
        code = undefined
        return taken
      }
    })
  } finally {
    try {
      await Promise.all(callers.map((caller) => caller.dispose()))
    } finally {
      await example.close()
    }
  }
}

async function signUp(caller: APIRequestContext, other = false) {
  const response = await caller.post(`${prefix}/sign-up/email`, {
    data: other
      ? { ...registration, email: otherEmail, username: "fixture.other" }
      : registration
  })
  expect(response.status()).toBe(200)
}

async function session(caller: APIRequestContext) {
  const response = await caller.get(sessionPath)
  expect(response.status()).toBe(200)
  return (await response.json()) as {
    session: { id: string; userId: string }
    user: { id: string; email: string; emailVerified: boolean }
  } | null
}

function send(
  caller: APIRequestContext,
  email = registration.email,
  type = purpose
) {
  return caller.post(sendPath, { data: { email, type } })
}

function confirm(caller: APIRequestContext, otp: string, type?: string) {
  return caller
    .post(verifyPath, { data: { email: registration.email, otp, type } })
    .catch(() => {
      throw new Error("Private verification request failed")
    })
}

async function expectReply(
  response: APIResponse,
  status: number,
  body: Record<string, unknown> = genericError
) {
  expect(response.status()).toBe(status)
  expect(response.headers()["cache-control"]).toBe("no-store")
  expect(response.headers()["location"] === undefined).toBe(true)
  // Assert only booleans so even a regression cannot print a raw provider body.
  const actual: unknown = await response.json().catch(() => null)
  expect(
    actual !== null &&
      typeof actual === "object" &&
      Object.keys(actual).length === Object.keys(body).length &&
      Object.entries(body).every(
        ([key, value]) =>
          Object.hasOwn(actual, key) &&
          (actual as Record<string, unknown>)[key] === value
      )
  ).toBe(true)
}

it("sends and resends only on request and verifies without replacing the signup session", () =>
  withFixture(async (fixture) => {
    const caller = await fixture.newCaller()
    await signUp(caller)
    const before = await session(caller)
    expect(before?.user.email === registration.email).toBe(true)
    expect(before?.user.emailVerified).toBe(false)
    expect(fixture.captures).toBe(0)
    expect((await caller.get("/settings/account")).status()).toBe(200)
    await expectReply(await send(caller), 200, { success: true })
    expect(fixture.captures).toBe(1)
    await expectReply(await send(caller), 200, { success: true })
    expect(fixture.captures).toBe(2)

    const code = fixture.takeCode()
    await expectReply(await confirm(caller, "not-a-code"), 400)
    expect((await session(caller))?.user.emailVerified).toBe(false)
    await expectReply(await confirm(caller, code), 200, { status: true })
    await expectReply(await confirm(caller, code), 400)
    expect((await caller.get("/settings/account")).status()).toBe(200)
    const after = await session(caller)
    expect(
      Boolean(before?.session.id) && after?.session.id === before?.session.id
    ).toBe(true)
    expect(
      after?.user.id === before?.user.id &&
        after?.session.userId === after?.user.id
    ).toBe(true)
    expect(after?.user.email === registration.email).toBe(true)
    expect(after?.user.emailVerified).toBe(true)
    expect(fixture.captures).toBe(2)
  }))

it("denies unowned requests and other purposes without consuming the owner's code", () =>
  withFixture(async (fixture) => {
    const owner = await fixture.newCaller()
    const other = await fixture.newCaller()
    const anonymous = await fixture.newCaller()
    await signUp(owner)
    await signUp(other, true)
    await expectReply(await send(anonymous), 401)
    await expectReply(await send(other), 403)
    await expectReply(await send(owner, registration.email, "sign-in"), 403)
    expect(fixture.captures).toBe(0)
    await expectReply(await send(owner), 200, { success: true })
    const code = fixture.takeCode()
    await expectReply(await confirm(anonymous, code), 401)
    await expectReply(await confirm(other, code), 403)
    await expectReply(await confirm(owner, code, "sign-in"), 403)
    expect((await session(owner))?.user.emailVerified).toBe(false)
    expect((await session(other))?.user.emailVerified).toBe(false)
    expect((await session(anonymous)) === null).toBe(true)
    await expectReply(await confirm(owner, code), 200, { status: true })
    expect((await session(other))?.user.emailVerified).toBe(false)
    expect(fixture.captures).toBe(1)
  }))

it("retains the provider's expiry and failed-attempt limit", () =>
  withFixture(async (fixture) => {
    const caller = await fixture.newCaller()
    await signUp(caller)
    await expectReply(await send(caller), 200, { success: true })
    const expired = fixture.takeCode()
    vi.setSystemTime(Date.now() + 301_000)
    try {
      await expectReply(await confirm(caller, expired), 400)
      expect((await session(caller))?.user.emailVerified).toBe(false)
      await expectReply(await send(caller), 200, { success: true })
      const code = fixture.takeCode()
      for (let attempt = 0; attempt < 3; attempt++) {
        await expectReply(await confirm(caller, "not-a-code"), 400)
      }
      await expectReply(await confirm(caller, code), 403)
      expect((await session(caller))?.user.emailVerified).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  }))

it("keeps the provider origin guard and admits only the two POST paths", () =>
  withFixture(async (fixture) => {
    const caller = await fixture.newCaller()
    await signUp(caller)
    for (const path of [sendPath, verifyPath]) {
      expect((await caller.get(path)).status()).toBe(404)
      expect((await caller.put(path)).status()).toBe(404)
      await expectReply(
        await caller.post(path, {
          headers: { Origin: "https://foreign.example.test" },
          data: { email: registration.email, type: purpose, otp: "not-a-code" }
        }),
        403
      )
    }
    for (const path of [
      "/email-otp/get-verification-otp",
      "/email-otp/check-verification-otp",
      "/sign-in/email-otp",
      "/email-otp/request-password-reset",
      "/email-otp/reset-password",
      "/email-otp/request-email-change",
      "/email-otp/change-email"
    ]) {
      expect((await caller.post(`${prefix}${path}`)).status()).toBe(404)
      expect((await caller.get(`${prefix}${path}`)).status()).toBe(404)
    }
    expect((await caller.get("/auth/verify-email")).status()).toBe(404)
    expect((await session(caller))?.user.emailVerified).toBe(false)
    expect(fixture.captures).toBe(0)
  }))

it("acknowledges a default fixture send without returning any capture", () =>
  withFixture(async (fixture) => {
    const caller = await fixture.newCaller()
    await signUp(caller)
    await expectReply(await send(caller), 200, { success: true })
    expect((await session(caller))?.user.emailVerified).toBe(false)
  }, false))

it.each(["synchronous throw", "Promise rejection"] as const)(
  "acknowledges send without logging a capture %s",
  async (failure) => {
    const consoles = (["error", "warn", "log", "info", "debug"] as const).map(
      (method) => vi.spyOn(console, method).mockImplementation(() => {})
    )
    let captureCalls = 0
    const marker = new Error("Synthetic capture failure marker")
    try {
      await withFixture(
        async (fixture) => {
          const caller = await fixture.newCaller()
          await signUp(caller)
          const response = await send(caller)
          expect(captureCalls).toBe(1)
          await expectReply(response, 200, { success: true })
          expect((await session(caller))?.user.emailVerified).toBe(false)
        },
        () => {
          captureCalls++
          if (failure === "synchronous throw") throw marker
          return Promise.reject(marker)
        }
      )
    } finally {
      const logged = consoles.some((spy) => spy.mock.calls.length > 0)
      for (const spy of consoles) spy.mockRestore()
      expect.soft(logged).toBe(false)
    }
  }
)
