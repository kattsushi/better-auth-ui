import type { Component } from "effect/ui"
import { expectTypeOf, it } from "vitest"
import type { SignUp, SignUpMessage } from "./components/auth/sign-up"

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
