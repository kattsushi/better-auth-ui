import { createAdaptorServer } from "@hono/node-server"
import { betterAuth, type BetterAuthOptions } from "better-auth"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { getMigrations } from "better-auth/db/migration"
import { username } from "better-auth/plugins"
import { randomBytes } from "node:crypto"
import { once } from "node:events"
import { readFile } from "node:fs/promises"
import { DatabaseSync } from "node:sqlite"
import { fixtureContinuationMeta } from "../src/auth-redirect.ts"
import {
  addPublicNavigationMarker,
  isPublicNavigationPath
} from "../src/public-navigation-meta.ts"
import {
  isCleanPage,
  passwordRecoveryOtpMeta,
  passwordRecoveryOtpPath
} from "../src/password-recovery-otp-route.ts"
import {
  verifyEmailLinkPath,
  verifyEmailLinkStatusMeta,
  type VerifyEmailLinkStatus
} from "../src/verify-email-link-route.ts"
import { openNeon } from "./database.ts"
import {
  type CaptureVerificationLink,
  fixtureEmailLink
} from "./fixture-email-verification-link.ts"
import {
  type CaptureVerificationOtp,
  fixtureEmailOtp,
  fixtureVerificationResponse,
  sendVerificationPath,
  verifyEmailPath
} from "./fixture-email-verification.ts"
import {
  handleFixturePasswordRecoveryLinkConfirmation as handleRecoveryLinkConfirmation,
  linkRecoveryConfirmationPath
} from "./fixture-password-recovery-link-confirmation.ts"
import { createFixturePasswordRecoveryLinkPolicy } from "./fixture-password-recovery-link-policy.ts"
import {
  handleFixturePasswordRecoveryLinkRequest as handleRecoveryLinkRequest,
  linkRecoveryRequestPath
} from "./fixture-password-recovery-link-request.ts"
import {
  type CapturePasswordRecoveryLink,
  fixturePasswordRecoveryLink
} from "./fixture-password-recovery-link.ts"
import {
  type CapturePasswordRecoveryOtp,
  dispatchFixtureRecovery,
  fixturePasswordlessRecoveryEmail,
  fixtureRecoveryApiError,
  fixtureRecoveryEligibility,
  handleFixtureRecovery,
  isRecoveryPath,
  isSignedOutRecoveryRequest,
  prepareRecoveryEligibility
} from "./fixture-password-recovery.ts"

export const fixture = {
  name: "Example account",
  email: "synthetic@example.test",
  password: "synthetic-password"
}

export const hostname = "127.0.0.1"
const signInPath = "/auth/sign-in"
const signOutPath = "/auth/sign-out"
const redirectPath = "/auth/redirect"
const accountPath = "/settings/account"
const signUpPath = "/sign-up/email"
const signOutAuthPath = "/api/auth/sign-out"
const sessionPath = "/api/auth/get-session"
const authCookiePrefix = "better-auth-effect-example"

