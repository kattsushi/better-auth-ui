import { mkdir, readFile, writeFile } from "node:fs/promises"

const source = new URL("../src/", import.meta.url)
const output = new URL(
  "../../../apps/docs/public/r/effect-ui-kit/",
  import.meta.url
)
const paths = ["sign-in.ts", "sign-in.css"] as const
const files = await Promise.all(
  paths.map(async (path) => ({
    path,
    type: "registry:file",
    target: `~/src/components/auth/${path}`,
    content: await readFile(new URL(path, source), "utf8")
  }))
)

await mkdir(output, { recursive: true })
await writeFile(
  new URL("sign-in.json", output),
  `${JSON.stringify(
    {
      $schema: "https://ui.shadcn.com/schema/registry-item.json",
      name: "sign-in",
      type: "registry:component",
      title: "Sign In",
      description: "An editable email/password form for Effect UI Kit.",
      dependencies: [
        "effect@4.1.6",
        "@effect/ui@https://pkg.pr.new/Effect-TS/ui/@effect/ui@9d672ab",
        "@effect/ui-kit@https://pkg.pr.new/Effect-TS/ui/@effect/ui-kit@9d672ab"
      ],
      files
    },
    null,
    2
  )}\n`
)
