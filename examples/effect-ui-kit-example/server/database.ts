import { neon } from "@neondatabase/serverless"
import { getTableColumns } from "drizzle-orm"
import { drizzle } from "drizzle-orm/neon-http"
import { boolean, pgTable, text, timestamp } from "drizzle-orm/pg-core"
import { drizzleAdapter } from "better-auth/adapters/drizzle"

const dates = () => ({
  createdAt: timestamp("created_at").notNull(),
  updatedAt: timestamp("updated_at").notNull()
})

const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull(),
  name: text("name").notNull(),
  emailVerified: boolean("email_verified").notNull(),
  image: text("image"),
  ...dates()
})

const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  token: text("token").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  ...dates()
})

const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  issuer: text("issuer").notNull(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  password: text("password"),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  scope: text("scope"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  ...dates()
})

const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  ...dates()
})

const schema = { users, sessions, accounts, verifications }

export function verifyNeonTarget(env: NodeJS.ProcessEnv) {
  const url = URL.parse(env["DATABASE_URL"] ?? "")
  const approvedHost = env["NEON_APPROVED_HOST"]
  const approvedDatabase = env["NEON_APPROVED_DATABASE"]
  if (
    !url ||
    !approvedHost ||
    !approvedDatabase ||
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== approvedHost ||
    !url.hostname.endsWith(".neon.tech") ||
    url.pathname !== `/${encodeURIComponent(approvedDatabase)}`
  ) {
    throw new Error(
      "DATABASE_URL does not match the explicitly approved Neon host and database."
    )
  }
  return url.href
}

export async function openNeon(env: NodeJS.ProcessEnv) {
  const connection = verifyNeonTarget(env)
  const sql = neon(connection)
  let columns: { table_name: string; column_name: string }[]
  try {
    columns = (
      await sql`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = current_schema()
        AND table_name IN ('users', 'sessions', 'accounts', 'verifications')
    `
    ).map((row) => ({
      table_name: String(row["table_name"]),
      column_name: String(row["column_name"])
    }))
  } catch {
    throw new Error(
      "Unable to inspect the approved Neon schema; check connectivity and the role's read permissions."
    )
  }
  const found = new Set(
    columns.map(({ table_name, column_name }) => `${table_name}.${column_name}`)
  )
  const missing = Object.entries(schema).flatMap(([name, table]) =>
    Object.values<{ name: string }>(getTableColumns(table))
      .map((column) => `${name}.${column.name}`)
      .filter((column) => !found.has(column))
  )
  if (missing.length > 0)
    throw new Error(`Missing Neon schema columns: ${missing.join(", ")}`)
  return drizzleAdapter(drizzle(sql), {
    provider: "pg",
    schema,
    usePlural: true
  })
}
