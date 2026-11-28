import { Command } from "@effect/ui"
import { Effect, type Layer, Redacted, Schema } from "effect"

export const ResetPasswordOtpOutcome = Schema.Literals(["reset", "unconfirmed"])

export class ResetPasswordOtp extends Command.Service<ResetPasswordOtp>()(
  "auth/ResetPasswordOtp",
  {
    args: {
      email: Schema.Redacted(Schema.String),
      code: Schema.Redacted(Schema.String),
      password: Schema.Redacted(Schema.String)
    },
    success: ResetPasswordOtpOutcome
  }
) {}

function isRedirect(data: unknown) {
  return (
    data !== null &&
    typeof data === "object" &&
    "redirect" in data &&
    Boolean(data.redirect)
  )
}

function requestOptions(signal: AbortSignal) {
  return {
    signal,
    throw: false,
    retry: 0,
    disableSignal: true,
    redirect: "error",
    cache: "no-store",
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
  return ResetPasswordOtp.toLayer(({ email, code, password }) =>
    Effect.tryPromise(
      async (signal): Promise<typeof ResetPasswordOtpOutcome.Type> => {
        const address = Redacted.value(email).trim().toLowerCase()
        const otp = Redacted.value(code)
        const newPassword = Redacted.value(password)
        if (!address || !otp || !newPassword) return "unconfirmed"

        signal.throwIfAborted()
        const { data, error } = await client.emailOtp.resetPassword({
          email: address,
          otp,
          password: newPassword,
          fetchOptions: requestOptions(signal)
        })
        signal.throwIfAborted()
        return error === null && !isRedirect(data) && data?.success === true
          ? "reset"
          : "unconfirmed"
      }
    ).pipe(Effect.orElseSucceed(() => "unconfirmed" as const))
  )
}
