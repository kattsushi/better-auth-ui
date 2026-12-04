import { Effect, Schema } from "effect"
import { Html } from "effect/ui/html"
import { Auth } from "./auth"
import { SignInEvent, SignInProps } from "./sign-in"
import { signUpWithEmailFromSettings } from "./sign-up"

const props = Schema.Struct({
  ...SignInProps.fields,
  view: Schema.optional(Schema.Literals(["sign-in", "sign-up"])),
  signInHref: Schema.optional(Schema.NullOr(Schema.String))
})

/** Opt-in Auth view; the host selects a form and handles navigation on SignedIn. */
export const authWithSignUpFromSettings = Effect.gen(function* () {
  const registration = yield* signUpWithEmailFromSettings
  return Html.component({
    name: "AuthWithSignUp",
    props,
    model: Schema.Struct({}),
    message: SignInEvent,
    events: SignInEvent
  }).make({
    init: () => ({}),
    update: { SignedIn: ($) => $.emit(SignInEvent.SignedIn()) },
    view: (h) => {
      const { view, signInHref, ...signInProps } = h.props
      if (view !== "sign-up") {
        return Auth(h, {
          key: "sign-in",
          props: signInProps,
          onEmit: { SignedIn: () => SignInEvent.SignedIn() }
        })
      }

      const options = {
        key: "sign-up",
        props: { signInHref },
        onEmit: { Accepted: () => SignInEvent.SignedIn() }
      }
      return registration.mode === "legacy"
        ? registration.component(h, options)
        : registration.component(h, options)
    }
  })
})
