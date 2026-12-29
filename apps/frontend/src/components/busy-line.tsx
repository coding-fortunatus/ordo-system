import { useEffect, useState } from "react";
import { useIsMutating } from "@tanstack/react-query";
import { useRouterState } from "@tanstack/react-router";

/** Quick work finishes before this, so the line never flickers. */
const PATIENCE_MS = 150;

/**
 * A thin line along the top of the window while a page is opening or a
 * change is being saved, on both dashboards.
 */
export function BusyLine() {
  const opening = useRouterState({ select: (state) => state.isLoading });
  const saving = useIsMutating() > 0;
  const busy = opening || saving;
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!busy) return setShown(false);
    const timer = setTimeout(() => setShown(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, [busy]);

  if (!shown) return null;
  return (
    <div
      aria-hidden
      className="wipe-across pointer-events-none fixed inset-x-0 top-0 z-[110] h-0.5 overflow-hidden bg-muted [--wipe:var(--brand)]"
    />
  );
}
