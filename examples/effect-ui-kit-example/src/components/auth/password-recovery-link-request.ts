import {
  RequestPasswordReset,
  RequestPasswordResetOutcome,
  validateEmailAddress
} from "@better-auth-ui/effect-ui"
import { Command, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Field } from "@effect/ui-kit"
import { Redacted, Schema } from "effect"
import { Button } from "../ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { FieldError as FieldIssue, FieldLabel, FieldRoot } from "../ui/field"
import { inputVariants } from "../ui/input"

const emailIssue = "Enter a valid email address."
export const PasswordRecoveryLinkRequestMessage = UiSchema.TaggedEnum({
  Requested: { email: Schema.Redacted(Schema.String) },
  RequestSettled: { outcome: RequestPasswordResetOutcome },
  Edited: {},
  ReturnedToRequest: {},
  SignInSelected: {}
})
export const PasswordRecoveryLinkRequestEvent = UiSchema.TaggedEnum({
  SignInRequested: {}
})
const message = PasswordRecoveryLinkRequestMessage

/** Request-only view; an acknowledgement never grants reset capability. */
export const PasswordRecoveryLinkRequest = Html.component({
  name: "PasswordRecoveryLinkRequest",
  props: Schema.Struct({}),
  model: Schema.Struct({
    phase: Schema.Literals(["ready", "pending", "acknowledged", "unconfirmed"]),
    invalidEmail: Schema.Boolean
  }),
  message,
  events: PasswordRecoveryLinkRequestEvent,
  restore: false
}).make({
  init: ($) => $.set({ phase: "ready", invalidEmail: false }),
  update: {
    Requested: ($, { email }) => {
      if ($.model.phase === "pending" || $.model.phase === "acknowledged")
        return $.model
      if (
        validateEmailAddress(Redacted.value(email).trim(), {
          requiredMessage: emailIssue,
          invalidMessage: emailIssue
        })
      )
        return $.evolve({ phase: "ready", invalidEmail: true })
      return $.evolve({ phase: "pending", invalidEmail: false }).run(
        RequestPasswordReset.make({ email }).pipe(
          Command.map((outcome) => message.RequestSettled({ outcome }))
        )
      )
    },
    RequestSettled: ($, { outcome }) =>
      $.model.phase === "pending" ? $.evolve({ phase: outcome }) : $.model,
    Edited: ($) =>
      $.model.invalidEmail || $.model.phase === "unconfirmed"
        ? $.evolve({ phase: "ready", invalidEmail: false })
        : $.model,
    ReturnedToRequest: ($) =>
      $.model.phase === "acknowledged" ? $.evolve({ phase: "ready" }) : $.model,
    SignInSelected: ($) =>
      $.model.phase === "pending"
        ? $.model
        : $.set($.model).emit(
            PasswordRecoveryLinkRequestEvent.SignInRequested()
          )
  },
  view: (h, { phase, invalidEmail }) => {
    const pending = phase === "pending"
    const acknowledged = phase === "acknowledged"
    return Card(h, { className: "w-full max-w-sm" }).children(
      CardHeader(h).children(
        CardTitle(h).children(
          acknowledged ? "Check your email" : "Forgot Password"
        )
      ),
      CardContent(h)
        .class("grid gap-4")
        .children(
          h.p
            .attr("role", "status")
            .class("text-sm text-muted-foreground")
            .children(
              acknowledged
                ? "If the address is eligible, check your email for a reset link."
                : pending
                  ? "Requesting a reset link…"
                  : "Enter your email to request a reset link."
            ),
          acknowledged
            ? Button(h, { variant: "outline", props: { type: "button" } })
                .on("click", message.ReturnedToRequest(), {
                  preventDefault: "always"
                })
                .children("Use a different email")
            : h.form
                .attrs({
                  method: "post",
                  novalidate: "",
                  "aria-label": "Password recovery by link",
                  "aria-busy": pending ? "true" : undefined
                })
                .class("grid gap-4")
                .on(
                  "submit",
                  ({ fields }) =>
                    message.Requested({
                      email: Redacted.make(fields["email"] ?? "")
                    }),
                  { preventDefault: "always" }
                )
                .children(
                  Field(h, {
                    props: { disabled: pending, invalid: invalidEmail },
                    view: (field) =>
                      FieldRoot(h, field).children(
                        FieldLabel(h, field).children("Email"),
                        field
                          .control(h.input)
                          .attrs({
                            name: "email",
                            type: "email",
                            autocomplete: "email",
                            required: "",
                            spellcheck: "false",
                            autocapitalize: "none"
                          })
                          .class(inputVariants())
                          .on("input", () => message.Edited()),
                        FieldIssue(h, field)?.children(emailIssue)
                      )
                  }),
                  h.p
                    .attr("role", "alert")
                    .class(
                      phase === "unconfirmed"
                        ? "text-sm text-destructive"
                        : "sr-only"
                    )
                    .children(
                      phase === "unconfirmed"
                        ? "Could not confirm the reset link request."
                        : ""
                    ),
                  Button(h, { props: { type: "submit", disabled: pending } })
                    .attr("data-loading", pending ? "" : undefined)
                    .children("Send Reset Link")
                ),
          Button(h, {
            variant: "link",
            props: { type: "button", disabled: pending }
          })
            .on("click", message.SignInSelected(), { preventDefault: "always" })
            .children("Sign In")
        )
    )
  }
})
