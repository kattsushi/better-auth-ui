import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import { ToastProvider } from "effect/ui/kit"
import { Schema } from "effect"

const ErrorNotice = UiSchema.TaggedEnum({ SignUpRejected: {} })

export const signUpErrorToast = (id: string, title: string) =>
  ({
    _tag: "RequestedAdd",
    toast: { id, title, type: "error", priority: "low" }
  }) as const

/** Opt-in auth adapter. Mount inside Toaster; only sanitized view signals enter it. */
export const ErrorToaster = Html.component({
  name: "ErrorToaster",
  props: Schema.Struct({ signUpRejected: Schema.String }),
  model: Schema.Null,
  message: ErrorNotice,
  shares: { value: () => true, receives: ["SignUpRejected"] },
  restore: false
}).make({
  init: () => null,
  update: {
    SignUpRejected: ($) =>
      $.send(
        ToastProvider,
        signUpErrorToast("auth-sign-up-rejected", $.props.signUpRejected)
      )
  },
  parts: () => ({})
})
