import { Link } from "@tanstack/react-router";
import type { AppPath } from "@/lib/paths";
import { type FeatureKey, useSchoolPlan } from "@/api/school";
import { useBranding, useDashboardStats } from "@/api/system";
import { SeatMark } from "@/components/logo";
import { useAuth } from "@/lib/auth";
import { ArrowUpRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

const TILES: Array<{
  key:
    | "departments_count"
    | "classes_count"
    | "courses_count"
    | "halls_count"
    | "students_count";
  label: string;
  to: AppPath;
  /** Admin-only routes/data — staff users should not see these tiles. */
  adminOnly?: boolean;
}> = [
  { key: "departments_count", label: "Departments", to: "/departments", adminOnly: true },
  { key: "classes_count", label: "Classes", to: "/classes" },
  { key: "courses_count", label: "Courses", to: "/courses" },
  { key: "halls_count", label: "Halls", to: "/halls", adminOnly: true },
  { key: "students_count", label: "Students", to: "/students" },
];

const OPS: Array<{ to: AppPath; label: string; hint: string; feature?: FeatureKey }> = [
  { to: "/timetable", label: "Timetable", hint: "Generate or review the session grid" },
  {
    to: "/distribution",
    label: "Distribution",
    hint: "Assign classes to halls by capacity",
    feature: "distribution",
  },
  {
    to: "/allocation",
    label: "Allocation",
    hint: "Place students seat by seat to prevent cheating",
    feature: "seat_allocation",
  },
  { to: "/jobs", label: "Jobs", hint: "Follow runs that are in progress" },
];

/** A bordered card with a header row: the dashboard's building block. */
function Panel({
  title,
  meta,
  children,
}: {
  title: string;
  meta?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="border border-border bg-card">
      <div className="flex h-12 items-center justify-between gap-4 border-b border-border px-5">
        <h2 className="text-[14px] font-medium">{title}</h2>
        {meta && <span className="text-[12px] text-muted-foreground">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const stats = useDashboardStats();
  const branding = useBranding();
  const today = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const visibleTiles = TILES.filter((t) => !t.adminOnly || user?.is_staff);
  const plan = useSchoolPlan();
  const ops = OPS.filter((op) => !op.feature || !plan.data || plan.data.features.includes(op.feature));
  // Static class strings so Tailwind can statically analyse them.
  const tileColsClass =
    visibleTiles.length >= 5
      ? "lg:grid-cols-5"
      : visibleTiles.length === 4
        ? "lg:grid-cols-4"
        : "lg:grid-cols-3";
  const opsColsClass = ops.length >= 4 ? "lg:grid-cols-4" : "lg:grid-cols-3";

  return (
    <div className="space-y-8">
      {/* Header: the school, today, and the session everything below belongs to */}
      <header className="flex flex-col gap-6 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-[13px] text-muted-foreground">{today}</p>
          <h1 className="mt-1 font-heading text-[1.75rem] font-medium leading-[1.15] tracking-[-0.01em] text-balance sm:text-[2rem]">
            {branding.data?.institution_name || "Overview"}
          </h1>
        </div>
        <dl className="shrink-0 sm:text-right">
          <dt className="flex items-center gap-2 text-[13px] text-muted-foreground sm:justify-end">
            <SeatMark />
            Active session
          </dt>
          {stats.isLoading ? (
            <Skeleton className="mt-1 h-7 w-40" />
          ) : (
            <dd className="mt-1 font-heading text-[1.5rem] font-medium leading-tight tabular-nums">
              {stats.data?.settings.session}
              <span className="ml-2 text-[15px] font-normal text-muted-foreground">
                {stats.data?.settings.semester}
              </span>
            </dd>
          )}
        </dl>
      </header>

      {/* Records */}
      <Panel title="Records">
        <div className={`grid grid-cols-2 gap-px bg-border sm:grid-cols-3 ${tileColsClass}`}>
          {visibleTiles.map(({ key, label, to }) => (
            <Link
              key={key}
              to={to}
              className="group flex flex-col gap-4 bg-card p-5 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
            >
              <span className="flex items-center justify-between text-[13px] text-muted-foreground">
                {label}
                <ArrowUpRight
                  className="size-4 text-muted-foreground/60 transition-colors group-hover:text-foreground"
                  strokeWidth={1.5}
                  aria-hidden
                />
              </span>
              {stats.isLoading ? (
                <Skeleton className="h-8 w-20" />
              ) : (
                <span className="font-heading text-[2rem] font-medium leading-none tabular-nums">
                  {(stats.data?.[key] ?? 0).toLocaleString()}
                </span>
              )}
            </Link>
          ))}
        </div>
      </Panel>

      {/* Operations */}
      <Panel title="Operations">
        <div className={`grid grid-cols-1 gap-px bg-border sm:grid-cols-2 ${opsColsClass}`}>
          {ops.map((op) => (
            <Link
              key={op.to}
              to={op.to}
              className="group flex flex-col gap-1 bg-card px-5 py-4 outline-none transition-colors hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-inset"
            >
              <span className="flex items-center justify-between text-[14px] font-medium">
                {op.label}
                <ArrowUpRight
                  className="size-4 text-muted-foreground/60 transition-colors group-hover:text-foreground"
                  strokeWidth={1.5}
                  aria-hidden
                />
              </span>
              <span className="text-[13px] leading-normal text-muted-foreground">{op.hint}</span>
            </Link>
          ))}
        </div>
      </Panel>

      {/* Shared courses (admin) */}
      {user?.is_staff && (stats.data?.shared_courses_count ?? 0) > 0 && (
        <Panel
          title="Shared courses"
          meta={<span className="font-mono tabular-nums">{stats.data?.shared_courses_count} across departments</span>}
        >

          {(() => {
            const courses = stats.data?.shared_courses ?? [];
            const courseTotals = courses.map((c) =>
              c.departments.reduce((n, d) => n + d.classes.filter(Boolean).length, 0),
            );
            const maxClasses = Math.max(1, ...courseTotals);

            return (
              <>
                <div className="flex items-baseline justify-between gap-4 border-b border-border px-5 py-3">
                  <p className="max-w-2xl text-[13px] leading-normal text-muted-foreground">
                    Courses taken by more than one department. Each block is one department's share of
                    the course's classes.
                  </p>
                  <span className="shrink-0 font-mono text-[12px] tabular-nums text-muted-foreground">
                    0 to {maxClasses} classes
                  </span>
                </div>

                <ol className="divide-y divide-border">
                  {courses.map((c, idx) => {
                    const total = courseTotals[idx];
                    const widthPct = (total / maxClasses) * 100;
                    const segments = c.departments
                      .map((d) => ({ name: d.name, cls: d.classes.filter(Boolean).length }))
                      .filter((s) => s.cls > 0);
                    return (
                      <li
                        key={c.code}
                        className="grid items-center gap-x-4 px-5 py-3"
                        style={{ gridTemplateColumns: "minmax(0, 14rem) minmax(0, 1fr) 2.5rem" }}
                      >
                        <span className="min-w-0">
                          <span className="block font-mono text-[12px] tabular-nums">{c.code}</span>
                          <span className="block truncate text-[12px] text-muted-foreground" title={c.name}>
                            {c.name}
                          </span>
                        </span>

                        {/* One block per department, separated like seats in a row */}
                        <div className="h-6 bg-muted">
                          <div className="flex h-full gap-0.5" style={{ width: `${widthPct}%` }}>
                            {segments.map((s) => (
                              <span
                                key={s.name}
                                title={`${s.name}: ${s.cls === 1 ? "1 class" : `${s.cls} classes`}`}
                                className="h-full transition-opacity hover:opacity-80"
                                style={{ flexGrow: s.cls, flexBasis: 0, backgroundColor: "var(--brand-strong)" }}
                              />
                            ))}
                          </div>
                        </div>

                        <span className="text-right font-mono text-[12px] tabular-nums text-muted-foreground">
                          {total}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </>
            );
          })()}
        </Panel>
      )}
    </div>
  );
}
