import type { Preview } from "@storybook/html-vite"

const preview: Preview = {
  globalTypes: {
    mode: {
      description: "Color mode",
      toolbar: {
        title: "Mode",
        icon: "mirror",
        items: [
          { value: "inherit", title: "Inherit" },
          { value: "light", title: "Light", icon: "sun" },
          { value: "dark", title: "Dark", icon: "moon" }
        ],
        dynamicTitle: true
      }
    }
  },
  initialGlobals: { mode: "inherit" },
  parameters: { backgrounds: { disable: true } },
  decorators: [
    (story, context) => {
      const mode: unknown = context.globals["mode"]
      const root = document.documentElement
      if (mode === "light" || mode === "dark") {
        root.classList.toggle("dark", mode === "dark")
        root.dataset["theme"] = mode
      } else if (
        window.parent === window ||
        document.referrer.includes("/storybook/")
      ) {
        root.classList.toggle(
          "dark",
          window.matchMedia("(prefers-color-scheme: dark)").matches
        )
        delete root.dataset["theme"]
      }
      return story()
    }
  ]
}

export default preview