async function setupAuth(
  database: "fixture" | "neon",
  origin: string,
  captureVerificationOtp?: CaptureVerificationOtp,
  link?: ReturnType<typeof fixtureEmailLink>,
  capturePasswordRecoveryOtp?: CapturePasswordRecoveryOtp,
  capturePasswordRecoveryLink?: CapturePasswordRecoveryLink,
  recoveryCompletion?: ReturnType<
    typeof createFixturePasswordRecoveryLinkPolicy
  >
) {
  const secret =
    database === "fixture"
      ? randomBytes(32).toString("hex")
      : process.env["BETTER_AUTH_SECRET"]
  if (!secret || secret.length < 32)
    throw new Error(
      "Set a dedicated BETTER_AUTH_SECRET of at least 32 characters."
    )
  const sqlite =
    database === "fixture" ? new DatabaseSync(":memory:") : undefined
  try {
    const recoveryEligible =
      sqlite && (capturePasswordRecoveryOtp || capturePasswordRecoveryLink)
        ? prepareRecoveryEligibility(sqlite)
        : undefined
    const otpRecoveryEnabled = Boolean(
      recoveryEligible && capturePasswordRecoveryOtp
    )
    const recoveryLink =
      recoveryEligible && capturePasswordRecoveryLink
        ? fixturePasswordRecoveryLink(
            origin,
            capturePasswordRecoveryLink,
            recoveryEligible
          )
        : undefined
    const options = {
      baseURL: origin,
      secret,
      database: sqlite ?? (await openNeon(process.env)),
      emailAndPassword: {
        enabled: true,
        disableSignUp: !sqlite,
        ...(otpRecoveryEnabled ? { revokeSessionsOnPasswordReset: true } : {}),
        ...(recoveryLink
          ? { sendResetPassword: recoveryLink.sendResetPassword }
          : {})
      },
      ...(otpRecoveryEnabled
        ? { session: { cookieCache: { enabled: false } } }
        : {}),
      ...(otpRecoveryEnabled || recoveryLink || recoveryCompletion
        ? { onAPIError: fixtureRecoveryApiError }
        : {}),
      ...(sqlite
        ? {
            plugins: [
              username(),
              fixtureEmailOtp(
                captureVerificationOtp,
                capturePasswordRecoveryOtp
              ),
              ...(link ? [link.plugin] : []),
              ...(otpRecoveryEnabled && recoveryEligible
                ? [fixtureRecoveryEligibility(recoveryEligible)]
                : []),
              ...(recoveryLink ? [recoveryLink.plugin] : []),
              ...(recoveryCompletion ? [recoveryCompletion.plugin] : [])
            ],
            ...(link ? { emailVerification: link.emailVerification } : {}),
            hooks: {
              // The plugin validates supplied usernames but permits omission.
              before: createAuthMiddleware(({ path, body }) => {
                const input: unknown = body
                if (
                  path === signUpPath &&
                  (typeof input !== "object" ||
                    input === null ||
                    !("username" in input) ||
                    typeof input.username !== "string" ||
                    !input.username)
                ) {
                  throw new APIError("BAD_REQUEST", {
                    message: "Username is required."
                  })
                }
                return Promise.resolve()
              })
            }
          }
        : {}),
      advanced: {
        cookiePrefix: authCookiePrefix,
        // Better Auth otherwise skips origin validation under the test runner.
        ...(database === "fixture" ? { disableOriginCheck: false } : {})
      },
      logger: { disabled: true }
    } satisfies BetterAuthOptions
    if (sqlite) {
      const { runMigrations } = await getMigrations(options)
      await runMigrations()
    }
    const auth = betterAuth(options)
    if (sqlite) {
      // Seed only the fresh in-memory database, through the same signup policy.
      await auth.api.signUpEmail({
        body: { ...fixture, username: "fixture.account" }
      })
    }
    if (recoveryEligible) {
      // This synthetic user intentionally has no local password credential.
      const { internalAdapter } = await auth.$context
      await internalAdapter.createUser(
        {
          name: "Passwordless recovery fixture",
          email: fixturePasswordlessRecoveryEmail,
          emailVerified: false
        },
        { method: "fixture-recovery" }
      )
    }
    return {
      auth,
      otpRecoveryEnabled,
      recoveryLink,
      close: () => sqlite?.close()
    }
  } catch (cause) {
    sqlite?.close()
    throw cause
  }
}

const readIndex = () =>
  readFile(new URL("../dist/index.html", import.meta.url), "utf8")

const privateRecoveryPageHeaders = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer"
}

function encodeProfile({ name, email }: { name: string; email: string }) {
  // Only display fields cross into the local example; never serialize the session.
  return encodeURIComponent(JSON.stringify({ name, email }))
}

