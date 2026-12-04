import assert from "node:assert/strict"
import { spawnSync, type SpawnSyncReturns } from "node:child_process"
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

type Item = {
  dependencies?: string[]
  registryDependencies?: string[]
  files: { path: string; target: string; content: string }[]
}

const readItem = async (directory: string, name: string): Promise<Item> =>
  JSON.parse(await readFile(join(directory, `${name}.json`), "utf8")) as Item

async function withRegistryFixture(
  check: (fixture: {
    scratch: string
    example: string
    run: (...args: string[]) => void
    invoke: (...args: string[]) => SpawnSyncReturns<string>
  }) => Promise<void>
) {
  const scratch = await mkdtemp(join(tmpdir(), "effect-ui-registry-test-"))
  const example = join(scratch, "examples", "effectcn-example")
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
    const invoke = (...args: string[]) =>
      spawnSync(process.execPath, [isolatedBuilder, ...args], {
        encoding: "utf8"
      })
    await check({
      scratch,
      example,
      invoke,
      run: (...args) => {
        const result = invoke(...args)
        assert.equal(result.status, 0, result.stderr)
        assert.equal(result.stderr, "")
        assert.equal(result.stdout, "")
      }
    })
  } finally {
    await rm(scratch, { recursive: true })
  }
}

await test("Auth and standalone items build from src alone with exact dependencies and unique targets", async () => {
  await withRegistryFixture(async ({ scratch, example, run }) => {
    const output = join(scratch, "payloads")
    run("--local", output)
    const read = (name: string) => readItem(output, name)
    for (const name of [
      "sign-in",
      "button",
      "field",
      "input",
      "checkbox",
      "separator",
      "toaster"
    ]) {
      const { dependencies = [] } = await read(name)
      assert.deepEqual(
        dependencies.filter((dependency) =>
          /^(?:effect|@effect\/ui(?:-kit)?)@/u.test(dependency)
        ),
        ["effect@4.2.0"],
        name
      )
    }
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
      [
        ["auth/sign-up.ts", "~/src/components/auth/sign-up.ts"],
        [
          "auth/password-strength-meter.ts",
          "~/src/components/auth/password-strength-meter.ts"
        ]
      ]
    )
    const authWithSignUp = await read("auth-with-sign-up")
    assert.deepEqual(
      authWithSignUp.registryDependencies,
      ["auth-view", "sign-up"].map((name) => join(output, `${name}.json`))
    )
    assert.deepEqual(
      authWithSignUp.files.map(({ path, target }) => [path, target]),
      [
        [
          "auth/auth-with-sign-up.ts",
          "~/src/components/auth/auth-with-sign-up.ts"
        ]
      ]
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
      "auth-with-sign-up",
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
    assert.equal(targets.size, 29)
  })
})

const directFiles = {
  "auth-view": [["auth/auth.ts", "src/components/auth/auth.ts"]],
  "auth-with-sign-up": [
    ["auth/auth-with-sign-up.ts", "src/components/auth/auth-with-sign-up.ts"]
  ],
  "sign-up": [
    ["auth/sign-up.ts", "src/components/auth/sign-up.ts"],
    [
      "auth/password-strength-meter.ts",
      "src/components/auth/password-strength-meter.ts"
    ]
  ],
  "sign-in": [
    ["auth/sign-in.ts", "src/components/auth/sign-in.ts"],
    ["auth/sign-in.css", "src/components/auth/sign-in.css"]
  ],
  "error-toaster": [
    ["auth/error-toaster.ts", "src/components/auth/error-toaster.ts"]
  ],
  toaster: [["ui/toaster.ts", "src/components/ui/toaster.ts"]]
} as const

