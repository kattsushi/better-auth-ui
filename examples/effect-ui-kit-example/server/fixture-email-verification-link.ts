import type { BetterAuthOptions, BetterAuthPlugin } from "better-auth"
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api"
import { createHash, randomUUID } from "node:crypto"

const sendPath = "/send-verification-email"
const verifyPath = "/verify-email"
const lifetime = 300
const maxPending = 64
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex")

export type CaptureVerificationLink = (link: string) => void | Promise<void>
type Owner = { sessionId: string; userId: string; email: string }
type Pending = Owner & { issuance: string; hash: string; expires: number }
type Attempt =
  | { kind: "send"; owner?: Owner; issued?: Pending }
  | { kind: "verify"; issuance: string; matched?: Pending }
type Provider = {
  send: (headers: Headers, email: string) => Promise<Response>
  verify: (headers: Headers, token: string) => Promise<Response>
}

function reply(status: number) {
  return Response.json(
    status === 200
      ? { status: true }
      : { error: "Verification request not confirmed" },
    {
      status,
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }
    }
  )
}

function failureStatus(status: number) {
  return [400, 401, 403, 429].includes(status) ? status : 500
}

export function fixtureEmailLink(
  origin: string,
  capture: CaptureVerificationLink
) {
  const pending = new Map<string, Pending>()
  let active: Attempt | undefined
  let tail = Promise.resolve()
  function serialize<T>(run: () => Promise<T>) {
    const result = tail.then(run)
    tail = result.then(
      () => undefined,
      () => undefined
    )
    return result
  }

  const before = createAuthMiddleware(async (ctx) => {
    const { authCookies, secret, internalAdapter } = ctx.context
    // Use the provider's signed cookie and SQLite read, not getSession's
    // expired-session cleanup, cache or refresh paths.
    const credential = await ctx.getSignedCookie(
      authCookies.sessionToken.name,
      secret
    )
    const current = credential
      ? await internalAdapter.findSession(credential)
      : null
    const now = Date.now()
    if (
      !current ||
      current.session.userId !== current.user.id ||
      current.session.expiresAt.getTime() <= now
    )
      throw new APIError("UNAUTHORIZED")
    if (current.user.emailVerified) throw new APIError("FORBIDDEN")
    const owner = {
      sessionId: current.session.id,
      userId: current.user.id,
      email: current.user.email
    }
    if (ctx.path === sendPath && active?.kind === "send") {
      const body: unknown = ctx.body
      if (
        !body ||
        typeof body !== "object" ||
        !("email" in body) ||
        body.email !== owner.email
      )
        throw new APIError("FORBIDDEN")
      for (const [key, issued] of pending) {
        if (issued.expires <= now) pending.delete(key)
      }
      if (pending.size >= maxPending && !pending.has(owner.sessionId))
        throw new APIError("TOO_MANY_REQUESTS")
      active.owner = owner
      // Reuse the freshly authorized session in the provider's send endpoint.
      ctx.context.session = current
      return
    }
    if (ctx.path === verifyPath && active?.kind === "verify") {
      const issued = pending.get(owner.sessionId)
      const token: unknown = ctx.query?.["token"]
      if (
        issued &&
        issued.expires > now &&
        issued.userId === owner.userId &&
        issued.email === owner.email &&
        issued.issuance === active.issuance &&
        typeof token === "string" &&
        issued.hash === digest(token)
      ) {
        active.matched = issued
        return
      }
    }
    throw new APIError("FORBIDDEN")
  })
  const plugin: BetterAuthPlugin = {
    id: "fixture-email-link",
    hooks: {
      before: [
        {
          matcher: ({ path }) => path === sendPath || path === verifyPath,
          handler: before
        }
      ]
    }
  }
  const emailVerification: BetterAuthOptions["emailVerification"] = {
    expiresIn: lifetime,
    sendOnSignUp: false,
    sendOnSignIn: false,
    autoSignInAfterVerification: false,
    async sendVerificationEmail({ user, token, url }) {
      const send = active
      if (
        send?.kind !== "send" ||
        !send.owner ||
        user.id !== send.owner.userId ||
        user.email !== send.owner.email
      )
        throw new APIError("INTERNAL_SERVER_ERROR")
      const link = new URL(url)
      if (
        link.origin !== origin ||
        link.pathname !== `/api/auth${verifyPath}` ||
        link.searchParams.get("token") !== token
      )
        throw new APIError("INTERNAL_SERVER_ERROR")
      // Even if two sends produce the same provider token, accept only the
      // particular delivery bound to this session. Never supply a redirect.
      const issuance = randomUUID()
      const expires = Date.now() + lifetime * 1000
      link.searchParams.delete("callbackURL")
      link.searchParams.set("issuance", issuance)
      try {
        await capture(link.href)
      } catch {
        throw new APIError("INTERNAL_SERVER_ERROR")
      }
      send.issued = { ...send.owner, issuance, hash: digest(token), expires }
    }
  }

  async function handle(request: Request, url: URL, provider: Provider) {
    const send = url.pathname === `/api/auth${sendPath}`
    if (request.method !== (send ? "POST" : "GET")) return reply(404)
    // The direct server APIs do not pass through Better Auth's HTTP origin
    // middleware. Admit same-origin requests, plus direct link navigation.
    const requestOrigin = request.headers.get("Origin")
    const site = request.headers.get("Sec-Fetch-Site")
    if (
      url.origin !== origin ||
      (send
        ? requestOrigin !== origin
        : requestOrigin !== null && requestOrigin !== origin) ||
      site === "cross-site" ||
      site === "same-site"
    )
      return reply(403)
    const headers = request.headers
    let run: () => Promise<Response>
    let attempt: Attempt
    if (send) {
      if (
        url.search ||
        headers.get("Content-Type")?.split(";", 1)[0]?.trim().toLowerCase() !==
          "application/json"
      )
        return reply(400)
      const input: unknown = await request.json().catch(() => null)
      if (
        !input ||
        typeof input !== "object" ||
        Object.keys(input).length !== 1 ||
        !("email" in input) ||
        typeof input.email !== "string"
      )
        return reply(400)
      const { email } = input
      attempt = { kind: "send" }
      run = () => provider.send(headers, email)
    } else {
      const token = url.searchParams.get("token")
      const issuance = url.searchParams.get("issuance")
      if (url.searchParams.size !== 2 || !token || !issuance) return reply(400)
      attempt = { kind: "verify", issuance }
      run = () => provider.verify(headers, token)
    }
    return serialize(async () => {
      active = attempt
      try {
        const response = await run()
        if (
          response.headers.has("set-cookie") ||
          response.headers.has("location")
        )
          return reply(500)
        if (response.status !== 200)
          return reply(failureStatus(response.status))
        const body: unknown = await response.json()
        if (
          typeof body !== "object" ||
          !body ||
          !("status" in body) ||
          body.status !== true
        )
          return reply(500)
        if (attempt.kind === "send" && attempt.issued)
          pending.set(attempt.issued.sessionId, attempt.issued)
        else if (attempt.kind === "verify" && attempt.matched)
          pending.delete(attempt.matched.sessionId)
        else return reply(500)
        return reply(200)
      } catch (error) {
        return reply(isAPIError(error) ? failureStatus(error.statusCode) : 500)
      } finally {
        active = undefined
      }
    })
  }

  return {
    plugin,
    emailVerification,
    serialize,
    handle,
    matches: (path: string) =>
      path === `/api/auth${sendPath}` || path === `/api/auth${verifyPath}`
  }
}
