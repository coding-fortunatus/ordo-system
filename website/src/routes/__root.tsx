import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRoute,
} from "@tanstack/react-router";
import styles from "@/index.css?url";

// Bump when the icons change: Chrome caches favicons per page URL and will
// otherwise keep showing (or swap back to) the old one.
const ICON_VERSION = "4";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0" },
      { name: "color-scheme", content: "light" },
      { title: "Ordo | Exam scheduling, hall distribution & seat allocation" },
      {
        name: "description",
        content:
          "Ordo schedules, distributes, seats, and documents every exam. Automated timetable generation, hall distribution, seat allocation, and broadsheet exports.",
      },
    ],
    links: [
      { rel: "stylesheet", href: styles },
      { rel: "icon", type: "image/svg+xml", href: `/favicon.svg?v=${ICON_VERSION}` },
      { rel: "icon", type: "image/png", sizes: "64x64", href: `/favicon-32.png?v=${ICON_VERSION}` },
      { rel: "apple-touch-icon", href: `/apple-touch-icon.png?v=${ICON_VERSION}` },
    ],
  }),
  component: RootComponent,
});

function RootComponent() {
  return (
    // The opening script (v2/motion/opening.ts) marks <html> before hydration.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
