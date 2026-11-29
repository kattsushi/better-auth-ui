import type { BetterAuthOptions, BetterAuthPlugin } from "better-auth"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { AsyncLocalStorage } from "node:async_hooks"
import {
  linkRecoveryProviderPath,
  linkRecoveryResetPath
} from "./fixture-password-recovery-link-request.ts"
import { dispatchFixtureRecovery } from "./fixture-password-recovery.ts"

export type CapturePasswordRecoveryLink = (link: string) => void | Promise<void>

type Attempt = { outcome: "pending" | "ineligible" | "captured" | "failed" }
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
    if (attempt?.outcome !== "pending") return
    attempt.outcome = "failed"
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
      await capture(url)
      attempt.outcome = "captured"
    } catch {
      // The provider awaits this callback but absorbs rejections. Record only
      // the outcome here so no delivery error or URL reaches provider logging.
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
              attempt?.outcome !== "pending" ||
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
      const attempt: Attempt = { outcome: "pending" }
      const reply = await attempts.run(attempt, () =>
        dispatchFixtureRecovery(run)
      )
      if (
        reply.status === 200 &&
        (attempt.outcome === "pending" || attempt.outcome === "failed")
      ) {
        void reply.body?.cancel().catch(() => undefined)
        return new Response(null, { status: 500 })
      }
      return reply
    }
  }
}