async function assertDirectRegistry(
  example: string,
  directory: string,
  directAddress: (name: string) => string,
  leafAddress: (name: string) => string
) {
  const dependencies = {
    "auth-view": [directAddress("sign-in")],
    "auth-with-sign-up": [directAddress("auth-view"), directAddress("sign-up")],
    "sign-up": [
      leafAddress("nova"),
      leafAddress("card"),
      "@effectcn/field",
      "@effectcn/input",
      "@effectcn/button"
    ],
    "sign-in": [
      leafAddress("nova"),
      leafAddress("card"),
      "@effectcn/button",
      "@effectcn/field",
      "@effectcn/input",
      "@effectcn/checkbox",
      "@effectcn/separator"
    ],
    "error-toaster": [directAddress("toaster")],
    toaster: [leafAddress("nova"), "@effectcn/toast"]
  }
  for (const name of Object.keys(directFiles) as (keyof typeof directFiles)[]) {
    const item = await readItem(directory, name)
    assert.deepEqual(item.registryDependencies, dependencies[name])
    assert.deepEqual(
      item.files,
      await Promise.all(
        directFiles[name].map(async ([path, source]) => ({
          path,
          type: "registry:file",
          target: `~/${source}`,
          content: await readFile(join(example, source), "utf8")
        }))
      )
    )
  }
}

await test("the hosted EffectCN graph is additive and uses unprojected app sources", async () => {
  await withRegistryFixture(async ({ scratch, example, run }) => {
    run()
    const root = join(scratch, "apps/docs/public/r")
    const directory = join(root, "styles/effectcn")
    assert.deepEqual((await readdir(root)).sort(), ["effect-ui-kit", "styles"])
    assert.deepEqual((await readdir(join(root, "styles"))).sort(), [
      "effect-ui-kit",
      "effectcn"
    ])
    assert.deepEqual(
      (await readdir(directory)).sort(),
      Object.keys(directFiles)
        .map((name) => `${name}.json`)
        .sort()
    )
    await assertDirectRegistry(
      example,
      directory,
      (name) => `https://better-auth-ui.com/r/styles/effectcn/${name}.json`,
      (name) => `https://better-auth-ui.com/r/effect-ui-kit/${name}.json`
    )
    const legacy = join(root, "effect-ui-kit")
    const legacyStyle = join(root, "styles/effect-ui-kit")
    const names = (await readdir(legacy)).sort()
    assert.equal(names.length, 25)
    assert.deepEqual((await readdir(legacyStyle)).sort(), names)
    for (const name of names) {
      assert.deepEqual(
        await readFile(join(legacyStyle, name)),
        await readFile(join(legacy, name))
      )
    }
    for (const name of ["nova", "card"]) {
      assert.equal(
        (await readItem(legacy, name)).registryDependencies,
        undefined
      )
    }
  })
})

await test("local EffectCN generation includes only direct items and reusable local leaves", async () => {
  await withRegistryFixture(async ({ scratch, example, run }) => {
    const output = join(scratch, "direct")
    const legacy = join(scratch, "legacy")
    run("--local", output, "--effectcn")
    run("--local", legacy)
    assert.deepEqual((await readdir(scratch)).sort(), [
      "direct",
      "examples",
      "legacy"
    ])
    assert.deepEqual(
      (await readdir(output)).sort(),
      [...Object.keys(directFiles), "nova", "card"]
        .map((name) => `${name}.json`)
        .sort()
    )
    const address = (name: string) => join(output, `${name}.json`)
    await assertDirectRegistry(example, output, address, address)
    for (const name of ["nova", "card"]) {
      assert.deepEqual(
        await readFile(address(name)),
        await readFile(join(legacy, `${name}.json`))
      )
    }
  })
})

await test("the EffectCN local opt-in requires a local destination", async () => {
  await withRegistryFixture(async ({ scratch, invoke }) => {
    const result = invoke("--effectcn")
    assert.equal(result.status, 1)
    assert.equal(result.stdout, "")
    assert.match(result.stderr, /^Error: --effectcn requires --local$/mu)
    assert.deepEqual(await readdir(scratch), ["examples"])
  })
})
