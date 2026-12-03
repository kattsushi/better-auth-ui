import { Story } from "@effect/ui/testing"
import { SignInEmail } from "@better-auth-ui/effect-ui"
import { Effect, Redacted } from "effect"
import { expect, it } from "vitest"
import { SignIn, SignInEvent, SignInMessage } from "./components/auth/sign-in"

const submit = (email: string, password: string) =>
  SignInMessage.Submitted({
    email: Redacted.make(email),
    password: Redacted.make(password),
    rememberMe: true
  })

it("validates, dispatches one command, recovers from rejection and emits acceptance", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const story = yield* Story.make(SignIn, {})
        story.send(submit("not-an-email", ""))
        expect(story.model.emailError).toBe(
          "Please enter a valid email address"
        )
        expect(story.model.passwordError).toBe("This field is required")
        expect(story.pending).toHaveLength(0)

        story
          .send(submit("  synthetic@example.test  ", "synthetic-password"))
          .expectExact(
            SignInEmail.make({
              email: Redacted.make("synthetic@example.test"),
              password: Redacted.make("synthetic-password"),
              rememberMe: true
            })
          )
        expect(story.model.status).toBe("pending")
        expect(story.model.emailError).toBeUndefined()
        expect(story.model.passwordError).toBeUndefined()
        expect(JSON.stringify(story.model)).not.toContain("synthetic")
        story.resolve(SignInEmail, { _tag: "Rejected", reason: "credentials" })
        expect(story.model.status).toBe("idle")
        expect(story.model.error).toBe("credentials")

        story
          .send(submit("synthetic@example.test", "synthetic-password"))
          .expectExact(SignInEmail)
        story.resolve(SignInEmail, { _tag: "Accepted" })
        expect(story.model.status).toBe("accepted")
        story.emitted(SignInEvent.SignedIn())
      })
    )
  ))
