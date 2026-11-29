import { Command } from "@effect/ui"
import { Effect, type Layer, Redacted, Schema } from "effect"

export const ResetPasswordOutcome = Schema.Literals(["reset", "unconfirmed"])

export class ResetPassword extends Command.Service<ResetPassword>()(
  "auth/ResetPassword",
  {
    args: {
      token: Schema.Redacted(Schema.String),
      newPassword: Schema.Redacted(Schema.String)
    },
    success: ResetPasswordOutcome
  }
) {}

function isConfirmed(data: unknown) {
  return (
    data !== null &&
    typeof data === "object" &&
    "status" in data &&
    data.status === true &&
    !("error" in data) &&
    !("action" in data) &&
    !("redirect" in data) &&
    !("url" in data)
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
    onResponse({ response }: { response: Response }) {
      if (response.redirected || response.type === "opaqueredirect") {
        throw new Error("Unexpected auth redirect")
      }
    },
    onSuccess({ data }: { data: unknown }) {
      // Veto unexpected responses before Better Auth's redirect hook runs.
      if (!isConfirmed(data)) throw new Error("Unexpected auth response")
    }
  } as const
}

type ResetClient = {
  resetPassword(options: {
    token: string
    newPassword: string
    fetchOptions: ReturnType<typeof requestOptions>
  }): Promise<{ data: unknown; error: unknown }>
}

/** Complete link-based password recovery without navigating or signing in. */
export function resetPasswordLayer(
  client: ResetClient
): Layer.Layer<ResetPassword> {
  return ResetPassword.toLayer(({ token, newPassword }) =>
    Effect.tryPromise(
      async (signal): Promise<typeof ResetPasswordOutcome.Type> => {
        const opaqueToken = Redacted.value(token)
        const password = Redacted.value(newPassword)
        if (!opaqueToken.trim() || !password) return "unconfirmed"

        signal.throwIfAborted()
        const { data, error } = await client.resetPassword({
          token: opaqueToken,
          newPassword: password,
          fetchOptions: requestOptions(signal)
        })
        signal.throwIfAborted()
        return error === null && isConfirmed(data) ? "reset" : "unconfirmed"
      }
    ).pipe(Effect.orElseSucceed(() => "unconfirmed" as const))
  )
}
