export const publicNavigationMeta = {
  name: "effect-ui-kit-example-public-navigation",
  content: "enabled"
} as const

export function addPublicNavigationMarker(html: string) {
  const { name, content } = publicNavigationMeta
  return html.replace(
    "</head>",
    `<meta name="${name}" content="${content}"></head>`
  )
}

export const publicSignInPath = "/auth/sign-in"
export const publicSignUpPath = "/auth/sign-up"

export function isPublicNavigationPath(path: string) {
  return path === "/" || path === publicSignInPath || path === publicSignUpPath
}
