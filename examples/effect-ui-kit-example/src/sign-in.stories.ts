import { SignInEmail } from "@better-auth-ui/effect-ui"
import { BrowserHost } from "@effect/ui/html"
import type { Meta, StoryObj } from "@storybook/html-vite"
import { Effect, Fiber, Layer } from "effect"
import { SignIn as SignInComponent } from "./sign-in"
import "./styles.css"
import "./sign-in.css"

type Args = { outcome: "accept" | "reject" | "pending" }

function render({ outcome }: Args) {
  const canvas = document.createElement("div")
  canvas.className =
    "mx-auto flex min-h-96 max-w-sm flex-col justify-center gap-4"
  const host = document.createElement("div")
  const result = document.createElement("p")
  result.setAttribute("role", "status")
  canvas.append(host, result)

  const fixture = SignInEmail.toLayer(() => {
    if (outcome === "pending") return Effect.never
    return Effect.succeed(
      outcome === "reject"
        ? { _tag: "Rejected" as const, reason: "credentials" as const }
        : { _tag: "Accepted" as const }
    )
  })
  const fiber = Effect.runFork(
    Layer.launch(
      BrowserHost.mount(SignInComponent, { previewLayout: true }, host, {
        onEmit: () => {
          result.textContent =
            "Example response accepted. No session was created."
        }
      }).pipe(Layer.provide(fixture))
    )
  )
  const observer = new MutationObserver(() => {
    if (canvas.isConnected) return
    observer.disconnect()
    Effect.runFork(Fiber.interrupt(fiber))
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return canvas
}

const meta = {
  title: "Effect UI Kit/Authentication",
  render,
  args: { outcome: "reject" },
  argTypes: {
    outcome: {
      control: "inline-radio",
      options: ["reject", "pending", "accept"]
    }
  }
} satisfies Meta<Args>

export default meta
export const SignIn: StoryObj<Args> = {}
