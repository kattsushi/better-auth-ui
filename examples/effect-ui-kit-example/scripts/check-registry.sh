#!/usr/bin/env bash
set -euo pipefail

app=$(cd -- "$(dirname -- "$0")/.." && pwd)
root=$(cd -- "$app/../.." && pwd)
consumer=$(mktemp -d)
trap 'rm -rf -- "$consumer"' EXIT

(cd "$root/packages/core" && bun --no-env-file pm pack --ignore-scripts --filename "$consumer/core.tgz" --quiet)
(cd "$root/packages/effect-ui" && bun --no-env-file pm pack --ignore-scripts --filename "$consumer/sdk.tgz" --quiet)
mkdir -p "$consumer/src"
printf '%s\n' '{"name":"effect-ui-registry-check","private":true,"type":"module","dependencies":{"@better-auth-ui/core":"file:./core.tgz","@better-auth-ui/effect-ui":"file:./sdk.tgz"},"overrides":{"@better-auth-ui/core":"file:./core.tgz"}}' > "$consumer/package.json"
printf '%s\n' '{"compilerOptions":{"module":"ESNext","moduleResolution":"Bundler","target":"ESNext","strict":true,"exactOptionalPropertyTypes":true,"skipLibCheck":true,"paths":{"@/*":["./src/*"]}}}' > "$consumer/tsconfig.json"
printf '%s\n' '{"$schema":"https://ui.shadcn.com/schema.json","style":"radix-nova","rsc":false,"tsx":true,"tailwind":{"config":"","css":"src/styles.css","baseColor":"neutral","cssVariables":true},"aliases":{"components":"@/components","ui":"@/components/ui","utils":"@/lib/utils","lib":"@/lib","hooks":"@/hooks"}}' > "$consumer/components.json"
printf '@import "tailwindcss";\n' > "$consumer/src/styles.css"
(cd "$consumer" && bun --no-env-file install --ignore-scripts)

item=${1:-"$root/apps/docs/public/r/effect-ui-kit/sign-in.json"}
(cd "$app" && bun --no-env-file x --no-install shadcn add "$item" --cwd "$consumer" --yes)
component="$consumer/src/components/auth/sign-in.ts"
style="$consumer/src/components/auth/sign-in.css"
sdk="$consumer/node_modules/@better-auth-ui/effect-ui/src/index.ts"
cmp "$app/src/sign-in.ts" "$component"
cmp "$app/src/sign-in.css" "$style"
cp "$sdk" "$consumer/sdk-before.ts"
printf '\nexport const locallyEdited = true\n' >> "$component"
printf '\n[data-slot="card"] { outline: 2px solid currentColor; }\n' >> "$style"
cmp "$consumer/sdk-before.ts" "$sdk"
rm -- "$consumer/sdk-before.ts"
printf '%s\n' '<!doctype html><html lang="en"><title>Installed Sign In check</title><main id="app"></main><script type="module" src="/src/main.ts"></script></html>' > "$consumer/index.html"
printf '%s\n' 'declare module "*.css" {}' > "$consumer/src/assets.d.ts"
tee "$consumer/src/main.ts" > /dev/null <<'TS'
import { SignInEmail } from "@better-auth-ui/effect-ui"
import { BrowserHost } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import { locallyEdited, SignIn } from "./components/auth/sign-in"
import "./components/auth/sign-in.css"

const host = document.getElementById("app")
if (!host) throw new Error("Missing registry test host")
host.dataset["edited"] = String(locallyEdited)
const fixture = SignInEmail.toLayer(() => Effect.succeed({ _tag: "Rejected", reason: "credentials" }))
Effect.runFork(Layer.launch(BrowserHost.mount(SignIn, {}, host).pipe(Layer.provide(fixture))))
TS
(cd "$consumer" && "$root/node_modules/.bin/tsc" --noEmit && bun --no-env-file install --frozen-lockfile --ignore-scripts)
node "$app/scripts/check-installed.ts" "$consumer"
printf '%s\n' 'Installed canonical component and stylesheet; both remain editable independently of the SDK.'
