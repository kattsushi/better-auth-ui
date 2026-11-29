import type { BetterAuthPlugin } from "better-auth"
import { APIError, createAuthMiddleware, isAPIError } from "better-auth/api"
import { AsyncLocalStorage } from "node:async_hooks"
import type { DatabaseSync } from "node:sqlite"

const providerRequestPath = "/email-otp/request-password-reset"
const providerResetPath = "/email-otp/reset-password"
const requestRecoveryPath = `/api/auth${providerRequestPath}`
const resetRecoveryPath = `/api/auth${providerResetPath}`
export const fixturePasswordlessRecoveryEmail =
  "passwordless-recovery@example.test"

export type CapturePasswordRecoveryOtp = (code: string) => void | Promise<void>

export function isRecoveryPath(path: string) {
  return path === requestRecoveryPath || path === resetRecoveryPath
}

// Match Better Auth's local credential tuple: local issuer and accountId equal
// to the user ID. Project only existence; never load the credential or its hash.
export function prepareRecoveryEligibility(database: DatabaseSync) {
  let query: ReturnType<DatabaseSync["prepare"]> | undefined
  return (email: string) => {
    query ??= database.prepare(`
      SELECT 1 FROM "user" AS u
      JOIN "account" AS a ON a."userId" = u.id
      WHERE u.email = ? AND a."providerId" = 'credential'
        AND a.issuer = 'local:credential' AND a."accountId" = u.id
        AND a.password IS NOT NULL AND a.password <> ''
      LIMIT 1
    `)
    return query.get(email) !== undefined
  }
}

const headers = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer"
}

const accepted = () => Response.json({ success: true }, { headers })
const failure = (status: number) =>
  Response.json(
    { error: "Password recovery not confirmed" },
    { status, headers }
  )

function hasRejectedCookies(value: string, prefix: string) {
  return value.split(";").some((part) => {
    const trimmed = part.trim()
    const separator = trimmed.indexOf("=")
    if (!trimmed) return false
    if (separator < 1) return true
    const rawName = trimmed.slice(0, separator).trim()
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u.test(rawName)) return true
    const name = rawName.replace(/^__(?:Secure|Host)-/u, "")
    return name.startsWith(`${prefix}.`) || name.startsWith(`${prefix}-`)
  })
}

export function isSignedOutRecoveryRequest(
  requestHeaders: Headers,
  prefix: string
) {
  return (
    !requestHeaders.has("Authorization") &&
    !hasRejectedCookies(requestHeaders.get("Cookie") ?? "", prefix)
  )
}

function parseRecoveryBody(data: unknown, complete: boolean) {
  if (
    typeof data !== "object" ||
    data === null ||
    Array.isArray(data) ||
    !("email" in data) ||
    typeof data.email !== "string"
  )
    return undefined
  const email = data.email.trim().toLowerCase()
  if (email.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/u.test(email))
    return undefined
  if (!complete) return Object.keys(data).length === 1 ? { email } : undefined
  if (
    Object.keys(data).length !== 3 ||
    !("otp" in data) ||
    typeof data.otp !== "string" ||
    !("password" in data) ||
    typeof data.password !== "string"
  )
    return undefined
  return { email, otp: data.otp, password: data.password }
}

const recoveryDispatch = new AsyncLocalStorage<true>()

export function dispatchFixtureRecovery(run: () => Promise<Response>) {
  return recoveryDispatch.run(true, run)
}

export const fixtureRecoveryApiError = {
  onError(error: unknown) {
    // Better Call would print a non-API exception even with the provider logger off.
    // Keep the sanitizer within this request, not the shared auth instance.
    if (recoveryDispatch.getStore() && !isAPIError(error))
      throw new APIError("INTERNAL_SERVER_ERROR")
  }
}

export function fixtureRecoveryEligibility(
  eligible: (email: string) => boolean
): BetterAuthPlugin {
  return {
    id: "fixture-password-recovery-eligibility",
    hooks: {
      before: [
        {
          matcher: ({ path }) =>
            path === providerRequestPath || path === providerResetPath,
          handler: createAuthMiddleware(
            (ctx): Promise<{ success: boolean } | undefined> => {
              const completion = ctx.path === providerResetPath
              const input = parseRecoveryBody(ctx.body, completion)
              if (!input) throw new APIError("BAD_REQUEST")
              // Both branches enter the same provider HTTP rate limiter first.
              // Only existing password accounts may reach provider issuance or reset.
              if (!eligible(input.email)) {
                if (completion) throw new APIError("BAD_REQUEST")
                return Promise.resolve(ctx.json({ success: true }))
              }
              return Promise.resolve(undefined)
            }
          )
        }
      ]
    }
  }
}

