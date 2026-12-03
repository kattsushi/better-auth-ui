import type { BetterAuthPlugin } from "better-auth"
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx
} from "better-auth/api"
import { emailOTP } from "better-auth/plugins"
import type { CapturePasswordRecoveryOtp } from "./fixture-password-recovery.ts"

export const sendVerificationPath = "/email-otp/send-verification-otp"
export const verifyEmailPath = "/email-otp/verify-email"
const verificationPurpose = "email-verification"

export type CaptureVerificationOtp = (code: string) => void | Promise<void>

export function fixtureEmailOtp(
  capture?: CaptureVerificationOtp,
  captureRecovery?: CapturePasswordRecoveryOtp
): BetterAuthPlugin {
  const plugin = emailOTP({
    sendVerificationOnSignUp: false,
    storeOTP: "hashed",
    async sendVerificationOTP({ type, otp }) {
      const deliver =
        type === verificationPurpose
          ? capture
          : type === "forget-password"
            ? captureRecovery
            : undefined
      if (!deliver) return
      try {
        await deliver(otp)
      } catch {
        // Capture is test-only; discard failures without logging or changing the acknowledgement.
      }
    }
  })
  return {
    ...plugin,
    hooks: {
      ...plugin.hooks,
      before: [
        {
          matcher: ({ path }) =>
            path === sendVerificationPath || path === verifyEmailPath,
          handler: requireOwnVerification
        }
      ]
    }
  }
}

const requireOwnVerification = createAuthMiddleware(async (ctx) => {
  const session = await getSessionFromCtx(ctx, {
    disableCookieCache: true,
    disableRefresh: true
  })
  if (!session || session.session.userId !== session.user.id) {
    throw new APIError("UNAUTHORIZED")
  }
  const input: unknown = ctx.body
  if (
    typeof input !== "object" ||
    input === null ||
    !("email" in input) ||
    input.email !== session.user.email ||
    ((ctx.path === sendVerificationPath || "type" in input) &&
      (!("type" in input) || input.type !== verificationPurpose))
  ) {
    throw new APIError("FORBIDDEN")
  }
  // The provider fixes the confirmation purpose and validates/consumes the code.
})

export async function fixtureVerificationResponse(
  handle: () => Promise<Response>,
  acknowledgement: "success" | "status"
) {
  let headers = new Headers()
  let status = 500
  try {
    const response = await handle()
    // Copy the Headers object to preserve separate Set-Cookie fields without
    // reading their values. Never forward provider redirects or payload metadata.
    headers = new Headers(response.headers)
    for (const name of [...headers.keys()]) {
      if (name !== "set-cookie" && name !== "x-retry-after") {
        headers.delete(name)
      }
    }
    headers.set("Cache-Control", "no-store")
    if (response.status === 200 && !response.headers.has("location")) {
      const body: unknown = await response.json()
      if (
        typeof body === "object" &&
        body !== null &&
        (acknowledgement === "success"
          ? "success" in body && body.success === true
          : "status" in body && body.status === true)
      ) {
        return Response.json({ [acknowledgement]: true }, { headers })
      }
    } else if (response.status >= 400) {
      status = response.status
    }
  } catch {
    // Never surface an exception that could contain a provider response or code.
  }
  headers.set("Cache-Control", "no-store")
  return Response.json(
    { error: "Verification request not confirmed" },
    { status, headers }
  )
}
