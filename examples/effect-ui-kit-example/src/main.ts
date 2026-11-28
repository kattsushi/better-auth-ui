import { signInEmailLayer } from "@better-auth-ui/effect-ui"
import { BrowserHost } from "@effect/ui/html"
import { createAuthClient } from "better-auth/client"
import { Effect, Layer } from "effect"
import { SignIn } from "./sign-in"
import "./styles.css"
import "./sign-in.css"

function start() {
  const root = document.querySelector<HTMLElement>("#app")
  if (!root) throw new Error("Missing application root")
  const dark = window.matchMedia("(prefers-color-scheme: dark)")
  const syncTheme = () => {
    document.documentElement.classList.toggle("dark", dark.matches)
  }
  syncTheme()
  dark.addEventListener("change", syncTheme)
  const client = createAuthClient()
  const app = BrowserHost.mount(SignIn, {}, root, {
    onEmit: () => {
      window.location.assign("/settings/account")
    }
  }).pipe(Layer.provide(signInEmailLayer(client)))
  Effect.runFork(Layer.launch(app))
}

start()
