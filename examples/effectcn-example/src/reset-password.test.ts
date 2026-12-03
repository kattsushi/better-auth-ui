import { ResetPassword as SdkResetPassword } from "@better-auth-ui/effect-ui"
import { HtmlLocator, HtmlPlay, HtmlScene } from "@effect/ui/html/testing"
import { Locator, Story, TestHost } from "@effect/ui/testing"
import { Effect, Layer, Redacted } from "effect"
import { expect, it } from "vitest"
import {
  ResetPassword,
  ResetPasswordEvent,
  ResetPasswordMessage,
  SubmitResetPassword,
  resetPasswordViewLayer
} from "./components/auth/reset-password"

const password = HtmlLocator.label("New password", { exact: true })
const submit = HtmlLocator.role("button", { name: /^Reset Password$/u })

function writeDomValue(node: TestHost.TestNode, value: string) {
  if (node.tag !== "input") throw new Error("Expected a password field")
  expect(Object.hasOwn(node.attrs, "name")).toBe(false)
  expect(Object.hasOwn(node.handlers, "input")).toBe(false)
  // The in-memory host records properties separately from the ref's DOM shape.
  Object.defineProperty(node, "value", {
    configurable: true,
    get: () => node.props["value"],
    set: (next: string) => {
      node.props["value"] = next
    }
  })
  node.props["value"] = value
}

it("needs host availability and issues no credential-bearing command", () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const unavailable = yield* HtmlScene.make(ResetPassword, {})
        unavailable.expect(password).toBeAbsent().expect(submit).toBeAbsent()
        const story = yield* Story.make(ResetPassword, { available: true })
        story
          .expectExact()
          .send(ResetPasswordMessage.Submitted())
          .keepPending(SubmitResetPassword)
          .send(ResetPasswordMessage.Submitted())
          .expectExact(SubmitResetPassword.make())
          .resolve(SubmitResetPassword, "reset")
          .emitted(ResetPasswordEvent.PasswordReset())
          .expectExact()
        expect(story.current.model).toEqual({ phase: "reset", visible: false })
      })
    )
  ))

it("validates and clears the DOM input, then delegates one private attempt across mounts", () => {
  const capability = Redacted.make("synthetic-capability")
  const newPassword = " synthetic-password "
  const delegates: boolean[] = []
  const sdk = SdkResetPassword.toLayer((args) =>
    Effect.sync(() => {
      delegates.push(
        args.token === capability &&
          Redacted.value(args.newPassword) === newPassword
      )
      return "reset" as const
    })
  )
  return Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const play = yield* HtmlPlay.make(ResetPassword, { available: true })
        writeDomValue(play.root.get(password), "short")
        yield* play.click(submit)
        yield* play
          .expect(Locator.text("Use between 8 and 128 characters."))
          .toExist()
        yield* play.expect(password).toHaveValue("")
        expect(delegates).toEqual([])
        writeDomValue(play.root.get(password), newPassword)
        yield* play.click(submit)
        yield* play.expect(Locator.text("Password reset.")).toExist()
        expect(delegates).toEqual([true])

        const second = yield* HtmlPlay.make(ResetPassword, { available: true })
        writeDomValue(second.root.get(password), newPassword)
        yield* second.click(submit)
        yield* second
          .expect(Locator.text("Could not confirm the password reset."))
          .toExist()
        yield* second.expect(submit).toBeAbsent()
        expect(delegates).toEqual([true])
      })
    ).pipe(
      Effect.provide(
        Layer.mergeAll(
          TestHost.layer(),
          resetPasswordViewLayer(capability).pipe(Layer.provide(sdk))
        )
      )
    )
  )
})
