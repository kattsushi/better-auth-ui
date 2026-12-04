import { UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { makeTabs, Menu } from "effect/ui/kit"
import { Schema } from "effect"
import { renderUserAvatar, UserIdentity } from "./user-avatar"
import { renderUserView, UserView } from "./user-view"

const UserButtonLink = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  href: Schema.String,
  visibility: Schema.optional(
    Schema.Literals(["authenticated", "unauthenticated", "always"])
  )
})

const ThemeValue = Schema.Literals(["system", "light", "dark"])
export type UserTheme = typeof ThemeValue.Type

const ThemeTabs = makeTabs({ value: ThemeValue })
const themeRefs = {
  system: Html.ref("SystemThemeTab", "button"),
  light: Html.ref("LightThemeTab", "button"),
  dark: Html.ref("DarkThemeTab", "button")
} as const
const themeOptions = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" }
] as const

const UserButtonPropsSchema = Schema.Struct({
  theme: Schema.optional(ThemeValue),
  user: Schema.optional(UserIdentity),
  isPending: Schema.optional(Schema.Boolean),
  className: Schema.optional(Schema.String),
  size: Schema.optional(Schema.Literals(["default", "icon"])),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
  side: Schema.optional(Schema.Literals(["top", "right", "bottom", "left"])),
  sideOffset: Schema.optional(Schema.Number),
  hideSettings: Schema.optional(Schema.Boolean),
  links: Schema.optional(Schema.Array(UserButtonLink)),
  settingsHref: Schema.optional(Schema.String),
  signInHref: Schema.optional(Schema.String),
  signUpHref: Schema.optional(Schema.String),
  signOutHref: Schema.optional(Schema.String)
})

export type UserButtonProps = typeof UserButtonPropsSchema.Type

export const UserButtonEvent = UiSchema.TaggedEnum({
  ThemeChanged: { theme: ThemeValue }
})

const Message = UiSchema.TaggedEnum({
  Opened: {},
  Closed: {},
  ChangedTheme: { theme: ThemeValue },
  HighlightedTheme: { byKeyboard: Schema.Boolean },
  FocusedTheme: { theme: ThemeValue },
  SettledThemeFocus: {}
})

const icons = {
  chevrons: ["m7 10 5-5 5 5", "m7 14 5 5 5-5"],
  palette: [
    "M12 3a9 9 0 1 0 0 18h1.5a1.5 1.5 0 0 0 0-3 1.5 1.5 0 0 1 0-3H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z",
    "M7.5 12h.01M9 7.5h.01M14 7h.01M17.5 10h.01"
  ],
  system: ["M4 4h16a1 1 0 0 1 1 1v11H3V5a1 1 0 0 1 1-1z", "M12 16v4m-4 0h8"],
  light: [
    "M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z",
    "M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"
  ],
  dark: ["M20.95 13.35A9 9 0 0 1 10.65 3.05 9 9 0 1 0 20.95 13.35z"],
  settings: [
    "M12.22 2h-.44a2 2 0 0 0-2 2v.18c0 .72-.38 1.38-1 1.74l-.42.24a2 2 0 0 1-2 0l-.16-.09a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.16.09a2 2 0 0 1 1 1.74v.48a2 2 0 0 1-1 1.74l-.16.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.16-.09a2 2 0 0 1 2 0l.42.24c.62.36 1 1.02 1 1.74V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18c0-.72.38-1.38 1-1.74l.42-.24a2 2 0 0 1 2 0l.16.09a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.16-.09a2 2 0 0 1-1-1.74v-.48a2 2 0 0 1 1-1.74l.16-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.16.09a2 2 0 0 1-2 0l-.42-.24a2 2 0 0 1-1-1.74V4a2 2 0 0 0-2-2z",
    "M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0"
  ],
  signIn: [
    "M10 17l5-5-5-5",
    "M15 12H3",
    "M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"
  ],
  signOut: [
    "M10 17l5-5-5-5",
    "M15 12h6",
    "M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4"
  ],
  signUp: [
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",
    "M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
    "M19 8v6m-3-3h6"
  ]
} as const

