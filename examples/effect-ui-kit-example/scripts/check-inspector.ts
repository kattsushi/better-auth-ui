import assert from "node:assert/strict"
import { chromium } from "playwright"

const endpoint = "http://127.0.0.1:4781/mcp"
const headers = new Headers({
  "content-type": "application/json",
  accept: "application/json, text/event-stream"
})
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}
function record(value: unknown): Record<string, unknown> {
  assert.ok(isRecord(value), "expected MCP object")
  return value
}
function rows(value: unknown) {
  const result = record(value)["result"]
  assert.ok(Array.isArray(result), "expected MCP result rows")
  return result.map((entry: unknown) => record(entry))
}
let id = 0
async function rpc(method: string, params: object) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method, params }),
    signal: AbortSignal.timeout(4000)
  })
  assert.ok(response.ok, `${method}: HTTP ${String(response.status)}`)
  const value: unknown = await response.json()
  const frame = record(value)
  assert.ok(frame["error"] === undefined, "MCP request failed")
  return [record(frame["result"]), response.headers] as const
}

const [hello, transport] = await rpc("initialize", {
  protocolVersion: "2025-03-26",
  capabilities: {},
  clientInfo: { name: "effect-ui-kit-example-check", version: "1" }
})
const binding = transport.get("mcp-session-id")
const version = hello["protocolVersion"]
assert.ok(binding && typeof version === "string")
headers.set("mcp-session-id", binding)
headers.set("mcp-protocol-version", version)

async function call(name: string, args: object = {}): Promise<unknown> {
  const [frame] = await rpc("tools/call", { name, arguments: args })
  const content = frame["content"]
  assert.ok(Array.isArray(content))
  const text = record(content[0])["text"]
  assert.ok(typeof text === "string")
  if (frame["isError"] === true) return text
  const parsed: unknown = JSON.parse(text)
  return parsed
}

const browser = await chromium.launch(
  process.env["CHROMIUM_PATH"]
    ? { executablePath: process.env["CHROMIUM_PATH"] }
    : {}
)
try {
  const existingSessions = new Set(
    rows(await call("list_sessions")).map((row) => row["session"])
  )
  const page = await browser.newPage()
  const connected = page.waitForEvent("websocket", {
    predicate: (socket) => socket.url().startsWith("ws://127.0.0.1:4781/"),
    timeout: 10_000
  })
  await page.goto("http://127.0.0.1:3100/auth/sign-in")
  await connected
  await page
    .frameLocator("iframe")
    .getByRole("button", { name: "Open the Effect UI inspector" })
    .waitFor({ timeout: 5000 })
  const email = "synthetic@example.test"
  const password = "wrong-synthetic-password"
  await page.getByLabel("Email", { exact: true }).fill(email)
  await page.getByLabel("Password", { exact: true }).fill(password)
  const browsers = rows(await call("list_sessions")).filter(
    (row) =>
      row["connected"] === true &&
      row["host"] === "browser" &&
      !existingSessions.has(row["session"])
  )
  assert.equal(browsers.length, 1)
  const session = browsers[0]?.["session"]
  assert.ok(typeof session === "string")
  const selected = rows(await call("list_instances", { session })).find(
    (row) => row["name"] === "SignIn" || row["component"] === "SignIn"
  )
  assert.ok(selected, "SignIn instance not found")
  const instance = selected["instance"] ?? selected["id"]
  assert.ok(typeof instance === "number")
  const dispatch = await call("dispatch", {
    session,
    instance,
    messages: [null]
  })
  assert.ok(typeof dispatch === "string")
  assert.match(dispatch, /^Dispatch is off\./u)

  const state = () =>
    call("get_state", { session, instance, path: ["model", "status"] })
  const ready = await state()
  const gate = Promise.withResolvers<undefined>()
  const requestStarted = Promise.withResolvers<undefined>()
  await page.route("**/api/auth/sign-in/email", async (route) => {
    requestStarted.resolve(undefined)
    await gate.promise
    await route.continue()
  })
  const submit = page.getByRole("button", { name: "Sign In" })
  await submit.click()
  await requestStarted.promise
  assert.equal(await submit.isDisabled(), true)
  const pending = await state()
  const response = page.waitForResponse((value) =>
    value.url().endsWith("/api/auth/sign-in/email")
  )
  gate.resolve(undefined)
  assert.equal((await response).status(), 401)
  await page.getByRole("alert").getByText("Invalid email or password").waitFor()
  const after = await state()
  const entries = await call("list_entries", {
    session,
    instance,
    filter: "all",
    limit: 30
  })
  const wire = JSON.stringify({ ready, pending, after, entries })
  for (const value of [email, password, "set-cookie"])
    assert.equal(wire.includes(value), false)
  assert.ok(
    JSON.stringify(ready).includes("idle"),
    "expected idle before submit"
  )
  assert.ok(
    JSON.stringify(pending).includes("pending"),
    "expected pending during POST"
  )
  assert.ok(
    JSON.stringify(after).includes("idle"),
    "expected idle after rejection"
  )
  for (const token of ["Submitted", "Rejected", "auth/SignInEmail"])
    assert.ok(wire.includes(token), `missing ${token}`)
  console.info(
    JSON.stringify({
      session,
      instance,
      dispatchEnabled: false,
      modelStates: ["idle", "pending", "idle"],
      events: ["Submitted", "auth/SignInEmail", "Rejected"],
      browser: {
        disabledWhilePending: true,
        response: 401,
        errorVisible: true
      },
      credentialsInTrace: false
    })
  )
} finally {
  await browser.close()
}
