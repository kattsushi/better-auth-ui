import { Command } from "effect/ui"
import { Effect, Layer, Redacted, Schema } from "effect"
import {
  type AuthClient,
  getAuthErrorCode,
  type SignInEmailParams
} from "@better-auth-ui/core/credentials"
import type {
  SignInUsernameParams,
  UsernameAuthClient
} from "@better-auth-ui/core/plugins/username"
import { AuthSettings, type AuthLayerOptions } from "./auth-layer"

export { evaluatePasswordStrength } from "@better-auth-ui/core"
export { usernameLocalization } from "@better-auth-ui/core/plugins/username"

export {
  localization,
  validateEmailAddress,
  validateStringLength
} from "@better-auth-ui/core/credentials"

export {
  SessionState,
  SessionStatus,
  SignOut,
  SignOutOutcome,
  sessionStatusLayer,
  signOutLayer
} from "./session"

export { AuthSettings, type AuthLayerOptions } from "./auth-layer"

/** @deprecated Use `AuthSettings.layer(options)` instead. */
export function authLayer(
  options: AuthLayerOptions
): Layer.Layer<AuthSettings> {
  return AuthSettings.layer(options)
}
export {
  SignUpEmail,
  SignUpEmailDetailed,
  SignUpEmailDetailedOutcome,
  SignUpOutcome,
  SignUpWithEmail,
  SignUpWithEmailDetailed,
  signUpEmailDetailedLayer,
  signUpEmailLayer,
  signUpWithEmailDetailedLayer,
  signUpWithEmailLayer
} from "./sign-up-email"

export {
  RequestPasswordReset,
  RequestPasswordResetOutcome,
  requestPasswordResetLayer
} from "./request-password-reset"

export {
  RequestPasswordResetOtp,
  RequestPasswordResetOtpOutcome,
  requestPasswordResetOtpLayer
} from "./request-password-reset-otp"

export {
  ResetPassword,
  ResetPasswordDetailed,
  ResetPasswordDetailedOutcome,
  resetPasswordDetailedLayer,
  ResetPasswordOutcome,
  resetPasswordLayer
} from "./reset-password"

export {
  ResetPasswordOtp,
  ResetPasswordOtpDetailed,
  ResetPasswordOtpDetailedOutcome,
  resetPasswordOtpDetailedLayer,
  ResetPasswordOtpOutcome,
  resetPasswordOtpLayer
} from "./reset-password-otp"

export {
  SendVerificationEmail,
  SendVerificationEmailOutcome,
  sendVerificationEmailLayer
} from "./send-verification-email"

export {
  SendVerificationOtp,
  SendVerificationOtpOutcome,
  VerifyEmailOtp,
  VerifyEmailOtpOutcome,
  sendVerificationOtpLayer,
  verifyEmailOtpLayer
} from "./verify-email-otp"

export const SignInFailure = Schema.Literals([
  "credentials",
  "rateLimited",
  "unavailable"
])

export const SignInOutcome = Schema.Union([
  Schema.Struct({ _tag: Schema.Literal("Accepted") }),
  Schema.Struct({ _tag: Schema.Literal("Rejected"), reason: SignInFailure })
])

export class SignInEmail extends Command.Service<SignInEmail>()(
  "auth/SignInEmail",
  {
    args: {
      email: Schema.Redacted(Schema.String),
      password: Schema.Redacted(Schema.String),
      rememberMe: Schema.Boolean
    },
    success: SignInOutcome
  }
) {
  /** Use the application client supplied by `AuthSettings.layer`. */
  static readonly layer: Layer.Layer<SignInEmail, never, AuthSettings> =
    Layer.unwrap(
      Effect.map(AuthSettings, ({ authClient }) => signInEmailLayer(authClient))
    )
}

/** Adapt a vanilla Better Auth client without retaining response or session payloads. */
export function signInEmailLayer(
  client: Pick<AuthClient, "signIn" | "getSession">
): Layer.Layer<SignInEmail> {
  return SignInEmail.toLayer(({ email, password, rememberMe }) =>
    Effect.tryPromise({
      try: async (signal): Promise<typeof SignInOutcome.Type> => {
        const params = {
          email: Redacted.value(email),
          password: Redacted.value(password),
          rememberMe,
          fetchOptions: { signal, throw: true }
        } satisfies SignInEmailParams<AuthClient>
        await client.signIn.email(params)
        const { data } = await client.getSession({
          query: { disableCookieCache: true },
          fetchOptions: { signal }
        })
        return data?.session.userId === data?.user.id && data
          ? { _tag: "Accepted" }
          : { _tag: "Rejected", reason: "unavailable" }
      },
      catch: (cause): typeof SignInFailure.Type => {
        const code = getAuthErrorCode(cause)
        if (code === "INVALID_EMAIL_OR_PASSWORD") return "credentials"
        if (
          cause &&
          typeof cause === "object" &&
          "status" in cause &&
          cause.status === 429
        ) {
          return "rateLimited"
        }
        return "unavailable"
      }
    }).pipe(
      Effect.catch((reason) =>
        Effect.succeed({ _tag: "Rejected" as const, reason })
      )
    )
  )
}

/** Optional Username plugin command, separate from the email-only Layer. */
export class SignInUsername extends Command.Service<SignInUsername>()(
  "auth/SignInUsername",
  {
    args: {
      username: Schema.Redacted(Schema.String),
      password: Schema.Redacted(Schema.String),
      rememberMe: Schema.Boolean
    },
    success: SignInOutcome
  }
) {}

/** Adapt a Better Auth client configured with `usernameClient()`. */
export function signInUsernameLayer(
  client: Pick<UsernameAuthClient, "signIn" | "getSession">
): Layer.Layer<SignInUsername> {
  return SignInUsername.toLayer(({ username, password, rememberMe }) =>
    Effect.tryPromise({
      try: async (signal): Promise<typeof SignInOutcome.Type> => {
        const params = {
          username: Redacted.value(username),
          password: Redacted.value(password),
          rememberMe,
          fetchOptions: { signal, throw: true }
        } satisfies SignInUsernameParams<UsernameAuthClient>
        const signedIn = await client.signIn.username(params)
        const signedInUserId = signedIn.user.id
        const { data } = await client.getSession({
          query: { disableCookieCache: true },
          fetchOptions: { signal }
        })
        return typeof signedInUserId === "string" &&
          signedInUserId.length > 0 &&
          data?.session.userId === signedInUserId &&
          data.user.id === signedInUserId
          ? { _tag: "Accepted" }
          : { _tag: "Rejected", reason: "unavailable" }
      },
      catch: (cause): typeof SignInFailure.Type => {
        const code = getAuthErrorCode(cause)
        if (cause && typeof cause === "object" && "status" in cause) {
          if (cause.status === 429) return "rateLimited"
          if (cause.status === 422) return "credentials"
        }
        return code === "INVALID_USERNAME_OR_PASSWORD"
          ? "credentials"
          : "unavailable"
      }
    }).pipe(
      Effect.catch((reason) =>
        Effect.succeed({ _tag: "Rejected" as const, reason })
      )
    )
  )
}
