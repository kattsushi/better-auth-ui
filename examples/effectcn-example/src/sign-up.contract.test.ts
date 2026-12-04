import type { Effect } from "effect"
import type { Component } from "effect/ui"
import { expectTypeOf, it } from "vitest"
import type {
  SignUp,
  SignUpMessage,
  signUpWithEmailFromSettings
} from "./components/auth/sign-up"

type SettlementTag<Message> = Extract<
  Message,
  { _tag: "Settled"; outcome: { _tag: string } }
>["outcome"]["_tag"]

type LegacySettlementTag = "Accepted" | "Rejected" | "Unconfirmed"

it("keeps the standalone sign-up settlement tags unchanged", () => {
  expectTypeOf<{
    schema: SettlementTag<typeof SignUpMessage.Type>
    component: SettlementTag<Component.Message<typeof SignUp>>
  }>().toEqualTypeOf<{
    schema: LegacySettlementTag
    component: LegacySettlementTag
  }>()
})

type Fields<Message> = keyof Omit<
  Extract<Message, { _tag: "Submitted" }>,
  "_tag"
>
type EmailRegistration = Effect.Success<typeof signUpWithEmailFromSettings>
type EmailMessage<Mode extends EmailRegistration["mode"]> = Component.Message<
  Extract<EmailRegistration, { mode: Mode }>["component"]
>

it("keeps the standalone Username submission and gives email-only modes exactly three fields", () => {
  expectTypeOf<Fields<typeof SignUpMessage.Type>>().toEqualTypeOf<
    "name" | "email" | "username" | "password"
  >()
  expectTypeOf<Fields<Component.Message<typeof SignUp>>>().toEqualTypeOf<
    "name" | "email" | "username" | "password"
  >()
  expectTypeOf<Fields<EmailMessage<"legacy">>>().toEqualTypeOf<
    "name" | "email" | "password"
  >()
  expectTypeOf<Fields<EmailMessage<"detailed">>>().toEqualTypeOf<
    "name" | "email" | "password"
  >()
})
