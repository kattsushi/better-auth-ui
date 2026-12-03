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
          expect(story.model).toMatchObject({ status: "pending" })
          story.resolve(SignUpEmail, { _tag: result }).expectExact()
          expect(story.current.emitted).toEqual([])
          expect(story.model).toMatchObject({ status: "failed" })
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

it.each([7, 8, 128, 129])(
  "validates a %i-character password before dispatch",
  (length) =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const story = yield* Story.make(SignUp, {})
          const fields = {
            name: Redacted.make("Synthetic name"),
            email: Redacted.make("synthetic@example.test"),
            username: Redacted.make("synthetic.user"),
            password: Redacted.make("x".repeat(length))
          }
          story.send(SignUpMessage.Submitted(fields))
          if (length === 8 || length === 128) {
            story.expectExact(SignUpEmail.make(fields))
            expect(story.model).toMatchObject({ status: "pending" })
            story.resolve(SignUpEmail, { _tag: "Rejected" }).expectExact()
          } else {
            story.expectExact()
            expect(story.model).toMatchObject({ status: "idle" })
          }
          expect(story.current.emitted).toEqual([])
        })
      )
    )
)
