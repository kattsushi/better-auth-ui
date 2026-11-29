import { ResetPassword as SdkResetPassword } from "@better-auth-ui/effect-ui"
import { Command, Renderer, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Field } from "@effect/ui-kit"
import { Effect, Option, Redacted, Schema } from "effect"
import { Button } from "../ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { FieldError as FieldIssue, FieldLabel, FieldRoot } from "../ui/field"
import { InputGroup, inputVariants } from "../ui/input"

const submitOutcome = Schema.Literals(["invalid", "unconfirmed", "reset"])
const passwordRef = Html.ref("ResetPasswordNewPassword", "input")
const passwordIssue = "Use between 8 and 128 characters."

export class SubmitResetPassword extends Command.Service<SubmitResetPassword>()(
  "kit/SubmitResetPassword",
  { success: submitOutcome }
) {}

/** Bind one private attempt to the host, never to a component prop or message. */
export function resetPasswordViewLayer(capability: Redacted.Redacted) {
  let remaining: Redacted.Redacted | undefined = capability
  return SubmitResetPassword.toLayer(
    Effect.gen(function* () {
      const reset = yield* SdkResetPassword
      return () =>
        Effect.gen(function* () {
          const refs = yield* Renderer.Refs
          const input = yield* refs.lookup(passwordRef)
          if (Option.isNone(input)) return "unconfirmed" as const

          const password = input.value.value
          input.value.value = ""
          const token = remaining
          if (token === undefined) return "unconfirmed" as const
          if (password.length < 8 || password.length > 128)
            return "invalid" as const

          remaining = undefined
          return yield* reset({ token, newPassword: Redacted.make(password) })
        })
    })
  )
}

export const ResetPasswordMessage = UiSchema.TaggedEnum({
  Submitted: {},
  ToggledVisibility: {},
  Settled: { outcome: submitOutcome }
})

export const ResetPasswordEvent = UiSchema.TaggedEnum({ PasswordReset: {} })

const message = ResetPasswordMessage

export const ResetPassword = Html.component({
  name: "ResetPassword",
  props: Schema.Struct({ available: Schema.optional(Schema.Boolean) }),
  model: Schema.Struct({
    phase: Schema.Literals([
      "ready",
      "pending",
      "invalid",
      "unconfirmed",
      "reset"
    ]),
    visible: Schema.Boolean
  }),
  message,
  events: ResetPasswordEvent,
  restore: false
}).make({
  init: ($) => $.set({ phase: "ready", visible: false }),
  update: {
    Submitted: ($) =>
      $.props.available &&
      ($.model.phase === "ready" || $.model.phase === "invalid")
        ? $.evolve({ phase: "pending", visible: false }).run(
            SubmitResetPassword.make().pipe(
              Command.map((outcome) => message.Settled({ outcome }))
            )
          )
        : $.model,
    ToggledVisibility: ($) =>
      $.props.available &&
      ($.model.phase === "ready" || $.model.phase === "invalid")
        ? $.evolve({ visible: !$.model.visible })
        : $.model,
    Settled: ($, { outcome }) => {
      if ($.model.phase !== "pending") return $.model
      const settled = $.evolve({ phase: outcome })
      return outcome === "reset"
        ? settled.emit(ResetPasswordEvent.PasswordReset())
        : settled
    }
  },
  view: (h, { phase, visible }) => {
    const pending = phase === "pending"
    const invalid = phase === "invalid"
    const actionLabel = visible ? "Hide password" : "Show password"
    const unavailable = !h.props.available
    const ended = unavailable || phase === "reset" || phase === "unconfirmed"
    return Card(h, { className: "w-full max-w-sm" }).children(
      CardHeader(h).children(CardTitle(h).children("Reset Password")),
      CardContent(h).children(
        ended
          ? h.p
              .attr("role", phase === "unconfirmed" ? "alert" : "status")
              .class("text-sm text-muted-foreground")
              .children(
                unavailable
                  ? "Password reset is unavailable."
                  : phase === "reset"
                    ? "Password reset."
                    : "Could not confirm the password reset."
              )
          : h.form
              .attrs({
                method: "post",
                novalidate: "",
                "aria-label": "Reset password",
                "aria-busy": pending ? "true" : undefined
              })
              .class("grid gap-4")
              .on("submit", message.Submitted(), { preventDefault: "always" })
              .children(
                Field(h, {
                  props: { disabled: pending, invalid },
                  view: (field) =>
                    FieldRoot(h, field).children(
                      FieldLabel(h, field).children("New password"),
                      InputGroup(h).children(
                        // No name or input handler: the framework submit payload has no password.
                        field
                          .control(h.input.ref(passwordRef))
                          .attrs({
                            type: visible ? "text" : "password",
                            autocomplete: "new-password",
                            required: "",
                            spellcheck: "false",
                            autocorrect: "off",
                            autocapitalize: "none"
                          })
                          .class(inputVariants()),
                        Button(h, {
                          variant: "ghost",
                          size: "sm",
                          class: "mr-1",
                          props: { type: "button", disabled: pending },
                          onPress: message.ToggledVisibility()
                        })
                          .attr("aria-label", actionLabel)
                          .children(visible ? "Hide" : "Show")
                      ),
                      FieldIssue(h, field)?.children(passwordIssue)
                    )
                }),
                Button(h, { props: { type: "submit", disabled: pending } })
                  .attr("data-loading", pending ? "" : undefined)
                  .children("Reset Password")
              )
      )
    )
  }
})
