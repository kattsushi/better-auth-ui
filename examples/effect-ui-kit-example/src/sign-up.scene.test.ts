import { SignUpEmail } from "@better-auth-ui/effect-ui"
import { HtmlLocator, HtmlScene } from "@effect/ui/html/testing"
import { Effect, Redacted } from "effect"
import { expect, it } from "vitest"
import { SignUp } from "./components/auth/sign-up"

it("redacts every field at submit, disables the form while pending, and shows a generic failure", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const scene = yield* HtmlScene.make(SignUp, {})
        const fields = {
          name: "Synthetic name",
          email: "synthetic@example.test",
          username: "synthetic.user",
          password: " synthetic-password "
        }
        const form = HtmlLocator.role("form", { name: "Sign Up" })
        const submit = HtmlLocator.role("button", { name: "Sign Up" })
        const alert = HtmlLocator.role("alert")
        scene
          .expectExact()
          .fire(form, "submit", { fields, entries: Object.entries(fields) })
          .expectExact(
            SignUpEmail.make({
              name: Redacted.make(fields.name),
              email: Redacted.make(fields.email),
              username: Redacted.make(fields.username),
              password: Redacted.make(fields.password)
            })
          )
          .expect(submit)
          .toBeDisabled()
        for (const label of ["Name", "Email", "Username", "Password"]) {
          const input = HtmlLocator.label(label, { exact: true })
          scene.expect(input).toBeDisabled()
        }
        scene
          .resolve(SignUpEmail, { _tag: "Rejected" })
          .expect(alert)
          .toHaveText("Could not confirm sign-up.")
          .expect(submit)
          .toBeDisabled(false)
        expect(scene.current.emitted).toEqual([])
      })
    )
  ))
