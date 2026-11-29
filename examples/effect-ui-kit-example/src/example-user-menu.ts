import { BrowserHost } from "@effect/ui/html"
import { Effect } from "effect"
import {
  UserButton,
  type UserButtonProps,
  type UserTheme
} from "./components/user/user-button"

const themeKey = "effect-ui-kit-example.theme"

function savedTheme(): UserTheme {
  try {
    const value = window.localStorage.getItem(themeKey)
    if (value === "light" || value === "dark") return value
  } catch {
    // Theme selection still works for this page when storage is unavailable.
  }
  return "system"
}

export function mountUserMenus({
  user,
  header,
  center,
  fixtureEnabled
}: {
  readonly user: UserButtonProps["user"]
  readonly header: HTMLElement | null
  readonly center: HTMLElement | null
  readonly fixtureEnabled: boolean
}) {
  let theme = savedTheme()
  const dark = window.matchMedia("(prefers-color-scheme: dark)")
  const applyTheme = () => {
    document.documentElement.dataset["mode"] =
      theme === "system" ? (dark.matches ? "dark" : "light") : theme
  }
  applyTheme()
  dark.addEventListener("change", applyTheme)

  const userActions: UserButtonProps = user
    ? { user, settingsHref: "/settings/account", signOutHref: "/auth/sign-out" }
    : {
        signInHref: "/auth/sign-in",
        ...(fixtureEnabled && { signUpHref: "/auth/sign-up" })
      }
  const mounts: (() => void)[] = []
  const onEmit = ({ theme: next }: { readonly theme: UserTheme }) => {
    theme = next
    try {
      window.localStorage.setItem(themeKey, theme)
    } catch {
      // Retain the current theme even when storage is disabled.
    }
    applyTheme()
    for (const sync of mounts) sync()
  }
  const mount = (
    element: HTMLElement | null,
    key: string,
    size: "icon" | "default"
  ) =>
    Effect.gen(function* () {
      if (!element) return
      const props = (): UserButtonProps => ({ ...userActions, size, theme })
      const menu = yield* BrowserHost.mountEffect(
        UserButton,
        props(),
        element,
        {
          key,
          head: false,
          onEmit
        }
      )
      mounts.push(() => {
        menu.setProps(props())
      })
    })
  Effect.runFork(
    Effect.scoped(
      Effect.gen(function* () {
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            dark.removeEventListener("change", applyTheme)
          })
        )
        yield* mount(header, "header-account", "icon")
        yield* mount(center, "home-account", "default")
        yield* Effect.never
      })
    )
  )
}
