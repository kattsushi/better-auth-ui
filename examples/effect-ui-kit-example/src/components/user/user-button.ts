import { UiSchema } from "@effect/ui"
import { Html } from "@effect/ui/html"
import { Menu } from "@effect/ui-kit"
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

const UserButtonPropsSchema = Schema.Struct({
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

const Message = UiSchema.TaggedEnum({ Opened: {}, Closed: {} })

const icons = {
  chevrons: ["m7 10 5-5 5 5", "m7 14 5 5 5-5"],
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
  }
  return menu
}

export const UserButton = Html.component({
  name: "UserButton",
  model: Schema.Boolean,
  message: Message,
  props: UserButtonPropsSchema
}).make({
  init: () => false,
  update: { Opened: () => true, Closed: () => false },
  view: (h, open) => {
    const { align, side, sideOffset, user, size, className, isPending } =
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
        Highlighted: () => undefined,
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
                    menu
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
