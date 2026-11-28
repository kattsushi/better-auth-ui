import { createAuthClient } from "better-auth/client"
import { usernameClient } from "better-auth/client/plugins"
import { Effect, Redacted } from "effect"
import { expect, test } from "vitest"

import { SignUpEmail, signUpEmailLayer } from "../src"

const fields = {
  name: "Fixture User",
  email: "fixture@example.test",
  username: "fixture_user",
  password: " fixture-only "
}
const exchanged = { token: "fixture-token", user: { id: "fixture-new-user" } }

test.each([
  ["matching session", 200, "fixture-new-user", "Accepted", true],
  ["stale session", 200, "fixture-existing-user", "Unconfirmed", true],
  ["provider rejection", 503, null, "Unconfirmed", false],
  ["empty success body", 200, null, "Unconfirmed", false],
  ["unexpected redirect directive", 200, null, "Unconfirmed", false]
] as const)(
  "username-enabled Better Auth transport: %s",
  async (scenario, status, sessionId, tag, reads) => {
    const requests: { path: string; init?: RequestInit | undefined }[] = []
    const auth = createAuthClient({
      baseURL: "https://auth.example.test",
      plugins: [usernameClient()],
      fetchOptions: {
        retry: 1,
        customFetchImpl(input, init) {
          const url = new URL(input instanceof Request ? input.url : input)
          requests.push({ path: url.pathname + url.search, init })
          if (url.pathname === "/api/auth/sign-up/email") {
            if (status !== 200) {
              return Promise.resolve(
                Response.json({ message: "fixture only" }, { status })
              )
            }
            if (scenario === "empty success body") {
              return Promise.resolve(new Response(""))
            }
            if (scenario === "unexpected redirect directive") {
              return Promise.resolve(
                Response.json({ ...exchanged, redirect: true, url: "/" })
              )
            }
            return Promise.resolve(Response.json(exchanged))
          }
          if (url.pathname === "/api/auth/get-session") {
            return Promise.resolve(
              Response.json({
                session: { userId: sessionId, token: "fixture-token" },
                user: { id: sessionId }
              })
            )
          }
          throw new Error("Unexpected fixture request")
        }
      }
    })
    const outcome = await Effect.runPromise(
      SignUpEmail.make({
        name: Redacted.make(fields.name),
        email: Redacted.make(fields.email),
        username: Redacted.make(fields.username),
        password: Redacted.make(fields.password)
      }).effect.pipe(Effect.provide(signUpEmailLayer(auth)))
    )

    const write = { path: "/api/auth/sign-up/email", method: "POST" }
    const read = {
      path: "/api/auth/get-session?disableCookieCache=true&disableRefresh=true",
      method: "GET"
    }
    expect(
      requests.map(({ path, init }) => ({ path, method: init?.method }))
    ).toEqual(reads ? [write, read] : [write])
    expect(requests[0]?.init?.body).toBe(JSON.stringify(fields))
    expect(requests[0]?.init?.redirect).toBe("error")
    if (reads) {
      expect(requests[1]?.init?.cache).toBe("no-store")
      expect(requests[1]?.init?.redirect).toBe("error")
    }
    expect(outcome).toEqual({ _tag: tag })
  }
)
