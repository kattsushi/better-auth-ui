import assert from "node:assert/strict"
import { spawnSync } from "node:child_process"
import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const builder = fileURLToPath(new URL("./build-registry.ts", import.meta.url))

await test("Auth installs Sign In and its Nova foundation without duplicate files", async () => {
  const output = await mkdtemp(join(tmpdir(), "effect-ui-registry-test-"))
  try {
    const result = spawnSync(process.execPath, [builder, "--local", output], {
      encoding: "utf8"
    })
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
    const targets = new Set<string>()
    for (const name of [
      "auth-view",
      "sign-in",
      "nova",
      "card",
      "button",
      "field",
      "input",
      "checkbox",
      "separator",
      "cn"
    ]) {
      for (const { path, target, content } of (await read(name)).files) {
        assert.ok(target.startsWith("~/src/"), target)
        assert.ok(!targets.has(target), `Duplicate install target: ${target}`)
        targets.add(target)
        assert.equal(
          content,
          await readFile(
            new URL(`../registry/${path}`, import.meta.url),
            "utf8"
          )
        )
        assert.equal(
          content,
          await readFile(
            new URL(`../${target.slice(2)}`, import.meta.url),
            "utf8"
          )
        )
      }
    }
    assert.equal(targets.size, 12)
  } finally {
    await rm(output, { recursive: true })
  }
})
