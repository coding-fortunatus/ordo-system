import { Outlet, createFileRoute } from "@tanstack/react-router";
import NotFound from "@/v2/pages/NotFound";
import styles from "@/v2/styles/v2.css?url";

/** The redesigned site, served beside the current one until the switch-over. */
export const Route = createFileRoute("/v2")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
    links: [{ rel: "stylesheet", href: styles }],
  }),
  component: () => (
    <div data-site="v2">
      <Outlet />
    </div>
  ),
  notFoundComponent: () => (
    <div data-site="v2">
      <NotFound />
    </div>
  ),
});
