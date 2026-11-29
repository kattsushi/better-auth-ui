import {
  requestPasswordResetOtpLayer,
  resetPasswordOtpLayer,
  sendVerificationEmailLayer,
  sendVerificationOtpLayer,
  sessionStatusLayer,
  signInEmailLayer,
  signOutLayer,
  signUpEmailLayer,
  verifyEmailOtpLayer
} from "@better-auth-ui/effect-ui"
import { BrowserHost } from "@effect/ui/html"
import { createAuthClient } from "better-auth/client"
import { emailOTPClient, usernameClient } from "better-auth/client/plugins"
import { Effect, Layer, Option, Schema } from "effect"
import {
  authRedirectPath,
  fixtureContinuationMeta,
  redirectAfterSession,
  redirectAfterSignIn
} from "./auth-redirect"
import { Auth } from "./components/auth/auth"
import { AuthRedirect } from "./components/auth/auth-redirect"
import { PasswordRecoveryOtp } from "./components/auth/password-recovery-otp"
import { SignOut } from "./components/auth/sign-out"
import { SignUp } from "./components/auth/sign-up"
import { VerifyEmailLink } from "./components/auth/verify-email-link"
import { VerifyEmailOtp } from "./components/auth/verify-email-otp"
import { UserIdentity } from "./components/user/user-avatar"
import { UserButton } from "./components/user/user-button"
import { UserView } from "./components/user/user-view"
import {
  hasPasswordRecoveryOtpMarker,
  isCleanPage,
  passwordRecoveryOtpPath
} from "./password-recovery-otp-route"
import {
  readVerifyEmailLinkStatus,
  verifyEmailLinkPath
} from "./verify-email-link-route"
import "./styles.css"
import "./components/auth/sign-in.css"

const signInPath = "/auth/sign-in"
const accountPath = "/settings/account"

function mountAccount(root: HTMLElement) {
  const profile = root.dataset["accountProfile"]
  const view = root.querySelector<HTMLElement>("#account-user")
  const menu = document.querySelector<HTMLElement>("#account-menu")
  if (!profile || !view || !menu) return
  delete root.dataset["accountProfile"]
  let input: unknown
  try {
    input = JSON.parse(decodeURIComponent(profile))
  } catch {
    return
  }
  const user = Schema.decodeUnknownOption(UserIdentity)(input)
  if (Option.isNone(user)) return
  Effect.runFork(
    Layer.launch(
      Layer.merge(
        BrowserHost.mount(UserView, { user: user.value }, view),
        BrowserHost.mount(
          UserButton,
          {
            user: user.value,
            settingsHref: accountPath,
            signOutHref: "/auth/sign-out",
            size: "icon"
          },
          menu
        )
      )
    )
  )
}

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
  const url = new URL(window.location.href)
  if (url.pathname === accountPath && root.dataset["accountProfile"]) {
    document.title = "Account · Effect UI Kit Example"
    mountAccount(root)
    return
  }
  const recoveryEnabled = hasPasswordRecoveryOtpMarker(document.head)
  if (url.pathname === passwordRecoveryOtpPath) {
    if (!recoveryEnabled || !isCleanPage(url, passwordRecoveryOtpPath)) return
    document.title = "Password Recovery · Effect UI Kit Example"
    root.className = "grid min-h-svh place-items-center px-4"
    const recovery = createAuthClient({ plugins: [emailOTPClient()] })
    const app = BrowserHost.mount(
      PasswordRecoveryOtp,
      { signInHref: signInPath },
      root,
      {
        onEmit: () => {
          window.location.replace(signInPath)
        }
      }
    ).pipe(
      Layer.provide(
        Layer.merge(
          requestPasswordResetOtpLayer(recovery),
          resetPasswordOtpLayer(recovery)
        )
      )
    )
    Effect.runFork(Layer.launch(app))
    return
  }
  if (url.pathname === verifyEmailLinkPath) {
    const status = readVerifyEmailLinkStatus(document.head)
    if (!status || url.search || url.hash) return
    document.title = "Verify Email · Effect UI Kit Example"
    root.className = "grid min-h-svh place-items-center px-4"
    const app = BrowserHost.mount(VerifyEmailLink, { status }, root).pipe(
      Layer.provide(sendVerificationEmailLayer(client))
    )
    Effect.runFork(Layer.launch(app))
    return
  }
  if (url.pathname === authRedirectPath) {
    document.title = "Auth Redirect · Effect UI Kit Example"
    root.className = "grid min-h-svh place-items-center"
    const app = BrowserHost.mount(AuthRedirect, {}, root, {
      onEmit: ({ _tag }) => {
        window.location.replace(redirectAfterSession(url, _tag))
      }
    }).pipe(Layer.provide(sessionStatusLayer(client)))
    Effect.runFork(Layer.launch(app))
    return
  }
  if (url.pathname === "/auth/sign-out") {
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
  const { name, content } = fixtureContinuationMeta
  const fixtureEnabled = Boolean(
    document.head.querySelector(`meta[name="${name}"][content="${content}"]`)
  )
  if (url.pathname === "/auth/verify-email") {
    if (!fixtureEnabled) return
    document.title = "Verify Email · Effect UI Kit Example"
    root.className = "grid min-h-svh place-items-center px-4"
    const verification = createAuthClient({ plugins: [emailOTPClient()] })
    const app = BrowserHost.mount(VerifyEmailOtp, {}, root, {
      onEmit: () => {
        window.location.replace("/settings/account")
      }
    }).pipe(
      Layer.provide(
        Layer.merge(
          sendVerificationOtpLayer(verification),
          verifyEmailOtpLayer(verification)
        )
      )
    )
    Effect.runFork(Layer.launch(app))
    return
  }
  if (url.pathname === "/auth/sign-up") {
    if (!fixtureEnabled) return
    document.title = "Sign Up · Effect UI Kit Example"
    root.className = "grid min-h-svh place-items-center px-4"
    const registration = createAuthClient({ plugins: [usernameClient()] })
    const app = BrowserHost.mount(
      SignUp,
      { signInHref: "/auth/sign-in" },
      root,
      {
        onEmit: () => {
          window.location.assign("/settings/account")
        }
      }
    ).pipe(Layer.provide(signUpEmailLayer(registration)))
    Effect.runFork(Layer.launch(app))
    return
  }
  const app = BrowserHost.mount(
    Auth,
    {
      exampleLayout: true,
      recoveryHref:
        recoveryEnabled && isCleanPage(url, signInPath)
          ? passwordRecoveryOtpPath
          : undefined
    },
    root,
    {
      onEmit: () => {
        window.location.assign(redirectAfterSignIn(url, fixtureEnabled))
      }
    }
  ).pipe(Layer.provide(signInEmailLayer(client)))
  Effect.runFork(Layer.launch(app))
}

start()
