import { expect, it } from "vitest"
import { redirectAfterSignIn } from "./auth-redirect"

it("only resumes a valid local continuation when enabled by the fixture", () => {
  const destination = "/settings/account?tab=profile#details"
  const next = new URLSearchParams({ next: destination })
  const continuation = `/auth/redirect?${next}`
  const signIn = new URL("http://127.0.0.1/auth/sign-in")
  signIn.searchParams.set("returnTo", continuation)
  expect(redirectAfterSignIn(signIn, false)).toBe("/settings/account")
  expect(redirectAfterSignIn(signIn, true)).toBe(continuation)
})
