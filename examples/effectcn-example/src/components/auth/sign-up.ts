import {
  AuthSettings,
  localization,
  SignUpEmail,
  SignUpEmailDetailed,
  SignUpEmailDetailedOutcome,
  SignUpOutcome,
  SignUpWithEmail,
  SignUpWithEmailDetailed
} from "@better-auth-ui/effect-ui"
import { Command, Component, UiSchema, type View } from "effect/ui"
import { Html } from "effect/ui/html"
import { Field } from "effect/ui/kit"
import { Effect, Layer, Option, Redacted, Schema } from "effect"
import { Button } from "#ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card"
import {
  FieldError as renderFieldIssue,
  FieldLabel,
  FieldRoot
} from "#ui/field"
import { InputGroup } from "#ui/input"
import {
  type PasswordStrengthCopy,
  renderPasswordStrengthMeter
} from "./password-strength-meter"

const passwordMessages = { ToggledPassword: {}, EditedPassword: {} }
const interactionMessages = {
  Submitted: {
    name: Schema.Redacted(Schema.String),
    email: Schema.Redacted(Schema.String),
    username: Schema.Redacted(Schema.String),
    password: Schema.Redacted(Schema.String)
  },
  ...passwordMessages
}
const emailInteractionMessages = {
  ...passwordMessages,
  Submitted: {
    name: interactionMessages.Submitted.name,
    email: interactionMessages.Submitted.email,
    password: interactionMessages.Submitted.password
  }
}

export const SignUpMessage = UiSchema.TaggedEnum({
  ...interactionMessages,
  Settled: { outcome: SignUpOutcome }
})
const DetailedSignUpMessage = UiSchema.TaggedEnum({
  ...interactionMessages,
  Settled: { outcome: SignUpEmailDetailedOutcome }
})
const EmailSignUpMessage = UiSchema.TaggedEnum({
  ...emailInteractionMessages,
  Settled: { outcome: SignUpOutcome }
})
const DetailedEmailSignUpMessage = UiSchema.TaggedEnum({
  ...emailInteractionMessages,
  Settled: { outcome: SignUpEmailDetailedOutcome }
})
export const SignUpEvent = UiSchema.TaggedEnum({ Accepted: {} })
export const RoutedSignUpEvent = UiSchema.TaggedEnum({
  Accepted: {},
  AttemptStarted: {},
  Unconfirmed: {}
})

export const signUpUnconfirmedCopy = "Could not confirm sign-up."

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

type Submission = Omit<
  Extract<typeof SignUpMessage.Type, { _tag: "Submitted" }>,
  "_tag"
>

type EmailSubmission = Omit<Submission, "username">
type Submitted<Fields> = { readonly _tag: "Submitted" } & Fields

const props = Schema.Struct({
  exampleLayout: Schema.optional(Schema.Boolean),
  signInHref: Schema.optional(Schema.NullOr(Schema.String))
})
const model = Schema.Struct({
  status: Schema.Literals(["idle", "pending", "failed", "accepted"]),
  visible: Schema.Boolean,
  passwordIssue: Schema.optional(Schema.String)
})
const signUpDefinition = <Msg>(message: Schema.Codec<Msg>) =>
  Html.component({
    name: "SignUp",
    props,
    model,
    message,
    events: SignUpEvent,
    restore: false
  })

type Model = typeof model.Type
type Props = typeof props.Type
type Message<Fields, Outcome> =
  | Submitted<Fields>
  | Extract<
      typeof SignUpMessage.Type,
      { _tag: "ToggledPassword" | "EditedPassword" }
    >
  | { readonly _tag: "Settled"; readonly outcome: Outcome }
const acceptedOnly = { accepted: SignUpEvent.Accepted() }

const registrationUpdates =
  <
    Fields extends EmailSubmission,
    Outcome extends typeof SignUpEmailDetailedOutcome.Type,
    R,
    Event
  >(
    submit: (
      message: Submitted<Fields>
    ) => Command.Command<Message<Fields, Outcome>, R>,
    compromisedCopy: string,
    events: {
      accepted: Event
      attemptStarted?: Event
      unconfirmed?: Event
    }
  ) =>
  (
    $: Component.Step<Model, Message<Fields, Outcome>, Event>,
    message: Message<Fields, Outcome>
  ) => {
    const { _tag: tag } = message
    if (tag === "Submitted") {
      const { password } = message
      if ($.model.status === "pending" || $.model.status === "accepted")
        return $.model
      const step = events.attemptStarted ? $.emit(events.attemptStarted) : $
      const length = Redacted.value(password).length
      if (length < minPasswordLength || length > maxPasswordLength) {
        const passwordIssue =
          length < minPasswordLength
            ? copy.tooShort.replace("{{min}}", String(minPasswordLength))
            : copy.tooLong.replace("{{max}}", String(maxPasswordLength))
        return step.evolve({ status: "idle", passwordIssue })
      }
      return step
        .evolve({
          status: "pending",
          visible: false,
          passwordIssue: undefined
        })
        .run(submit(message))
    }
    if (tag === "ToggledPassword") {
      return $.model.status === "pending" || $.model.status === "accepted"
        ? $.model
        : $.evolve({ visible: !$.model.visible })
    }
    if (tag === "EditedPassword") {
      return $.model.passwordIssue === undefined
        ? $.model
        : $.evolve({ passwordIssue: undefined })
    }
    const { _tag: result } = message.outcome
    if ($.model.status !== "pending") return $.model
    if (result === "PasswordCompromised") {
      return $.evolve({ status: "idle", passwordIssue: compromisedCopy })
    }
    if (result === "Unconfirmed" && events.unconfirmed) {
      return $.evolve({ status: "idle" }).emit(events.unconfirmed)
    }
    return result === "Accepted"
      ? $.evolve({ status: "accepted" }).emit(events.accepted)
      : $.evolve({ status: "failed" })
  }

