import type { BetterAuthOptions, BetterAuthPlugin } from "better-auth"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { AsyncLocalStorage } from "node:async_hooks"
import {
  linkRecoveryProviderPath,
  linkRecoveryResetPath
} from "./fixture-password-recovery-link-request.ts"
import { dispatchFixtureRecovery } from "./fixture-password-recovery.ts"

export type CapturePasswordRecoveryLink = (link: string) => void | Promise<void>

type Attempt = {
  outcome:
    | "awaiting-eligibility"
    | "ineligible"
    | "eligible"
    | "invalid-metadata"
    | "capturing"
    | "captured"
    | "capture-rejected"
}
type SendResetPassword = NonNullable<
  NonNullable<BetterAuthOptions["emailAndPassword"]>["sendResetPassword"]
>

export function fixturePasswordRecoveryLink(
  origin: string,
  capture: CapturePasswordRecoveryLink,
  eligible: (email: string) => boolean
) {
  const attempts = new AsyncLocalStorage<Attempt>()
  const callbackQuery = `?callbackURL=${encodeURIComponent(linkRecoveryResetPath)}`
  const sendResetPassword: SendResetPassword = async ({ url }) => {
    const attempt = attempts.getStore()
    if (attempt?.outcome !== "eligible") return
    attempt.outcome = "invalid-metadata"
    try {
      const destination = new URL(url)
      if (
        destination.origin !== origin ||
        destination.username ||
        destination.password ||
        destination.hash ||
        destination.search !== callbackQuery ||
        !/^\/api\/auth\/reset-password\/[^/]+$/u.test(destination.pathname)
      )
        return
    } catch {
      return
    }

    // Consume eligibility before invoking private capture, even if it throws.
    attempt.outcome = "capturing"
    try {
      await capture(url)
      attempt.outcome = "captured"
    } catch {
      // Keep the delivery error private; it cannot veto provider acknowledgement.
      attempt.outcome = "capture-rejected"
    }
  }
  const plugin: BetterAuthPlugin = {
    id: "fixture-password-recovery-link-eligibility",
    hooks: {
      before: [
        {
          matcher: ({ path }) => path === linkRecoveryProviderPath,
          handler: createAuthMiddleware((ctx) => {
            const attempt = attempts.getStore()
            const body: unknown = ctx.body
            if (
              attempt?.outcome !== "awaiting-eligibility" ||
              typeof body !== "object" ||
              body === null ||
              !("email" in body) ||
              typeof body.email !== "string"
            )
              throw new APIError("BAD_REQUEST")
            if (!eligible(body.email)) {
              attempt.outcome = "ineligible"
              return Promise.resolve(ctx.json({ status: true }))
            }
            attempt.outcome = "eligible"
            return Promise.resolve(undefined)
          })
        }
      ]
    }
  }

  return {
    plugin,
    sendResetPassword,
    dispatch: async (run: () => Promise<Response>) => {
      const attempt: Attempt = { outcome: "awaiting-eligibility" }
      const reply = await attempts.run(attempt, () =>
        dispatchFixtureRecovery(run)
      )
      // Forward the actual reply for the request handler's strict confirmation.
      if (
        reply.status === 200 &&
        attempt.outcome !== "ineligible" &&
        attempt.outcome !== "captured" &&
        attempt.outcome !== "capture-rejected"
      ) {
        void reply.body?.cancel().catch(() => undefined)
        return new Response(null, { status: 500 })
      }
      return reply
    }
  }
}
