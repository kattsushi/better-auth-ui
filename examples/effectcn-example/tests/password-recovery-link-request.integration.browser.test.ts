import { expect, it, vi } from "vitest"
import { fixture, startExample } from "../server/example"
import { fixturePasswordlessRecoveryEmail } from "../server/fixture-password-recovery"

const requestPath = "/api/auth/request-password-reset"
const confirmationPath = "/api/auth/reset-password"
const resetPage = "/auth/reset-password"
const otpPath = "/api/auth/email-otp/request-password-reset"
const ownershipPath = "/api/auth/send-verification-email"
const accepted = '{"status":true}'
const failure = '{"error":"Password recovery not confirmed"}'

async function withFixture(
  options: Omit<Parameters<typeof startExample>[0], "database" | "port">,
  exercise: (origin: string) => Promise<void>
) {
  const server = await startExample({
    database: "fixture",
    port: 0,
    ...options
  })
  try {
    await exercise(server.origin)
  } finally {
    await server.close()
  }
}

async function call(origin: string, path: string, init: RequestInit = {}) {
  try {
    return await fetch(`${origin}${path}`, {
      ...init,
      redirect: "manual",
      signal: AbortSignal.timeout(4000)
    })
  } catch {
    throw new Error("Loopback fixture request failed")
  }
}

const json = (body: object, headers: Record<string, string>): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(body)
})

function requestReset(
  origin: string,
  email = fixture.email,
  headers?: Record<string, string>,
  redirectTo = resetPage
) {
  return call(
    origin,
    requestPath,
    json({ email, redirectTo }, headers ?? { Origin: origin })
  )
}

async function expectPublic(
  response: Response,
  status: number,
  body: string,
  privateResponse = true
) {
  expect(response.status).toBe(status)
  expect(response.headers.has("Location")).toBe(false)
  expect(response.headers.has("Set-Cookie")).toBe(false)
  if (privateResponse) {
    expect(response.headers.get("Cache-Control") === "no-store").toBe(true)
    expect(response.headers.get("Referrer-Policy") === "no-referrer").toBe(true)
  }
  // Do not put an unexpected response body in assertion diagnostics.
  expect((await response.text()) === body).toBe(true)
}

it("acknowledges eligible, missing and passwordless addresses identically but captures only the eligible request", async () => {
  let fixtureOrigin: string | undefined
  let captures = 0
  let metadataMatches = false
  await withFixture(
    {
      capturePasswordRecoveryLink(value) {
        const url = new URL(value)
        metadataMatches =
          url.origin === fixtureOrigin &&
          url.searchParams.get("callbackURL") === resetPage
        captures++
      }
    },
    async (origin) => {
      fixtureOrigin = origin
      expect(captures).toBe(0)
      await expectPublic(
        await requestReset(origin, "missing-recovery@example.test"),
        200,
        accepted
      )
      await expectPublic(
        await requestReset(origin, fixturePasswordlessRecoveryEmail),
        200,
        accepted
      )
      expect(captures).toBe(0)
      await expectPublic(await requestReset(origin), 200, accepted)
      expect(captures).toBe(1)
      expect(metadataMatches).toBe(true)
    }
  )
})

it("leaves the request closed by default and when publicOrigin is set", async () => {
  await withFixture({}, async (origin) => {
    await expectPublic(await requestReset(origin), 404, "", false)
  })
  let captures = 0
  await withFixture(
    {
      publicOrigin: "http://127.0.0.1:3100",
      capturePasswordRecoveryLink: () => {
        captures++
      }
    },
    async (origin) => {
      await expectPublic(await requestReset(origin), 404, "", false)
      expect(captures).toBe(0)
    }
  )
})

it("requires an independent direct-fixture opt-in for link confirmation", async () => {
  const emptyConfirmation = (origin: string) =>
    call(origin, confirmationPath, json({}, { Origin: origin }))
  await withFixture({}, async (origin) => {
    await expectPublic(await emptyConfirmation(origin), 404, "", false)
  })
  let siblingCaptures = 0
  await withFixture(
    {
      capturePasswordRecoveryOtp: () => {
        siblingCaptures++
      }
    },
    async (origin) => {
      await expectPublic(await emptyConfirmation(origin), 404, "", false)
      expect(siblingCaptures).toBe(0)
    }
  )
  await withFixture(
    {
      enablePasswordRecoveryLinkCompletion: true,
      publicOrigin: "http://127.0.0.1:3100"
    },
    async (origin) => {
      await expectPublic(await emptyConfirmation(origin), 404, "", false)
    }
  )
  await withFixture(
    { enablePasswordRecoveryLinkCompletion: true },
    async (origin) => {
      await expectPublic(await emptyConfirmation(origin), 400, failure)
      await expectPublic(await requestReset(origin), 404, "", false)
      await expectPublic(await call(origin, confirmationPath), 404, "", false)
      await expectPublic(await call(origin, resetPage), 404, "", false)
    }
  )
})

