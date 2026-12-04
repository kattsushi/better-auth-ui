import { isPasswordCompromisedError } from "@better-auth-ui/core"
import { Command } from "effect/ui"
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

const signUpWithEmailInput = Schema.Struct({
  name: Schema.Redacted(Schema.String),
  email: Schema.Redacted(Schema.String),
  password: Schema.Redacted(Schema.String)
})

export class SignUpWithEmail extends Command.Service<SignUpWithEmail>()(
  "auth/SignUpWithEmail",
  { args: signUpWithEmailInput.fields, success: SignUpOutcome }
) {}

export class SignUpWithEmailDetailed extends Command.Service<SignUpWithEmailDetailed>()(
  "auth/SignUpWithEmailDetailed",
  { args: signUpWithEmailInput.fields, success: SignUpEmailDetailedOutcome }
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

type EmailFields = { name: string; email: string; password: string }
type UsernameFields = EmailFields & { username: string }

type SignUpClient<Fields> = {
  signUp: {
    email(
      options: Fields & { fetchOptions: ReturnType<typeof requestOptions> }
    ): Reply<{ user?: User | null; token?: unknown }>
  }
  getSession(options: {
    query: { disableCookieCache: true; disableRefresh: true }
    fetchOptions: ReturnType<typeof requestOptions>
  }): Reply<{ session?: { userId?: unknown } | null; user?: User | null }>
}

/** Register through Better Auth with the Username plugin. */
export function signUpEmailLayer(
  client: SignUpClient<UsernameFields>
): Layer.Layer<SignUpEmail> {
  return SignUpEmail.toLayer((args) =>
    register(client, () => readUsernameFields(args), false).pipe(
      Effect.map(withoutCompromise)
    )
  )
}

/** Register with the same Username transport and opt in to breach feedback. */
export function signUpEmailDetailedLayer(
  client: SignUpClient<UsernameFields>
): Layer.Layer<SignUpEmailDetailed> {
  return SignUpEmailDetailed.toLayer((args) =>
    register(client, () => readUsernameFields(args), true)
  )
}

/** Register through vanilla Better Auth and confirm the new user's session. */
export function signUpWithEmailLayer(
  client: SignUpClient<EmailFields>
): Layer.Layer<SignUpWithEmail> {
  return SignUpWithEmail.toLayer((args) =>
    register(client, () => readEmailFields(args), false).pipe(
      Effect.map(withoutCompromise)
    )
  )
}

/** Register without the Username plugin and opt in to breach feedback. */
export function signUpWithEmailDetailedLayer(
  client: SignUpClient<EmailFields>
): Layer.Layer<SignUpWithEmailDetailed> {
  return SignUpWithEmailDetailed.toLayer((args) =>
    register(client, () => readEmailFields(args), true)
  )
}

function withoutCompromise(
  outcome: typeof SignUpEmailDetailedOutcome.Type
): typeof SignUpOutcome.Type {
  const { _tag: tag } = outcome
  return tag === "PasswordCompromised" ? { _tag: "Unconfirmed" } : outcome
}

function readEmailFields(
  args: typeof signUpWithEmailInput.Type
): EmailFields | null {
  const name = Redacted.value(args.name)
  const email = Redacted.value(args.email).trim().toLowerCase()
  const password = Redacted.value(args.password)
  if (!name.trim() || !email || password.length < 8 || password.length > 128) {
    return null
  }
  return { name, email, password }
}

function readUsernameFields(
  args: typeof signUpInput.Type
): UsernameFields | null {
  const fields = readEmailFields(args)
  const username = Redacted.value(args.username)
  if (!fields || !username.trim()) return null
  const { name, email, password } = fields
  return { name, email, username, password }
}

function register<Fields>(
  client: SignUpClient<Fields>,
  readFields: () => Fields | null,
  reportCompromise: boolean
) {
  return Effect.tryPromise(
    async (signal): Promise<typeof SignUpEmailDetailedOutcome.Type> => {
      const fields = readFields()
      if (!fields) return { _tag: "Rejected" }

      signal.throwIfAborted()
      const fetchOptions = requestOptions(signal)
      const signup = await client.signUp.email({ ...fields, fetchOptions })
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
