import type {
  DBAdapter,
  DBTransactionAdapter,
  Where
} from "@better-auth/core/db/adapter"
import { APIError } from "better-auth/api"
import { AsyncLocalStorage } from "node:async_hooks"

type Endpoint = { path?: string | undefined; method?: string | undefined }
type Scope = { active: boolean; attempted: boolean }
type UpdateMany = Parameters<DBAdapter["updateMany"]>[0]

export const linkRecoveryCompletionProviderPath = "/reset-password"
const denied = () =>
  new APIError("BAD_REQUEST", { message: "Password recovery not confirmed" })

function constrainedSelector(where: Where[]): Where[] | undefined {
  const userId = where.find(({ field }) => field === "userId")?.value
  if (typeof userId !== "string" || userId.length === 0) return undefined
  // Pinned provider's internal updatePassword selector. Rebuild that exact
  // conjunction rather than forwarding arbitrary selector metadata.
  const tuple = [
    { field: "userId", value: userId },
    { field: "providerId", value: "credential" },
    { field: "issuer", value: "local:credential" },
    { field: "accountId", value: userId }
  ]
  if (
    where.length !== tuple.length ||
    !tuple.every(({ field, value }) =>
      where.some(
        (clause) =>
          clause.field === field &&
          clause.value === value &&
          (clause.operator === undefined || clause.operator === "eq") &&
          (clause.connector === undefined || clause.connector === "AND") &&
          (clause.mode === undefined || clause.mode === "sensitive")
      )
    )
  )
    return undefined
  return [
    ...tuple,
    { field: "password", operator: "ne", value: null },
    { field: "password", operator: "ne", value: "" }
  ]
}

/** Unmounted guard. The context reader must be trusted provider state, not request data. */
export function createFixturePasswordRecoveryLinkWriteGuard(
  currentEndpoint: () => Endpoint | undefined
) {
  const scopes = new AsyncLocalStorage<Scope>()

  async function runScoped<T>(dispatch: () => Promise<T>): Promise<T> {
    if (scopes.getStore()) throw denied()
    const scope = { active: true, attempted: false }
    try {
      return await scopes.run(scope, dispatch)
    } finally {
      // Async work spawned by dispatch can outlive its returned promise.
      scope.active = false
    }
  }

  function accountContext(model: string) {
    if (model !== "account") return undefined
    const scope = scopes.getStore()
    const endpoint = currentEndpoint()
    const isCompletion = endpoint?.path === linkRecoveryCompletionProviderPath
    return scope || isCompletion ? { scope, endpoint, isCompletion } : undefined
  }

  function rejectOtherAccountMutation<T extends { model: string }, R>(
    delegate: (input: T) => Promise<R>
  ) {
    return (input: T) =>
      accountContext(input.model) ? Promise.reject(denied()) : delegate(input)
  }

  async function guardedUpdate(
    adapter: DBTransactionAdapter,
    input: UpdateMany,
    scope: Scope
  ) {
    const where = constrainedSelector(input.where)
    const patch: unknown = input.update
    if (
      !where ||
      !patch ||
      typeof patch !== "object" ||
      Reflect.ownKeys(patch).length !== 1 ||
      !("password" in patch) ||
      !Object.hasOwn(patch, "password") ||
      typeof patch.password !== "string" ||
      patch.password.length === 0
    )
      throw denied()

    // Check the previous password's presence in the mutation, not with a read.
    const mutation = { ...input, where }
    scope.attempted = true
    let count: number
    try {
      count = await adapter.updateMany(mutation)
    } catch {
      throw denied()
    }
    if (count !== 1) throw denied()
    return count
  }

  function protect<A extends DBTransactionAdapter>(
    adapter: A,
    transaction?: DBAdapter["transaction"]
  ): A {
    return new Proxy(adapter, {
      get(target, key): unknown {
        switch (key) {
          case "create": {
            return rejectOtherAccountMutation(target.create.bind(target))
          }
          case "update": {
            return rejectOtherAccountMutation(target.update.bind(target))
          }
          case "incrementOne": {
            return rejectOtherAccountMutation(target.incrementOne.bind(target))
          }
          case "delete": {
            return rejectOtherAccountMutation(target.delete.bind(target))
          }
          case "deleteMany": {
            return rejectOtherAccountMutation(target.deleteMany.bind(target))
          }
          case "consumeOne": {
            return rejectOtherAccountMutation(target.consumeOne.bind(target))
          }
          case "updateMany": {
            return (input: UpdateMany) => {
              const context = accountContext(input.model)
              if (!context) return target.updateMany(input)
              const { scope, endpoint, isCompletion } = context
              // Neither the endpoint alone nor the dispatch scope alone grants
              // authority. A second write cannot use the same scope.
              if (
                !isCompletion ||
                endpoint?.method !== "POST" ||
                !scope?.active ||
                scope.attempted
              )
                return Promise.reject(denied())
              return guardedUpdate(target, input, scope)
            }
          }
          case "transaction": {
            if (transaction) return transaction
            break
          }
          default: {
            break
          }
        }
        const value: unknown = Reflect.get(target, key)
        return typeof value === "function" ? value.bind(target) : value
      }
    })
  }

  function wrapAdapter(adapter: DBAdapter): DBAdapter {
    return protect(adapter, (run) =>
      adapter.transaction((trx) => run(protect(trx)))
    )
  }

  return {
    runScoped,
    wrapAdapter,
    hasActiveScope: () => scopes.getStore()?.active === true
  }
}
