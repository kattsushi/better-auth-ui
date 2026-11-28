import {
  localization,
  SignInEmail,
  SignInFailure,
  validateEmailAddress,
  validateStringLength
} from "@better-auth-ui/effect-ui"
import { Command, UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Button, Field } from "@effect/ui-kit"
import { Match, Redacted, Schema } from "effect"

export const SignInMessage = UiSchema.TaggedEnum({
  Submitted: {
    email: Schema.Redacted(Schema.String),
    password: Schema.Redacted(Schema.String),
    rememberMe: Schema.Boolean
  },
  EditedEmail: {},
  EditedPassword: {},
  ToggledPassword: {},
  Rejected: { reason: SignInFailure },
  Accepted: {}
})

export const SignInEvent = UiSchema.TaggedEnum({ SignedIn: {} })

const copy = localization.auth
const errors = {
  credentials: "Invalid email or password",
  rateLimited: localization.errors.rateLimited,
  unavailable: localization.errors.generic
} satisfies Record<typeof SignInFailure.Type, string>

const minLength = 8
const maxLength = 128

export const SignIn = Html.component({
  name: "SignIn",
  model: Schema.Struct({
    status: Schema.Literals(["idle", "pending", "accepted"]),
    visible: Schema.Boolean,
    emailError: Schema.optional(Schema.String),
    passwordError: Schema.optional(Schema.String),
    error: Schema.optional(SignInFailure)
  }),
  message: SignInMessage,
  events: SignInEvent,
  restore: false
}).make({
  init: () => ({ status: "idle", visible: false }),
  update: {
    Submitted: ($, { email, password, rememberMe }) => {
      if ($.model.status !== "idle") return $.model
      const address = Redacted.value(email).trim()
      const emailError = validateEmailAddress(address, {
        requiredMessage: copy.fieldRequired,
        invalidMessage: copy.invalidEmail
      })?.message
      const passwordError = validateStringLength(Redacted.value(password), {
        requiredMessage: copy.fieldRequired,
        minLength,
        maxLength,
        minLengthMessage: copy.tooShort.replace("{{min}}", String(minLength)),
        maxLengthMessage: copy.tooLong.replace("{{max}}", String(maxLength))
      })?.message
      if (emailError || passwordError) {
        return { ...$.model, emailError, passwordError, error: undefined }
      }
      return $.evolve({
        status: "pending",
        emailError: undefined,
        passwordError: undefined,
        error: undefined
      }).run(
        SignInEmail.make({
          email: Redacted.make(address),
          password,
          rememberMe
        }).pipe(
          Command.map((outcome) =>
            Match.valueTags(outcome, {
              Accepted: () => SignInMessage.Accepted(),
              Rejected: ({ reason }) => SignInMessage.Rejected({ reason })
            })
          )
        )
      )
    },
    EditedEmail: ($) =>
      $.model.status === "idle"
        ? { ...$.model, emailError: undefined, error: undefined }
        : $.model,
    EditedPassword: ($) =>
      $.model.status === "idle"
        ? { ...$.model, passwordError: undefined, error: undefined }
        : $.model,
    ToggledPassword: ($) => $.evolve({ visible: !$.model.visible }),
    Rejected: ($, { reason }) =>
      $.model.status === "pending"
        ? $.evolve({ status: "idle", error: reason })
        : $.model,
    Accepted: ($) =>
      $.model.status === "pending"
        ? $.evolve({ status: "accepted", visible: false }).emit(
            SignInEvent.SignedIn()
          )
        : $.model
  },
  view: (h, model) => {
    const disabled = model.status !== "idle"
    const pending = model.status === "pending"
    const toggleLabel = model.visible ? copy.hidePassword : copy.showPassword
    return h.section
      .attr("data-slot", "card")
      .class(
        "w-full max-w-sm flex flex-col gap-4 overflow-hidden rounded-xl bg-card py-4 text-sm text-card-foreground ring-1 ring-foreground/10"
      )
      .children(
        h.header
          .attr("data-slot", "card-header")
          .class("grid auto-rows-min items-start gap-1 rounded-t-xl px-4")
          .children(
            h.h1
              .attr("data-slot", "card-title")
              .class("font-heading text-xl leading-snug font-semibold")
              .children(copy.signIn)
          ),
        h.div
          .attr("data-slot", "card-content")
          .class("px-4")
          .children(
            h.form
              .attrs({
                "aria-label": copy.signIn,
                novalidate: "",
                method: "post"
              })
              .on(
                "submit",
                ({ fields }) =>
                  SignInMessage.Submitted({
                    email: Redacted.make(fields["email"] ?? ""),
                    password: Redacted.make(fields["password"] ?? ""),
                    rememberMe: fields["rememberMe"] === "on"
                  }),
                { preventDefault: "always" }
              )
              .class("flex flex-col gap-4")
              .children(
                h.div
                  .attr("data-slot", "field-group")
                  .class("flex w-full flex-col gap-6")
                  .children(
                    Field(h, {
                      key: "email",
                      props: {
                        disabled,
                        invalid: model.emailError !== undefined
                      },
                      view: (field) =>
                        field
                          .root(h.div)
                          .class(fieldClass)
                          .children(
                            field
                              .label(h.label)
                              .class(labelClass)
                              .children(copy.email),
                            field
                              .control(h.input)
                              .attrs({
                                name: "email",
                                type: "email",
                                autocomplete: "email",
                                placeholder: copy.emailPlaceholder,
                                required: ""
                              })
                              .attr("data-slot", "input")
                              .class(inputClass)
                              .on("input", SignInMessage.EditedEmail()),
                            model.emailError &&
                              field
                                .error(h.div)
                                ?.attr("role", "alert")
                                .class(errorClass)
                                .children(model.emailError)
                          )
                    }),
                    Field(h, {
                      key: "password",
                      props: {
                        disabled,
                        invalid: model.passwordError !== undefined
                      },
                      view: (field) =>
                        field
                          .root(h.div)
                          .class(fieldClass)
                          .children(
                            field
                              .label(h.label)
                              .class(labelClass)
                              .children(copy.password),
                            h.div
                              .attrs({
                                "data-slot": "input-group",
                                role: "group"
                              })
                              .class(inputGroupClass)
                              .children(
                                field
                                  .control(h.input)
                                  .attrs({
                                    "data-slot": "input-group-control",
                                    name: "password",
                                    type: model.visible ? "text" : "password",
                                    autocomplete: "current-password",
                                    placeholder: copy.passwordPlaceholder,
                                    required: "",
                                    minlength: String(minLength),
                                    maxlength: String(maxLength)
                                  })
                                  .class(
                                    "w-full min-w-0 px-2.5 py-1 text-base outline-none placeholder:text-muted-foreground md:text-sm"
                                  )
                                  .on("input", SignInMessage.EditedPassword()),
                                h.div
                                  .attrs({
                                    "data-slot": "input-group-addon",
                                    "data-align": "inline-end"
                                  })
                                  .class(
                                    "order-last pr-2 has-[>button]:mr-[-0.3rem] flex items-center text-muted-foreground"
                                  )
                                  .children(
                                    Button(h, {
                                      props: { disabled },
                                      onPress: SignInMessage.ToggledPassword()
                                    })
                                      .attrs({
                                        "aria-label": toggleLabel,
                                        title: toggleLabel,
                                        "data-variant": "ghost",
                                        "data-size": "icon-xs"
                                      })
                                      .class(
                                        buttonClass,
                                        "size-6 rounded-[min(var(--radius-md),10px)] hover:bg-muted hover:text-foreground dark:hover:bg-muted/50"
                                      )
                                      .children(
                                        h.span
                                          .attrs({
                                            "aria-hidden": "true",
                                            "data-sign-in-eye": model.visible
                                              ? "off"
                                              : "on"
                                          })
                                          .class("size-3")
                                      )
                                  )
                              ),
                            model.passwordError &&
                              field
                                .error(h.div)
                                ?.attr("role", "alert")
                                .class(errorClass)
                                .children(model.passwordError)
                          )
                    }),
                    h.label
                      .class("my-1 flex items-center gap-3", labelClass)
                      .children(
                        h.input
                          .attrs({ type: "checkbox", name: "rememberMe" })
                          .disabled(disabled)
                          .class(
                            "size-4 rounded-[4px] accent-primary focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                          ),
                        copy.rememberMe
                      ),
                    model.error &&
                      h.div
                        .attr("role", "alert")
                        .class(errorClass)
                        .children(errors[model.error]),
                    Button(h, { props: { type: "submit", disabled } })
                      .attrs({
                        "data-slot": "button",
                        "data-variant": "default",
                        "data-size": "default",
                        "aria-busy": pending ? "true" : undefined
                      })
                      .class(
                        buttonClass,
                        "w-full h-8 gap-1.5 px-2.5 bg-primary text-primary-foreground"
                      )
                      .children(
                        pending &&
                          h.span
                            .attr("aria-hidden", "true")
                            .class(
                              "size-4 animate-spin rounded-full border-2 border-current border-r-transparent"
                            ),
                        copy.signIn
                      )
                  )
              )
          )
      )
  }
})

const fieldClass = "flex w-full flex-col gap-3"
const labelClass = "text-sm leading-none font-medium select-none"
const errorClass = "text-sm font-normal text-destructive"
const inputClass =
  "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:aria-invalid:ring-destructive/40"
const inputGroupClass =
  "relative flex h-8 w-full min-w-0 items-center rounded-lg border border-input transition-colors outline-none has-disabled:bg-input/50 has-disabled:opacity-50 has-[[data-slot=input-group-control]:focus-visible]:border-ring has-[[data-slot=input-group-control]:focus-visible]:ring-3 has-[[data-slot=input-group-control]:focus-visible]:ring-ring/50 has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:ring-3 has-[[aria-invalid=true]]:ring-destructive/20 dark:bg-input/30 dark:has-[[aria-invalid=true]]:ring-destructive/40"
const buttonClass =
  "inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-50"
