# Effect UI email/password Sign In
Base: official checkout `main` / `origin/main` at `5767ba55`; one local branch `feat/effect-ui-sign-in`; no publication. Delivery: ask-on-risk; >400 authored lines forecast across independently reviewable local units.
Verification: Bun/Nx, Effect UI Vitest, real shadcn CLI, Playwright Chromium; Neon only with explicit target and synthetic-account approval.

## Specs

- S1: “Trabajá desde el main oficial de este checkout, con su propio ODD y el proyecto Engram `better-auth-ui-effect-ui`. No reanudes la sesión anterior. Trabajá en una sola línea, en el ejemplo real, sin worktrees, demos paralelas ni otros flujos en simultáneo. No publiques nada.”
- S2: “Clasificá cada antecedente: integrado en el ejemplo real, probado solo en Storybook o en aislamiento, o pendiente.” “No copies código, arquitectura, configuraciones, lockfiles ni credenciales de Foldkit/FoldCN.”
- S3: “Antes de escribir código, elegí un preset existente y registrá en el ODD la ruta, el comportamiento esperado y los estados visuales que vas a comparar.” “Armá un inventario inicial con la referencia React/Docs, la evidencia histórica de Foldkit y el estado en Effect UI.” “OAuth, passkeys, Magic Link, OTP, recuperación y organizaciones quedan fuera.”
- S4: “Verificá el destino antes de conectarte; no deduzcas que una rama es segura por su nombre. No crees ramas, apliques migraciones ni escribas en datos existentes por tu cuenta.” “Si Neon no está listo, seguí con las pruebas locales y dejá esa comparación explícitamente pendiente.”
- S5: “`packages/effect-ui`: SDK mínimo, tipado y sin CSS. Reutilizá los contratos, tipos y traducciones pertinentes de Core sin arrastrar React, TanStack Query ni Foldkit solo para adaptar la mutación.”
- S6: “`examples/effect-ui-kit-example`: ruta real `/auth/sign-in` con Better Auth y primitivos oficiales de Effect UI Kit.” “No traduzcas hooks línea por línea: usá Components, mensajes y Commands de Effect UI.”
- S7: “Registry shadcn: el ejemplo, el registry y Storybook consumen la misma fuente del componente. Probá con la CLI real en un consumidor limpio y verificá que el consumidor pueda modificar el componente y sus estilos sin cambiar el SDK.”
- S8: “Docs: `Effect UI` explica el SDK, como la sección React; `Effect UI Kit` explica componentes e instalación, como Shadcn React. La página de Sign In embebe la historia real de Storybook. No recrees el formulario para Docs.”
- S9: “Usá versiones compatibles y fijá `@effect/ui`, `@effect/ui-kit` y DevTools al mismo snapshot si usás builds por commit.”
- S10: “`*.story.test.ts` — `Story` de Effect UI: enviá mensajes a `update`, verificá el modelo y los Commands emitidos, y resolvelos a mano. Cubrí las transiciones relevantes de validación, envío, rechazo y éxito.”
- S11: “`*.scene.test.ts` — `HtmlScene`: manejá un componente aislado por la vista, con locators semánticos. Comprobá lo que aparece, se deshabilita o cambia mientras el Command está pendiente y al resolverlo.”
- S12: “`*.play.test.ts` — `HtmlPlay`: montá el componente y sus hijos en el host de prueba; corré Commands reales contra Layers de prueba en memoria y usá `TestClock` si corresponde. Esto verifica la composición, pero no reemplaza a Chromium.”
- S13: “`*.stories.ts` — Storybook: historias visuales e interactivas del mismo componente para Docs y revisión humana. Usá respuestas simuladas deterministas para pendiente, error y resultado. No son `Story` de Effect UI. No conectes Storybook a Better Auth, Neon ni proveedores ni simules una sesión real.”
- S14: “Chromium/Playwright: verificá la ruta real con Better Auth y una base desechable en automatización, la instalación física del registry y el iframe de Docs.” “Revisá claro/oscuro y escritorio/móvil, además de foco, error y pendiente. Adjuntá las capturas y el diff píxel a píxel; no declares paridad si quedan diferencias sin explicar.”
- S15: “Registrá el RED atribuible y el GREEN observado. Corré los checks aplicables de tipos, formato, lint y build según `AGENTS.md`.”
- S16: “Habilitá DevTools solo en desarrollo local y en loopback.” “Observá una transición completa: listo → pendiente → error o éxito.” “Dejá `dispatch` apagado por defecto.” “No captures contraseñas, tokens, cookies ni datos personales en el modelo, trazas o reportes.”
- S17: “Entregá el resultado comparativo con tres estados claros: probado en automatización, probado manualmente con Neon, y pendiente. No marques como completo lo que no verificaste y no empieces el siguiente flujo hasta que revisemos juntos este slice.”

