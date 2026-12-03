import { SignInEmail } from "@better-auth-ui/effect-ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { SignIn, SignInEvent, SignInProps } from "./sign-in"

/** Commands required by the installed Auth view. */
export const authViewLayer = SignInEmail.layer

export const Auth = Html.component({
  name: "Auth",
  props: SignInProps,
  model: Schema.Struct({}),
  message: SignInEvent,
  events: SignInEvent
}).make({
  init: () => ({}),
  update: {
    SignedIn: ($) => $.emit(SignInEvent.SignedIn())
  },
  view: (h) =>
    SignIn(h, {
      key: "sign-in",
      props: h.props,
      onEmit: { SignedIn: () => SignInEvent.SignedIn() }
    })
})
