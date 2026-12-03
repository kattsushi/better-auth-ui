import { SignOut as SignOutCommand } from "@better-auth-ui/effect-ui"
import { Story } from "@effect/ui/testing"
import { Effect } from "effect"
import { expect, it } from "vitest"
import {
  SignOut,
  SignOutEvent,
  SignOutMessage
} from "./components/auth/sign-out"

it("runs one command per mount and emits only confirmed sign-out", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const confirmed = yield* Story.make(SignOut, {})
        confirmed.expectExact(SignOutCommand)
        expect(confirmed.current.emitted).toEqual([])
        confirmed
          .resolve(SignOutCommand, "signedOut")
          .emitted(SignOutEvent.SignedOut())
          .send(SignOutMessage.Settled({ outcome: "signedOut" }))
          .expectExact()
        expect(confirmed.current.emitted).toEqual([])

        const unconfirmed = yield* Story.make(SignOut, {})
        unconfirmed
          .expectExact(SignOutCommand)
          .resolve(SignOutCommand, "unconfirmed")
          .expectExact()
        expect(unconfirmed.current.emitted).toEqual([])
      })
    )
  ))