## Tasks

- T1 — S1–S4, S9 — Inline + read-only explorer: baseline, historical inventory and preset — done (L2–L4).
- T2 — S5–S6, S9–S12, S15 — Inline: SDK, shared component and native tests — in progress — no commit yet.
- T3 — S4, S6, S14–S16 — Inline + independent verification: example runtime, real Better Auth, React local configuration and DevTools — pending — no commit yet.
- T4 — S7–S8, S13–S15 — Inline: registry, Storybook and Docs sourced from the component — pending — no commit yet.
- T5 — S14–S17 — Inline + independent verification: Chromium, visual evidence and quality gates — pending — no commit yet.
- T6 — S4, S17 — Inline: manual comparison with Neon — blocked on user-approved endpoint/branch identity and explicit authorization for synthetic test-account/session writes — no commit.

## Log

### L1 — Original request

Autorizo a implementar un único slice completo de Sign In con email y contraseña en:

   /home/andresdavid/devx-ops/better-auth-ui-effect-ui

   Trabajá desde el main oficial de este checkout, con su propio ODD y el proyecto Engram `better-auth-ui-effect-ui`. No
 reanudes la sesión anterior. Trabajá en una sola línea, en el ejemplo real, sin worktrees, demos paralelas ni otros
 flujos en simultáneo. No publiques nada.

   ## 1. Consultá el intento anterior como índice de solo lectura

   Tenés autorización para consultar:

   - Repo: `/home/andresdavid/devx-ops/better-auth-ui-foldcn-rescate`
   - ODD: `odd/tasks/foldcn-effect-ui-migration.md`, dentro de ese repo.
   - Engram: proyecto `better-auth-ui`. La observación 2721 contiene el ODD, la 2750 resume el traspaso y la 2746 explica
 el problema con los bindings locales del ejemplo React.

   Buscá en Engram por el flujo concreto y leé solo las secciones del ODD necesarias. Clasificá cada antecedente:
 integrado en el ejemplo real, probado solo en Storybook o en aislamiento, o pendiente. Usá lo aprendido para evitar
 repetir errores, no como prueba del código nuevo. No escribas en el repo ni en el Engram anteriores. No copies código,
 arquitectura, configuraciones, lockfiles ni credenciales de Foldkit/FoldCN.

   ## 2. Tomá shadcn React y Docs como referencia de paridad

   Usá el `examples/start-shadcn-example` y las secciones React y Shadcn React de Docs del main limpio como referencia
 principal. Antes de escribir código, elegí un preset existente y registrá en el ODD la ruta, el comportamiento esperado
 y los estados visuales que vas a comparar.

   La meta a largo plazo es cubrir las features y secciones de documentación que ya tiene shadcn React. Armá un
 inventario inicial con la referencia React/Docs, la evidencia histórica de Foldkit y el estado en Effect UI. Ese
 inventario orienta el trabajo; no autoriza implementar todo ahora. En este corte, implementá solo Sign In con email y
 contraseña. OAuth, passkeys, Magic Link, OTP, recuperación y organizaciones quedan fuera.

   ## 3. Configurá Neon para los dos ejemplos reales

   Prepará el ejemplo shadcn React y el nuevo Effect UI Kit Example para arrancar contra una rama Neon existente, no
 productiva y aprobada por el usuario. Verificá el destino antes de conectarte; no deduzcas que una rama es segura por su
 nombre. No crees ramas, apliques migraciones ni escribas en datos existentes por tu cuenta. Si el esquema no está listo,
 reportá exactamente qué falta. Cualquier cuenta o escritura para la prueba manual tiene que ser sintética y estar
 autorizada para esa base.

   En el intento anterior el usuario cargó la configuración privada por app: `.dev.vars` para el ejemplo React con
 Cloudflare/Vite y `.env.local` para el ejemplo FoldCN. En React, el archivo por sí solo no alcanzó: el Worker local
 necesitaba declarar `DATABASE_URL` y `BETTER_AUTH_SECRET` como bindings de secreto sin valores, solo en `serve` y no en
 preview. Consultá la observación 2746 y comprobá si el main limpio todavía necesita ese ajuste. Para Effect UI, definí
 la configuración privada apropiada al runtime elegido; no copies la del ejemplo viejo ni cambies el deploy para hacer
 funcionar el dev local.

   Documentá los nombres de las variables y cómo las carga cada app, sin valores. El usuario carga los secretos
 directamente en los archivos locales ignorados: no los leas, imprimas, copies ni le pidas que los pegue en el chat. No
 compartas el secreto de sesión entre apps ni reutilices cookies al comparar. Verificá el arranque y el esquema con
 diagnósticos sin secretos. El antecedente de Foldkit probó arranque y carga, no login persistente: esta vez verificá en
 ambos ejemplos, con datos de prueba autorizados, credenciales inválidas, login válido, acceso protegido y recarga de
 sesión. Si Neon no está listo, seguí con las pruebas locales y dejá esa comparación explícitamente pendiente.

   ## 4. Entregá el slice completo, con un solo componente

   - `packages/effect-ui`: SDK mínimo, tipado y sin CSS. Reutilizá los contratos, tipos y traducciones pertinentes de
 Core sin arrastrar React, TanStack Query ni Foldkit solo para adaptar la mutación.
   - `examples/effect-ui-kit-example`: ruta real `/auth/sign-in` con Better Auth y primitivos oficiales de Effect UI Kit.
 Trasladá la composición del equivalente React, conservando clases, variantes y tokens donde corresponda. No traduzcas
 hooks línea por línea: usá Components, mensajes y Commands de Effect UI.
   - Registry shadcn: el ejemplo, el registry y Storybook consumen la misma fuente del componente. Probá con la CLI real
 en un consumidor limpio y verificá que el consumidor pueda modificar el componente y sus estilos sin cambiar el SDK.
   - Docs: `Effect UI` explica el SDK, como la sección React; `Effect UI Kit` explica componentes e instalación, como
 Shadcn React. La página de Sign In embebe la historia real de Storybook. No recrees el formulario para Docs.

   ## 5. Probá con las herramientas nativas y con navegador real

   Antes de elegir APIs, revisá la documentación oficial: https://ui.effect.website/#testing,
 https://ui.effect.website/#devtools y https://github.com/Effect-TS/ui. Consultá también el README de UI Kit, el de
 `packages/ui-devtools` y los ejemplos del commit que fijes. Usá versiones compatibles y fijá `@effect/ui`,
 `@effect/ui-kit` y DevTools al mismo snapshot si usás builds por commit. No confundas la documentación de Effect general
 con la de Effect UI.

   Separá estas capas y dejá claro qué demuestra cada una:

   1. `*.story.test.ts` — `Story` de Effect UI: enviá mensajes a `update`, verificá el modelo y los Commands emitidos, y
 resolvelos a mano. Cubrí las transiciones relevantes de validación, envío, rechazo y éxito.
   2. `*.scene.test.ts` — `HtmlScene`: manejá un componente aislado por la vista, con locators semánticos. Comprobá lo
 que aparece, se deshabilita o cambia mientras el Command está pendiente y al resolverlo.
   3. `*.play.test.ts` — `HtmlPlay`: montá el componente y sus hijos en el host de prueba; corré Commands reales contra
 Layers de prueba en memoria y usá `TestClock` si corresponde. Esto verifica la composición, pero no reemplaza a
 Chromium.
   4. `*.stories.ts` — Storybook: historias visuales e interactivas del mismo componente para Docs y revisión humana. Usá
 respuestas simuladas deterministas para pendiente, error y resultado. No son `Story` de Effect UI. No conectes Storybook
 a Better Auth, Neon ni proveedores ni simules una sesión real.
   5. Chromium/Playwright: verificá la ruta real con Better Auth y una base desechable en automatización, la instalación
 física del registry y el iframe de Docs. Para paridad visual, compará ambos ejemplos con el mismo preset, navegador,
 DPR, fuente, tema y viewport. Revisá claro/oscuro y escritorio/móvil, además de foco, error y pendiente. Adjuntá las
 capturas y el diff píxel a píxel; no declares paridad si quedan diferencias sin explicar.

   Registrá el RED atribuible y el GREEN observado. Corré los checks aplicables de tipos, formato, lint y build según
 `AGENTS.md`. Un HTTP 200, un check estático o una sesión de MCP no sustituyen las aserciones.

   ## 6. Usá Effect UI DevTools y MCP para diagnosticar el flujo

   Habilitá DevTools solo en desarrollo local y en loopback. Con el MCP de Effect UI, seleccioná explícitamente la sesión
 y la instancia del ejemplo; usá Chromium para interactuar con la UI y correlacioná lo que se ve con el Model, los
 Messages y los Commands emitidos y resueltos. Observá una transición completa: listo → pendiente → error o éxito. Si
 está disponible un MCP separado de Effect, usalo como apoyo técnico; el MCP de Effect UI es el inspector del componente
 en ejecución.

   Dejá `dispatch` apagado por defecto. Si necesitás inyectar mensajes para reproducir un estado, hacelo solo en una
 sesión sintética sin Neon ni proveedores, porque `dispatch` ejecuta los Commands reales. No captures contraseñas,
 tokens, cookies ni datos personales en el modelo, trazas o reportes. Verificá que Storybook, Docs y builds de producción
 no carguen ni conecten el bridge de DevTools.

   ## 7. Frená en el primer punto de revisión humana

   Creá el ODD del repo nuevo antes de la primera escritura de código. Al cerrar el slice, mostrame los enlaces locales
 del ejemplo React, el ejemplo Effect UI, Storybook y la página de Docs. Entregá el resultado comparativo con tres
 estados claros: probado en automatización, probado manualmente con Neon, y pendiente. No marques como completo lo que no
 verificaste y no empieces el siguiente flujo hasta que revisemos juntos este slice.

