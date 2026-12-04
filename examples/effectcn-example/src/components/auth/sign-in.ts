import {
  localization,
  SignInEmail,
  SignInFailure,
  type SignInOutcome,
  SignInUsername,
  usernameLocalization,
  validateEmailAddress,
  validateStringLength
} from "@better-auth-ui/effect-ui"
import { Command, type Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { Checkbox, Field } from "effect/ui/kit"
import { Match, Redacted, Schema } from "effect"
import { Button } from "#ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import { CheckboxIndicator, CheckboxLabel, CheckboxRoot } from "#ui/checkbox"
import {
  FieldError as renderFieldIssue,
  FieldLabel,
  FieldRoot
} from "#ui/field"
import { InputGroup } from "#ui/input"
import { Separator } from "#ui/separator"

const SignInViewFailure = Schema.Union([
  SignInFailure,
  Schema.Literal("usernameCredentials")
])

export const SignInMessage = UiSchema.TaggedEnum({
  Submitted: {
    email: Schema.Redacted(Schema.String),
    password: Schema.Redacted(Schema.String),
    rememberMe: Schema.Boolean
  },
  EditedEmail: { issue: Schema.optional(Schema.String) },
  EditedPassword: { issue: Schema.optional(Schema.String) },
  ToggledPassword: {},
  ToggledRememberMe: { checked: Schema.Boolean },
  RequestedPasswordFocus: {},
  SettledPasswordFocus: {},
  Rejected: { reason: SignInViewFailure },
  Accepted: {}
})

export const SignInProps = Schema.Struct({
  rememberMe: Schema.optional(Schema.Boolean),
  previewLayout: Schema.optional(Schema.Boolean),
  exampleLayout: Schema.optional(Schema.Boolean),
  recoveryHref: Schema.optional(Schema.String),
  signUpHref: Schema.optional(Schema.String)
})

export const SignInEvent = UiSchema.TaggedEnum({ SignedIn: {} })

const copy = localization.auth
const errors = {
  credentials: "Invalid email or password",
  usernameCredentials: "Invalid username or password",
  rateLimited: localization.errors.rateLimited,
  unavailable: localization.errors.generic
} satisfies Record<typeof SignInViewFailure.Type, string>

const passwordInput = Html.ref("SignInPassword", "input")
const minLength = 8
const maxLength = 128
const checkEmail = (value: string) =>
  validateEmailAddress(value, {
    requiredMessage: copy.fieldRequired,
    invalidMessage: copy.invalidEmail
  })?.message
const checkPassword = (value: string) =>
  validateStringLength(value, {
    requiredMessage: copy.fieldRequired,
    minLength,
    maxLength,
    minLengthMessage: copy.tooShort.replace("{{min}}", String(minLength)),
    maxLengthMessage: copy.tooLong.replace("{{max}}", String(maxLength))
  })?.message

type Submit = typeof SignInMessage.Submitted extends (
  args: infer Args
) => unknown
  ? Args
  : never

type SignInCompletion = ReturnType<
  typeof SignInMessage.Accepted | typeof SignInMessage.Rejected
>

function signInCompletion(
  outcome: typeof SignInOutcome.Type,
  credentialFailure: "credentials" | "usernameCredentials" = "credentials"
): SignInCompletion {
  return Match.valueTags(outcome, {
    Accepted: () => SignInMessage.Accepted(),
    Rejected: ({ reason }) =>
      SignInMessage.Rejected({
        reason: reason === "credentials" ? credentialFailure : reason
      })
  })
}

type UsernameCopy = Pick<
  typeof usernameLocalization,
  "username" | "usernameOrEmailPlaceholder"
>

function checkIdentifier(value: string, usernameEnabled: boolean) {
  if (!usernameEnabled) return checkEmail(value)
  const identifier = value.trim()
  return identifier.includes("@")
    ? checkEmail(identifier)
    : identifier
      ? undefined
      : copy.fieldRequired
}

const SignInModel = Schema.Struct({
  status: Schema.Literals(["idle", "pending", "accepted"]),
  visible: Schema.Boolean,
  remembered: Schema.Boolean,
  emailError: Schema.optional(Schema.String),
  passwordError: Schema.optional(Schema.String),
  error: Schema.optional(SignInViewFailure)
})

const SignInDefinition = Html.component({
  name: "SignIn",
  props: SignInProps,
  model: SignInModel,
  message: SignInMessage,
  events: SignInEvent,
  restore: false
})

function createSignIn<R>(
  submit: (
    args: Submit
  ) => Command.Issued<SignInCompletion, R, never, "Effect">,
  usernameCopy?: UsernameCopy
) {
  return SignInDefinition.make({
    init: () => ({
      status: "idle",
      visible: false,
      remembered: false
    }),
    update: {
      Submitted: ($, { email, password, rememberMe }) => {
        if ($.model.status !== "idle") return $.model
        const address = Redacted.value(email).trim()
        const emailError = checkIdentifier(address, usernameCopy !== undefined)
        const passwordError = checkPassword(Redacted.value(password))
        if (emailError || passwordError) {
          return {
            ...$.model,
            emailError,
            passwordError,
            error: undefined
          }
        }
        return $.evolve({
          status: "pending",
          emailError: undefined,
          passwordError: undefined,
          error: undefined
        }).run(submit({ email: Redacted.make(address), password, rememberMe }))
      },
      EditedEmail: ($, { issue }) =>
        $.model.status === "idle"
          ? { ...$.model, emailError: issue, error: undefined }
          : $.model,
      EditedPassword: ($, { issue }) =>
        $.model.status === "idle"
          ? { ...$.model, passwordError: issue, error: undefined }
          : $.model,
      ToggledPassword: ($) => $.evolve({ visible: !$.model.visible }),
      ToggledRememberMe: ($, { checked }) => $.evolve({ remembered: checked }),
      RequestedPasswordFocus: ($) =>
        $.model.status === "idle"
          ? $.run(
              HtmlCommand.focus(passwordInput, () =>
                SignInMessage.SettledPasswordFocus()
              )
            )
          : $.model,
      SettledPasswordFocus: ($) => $.model,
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
    view: (h, model) => presentation.view(h, model, usernameCopy)
  })
}

const presentation = {
  view: (
    h: Component.ViewHelper<
      typeof SignInProps.Type,
      typeof SignInMessage.Type,
      Html.Elements,
      object,
      never,
      object
    >,
    model: typeof SignInModel.Type,
    usernameCopy?: UsernameCopy
  ) => {
    const identifierName = usernameCopy ? "identifier" : "email"
    const { exampleLayout, previewLayout, rememberMe } = h.props
    const recoveryHref =
      model.status === "idle" ? h.props.recoveryHref : undefined
    const signUpHref = model.status === "idle" ? h.props.signUpHref : undefined
    const showAccountLayout = exampleLayout || previewLayout
    const disabled = model.status !== "idle"
    const pending = model.status === "pending"
    const { emailError, passwordError } = model
    const toggleLabel = model.visible ? copy.hidePassword : copy.showPassword
    const eye = model.visible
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
    const githubIcon = h.svg
      .attrs({ viewBox: "0 0 24 24", "aria-hidden": "true" })
      .children(
        h.path.attrs({
          fill: "currentColor",
          d: "M12 .297c-6.63 0-12 5.373-12 12c0 5.303 3.438 9.8 8.205 11.385c.6.113.82-.258.82-.577c0-.285-.01-1.04-.015-2.04c-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729c1.205.084 1.838 1.236 1.838 1.236c1.07 1.835 2.809 1.305 3.495.998c.108-.776.417-1.305.76-1.605c-2.665-.3-5.466-1.332-5.466-5.93c0-1.31.465-2.38 1.235-3.22c-.135-.303-.54-1.523.105-3.176c0 0 1.005-.322 3.3 1.23c.96-.267 1.98-.399 3-.405c1.02.006 2.04.138 3 .405c2.28-1.552 3.285-1.23 3.285-1.23c.645 1.653.24 2.873.12 3.176c.765.84 1.23 1.91 1.23 3.22c0 4.61-2.805 5.625-5.475 5.92c.42.36.81 1.096.81 2.22c0 1.606-.015 2.896-.015 3.286c0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"
        })
      )
    const exampleIcon = (paths: readonly string[]) =>
      h.svg
        .attrs({
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
          "aria-hidden": "true"
        })
        .children(...paths.map((path) => h.path.attr("d", path)))
    const exampleMethods = [
      [
        "Magic Link",
        exampleIcon([
          "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
          "m22 6-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 6"
        ])
      ],
      [
        "Email Code",
        exampleIcon([
          "M14.5 9.5h.01",
          "M17.815 14a6.5 6.5 0 1 0-7.63-7.63.53.53 0 0 1-.142.29l-7.75 7.75A1 1 0 0 0 2 15.12V21a1 1 0 0 0 1 1h5.88a1 1 0 0 0 .71-.29L11 20v-2h2a1 1 0 0 0 1-1v-2h2l1.815-1z"
        ])
      ],
      [
        "Passkey",
        exampleIcon([
          "M12 11v2",
          "M15.78 21.2c.2-1.04.72-2.7.72-5.7v-4a4.5 4.5 0 0 0-9 0v2",
          "M2 12a10 10 0 0 1 18-6",
          "M2 16h.01",
          "M21.8 16c.2-2 .131-5.354 0-6",
          "M5 19.5c.5-1.5 1-3.5 1-5.5v-2",
          "M9 22c1-2 1.5-3.5 1.5-6",
          "M12.5 22c.5-1.5 1-3.5 1-6"
        ])
      ]
    ] as const
    // No KitButton event wiring for actions that are only visual placeholders.
    const placeholder = (provider: string, icon: typeof githubIcon) =>
      h.button
        .attrs({
          type: "button",
          "aria-disabled": "true",
          disabled: exampleLayout ? "" : undefined,
          tabindex: exampleLayout ? "-1" : undefined,
          "data-slot": "button",
          "data-variant": "outline",
          "data-size": "default"
        })
        .class(nova.provider, exampleLayout && "disabled:opacity-100!")
        .children(icon, copy.continueWith.replace("{{provider}}", provider))
    const providers = [
      ["GitHub", githubIcon],
      [
        "Google",
        h.svg.attrs({ viewBox: "0 0 16 16", "aria-hidden": "true" }).children(
          h.g
            .attrs({
              fill: "none",
              "fill-rule": "evenodd",
              "clip-rule": "evenodd"
            })
            .children(
              h.path.attrs({
                fill: "#f44336",
                d: "M7.209 1.061c.725-.081 1.154-.081 1.933 0a6.57 6.57 0 0 1 3.65 1.82a100 100 0 0 0-1.986 1.93q-1.876-1.59-4.188-.734q-1.696.78-2.362 2.528a78 78 0 0 1-2.148-1.658a.26.26 0 0 0-.16-.027q1.683-3.245 5.26-3.86",
                opacity: "0.987"
              }),
              h.path.attrs({
                fill: "#ffc107",
                d: "M1.946 4.92q.085-.013.161.027a78 78 0 0 0 2.148 1.658A7.6 7.6 0 0 0 4.04 7.99q.037.678.215 1.331L2 11.116Q.527 8.038 1.946 4.92",
                opacity: "0.997"
              }),
              h.path.attrs({
                fill: "#448aff",
                d: "M12.685 13.29a26 26 0 0 0-2.202-1.74q1.15-.812 1.396-2.228H8.122V6.713q3.25-.027 6.497.055q.616 3.345-1.423 6.032a7 7 0 0 1-.51.49",
                opacity: "0.999"
              }),
              h.path.attrs({
                fill: "#43a047",
                d: "M4.255 9.322q1.23 3.057 4.51 2.854a3.94 3.94 0 0 0 1.718-.626q1.148.812 2.202 1.74a6.62 6.62 0 0 1-4.027 1.684a6.4 6.4 0 0 1-1.02 0Q3.82 14.524 2 11.116z",
                opacity: "0.993"
              })
            )
        )
      ]
    ] as const
    return Card(h, { className: "w-full max-w-sm" }).children(
      CardHeader(h).children(CardTitle(h).children(copy.signIn)),
      CardContent(h).children(
        h.div.class("flex flex-col gap-6").children(
          h.form
            .attrs({ "aria-label": copy.signIn, method: "post" })
            .on(
              "submit",
              ({ fields }) =>
                SignInMessage.Submitted({
                  email: Redacted.make(fields[identifierName] ?? ""),
                  password: Redacted.make(fields["password"] ?? ""),
                  rememberMe: fields["rememberMe"] === "on"
                }),
              { preventDefault: "always" }
            )
            .children(
              h.div
                .attr("data-slot", "field-group")
                .class(nova.group)
                .children(
                  Field(h, {
                    key: "email",
                    props: { disabled, invalid: emailError !== undefined },
                    view: (field) =>
                      FieldRoot(h, field)
                        .forward((root) =>
                          root.attrs({
                            "data-slot": "field",
                            "data-orientation": "vertical",
                            "data-invalid": emailError ? "true" : undefined,
                            role: "group"
                          })
                        )
                        .attr("class", nova.field)
                        .children(
                          FieldLabel(h, field)
                            .attr("data-slot", "field-label")
                            .attr("class", nova.label)
                            .children(usernameCopy?.username ?? copy.email),
                          field
                            .control(h.input)
                            .attrs({
                              "data-slot": "input",
                              name: identifierName,
                              type: usernameCopy ? "text" : "email",
                              autocomplete: usernameCopy ? "username" : "email",
                              placeholder:
                                usernameCopy?.usernameOrEmailPlaceholder ??
                                copy.emailPlaceholder,
                              required: ""
                            })
                            .class(nova.email)
                            .on("input", ({ value }) =>
                              SignInMessage.EditedEmail({
                                issue: checkIdentifier(
                                  value,
                                  usernameCopy !== undefined
                                )
                              })
                            ),
                          emailError &&
                            renderFieldIssue(h, field)
                              ?.attrs({
                                role: "alert",
                                "data-slot": "field-error"
                              })
                              .attr("class", errorClass)
                              .children(emailError)
                        )
                  }),
                  Field(h, {
                    key: "password",
                    props: {
                      disabled,
                      invalid: passwordError !== undefined
                    },
                    view: (field) =>
                      FieldRoot(h, field)
                        .forward((root) =>
                          root.attrs({
                            "data-slot": "field",
                            "data-orientation": "vertical",
                            "data-invalid": passwordError ? "true" : undefined,
                            role: "group"
                          })
                        )
                        .attr("class", nova.field)
                        .children(
                          FieldLabel(h, field)
                            .attr("data-slot", "field-label")
                            .attr("class", nova.label)
                            .children(copy.password),
                          InputGroup(h)
                            .attrs({
                              "data-slot": "input-group",
                              role: "group"
                            })
                            .attr("class", nova.inputGroup)
                            .children(
                              field
                                .control(h.input.ref(passwordInput))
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
                                .class(nova.password)
                                .on("input", ({ value }) =>
                                  SignInMessage.EditedPassword({
                                    issue: checkPassword(value)
                                  })
                                ),
                              h.div
                                .attrs({
                                  "data-slot": "input-group-addon",
                                  "data-align": "inline-end",
                                  role: "group"
                                })
                                .class(nova.addon)
                                .on(
                                  "click",
                                  SignInMessage.RequestedPasswordFocus()
                                )
                                .children(
                                  Button(h, {
                                    props: { disabled },
                                    onPress: SignInMessage.ToggledPassword()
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
                            ),
                          passwordError &&
                            renderFieldIssue(h, field)
                              ?.attrs({
                                role: "alert",
                                "data-slot": "field-error"
                              })
                              .attr("class", errorClass)
                              .children(passwordError)
                        )
                  }),
                  rememberMe &&
                    h.div
                      .attr("data-slot", "field")
                      .class(nova.field, "my-1")
                      .children(
                        h.div.class("flex items-center gap-3").children(
                          Checkbox(h, {
                            key: "remember-me",
                            props: {
                              checked: model.remembered,
                              disabled,
                              name: "rememberMe"
                            },
                            onEmit: {
                              Toggled: ({ checked }) =>
                                SignInMessage.ToggledRememberMe({ checked })
                            },
                            view: (checkbox) =>
                              CheckboxRoot(h, checkbox)
                                .attrs({
                                  id: "sign-in-remember",
                                  "data-slot": "checkbox"
                                })
                                .attr("class", checkboxClass)
                                .children(
                                  CheckboxIndicator(h, checkbox)
                                    .attr("data-slot", "checkbox-indicator")
                                    .attr(
                                      "class",
                                      "grid place-content-center text-current transition-none data-[unchecked]:hidden"
                                    )
                                    .children(
                                      h.svg
                                        .attrs({
                                          viewBox: "0 0 24 24",
                                          fill: "none",
                                          stroke: "currentColor",
                                          "stroke-width": "2",
                                          "stroke-linecap": "round",
                                          "stroke-linejoin": "round",
                                          "aria-hidden": "true"
                                        })
                                        .class("size-3.5")
                                        .children(
                                          h.path.attr("d", "M20 6 9 17l-5-5")
                                        )
                                    )
                                )
                          }),
                          CheckboxLabel(h)
                            .attr("for", "sign-in-remember")
                            .attr("class", "cursor-pointer text-sm font-normal")
                            .children(copy.rememberMe)
                        )
                      ),
                  h.div.class("flex flex-col gap-3").children(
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
                      .attr("class", nova.submit)
                      .children(
                        pending &&
                          h.svg
                            .attrs({
                              viewBox: "0 0 24 24",
                              fill: "none",
                              stroke: "currentColor",
                              "stroke-width": "2",
                              "stroke-linecap": "round",
                              "stroke-linejoin": "round",
                              "aria-hidden": "true",
                              "data-icon": "inline-start"
                            })
                            .class("size-4 animate-spin")
                            .children(
                              h.path.attr("d", "M21 12a9 9 0 1 1-6.219-8.56")
                            ),
                        copy.signIn
                      ),
                    ...(exampleLayout
                      ? exampleMethods.map(([method, icon]) =>
                          placeholder(method, icon)
                        )
                      : [])
                  )
                )
            ),
          showAccountLayout &&
            h.div
              .attr("data-slot", "field-separator")
              .class(nova.separator)
              .children(
                Separator(h)
                  .attrs({
                    "data-slot": "separator",
                    "data-orientation": "horizontal",
                    role: "none"
                  })
                  .attr("class", nova.separatorLine),
                h.span
                  .attr("data-slot", "field-separator-content")
                  .class(nova.separatorText)
                  .children(copy.or)
              ),
          showAccountLayout &&
            h.div
              .class("gap-3 flex flex-col")
              .children(
                ...(exampleLayout
                  ? [placeholder("GitHub", githubIcon)]
                  : providers.map(([provider, icon]) =>
                      placeholder(provider, icon)
                    ))
              )
        ),
        showAccountLayout &&
          h.div.class("flex flex-col gap-3 items-center w-full mt-4").children(
            h.a
              .attrs({
                href: recoveryHref,
                role: "link",
                "aria-disabled": recoveryHref ? undefined : "true",
                tabindex: exampleLayout && !recoveryHref ? "-1" : undefined
              })
              .class(
                "self-center text-sm underline-offset-4 hover:underline",
                exampleLayout && !recoveryHref && "pointer-events-none"
              )
              .children(copy.forgotPasswordLink),
            h.p
              .attr("data-slot", "field-description")
              .class(nova.description)
              .children(
                copy.needToCreateAnAccount,
                " ",
                h.a
                  .attrs({
                    href: signUpHref,
                    role: "link",
                    "aria-disabled": signUpHref ? undefined : "true",
                    tabindex: exampleLayout && !signUpHref ? "-1" : undefined
                  })
                  .class(
                    "underline underline-offset-4",
                    exampleLayout && !signUpHref && "pointer-events-none"
                  )
                  .children(copy.signUp)
              )
          )
      )
    )
  }
}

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
  addon:
    "flex h-auto cursor-text items-center justify-center gap-2 py-1.5 text-sm font-medium text-muted-foreground select-none group-data-[disabled=true]/input-group:opacity-50 [&>kbd]:rounded-[calc(var(--radius)-5px)] [&>svg:not([class*='size-'])]:size-4 order-last pr-2 has-[>button]:mr-[-0.3rem] has-[>kbd]:mr-[-0.15rem]",
  separator:
    "relative -my-2 h-5 group-data-[variant=outline]/field-group:-mb-2 *:data-[slot=field-separator-content]:bg-card text-xs flex items-center",
  separatorLine:
    "shrink-0 bg-border data-horizontal:h-px data-horizontal:w-full data-vertical:w-px data-vertical:self-stretch absolute inset-0 top-1/2",
  separatorText:
    "relative mx-auto block w-fit bg-background px-2 text-muted-foreground",
  description:
    "text-sm leading-normal font-normal text-muted-foreground group-has-data-horizontal/field:text-balance [[data-variant=legend]+&]:-mt-1.5 last:mt-0 nth-last-2:-mt-1 [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary text-center",
  toggle:
    "group/button shrink-0 justify-center border border-transparent bg-clip-padding font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 flex items-center gap-2 text-sm shadow-none size-6 rounded-[calc(var(--radius)-3px)] p-0 has-[>svg]:p-0",
  submit:
    "group/button inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 bg-primary text-primary-foreground [a]:hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 relative overflow-visible",
  provider:
    "group/button inline-flex shrink-0 items-center justify-center rounded-lg border bg-clip-padding text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 border-border bg-background hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 relative overflow-visible"
}

const errorClass = "text-sm font-normal text-destructive"
const checkboxClass =
  "peer relative flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input transition-colors outline-none group-has-disabled/field:opacity-50 after:absolute after:-inset-x-3 after:-inset-y-2 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 aria-invalid:aria-checked:border-primary dark:bg-input/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 data-checked:border-primary data-checked:bg-primary data-checked:text-primary-foreground dark:data-checked:bg-primary"

export const SignIn = createSignIn((args) =>
  SignInEmail.make(args).pipe(
    Command.map((outcome) => signInCompletion(outcome))
  )
)

/** Opt in to the Better Auth Username plugin without changing installed defaults. */
export const SignInWithUsername = createSignIn<SignInEmail | SignInUsername>(
  ({ email, password, rememberMe }) =>
    Redacted.value(email).includes("@")
      ? SignInEmail.make({ email, password, rememberMe }).pipe(
          Command.map((outcome) => signInCompletion(outcome))
        )
      : SignInUsername.make({ username: email, password, rememberMe }).pipe(
          Command.map((outcome) =>
            signInCompletion(outcome, "usernameCredentials")
          )
        ),
  usernameLocalization
)
