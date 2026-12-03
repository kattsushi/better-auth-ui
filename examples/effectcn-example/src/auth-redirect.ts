export const authRedirectPath = "/auth/redirect"
export const fixtureContinuationMeta = {
  name: "effect-ui-fixture-continuation",
  content: "enabled"
} as const

const signInPath = "/auth/sign-in"
const accountPath = "/settings/account"

function onlyParam(url: URL, name: string) {
  const values = url.searchParams.getAll(name)
  return values.length === 1 ? values[0] : undefined
}

// This allowlist belongs to the disposable example, not the installed UI.
function localPath(value: string | undefined, origin: string, path: string) {
  if (!value) return undefined
  const url = URL.parse(value, origin)
  if (
    url?.origin === origin &&
    url.pathname === path &&
    !url.username &&
    !url.password
  ) {
    return url
  }
  return undefined
}

function destination(url: URL) {
  const allowed = localPath(onlyParam(url, "next"), url.origin, accountPath)
  return allowed ? accountPath + allowed.search + allowed.hash : accountPath
}

function continuation(url: URL) {
  return `${authRedirectPath}?${new URLSearchParams({ next: destination(url) })}`
}

export function redirectAfterSession(url: URL, intent: "Continue" | "SignIn") {
  return intent === "Continue"
    ? destination(url)
    : `${signInPath}?${new URLSearchParams({ returnTo: continuation(url) })}`
}

export function redirectAfterSignIn(url: URL, fixtureEnabled: boolean) {
  if (!fixtureEnabled || url.pathname !== signInPath) return accountPath
  const target = localPath(
    onlyParam(url, "returnTo"),
    url.origin,
    authRedirectPath
  )
  return target ? continuation(target) : accountPath
}