type UserMenuIcon = keyof typeof icons

// Use the same 24px, 2px-stroke icon treatment as the Nova reference.
function icon<Msg>(h: Html.H<Msg>, name: UserMenuIcon, className: string) {
  return h.svg
    .attrs({
      "aria-hidden": "true",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "2",
      "stroke-linecap": "round",
      "stroke-linejoin": "round"
    })
    .class("pointer-events-none size-4 shrink-0", className)
    .children(...icons[name].map((path) => h.path.attr("d", path)))
}

const menuItemClass =
  "relative flex cursor-default items-center gap-1.5 rounded-md px-1.5 py-1 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"

function actions(props: UserButtonProps) {
  const authenticated = !!props.user
  const mode = authenticated ? "authenticated" : "unauthenticated"
  const menu: {
    value: string
    label: string
    href: string
    glyph?: UserMenuIcon
  }[] = []
  for (const link of props.links ?? []) {
    if (
      link.visibility &&
      link.visibility !== "always" &&
      link.visibility !== mode
    )
      continue
    menu.push({
      value: `custom:${link.id}`,
      label: link.label,
      href: link.href
    })
  }
  if (authenticated) {
    if (!props.hideSettings && props.settingsHref)
      menu.push({
        value: "settings",
        label: "Settings",
        href: props.settingsHref,
        glyph: "settings"
      })
    if (props.theme) menu.push({ value: "theme", label: "Theme", href: "" })
    if (props.signOutHref)
      menu.push({
        value: "sign-out",
        label: "Sign Out",
        href: props.signOutHref,
        glyph: "signOut"
      })
  } else {
    if (props.signInHref)
      menu.push({
        value: "sign-in",
        label: "Sign In",
        href: props.signInHref,
        glyph: "signIn"
      })
    if (props.signUpHref)
      menu.push({
        value: "sign-up",
        label: "Sign Up",
        href: props.signUpHref,
        glyph: "signUp"
      })
    if (props.theme) menu.push({ value: "theme", label: "Theme", href: "" })
  }
  return menu
}

