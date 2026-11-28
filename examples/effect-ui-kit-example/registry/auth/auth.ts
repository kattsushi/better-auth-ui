import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { SignIn, SignInEvent, SignInProps } from "./sign-in"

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
