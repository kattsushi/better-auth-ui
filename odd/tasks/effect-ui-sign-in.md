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

- S18: “aqui no veo el simil de la documnentacion de react, solo veo Effect UI kit que es el simil a Shadcn/ui” and “en la seccion de storybook de react no esta el storybook de Effect UI kit”.
- S19: “el comportamiento del required field no es parity con shadcn, tampoco tiene el rememberme”.
- S20: “el modo dark en storybook no funciona” and “no esta implementado el devtools de effectui”.
- S21: “mostrar en la documentacion los socials github y google , tambien forgot password y seccion de sign up ( aunque no funcionene debeen estar en el layout de storybook para que salga tambien en el preview de la documentacion y sea parity con shadcn”.
- S22: “tambien faltan las secciones como ejemplo de codigo y instalacion no esta usando shadcn@latest tienes que fijarte como lo hace y no lo hagas a locall http://127.0.0.1:3001 sino al url de github donde vivira cuando sea deployado”.
- S23: “no vi que configuraste neon en shadcn y effect ui kit para probar el inicio de session en parity”. S4 authorization and no-secret boundaries still apply.

- S24: “falta los iconos de cada seccion busca los logos en la documentacion de cada uno”.
- S25: “tenemos que tener almenos la seccion Quick Start Concepts y la seccion de Components donde esta SignIn y recuerda que tenemos otro componente Auth que engloba o se relaciona tambien con SignIn”.
- S26: “en example tenemos que instalar los componetes tal cual como una aplicacion que esta usando better-auth-ui como lo hace shadcn example”.
- S27: “tenemos que usar exactamente las mismas clases y estilos css como los usa shadcn, la idea es que los estilos se puedan cambiar en un archivo css como lo hace shadcn”.
- S28: “no esta organizado el sidebar en parity con shadcn storybook, quiero que tambien hagas el build de storybook de shadcn para comparar correctamente las stories.”
- S29: “en Effect UI kit Signin debe comportarse igual buscamos pixel perfect y behavior perfect”.
- S30: “en instalacion te falta yarn y pnpm, te falto la seccion de Props y en el caso de Effect ui Events, y no anadas example solo muestra el codigo como se implementa siendo importado de la carpeta components de donde se instalo desde el registry”.
- S31: “el ejemplo concreto de SignInEmail no es muy didactico ni tiene ejemplo de codigo debe ser como documentacion de referencia” and “debe estar dentro la seccion Auth porque abran otras secciones como Settings Organization etc”.
- S32: “buscalo asi /tmp/foldcn-neon-setup.YLVGKyao/setup.sh”. S4 still applies; do not open credential-bearing files, execute this script, or connect without approval.

- S33: “quiero que instales los componentes como lo indica effectcn en nuestro repo tal cual pero despues nosotros tenemos la responsabilidad de hacer wire con deps de registry de shadcn”.
- S34: “aunque adoptemos su estructura para los themes vamos a seguir usando nova para poder cambiar o editar los estilos como shadcn ya lo hace”.
- S35: “hay otros componetes que no existen en effectcn que quiza nos tocada crear nosotrs desde cero como por ejemplo Card”.
- S36: “TENEMOS QUE HACER PARITY los excamples aun no tiene la paridad ni esta usando los componentes instalables que si se esta usando en storybook y en la documentation”.

- S37: “puedes hacer split para que puedas hacer el review?”
- S38: “el example http://127.0.0.1:3100/auth/sign-in aun no es parity con shadcn example tambien corre el example de shadcn para que puedas compararlo”.
- S39: “tienes que usar los componentes que estamos documentado y vamos anadiendo la funcionalidad a medida que el slice es completado y despues mas adelante con el resto de features”.

- S40: “ok arregla para que pase el review”.
- S41: “[Image#14] aun no veo la paridad, el remember me no esta en shadcn ...”.

## Tasks

- T1 — S1–S4, S9 — Inline + read-only explorer: baseline, historical inventory and preset — done (L2–L4).
- T2 — S5–S6, S9–S12, S15 — Inline: SDK, shared component and native tests — RED/GREEN verified in local commit `6da8214b`; native review blocked by missing `review-risk` model, workspace gate in T5.
- T3 — S4, S6, S14–S16 — Inline + independent verification: example runtime, real Better Auth, React local configuration and DevTools — verified locally, `50fcd08f`; Neon remains T6; native review due after the prior lineage.
- T4 — S7–S8, S13–S15 — Inline: registry, Storybook and Docs sourced from the component — verified (L7), `50fcd08f` and `2eef8111`.
- T5 — S14–S17 — Inline + independent verification: Chromium evidence and quality gates — verified (L8–L9), `50fcd08f` and `2eef8111`.
- T6 — S4, S17 — Inline: manual comparison with Neon — blocked on user-approved endpoint/branch identity and explicit authorization for synthetic test-account/session writes — no commit.
- T7 — S14, S17 — Human review of the measured visual differences — feedback received; superseded by T8–T10.
- T8 — S19–S21 — Inline: correct credential form, Storybook theme/layout and safe local inspector — functional Chromium and MCP evidence in L11.
- T9 — S18, S21–S22 — Inline: Docs navigation, Sign In usage/install and hosted registry reference — functional Chromium evidence in L11.
- T10 — S14–S16, S18–S23 — Inline: local tests and Chromium readback passed; independent runtime witness blocked by isolated disk quota. Manual Neon remains T6.

- T11 — S24–S32 — Inline + read-only explorer: build shadcn Storybook, confirm visual/behavior reference, locate original script — verified in L13.
- T12 — S25–S30 — Inline: exact shadcn styling, real registry installation in example, Auth shell, Storybook hierarchy — CLI install and functional tests verified in L13.
- T13 — S24–S25, S30–S31 — Inline: official marks and structured SDK/component reference — static Docs build and Chromium verified; see L13.
- T14 — S14–S16, S26–S29 — Inline + independent verification as required: real install, Docs/Storybook, visual/body behavior and workspace gates — in progress.

- T15 — S33 — Read-only source/redistribution permission and compatibility verification — research complete; verbatim redistribution permission unverified, see L15; no commit.
- T16 — S34–S35 — Bounded worker: editable Nova token/theme foundation and local Card — actual transitive install, types and clean consumer verified (L15), `e97e3da7`.
- T17 — S33–S36 — Wire owned registry dependencies and installed Auth composition — full transitive graph and clean CLI install verified (L16), `e97e3da7`.
- T18 — S36 — Verify actual installed example, Storybook and Docs against Nova; 12/12 exact on final build and shared real-route controls match all four viewports/modes (L16); native review remains blocked.

- T19 — S37 — Split local registry work without publishing — four units `29e820c4`, `1fc7ce15`, `695f89cf`, `2e5adba5`, identical final tree; reviews await the configured `review-risk` model.
- T20 — S38 — Compare both running real examples in Chromium — verified in L17.
- T21 — S38–S39 — Correct the live Effect example through installed documented components — build, native/browser tests, real-route comparison and workspace lint verified (L17); native review separate.

- T22 — S38–S41 — Reproduce the live example composition using installed components; no Remember me in the actual example, render unsupported actions as inert controls and keep email/password the only functional flow — real route, Docs build, registry, tests and lint verified (L18). Native review and strict legacy screenshots tracked separately.
- T23 — S40 — User configured reviewer routing; shell `review-22c8a5123dcadb19` approved and acknowledged. Docs `review-0f882527482290b0` approved with non-blocking advice; acknowledgement pending exact frozen target after provider returned binding drift.
- T24 — S28–S29 — Stabilize the separate strict legacy Storybook invalid-state raster probe without weakening its zero-difference threshold — unresolved; see L18.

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

Inventory references in this checkout: credential Sign In → `react/mutations/sign-in-email.mdx`, `shadcn/components/auth/sign-in.mdx`; username/sign-up → `react/mutations/sign-in-username.mdx`, `shadcn/components/auth/sign-up.mdx`; social/OAuth → `react/mutations/sign-in-social.mdx`, `shadcn/plugins/oauth-provider.mdx`; passwordless → `shadcn/plugins/{passkey,magic-link,email-otp}.mdx`; recovery → `shadcn/components/auth/{forgot-password,reset-password}.mdx`; organization → `shadcn/plugins/organization.mdx`. All paths relative to `apps/docs/content/docs/`. Only credential Sign In is implemented in Effect UI. Other legacy work remains isolated or pending per the historical ledger; none was inherited.

Upstream `Form` logs raw named values within its own `Submitted` message. Do not use that event for email/password. Keep values out of the Sign In Model; derive a redacted submit message directly from the form's DOM payload, use redacted Command arguments, never return identity or transport payloads in Messages, and keep the bridge disabled outside synthetic development.

### L4 — Visual and behavior reference selected before source edits

Preset: **Radix Nova**, neutral CSS variables and Lucide, from `examples/start-shadcn-example/components.json`; route: `/auth/sign-in`. Default routed React example uses the Username plugin override; compare its email/password path only, using the standalone `SignIn` rendered by Docs (`apps/docs/src/demos/shadcn/auth/sign-in.tsx`) as the email-only composition authority. Differences from provider actions, Username mode, recovery and navigation to other auth flows must be annotated, not replicated or counted as parity. Reuse semantic tokens and primitive classes from the preset. Compare ready, focus/keyboard, invalid input and rejected credentials (inline, values retained), password show/remask, pending (disabled + spinner), and accepted navigation to a server-authorized page. Compare Chromium light/dark and desktop/mobile at identical font, theme, viewport and DPR; archive both captures and actual pixel diffs. Inventory baseline: React/Docs already cover email/password and other auth/account/org features; old effect evidence is scoped in L3; new Effect UI implementation has none at baseline. Source evidence: `src/components/providers.tsx:29–47`, `src/lib/auth/username-plugin.ts:26–28`, `src/components/auth/sign-in.tsx:135–286`, all relative to the React example, plus its `src/styles/app.css:1–119`. The clean React Vite config has no serve-only local Worker bindings.

### L5 — Native test work unit

First attempt stopped at TS18003 (no module yet); second exposed unpublished Core subpath, third built the subpath then showed TS2375 crossing into Core source under exact optional props. The new packages check against the built Core declaration; they don’t opt existing Core source into stricter flags. Attributable RED: exit 1, 3/3 failed; Story reported missing email error, Scene and Play could not find the required Email input. GREEN: 3/3 across Story, Scene, Play plus Nx build/typecheck and scoped Oxfmt/Oxlint. Scene supplies the native submit payload at its view handler because it does not retain uncontrolled DOM values; Play proved typing, retention and both command outcomes. Workspace lint first failed two local rules and Docs generated types; also found accidental ambient Bun type augmentation, so the example targets Node 26 and removed Bun types. Local Lefthook commit `6da8214b`. Native ASSESS: high, due (item 5: snapshot dependencies + entrypoint), committed range from `5767ba55`. No receipt inferred. Independent verifier confirmed the three layers, SDK runtime import boundary and source-level masking; partial on the workspace gate and DevTools not yet in this work unit. Native run `review-967e753b2c62876d` blocked (`reviewer-config-invalid`; `review-risk` missing; 0 prepared/submitted; no automatic retry). Work elsewhere continues, no delivery.

### L6 — Real example and local bindings

Disposable backend/Chromium RED job-9 exit 1 (expected anonymous redirect 303, got 404). React binding RED job-10 exit 1 (no scoped option defined). GREEN job-12 exit 0: Nx build and types, 3/3 native tests, real Chromium 1/1 (denial, invalid password, valid login, protected page and reload; fresh browser context denied), React Vite secret declaration 1/1 (serve, preview, build). DevTools and all UI dependencies pinned to `9d672ab`. Node starts fixture by default; explicit Neon mode verifies hostname/database first, checks schema read-only, and never seeds or migrates it. Neon itself not contacted. Job-6 workspace Oxlint passed after Fumadocs type generation and removing Bun ambient types; combined gate stopped on format of an in-progress test subsequently formatted. Full combined gate still needs a final run. Worker runtime refuted legacy `secrets` shape (Zod rejected the key). Corrected to native `env.{name}.type=secret`, only in serve/non-preview. The real React app rendered its auth card with a synthetic URL and an isolated empty environment directory (no private files, no Neon). Inspector job-17: explicitly selected session `mwzo77m5-k0`, SignIn instance `0`, idle → pending → idle on real 401, `Submitted` → `auth/SignInEmail` → `Rejected`; UI disabled while pending and displayed rejection. A deliberately invalid dispatch received “Dispatch is off”; no submission was injected. No credential values in the sampled MCP wire.

### L7 — Registry and documentation

Job-19 built the registry plus real HTML Storybook and typechecked the new package. Job-25 real shadcn CLI installed both canonical files into a clean consumer using local SDK/Core tarballs, verified byte identity, edited both, confirmed the SDK unchanged, and passed types/frozen reinstall. Doc startup first failed due to absent type tables. Job-22 generated 331 tables; job-30 then passed actual Chromium interaction in the Docs page’s same-origin Storybook iframe and direct story: rejection, held pending and simulated acceptance, no auth or DevTools traffic. Storybook has no Better Auth runtime layer or session stand-in. Installing a local SDK beside Core initially picked an additional published Core lacking the new export throughout the browser bundle. The scratch consumer explicitly overrides Core to the locally built tarball; `.css` has a declaration for strict TypeScript, and Vite verifies the actual imported file. Job-37 exit 0: real CLI against Docs HTTP registry, canonical file identity, independent local TS/CSS edits, frozen reinstall, Chromium render (edited marker and measured 2px outline) and rejected Command. No new public package was published.

### L8 — Visual comparison, not a parity claim

Job-36 first captured all states, but a version check found two Geist releases under one CSS family name and ImageMagick AE reported fractional values. These preliminary metrics are superseded. Job-53 exit 0: 16 full-viewport comparisons of the real routes, Chromium 158.0.8127.88, DPR 1, identical Geist Variable 5.3.0 font bytes, Radix Nova neutral, 1280×800 and 375×812, light/dark, ready/focus/pending/error. Artifacts: `examples/effect-ui-kit-example/.test-output/sign-in-parity/` (two PNGs and exact, binary per-pixel RGB mismatch mask per set, plus `report.json`) and `sign-in-parity.tar.gz`. Differences: 41,685–164,993 changed pixels. The card widths match (384 desktop, 343 mobile); ready heights differ (551.5 React, 319.5 Effect). React's actual route retains its header, Username label/placeholder, provider and other auth actions, recovery and sign-up footer; the Effect slice excludes those flows and offers a native Remember me control. The credential UI preserves semantic tokens and type scale, but icon/checkbox/spinner and inline error layout differ. React's 401 in this comparison is synthetic browser transport, not live persistence. No background provider or auth request other than the explicitly intercepted email POST was permitted during final React captures. Effect used the real disposable Better Auth endpoint. Keep pixel parity explicitly unclaimed for human review.

Job-40 exit 0: current React serve/preview/build binding test, Effect production Chromium (including show/remask, protected session reload, no bridge requests or websocket), frozen install and Lefthook validation. Job-41 workspace Oxlint/Oxfmt exit 0; job-39 Docs/SDK/example build and typecheck exit 0; job-43 React isolated Worker build exit 0 (Docker discovery warned about inaccessible socket; no container was required); job-50 React typecheck exit 0. Independent Chromium rerun exit 0, 1/1 (T3–T5). Typed MCP probe job-48 exit 0, dispatch off and no credential values in sampled frames. Job-54 exit 0: final Storybook and Docs iframe on the same origin, plus editable registry installed against that origin. The intermediate Docs failure after rebuilding public assets was resolved by restarting Vite so its static-file inventory used the new assets. Git work unit `50fcd08f` packages runtime, registry and Storybook wiring with the shared lock, no publication; native ASSESS high/due (item 2) and no new lineage started while the prior one is unresolved.

### L9 — Local review handoff

Job-55 exit 0: final static Docs build, workspace Oxlint and Oxfmt, and frozen Bun install. Built example and embedded Storybook assets contained no local bridge markers. Local Docs integration and clean consumer/visual checks are in `2eef8111`. Runtime and Docs units assessed high/due; the first native lineage remains blocked on user configuration. Later review continuations are provider-issued, not invitations to bypass that lineage:

- `gentle-ai review status --cwd=/home/andresdavid/devx-ops/better-auth-ui-effect-ui --contract=gentle-ai.review-integration/v2 --next-transition=true --base-ref=6da8214be1b2991ec9cdfbc73437b23aeb825610 --committed-only=true`
- `gentle-ai review status --cwd=/home/andresdavid/devx-ops/better-auth-ui-effect-ui --contract=gentle-ai.review-integration/v2 --next-transition=true --base-ref=50fcd08f28c1c2285a057e5b9a9660e695dd7162 --committed-only=true`

Live local review: React `/auth/sign-in` on 3000 (isolated synthetic bindings, no live database); Effect UI `/auth/sign-in` on 3100 (disposable SQLite, inspector off); Docs `/docs/effect-ui-kit/sign-in` and Storybook `/storybook/effect-ui-kit/index.html?path=/story/effect-ui-kit-authentication--sign-in` on 3001. No Neon approval provided and no Neon contacted. No other flow touched, no publication.

### L10 — Human feedback

ok tengo feedback [Image#1] aqui no veo el simil de la documnentacion de react, solo veo Effect UI kit que es el simil a Shadcn/ui

[Image#2] en la seccion de storybook de react no esta el storybook de Effect UI kit

[Image#3] el comportamiento del required field no es parity con shadcn, tampoco tiene el rememberme

no vi que configuraste neon en shadcn y effect ui kit para probar el inicio de session en parity

[Image#4] el modo dark en storybook no funciona y no va funcionar cuando implementemos la feature en effect ui kit example

[Image#5] no esta implementado el devtools de effectui

la docunentacion no sigue los lineamientos ni parity de shadcn http://127.0.0.1:3001/docs/shadcn/components/auth/sign-in falta tambien colocar aunque no funcionen al momento mostrar en la documentacion los socials github y google , tambien forgot password y seccion de sign up ( aunque no funcionene debeen estar en el layout de storybook para que salga tambien en el preview de la documentacion y sea parity con shadcn

[Image#6] tambien faltan las secciones como ejemplo de codigo y instalacion no esta usando shadcn@latest tienes que fijarte como lo hace y no lo hagas a locall http://127.0.0.1:3001 sino al url de github donde vivira cuando sea deployado


### L11 — Feedback correction evidence

RED job-58: empty submit did not focus Email; job-59: live Docs iframe could not find the GitHub placeholder. The shadcn reference allows browser-native `required`/email validation. The first Effect correction gated inline errors on blur (job-69 passed that interim expectation), but verifier source review indicated shadcn can mark fields touched on change. Job-79 reproduced the actual shadcn Docs preview showing malformed-email feedback before blur. The tightened browser assertion then failed against the interim implementation. Effect now shows on-input validation after editing, keeps native required focus on pristine submit, and sends only fixed validation results to the model rather than credential text. Job-80 exit 0: rebuilt Storybook and registry, typecheck, native tests and Chromium session/validation proof. The Radix Nova checkbox styling preserves the native control and submitted value.

The Storybook canvas uses the same component with explicit preview-only disabled GitHub, Google, Forgot password and Sign Up controls. Toolbar mode changes iframe tokens; Docs keeps its parent theme sync. Job-74 exit 0 verifies the SDK nav option, Storybook menu entry, Usage/Installation/Example and hosted CLI command, disabled controls, dark CSS color scheme and all fixture outcomes without auth/DevTools traffic. Registry URL is the configured Cloudflare Docs domain used by GitHub Actions; generated registry files are not checked in for a GitHub raw URL. No deployment or live registry claim.

Normal fixture `dev` now launches the inspector. It remains unavailable in Neon and production, disabled in Storybook and Docs; `--no-inspect` opts out in local fixture mode. Job-72 exit 0 finds the visible launcher and inspects a selected loopback session across real 401, without dispatch or credentials in the sampled wire. Early diagnostic waits incorrectly relied on individual websocket frames; they now check MCP state directly. Neon remains blocked on explicit approval; no private files opened or remote DB contacted.

The independent verifier confirmed the preview-only controls and fixture/production boundary structurally. Its isolated tar failed with `Disk quota exceeded` before running Chromium (0 independent tests, no runtime verdict). Job-75 passed workspace Oxlint/Oxfmt and compiled static Docs, then failed the combined test target; scoped native rerun and serial Nx job-80 both passed. Job-77 passed the editable shadcn installation; job-78 captured the real dark Storybook and Docs iframe and the open inspector under `examples/effect-ui-kit-example/.test-output/feedback/`. The first capture failure was resolved by using software rendering and element screenshots. Job-82 exit 0 verifies immediate email and short-password errors, recovery after correction, the actual Docs dropdowns, dark Storybook and the visible inspector with dispatch off on final source. Both production example and Storybook outputs lack the local inspector bridge. No bit-exact visual parity asserted. Feedback scope is local only; do not start the next flow or publish.

### L12 — Second human feedback

[Image#7] falta los iconos de cada seccion busca los logos en la documentacion de cada uno,

[Image#8] el componente SignIn no esta organizado en paridad ccon shadcn, tenemos que tener almenos la seccion Quick Start Concepts y la seccion de Components donde esta SignIn y recuerda que tenemos otro componente Auth que engloba o se relaciona tambien con SignIn

en el example de effect ui kit no estas usando el mismo componente instalable que vemos en storybook recuerda que en example tenemos que instalar los componetes tal cual como una aplicacion que esta usando better-auth-ui como lo hace shadcn example,

[Image#9] aun es ligeramente diferente en paridad con shadcn lo sospecho que te estas inventando los estilos de tailwindcss, tenemos que usar exactamente las mismas clases y estilos css como los usa shadcn, la idea es que los estilos se puedan cambiar en un archivo css como lo hace shadcn

[Image#10] no esta organizado el sidebar en parity con shadcn storybook, quiero que tambien hagas el build de storybook de shadcn para comparar correctamente las stories.

[Image#11] este es el preview de shadcn si te fijas no funciona igual que los campos requeridos en el preview de effect ui kit de signin, en Effect UI kit Signin debe comportarse igual buscamos pixel perfect y behavior perfect

[Image#12] shadcn y en effect ui kit agregaste texto de mas y te faltan secciones [Image#13] en instalacion te falta yarn y pnpm, te falto la seccion de Props y en el caso de Effect ui Events, y no anadas example solo muestra el codigo como se implementa siendo importado de la carpeta components de donde se instalo desde el registry tiene que ser parity la documentation

busca en el otro proyecto anterior teniamos un script para generar los .env files con los proyecto y conexio strings de la base de datos de neon buscalo asi /tmp/foldcn-neon-setup.YLVGKyao/setup.sh

http://127.0.0.1:3001/docs/effect-ui-kit aqui te falta paridad con React, y como estamos en el ecosistema de de Effect UI esta muy bien los Commands pero segura mente tendremos otras secciones en parity con mutations y queries el ejemplo concreto de SignInEmail no es muy didactico ni tiene ejemplo de codigo debe ser como documentacion de referencia como lo es por ejemplo http://127.0.0.1:3001/docs/react/mutations/sign-in-email

y debe estar organizado por ejemplo debe estar dentro la seccion Auth porque abran otras secciones como Settings Organization etc

Metadata-only check confirmed the script exists and is owner-only executable. Contents not opened and no execution or database authorization inferred.


### L13 — Real shadcn baseline and installed provenance

Job-83 Nx built the real shadcn Storybook. Reference: `shadcn-ui-components-auth--sign-in-preview`; `embed=true` suppresses its auto-play so native required is measured on pristine fields. Jobs 86–87 observed empty email focuses correctly and reports the same native validation message; the initial ready geometry and actual class attributes came from Chromium, not approximations. The reference stylesheet and the Effect example `src/styles.css` are byte-identical (`cmp`); component classes were taken from the real Radix Nova rendering. The real example runs the locked shadcn CLI over the generated local `auth-view` item. App and Storybook both import `src/components/auth/` installed files, verified byte-identical to `registry/auth/`. Auth only composes SignIn and re-emits the existing milestone; users still reach the server-authorized account. The optional Remember me prop is enabled in the example but off in the visual fixture to match the shadcn fixture.

Job-91 recorded the expected nonzero visual RED. Job-94 isolated separator orientation attribute mismatch (10px vs 1px), SVG mask rasterization and the Field invalid attribute (`""` vs `"true"`). Applied the reference DOM attributes and exact SVG geometry, preserved inactivity without dimming ready state, and removed the stale browser validation bubble from card-only screenshots after asserting its native text and focus. Job-95 passed installation byte checks, build, Story/Scene/Play, typecheck and Chromium on real installed Auth. Both actual story hierarchies are available locally; no deploy or changes to the shadcn reference source. Docs build job-89 and browser job-92 passed on the new hierarchy; the official mark is the first path of the Effect UI wordmark, shared with UI Kit. Final visual verification remains active.


### L14 — Final local checks and remaining exact parity gap

Independent static audit verified registry payloads, application and Storybook import paths, Auth event forwarding, inert preview controls, and server authorization boundary. Its addon focus finding reproduced in Chromium (exit 1), then passed after adding the focus command (job-100, exit 0). The checked Remember me path is exercised by the real login browser test. Docs events now describe the supplied Layer returning Accepted, old URLs redirect, and the Effect UI Kit registry route is explicitly ordered ahead of the generic Radix rewrite. The built distribution includes the rewritten assets. Job-98 verified all four installation tabs; job-104 passed workspace lint and the static Docs build; job-106 installed the HTTP registry item and compared all three editable files; job-107 passed isolated loopback inspector verification (dispatch off, no credentials in the trace). No production routing or Neon claim.

Job-108: exact, unmasked Chromium comparison passed 10/12 pairs. Initial and required-focus states match in all four viewport/theme combinations. Invalid email differs by 5 pixels in light desktop and 30 in dark mobile. Job-110 verified matching geometry and shadow values and identified color interpolation differences before settling; root cause of remaining raster differences is not confirmed. The zero-difference gate remains red and no full pixel parity is claimed. The current scope assessed high (item 5); no new review lineage or replay of the original blocked capture. Work remains on the same local branch for human review; no push.

### L15 — Authorization to finish the installed Sign In slice

ok vamos con ello para considerar completo el slice de SignIn

The independent explorer verified that the public Introduction and exact install snippets invite copying and editing in an app. It found no explicit license or grant for republishing those files in a different registry; the MIT license in Effect-TS/ui applies to the upstream headless package, not automatically to the separate styled files. No third-party snippets copied. Context7 confirmed remote registry dependency addresses are not resolved relative to their parent item. Registry graph RED: `node --test scripts/registry.test.ts` exit 1, `ENOENT` for the locally requested `auth-view.json`; prior builder ignored the output flag and did not describe the graph.

T16 worker confirmed 32 light tokens, 31 dark tokens and 40 Tailwind mappings against the baseline; Card rendered five slots and both sizes. Job-112 GREEN: graph test, local CLI install, production item generation, strict typecheck and six byte comparisons passed. Job-113 passed example build, 3 native tests, real SQLite Chromium session test and a clean consumer CLI install of the six Auth/Card/theme files, including a local stylesheet edit. Job-115 passed Docs dark-mode and iframe interaction; strict screenshot gate still failed with 10/12 exact and invalid-email desktop differences of 5 pixels (light) and 9 (dark), within 5×3 pixels at the invalid email ring corner. The discrepancy remains unresolved; no threshold changed.

Human asked whether source comments could give attribution. Attribution is compatible with no dependency or affiliation but does not establish a redistribution grant. Keep the untouched upstream app-copy vs downstream-registry distinction. No external code vendored at that point.

### L16 — Permission to continue

ya hable con el dueno del repo de effectcn y tenemos permiso continua

The user confirmed redistribution permission from the owner. Retain upstream provenance comments; use no Effectcn runtime, install-time service, or registry namespace. Preserve the Nova appearance and credential boundaries.

Canonical public `.md` pages each provided exactly one Installation source block. The five component snippets and class helper were vendored; the only changes were provenance, local imports, formatter and enforced private type syntax. The canonical Sign In composes the vendored builders with Nova classes. Credential fields use native field controls instead of the controlled Input wrapper so input events never put credential values in the model. Job-118 passed the expanded registry test (its RED showed the missing five dependencies), the real CLI install, typecheck, 3 native tests, build, Storybook build, real SQLite Chromium flow, and a clean CLI install of all 12 files with computed Nova light/dark styles and editable local override. Neither npm installs nor generated dependencies refer to Effectcn; the only links are provenance comments. Job-120 passed Docs (including parent theme propagation) and all 12 exact Storybook captures against the official Radix Nova reference: desktop/mobile × light/dark × ready/required-focus/invalid email. Pending and rejection are separately exercised through the fixture, not counted as exact screenshots. Initial final workspace lint (job-121) rejected the local wrapper name and a test variable shadowing; changed the import alias and test variable without behavior changes, then reinstalled Sign In. Independent verification matched the original snippet tokens (only mechanical adaptations), all 10 registry items, all 12 exact installed targets and Nova palette, and no runtime Effectcn URL. It found the clean consumer previously mounted Sign In even for the Auth item; the public probe now mounts the selected installed entry point and passed both variants. Job-124 found the live route’s mobile card 16 px wider than the reference due to its original 16 px horizontal padding. Browser RED showed 343 px vs 327 px with dark mode correct; job-125 passed both browser tests after using Nova’s 24 px gutter. Against the fresh production fixture, job-127 verified no differences in computed width, height, background, border, radius, shadow, foreground or font of shared controls across the four mode/viewport pairs. The app intentionally enables Remember me and omits inert preview actions, so whole-page pixel parity is not claimed for that route. Evidence: `examples/effect-ui-kit-example/.test-output/storybook-parity/` and `.test-output/example-vs-nova/`. Jobs 122 and 126 passed full workspace lint, formatting and the frozen lock; job-128 passed the final Storybook and static Docs build. The registry and real example work unit was committed as `e97e3da7` with Lefthook. Its committed-only native review at base `48a72707345189dffe160e485ce6cc2ffc22ed1e` stopped at preflight (`lens_context_budget_exceeded`; no authority created or consent requested). Provider says retrying exact evidence cannot succeed; smaller committed review candidates would be required. No replay or history rewrite. Job-131 confirmed the final rebuilt Storybook and Docs iframe: 12/12 exact card comparisons with zero changed pixels, and pending/rejection/acceptance behavior in Docs. No Neon connection, publication or extra auth flows.

### L17 — Real-example parity and local review split

ok puedes hacer split para que puedas hacer el review? el example http://127.0.0.1:3100/auth/sign-in aun no es parity con shadcn example tambien corre el example de shadcn para que puedas compararlo, tienes que usar los componentes que estamos documentado y vamos anadiendo la funcionalidad a medida que el slice es completado y despues mas adelante con el resto de features

Job-136 split the local tip into four commits with normal hooks. `695f89cf` has the exact tree of the earlier registry commit `e97e3da7`, `2e5adba5` has the exact tree of the earlier Docs commit `f35572b7`, and the only uncommitted path after the split was this task record. No worktree, push or extra branch. Splitting addresses candidate size; the observed missing `review-risk` configuration still prevents completed native review.

Job-133 isolated startup failed because Cloudflare's TypeScript config loader requires Node rather than Bun. Job-134 runs the actual React example with Node, an empty environment directory, synthetic values and no reachable DB. Job-135 captured both real pages (3000 and 3100, HTTP 200), with browser auth requests intercepted before reaching a backend. The real React route uses Username, enabled extra auth methods, and a header; it is not the standalone Storybook canvas. The Effect fixture had no header, p-6 on mobile, and a stale dark background on the running server. Browser RED reproduced the layout difference (327 vs 343 CSS px). Implemented the branded shell, responsive p-4/md:p-6 gutter, 75 px header, and centered Auth below it with Nova background tokens. The mounted Auth import and email/password flow were unchanged. Job-137 passed build, types, 3 native tests, 2 real Chromium tests with SQLite, and the registry graph. Job-139 compared both refreshed routes in all four viewport/mode combinations and matched header height, exact horizontal card position and width, card center, page and card colors, and initial required focus. The full screenshots still differ: shadcn enables Username and additional auth methods and header actions; Effect implements only email/password and includes Remember me. Never claim full-route pixel parity or enable the rest before their slices. Before/after screenshots and pixel masks: `examples/effect-ui-kit-example/.test-output/real-examples/`.

Screenshot inspection exposed a second in-scope bug: the installed Remember me indicator drew a check even when its accessible state was unchecked. Chromium RED reproduced it. Restored the upstream state utility `data-[unchecked]:hidden` in the Nova class override, then used the real CLI to reinstall. Job-141 passed the graph, types, 3 native tests, build and 2 browser tests; the indicator now follows the actual checked state. Job-143 refreshed the four real-route captures and their binary RGB masks; exact full-viewport differences remain (48,088 desktop light, 175,252 desktop dark, 46,872 mobile light, 159,071 mobile dark). The different card heights and shadcn-only controls are visible in the captures; the high dark counts include contrasting card/background areas. Job-142 passed workspace Oxlint, Oxfmt and `git diff --check`.

### L18 — Live-reference composition correction and review routing

ok arregla para que pase el review ademas [Image#14] aun no veo la paridad, el remember me no esta en shadcn ...

Routing decision: “No tocar la configuración global”. No read or write of the global routing store; no disabled review. Preserve the email/password route as the only functional flow; the reference-only actions are inert in the real example, and the installed component keeps the documented opt-in Remember me for consumers who need it.

ya coloque models a los reviewers reintenta

Fresh native STATUS reoffered the two shell reviewer slots. They ran, approved and acknowledged `review-22c8a5123dcadb19` (`0e9d0f9a`). The two findings were informational, not corrections. Docs `review-0f882527482290b0` ran all three slots and returned approval plus five informational findings; the coordinator then refused acknowledgement (`binding-drift` because HEAD includes the later shell commit). A fresh bound status selected the newer range rather than offering acknowledgement. No restart, checkout during active implementation, or replay. The original pre-split large registry candidate remains out of budget; no receipt is inferred for its smaller successors.

T22 worker RED showed missing actions/header and visible Remember me; its scoped GREEN and parent job-145 passed all four example checks, plus actual shadcn CLI reinstall, canonical byte agreement, build, types, full native tests, and registry graph. The installed Auth now uses the additive `exampleLayout` for the live route. All six non-email actions are inert; the older preview and the explicit Remember me option are unchanged. Independent source verification confirmed no auth transport/state/feature activation changes. Job-148 compared real routes on ports 3000 and 3100 with settled headers. Exact agreement across four settings on action order, card position and 551.5 CSS px height, width, header height and background; no Remember me, intact native email focus, and no request from inert controls in the Effect example. Pixel diffs remain: 10,620 desktop light, 13,447 desktop dark, 12,134 mobile light and 14,958 mobile dark. Email vs Username, devtools and inert header/details differ visually. Artifacts: `.test-output/real-examples/composition.json` and the PNG pairs/diffs. No cross-route real React authentication or Neon connection.

Job-150 passed workspace lint, registry/typecheck/build and Chromium after equivalent lint-only changes. Job-149 passed Storybook and static Docs builds; job-152 passed the actual Docs iframe preview and native checks but exact legacy raster had 9/12 zero-difference pairs (invalid desktop light 5 pixels, dark 9, mobile dark 30). Those intermittent corner differences were already seen before this live-only layout in L14/L15. Explicit CSS readiness probes timed out on the dark reference; verified matching light computed geometry/color and discarded the unsuccessful probe completely. The original comparator and zero-difference threshold are unchanged. Do not report strict legacy pixels green for this run.
