import { SessionState, SessionStatus } from "@better-auth-ui/effect-ui"
import { Command, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"

export const AuthRedirectMessage = UiSchema.TaggedEnum({
  Settled: { status: SessionState }
})
export const AuthRedirectEvent = UiSchema.TaggedEnum({
  Continue: {},
  SignIn: {}
})

export const AuthRedirect = Html.component({
  name: "AuthRedirect",
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    status: Schema.Literals(["pending", "signedIn", "anonymous", "unavailable"])
  }),
  message: AuthRedirectMessage,
  events: AuthRedirectEvent,
  restore: false
}).make({
  init: ($) =>
    $.set({ status: "pending" }).run(
      SessionStatus.make().pipe(
        Command.map((status) => AuthRedirectMessage.Settled({ status }))
      )
    ),
  update: {
    Settled: ($, { status }) => {
      if ($.model.status !== "pending") return $.model
      const settled = $.evolve({ status })
      if (status === "signedIn") {
        return settled.emit(AuthRedirectEvent.Continue())
      }
      if (status === "anonymous") {
        return settled.emit(AuthRedirectEvent.SignIn())
      }
      return settled
    }
  },
  view: (h, { status }) =>
    status === "pending"
      ? h.svg
          .attrs({
            role: "status",
            "aria-label": "Loading",
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "2",
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          })
          .class("m-auto size-4 animate-spin", h.props.className)
          .children(h.path.attr("d", "M21 12a9 9 0 1 1-6.219-8.56"))
      : status === "unavailable"
        ? h.p
            .attr("role", "alert")
            .class("text-sm text-destructive", h.props.className)
            .children("Could not check your session.")
        : h.div.attr("hidden", "")
})
