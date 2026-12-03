import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { ToastProvider } from "@effect/ui-kit"
import { Schema } from "effect"

const ErrorNotice = UiSchema.TaggedEnum({ SignUpRejected: {} })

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
      $.send(ToastProvider, {
        _tag: "RequestedAdd",
        toast: {
          id: "auth-sign-up-rejected",
          title: $.props.signUpRejected,
          type: "error",
          priority: "low"
        }
      })
  },
  parts: () => ({})
})
