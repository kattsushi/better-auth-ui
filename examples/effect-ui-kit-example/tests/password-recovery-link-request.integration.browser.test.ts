import { expect, it, vi } from "vitest"
import { fixture, startExample } from "../server/example"
import { fixturePasswordlessRecoveryEmail } from "../server/fixture-password-recovery"

const requestPath = "/api/auth/request-password-reset"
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
