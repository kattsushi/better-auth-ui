import { createAuthClient } from "better-auth/client"
import { Effect, Layer, Redacted } from "effect"
import { expect, it } from "vitest"
import {
  AuthSettings,
  SessionStatus,
  SignInEmail,
  SignOut,
  authLayer
} from "../src"

it("composes Sign In, session status, and Sign Out from one app client", async () => {
  let signedIn = false
  const subject = "synthetic-account"
  const requests: string[] = []
  const authClient = createAuthClient({
    baseURL: "http://127.0.0.1:9",
    fetchOptions: {
      customFetchImpl: (input) => {
        const { pathname } = new URL(
          input instanceof Request ? input.url : String(input)
        )
        requests.push(pathname)
        switch (pathname) {
          case "/api/auth/sign-in/email": {
            signedIn = true
            return Promise.resolve(Response.json({ user: { id: subject } }))
          }
          case "/api/auth/get-session": {
            return Promise.resolve(
              Response.json(
                signedIn
                  ? { session: { userId: subject }, user: { id: subject } }
                  : null
              )
            )
          }
          case "/api/auth/sign-out": {
            signedIn = false
            return Promise.resolve(Response.json({ success: true }))
          }
          default: {
            return Promise.reject(
              new Error(`Unexpected fixture route: ${pathname}`)
            )
          }
        }
      }
    }
  })
  const layers = Layer.mergeAll(
    SignInEmail.layer,
    SessionStatus.layer,
    SignOut.layer
  ).pipe(Layer.provideMerge(authLayer({ authClient })))

  await Effect.runPromise(
    Effect.gen(function* () {
      const settings = yield* AuthSettings
      expect(settings.authClient).toBe(authClient)
      expect(settings.locale.languageTag).toBe("en-US")
      expect(requests).toEqual([])
      expect(yield* SessionStatus.make().effect).toBe("anonymous")
      expect(
        yield* SignInEmail.make({
          email: Redacted.make("synthetic@example.test"),
          password: Redacted.make("synthetic-password"),
          rememberMe: false
        }).effect
      ).toEqual({ _tag: "Accepted" })
      expect(yield* SessionStatus.make().effect).toBe("signedIn")
      expect(yield* SignOut.make().effect).toBe("signedOut")
      expect(yield* SessionStatus.make().effect).toBe("anonymous")
    }).pipe(Effect.provide(layers))
  )

  expect(requests).toEqual([
    "/api/auth/get-session",
    "/api/auth/sign-in/email",
    "/api/auth/get-session",
    "/api/auth/get-session",
    "/api/auth/sign-out",
    "/api/auth/get-session",
    "/api/auth/get-session"
  ])
})
