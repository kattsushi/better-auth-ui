import {
  SendVerificationOtp,
  SendVerificationOtpOutcome,
  VerifyEmailOtp as VerifyCommand,
  VerifyEmailOtpOutcome
} from "@better-auth-ui/effect-ui"
import { Command, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Redacted, Schema } from "effect"
import { Button } from "../ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { inputVariants } from "../ui/input"

export const VerifyEmailOtpMessage = UiSchema.TaggedEnum({
  RequestedCode: {},
  Submitted: { code: Schema.Redacted(Schema.String) },
  Edited: {},
  SendSettled: { outcome: SendVerificationOtpOutcome },
  VerifySettled: { outcome: VerifyEmailOtpOutcome }
})
export const VerifyEmailOtpEvent = UiSchema.TaggedEnum({ Verified: {} })

const message = VerifyEmailOtpMessage
const codePattern = "[0-9]{6}"
const validCode = new RegExp(`^(?:${codePattern})$`, "u")
const title = "Verify your email"

export const VerifyEmailOtp = Html.component({
  name: "VerifyEmailOtp",
  props: Schema.Struct({}),
  model: Schema.Struct({
    requested: Schema.Boolean,
    phase: Schema.Literals(["idle", "sending", "verifying", "verified"]),
    feedback: Schema.Literals([
      "none",
      "acknowledged",
      "send-unconfirmed",
      "verify-unconfirmed",
      "invalid-code"
    ])
  }),
  message,
  events: VerifyEmailOtpEvent,
  restore: false
}).make({
  init: ($) => $.set({ requested: false, phase: "idle", feedback: "none" }),
  update: {
    RequestedCode: ($) =>
      $.model.phase !== "idle"
        ? $.model
        : $.evolve({ phase: "sending", feedback: "none" }).run(
            SendVerificationOtp.make().pipe(
              Command.map((outcome) => message.SendSettled({ outcome }))
            )
          ),
    Submitted: ($, { code }) => {
      if ($.model.phase !== "idle" || !$.model.requested) return $.model
      if (!validCode.test(Redacted.value(code)))
        return $.evolve({ feedback: "invalid-code" })
      return $.evolve({ phase: "verifying", feedback: "none" }).run(
        VerifyCommand.make({ code }).pipe(
          Command.map((outcome) => message.VerifySettled({ outcome }))
        )
      )
    },
    Edited: ($) =>
      $.model.phase === "idle" &&
      ($.model.feedback === "invalid-code" ||
        $.model.feedback === "verify-unconfirmed")
        ? $.evolve({ feedback: "none" })
        : $.model,
    SendSettled: ($, { outcome }) => {
      if ($.model.phase !== "sending") return $.model
      return outcome === "acknowledged"
        ? $.evolve({ phase: "idle", requested: true, feedback: outcome })
        : $.evolve({ phase: "idle", feedback: "send-unconfirmed" })
    },
    VerifySettled: ($, { outcome }) => {
      if ($.model.phase !== "verifying") return $.model
      return outcome === "verified"
        ? $.evolve({ phase: "verified" }).emit(VerifyEmailOtpEvent.Verified())
        : $.evolve({ phase: "idle", feedback: "verify-unconfirmed" })
    }
  },
  view: (h, { requested, phase, feedback }) => {
    const busy = phase === "sending" || phase === "verifying"
    const locked = phase !== "idle"
    const invalid =
      feedback === "invalid-code" || feedback === "verify-unconfirmed"
    const status =
      phase === "sending"
        ? "Requesting a code…"
        : phase === "verifying"
          ? "Checking the code…"
          : phase === "verified"
            ? "Email verified."
            : feedback === "acknowledged"
              ? "Code request accepted."
              : ""
    const alert =
      feedback === "send-unconfirmed"
        ? "Could not confirm the code request."
        : feedback === "verify-unconfirmed"
          ? "Could not confirm email verification."
          : feedback === "invalid-code"
            ? "Enter a six-digit code."
            : ""
    return Card(h, { className: "w-full max-w-sm" }).children(
      CardHeader(h).children(CardTitle(h).children(title)),
      CardContent(h)
        .class("grid gap-4")
        .children(
          h.form
            .attrs({
              "aria-label": title,
              "aria-busy": busy ? "true" : "false",
              method: "post"
            })
            .class("grid gap-4")
            .on(
              "submit",
              ({ fields }) =>
                message.Submitted({
                  code: Redacted.make(fields["code"] ?? "")
                }),
              { preventDefault: "always" }
            )
            .children(
              requested
                ? h.label.class("grid gap-2 text-sm font-medium").children(
                    "Verification code",
                    h.input
                      .attrs({
                        name: "code",
                        type: "text",
                        inputmode: "numeric",
                        autocomplete: "one-time-code",
                        spellcheck: "false",
                        autocapitalize: "none",
                        autocorrect: "off",
                        pattern: codePattern,
                        required: "",
                        readonly: locked ? "" : undefined,
                        "aria-invalid": invalid ? "true" : undefined
                      })
                      .class(inputVariants())
                      .on("input", () => message.Edited())
                  )
                : null,
              requested
                ? Button(h, {
                    props: { type: "submit", disabled: locked }
                  }).children("Verify Code")
                : null,
              Button(h, {
                props: { type: "button", disabled: locked },
                onPress: message.RequestedCode()
              }).children(requested ? "Resend Code" : "Send Code")
            ),
          h.div
            .attrs({ role: "status" })
            .class(status ? "text-sm text-muted-foreground" : "sr-only")
            .children(status),
          h.div
            .attrs({ role: "alert" })
            .class(alert ? "text-sm text-destructive" : "sr-only")
            .children(alert)
        )
    )
  }
})
