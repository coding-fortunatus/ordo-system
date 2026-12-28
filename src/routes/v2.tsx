import type { ReactNode } from "react";
import { Outlet, createFileRoute, useRouter } from "@tanstack/react-router";
import NotFound from "@/v2/pages/NotFound";
import Problem from "@/v2/pages/Problem";
import styles from "@/v2/styles/v2.css?url";

function Site({ children }: { children: ReactNode }) {
  return <div data-site="v2">{children}</div>;
}

/** The redesigned site, served beside the current one until the switch-over. */
export const Route = createFileRoute("/v2")({
  head: () => ({
    meta: [{ name: "robots", content: "noindex, nofollow" }],
    links: [{ rel: "stylesheet", href: styles }],
  }),
  component: () => (
    <Site>
      <Outlet />
    </Site>
  ),
  notFoundComponent: () => (
    <Site>
      <NotFound />
    </Site>
  ),
  errorComponent: function RouteProblem({ reset }) {
    const router = useRouter();
    return (
      <Site>
        <Problem
          onRetry={() => {
            reset();
            void router.invalidate();
          }}
        />
      </Site>
    );
  },
});
