import { createAuthClient } from "better-auth/client"
import { usernameClient } from "better-auth/client/plugins"
import { Effect, Redacted } from "effect"
import { describe, expect, test } from "vitest"

import * as sdk from "../src"

const name = " Fixture User "
const email = " Fixture@Example.Test "
const normalizedEmail = "fixture@example.test"
const password = " fixture-only "
const user = { id: "fixture-new-user" }
const exchange = { token: "fixture-token", user }
const session = { user, session: { userId: user.id } }
const breach = { code: "PASSWORD_COMPROMISED" }
const writePath = "/api/auth/sign-up/email"
const readPath =
  "/api/auth/get-session?disableCookieCache=true&disableRefresh=true"

function fixture(
  write: () => Response | Promise<Response>,
  read = () => Response.json(session)
) {
  const requests: { path: string; init?: RequestInit | undefined }[] = []
  const auth = createAuthClient({
    baseURL: "https://auth.example.test",
    fetchOptions: {
      retry: 1,
      customFetchImpl(input, init) {
        const url = new URL(input instanceof Request ? input.url : input)
        requests.push({ path: url.pathname + url.search, init })
        if (url.pathname === writePath) return Promise.resolve(write())
        if (url.pathname === "/api/auth/get-session") {
          return Promise.resolve(read())
        }
        throw new Error("Unexpected fixture request")
      }
    }
  })
  return { auth, requests }
}

function args(
  fields: Partial<{ name: string; email: string; password: string }> = {}
) {
  return {
    name: Redacted.make(fields.name ?? name),
    email: Redacted.make(fields.email ?? email),
    password: Redacted.make(fields.password ?? password)
  }
}

type Scenario = {
  tag: "Accepted" | "Unconfirmed" | "PasswordCompromised"
  read?: boolean
  password?: string
  body?: object
  status?: number
  throws?: boolean
  session?: object
  sessionStatus?: number
}

const scenarios: [string, Scenario][] = [
  ["matching session", { tag: "Accepted", read: true }],
  [
    "minimum password length",
    { tag: "Accepted", read: true, password: "a".repeat(8) }
  ],
  [
    "maximum password length",
    { tag: "Accepted", read: true, password: "a".repeat(128) }
  ],
  [
    "stale session",
    {
      tag: "Unconfirmed",
      read: true,
      session: { ...session, session: { userId: "fixture-old-user" } }
    }
  ],
  [
    "mismatched session user",
    {
      tag: "Unconfirmed",
      read: true,
      session: { ...session, user: { id: "fixture-old-user" } }
    }
  ],
  [
    "no token before verification",
    { tag: "Unconfirmed", body: { user, token: null } }
  ],
  ["empty token", { tag: "Unconfirmed", body: { user, token: "" } }],
  [
    "empty user id",
    { tag: "Unconfirmed", body: { ...exchange, user: { id: "" } } }
  ],
  ["exact code", { tag: "PasswordCompromised", body: breach, status: 400 }],
  [
    "nested exact code",
    { tag: "PasswordCompromised", body: { error: breach }, status: 400 }
  ],
  [
    "near miss",
    {
      tag: "Unconfirmed",
      body: { code: "password_compromised", message: breach.code },
      status: 400
    }
  ],
  [
    "over-nested code",
    { tag: "Unconfirmed", body: { error: { error: breach } }, status: 400 }
  ],
  ["non-400 error", { tag: "Unconfirmed", body: breach, status: 503 }],
  ["write redirect status", { tag: "Unconfirmed", body: breach, status: 302 }],
  [
    "write error redirect directive",
    { tag: "Unconfirmed", body: { ...breach, redirect: true }, status: 400 }
  ],
  [
    "write success redirect directive",
    { tag: "Unconfirmed", body: { ...exchange, redirect: true, url: "/" } }
  ],
  ["write transport exception", { tag: "Unconfirmed", throws: true }],
  [
    "session error",
    { tag: "Unconfirmed", read: true, session: breach, sessionStatus: 400 }
  ],
  [
    "session redirect directive",
    {
      tag: "Unconfirmed",
      read: true,
      session: { ...session, redirect: true, url: "/" }
    }
  ]
]

