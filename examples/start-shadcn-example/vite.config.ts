import { cloudflare } from "@cloudflare/vite-plugin"
import tailwindcss from "@tailwindcss/vite"
import { devtools } from "@tanstack/devtools-vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import { defineConfig, type ConfigEnv } from "vite"

export function localWorkerOptions({
  command,
  isPreview
}: Pick<ConfigEnv, "command" | "isPreview">): Parameters<typeof cloudflare>[0] {
  const viteEnvironment = { name: "ssr" }
  if (command !== "serve" || isPreview) return { viteEnvironment }
  // workerd resolves local values only for declared secret names. Keep the
  // declaration out of preview and deployed Worker configuration.
  return {
    viteEnvironment,
    config: {
      env: {
        DATABASE_URL: { type: "secret" },
        BETTER_AUTH_SECRET: { type: "secret" }
      }
    }
  }
}

const config = defineConfig((env) => ({
  server: {
    port: 3000
  },
  resolve: {
    tsconfigPaths: true
  },
  plugins: [
    cloudflare(localWorkerOptions(env)),
    devtools({
      eventBusConfig: {
        port: 42_070
      }
    }),
    tailwindcss(),
    tanstackStart(),
    viteReact()
  ]
}))

export default config