export const UserButton = Html.component({
  name: "UserButton",
  model: Schema.Struct({
    open: Schema.Boolean,
    themeHighlightedByKeyboard: Schema.Boolean
  }),
  message: Message,
  events: UserButtonEvent,
  props: UserButtonPropsSchema
}).make({
  init: () => ({ open: false, themeHighlightedByKeyboard: false }),
  update: {
    Opened: () => ({ open: true, themeHighlightedByKeyboard: false }),
    Closed: () => ({ open: false, themeHighlightedByKeyboard: false }),
    ChangedTheme: ($, { theme }) =>
      $.emit(UserButtonEvent.ThemeChanged({ theme })),
    HighlightedTheme: ($, { byKeyboard }) =>
      $.evolve({ themeHighlightedByKeyboard: byKeyboard }),
    FocusedTheme: ($, { theme }) =>
      $.model.themeHighlightedByKeyboard
        ? $.evolve({ themeHighlightedByKeyboard: false }).run(
            HtmlCommand.focus(themeRefs[theme], () =>
              Message.SettledThemeFocus()
            )
          )
        : $.model,
    SettledThemeFocus: ($) => $.model
  },
  view: (h, { open }) => {
    const { align, side, sideOffset, user, size, className, isPending, theme } =
      h.props
    const pending = !!isPending && !user
    const items = pending ? [] : actions(h.props)
    const iconOnly = size === "icon"
    const avatarProps = { ...(user && { user }), isPending: pending }
    const disabled = items.length === 0
    return Menu(h, {
      props: {
        open: open && !disabled,
        items,
        disabled,
        align: align ?? "end",
        side: side ?? "bottom",
        sideOffset: sideOffset ?? 4
      },
      onEmit: {
        RequestedOpen: () => Message.Opened(),
        RequestedClose: () => Message.Closed(),
        Picked: () => undefined,
        Highlighted: ({ value, reason }) =>
          theme
            ? Message.HighlightedTheme({
                byKeyboard: value === "theme" && reason === "keyboard"
              })
            : undefined,
        RequestedQuery: () => undefined,
        Settled: () => undefined
      },
      view: (menu) =>
        h.div.class("inline-flex").children(
          menu
            .trigger({
              element: h.button.attrs({
                type: "button",
                "aria-label": "Account"
              })
            })
            .class(
              "inline-flex min-w-0 cursor-pointer items-center justify-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-default",
              iconOnly
                ? "rounded-full"
                : "gap-1.5 rounded-lg border border-transparent bg-clip-padding px-2.5 py-2.5 text-sm font-normal whitespace-nowrap transition-all select-none hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
              className
            )
            .children(
              iconOnly || (!user && !pending)
                ? renderUserAvatar(h, avatarProps)
                : renderUserView(h, avatarProps),
              !iconOnly &&
                !user &&
                !pending &&
                h.span
                  .class("grid flex-1 text-left text-sm/tight")
                  .children("Account"),
              !iconOnly && icon(h, "chevrons", "ml-auto")
            ),
          menu
            .positioner(h.div.class("m-0 border-0 bg-transparent p-0"))
            .children(
              menu
                .popup(h.div)
                .class(
                  "max-h-(--available-height) w-(--anchor-width) min-w-40 max-w-[48svw] origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 md:min-w-56"
                )
                .children(
                  user &&
                    h.div
                      .class(
                        "px-1.5 py-1 text-sm font-normal text-muted-foreground"
                      )
                      .children(UserView(h, { props: { user } })),
                  user &&
                    items.some(({ value }) => value !== "sign-out") &&
                    menu.separator(h.div).class("-mx-1 my-1 h-px bg-border"),
                  ...items.flatMap(({ value, href, label, glyph }) => [
                    value === "sign-out" &&
                      menu.separator(h.div).class("-mx-1 my-1 h-px bg-border"),
                    value === "theme" && theme
                      ? menu
                          .item({
                            // Menu applies focus after emitting Highlighted.
                            element: h.div.on(
                              "focus",
                              Message.FocusedTheme({ theme })
                            ),
                            value,
                            closeOnClick: false
                          })
                          .class(menuItemClass)
                          .children(
                            icon(h, "palette", "text-muted-foreground"),
                            h.span.children(label),
                            ThemeTabs(h, {
                              props: {
                                value: theme,
                                tabs: themeOptions,
                                activateOnFocus: true
                              },
                              onEmit: {
                                Selected: ({ value: selected }) =>
                                  Message.ChangedTheme({ theme: selected })
                              },
                              view: (tabs) =>
                                tabs
                                  .root(h.div)
                                  .class("ml-auto")
                                  .children(
                                    tabs
                                      .list(h.div.attr("aria-label", "Theme"))
                                      .class(
                                        "inline-flex h-6 items-center gap-0.5 rounded-md bg-muted p-0.5 text-muted-foreground"
                                      )
                                      .children(
                                        ...themeOptions.map(
                                          ({
                                            value: choice,
                                            label: description
                                          }) =>
                                            tabs
                                              .tab({
                                                element: h.button
                                                  .ref(themeRefs[choice])
                                                  .attrs({
                                                    type: "button",
                                                    "aria-label": description
                                                  }),
                                                value: choice
                                              })
                                              .class(
                                                "inline-flex size-5 cursor-pointer items-center justify-center rounded-sm outline-none aria-selected:bg-background aria-selected:text-foreground focus-visible:ring-1 focus-visible:ring-ring [&_svg]:size-3"
                                              )
                                              .children(icon(h, choice, ""))
                                        )
                                      )
                                  )
                            })
                          )
                      : menu
                          .linkItem({
                            element: h.a.attr("href", href),
                            value,
                            closeOnClick: true
                          })
                          .class(menuItemClass)
                          .children(
                            glyph && icon(h, glyph, "text-muted-foreground"),
                            label
                          )
                  ])
                )
            )
        )
    })
  }
})
