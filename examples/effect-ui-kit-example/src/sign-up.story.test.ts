import { SignUpEmail } from "@better-auth-ui/effect-ui"
import { Story } from "@effect/ui/testing"
import { Effect, Redacted } from "effect"
import { expect, it } from "vitest"
import { SignUp, SignUpEvent, SignUpMessage } from "./components/auth/sign-up"

it("starts idle, blocks duplicate commands, and emits only payload-free acceptance", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const story = yield* Story.make(SignUp, {})
        const submit = SignUpMessage.Submitted({
          name: Redacted.make("Synthetic name"),
          email: Redacted.make("synthetic@example.test"),
          username: Redacted.make("synthetic.user"),
          password: Redacted.make(" synthetic-password ")
        })
        story.expectExact()
        expect(story.current.emitted).toEqual([])
        for (const result of ["Rejected", "Unconfirmed"] as const) {
          story
            .send(submit)
            .keepPending(SignUpEmail)
            .send(submit)
            .expectExact(SignUpEmail)
          expect(story.model).toEqual({ status: "pending" })
          story.resolve(SignUpEmail, { _tag: result }).expectExact()
          expect(story.current.emitted).toEqual([])
          expect(story.model).toEqual({ status: "failed" })
        }
        story
          .send(submit)
          .expectExact(SignUpEmail)
          .resolve(SignUpEmail, { _tag: "Accepted" })
          .emitted(SignUpEvent.Accepted())
          .send(submit)
          .expectExact()
        expect(story.current.emitted).toEqual([])
      })
    )
  ))
