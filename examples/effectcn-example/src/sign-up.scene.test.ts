import { SignUpEmail } from "@better-auth-ui/effect-ui"
import { HtmlLocator, HtmlScene } from "effect/ui/html/testing"
import { Locator } from "effect/ui/testing"
import { Effect, Redacted } from "effect"
import { expect, it } from "vitest"
import { SignUp } from "./components/auth/sign-up"

it("redacts every field at submit, disables the form while pending, and shows a generic failure", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const scene = yield* HtmlScene.make(SignUp, {
          signInHref: "/auth/sign-in"
        })
        const fields = {
          name: "Synthetic name",
          email: "synthetic@example.test",
          username: "synthetic.user",
          password: " synthetic-password "
        }
        const form = HtmlLocator.role("form", { name: "Sign Up" })
        const submit = HtmlLocator.role("button", { name: "Sign Up" })
        const alert = HtmlLocator.role("alert")
        const password = HtmlLocator.label("Password", { exact: true })
        const link = HtmlLocator.role("link", { name: /^Sign In$/u })
        scene
          .expectExact()
          .expect(link)
          .toHaveAttribute("href", "/auth/sign-in")
          .fire(
            HtmlLocator.role("button", { name: "Show password" }),
            "click",
            {}
          )
          .expect(password)
          .toHaveAttribute("type", "text")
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
        scene.expect(password).toHaveAttribute("type", "password")
        scene.expect(link).toBeAbsent()
        scene
          .resolve(SignUpEmail, { _tag: "Rejected" })
          .expect(password)
          .toHaveAttribute("type", "password")
          .expect(link)
          .toHaveAttribute("href", "/auth/sign-in")
          .expect(alert)
          .toHaveText("Could not confirm sign-up.")
          .expect(submit)
          .toBeDisabled(false)
        expect(scene.current.emitted).toEqual([])
      })
    )
  ))

it("starts masked and changes the toggle label without commands or events", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const scene = yield* HtmlScene.make(SignUp, {})
        const show = HtmlLocator.role("button", { name: /^Show password$/u })
        const hide = HtmlLocator.role("button", { name: /^Hide password$/u })
        scene
          .expect(show)
          .toExist()
          .expect(hide)
          .toBeAbsent()
          .fire(show, "click", {})
          .expectExact()
          .expect(hide)
          .toExist()
          .expect(show)
          .toBeAbsent()
          .fire(hide, "click", {})
          .expectExact()
          .expect(show)
          .toExist()
        expect(scene.current.emitted).toEqual([])
      })
    )
  ))

it("hides an omitted footer, renders null as inert text, and links an app destination", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const link = HtmlLocator.role("link", { name: /^Sign In$/u })
        const footer = Locator.text("Already have an account?", {
          exact: false
        })
        const plain = yield* HtmlScene.make(SignUp, {})
        plain.expect(footer).toBeAbsent().expect(link).toBeAbsent()
        plain.expect(Locator.text("OR", { exact: true })).toBeAbsent()
        for (const name of [
          "Continue with Magic Link",
          "Continue with Email Code",
          "Continue with GitHub"
        ]) {
          plain.expect(HtmlLocator.role("button", { name })).toBeAbsent()
        }
        const preview = yield* HtmlScene.make(SignUp, { signInHref: null })
        preview
          .expect(footer)
          .toExist()
          .expect(link)
          .toBeAbsent()
          .expect(HtmlLocator.role("button", { name: /^Sign In$/u }))
          .toBeAbsent()
          .expectExact()
        expect(preview.current.emitted).toEqual([])
        const linked = yield* HtmlScene.make(SignUp, {
          signInHref: "/auth/sign-in"
        })
        linked.expect(link).toExist().expectExact()
        expect(linked.current.emitted).toEqual([])
      })
    )
  ))

it("shows an accessible error for an overlength password without dispatch or acceptance", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const scene = yield* HtmlScene.make(SignUp, {})
        const fields = {
          name: "Synthetic name",
          email: "synthetic@example.test",
          username: "synthetic.user",
          password: "x".repeat(129)
        }
        scene
          .fire(HtmlLocator.role("form", { name: "Sign Up" }), "submit", {
            fields,
            entries: Object.entries(fields)
          })
          .expectExact()
          .expect(HtmlLocator.role("alert"))
          .toHaveText("Must be at most 128 characters")
          .expect(HtmlLocator.role("button", { name: "Sign Up" }))
          .toBeDisabled(false)
        const password = HtmlLocator.label("Password", { exact: true })
        scene
          .expect(password)
          .toHaveAttribute("aria-invalid", "true")
          .fire(password, "input", { value: "x".repeat(128) })
          .expectExact()
          .expect(HtmlLocator.role("alert"))
          .toBeAbsent()
          .expect(password)
          .toHaveAttribute("aria-invalid", false)
        expect(scene.current.emitted).toEqual([])
      })
    )
  ))
