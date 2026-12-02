import { Command } from "@effect/ui"
import { Effect, type Layer, Redacted, Schema } from "effect"
import { isCompromisedResetWrite } from "./reset-password"

export const ResetPasswordOtpOutcome = Schema.Literals(["reset", "unconfirmed"])

export const ResetPasswordOtpDetailedOutcome = Schema.Literals([
  ...ResetPasswordOtpOutcome.literals,
  "passwordCompromised"
])

const args = {
  email: Schema.Redacted(Schema.String),
  code: Schema.Redacted(Schema.String),
  password: Schema.Redacted(Schema.String)
}

export class ResetPasswordOtp extends Command.Service<ResetPasswordOtp>()(
  "auth/ResetPasswordOtp",
  { args, success: ResetPasswordOtpOutcome }
) {}

export class ResetPasswordOtpDetailed extends Command.Service<ResetPasswordOtpDetailed>()(
  "auth/ResetPasswordOtpDetailed",
  { args, success: ResetPasswordOtpDetailedOutcome }
) {}

function isRedirect(data: unknown) {
  return (
    data !== null &&
    typeof data === "object" &&
    "redirect" in data &&
    Boolean(data.redirect)
  )
}

function requestOptions(signal: AbortSignal, detailed: boolean) {
  return {
    signal,
    throw: false,
    retry: 0,
    disableSignal: true,
    redirect: "error",
    cache: "no-store",
    ...(detailed && {
      onResponse({ response }: { response: Response }) {
        if (response.redirected || response.type === "opaqueredirect") {
          throw new Error("Unexpected auth redirect")
        }
      }
    }),
    onSuccess({ data }: { data: unknown }) {
      // The final outcome guard cannot stop navigation by the client plugin.
      if (isRedirect(data)) throw new Error("Unexpected auth redirect")
    }
  } as const
}

type ResetClient = {
  emailOtp: {
    resetPassword(options: {
      email: string
      otp: string
      password: string
      fetchOptions: ReturnType<typeof requestOptions>
    }): Promise<{ data: { success?: unknown } | null; error: unknown }>
  }
}

/** Complete signed-out OTP recovery without navigating or issuing a session. */
export function resetPasswordOtpLayer(
  client: ResetClient
): Layer.Layer<ResetPasswordOtp> {
  return ResetPasswordOtp.toLayer((input) =>
    resetPasswordOtp(client, input, false).pipe(
      Effect.map((outcome) => (outcome === "reset" ? "reset" : "unconfirmed"))
    )
  )
}

/** Opt in to the sanitized rejection from the same OTP reset write. */
export function resetPasswordOtpDetailedLayer(
  client: ResetClient
): Layer.Layer<ResetPasswordOtpDetailed> {
  return ResetPasswordOtpDetailed.toLayer((input) =>
    resetPasswordOtp(client, input, true)
  )
}

function resetPasswordOtp(
  client: ResetClient,
  { email, code, password }: Command.ArgsOf<typeof args>,
  detailed: boolean
) {
  return Effect.tryPromise(
    async (signal): Promise<typeof ResetPasswordOtpDetailedOutcome.Type> => {
      const address = Redacted.value(email).trim().toLowerCase()
      const otp = Redacted.value(code)
      const newPassword = Redacted.value(password)
      if (!address || !otp || !newPassword) return "unconfirmed"

      signal.throwIfAborted()
      const { data, error } = await client.emailOtp.resetPassword({
        email: address,
        otp,
        password: newPassword,
        fetchOptions: requestOptions(signal, detailed)
      })
      signal.throwIfAborted()
      if (error === null && !isRedirect(data) && data?.success === true)
        return "reset"
      return detailed && isCompromisedResetWrite(data, error)
        ? "passwordCompromised"
        : "unconfirmed"
    }
  ).pipe(Effect.orElseSucceed(() => "unconfirmed" as const))
}
