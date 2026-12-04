import {
  signInEmailLayer,
  signInUsernameLayer,
  signUpEmailLayer
} from "@better-auth-ui/effect-ui"
import { Head, Route, Router, UiSchema } from "effect/ui"
import { BrowserHost, BrowserRouter, Html } from "effect/ui/html"
import { createAuthClient } from "better-auth/client"
import { usernameClient } from "better-auth/client/plugins"
import { Effect, Layer, Option, Schema } from "effect"
import { redirectAfterSignIn } from "./auth-redirect"
import { SignInWithUsername } from "./components/auth/sign-in"
import { SignUp } from "./components/auth/sign-up"
import { UserButton } from "./components/user/user-button"
import type { mountUserMenus } from "./example-user-menu"
import {
  isPublicNavigationPath,
  publicNavigationMeta,
  publicSignInPath as signInPath,
  publicSignUpPath as signUpPath
} from "./public-navigation-meta"

const PublicRoute = Route.union({
  Home: Route.make("/"),
  SignIn: Route.make(signInPath),
  SignUp: Route.make(signUpPath)
})

// Admit only the public, undecorated routes. Query/callback URLs and protected
// pages continue through the browser and server, not this client-side shell.
const publicRoutes: Route.AnyUnion = {
  parse: (url) =>
    isPublicNavigationPath(url) ? PublicRoute.parse(url) : Option.none(),
  resolve: (url) =>
    isPublicNavigationPath(url) ? PublicRoute.resolve(url) : Option.none(),
  print: PublicRoute.print,
  printPath: PublicRoute.printPath,
  catchAll: PublicRoute.catchAll,
  base: PublicRoute.base,
  setBase: PublicRoute.setBase
}

export function hasPublicNavigation(head: HTMLHeadElement, url: URL) {
  const { name, content } = publicNavigationMeta
  return (
    isPublicNavigationPath(url.href.slice(url.origin.length)) &&
    head.querySelector(`meta[name="${name}"][content="${content}"]`) !== null
  )
}

const ThemeValue = Schema.Literals(["system", "light", "dark"])
const Event = UiSchema.TaggedEnum({
  SignedIn: {},
  AcceptedSignUp: {},
  ThemeChanged: { theme: ThemeValue }
})
const Message = UiSchema.TaggedEnum({
  Routed: { route: PublicRoute },
  SignedIn: {},
  AcceptedSignUp: {},
  ThemeChanged: { theme: ThemeValue }
})

const PublicPage = Html.component({
  name: "PublicPage",
  props: Schema.Struct({ route: PublicRoute, theme: ThemeValue }),
  model: PublicRoute,
  message: Message,
  events: Event
}).make({
  init: ({ props }) => props.route,
  update: {
    Routed: (_, { route }) => route,
    SignedIn: ($) => $.emit(Event.SignedIn()),
    AcceptedSignUp: ($) => $.emit(Event.AcceptedSignUp()),
    ThemeChanged: ($, { theme }) => $.emit(Event.ThemeChanged({ theme }))
  },
  subscriptions: ({ model }) => [
    Router.subscription(PublicRoute, model, (route) =>
      Message.Routed({ route })
    )
  ],
  head: ({ model: { _tag: page } }) => [
    Head.title(
      page === "Home"
        ? "EffectCN Example"
        : `${page === "SignIn" ? "Sign In" : "Sign Up"} · EffectCN Example`
    )
  ],
  view: (h, { _tag: page }) => {
    if (page === "Home") {
      return UserButton(h, {
        props: {
          signInHref: signInPath,
          signUpHref: signUpPath,
          theme: h.props.theme
        },
        onEmit: {
          ThemeChanged: ({ theme }) => Message.ThemeChanged({ theme })
        }
      })
    }
    if (page === "SignIn") {
      return SignInWithUsername(h, {
        props: { exampleLayout: true, signUpHref: signUpPath },
        onEmit: { SignedIn: () => Message.SignedIn() }
      })
    }
    return SignUp(h, {
      props: { signInHref: signInPath, exampleLayout: true },
      onEmit: { Accepted: () => Message.AcceptedSignUp() }
    })
  }
})

export function mountPublicNavigation(
  container: HTMLElement,
  themes: ReturnType<typeof mountUserMenus>
) {
  const navigation = Effect.gen(function* () {
    const { route } = yield* Router.props(PublicRoute)
    const page = yield* BrowserHost.mountEffect(
      PublicPage,
      { route, theme: themes.getTheme() },
      container,
      {
        onEmit: (event) => {
          const { _tag: eventName } = event
          switch (eventName) {
            case "ThemeChanged": {
              themes.setTheme(event.theme)
              break
            }
            case "SignedIn": {
              window.location.assign(
                redirectAfterSignIn(new URL(window.location.href), true)
              )
              break
            }
            case "AcceptedSignUp": {
              window.location.assign("/settings/account")
              break
            }
          }
        }
      }
    )
    const unsubscribe = themes.subscribe((theme) => {
      page.setProps({ route, theme })
    })
    yield* Effect.addFinalizer(() => Effect.sync(unsubscribe))
    yield* Effect.never
  })
  const client = createAuthClient({ plugins: [usernameClient()] })
  Effect.runFork(
    navigation.pipe(
      Effect.provide(
        Layer.mergeAll(
          BrowserRouter.layer({ routes: publicRoutes }),
          signInEmailLayer(client),
          signInUsernameLayer(client),
          signUpEmailLayer(client)
        )
      ),
      Effect.scoped
    )
  )
}
