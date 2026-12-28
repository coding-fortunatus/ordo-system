import { createFileRoute } from "@tanstack/react-router";
import type { DemoKind } from "@/lib/site-api";
import { DEMO_HEAD, readDemoKind } from "@/v2/content/demo";
import { pageHead } from "@/v2/pageHead";
import Demo from "@/v2/pages/Demo";

export const Route = createFileRoute("/v2/demo")({
  // ?kind=setup or ?kind=question opens the page on that choice.
  validateSearch: (search: Record<string, unknown>): { kind?: DemoKind } => {
    const kind = readDemoKind(search.kind);
    return kind ? { kind } : {};
  },
  head: () => pageHead("Book a demo", DEMO_HEAD.lead),
  component: function DemoRoute() {
    const { kind = "demo" } = Route.useSearch();
    const navigate = Route.useNavigate();
    return (
      <Demo
        kind={kind}
        onKindChange={(next) =>
          navigate({ search: next === "demo" ? {} : { kind: next }, replace: true, resetScroll: false })
        }
      />
    );
  },
});
