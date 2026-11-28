import {
  localization,
  SignUpEmail,
  SignUpOutcome
} from "@better-auth-ui/effect-ui"
import { Command, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Field } from "@effect/ui-kit"
import { Redacted, Schema } from "effect"
import { Button } from "../ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { FieldLabel, FieldRoot } from "../ui/field"
import { InputGroup } from "../ui/input"

export const SignUpMessage = UiSchema.TaggedEnum({
  Submitted: {
    name: Schema.Redacted(Schema.String),
    email: Schema.Redacted(Schema.String),
    username: Schema.Redacted(Schema.String),
    password: Schema.Redacted(Schema.String)
  },
  Settled: { outcome: SignUpOutcome }
})
export const SignUpEvent = UiSchema.TaggedEnum({ Accepted: {} })

const copy = localization.auth
const controls = [
  ["name", copy.name, copy.namePlaceholder, "text"],
  ["email", copy.email, copy.emailPlaceholder, "email"],
  ["username", "Username", "username", "text", "3", "30"],
  ["password", copy.password, copy.passwordPlaceholder, "password", "8", "128"]
] as const

export const SignUp = Html.component({
  name: "SignUp",
  props: Schema.Struct({}),
  model: Schema.Struct({
    status: Schema.Literals(["idle", "pending", "failed", "accepted"])
  }),
  message: SignUpMessage,
  events: SignUpEvent,
  restore: false
}).make({
  init: ($) => $.set({ status: "idle" }),
  update: {
    Submitted: ($, { name, email, username, password }) => {
      if ($.model.status === "pending" || $.model.status === "accepted")
        return $.model
      return $.evolve({ status: "pending" }).run(
        SignUpEmail.make({ name, email, username, password }).pipe(
          Command.map((outcome) => SignUpMessage.Settled({ outcome }))
        )
      )
    },
    Settled: ($, { outcome: { _tag: result } }) => {
      if ($.model.status !== "pending") return $.model
      return result === "Accepted"
        ? $.evolve({ status: "accepted" }).emit(SignUpEvent.Accepted())
        : $.evolve({ status: "failed" })
    }
  },
  view: (h, { status }) => {
    const disabled = status === "pending" || status === "accepted"
    return Card(h, { className: "w-full max-w-sm" }).children(
      CardHeader(h).children(CardTitle(h).children(copy.signUp)),
      CardContent(h).children(
        h.form
          .attrs({
            "aria-label": copy.signUp,
            method: "post",
            "data-slot": "field-group"
          })
          .class(nova.group)
          // No edit messages or controlled values. Redact before dispatch.
          .on(
            "submit",
            ({ fields }) =>
              SignUpMessage.Submitted({
                name: Redacted.make(fields["name"] ?? ""),
                email: Redacted.make(fields["email"] ?? ""),
                username: Redacted.make(fields["username"] ?? ""),
                password: Redacted.make(fields["password"] ?? "")
              }),
            { preventDefault: "always" }
          )
          .children(
            ...controls.map((spec) => {
              const [name, label, hint, type, minlength, maxlength] = spec
              return Field(h, {
                key: name,
                props: { disabled },
                view: (field) => {
                  const grouped = name === "username" || name === "password"
                  const control = field
                    .control(h.input)
                    .attrs({
                      name,
                      type,
                      placeholder: hint,
                      minlength,
                      maxlength,
                      required: "",
                      autocomplete: name === "password" ? "new-password" : name,
                      "data-slot": grouped ? "input-group-control" : "input"
                    })
                    .class(grouped ? nova.password : nova.email)
                  return FieldRoot(h, field)
                    .attrs({
                      "data-slot": "field",
                      "data-orientation": "vertical",
                      role: "group"
                    })
                    .attr("class", nova.field)
                    .children(
                      FieldLabel(h, field)
                        .attr("data-slot", "field-label")
                        .attr("class", nova.label)
                        .children(label),
                      grouped
                        ? InputGroup(h)
                            .attrs({
                              "data-slot": "input-group",
                              role: "group"
                            })
                            .attr("class", nova.inputGroup)
                            .children(
                              name === "username" &&
                                h.span
                                  .attrs({
                                    "data-slot": "input-group-addon",
                                    "data-align": "inline-start",
                                    "aria-hidden": "true"
                                  })
                                  .class(
                                    "flex h-auto select-none items-center gap-2 py-1.5 pl-2.5 text-sm font-medium text-muted-foreground"
                                  )
                                  .children("@"),
                              control
                            )
                        : control
                    )
                }
              })
            }),
            status === "failed" &&
              h.p
                .attr("role", "alert")
                .class("text-sm text-destructive")
                .children("Could not confirm sign-up."),
            Button(h, { props: { type: "submit", disabled } })
              .attrs({
                "data-slot": "button",
                "data-variant": "default",
                "data-size": "default",
                "aria-busy": status === "pending" ? "true" : undefined
              })
              .attr("class", nova.submit)
              .children(copy.signUp)
          )
      )
    )
  }
})

// Match the existing installed Nova Sign In primitives.
const nova = {
  group:
    "group/field-group @container/field-group flex w-full flex-col gap-5 data-[slot=checkbox-group]:gap-3 *:data-[slot=field-group]:gap-4",
  field:
    "group/field flex w-full gap-2 data-[invalid=true]:text-destructive flex-col *:w-full [&>.sr-only]:w-auto",
  label:
    "items-center text-sm font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50 group/field-label peer/field-label flex w-fit gap-2 leading-snug group-data-[disabled=true]/field:opacity-50 has-data-checked:border-primary/30 has-data-checked:bg-primary/5 has-[>[data-slot=field]]:rounded-lg has-[>[data-slot=field]]:border *:data-[slot=field]:p-2.5 dark:has-data-checked:border-primary/20 dark:has-data-checked:bg-primary/10 has-[>[data-slot=field]]:w-full has-[>[data-slot=field]]:flex-col",
  email:
    "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
  password:
    "h-8 w-full min-w-0 border-input px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent",
  inputGroup:
    "group/input-group relative flex h-8 w-full min-w-0 items-center rounded-lg border border-input transition-colors outline-none in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:ring-0 has-disabled:bg-input/50 has-disabled:opacity-50 has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-3 has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50 has-[[data-slot][aria-invalid=true]]:border-destructive has-[[data-slot][aria-invalid=true]]:ring-3 has-[[data-slot][aria-invalid=true]]:ring-destructive/20 has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>textarea]:h-auto dark:bg-input/30 dark:has-disabled:bg-input/80 dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40 has-[>[data-align=block-end]]:[&>input]:pt-3 has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5",
  submit:
    "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 bg-primary text-primary-foreground [a]:hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 relative overflow-visible"
}
