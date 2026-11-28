import {
  SendVerificationEmail,
  SendVerificationEmailOutcome
} from "@better-auth-ui/effect-ui"
import { Command, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "../ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"

export const VerifyEmailLinkMessage = UiSchema.TaggedEnum({
  RequestedLink: {},
  SendSettled: { outcome: SendVerificationEmailOutcome }
})

const message = VerifyEmailLinkMessage

export const VerifyEmailLink = Html.component({
  name: "VerifyEmailLink",
  props: Schema.Struct({
    status: Schema.Literals(["unverified", "verified", "unavailable"])
  }),
  model: Schema.Struct({
    acknowledged: Schema.Boolean,
    phase: Schema.Literals(["ready", "pending", "acknowledged", "unconfirmed"])
  }),
  message,
  restore: false
}).make({
  init: ($) => $.set({ acknowledged: false, phase: "ready" }),
  update: {
    RequestedLink: ($) => {
      if ($.props.status !== "unverified" || $.model.phase === "pending")
        return $.model
      return $.evolve({ phase: "pending" }).run(
        SendVerificationEmail.make().pipe(
          Command.map((outcome) => message.SendSettled({ outcome }))
        )
      )
    },
    SendSettled: ($, { outcome }) =>
      $.model.phase === "pending"
        ? $.evolve({
            phase: outcome,
            acknowledged: $.model.acknowledged || outcome === "acknowledged"
          })
        : $.model
  },
  view: (h, { acknowledged, phase }) => {
    const { status } = h.props
    const pending = phase === "pending"
    const notice =
      status === "verified"
        ? "Email verified."
        : status === "unavailable"
          ? ""
          : pending
            ? "Requesting a link…"
            : phase === "acknowledged"
              ? "Link request accepted. Delivery and verification are not confirmed."
              : phase === "ready"
                ? "Request a verification link for your account."
                : ""
    const alert =
      status === "unavailable"
        ? "Could not check your email verification status."
        : status === "unverified" && phase === "unconfirmed"
          ? "Could not confirm the link request."
          : ""
    return Card(h, { className: "w-full max-w-sm" }).children(
      CardHeader(h).children(CardTitle(h).children("Verify your email")),
      CardContent(h)
        .class("grid gap-4")
        .children(
          h.p
            .attr("role", "status")
            .class(notice ? "text-sm text-muted-foreground" : "sr-only")
            .children(notice),
          h.p
            .attr("role", "alert")
            .class(alert ? "text-sm text-destructive" : "sr-only")
            .children(alert),
          status === "unverified"
            ? Button(h, {
                loading: pending,
                props: { type: "button" },
                onPress: message.RequestedLink()
              }).children(acknowledged ? "Resend Link" : "Send Link")
            : null
        )
    )
  }
})
