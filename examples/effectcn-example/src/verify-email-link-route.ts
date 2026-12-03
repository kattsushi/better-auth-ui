export const verifyEmailLinkPath = "/auth/verify-email-link"
export const verifyEmailLinkStatusMeta = "fixture-email-link-status"

export type VerifyEmailLinkStatus = "unverified" | "verified" | "unavailable"

export function readVerifyEmailLinkStatus(head: HTMLHeadElement) {
  const markers = head.querySelectorAll<HTMLMetaElement>(
    `meta[name="${verifyEmailLinkStatusMeta}"]`
  )
  const status = markers.length === 1 ? markers[0]?.content : undefined
  return status === "unverified" ||
    status === "verified" ||
    status === "unavailable"
    ? status
    : undefined
}
