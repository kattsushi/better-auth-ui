import { isPasswordCompromisedError } from "@better-auth-ui/core"
import { Command } from "@effect/ui"
import { Effect, type Layer, Redacted, Schema } from "effect"

export const SignUpOutcome = Schema.Union([
  Schema.Struct({ _tag: Schema.Literal("Accepted") }),
  Schema.Struct({ _tag: Schema.Literal("Rejected") }),
  Schema.Struct({ _tag: Schema.Literal("Unconfirmed") })
])

export const SignUpEmailDetailedOutcome = Schema.Union([
  SignUpOutcome,
  Schema.Struct({ _tag: Schema.Literal("PasswordCompromised") })
])

const signUpInput = Schema.Struct({
  name: Schema.Redacted(Schema.String),
  email: Schema.Redacted(Schema.String),
  username: Schema.Redacted(Schema.String),
  password: Schema.Redacted(Schema.String)
})

export class SignUpEmail extends Command.Service<SignUpEmail>()(
  "auth/SignUpEmail",
  { args: signUpInput.fields, success: SignUpOutcome }
) {}

export class SignUpEmailDetailed extends Command.Service<SignUpEmailDetailed>()(
  "auth/SignUpEmailDetailed",
  { args: signUpInput.fields, success: SignUpEmailDetailedOutcome }
) {}

type Reply<Data> = Promise<{ data: Data | null; error: unknown }>

function requestOptions(signal: AbortSignal) {
  return {
    signal,
    throw: false,
    retry: 0,
    disableSignal: true,
    redirect: "error",
    cache: "no-store",
    onSuccess({ data }: { data: unknown }) {
      // Runs before Better Auth's redirect plugin.
      if (
        data &&
        typeof data === "object" &&
        "redirect" in data &&
        data.redirect
      ) {
        throw new Error("Unexpected auth redirect")
      }
    }
  } as const
}

type User = { id?: unknown }

type SignUpClient = {
  signUp: {
    email(options: {
      name: string
      email: string
      username: string
      password: string
      fetchOptions: ReturnType<typeof requestOptions>
    }): Reply<{ user?: User | null; token?: unknown }>
  }
  getSession(options: {
    query: { disableCookieCache: true; disableRefresh: true }
    fetchOptions: ReturnType<typeof requestOptions>
  }): Reply<{ session?: { userId?: unknown } | null; user?: User | null }>
}

/** Register through Better Auth and confirm the newly created user's session. */
export function signUpEmailLayer(
  client: SignUpClient
): Layer.Layer<SignUpEmail> {
  return SignUpEmail.toLayer((args) =>
    register(client, args, false).pipe(
      Effect.map((outcome): typeof SignUpOutcome.Type => {
        const { _tag: tag } = outcome
        return tag === "PasswordCompromised" ? { _tag: "Unconfirmed" } : outcome
      })
    )
  )
}

/** Register with the same Username transport and opt in to breach feedback. */
export function signUpEmailDetailedLayer(
  client: SignUpClient
): Layer.Layer<SignUpEmailDetailed> {
  return SignUpEmailDetailed.toLayer((args) => register(client, args, true))
}

function register(
  client: SignUpClient,
  args: typeof signUpInput.Type,
  reportCompromise: boolean
) {
  return Effect.tryPromise(
    async (signal): Promise<typeof SignUpEmailDetailedOutcome.Type> => {
      const name = Redacted.value(args.name)
      const email = Redacted.value(args.email).trim().toLowerCase()
      const username = Redacted.value(args.username)
      const password = Redacted.value(args.password)
      if (
        !name.trim() ||
        !email ||
        !username.trim() ||
        password.length < 8 ||
        password.length > 128
      ) {
        return { _tag: "Rejected" }
      }

      signal.throwIfAborted()
      const fetchOptions = requestOptions(signal)
      const signup = await client.signUp.email({
        name,
        email,
        username,
        password,
        fetchOptions
      })
      signal.throwIfAborted()
      const writeError = signup.error
      if (
        reportCompromise &&
        signup.data === null &&
        typeof writeError === "object" &&
        writeError !== null &&
        (!("status" in writeError) || writeError.status === 400) &&
        !("redirect" in writeError && writeError.redirect) &&
        isPasswordCompromisedError(writeError)
      ) {
        return { _tag: "PasswordCompromised" }
      }

      const id = signup.data?.user?.id
      const token = signup.data?.token
      if (
        writeError !== null ||
        typeof id !== "string" ||
        !id ||
        typeof token !== "string" ||
        !token
      ) {
        return { _tag: "Unconfirmed" }
      }

      const { data, error } = await client.getSession({
        query: { disableCookieCache: true, disableRefresh: true },
        fetchOptions
      })
      signal.throwIfAborted()
      if (
        error === null &&
        data?.user?.id === id &&
        data.session?.userId === id
      ) {
        return { _tag: "Accepted" }
      }
      return { _tag: "Unconfirmed" }
    }
  ).pipe(Effect.orElseSucceed(() => ({ _tag: "Unconfirmed" as const })))
}
