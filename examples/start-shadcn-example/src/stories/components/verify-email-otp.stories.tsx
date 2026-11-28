import type { Meta, StoryObj } from "@storybook/react-vite"
import { type ComponentPropsWithoutRef, useMemo, useState } from "react"

import { AuthProvider } from "@/components/auth/auth-provider"
import {
  VERIFY_EMAIL_STORAGE_KEY,
  VerifyEmailOtp
} from "@/components/auth/email-otp/verify-email-otp"
import { Toaster } from "@/components/ui/sonner"
import { emailOtpPlugin } from "@/lib/auth/email-otp-plugin"
import {
  createStoryQueryClient,
  storyAuthClient
} from "../support/story-fixtures"

const mockClient = Object.assign({}, storyAuthClient, {
  emailOtp: {
    sendVerificationOtp: () => Promise.resolve({ success: true }),
    verifyEmail: () => Promise.resolve({ status: true })
  }
})
const plugins = [emailOtpPlugin({ emailVerification: true, signIn: false })]

function InertLink({ children, className }: ComponentPropsWithoutRef<"a">) {
  return <span className={className}>{children}</span>
}

function VerificationFixture() {
  const queryClient = useMemo(() => createStoryQueryClient(), [])
  const [verified, setVerified] = useState(false)

  return (
    <AuthProvider
      authClient={mockClient}
      Link={InertLink}
      navigate={() => {
        setVerified(true)
      }}
      queryClient={queryClient}
      redirectTo="/settings/account"
      plugins={plugins}
    >
      <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background p-6 text-foreground">
        <VerifyEmailOtp />
        {verified && <p role="status">Fixture navigation recorded.</p>}
      </main>
      <Toaster />
    </AuthProvider>
  )
}

const meta = {
  id: "shadcn-ui-components-verify-email-otp",
  title: "shadcn/Components/Verify Email OTP",
  parameters: { layout: "fullscreen" }
} satisfies Meta

export default meta

export const Fixture: StoryObj<typeof meta> = {
  name: "Verify email with a code (fixture)",
  beforeEach() {
    const previous = sessionStorage.getItem(VERIFY_EMAIL_STORAGE_KEY)
    sessionStorage.removeItem(VERIFY_EMAIL_STORAGE_KEY)
    return () => {
      if (previous === null) sessionStorage.removeItem(VERIFY_EMAIL_STORAGE_KEY)
      else sessionStorage.setItem(VERIFY_EMAIL_STORAGE_KEY, previous)
    }
  },
  render: () => <VerificationFixture />
}
