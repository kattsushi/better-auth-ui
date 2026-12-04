import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { ToastProvider } from "effect/ui/kit"
import { Schema } from "effect"
import { signUpErrorToast } from "./components/auth/error-toaster"
import {
  RoutedSignUpEvent,
  RoutedUsernameSignUp,
  SignUpEvent,
  signUpUnconfirmedCopy
} from "./components/auth/sign-up"
import { Toaster } from "./components/ui/toaster"

const props = Schema.Struct({ signInHref: Schema.String })
const toastId = "routed-sign-up-unconfirmed"

// Place the lifecycle receiver inside the provider's closure. Shared sends
// only reach owners above the receiver, not a provider rendered alongside it.
const SignUpForm = Html.component({
  name: "RoutedSignUpForm",
  props,
  model: Schema.Null,
  message: RoutedSignUpEvent,
  events: SignUpEvent,
  restore: false
}).make({
  init: () => null,
  update: {
    Accepted: ($) => $.emit(SignUpEvent.Accepted()),
    AttemptStarted: ($) =>
      $.send(ToastProvider, { _tag: "RequestedClose", id: toastId }),
    Unconfirmed: ($) =>
      $.send(ToastProvider, signUpErrorToast(toastId, signUpUnconfirmedCopy))
  },
  view: (h) =>
    RoutedUsernameSignUp(h, {
      props: { signInHref: h.props.signInHref, exampleLayout: true },
      onEmit: {
        Accepted: () => RoutedSignUpEvent.Accepted(),
        AttemptStarted: () => RoutedSignUpEvent.AttemptStarted(),
        Unconfirmed: () => RoutedSignUpEvent.Unconfirmed()
      }
    })
})

const RoutedMessage = UiSchema.TaggedEnum({ Accepted: {} })

export const RoutedSignUp = Html.component({
  name: "RoutedSignUp",
  props,
  model: Schema.Null,
  message: RoutedMessage,
  events: SignUpEvent,
  restore: false
}).make({
  init: () => null,
  update: { Accepted: ($) => $.emit(SignUpEvent.Accepted()) },
  view: (h) =>
    Toaster(h, () =>
      SignUpForm(h, {
        props: h.props,
        onEmit: { Accepted: () => RoutedMessage.Accepted() }
      })
    )
})
