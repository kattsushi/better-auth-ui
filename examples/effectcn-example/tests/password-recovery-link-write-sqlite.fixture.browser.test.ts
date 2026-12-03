import type { DBAdapter } from "@better-auth/core/db/adapter"
import { APIError } from "better-auth/api"
import { getAdapter } from "better-auth/db/adapter"
import { getMigrations } from "better-auth/db/migration"
import { username } from "better-auth/plugins/username"
import { DatabaseSync } from "node:sqlite"
import { expect, test } from "vitest"
import { createFixturePasswordRecoveryLinkWriteGuard } from "../server/fixture-password-recovery-link-write-guard"

const issuer = "local:credential"
const providerId = "credential"

async function withMigratedAdapter(
  run: (sqlite: DatabaseSync, adapter: DBAdapter) => Promise<void>
) {
  const sqlite = new DatabaseSync(":memory:")
  const options = {
    database: sqlite,
    logger: { disabled: true },
    plugins: [username()]
  }
  try {
    const { runMigrations } = await getMigrations(options)
    await runMigrations()
    await run(sqlite, await getAdapter(options))
  } finally {
    sqlite.close()
  }
}

async function createUser(adapter: DBAdapter, name: string) {
  const { id }: { id: unknown } = await adapter.create({
    model: "user",
    data: { name, email: `${name}@example.test`, emailVerified: false }
  })
  if (typeof id !== "string") throw new TypeError("Missing synthetic user ID")
  return id
}

function account(userId: string, password: string | null, accountId = userId) {
  const timestamp = new Date("2026-01-01T00:00:00.000Z")
  return {
    userId,
    issuer,
    accountId,
    providerId,
    password,
    createdAt: timestamp,
    updatedAt: timestamp
  }
}

function totalChanges(sqlite: DatabaseSync) {
  const count = sqlite.prepare("SELECT total_changes() AS count").get()?.[
    "count"
  ]
  if (typeof count !== "number")
    throw new TypeError("Missing SQLite write count")
  return count
}

async function expectDenied(operation: Promise<number>) {
  const error: unknown = await operation.then(
    () => undefined,
    (cause: unknown) => cause
  )
  expect(error instanceof APIError).toBe(true)
  if (!(error instanceof APIError)) return
  expect(error.statusCode).toBe(400)
  expect(error.body?.message).toBe("Password recovery not confirmed")
  expect(error.cause).toBeUndefined()
}

test("the installed schema enforces uniqueness of issuer and accountId", async () => {
  await withMigratedAdapter(async (sqlite, adapter) => {
    // Inspect the applied constraint, not the provider's planned schema.
    const index = sqlite
      .prepare(`
      SELECT 1 AS found FROM pragma_index_list('account') AS indexes
      WHERE indexes.[unique] = 1 AND indexes.partial = 0 AND (
        SELECT group_concat(name, ',') FROM (
          SELECT name FROM pragma_index_info(indexes.name) ORDER BY seqno
        )
      ) = 'issuer,accountId'
    `)
      .get()
    expect(index?.["found"]).toBe(1)
    const first = await createUser(adapter, "first")
    const second = await createUser(adapter, "second")
    await adapter.create({ model: "account", data: account(first, null) })
    const changes = totalChanges(sqlite)
    const uniqueViolation = await adapter
      .create({ model: "account", data: account(second, null, first) })
      .then(
        () => false,
        (error: unknown) =>
          error instanceof Error && "errcode" in error && error.errcode === 2067 // SQLITE_CONSTRAINT_UNIQUE
      )
    expect(uniqueViolation).toBe(true)
    expect(totalChanges(sqlite)).toBe(changes)
  })
})

type SelectorField = "userId" | "providerId" | "issuer" | "accountId"

type Case = {
  state: string
  password: string | null | undefined
  allowed: boolean
  differentField?: SelectorField
}

const cases: Case[] = [
  {
    state: "existing nonempty password",
    password: "synthetic-old-value",
    allowed: true
  },
  { state: "absent credential", password: undefined, allowed: false },
  { state: "null password", password: null, allowed: false },
  { state: "empty password", password: "", allowed: false },
  ...(["userId", "providerId", "issuer", "accountId"] as const).map(
    (differentField) => ({
      state: `one differing ${differentField}`,
      password: "synthetic-old-value",
      allowed: false,
      differentField
    })
  )
]

for (const mode of ["root", "transaction"] as const) {
  test.each(cases)(
    `${mode}: guarded write with $state`,
    async ({ password, allowed, differentField }) => {
      await withMigratedAdapter(async (sqlite, adapter) => {
        const userId = await createUser(adapter, "target")
        const neighbor = await createUser(adapter, "neighbor")
        if (password !== undefined) {
          const data = account(userId, password)
          if (differentField) {
            const alternatives = {
              userId: neighbor,
              providerId: "fixture-provider",
              issuer: "fixture:alternate",
              accountId: "fixture-alternate-account"
            }
            data[differentField] = alternatives[differentField]
          }
          await adapter.create({ model: "account", data })
        }
        await adapter.create({
          model: "account",
          data: account(neighbor, "synthetic-neighbor")
        })
        const guard = createFixturePasswordRecoveryLinkWriteGuard(() => ({
          path: "/reset-password",
          method: "POST"
        }))
        const protectedAdapter = guard.wrapAdapter(adapter)
        const assertWrite = async (active: Pick<DBAdapter, "updateMany">) => {
          expect(sqlite.isTransaction).toBe(mode === "transaction")
          const update = () =>
            active.updateMany({
              model: "account",
              where: [
                { field: "userId", value: userId },
                { field: "providerId", value: providerId },
                { field: "issuer", value: issuer },
                { field: "accountId", value: userId }
              ],
              update: { password: "synthetic-new-value" }
            })
          const changes = totalChanges(sqlite)
          await expectDenied(update())
          expect(totalChanges(sqlite)).toBe(changes)
          await guard.runScoped(async () => {
            if (allowed) expect(await update()).toBe(1)
            else await expectDenied(update())
          })
          expect(totalChanges(sqlite)).toBe(changes + (allowed ? 1 : 0))
        }
        expect(sqlite.isTransaction).toBe(false)
        if (mode === "transaction")
          await protectedAdapter.transaction(assertWrite)
        else await assertWrite(protectedAdapter)
        expect(sqlite.isTransaction).toBe(false)
      })
    }
  )
}
