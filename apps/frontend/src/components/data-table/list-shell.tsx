import type { CSSProperties, ReactNode } from "react";
import { Search } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Input } from "@ordo/ui/components/input";
import { Alert, AlertDescription } from "@ordo/ui/components/alert";
import { EmptyState } from "@ordo/ui/components/seats";
import { Skeleton } from "@ordo/ui/components/skeleton";
import { extractErrorEnvelope } from "@/lib/api";

interface Props {
  /** The section chip, "<sidebar group> · <page>" (or "Console · <group>"). */
  section: string;
  title: string;
  description?: string;
  toolbar?: ReactNode;
  query?: string;
  onQueryChange?: (q: string) => void;
  searchPlaceholder?: string;
  isLoading: boolean;
  error: unknown;
  isEmpty: boolean;
  emptyMessage?: string;
  children: ReactNode;
  pagination?: ReactNode;
  filters?: ReactNode;
  /** Figures shown between the header and the list. */
  summary?: ReactNode;
}

export function ListShell({
  section,
  title,
  description,
  toolbar,
  query,
  onQueryChange,
  searchPlaceholder = "Search",
  isLoading,
  error,
  isEmpty,
  emptyMessage = "No records found.",
  children,
  pagination,
  filters,
  summary,
}: Props) {
  return (
    <div className="space-y-10">
      <PageHeader section={section} title={title} description={description} actions={toolbar} />

      {summary}

      {/* Toolbar row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[12px] text-muted-foreground">
            All {title.toLowerCase()}
          </span>
          {filters}
        </div>
        {onQueryChange && (
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
              strokeWidth={2}
            />
            <Input
              placeholder={searchPlaceholder}
              className="h-9 pl-9 font-mono text-[12px]"
              value={query ?? ""}
              onChange={(e) => onQueryChange(e.target.value)}
            />
          </div>
        )}
      </div>

      {/* Body card */}
      <div className="overflow-hidden rounded-none border border-[color:var(--border)] bg-card">
        {error ? (
          <Alert variant="destructive" className="m-4">
            <AlertDescription>
              {extractErrorEnvelope(error).detail}
            </AlertDescription>
          </Alert>
        ) : null}
        {isLoading ? (
          <div className="space-y-2 p-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton
                key={i}
                className="h-10 w-full"
                style={{ "--anim-delay": `${i * 90}ms` } as CSSProperties}
              />
            ))}
          </div>
        ) : isEmpty ? (
          <EmptyState title="No records">{emptyMessage}</EmptyState>
        ) : (
          <div className="animate-page-in">{children}</div>
        )}
        {pagination && (
          <div className="border-t border-[color:var(--border)] bg-[color:var(--muted)]/40 px-4 py-3">
            {pagination}
          </div>
        )}
      </div>
    </div>
  );
}
