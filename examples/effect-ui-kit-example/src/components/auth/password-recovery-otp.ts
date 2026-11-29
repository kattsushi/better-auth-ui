import {
  RequestPasswordResetOtp,
  RequestPasswordResetOtpOutcome,
  ResetPasswordOtp,
  ResetPasswordOtpOutcome,
  validateEmailAddress
} from "@better-auth-ui/effect-ui"
import { Command, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Field } from "@effect/ui-kit"
import { Redacted, Schema } from "effect"
import { Button } from "../ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { FieldLabel, FieldRoot } from "../ui/field"
import { InputGroup, inputVariants } from "../ui/input"

const privateText = Schema.Redacted(Schema.String)
export const PasswordRecoveryOtpMessage = UiSchema.TaggedEnum({
  Requested: { email: privateText },
  ResetSubmitted: {
    email: privateText,
    code: privateText,
    password: privateText
  },
  RequestSettled: { outcome: RequestPasswordResetOtpOutcome },
  ResetSettled: { outcome: ResetPasswordOtpOutcome },
  ReturnedToRequest: {},
  ToggledPassword: {},
  Edited: {}
})
export const PasswordRecoveryOtpEvent = UiSchema.TaggedEnum({
  PasswordReset: {}
})

const message = PasswordRecoveryOtpMessage
const issue = {
  email: "Enter a valid email address.",
  code: "Enter all six digits of the recovery code.",
  short: "Use at least 8 characters.",
  long: "Use no more than 128 characters.",
  request: "Could not confirm the code request.",
  reset: "Could not confirm password reset."
} as const
const controls = [
  { name: "email", label: "Email", type: "email", autocomplete: "email" },
  {
    name: "code",
    label: "Recovery code",
    type: "text",
    autocomplete: "one-time-code"
  },
  {
    name: "password",
    label: "New password",
    type: "password",
    autocomplete: "new-password"
  }
] as const

function invalidEmail(email: Redacted.Redacted) {
  return Boolean(
    validateEmailAddress(Redacted.value(email).trim(), {
      requiredMessage: issue.email,
      invalidMessage: issue.email
    })
  )
}

