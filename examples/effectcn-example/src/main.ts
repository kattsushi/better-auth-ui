import {
  AuthSettings,
  requestPasswordResetOtpLayer,
  resetPasswordOtpLayer,
  sendVerificationEmailLayer,
  sendVerificationOtpLayer,
  sessionStatusLayer,
  signInEmailLayer,
  signInUsernameLayer,
  signOutLayer,
  signUpEmailDetailedLayer,
  signUpEmailLayer,
  verifyEmailOtpLayer
} from "@better-auth-ui/effect-ui"
import { BrowserHost } from "effect/ui/html"
import { createAuthClient } from "better-auth/client"
import { emailOTPClient, usernameClient } from "better-auth/client/plugins"
import { Effect, Layer, Option, Schema } from "effect"
import {
  authRedirectPath,
  fixtureContinuationMeta,
  redirectAfterSession,
  redirectAfterSignIn
} from "./auth-redirect"
import { Auth, authViewLayer } from "./components/auth/auth"
import { AuthRedirect } from "./components/auth/auth-redirect"
import { PasswordRecoveryOtp } from "./components/auth/password-recovery-otp"
import { SignInWithUsername } from "./components/auth/sign-in"
import { SignOut } from "./components/auth/sign-out"
import { signUpFromSettings } from "./components/auth/sign-up"
import { VerifyEmailLink } from "./components/auth/verify-email-link"
import { VerifyEmailOtp } from "./components/auth/verify-email-otp"
import { UserIdentity } from "./components/user/user-avatar"
import { UserView } from "./components/user/user-view"
import { mountUserMenus } from "./example-user-menu"
import { hasPublicNavigation, mountPublicNavigation } from "./public-router"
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

function readAccountProfile(root: HTMLElement) {
  const profile = root.dataset["accountProfile"]
  if (!profile) return undefined
  delete root.dataset["accountProfile"]
  try {
    const input: unknown = JSON.parse(decodeURIComponent(profile))
    return Option.getOrUndefined(
      Schema.decodeUnknownOption(UserIdentity)(input)
    )
  } catch {
    return undefined
  }
}

function start() {
  const root = document.querySelector<HTMLElement>("#app")
  if (!root) throw new Error("Missing application root")
  const url = new URL(window.location.href)
  const { name, content } = fixtureContinuationMeta
  const fixtureEnabled = Boolean(
    document.head.querySelector(`meta[name="${name}"][content="${content}"]`)
  )
  const user =
    url.pathname === "/" || url.pathname === accountPath
      ? readAccountProfile(root)
      : undefined
  const home = url.pathname === "/"
  const routed =
    fixtureEnabled && !user && hasPublicNavigation(document.head, url)
  if (home && !routed)
    root.className = "flex grow items-center justify-center px-4"
  const themes = mountUserMenus({
    user,
    header: document.querySelector<HTMLElement>("#account-menu"),
    center: home && !routed ? root : null,
    fixtureEnabled
  })
  if (routed) {
    mountPublicNavigation(root, themes)
    return
  }
  if (home) return
  if (url.pathname === accountPath) {
    document.title = "Account · EffectCN Example"
    const profile = root.querySelector<HTMLElement>("#account-user")
    if (user && profile)
      Effect.runFork(
        Layer.launch(
          BrowserHost.mount(UserView, { user }, profile, { head: false })
        )
      )
    return
  }
  const client = createAuthClient()
  const recoveryEnabled = hasPasswordRecoveryOtpMarker(document.head)
  if (url.pathname === passwordRecoveryOtpPath) {
    if (!recoveryEnabled || !isCleanPage(url, passwordRecoveryOtpPath)) return
    document.title = "Password Recovery · EffectCN Example"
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
    document.title = "Verify Email · EffectCN Example"
    root.className = "grid min-h-svh place-items-center px-4"
    const app = BrowserHost.mount(VerifyEmailLink, { status }, root).pipe(
      Layer.provide(sendVerificationEmailLayer(client))
    )
    Effect.runFork(Layer.launch(app))
    return
  }
  if (url.pathname === authRedirectPath) {
    document.title = "Auth Redirect · EffectCN Example"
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
    document.title = "Sign Out · EffectCN Example"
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
  if (url.pathname === "/auth/verify-email") {
    if (!fixtureEnabled) return
    document.title = "Verify Email · EffectCN Example"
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
    document.title = "Sign Up · EffectCN Example"
    root.className = "grid min-h-svh place-items-center px-4"
    const registration = createAuthClient({ plugins: [usernameClient()] })
    const registrationSettings = AuthSettings.layer({
      authClient: registration
    })
    const registrationLayer = Layer.mergeAll(
      registrationSettings,
      signUpEmailLayer(registration),
      signUpEmailDetailedLayer(registration)
    )
    const app = Effect.gen(function* () {
      const registrationView = yield* signUpFromSettings
      const props = { signInHref: signInPath, exampleLayout: true }
      const options = {
        onEmit: () => {
          window.location.assign(accountPath)
        }
      }
      const view =
        registrationView.mode === "detailed"
          ? BrowserHost.mount(registrationView.component, props, root, options)
          : BrowserHost.mount(registrationView.component, props, root, options)
      yield* Layer.launch(view)
    }).pipe(Effect.provide(registrationLayer))
    Effect.runFork(app)
    return
  }
  const authSettings = AuthSettings.layer({ authClient: client })
  const layers = Layer.mergeAll(authViewLayer).pipe(
    Layer.provideMerge(authSettings)
  )
  const props = {
    exampleLayout: true,
    recoveryHref:
      recoveryEnabled && isCleanPage(url, signInPath)
        ? passwordRecoveryOtpPath
        : undefined
  }
  const options = {
    onEmit: () => {
      window.location.assign(redirectAfterSignIn(url, fixtureEnabled))
    }
  }
  if (fixtureEnabled && url.pathname === signInPath) {
    const usernameAuthClient = createAuthClient({ plugins: [usernameClient()] })
    const app = BrowserHost.mount(
      SignInWithUsername,
      props,
      root,
      options
    ).pipe(
      Layer.provide(
        Layer.merge(
          signInEmailLayer(usernameAuthClient),
          signInUsernameLayer(usernameAuthClient)
        )
      )
    )
    Effect.runFork(Layer.launch(app))
    return
  }
  const app = BrowserHost.mount(Auth, props, root, options).pipe(
    Layer.provide(layers)
  )
  Effect.runFork(Layer.launch(app))
}

start()