### L2 — Baseline

Observed clean `main` at `5767ba55`, matching `origin/main`, before this document; frozen Bun install and Lefthook install, validate, check-install and executable pre-commit passed. Engram project `better-auth-ui-effect-ui` confirmed. Upstream official testing/devtools guide, Kit/DevTools READMEs and example sources consulted at `9d672abe745cd5598d3478712c407ee469ceda54`. All three snapshot tarballs resolve; UI Kit peer requires Effect `^4.1.6`. No approved Neon target or write authorization supplied; no connection attempted. No local credential files opened.

### L3 — Historical evidence (read-only, not transferable proof)

| Surface | Previous state | What this checkout must prove independently |
| --- | --- | --- |
| Normal application | Legacy Foldkit rendered `/auth/sign-in`; React Worker loaded after local-only secret declarations. No Effect UI integration in normal FoldCN app and no persisted Neon login witness. | Real `/auth/sign-in`, denial, valid login, protected GET and reload. |
| SDK / shadcn CLI / auth | Effect UI delivery and editable CSS, strict compile, and cookie-backed SQLite sign-in were proven only in isolated installations or internal preview (old ODD L5–L9, L197, L199). | Install the canonical new source and prove browser behavior in the actual example. |
| Storybook / Docs | Existing original Sign In story migrated and compared with zero changed pixels in four conditions; iframe rendered it. This was story-only. Docs text/navigation and clean-start launcher remained pending (old ODD L210–L212). | Single shared source, actual Docs embed, fresh build, no bridge or credential traffic. |
| Neon / DevTools | Startup and rendering only on normal examples; MCP verified only on synthetic fixture. Persistent Neon auth unverified. | Separate explicit approval for Neon; inspect synthetic actual-example transition with dispatch off. |
| Other flows | Private previews or pending (old ODD task index). | Inventory only; do not port them in this slice. |

