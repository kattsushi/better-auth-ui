import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Schema } from "effect"
import { Button } from "../ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"

export const ResetLinkSentEvent = UiSchema.TaggedEnum({
  ReturnRequested: {},
  SignInRequested: {}
})

/** A neutral request receipt, not confirmation of delivery or reset access. */
export const ResetLinkSent = Html.component({
  name: "ResetLinkSent",
  props: Schema.Struct({}),
  model: Schema.Struct({}),
  message: ResetLinkSentEvent,
  events: ResetLinkSentEvent,
  restore: false
}).make({
  init: () => ({}),
  update: {
    ReturnRequested: ($) => $.emit(ResetLinkSentEvent.ReturnRequested()),
    SignInRequested: ($) => $.emit(ResetLinkSentEvent.SignInRequested())
  },
  view: (h) =>
    resetLinkSentCard(
      h,
      ResetLinkSentEvent.ReturnRequested(),
      ResetLinkSentEvent.SignInRequested()
    )
})

export function resetLinkSentCard<Msg>(
  h: Pick<Html.Tags<Msg>, "section" | "div" | "h1" | "p" | "button">,
  returnRequested: NoInfer<Msg>,
  signInRequested: NoInfer<Msg>
) {
  return Card(h, { className: "w-full max-w-sm" }).children(
    CardHeader(h).children(CardTitle(h).children("Check your email")),
    CardContent(h)
      .class("grid gap-4")
      .children(
        h.p
          .attr("role", "status")
          .class("text-sm text-muted-foreground")
          .children(
            "If the address is eligible, check your email for a reset link."
          ),
        Button(h, { variant: "outline", props: { type: "button" } })
          .on("click", returnRequested, { preventDefault: "always" })
          .children("Use a different email"),
        Button(h, { variant: "link", props: { type: "button" } })
          .on("click", signInRequested, { preventDefault: "always" })
          .children("Sign In")
      )
  )
}