export const PasswordRecoveryOtp = Html.component({
  name: "PasswordRecoveryOtp",
  props: Schema.Struct({
    signInHref: Schema.optional(Schema.NullOr(Schema.String))
  }),
  model: Schema.Struct({
    stage: Schema.Literals(["request", "reset", "complete"]),
    pending: Schema.Boolean,
    visible: Schema.Boolean,
    issue: Schema.optional(
      Schema.Literals(["email", "code", "short", "long", "request", "reset"])
    )
  }),
  message,
  events: PasswordRecoveryOtpEvent,
  restore: false
}).make({
  init: ($) => $.set({ stage: "request", pending: false, visible: false }),
  update: {
    Requested: ($, { email }) => {
      if ($.model.stage !== "request" || $.model.pending) return $.model
      if (invalidEmail(email)) return $.evolve({ issue: "email" })
      return $.evolve({ pending: true, issue: undefined }).run(
        RequestPasswordResetOtp.make({ email }).pipe(
          Command.map((outcome) => message.RequestSettled({ outcome }))
        )
      )
    },
    RequestSettled: ($, { outcome }) => {
      if ($.model.stage !== "request" || !$.model.pending) return $.model
      return outcome === "acknowledged"
        ? $.evolve({ stage: "reset", pending: false })
        : $.evolve({ pending: false, issue: "request" })
    },
    ResetSubmitted: ($, { email, code, password }) => {
      if ($.model.stage !== "reset" || $.model.pending) return $.model
      if (invalidEmail(email)) return $.evolve({ issue: "email" })
      if (!/^\d{6}$/u.test(Redacted.value(code)))
        return $.evolve({ issue: "code" })
      const length = Redacted.value(password).length
      if (length < 8) return $.evolve({ issue: "short" })
      if (length > 128) return $.evolve({ issue: "long" })
      return $.evolve({ pending: true, visible: false, issue: undefined }).run(
        ResetPasswordOtp.make({ email, code, password }).pipe(
          Command.map((outcome) => message.ResetSettled({ outcome }))
        )
      )
    },
    ResetSettled: ($, { outcome }) => {
      if ($.model.stage !== "reset" || !$.model.pending) return $.model
      return outcome === "reset"
        ? $.evolve({ stage: "complete", pending: false }).emit(
            PasswordRecoveryOtpEvent.PasswordReset()
          )
        : $.evolve({ pending: false, issue: "reset" })
    },
    ReturnedToRequest: ($) =>
      $.model.stage === "reset" && !$.model.pending
        ? $.evolve({ stage: "request", visible: false, issue: undefined })
        : $.model,
    ToggledPassword: ($) =>
      $.model.stage === "reset" && !$.model.pending
        ? $.evolve({ visible: !$.model.visible })
        : $.model,
    Edited: ($) =>
      $.model.issue === undefined ? $.model : $.evolve({ issue: undefined })
  },
  view: (h, model) => {
    const { signInHref } = h.props
    const { stage, pending, visible, issue: problem } = model
    const resetStep = stage === "reset"
    const toggleLabel = visible ? "Hide password" : "Show password"
    const status =
      stage === "complete"
        ? "Password reset. Sign in with your new password."
        : pending
          ? resetStep
            ? "Resetting password…"
            : "Requesting a code…"
          : resetStep
            ? "If a code was sent, enter it below."
            : "Request a code to reset your password."
    return Card(h, { className: "w-full max-w-sm" }).children(
      CardHeader(h).children(
        CardTitle(h).children(
          stage === "request" ? "Forgot Password" : "Reset Password"
        )
      ),
      CardContent(h)
        .class("grid gap-4")
        .children(
          h.p
            .attr("role", "status")
            .class("text-sm text-muted-foreground")
            .children(status),
          stage !== "complete" &&
            h.form
              .attrs({
                method: "post",
                novalidate: "",
                "aria-label": "Password recovery",
                "aria-busy": pending ? "true" : undefined
              })
              .class("grid gap-4")
              // Keep the email control mounted across stages. Redact DOM values on submit only.
              .on(
                "submit",
                ({ fields }) => {
                  const email = Redacted.make(fields["email"] ?? "")
                  return resetStep
                    ? message.ResetSubmitted({
                        email,
                        code: Redacted.make(fields["code"] ?? ""),
                        password: Redacted.make(fields["password"] ?? "")
                      })
                    : message.Requested({ email })
                },
                { preventDefault: "always" }
              )
              .children(
                ...(resetStep ? controls : controls.slice(0, 1)).map(
                  ({ name, label, type, autocomplete }) =>
                    Field(h, {
                      key: name,
                      props: {
                        disabled: pending,
                        invalid:
                          name === problem ||
                          (name === "password" &&
                            (problem === "short" || problem === "long"))
                      },
                      view: (field) => {
                        const control = field
                          .control(h.input)
                          .attrs({
                            name,
                            type:
                              name === "password" && visible ? "text" : type,
                            autocomplete,
                            required: "",
                            inputmode: name === "code" ? "numeric" : undefined,
                            pattern: name === "code" ? "[0-9]{6}" : undefined,
                            minlength: name === "password" ? "8" : undefined,
                            spellcheck: "false",
                            autocapitalize: "none"
                          })
                          .class(inputVariants())
                          .on("input", () => message.Edited())
                        return FieldRoot(h, field).children(
                          FieldLabel(h, field).children(label),
                          name === "password"
                            ? InputGroup(h).children(
                                control,
                                Button(h, {
                                  variant: "ghost",
                                  size: "sm",
                                  class: "mr-1",
                                  props: { type: "button", disabled: pending },
                                  onPress: message.ToggledPassword()
                                })
                                  .attr("aria-label", toggleLabel)
                                  .children(visible ? "Hide" : "Show")
                              )
                            : control
                        )
                      }
                    })
                ),
                h.p
                  .attr("role", "alert")
                  .class(problem ? "text-sm text-destructive" : "sr-only")
                  .children(problem ? issue[problem] : ""),
                Button(h, {
                  props: { type: "submit", disabled: pending }
                })
                  .attr("data-loading", pending ? "" : undefined)
                  .children(resetStep ? "Reset Password" : "Send Code"),
                resetStep &&
                  Button(h, {
                    variant: "outline",
                    props: { type: "button", disabled: pending }
                  })
                    // A synchronous patch can reuse this node as the submit button.
                    .on("click", message.ReturnedToRequest(), {
                      preventDefault: "always"
                    })
                    .children("Request another code")
              ),
          signInHref !== undefined &&
            h.p
              .class("text-center text-sm text-muted-foreground")
              .children(
                pending || signInHref === null
                  ? h.span.children("Sign In")
                  : h.a
                      .attr("href", signInHref)
                      .class("underline underline-offset-4 hover:text-primary")
                      .children("Sign In")
              )
        )
    )
  }
})