const recoveryBodyByteLimit = 4096
const recoveryBodyReadDeadlineMs = 2000

type BodyRead = { text: string } | { status: 400 | 408 | 413 }

export async function readRecoveryBody(
  request: Pick<Request, "body" | "bodyUsed">,
  { strictUtf8 = false }: { strictUtf8?: boolean } = {}
): Promise<BodyRead> {
  if (!request.body || request.body.locked || request.bodyUsed)
    return { status: 400 }
  const reader = request.body.getReader()
  const state = { drained: false }
  let timer: ReturnType<typeof setTimeout> | undefined

  const read = async (): Promise<BodyRead> => {
    const buffer = new Uint8Array(recoveryBodyByteLimit)
    let bytes = 0
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) {
        state.drained = true
        const decoder = strictUtf8
          ? new TextDecoder("utf-8", { fatal: true })
          : new TextDecoder()
        return { text: decoder.decode(buffer.subarray(0, bytes)) }
      }
      if (chunk.value.byteLength > recoveryBodyByteLimit - bytes)
        return { status: 413 }
      buffer.set(chunk.value, bytes)
      bytes += chunk.value.byteLength
    }
  }

  try {
    const deadline = new Promise<BodyRead>((resolve) => {
      timer = setTimeout(() => {
        resolve({ status: 408 })
      }, recoveryBodyReadDeadlineMs)
    })
    return await Promise.race([read(), deadline])
  } catch {
    return { status: 400 }
  } finally {
    clearTimeout(timer)
    // Do not wait for an upstream cancellation before sending the bounded response.
    if (!state.drained) void reader.cancel().catch(() => undefined)
    reader.releaseLock()
  }
}

export async function handleFixtureRecovery(
  request: Request,
  url: URL,
  options: {
    origin: string
    authCookiePrefix: string
    dispatch: (input: Request) => Promise<Response>
  }
) {
  if (!isRecoveryPath(url.pathname) || request.method !== "POST" || url.search)
    return new Response(null, { status: 404, headers })
  // A presented fixture auth cookie is not evidence of anonymity, even if stale.
  // Reject it by name without reading or resolving the credential value.
  if (
    url.origin !== options.origin ||
    request.headers.get("Origin") !== options.origin ||
    request.headers.get("Sec-Fetch-Site") === "cross-site" ||
    !isSignedOutRecoveryRequest(request.headers, options.authCookiePrefix)
  )
    return failure(403)

  if (
    request.headers
      .get("Content-Type")
      ?.split(";", 1)[0]
      ?.trim()
      .toLowerCase() !== "application/json"
  )
    return failure(400)
  const complete = url.pathname === resetRecoveryPath
  const body = await readRecoveryBody(request)
  if ("status" in body) return failure(body.status)
  try {
    let data: unknown
    try {
      data = JSON.parse(body.text)
    } catch {
      return failure(400)
    }
    const input = parseRecoveryBody(data, complete)
    if (!input) return failure(400)
    const outgoingHeaders = new Headers(request.headers)
    outgoingHeaders.delete("Content-Length")
    outgoingHeaders.delete("Cookie")
    const outgoing = new Request(request.url, {
      method: "POST",
      headers: outgoingHeaders,
      signal: request.signal,
      body: JSON.stringify(input)
    })
    const reply = await dispatchFixtureRecovery(() =>
      options.dispatch(outgoing)
    )
    if (reply.status === 429) return failure(429)
    if (reply.status >= 400 && reply.status < 500) return failure(400)
    if (
      reply.status !== 200 ||
      reply.headers.has("Location") ||
      reply.headers.has("Set-Cookie")
    )
      return failure(500)
    const result: unknown = await reply.json()
    return typeof result === "object" &&
      result !== null &&
      "success" in result &&
      result.success === true
      ? accepted()
      : failure(500)
  } catch {
    // Keep provider failures, request bodies, and credential data private.
    return failure(500)
  }
}
