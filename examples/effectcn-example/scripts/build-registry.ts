import { mkdir, readFile, writeFile } from "node:fs/promises"
import { isAbsolute, join, posix } from "node:path"
import { parseArgs } from "node:util"

const example = new URL("../", import.meta.url)
const docs = new URL("../../../apps/docs/public/r/", import.meta.url)
const hostedBase = "https://better-auth-ui.com/r/effect-ui-kit/"
const { values } = parseArgs({
  options: { local: { type: "string" }, effectcn: { type: "boolean" } }
})
const local = values.local
if (local !== undefined && !isAbsolute(local)) {
  throw new Error("--local must be an absolute output directory")
}
if (values.effectcn && local === undefined) {
  throw new Error("--effectcn requires --local")
}
const legacyDestinations =
  local === undefined
    ? [new URL("effect-ui-kit/", docs), new URL("styles/effect-ui-kit/", docs)]
    : [local]
const itemAddress = (name: string) =>
  local === undefined
    ? `${hostedBase}${name}.json`
    : join(local, `${name}.json`)

const kit = ["effect@4.2.0"]

type Item = {
  readonly name: string
  readonly title: string
  // Keep public file labels and old consumer paths stable when a source moves.
  readonly files: readonly (readonly [
    path: string,
    source: `src/${string}`,
    legacyTarget?: `src/${string}`
  ])[]
  readonly dependencies?: readonly string[]
  readonly items?: readonly string[]
  readonly type?: "registry:ui" | "registry:style"
}

const primitives = [
  "button",
  "field",
  "input",
  "checkbox",
  "separator"
] as const

const legacyAliasTargets = new Map([
  ...primitives.map(
    (name) => [`#ui/${name}`, `src/components/ui/${name}`] as const
  ),
  ["#ui/toast", "src/components/ui/toast-visual"],
  ["#lib/cn", "src/components/lib/cn"]
])

// Older install URLs work without package imports or an EffectCN namespace.
function projectLegacyImports(content: string, target: string) {
  return content.replaceAll(
    /\bfrom "(#(?:ui|lib)\/[\w/-]+)"/gu,
    (_, name: string) => {
      const destination = legacyAliasTargets.get(name)
      if (!destination) throw new Error(`No legacy install path for ${name}`)
      const relative = posix.relative(posix.dirname(target), destination)
      return `from "${relative.startsWith(".") ? relative : `./${relative}`}"`
    }
  )
}

const toasterFile = ["ui/toaster.ts", "src/components/ui/toaster.ts"] as const

const items: readonly Item[] = [
  {
    name: "cn",
    title: "Tailwind class merging",
    dependencies: ["tailwind-merge@3.4.0"],
    files: [["lib/cn.ts", "src/lib/cn.ts", "src/components/lib/cn.ts"]]
  },
  ...primitives.map((name): Item => ({
    name,
    title: name[0]?.toUpperCase() + name.slice(1),
    type: "registry:ui",
    dependencies: kit,
    items: ["cn"],
    files: [
      [`ui/${name}.ts`, `src/ui/${name}.ts`, `src/components/ui/${name}.ts`]
    ]
  })),
  {
    name: "nova",
    title: "Nova theme",
    type: "registry:style",
    files: [
      ["theme/tokens.css", "src/styles/registry/tokens.css"],
      ["theme/nova.css", "src/styles/registry/nova.css"]
    ]
  },
  {
    name: "card",
    title: "Card",
    type: "registry:ui",
    dependencies: kit,
    files: [["ui/card.ts", "src/components/ui/card.ts"]]
  },
  {
    name: "toaster",
    title: "Toaster",
    type: "registry:ui",
    dependencies: kit,
    items: ["nova", "cn"],
    files: [
      toasterFile,
      [
        "ui/toast-visual.ts",
        "src/ui/toast.ts",
        "src/components/ui/toast-visual.ts"
      ]
    ]
  },
  {
    name: "error-toaster",
    title: "ErrorToaster",
    items: ["toaster"],
    files: [["auth/error-toaster.ts", "src/components/auth/error-toaster.ts"]]
  },
  {
    name: "sign-in",
    title: "Sign In",
    dependencies: kit,
    items: ["nova", "card", ...primitives],
    files: [
      ["auth/sign-in.ts", "src/components/auth/sign-in.ts"],
      ["auth/sign-in.css", "src/components/auth/sign-in.css"]
    ]
  },
  {
    name: "auth-view",
    title: "Auth",
    items: ["sign-in"],
    files: [["auth/auth.ts", "src/components/auth/auth.ts"]]
  },
  {
    name: "auth-with-sign-up",
    title: "Auth with Sign Up",
    items: ["auth-view", "sign-up"],
    files: [
      ["auth/auth-with-sign-up.ts", "src/components/auth/auth-with-sign-up.ts"]
    ]
  },
  {
    name: "sign-up",
    title: "Sign Up",
    items: ["nova", "card", "field", "input", "button"],
    files: [
      ["auth/sign-up.ts", "src/components/auth/sign-up.ts"],
      [
        "auth/password-strength-meter.ts",
        "src/components/auth/password-strength-meter.ts"
      ]
    ]
  },
  {
    name: "sign-out",
    title: "Sign Out",
    files: [["auth/sign-out.ts", "src/components/auth/sign-out.ts"]]
  },
  {
    name: "auth-redirect",
    title: "Auth Redirect",
    files: [["auth/auth-redirect.ts", "src/components/auth/auth-redirect.ts"]]
  },
  {
    name: "forgot-password",
    title: "ForgotPassword",
    items: ["nova", "card", "field", "input", "button", "reset-link-sent"],
    files: [
      ["auth/forgot-password.ts", "src/components/auth/forgot-password.ts"]
    ]
  },
  {
    name: "reset-link-sent",
    title: "ResetLinkSent",
    items: ["nova", "card", "button"],
    files: [
      ["auth/reset-link-sent.ts", "src/components/auth/reset-link-sent.ts"]
    ]
  },
  {
    name: "reset-password",
    title: "ResetPassword",
    items: ["nova", "card", "field", "input", "button"],
    files: [["auth/reset-password.ts", "src/components/auth/reset-password.ts"]]
  },
  {
    name: "verify-email-otp",
    title: "Verify Email OTP",
    items: ["nova", "card", "input", "button"],
    files: [
      ["auth/verify-email-otp.ts", "src/components/auth/verify-email-otp.ts"]
    ]
  },
  {
    name: "verify-email-link",
    title: "Verify Email Link",
    items: ["nova", "card", "button"],
    files: [
      ["auth/verify-email-link.ts", "src/components/auth/verify-email-link.ts"]
    ]
  },
  {
    name: "password-recovery-otp",
    title: "Password Recovery OTP",
    items: ["nova", "card", "field", "input", "button"],
    files: [
      [
        "auth/password-recovery-otp.ts",
        "src/components/auth/password-recovery-otp.ts"
      ]
    ]
  },
  {
    name: "user-avatar",
    title: "UserAvatar",
    dependencies: kit,
    items: ["nova"],
    files: [["user/user-avatar.ts", "src/components/user/user-avatar.ts"]]
  },
  {
    name: "user-button",
    title: "UserButton",
    items: ["user-avatar", "user-view"],
    files: [["user/user-button.ts", "src/components/user/user-button.ts"]]
  },
  {
    name: "user-view",
    title: "UserView",
    items: ["user-avatar"],
    files: [["user/user-view.ts", "src/components/user/user-view.ts"]]
  }
]