async function assets(
  path: string,
  fixtureMode: boolean,
  {
    recoveryAdmitted,
    profile,
    publicNavigation
  }: {
    recoveryAdmitted?: boolean
    profile?: { name: string; email: string } | undefined
    publicNavigation?: boolean
  } = {}
) {
  if (
    path === "/" ||
    path === signInPath ||
    (path === passwordRecoveryOtpPath && recoveryAdmitted) ||
    (fixtureMode &&
      (path === signOutPath ||
        path === redirectPath ||
        path === "/auth/sign-up" ||
        path === "/auth/verify-email"))
  ) {
    let html = await readIndex()
    if (fixtureMode) {
      const { name, content } = fixtureContinuationMeta
      const marker = `<meta name="${name}" content="${content}">`
      html = html.replace("</head>", `${marker}</head>`)
    }
    if (publicNavigation) html = addPublicNavigationMarker(html)
    if (recoveryAdmitted) {
      const { name, content } = passwordRecoveryOtpMeta
      html = html.replace(
        "</head>",
        `<meta name="${name}" content="${content}"></head>`
      )
    }
    if (path === "/" && profile) {
      html = html.replace(
        '<main id="app"',
        () => `<main id="app" data-account-profile="${encodeProfile(profile)}"`
      )
    }
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        ...(path === "/" || publicNavigation !== undefined
          ? { "Cache-Control": "no-store" }
          : {}),
        ...(recoveryAdmitted === undefined ? {} : privateRecoveryPageHeaders)
      }
    })
  }
  if (!/^\/assets\/[\w.-]+\.(?:js|css|woff2?)$/u.test(path)) return undefined
  const suffix = path.split(".").at(-1)
  const type =
    suffix === "js"
      ? "text/javascript"
      : suffix === "css"
        ? "text/css"
        : suffix === "woff2"
          ? "font/woff2"
          : "font/woff"
  const body = await readFile(new URL(`../dist${path}`, import.meta.url)).catch(
    () => undefined
  )
  if (!body) return undefined
  return new Response(new Uint8Array(body), {
    headers: { "Content-Type": type }
  })
}

