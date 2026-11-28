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
import {
  FieldError as renderFieldIssue,
  FieldLabel,
  FieldRoot
} from "../ui/field"
import { InputGroup } from "../ui/input"

export const SignUpMessage = UiSchema.TaggedEnum({
  Submitted: {
    name: Schema.Redacted(Schema.String),
    email: Schema.Redacted(Schema.String),
    username: Schema.Redacted(Schema.String),
    password: Schema.Redacted(Schema.String)
  },
  Settled: { outcome: SignUpOutcome },
  ToggledPassword: {},
  EditedPassword: {}
})
export const SignUpEvent = UiSchema.TaggedEnum({ Accepted: {} })

const copy = localization.auth
const minPasswordLength = 8
const maxPasswordLength = 128
const controls = [
  ["name", copy.name, copy.namePlaceholder, "text"],
  ["email", copy.email, copy.emailPlaceholder, "email"],
  ["username", "Username", "username", "text", "3", "30"],
  [
    "password",
    copy.password,
    copy.passwordPlaceholder,
    "password",
    String(minPasswordLength)
  ]
] as const

export const SignUp = Html.component({
  name: "SignUp",
  props: Schema.Struct({
    signInHref: Schema.optional(Schema.NullOr(Schema.String))
  }),
  model: Schema.Struct({
    status: Schema.Literals(["idle", "pending", "failed", "accepted"]),
    visible: Schema.Boolean,
    passwordIssue: Schema.optional(Schema.String)
  }),
  message: SignUpMessage,
  events: SignUpEvent,
  restore: false
}).make({
  init: ($) => $.set({ status: "idle", visible: false }),
  update: {
    Submitted: ($, { name, email, username, password }) => {
      if ($.model.status === "pending" || $.model.status === "accepted")
        return $.model
      const length = Redacted.value(password).length
      if (length < minPasswordLength || length > maxPasswordLength) {
        const passwordIssue =
          length < minPasswordLength
            ? copy.tooShort.replace("{{min}}", String(minPasswordLength))
            : copy.tooLong.replace("{{max}}", String(maxPasswordLength))
        return $.evolve({ status: "idle", passwordIssue })
      }
      return $.evolve({
        status: "pending",
        visible: false,
        passwordIssue: undefined
      }).run(
        SignUpEmail.make({ name, email, username, password }).pipe(
          Command.map((outcome) => SignUpMessage.Settled({ outcome }))
        )
      )
    },
    ToggledPassword: ($) =>
      $.model.status === "pending" || $.model.status === "accepted"
        ? $.model
        : $.evolve({ visible: !$.model.visible }),
    EditedPassword: ($) =>
      $.model.passwordIssue === undefined
        ? $.model
        : $.evolve({ passwordIssue: undefined }),
    Settled: ($, { outcome: { _tag: result } }) => {
      if ($.model.status !== "pending") return $.model
      return result === "Accepted"
        ? $.evolve({ status: "accepted" }).emit(SignUpEvent.Accepted())
        : $.evolve({ status: "failed" })
    }
  },
  view: (h, { status, visible, passwordIssue }) => {
    const { signInHref } = h.props
    const disabled = status === "pending" || status === "accepted"
    const toggleLabel = visible ? copy.hidePassword : copy.showPassword
    const eye = visible
      ? h.svg
          .attrs({
            width: "24",
            height: "24",
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "2",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "aria-hidden": "true"
          })
          .class("lucide lucide-eye-off")
          .children(
            h.path.attrs({
              d: "M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"
            }),
            h.path.attrs({ d: "M14.084 14.158a3 3 0 0 1-4.242-4.242" }),
            h.path.attrs({
              d: "M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"
            }),
            h.path.attrs({ d: "m2 2 20 20" })
          )
      : h.svg
          .attrs({
            width: "24",
            height: "24",
            viewBox: "0 0 24 24",
            fill: "none",
            stroke: "currentColor",
            "stroke-width": "2",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "aria-hidden": "true"
          })
          .class("lucide lucide-eye")
          .children(
            h.path.attrs({
              d: "M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"
            }),
            h.circle.attrs({ cx: "12", cy: "12", r: "3" })
          )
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
          // Form values stay in the DOM until submit. Redact before dispatch.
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
              const isPassword = name === "password"
              const issue = isPassword ? passwordIssue : undefined
              return Field(h, {
                key: name,
                props: { disabled, invalid: Boolean(issue) },
                view: (field) => {
                  const control = field
                    .control(h.input)
                    .attrs({
                      name,
                      type: isPassword && visible ? "text" : type,
                      placeholder: hint,
                      minlength,
                      maxlength,
                      required: "",
                      autocomplete: isPassword ? "new-password" : name,
                      spellcheck: isPassword ? "false" : undefined,
                      autocorrect: isPassword ? "off" : undefined,
                      autocapitalize: isPassword ? "none" : undefined,
                      "data-slot": isPassword ? "input-group-control" : "input"
                    })
                    .class(isPassword ? nova.password : nova.input)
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
                      isPassword
                        ? InputGroup(h)
                            .attrs({
                              "data-slot": "input-group",
                              role: "group"
                            })
                            .attr("class", nova.inputGroup)
                            .children(
                              control.on("input", () =>
                                SignUpMessage.EditedPassword()
                              ),
                              h.div
                                .attrs({
                                  "data-slot": "input-group-addon",
                                  "data-align": "inline-end",
                                  role: "group"
                                })
                                .class(nova.addon)
                                .children(
                                  Button(h, {
                                    props: { type: "button", disabled },
                                    onPress: SignUpMessage.ToggledPassword()
                                  })
                                    .attrs({
                                      "data-slot": "button",
                                      "data-variant": "ghost",
                                      "data-size": "icon-xs",
                                      "aria-label": toggleLabel,
                                      title: toggleLabel
                                    })
                                    .attr("class", nova.toggle)
                                    .children(eye)
                                )
                            )
                        : control,
                      issue &&
                        renderFieldIssue(h, field)
                          ?.attrs({ role: "alert", "data-slot": "field-error" })
                          .children(issue)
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
          ),
        // The app controls the destination; following it does not dispatch.
        signInHref !== undefined &&
          h.div.class("mt-4 flex w-full flex-col items-center gap-3").children(
            h.p
              .attr("data-slot", "field-description")
              .class(nova.footer)
              .children(
                copy.alreadyHaveAnAccount,
                " ",
                signInHref === null || status === "pending"
                  ? h.span.class(nova.footerLabel).children(copy.signIn)
                  : h.a
                      .attr("href", signInHref)
                      .class(nova.footerLabel, "hover:text-primary")
                      .children(copy.signIn)
              )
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
  input:
    "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
  password:
    "h-8 w-full min-w-0 border-input px-2.5 py-1 text-base transition-colors outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 md:text-sm dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 flex-1 rounded-none border-0 bg-transparent shadow-none ring-0 focus-visible:ring-0 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent",
  inputGroup:
    "group/input-group relative flex h-8 w-full min-w-0 items-center rounded-lg border border-input transition-colors outline-none in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:ring-0 has-disabled:bg-input/50 has-disabled:opacity-50 has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-3 has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50 has-[[data-slot][aria-invalid=true]]:border-destructive has-[[data-slot][aria-invalid=true]]:ring-3 has-[[data-slot][aria-invalid=true]]:ring-destructive/20 has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col has-[>textarea]:h-auto dark:bg-input/30 dark:has-disabled:bg-input/80 dark:has-[[data-slot][aria-invalid=true]]:ring-destructive/40 has-[>[data-align=block-end]]:[&>input]:pt-3 has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5",
  addon:
    "flex h-auto cursor-text items-center justify-center gap-2 py-1.5 text-sm font-medium text-muted-foreground select-none group-data-[disabled=true]/input-group:opacity-50 [&>kbd]:rounded-[calc(var(--radius)-5px)] [&>svg:not([class*='size-'])]:size-4 order-last pr-2 has-[>button]:mr-[-0.3rem] has-[>kbd]:mr-[-0.15rem]",
  toggle:
    "group/button shrink-0 justify-center border border-transparent bg-clip-padding font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 flex items-center gap-2 text-sm shadow-none size-6 rounded-[calc(var(--radius)-3px)] p-0 has-[>svg]:p-0",
  footer:
    "text-center text-sm leading-normal font-normal text-muted-foreground",
  footerLabel: "underline underline-offset-4",
  submit:
    "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 bg-primary text-primary-foreground [a]:hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 relative overflow-visible"
}