Upstream `Form` logs raw named values within its own `Submitted` message. Do not use that event for email/password. Keep values out of the Sign In Model; derive a redacted submit message directly from the form's DOM payload, use redacted Command arguments, never return identity or transport payloads in Messages, and keep the bridge disabled outside synthetic development.

### L4 — Visual and behavior reference selected before source edits

Preset: **Radix Nova**, neutral CSS variables and Lucide, from `examples/start-shadcn-example/components.json`; route: `/auth/sign-in`. Default routed React example uses the Username plugin override; compare its email/password path only, using the standalone `SignIn` rendered by Docs (`apps/docs/src/demos/shadcn/auth/sign-in.tsx`) as the email-only composition authority. Differences from provider actions, Username mode, recovery and navigation to other auth flows must be annotated, not replicated or counted as parity. Reuse semantic tokens and primitive classes from the preset. Compare ready, focus/keyboard, invalid input and rejected credentials (inline, values retained), password show/remask, pending (disabled + spinner), and accepted navigation to a server-authorized page. Compare Chromium light/dark and desktop/mobile at identical font, theme, viewport and DPR; archive both captures and actual pixel diffs. Inventory baseline: React/Docs already cover email/password and other auth/account/org features; old effect evidence is scoped in L3; new Effect UI implementation has none at baseline. Source evidence: `src/components/providers.tsx:29–47`, `src/lib/auth/username-plugin.ts:26–28`, `src/components/auth/sign-in.tsx:135–286`, all relative to the React example, plus its `src/styles/app.css:1–119`. The clean React Vite config has no serve-only local Worker bindings.
