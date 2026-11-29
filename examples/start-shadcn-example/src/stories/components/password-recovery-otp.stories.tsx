import type { Meta, StoryObj } from "@storybook/react-vite"
import { QueryClient } from "@tanstack/react-query"
import { type ComponentPropsWithoutRef, useMemo } from "react"

import { AuthProvider } from "@/components/auth/auth-provider"
import {
  ForgotPasswordOtp,
  RESET_PASSWORD_OTP_STORAGE_KEY
} from "@/components/auth/email-otp/forgot-password-otp"
import { ResetPasswordOtp } from "@/components/auth/email-otp/reset-password-otp"
import { Toaster } from "@/components/ui/sonner"
import { emailOtpPlugin } from "@/lib/auth/email-otp-plugin"
import { storyAuthClient } from "../support/story-fixtures"

const recoveryEmail = "recovery@example.test"
const plugins = [emailOtpPlugin({ passwordReset: true, signIn: false })]
const mockClient = Object.assign({}, storyAuthClient, {
  getSession: () => Promise.resolve({ data: null, error: null }),
  emailOtp: {
    requestPasswordReset: () => Promise.resolve({ success: true }),
    resetPassword: () => Promise.resolve({ success: true })
  }
})

function InertLink({ children, className }: ComponentPropsWithoutRef<"a">) {
  return <span className={className}>{children}</span>
}

function RecoveryFixture({ stage }: { stage: "request" | "reset" }) {
  const queryClient = useMemo(() => new QueryClient(), [])

  return (
    <AuthProvider
      authClient={mockClient}
      Link={InertLink}
      navigate={() => {}}
      plugins={plugins}
      queryClient={queryClient}
    >
      <main className="flex min-h-screen w-full flex-col items-center justify-center bg-background p-6 text-foreground">
        {stage === "request" ? <ForgotPasswordOtp /> : <ResetPasswordOtp />}
      </main>
      <Toaster />
    </AuthProvider>
  )
}

function prepareRecoveryStorage(email: string | null) {
  const previous = sessionStorage.getItem(RESET_PASSWORD_OTP_STORAGE_KEY)
  function writeEmail(value: string | null) {
    if (value === null)
      sessionStorage.removeItem(RESET_PASSWORD_OTP_STORAGE_KEY)
    else sessionStorage.setItem(RESET_PASSWORD_OTP_STORAGE_KEY, value)
  }

  writeEmail(email)
  return () => {
    writeEmail(previous)
  }
}

const meta = {
  id: "shadcn-ui-components-auth-password-recovery-otp",
  title: "shadcn/Components/Auth/Password Recovery OTP",
  parameters: { layout: "fullscreen" }
} satisfies Meta

export default meta

type Story = StoryObj<typeof meta>

export const RequestCode: Story = {
  beforeEach: () => prepareRecoveryStorage(null),
  render: () => <RecoveryFixture key="request" stage="request" />
}

export const ResetPassword: Story = {
  beforeEach: () => prepareRecoveryStorage(recoveryEmail),
  render: () => <RecoveryFixture key="reset" stage="reset" />
}
