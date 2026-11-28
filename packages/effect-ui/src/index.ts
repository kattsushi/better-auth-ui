import { Command } from "@effect/ui"
import { Schema } from "effect"

export {
  localization,
  validateEmailAddress,
  validateStringLength
} from "@better-auth-ui/core/credentials"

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
) {}
