import {
  type AdditionalField,
  type AuthConfig,
  type AuthConfigOptions,
  type AuthPluginBase,
  type AuthPluginLocalizationContext,
  resolveAuthConfig
} from "@better-auth-ui/core"
import { Context, Layer } from "effect"

type PluginField = Omit<AdditionalField, "required"> & {
  readonly required?: boolean | undefined
}

type PluginInput = Omit<
  AuthPluginBase,
  "additionalFields" | "_localizationResolver"
> & {
  readonly additionalFields?: readonly PluginField[]
  readonly _localizationResolver?: (
    plugin: AuthPluginBase,
    context: AuthPluginLocalizationContext
  ) => PluginInput
}

export type AuthLayerOptions = Pick<
  AuthConfigOptions,
  "authClient" | "locale" | "localization"
> & {
  /** Advisory UI only; does not configure Better Auth's password policy. */
  readonly emailAndPassword?: Readonly<
    Pick<AuthConfig["emailAndPassword"], "strengthMeter">
  >
  readonly plugins?: readonly PluginInput[]
  readonly additionalFields?: readonly AdditionalField[]
}

type AuthSettingsValue = Readonly<
  Pick<AuthConfig, "authClient" | "locale" | "localization">
> & {
  readonly emailAndPassword?: { readonly strengthMeter: boolean }
  readonly plugins: readonly AuthPluginBase[]
  readonly additionalFields: readonly AdditionalField[]
}

/** Configuration resolved once for the provided Effect UI root. */
export class AuthSettings extends Context.Service<
  AuthSettings,
  AuthSettingsValue
>()("@better-auth-ui/effect-ui/AuthSettings") {
  /** Reuses Core defaults and plugin resolution without installing auth commands. */
  static layer(options: AuthLayerOptions): Layer.Layer<AuthSettings> {
    return Layer.sync(AuthSettings, () => {
      const {
        additionalFields: appFields,
        emailAndPassword: emailOptions,
        plugins: appPlugins,
        ...config
      } = options
      const strengthMeter = emailOptions?.strengthMeter
      const {
        authClient,
        locale,
        localization,
        emailAndPassword,
        plugins,
        additionalFields
      } = resolveAuthConfig({
        ...config,
        ...(strengthMeter !== undefined && {
          emailAndPassword: { strengthMeter }
        }),
        plugins: appPlugins?.map((plugin) => normalizePlugin(plugin)) ?? [],
        ...(appFields && { additionalFields: [...appFields] })
      })
      return {
        authClient,
        locale,
        localization,
        emailAndPassword: {
          strengthMeter: emailAndPassword.strengthMeter !== false
        },
        plugins,
        additionalFields: additionalFields ?? []
      }
    })
  }
}

function normalizePlugin({
  additionalFields,
  _localizationResolver,
  _localizationOverrides,
  ...metadata
}: PluginInput): AuthPluginBase {
  const plugin: AuthPluginBase = {
    ...metadata,
    ...(additionalFields && {
      // Core factories can infer `required?: undefined` on optional fields.
      additionalFields: additionalFields.map(({ required, ...field }) =>
        required === undefined ? field : { ...field, required }
      )
    }),
    ...(_localizationResolver && {
      _localizationResolver: (localized, context) =>
        normalizePlugin(_localizationResolver(localized, context))
    })
  }
  if (_localizationOverrides) {
    // Core factories store explicit overrides on a non-enumerable property.
    Object.defineProperty(plugin, "_localizationOverrides", {
      value: _localizationOverrides
    })
  }
  return plugin
}