it("confirms an eligible reset over direct SQLite without signing in", async () => {
  if (
    ["DEBUG", "DEBUG_FILE", "NODE_DEBUG", "NODE_DEBUG_NATIVE", "PWDEBUG"].some(
      (name) => process.env[name]
    )
  )
    throw new Error("Disable diagnostic output for the private fixture")

  const handoff: { captureCount: number; value?: string } = { captureCount: 0 }
  const unrelatedEmail = "unrelated-recovery@example.test"
  const newPassword = "synthetic-replacement-password"
  try {
    await withFixture(
      {
        enablePasswordRecoveryLinkCompletion: true,
        capturePasswordRecoveryLink(value) {
          handoff.captureCount++
          handoff.value = value
        }
      },
      async (origin) => {
        const post = (
          path: string,
          body: object,
          headers: Record<string, string> = {}
        ) => call(origin, path, json(body, { Origin: origin, ...headers }))
        const signIn = (email: string, password: string) =>
          post("/api/auth/sign-in/email", { email, password })
        const cookieFor = async (email: string) => {
          const reply = await signIn(email, fixture.password)
          expect(reply.status).toBe(200)
          const cookie = reply.headers
            .getSetCookie()
            .map((value) => value.split(";", 1)[0])
            .join("; ")
          if (!cookie) throw new Error("Missing synthetic sign-in cookie")
          return cookie
        }
        const session = (cookie: string) =>
          call(
            origin,
            "/api/auth/get-session?disableCookieCache=true&disableRefresh=true",
            { headers: { Cookie: cookie } }
          )
        const before = async (cookie: string, email: string) => {
          const reply = await session(cookie)
          expect(reply.status).toBe(200)
          const result: unknown = await reply.json().catch(() => null)
          return (
            typeof result === "object" &&
            result !== null &&
            "user" in result &&
            typeof result.user === "object" &&
            result.user !== null &&
            "email" in result.user &&
            result.user.email === email
          )
        }
        const registered = await post("/api/auth/sign-up/email", {
          name: "Unrelated fixture",
          email: unrelatedEmail,
          username: "unrelated.fixture",
          password: fixture.password
        })
        expect(registered.status).toBe(200)
        const first = await cookieFor(fixture.email)
        const second = await cookieFor(fixture.email)
        const unrelated = await cookieFor(unrelatedEmail)
        expect(first !== second).toBe(true)
        expect(await before(first, fixture.email)).toBe(true)
        expect(await before(second, fixture.email)).toBe(true)
        expect(await before(unrelated, unrelatedEmail)).toBe(true)
        await expectPublic(
          await post(confirmationPath, {}, { Cookie: first }),
          403,
          failure
        )
        await expectPublic(await requestReset(origin), 200, accepted)
        expect(handoff.captureCount).toBe(1)
        const value = handoff.value
        delete handoff.value
        if (!value) throw new Error("Missing private fixture delivery")
        let token: string | undefined
        try {
          const delivery = new URL(value)
          if (
            delivery.origin === origin &&
            delivery.pathname.startsWith(`${confirmationPath}/`)
          )
            token = delivery.pathname.split("/").at(-1)
        } catch {
          throw new Error("Invalid private fixture delivery")
        }
        if (!token) throw new Error("Missing private confirmation input")
        const reply = await post(confirmationPath, { token, newPassword })
        await expectPublic(reply, 200, accepted)
        for (const cookie of [first, second]) {
          const result = await session(cookie)
          expect(result.status).toBe(200)
          expect((await result.text()) === "null").toBe(true)
        }
        expect(await before(unrelated, unrelatedEmail)).toBe(true)
        expect((await signIn(unrelatedEmail, fixture.password)).status).toBe(
          200
        )
        const updated = await signIn(fixture.email, newPassword)
        expect(updated.status).toBe(200)
        const result: unknown = await updated.json().catch(() => null)
        expect(
          typeof result === "object" &&
            result !== null &&
            "user" in result &&
            typeof result.user === "object" &&
            result.user !== null &&
            "emailVerified" in result.user &&
            result.user.emailVerified === false
        ).toBe(true)
      }
    )
  } finally {
    delete handoff.value
  }
})

