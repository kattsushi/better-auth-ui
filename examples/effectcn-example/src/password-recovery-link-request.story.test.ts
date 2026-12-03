import { RequestPasswordReset } from "@better-auth-ui/effect-ui"
import { Story } from "@effect/ui/testing"
import { Effect, Redacted } from "effect"
import { expect, it } from "vitest"
import {
  PasswordRecoveryLinkRequest,
  PasswordRecoveryLinkRequestEvent as Event,
  PasswordRecoveryLinkRequestMessage as Message
} from "./components/auth/password-recovery-link-request"

const email = Redacted.make("  Recovery@Example.test  ")
const request = Message.Requested({ email })
const command = RequestPasswordReset.make({ email })

it("requires a valid explicit submit and does not dispatch again while pending", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const story = yield* Story.make(PasswordRecoveryLinkRequest, {})
        story
          .expectExact()
          .send(Message.Requested({ email: Redacted.make("not-an-email") }))
          .expectExact()
        expect(story.current.model).toEqual({
          phase: "ready",
          invalidEmail: true
        })
        story
          .send(Message.Edited())
          .expectExact()
          .send(request)
          .keepPending(RequestPasswordReset)
          .send(request)
          .send(Message.SignInSelected())
          .send(Message.ReturnedToRequest())
          .expectExact(command)
        expect(story.current.model).toEqual({
          phase: "pending",
          invalidEmail: false
        })
        expect(story.current.emitted).toEqual([])
        story.resolve(RequestPasswordReset, "unconfirmed").expectExact()
        expect(story.current.model).toEqual({
          phase: "unconfirmed",
          invalidEmail: false
        })
        story.send(Message.Edited()).expectExact()
        expect(story.current.model).toEqual({
          phase: "ready",
          invalidEmail: false
        })
      })
    )
  ))

it("acknowledges only the request and requires a new explicit submission after return", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const story = yield* Story.make(PasswordRecoveryLinkRequest, {})
        story
          .send(request)
          .expectExact(command)
          .resolve(RequestPasswordReset, "acknowledged")
          .send(request)
          .expectExact()
        expect(story.current.model).toEqual({
          phase: "acknowledged",
          invalidEmail: false
        })
        expect(story.current.emitted).toEqual([])
        story.send(Message.ReturnedToRequest()).expectExact()
        expect(story.current.model).toEqual({
          phase: "ready",
          invalidEmail: false
        })
        story
          .send(Message.SignInSelected())
          .emitted(Event.SignInRequested())
          .expectExact()
        story
          .send(request)
          .expectExact(command)
          .resolve(RequestPasswordReset, "acknowledged")
          .expectExact()
      })
    )
  ))
