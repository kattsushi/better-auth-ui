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

function actions(props: UserButtonProps) {
  const authenticated = !!props.user
  const mode = authenticated ? "authenticated" : "unauthenticated"
  const menu: { value: string; label: string; href: string }[] = []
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
        href: props.settingsHref
      })
    if (props.signOutHref)
      menu.push({
        value: "sign-out",
        label: "Sign Out",
        href: props.signOutHref
      })
  } else {
    if (props.signInHref)
      menu.push({ value: "sign-in", label: "Sign In", href: props.signInHref })
    if (props.signUpHref)
      menu.push({ value: "sign-up", label: "Sign Up", href: props.signUpHref })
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
              "inline-flex min-w-0 cursor-pointer items-center gap-2 outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
              iconOnly
                ? "rounded-full"
                : "rounded-lg px-2.5 py-2.5 hover:bg-accent",
              className
            )
            .children(
              iconOnly || (!user && !pending)
                ? renderUserAvatar(h, avatarProps)
                : renderUserView(h, avatarProps),
              !iconOnly &&
                !user &&
                !pending &&
                h.span.class("text-sm").children("Account"),
              !iconOnly &&
                h.svg
                  .attrs({
                    "aria-hidden": "true",
                    viewBox: "0 0 24 24",
                    fill: "none",
                    stroke: "currentColor",
                    "stroke-width": "2",
                    "stroke-linecap": "round",
                    "stroke-linejoin": "round"
                  })
                  .class("ml-auto size-4 shrink-0")
                  .children(h.path.attr("d", "m7 10 5-5 5 5M7 14l5 5 5-5"))
            ),
          menu
            .positioner(h.div.class("m-0 border-0 bg-transparent p-0"))
            .children(
              menu
                .popup(h.div)
                .class(
                  "min-w-40 max-w-[48svw] rounded-lg bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 md:min-w-56"
                )
                .children(
                  user &&
                    h.div
                      .class("px-2 py-1.5")
                      .children(UserView(h, { props: { user } })),
                  user &&
                    items.length > 0 &&
                    menu.separator(h.div).class("my-1 h-px bg-border"),
                  ...items.map(({ value, href, label }) =>
                    menu
                      .linkItem({
                        element: h.a.attr("href", href),
                        value,
                        closeOnClick: true
                      })
                      .class(
                        "flex cursor-pointer rounded-md px-2 py-1.5 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                      )
                      .children(label)
                  )
                )
            )
        )
    })
  }
})
