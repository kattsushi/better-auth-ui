import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import {
  copyFile,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm
} from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const builder = fileURLToPath(new URL("./build-registry.ts", import.meta.url))

await test("Auth and standalone items build from src alone with exact dependencies and unique targets", async () => {
  const scratch = await mkdtemp(join(tmpdir(), "effect-ui-registry-test-"))
  const example = join(scratch, "example")
  const output = join(scratch, "payloads")
  try {
    await mkdir(join(example, "scripts"), { recursive: true })
    const isolatedBuilder = join(example, "scripts", "build-registry.ts")
    await Promise.all([
      copyFile(builder, isolatedBuilder),
      cp(
        new URL("../src/components/", import.meta.url),
        join(example, "src/components"),
        { recursive: true }
      ),
      cp(new URL("../src/ui/", import.meta.url), join(example, "src/ui"), {
        recursive: true
      }),
      cp(new URL("../src/lib/", import.meta.url), join(example, "src/lib"), {
        recursive: true
      }),
      cp(
        new URL("../src/styles/registry/", import.meta.url),
        join(example, "src/styles/registry"),
        { recursive: true }
      )
    ])
    const result = spawnSync(
      process.execPath,
      [isolatedBuilder, "--local", output],
      {
        encoding: "utf8"
      }
    )
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stderr, "")
    assert.equal(result.stdout, "")
    type Item = {
      registryDependencies?: string[]
      files: { path: string; target: string; content: string }[]
    }
    const read = async (name: string): Promise<Item> =>
      JSON.parse(await readFile(join(output, `${name}.json`), "utf8")) as Item
    assert.deepEqual((await read("auth-view")).registryDependencies, [
      join(output, "sign-in.json")
    ])
    assert.deepEqual(
      (await read("auth-view")).files.map(({ target }) => target),
      ["~/src/components/auth/auth.ts"]
    )
    assert.deepEqual(
      (await read("sign-in")).registryDependencies,
      ["nova", "card", "button", "field", "input", "checkbox", "separator"].map(
        (name) => join(output, `${name}.json`)
      )
    )
    assert.deepEqual(
      (await read("nova")).files.map(({ target }) => target),
      ["~/src/styles/registry/tokens.css", "~/src/styles/registry/nova.css"]
    )
    assert.deepEqual(
      (await read("card")).files.map(({ target }) => target),
      ["~/src/components/ui/card.ts"]
    )
    for (const name of ["button", "field", "input", "checkbox", "separator"]) {
      const item = await read(name)
      assert.deepEqual(item.registryDependencies, [join(output, "cn.json")])
      assert.deepEqual(
        item.files.map(({ target }) => target),
        [`~/src/components/ui/${name}.ts`]
      )
    }
    assert.deepEqual(
      (await read("cn")).files.map(({ target }) => target),
      ["~/src/components/lib/cn.ts"]
    )
    const toaster = await read("toaster")
    assert.deepEqual(toaster.registryDependencies, [
      join(output, "nova.json"),
      join(output, "cn.json")
    ])
    assert.deepEqual(
      toaster.files.map(({ path, target }) => [path, target]),
      [
        ["ui/toaster.ts", "~/src/components/ui/toaster.ts"],
        ["ui/toast-visual.ts", "~/src/components/ui/toast-visual.ts"]
      ]
    )
    const errorToaster = await read("error-toaster")
    assert.deepEqual(errorToaster.registryDependencies, [
      join(output, "toaster.json")
    ])
    assert.deepEqual(
      errorToaster.files.map(({ path, target }) => [path, target]),
      [["auth/error-toaster.ts", "~/src/components/auth/error-toaster.ts"]]
    )
    const signOut = await read("sign-out")
    assert.equal(signOut.registryDependencies, undefined)
    assert.deepEqual(
      signOut.files.map(({ path, target }) => [path, target]),
      [["auth/sign-out.ts", "~/src/components/auth/sign-out.ts"]]
    )
    const authRedirect = await read("auth-redirect")
    assert.equal(authRedirect.registryDependencies, undefined)
    assert.deepEqual(
      authRedirect.files.map(({ path, target }) => [path, target]),
      [["auth/auth-redirect.ts", "~/src/components/auth/auth-redirect.ts"]]
    )
    const signUp = await read("sign-up")
    assert.deepEqual(
      signUp.registryDependencies,
      ["nova", "card", "field", "input", "button"].map((name) =>
        join(output, `${name}.json`)
      )
    )
    assert.deepEqual(
      signUp.files.map(({ path, target }) => [path, target]),
      [["auth/sign-up.ts", "~/src/components/auth/sign-up.ts"]]
    )
    const verifyEmailOtp = await read("verify-email-otp")
    assert.deepEqual(
      verifyEmailOtp.registryDependencies,
      ["nova", "card", "input", "button"].map((name) =>
        join(output, `${name}.json`)
      )
    )
    assert.deepEqual(
      verifyEmailOtp.files.map(({ path, target }) => [path, target]),
      [
        [
          "auth/verify-email-otp.ts",
          "~/src/components/auth/verify-email-otp.ts"
        ]
      ]
    )
    const verifyEmailLink = await read("verify-email-link")
    assert.deepEqual(
      verifyEmailLink.registryDependencies,
      ["nova", "card", "button"].map((name) => join(output, `${name}.json`))
    )
    assert.deepEqual(
      verifyEmailLink.files.map(({ path, target }) => [path, target]),
      [
        [
          "auth/verify-email-link.ts",
          "~/src/components/auth/verify-email-link.ts"
        ]
      ]
    )
    const recoveryOtp = await read("password-recovery-otp")
    assert.deepEqual(
      recoveryOtp.registryDependencies,
      ["nova", "card", "field", "input", "button"].map((name) =>
        join(output, `${name}.json`)
      )
    )
    assert.deepEqual(
      recoveryOtp.files.map(({ path, target }) => [path, target]),
      [
        [
          "auth/password-recovery-otp.ts",
          "~/src/components/auth/password-recovery-otp.ts"
        ]
      ]
    )
    const recoveryByLink = [
      [
        "forgot-password",
        ["nova", "card", "field", "input", "button", "reset-link-sent"]
      ],
      ["reset-link-sent", ["nova", "card", "button"]],
      ["reset-password", ["nova", "card", "field", "input", "button"]]
    ] as const
    for (const [name, dependencies] of recoveryByLink) {
      const item = await read(name)
      assert.deepEqual(
        item.registryDependencies,
        dependencies.map((dependency) => join(output, `${dependency}.json`))
      )
      assert.deepEqual(
        item.files.map(({ path, target }) => [path, target]),
        [[`auth/${name}.ts`, `~/src/components/auth/${name}.ts`]]
      )
    }
    const userItems = [
      ["user-avatar", ["nova"]],
      ["user-button", ["user-avatar", "user-view"]],
      ["user-view", ["user-avatar"]]
    ] as const
    for (const [name, dependencies] of userItems) {
      const item = await read(name)
      assert.deepEqual(
        item.registryDependencies,
        dependencies.map((dependency) => join(output, `${dependency}.json`))
      )
      assert.deepEqual(
        item.files.map(({ path, target }) => [path, target]),
        [[`user/${name}.ts`, `~/src/components/user/${name}.ts`]]
      )
    }
    const names = [
      ...userItems.map(([name]) => name),
      ...recoveryByLink.map(([name]) => name),
      "password-recovery-otp",
      "verify-email-link",
      "verify-email-otp",
      "sign-up",
      "auth-redirect",
      "sign-out",
      "auth-view",
      "sign-in",
      "error-toaster",
      "toaster",
      "nova",
      "card",
      "button",
      "field",
      "input",
      "checkbox",
      "separator",
      "cn"
    ]
    assert.deepEqual(
      (await readdir(output)).sort(),
      names.map((name) => `${name}.json`).sort()
    )
    const sourcePaths = new Map([
      ...["button", "field", "input", "checkbox", "separator"].map(
        (name) => [`src/components/ui/${name}.ts`, `src/ui/${name}.ts`] as const
      ),
      ["src/components/ui/toast-visual.ts", "src/ui/toast.ts"],
      ["src/components/lib/cn.ts", "src/lib/cn.ts"]
    ])
    const projectSource = (content: string) =>
      content
        .replaceAll(/\bfrom "#ui\/toast"/gu, 'from "./toast-visual"')
        .replaceAll(/\bfrom "#((?:ui|lib)\/[\w/-]+)"/gu, 'from "../$1"')
    const targets = new Set<string>()
    for (const name of names) {
      for (const { target, content } of (await read(name)).files) {
        assert.ok(target.startsWith("~/src/"), target)
        assert.ok(!targets.has(target), `Duplicate install target: ${target}`)
        targets.add(target)
        const destination = target.slice(2)
        assert.equal(
          content,
          projectSource(
            await readFile(
              join(example, sourcePaths.get(destination) ?? destination),
              "utf8"
            )
          )
        )
      }
    }
    assert.equal(targets.size, 27)
  } finally {
    await rm(scratch, { recursive: true })
  }
})