export async function startExample(options: {
  port: number
  database: "fixture" | "neon"
  publicOrigin?: string
  /** Opt-in, in-process capture for a disposable fixture test only. */
  captureVerificationOtp?: CaptureVerificationOtp
  /** Opt-in, private delivery for a direct disposable fixture test only. */
  captureVerificationLink?: CaptureVerificationLink
  /** Opt-in, in-process delivery for direct disposable recovery tests only. */
  capturePasswordRecoveryOtp?: CapturePasswordRecoveryOtp
  /** Opt-in, in-process link capture for direct disposable request-only tests. */
  capturePasswordRecoveryLink?: CapturePasswordRecoveryLink
  /** Explicitly enable link completion in the direct disposable fixture only. */
  enablePasswordRecoveryLinkCompletion?: boolean
}) {
  let handle: (
    request: Request,
    requestTarget: string | undefined
  ) => Promise<Response> = () =>
    Promise.resolve(new Response(null, { status: 503 }))
  const server = createAdaptorServer({
    overrideGlobalObjects: false,
    fetch: (request, bindings) => handle(request, bindings.incoming.url)
  })
  const closeServer = () =>
    new Promise<void>((resolveClose, reject) => {
      server.close((error) => {
        if (error) reject(error)
        else resolveClose()
      })
    })
  server.listen(options.port, hostname)
  await once(server, "listening")
  const address = server.address()
  if (!address || typeof address === "string")
    throw new Error("Missing HTTP listener")
  const origin = `http://${hostname}:${String(address.port)}`
  const fixtureMode = options.database === "fixture"
  const link =
    fixtureMode &&
    options.publicOrigin === undefined &&
    options.captureVerificationLink
      ? fixtureEmailLink(origin, options.captureVerificationLink)
      : undefined
  try {
    const recoveryCompletion =
      fixtureMode &&
      options.publicOrigin === undefined &&
      options.enablePasswordRecoveryLinkCompletion === true
        ? createFixturePasswordRecoveryLinkPolicy()
        : undefined
    const { auth, close, otpRecoveryEnabled, recoveryLink } = await setupAuth(
      options.database,
      options.publicOrigin ?? origin,
      options.captureVerificationOtp,
      link,
      fixtureMode && options.publicOrigin === undefined
        ? options.capturePasswordRecoveryOtp
        : undefined,
      fixtureMode && options.publicOrigin === undefined
        ? options.capturePasswordRecoveryLink
        : undefined,
      recoveryCompletion
    )
    const verificationPage = async (request: Request) => {
      // Read live provider state; never use its cookie cache or refresh the session.
      const session = await auth.api
        .getSession({
          headers: request.headers,
          query: { disableCookieCache: true, disableRefresh: true }
        })
        .catch(() => null)
      const verified: unknown =
        session?.session.userId === session?.user.id
          ? session?.user.emailVerified
          : undefined
      const status: VerifyEmailLinkStatus =
        typeof verified !== "boolean"
          ? "unavailable"
          : verified
            ? "verified"
            : "unverified"
      const marker = `<meta name="${verifyEmailLinkStatusMeta}" content="${status}">`
      const html = (await readIndex()).replace("</head>", `${marker}</head>`)
      return new Response(html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer"
        }
      })
    }
    // Recovery admission is tied to the document returned by the server.
    const allowPublicNavigation = fixtureMode && !otpRecoveryEnabled
    const readNavigationSession = (headers: Headers) =>
      auth.api.getSession({
        headers,
        query: { disableCookieCache: true, disableRefresh: true }
      })
    const dispatch = async (
      request: Request,
      path: string,
      requestTarget: string | undefined
    ) => {
      if (fixtureMode && request.method === "POST") {
        if (path === `/api/auth${sendVerificationPath}`) {
          return fixtureVerificationResponse(
            () => auth.handler(request),
            "success"
          )
        }
        if (path === `/api/auth${verifyEmailPath}`) {
          return fixtureVerificationResponse(
            () => auth.handler(request),
            "status"
          )
        }
      }
      if (
        fixtureMode &&
        request.method === "POST" &&
        path === `/api/auth${signUpPath}`
      ) {
        const response = await auth.handler(request)
        response.headers.set("Cache-Control", "no-store")
        return response
      }
      if (
        fixtureMode &&
        request.method === "POST" &&
        path === "/api/auth/sign-in/username"
      ) {
        // This plugin route does not reject every foreign first-login POST.
        if (request.headers.get("Origin") !== (options.publicOrigin ?? origin))
          return new Response(null, { status: 403 })
        return auth.handler(request)
      }
      if (
        (request.method === "POST" &&
          (path === "/api/auth/sign-in/email" ||
            (fixtureMode && path === signOutAuthPath))) ||
        (request.method === "GET" && path === sessionPath)
      )
        return auth.handler(request)
      if (request.method !== "GET") return new Response(null, { status: 404 })
      if (path === accountPath) {
        const session = await auth.api.getSession({ headers: request.headers })
        const headers = { "Cache-Control": "no-store" }
        if (!session || session.session.userId !== session.user.id) {
          return new Response(null, {
            status: 303,
            headers: { ...headers, Location: signInPath }
          })
        }
        const signOutLink = fixtureMode
          ? `<a href="${signOutPath}">Sign Out</a>`
          : ""
        const verificationLink =
          fixtureMode && !session.user.emailVerified
            ? '<a href="/auth/verify-email">Verify email</a>'
            : ""
        const directLink =
          link && !session.user.emailVerified
            ? `<a href="${verifyEmailLinkPath}">Verify email by link</a>`
            : ""
        const links = `${signOutLink}${verificationLink}${directLink}`
        const plain = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Account</title><h1>Account</h1>${links}</html>`
        let html = plain
        if (fixtureMode && options.publicOrigin === undefined) {
          const profile = encodeProfile(session.user)
          const index = await readIndex()
          const account = index.replace(
            /<main id="app"[^>]*><\/main>/u,
            () => `<main id="app" class="mx-auto grid w-full max-w-xl gap-6 px-4 py-8" data-account-profile="${profile}">
              <h1 class="font-heading text-2xl font-semibold">Account</h1>
              <section id="account-user" class="rounded-xl bg-card p-4 ring-1 ring-foreground/10"></section>
              <div class="flex flex-wrap gap-4 text-sm underline">${links}</div>
            </main>`
          )
          if (account !== index) html = account
        }
        return new Response(html, {
          headers: { ...headers, "Content-Type": "text/html; charset=utf-8" }
        })
      }
      const projectsHomeProfile =
        path === "/" && fixtureMode && options.publicOrigin === undefined
      const publicPage =
        allowPublicNavigation &&
        requestTarget === path &&
        isPublicNavigationPath(path)
      if (projectsHomeProfile || publicPage) {
        const session = await readNavigationSession(request.headers)
        const profile =
          projectsHomeProfile &&
          session &&
          session.session.userId === session.user.id
            ? session.user
            : undefined
        const page = await assets(path, fixtureMode, {
          profile,
          ...(publicPage ? { publicNavigation: session === null } : {})
        })
        return page ?? new Response(null, { status: 404 })
      }
      return (
        (await assets(path, fixtureMode)) ?? new Response(null, { status: 404 })
      )
    }
    handle = (request, requestTarget) => {
      const url = new URL(request.url)
      const path = url.pathname
      if (
        recoveryLink &&
        request.method === "POST" &&
        path === linkRecoveryRequestPath
      ) {
        return handleRecoveryLinkRequest(request, requestTarget, {
          origin,
          authCookiePrefix,
          dispatch: (input) => recoveryLink.dispatch(() => auth.handler(input))
        })
      }
      if (
        recoveryCompletion &&
        request.method === "POST" &&
        path === linkRecoveryConfirmationPath
      ) {
        return handleRecoveryLinkConfirmation(request, requestTarget, {
          origin,
          authCookiePrefix,
          dispatch: (input) => {
            const runConfirmation = () =>
              dispatchFixtureRecovery(() =>
                recoveryCompletion.runScoped(() => auth.handler(input))
              )
            return link ? link.serialize(runConfirmation) : runConfirmation()
          }
        })
      }
      if (otpRecoveryEnabled && isRecoveryPath(path)) {
        return handleFixtureRecovery(request, url, {
          origin,
          authCookiePrefix,
          dispatch: (input) => {
            const runRecovery = () => auth.handler(input)
            return link ? link.serialize(runRecovery) : runRecovery()
          }
        })
      }
      if (
        path === passwordRecoveryOtpPath ||
        (otpRecoveryEnabled && path === signInPath && request.method === "GET")
      ) {
        const originHeader = request.headers.get("Origin")
        const admit =
          otpRecoveryEnabled &&
          request.method === "GET" &&
          url.origin === origin &&
          isCleanPage(url, path) &&
          // The adapter's URL can normalize the original request target.
          requestTarget === path &&
          (originHeader === null || originHeader === origin) &&
          request.headers.get("Sec-Fetch-Site") !== "cross-site" &&
          isSignedOutRecoveryRequest(request.headers, authCookiePrefix)
        if (request.method === "GET" && (admit || path === signInPath)) {
          return assets(path, fixtureMode, { recoveryAdmitted: admit }).then(
            (response) => response ?? new Response(null, { status: 404 })
          )
        }
        return Promise.resolve(
          new Response(null, {
            status: 404,
            headers: privateRecoveryPageHeaders
          })
        )
      }
      if (path === verifyEmailLinkPath) {
        if (
          link &&
          request.method === "GET" &&
          url.origin === origin &&
          !url.search
        )
          return link.serialize(() => verificationPage(request))
        return Promise.resolve(
          new Response(null, {
            status: 404,
            headers: {
              "Cache-Control": "no-store",
              "Referrer-Policy": "no-referrer"
            }
          })
        )
      }
      if (link?.matches(path)) {
        return link.handle(request, url, {
          send: (headers, email) =>
            auth.api.sendVerificationEmail({
              headers,
              body: { email },
              asResponse: true
            }),
          verify: (headers, token) =>
            auth.api.verifyEmail({
              headers,
              query: { token },
              asResponse: true
            })
        })
      }
      const run = () => dispatch(request, path, requestTarget)
      // Order OTP, sign-out and session reads that can refresh/delete a session
      // against link operations, without changing their existing handlers.
      if (
        link &&
        ((request.method === "POST" &&
          (path === signOutAuthPath ||
            path === `/api/auth${verifyEmailPath}`)) ||
          (request.method === "GET" &&
            (path === sessionPath || path === accountPath)))
      )
        return link.serialize(run)
      return run()
    }
    return {
      origin,
      canUsePublicNavigation: async (headers: Headers) =>
        allowPublicNavigation &&
        (await readNavigationSession(headers)) === null,
      close: async () => {
        try {
          await closeServer()
        } finally {
          close()
        }
      }
    }
  } catch (cause) {
    await closeServer()
    throw cause
  }
}
