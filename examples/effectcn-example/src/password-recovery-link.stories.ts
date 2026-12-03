import {
  RequestPasswordReset,
  ResetPassword as SdkResetPassword
} from "@better-auth-ui/effect-ui"
import { BrowserHost } from "@effect/ui/html"
import type { Meta, StoryObj } from "@storybook/html-vite"
import { Effect, Fiber, Layer, Redacted } from "effect"
import { ForgotPassword as ForgotPasswordView } from "./components/auth/forgot-password"
import { ResetLinkSent as ResetLinkSentView } from "./components/auth/reset-link-sent"
import {
  ResetPassword as ResetPasswordView,
  resetPasswordViewLayer
} from "./components/auth/reset-password"
import "./styles.css"

const tag = "effect-kit-recovery-link-preview"

class LinkRecoveryPreview extends HTMLElement {
  connectedCallback() {
    this.dispatchEvent(new Event("preview-connect"))
  }

  disconnectedCallback() {
    this.dispatchEvent(new Event("preview-disconnect"))
  }
}

if (!customElements.get(tag)) customElements.define(tag, LinkRecoveryPreview)

function preview(mount: (host: HTMLElement) => Layer.Layer<never>) {
  const canvas = document.createElement("main")
  canvas.className =
    "flex min-h-screen w-full items-center justify-center bg-background p-6 text-foreground"
  const element = document.createElement(tag)
  element.className = "contents"
  canvas.append(element)
  let stop: (() => void) | undefined
  element.addEventListener("preview-connect", () => {
    const host = document.createElement("div")
    host.className = "contents"
    element.replaceChildren(host)
    const fiber = Effect.runFork(Layer.launch(mount(host)))
    stop = () => {
      Effect.runFork(Fiber.interrupt(fiber))
    }
  })
  element.addEventListener("preview-disconnect", () => {
    stop?.()
    stop = undefined
  })
  return canvas
}

export default {
  title: "Effect UI Kit/Auth/Password Recovery Link",
  parameters: { controls: { disable: true } }
} satisfies Meta

export const ForgotPassword: StoryObj = {
  render: () =>
    preview((host) =>
      BrowserHost.mount(ForgotPasswordView, {}, host).pipe(
        Layer.provide(
          RequestPasswordReset.toLayer(() => Effect.succeed("acknowledged"))
        )
      )
    )
}

export const ResetLinkSent: StoryObj = {
  render: () =>
    preview((host) => BrowserHost.mount(ResetLinkSentView, {}, host))
}

export const ResetPassword: StoryObj = {
  render: () =>
    preview((host) =>
      BrowserHost.mount(ResetPasswordView, { available: true }, host).pipe(
        Layer.provide(
          resetPasswordViewLayer(Redacted.make("preview-only")).pipe(
            Layer.provide(
              SdkResetPassword.toLayer(() => Effect.succeed("reset"))
            )
          )
        )
      )
    )
}
