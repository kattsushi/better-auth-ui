import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import { ToastProvider } from "@effect/ui-kit"

/** Render once near the application root, with the app in the view closure. */
export function Toaster<Msg, R>(
  h: Html.H<Msg>,
  view: () => View.Content<Msg, R>
) {
  return ToastProvider(h, {
    view: (parts) =>
      h.div.class("contents").children(
        view(),
        parts
          .viewport(
            h.div.class(
              "fixed inset-auto right-3 bottom-3 m-0 flex max-h-[calc(100dvh-1.5rem)] w-[min(24rem,calc(100vw-1.5rem))] flex-col-reverse gap-2 overflow-auto border-0 bg-transparent p-1 text-foreground outline-none empty:pointer-events-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            )
          )
          .children(
            parts.toasts.map((toast) =>
              parts
                .root({
                  element: h.div.class(
                    "rounded-lg border border-border bg-popover text-popover-foreground shadow-md outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-limited:hidden data-ending-style:pointer-events-none data-starting-style:opacity-0 data-ending-style:opacity-0 motion-safe:transition-opacity motion-safe:duration-150"
                  ),
                  toast
                })
                .children(
                  parts
                    .content({
                      element: h.div.class(
                        "flex items-start justify-between gap-3 p-3"
                      ),
                      toast
                    })
                    .children(
                      h.div
                        .class("flex min-w-0 flex-col gap-1 wrap-break-word")
                        .children(
                          toast.title !== undefined &&
                            parts
                              .title({
                                element: h.strong.class("text-sm font-medium"),
                                toast
                              })
                              .children(toast.title),
                          toast.description !== undefined &&
                            parts
                              .description({
                                element: h.p.class(
                                  "text-sm text-muted-foreground"
                                ),
                                toast
                              })
                              .children(toast.description)
                        ),
                      parts
                        .close({
                          element: h.button
                            .attr("aria-label", "Dismiss notification")
                            .class(
                              "inline-grid size-8 shrink-0 place-items-center rounded-md text-lg leading-none text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                            ),
                          toast
                        })
                        .children(
                          h.span.attr("aria-hidden", "true").children("×")
                        )
                    )
                )
            )
          )
      )
  })
}
