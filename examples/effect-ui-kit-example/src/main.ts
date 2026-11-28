import { signInEmailLayer, signOutLayer } from "@better-auth-ui/effect-ui"
import { BrowserHost } from "@effect/ui/html"
import { createAuthClient } from "better-auth/client"
import { Effect, Layer } from "effect"
import { Auth } from "./components/auth/auth"
import { SignOut } from "./components/auth/sign-out"
import "./styles.css"
import "./components/auth/sign-in.css"

function start() {
  const root = document.querySelector<HTMLElement>("#app")
  if (!root) throw new Error("Missing application root")
  const dark = window.matchMedia("(prefers-color-scheme: dark)")
  const syncTheme = () => {
    document.documentElement.dataset["mode"] = dark.matches ? "dark" : "light"
  }
  syncTheme()
  dark.addEventListener("change", syncTheme)
  const client = createAuthClient()
  if (window.location.pathname === "/auth/sign-out") {
    document.title = "Sign Out · Effect UI Kit Example"
    const button = document.createElement("button")
    button.type = "button"
    button.textContent = "Sign Out"
    button.className =
      "rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
    button.addEventListener(
      "click",
      () => {
        root.replaceChildren()
        const app = BrowserHost.mount(SignOut, {}, root, {
          onEmit: () => {
            window.location.replace("/auth/sign-in")
          }
        }).pipe(Layer.provide(signOutLayer(client)))
        Effect.runFork(Layer.launch(app))
      },
      { once: true }
    )
    root.replaceChildren(button)
    return
  }
  const app = BrowserHost.mount(Auth, { exampleLayout: true }, root, {
    onEmit: () => {
      window.location.assign("/settings/account")
    }
  }).pipe(Layer.provide(signInEmailLayer(client)))
  Effect.runFork(Layer.launch(app))
}

start()
