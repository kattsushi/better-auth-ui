import { defaultAuthLocale, defineAuthLocale } from "@better-auth-ui/core"
import { usernamePlugin } from "@better-auth-ui/core/plugins/username"
import { createAuthClient } from "better-auth/client"
import { Effect } from "effect"
import { expect, it } from "vitest"
import { AuthSettings, type AuthLayerOptions, authLayer } from "../src"

let requests = 0
const authClient = createAuthClient({
  baseURL: "http://127.0.0.1:9",
  fetchOptions: {
    customFetchImpl: () => {
      requests += 1
      return Promise.reject(new Error("configuration must not make requests"))
    }
  }
})

const translated = defineAuthLocale({
  languageTag: "es-ES",
  localization: {
    ...defaultAuthLocale.localization,
    auth: { ...defaultAuthLocale.localization.auth, signIn: "Iniciar sesión" }
  },
  plugins: {
    username: { username: "Nombre de usuario", usernamePlaceholder: "Usuario" }
  }
})

function settings(options: Omit<AuthLayerOptions, "authClient"> = {}) {
  return Effect.runPromise(
    AuthSettings.pipe(
      Effect.provide(AuthSettings.layer({ authClient, ...options }))
    )
  )
}

it("provides English settings and no plugins by default, without calling Better Auth", async () => {
  const resolved = await settings()
  expect(resolved.authClient).toBe(authClient)
  expect(resolved.locale.languageTag).toBe("en-US")
  expect(resolved.localization.auth.signIn).toBe("Sign In")
  expect(resolved.plugins).toEqual([])
  expect(resolved.additionalFields).toEqual([])
  expect(resolved.emailAndPassword).toEqual({ strengthMeter: true })
  expect(requests).toBe(0)
})

it("keeps the legacy factory equivalent to the static Layer", async () => {
  const options = {
    locale: translated,
    localization: { auth: { signIn: "Acceder" } },
    emailAndPassword: { strengthMeter: false }
  }
  // oxlint-disable-next-line typescript/no-deprecated -- Exercise the public compatibility export.
  const layer = authLayer({ authClient, ...options })
  const legacy = await Effect.runPromise(
    AuthSettings.pipe(Effect.provide(layer))
  )

  expect(legacy).toEqual(await settings(options))
  expect(legacy.authClient).toBe(authClient)
  expect(legacy.emailAndPassword).toEqual({ strengthMeter: false })
  expect(requests).toBe(0)
})

it("uses Core precedence for app overrides and username plugin fields", async () => {
  const plugin = usernamePlugin({
    displayUsername: true,
    localization: { usernamePlaceholder: "Tu usuario" }
  })
  const resolved = await settings({
    locale: translated,
    localization: { auth: { signIn: "Acceder" } },
    plugins: [plugin]
  })
  expect(resolved.locale).toEqual({ ...translated, direction: "ltr" })
  expect(resolved.localization.auth.signIn).toBe("Acceder")
  expect(resolved.localization.auth.email).toBe(
    defaultAuthLocale.localization.auth.email
  )
  expect(resolved.plugins.map(({ id }) => id)).toEqual(["username"])
  expect(
    resolved.additionalFields.find(({ name }) => name === "username")
  ).toMatchObject({
    label: "Nombre de usuario",
    placeholder: "Tu usuario",
    required: true
  })
  const display = resolved.additionalFields.find(
    ({ name }) => name === "displayUsername"
  )
  expect(display).toBeDefined()
  expect(display).not.toHaveProperty("required")
  expect(plugin.additionalFields[0]?.label).toBe("Username")
  expect(requests).toBe(0)
})

it("resolves app-configured fields after plugin fields without leaking across roots", async () => {
  const fields = [
    { name: "username", type: "string", label: "Account name" },
    {
      name: "themeLabel",
      type: "string",
      label: "Theme label",
      signUp: "above"
    },
    {
      name: "showWelcome",
      type: "boolean",
      label: "Show welcome",
      signUp: true
    }
  ] as const
  const plugin = usernamePlugin()
  const [configured, other] = await Promise.all([
    settings({ plugins: [plugin], additionalFields: fields }),
    settings({ plugins: [plugin] })
  ])
  expect(configured.additionalFields).toEqual(fields)
  expect(other.additionalFields).toEqual(plugin.additionalFields)
  expect(requests).toBe(0)
})

it("keeps separately provided root settings isolated", async () => {
  const [spanish, english] = await Promise.all([
    settings({
      locale: translated,
      plugins: [usernamePlugin()],
      emailAndPassword: { strengthMeter: false }
    }),
    settings()
  ])
  expect(spanish.localization.auth.signIn).toBe("Iniciar sesión")
  expect(spanish.additionalFields[0]?.placeholder).toBe("Usuario")
  expect(english.localization.auth.signIn).toBe("Sign In")
  expect(english.plugins).toEqual([])
  expect(english.additionalFields).toEqual([])
  expect(spanish.emailAndPassword).toEqual({ strengthMeter: false })
  expect(english.emailAndPassword).toEqual({ strengthMeter: true })
  expect(requests).toBe(0)
})