it("declines ordinary invalid admission and keeps the landing and completion routes closed", async () => {
  let captures = 0
  await withFixture(
    {
      capturePasswordRecoveryLink: () => {
        captures++
      }
    },
    async (origin) => {
      for (const headers of [
        {},
        { Origin: "http://127.0.0.1:1" },
        { Origin: origin, "Sec-Fetch-Site": "cross-site" },
        { Origin: origin, Authorization: "Bearer synthetic" },
        {
          Origin: origin,
          Cookie: "better-auth-effect-example.session_token=synthetic"
        }
      ] satisfies Record<string, string>[]) {
        await expectPublic(
          await requestReset(origin, fixture.email, headers),
          403,
          failure
        )
      }
      await expectPublic(
        await requestReset(
          origin,
          fixture.email,
          { Origin: origin },
          "/auth/sign-in"
        ),
        400,
        failure
      )
      await expectPublic(
        await call(
          origin,
          `${requestPath}?source=fixture`,
          json(
            { email: fixture.email, redirectTo: resetPage },
            { Origin: origin }
          )
        ),
        404,
        failure
      )
      await expectPublic(await call(origin, requestPath), 404, "", false)
      await expectPublic(await call(origin, resetPage), 404, "", false)
      await expectPublic(
        await call(
          origin,
          otpPath,
          json({ email: fixture.email }, { Origin: origin })
        ),
        404,
        "",
        false
      )
      await expectPublic(
        await call(origin, "/api/auth/reset-password/never-issued"),
        404,
        "",
        false
      )
      await expectPublic(
        await call(origin, "/api/auth/reset-password", { method: "POST" }),
        404,
        "",
        false
      )
      expect(captures).toBe(0)
    }
  )
})

it("acknowledges a validated private capture rejection without retry or diagnostics", async () => {
  let captures = 0
  await withFixture(
    {
      capturePasswordRecoveryLink: () => {
        captures++
        return Promise.reject(new Error("Synthetic capture failed"))
      }
    },
    async (origin) => {
      let diagnostics = 0
      const suppress = () => {
        diagnostics++
      }
      const error = vi.spyOn(console, "error").mockImplementation(suppress)
      const warn = vi.spyOn(console, "warn").mockImplementation(suppress)
      try {
        await expectPublic(
          await requestReset(origin, "missing-recovery@example.test"),
          200,
          accepted
        )
        expect(captures).toBe(0)
        await expectPublic(
          await requestReset(origin, fixturePasswordlessRecoveryEmail),
          200,
          accepted
        )
        expect(captures).toBe(0)
        await expectPublic(await requestReset(origin), 200, accepted)
      } finally {
        error.mockRestore()
        warn.mockRestore()
      }
      expect(captures).toBe(1)
      expect(diagnostics).toBe(0)
    }
  )
})

it("keeps OTP recovery and signed-in ownership requests independent with link recovery enabled", async () => {
  const captures = { link: 0, otp: 0, ownership: 0 }
  await withFixture(
    {
      capturePasswordRecoveryLink: () => {
        captures.link++
      },
      capturePasswordRecoveryOtp: () => {
        captures.otp++
      },
      captureVerificationLink: () => {
        captures.ownership++
      }
    },
    async (origin) => {
      const headers = { Origin: origin }
      await expectPublic(await requestReset(origin), 200, accepted)
      expect(captures).toEqual({ link: 1, otp: 0, ownership: 0 })
      await expectPublic(
        await call(origin, otpPath, json({ email: fixture.email }, headers)),
        200,
        '{"success":true}'
      )
      expect(captures).toEqual({ link: 1, otp: 1, ownership: 0 })
      const login = await call(
        origin,
        "/api/auth/sign-in/email",
        json({ email: fixture.email, password: fixture.password }, headers)
      )
      expect(login.status).toBe(200)
      const cookie = login.headers
        .getSetCookie()
        .map((entry) => entry.split(";", 1)[0])
        .join("; ")
      expect(Boolean(cookie)).toBe(true)
      await login.body?.cancel()
      await expectPublic(
        await call(
          origin,
          ownershipPath,
          json({ email: fixture.email }, { ...headers, Cookie: cookie })
        ),
        200,
        accepted
      )
      expect(captures).toEqual({ link: 1, otp: 1, ownership: 1 })
    }
  )
})