const presentation = <Fields extends EmailSubmission, Outcome, Event>(
  meterCopy: PasswordStrengthCopy | undefined,
  formControls: readonly (typeof controls)[number][],
  submitted: (fields: Readonly<Record<string, string>>) => Submitted<Fields>
) => ({
  init: ($: Component.Init<Model, Message<Fields, Outcome>, Event, Props>) =>
    $.set({ status: "idle", visible: false }),
  view: (
    h: View.WithTags<Message<Fields, Outcome>, Props, Html.Elements>,
    { status, visible, passwordIssue }: Model
  ) => {
    const { exampleLayout, signInHref } = h.props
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
      ]
    ] as const
    // Fixture previews show these methods without wiring them to auth.
    const placeholder = (provider: string, icon: typeof githubIcon) =>
      h.button
        .attrs({
          type: "button",
          disabled: "",
          "aria-disabled": "true",
          tabindex: "-1",
          "data-slot": "button",
          "data-variant": "outline",
          "data-size": "default"
        })
        .class(
          "inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-sm font-medium whitespace-nowrap dark:border-input dark:bg-input/30 [&_svg]:size-4 [&_svg]:shrink-0"
        )
        .children(icon, copy.continueWith.replace("{{provider}}", provider))
    const submit = Button(h, { props: { type: "submit", disabled } })
      .attrs({
        "data-slot": "button",
        "data-variant": "default",
        "data-size": "default",
        "aria-busy": status === "pending" ? "true" : undefined
      })
      .attr("class", nova.submit)
      .children(copy.signUp)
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
          .on("submit", ({ fields }) => submitted(fields), {
            preventDefault: "always"
          })
          .children(
            ...formControls.map((spec) => {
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
                      isPassword &&
                        meterCopy &&
                        renderPasswordStrengthMeter(
                          h,
                          meterCopy,
                          minPasswordLength
                        ),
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
                .children(signUpUnconfirmedCopy),
            exampleLayout
              ? h.div
                  .class("flex flex-col gap-3")
                  .children(
                    submit,
                    ...exampleMethods.map(([provider, icon]) =>
                      placeholder(provider, icon)
                    )
                  )
              : submit
          ),
        exampleLayout &&
          h.div
            .class("mt-6 flex flex-col gap-6")
            .children(
              h.div
                .attr("data-slot", "field-separator")
                .class("relative -my-2 flex h-5 items-center text-xs")
                .children(
                  h.div
                    .attr("aria-hidden", "true")
                    .class("absolute inset-x-0 top-1/2 h-px bg-border"),
                  h.span
                    .attr("data-slot", "field-separator-content")
                    .class(
                      "relative mx-auto bg-card px-2 text-muted-foreground"
                    )
                    .children(copy.or)
                ),
              placeholder("GitHub", githubIcon)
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

const readEmailFields = (
  fields: Readonly<Record<string, string>>
): EmailSubmission => ({
  name: Redacted.make(fields["name"] ?? ""),
  email: Redacted.make(fields["email"] ?? ""),
  password: Redacted.make(fields["password"] ?? "")
})

const emailControls = controls.filter(([name]) => name !== "username")
const emailPresentation = <Outcome>(
  meterCopy: PasswordStrengthCopy | undefined
) =>
  presentation<EmailSubmission, Outcome, typeof SignUpEvent.Type>(
    meterCopy,
    emailControls,
    (fields) => EmailSignUpMessage.Submitted(readEmailFields(fields))
  )
const usernamePresentation = <Outcome, Event = typeof SignUpEvent.Type>(
  meterCopy: PasswordStrengthCopy | undefined
) =>
  presentation<Submission, Outcome, Event>(meterCopy, controls, (fields) => {
    const { name, email, password } = readEmailFields(fields)
    return SignUpMessage.Submitted({
      name,
      email,
      username: Redacted.make(fields["username"] ?? ""),
      password
    })
  })

const makeLegacySignUp = (meterCopy: PasswordStrengthCopy | undefined) =>
  signUpDefinition(SignUpMessage).make({
    ...usernamePresentation<typeof SignUpOutcome.Type>(meterCopy),
    update: registrationUpdates<
      Submission,
      typeof SignUpOutcome.Type,
      SignUpEmail,
      typeof SignUpEvent.Type
    >(
      ({ name, email, username, password }) =>
        SignUpEmail.make({ name, email, username, password }).pipe(
          Command.map((outcome) => SignUpMessage.Settled({ outcome }))
        ),
      copy.passwordCompromised,
      acceptedOnly
    )
  })

export const SignUp = makeLegacySignUp(copy)

const submitDetailedUsername = ({
  name,
  email,
  username,
  password
}: Submission) =>
  SignUpEmailDetailed.make({ name, email, username, password }).pipe(
    Command.map((outcome) => DetailedSignUpMessage.Settled({ outcome }))
  )

/** The example route opts into sanitized lifecycle events, not transport details. */
export const RoutedUsernameSignUp = Html.component({
  name: "RoutedUsernameSignUp",
  props,
  model,
  message: DetailedSignUpMessage,
  events: RoutedSignUpEvent,
  restore: false
}).make({
  ...usernamePresentation<
    typeof SignUpEmailDetailedOutcome.Type,
    typeof RoutedSignUpEvent.Type
  >(copy),
  update: registrationUpdates<
    Submission,
    typeof SignUpEmailDetailedOutcome.Type,
    SignUpEmailDetailed,
    typeof RoutedSignUpEvent.Type
  >(submitDetailedUsername, copy.passwordCompromised, {
    accepted: RoutedSignUpEvent.Accepted(),
    attemptStarted: RoutedSignUpEvent.AttemptStarted(),
    unconfirmed: RoutedSignUpEvent.Unconfirmed()
  })
})

const resolvedMeterCopy = (settings: AuthSettings["Service"]) =>
  settings.emailAndPassword?.strengthMeter === false
    ? undefined
    : settings.localization.auth

/** Bind detailed breach feedback when the application supplies that command. */
export const signUpFromSettings = Effect.gen(function* () {
  const settings = yield* AuthSettings
  const meterCopy = resolvedMeterCopy(settings)
  const detailed = yield* Effect.serviceOption(SignUpEmailDetailed)
  if (Option.isNone(detailed))
    return { mode: "legacy", component: makeLegacySignUp(meterCopy) } as const

  const component = signUpDefinition(DetailedSignUpMessage)
    .make({
      ...usernamePresentation<typeof SignUpEmailDetailedOutcome.Type>(
        meterCopy
      ),
      update: registrationUpdates<
        Submission,
        typeof SignUpEmailDetailedOutcome.Type,
        SignUpEmailDetailed,
        typeof SignUpEvent.Type
      >(
        submitDetailedUsername,
        settings.localization.auth.passwordCompromised,
        acceptedOnly
      )
    })
    .pipe(Component.provide(Layer.succeed(SignUpEmailDetailed, detailed.value)))
  return { mode: "detailed", component } as const
})

const makeLegacyEmailSignUp = (meterCopy: PasswordStrengthCopy | undefined) =>
  signUpDefinition(EmailSignUpMessage).make({
    ...emailPresentation<typeof SignUpOutcome.Type>(meterCopy),
    update: registrationUpdates<
      EmailSubmission,
      typeof SignUpOutcome.Type,
      SignUpWithEmail,
      typeof SignUpEvent.Type
    >(
      ({ name, email, password }) =>
        SignUpWithEmail.make({ name, email, password }).pipe(
          Command.map((outcome) => EmailSignUpMessage.Settled({ outcome }))
        ),
      copy.passwordCompromised,
      acceptedOnly
    )
  })

/** Bind vanilla email registration, optionally with breach feedback. */
export const signUpWithEmailFromSettings = Effect.gen(function* () {
  const settings = yield* AuthSettings
  const meterCopy = resolvedMeterCopy(settings)
  const detailed = yield* Effect.serviceOption(SignUpWithEmailDetailed)
  if (Option.isNone(detailed))
    return {
      mode: "legacy",
      component: makeLegacyEmailSignUp(meterCopy)
    } as const

  const component = signUpDefinition(DetailedEmailSignUpMessage)
    .make({
      ...emailPresentation<typeof SignUpEmailDetailedOutcome.Type>(meterCopy),
      update: registrationUpdates<
        EmailSubmission,
        typeof SignUpEmailDetailedOutcome.Type,
        SignUpWithEmailDetailed,
        typeof SignUpEvent.Type
      >(
        ({ name, email, password }) =>
          SignUpWithEmailDetailed.make({ name, email, password }).pipe(
            Command.map((outcome) =>
              DetailedEmailSignUpMessage.Settled({ outcome })
            )
          ),
        settings.localization.auth.passwordCompromised,
        acceptedOnly
      )
    })
    .pipe(
      Component.provide(Layer.succeed(SignUpWithEmailDetailed, detailed.value))
    )
  return { mode: "detailed", component } as const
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