describe.each(["SignUpWithEmail", "SignUpWithEmailDetailed"] as const)(
  "%s with vanilla Better Auth",
  (command) => {
    function run(auth: ReturnType<typeof fixture>["auth"], input = args()) {
      return command === "SignUpWithEmail"
        ? Effect.runPromise(
            sdk.SignUpWithEmail.make(input).effect.pipe(
              Effect.provide(sdk.signUpWithEmailLayer(auth))
            )
          )
        : Effect.runPromise(
            sdk.SignUpWithEmailDetailed.make(input).effect.pipe(
              Effect.provide(sdk.signUpWithEmailDetailedLayer(auth))
            )
          )
    }

    test.each(scenarios)("%s", async (_, example) => {
      const { auth, requests } = fixture(
        () =>
          example.throws
            ? Promise.reject({ ...breach, status: 400 })
            : Response.json(example.body ?? exchange, {
                status: example.status ?? 200
              }),
        () =>
          Response.json(example.session ?? session, {
            status: example.sessionStatus ?? 200
          })
      )
      const candidate = example.password ?? password
      const outcome = await run(auth, args({ password: candidate }))
      expect(outcome).toEqual({
        _tag:
          command === "SignUpWithEmail" && example.tag === "PasswordCompromised"
            ? "Unconfirmed"
            : example.tag
      })
      const write = {
        path: writePath,
        method: "POST",
        redirect: "error",
        cache: "no-store"
      }
      const read = {
        path: readPath,
        method: "GET",
        redirect: "error",
        cache: "no-store"
      }
      expect(
        requests.map(({ path, init }) => ({
          path,
          method: init?.method,
          redirect: init?.redirect,
          cache: init?.cache
        }))
      ).toEqual(example.read ? [write, read] : [write])
      const encoded = requests[0]?.init?.body
      if (typeof encoded !== "string") throw new TypeError("Expected JSON")
      const body: unknown = JSON.parse(encoded)
      if (!body || typeof body !== "object") {
        throw new TypeError("Expected a JSON object")
      }
      expect(Object.keys(body).sort()).toEqual(["email", "name", "password"])
      expect("name" in body && body.name === name).toBe(true)
      expect("email" in body && body.email === normalizedEmail).toBe(true)
      expect("password" in body && body.password === candidate).toBe(true)
      if (example.read) expect(requests[1]?.init?.body).toBeNull()
    })

    test.each([
      ["blank name", { name: " " }],
      ["blank email", { email: " " }],
      ["short password", { password: "a".repeat(7) }],
      ["long password", { password: "a".repeat(129) }]
    ] as const)("rejects %s before making requests", async (_, fields) => {
      const { auth, requests } = fixture(() => Response.json(exchange))
      expect(await run(auth, args(fields))).toEqual({ _tag: "Rejected" })
      expect(requests.length).toBe(0)
    })
  }
)

test("both Username commands still reject blank usernames", async () => {
  let requests = 0
  const auth = createAuthClient({
    baseURL: "https://auth.example.test",
    plugins: [usernameClient()],
    fetchOptions: {
      customFetchImpl() {
        requests++
        throw new Error("Unexpected fixture request")
      }
    }
  })
  const input = { ...args(), username: Redacted.make(" ") }
  expect(
    await Effect.runPromise(
      sdk.SignUpEmail.make(input).effect.pipe(
        Effect.provide(sdk.signUpEmailLayer(auth))
      )
    )
  ).toEqual({ _tag: "Rejected" })
  expect(
    await Effect.runPromise(
      sdk.SignUpEmailDetailed.make(input).effect.pipe(
        Effect.provide(sdk.signUpEmailDetailedLayer(auth))
      )
    )
  ).toEqual({ _tag: "Rejected" })
  expect(requests).toBe(0)
})