async function writeRegistry(
  entries: readonly Item[],
  destinations: readonly (URL | string)[],
  address: (name: string) => string,
  projectImports?: typeof projectLegacyImports
) {
  await Promise.all(
    destinations.map((directory) => mkdir(directory, { recursive: true }))
  )
  for (const item of entries) {
    const files = await Promise.all(
      item.files.map(async ([path, source, legacyTarget = source]) => {
        const content = await readFile(new URL(source, example), "utf8")
        const target = projectImports ? legacyTarget : source
        return {
          path,
          type: "registry:file",
          target: `~/${target}`,
          content:
            projectImports && source.endsWith(".ts")
              ? projectImports(content, target)
              : content
        }
      })
    )
    const content = `${JSON.stringify(
      {
        $schema: "https://ui.shadcn.com/schema/registry-item.json",
        name: item.name,
        type: item.type ?? "registry:component",
        title: item.title,
        dependencies: item.dependencies,
        registryDependencies: item.items?.map(address),
        files
      },
      null,
      2
    )}\n`
    await Promise.all(
      destinations.map((directory) =>
        writeFile(
          typeof directory === "string"
            ? join(directory, `${item.name}.json`)
            : new URL(`${item.name}.json`, directory),
          content
        )
      )
    )
  }
}

const directDependencies = new Map<string, readonly string[]>([
  [
    "sign-in",
    ["nova", "card", ...primitives.map((name) => `@effectcn/${name}`)]
  ],
  ["auth-view", ["sign-in"]],
  ["auth-with-sign-up", ["auth-view", "sign-up"]],
  [
    "sign-up",
    ["nova", "card", "@effectcn/field", "@effectcn/input", "@effectcn/button"]
  ],
  ["toaster", ["nova", "@effectcn/toast"]],
  ["error-toaster", ["toaster"]]
])
const directItems = items.flatMap((item) => {
  const dependencies = directDependencies.get(item.name)
  if (!dependencies) return []
  return [
    {
      ...item,
      items: dependencies,
      files: item.name === "toaster" ? [toasterFile] : item.files
    }
  ]
})
const directAddress = (name: string) =>
  name.startsWith("@effectcn/")
    ? name
    : local === undefined && directDependencies.has(name)
      ? `https://better-auth-ui.com/r/styles/effectcn/${name}.json`
      : itemAddress(name)

if (!values.effectcn) {
  await writeRegistry(
    items,
    legacyDestinations,
    itemAddress,
    projectLegacyImports
  )
}
if (local === undefined) {
  await writeRegistry(
    directItems,
    [new URL("styles/effectcn/", docs)],
    directAddress
  )
} else if (values.effectcn) {
  const leaves = items.filter(({ name }) => name === "nova" || name === "card")
  await writeRegistry(leaves, [local], itemAddress, projectLegacyImports)
  await writeRegistry(directItems, [local], directAddress)
}
