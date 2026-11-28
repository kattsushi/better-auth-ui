import { SignOut as SignOutCommand } from "@better-auth-ui/effect-ui"
import { BrowserHost } from "@effect/ui/html"
import type { Meta, StoryObj } from "@storybook/html-vite"
import { Effect, Fiber, Layer } from "effect"
import { SignOut } from "./components/auth/sign-out"
import "./styles.css"

type Args = {
  outcome: "pending" | "unconfirmed" | "signedOut"
}

function render({ outcome }: Args) {
  const canvas = document.createElement("main")
  canvas.className =
    "flex min-h-screen w-full items-center justify-center bg-background p-6 text-foreground"
  const host = document.createElement("div")
  host.className = "contents"
  const result = document.createElement("p")
  result.className = "text-sm"
  result.setAttribute("role", "status")
  result.hidden = true
  canvas.append(host, result)

  const fixture = SignOutCommand.toLayer(() =>
    outcome === "pending" ? Effect.never : Effect.succeed(outcome)
  )
  const app = BrowserHost.mount(SignOut, {}, host, {
    onEmit: () => {
      result.textContent =
        "SignedOut event emitted by the fixture. No session was changed."
      result.hidden = false
    }
  })
  const fiber = Effect.runFork(Layer.launch(app.pipe(Layer.provide(fixture))))
  const observer = new MutationObserver(() => {
    if (canvas.isConnected) return
    observer.disconnect()
    Effect.runFork(Fiber.interrupt(fiber))
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return canvas
}

const meta = {
  id: "effect-ui-kit-sign-out",
  title: "Effect UI Kit/Components/Sign Out",
  render,
  args: { outcome: "pending" },
  argTypes: { outcome: { control: false } },
  parameters: { layout: "fullscreen" }
} satisfies Meta<Args>

export default meta
export const Pending: StoryObj<Args> = {}
export const Unconfirmed: StoryObj<Args> = { args: { outcome: "unconfirmed" } }
export const SignedOut: StoryObj<Args> = { args: { outcome: "signedOut" } }
