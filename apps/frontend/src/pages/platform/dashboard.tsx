import type { CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CircleCheck,
  LifeBuoy,
  type LucideIcon,
  Plus,
  Trash2,
  PauseCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  type AttentionKind,
  type PlatformOverview,
  type SchoolStatus,
  usePlatformOverview,
} from "@/api/platform";
import { PageHeader } from "@/components/layout/page-header";
import { SeatMark } from "@ordo/ui/components/logo";
import { TrendChart } from "@/components/trend-chart";
import { Alert, AlertDescription } from "@ordo/ui/components/alert";
import { buttonVariants } from "@ordo/ui/components/button";
import { Skeleton } from "@ordo/ui/components/skeleton";
import { extractErrorEnvelope } from "@/lib/api";
import { isPlatformOwner, usePlatformAuth } from "@/lib/platform-auth";
import { cn } from "@ordo/ui/lib/utils";
import { ACTION_LABELS } from "./audit";
import { SchoolStatusBadge, formatDay } from "./schools";
import { formatBytes as formatSize, formatCount, formatRelative, formatTime } from "@/lib/format";
import { Stat, StatGrid } from "@/components/stat";

const LABEL = "text-[12px] text-muted-foreground";

function timeAgo(iso: string) {
  return formatRelative(iso);
}

/** A square bordered panel with a title row, the dashboard's building block. */
function Panel({
  title,
  action,
  className,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("animate-page-in flex flex-col border border-[color:var(--border)] bg-card", className)}>
      <div className="flex h-12 shrink-0 items-center justify-between gap-4 border-b border-[color:var(--border)] px-5">
        <h2 className="text-[14px] font-medium">{title}</h2>
        {action}
      </div>
      <div className="flex-1">{children}</div>
    </section>
  );
}

function PanelLink({ to, children }: { to: "/console/schools" | "/console/audit" | "/console/plans"; children: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-1 text-[12px] text-muted-foreground transition-colors hover:text-foreground"
    >
      {children}
      <ArrowUpRight className="size-3.5" strokeWidth={1.5} />
    </Link>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="px-5 py-8 text-center text-[13px] text-muted-foreground">{children}</p>;
}

/* ---------------------------------------------------------------- tiles */

/* ---------------------------------------------------------------- backup */

function formatBytes(bytes: number | null) {
  return formatSize(bytes, "size unknown");
}

function BackupHealth({ backup }: { backup: PlatformOverview["backup"] }) {
  const healthy = !backup.stale;
  return (
    <div className="space-y-4 px-5 py-4">
      <div className="flex items-start gap-3">
        {healthy ? (
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
        ) : (
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" strokeWidth={1.5} aria-hidden />
        )}
        <div className="text-[13px]">
          <p className="font-medium">
            {healthy ? "Backed up" : backup.last_success ? "Backup is overdue" : "No backup yet"}
          </p>
          <p className="text-muted-foreground">
            {backup.last_success
              ? `Last good backup ${timeAgo(backup.last_success.started_at)}, ${formatBytes(backup.last_success.size_bytes)}`
              : backup.configured
                ? "The backup service hasn't reported a successful run"
                : "BACKUP_BUCKET isn't set, so backups aren't running"}
          </p>
          {backup.last_run && !backup.last_run.ok && (
            <p className="mt-1 line-clamp-2 font-mono text-[11px] text-destructive">
              Last attempt failed: {backup.last_run.error.split("\n").filter(Boolean).at(-1)}
            </p>
          )}
        </div>
      </div>
      {backup.recent.length > 0 && (
        <div>
          <p className={cn(LABEL, "mb-2")}>Last {backup.recent.length} attempts</p>
          <ul className="flex gap-0.5" aria-label="Recent backup attempts, oldest first">
            {backup.recent.map((run, i) => (
              <li
                key={run.started_at}
                style={{ "--anim-delay": `${i * 30}ms` } as CSSProperties}
                title={`${formatDay(run.started_at)}: ${run.ok ? `ok, ${formatBytes(run.size_bytes)}` : "failed"}`}
                className={cn("animate-seat-in h-6 flex-1", run.ok ? "bg-[color:var(--brand-strong)]" : "bg-destructive")}
              >
                <span className="sr-only">
                  {formatDay(run.started_at)} {run.ok ? "succeeded" : "failed"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- lists */

const STATUS_ORDER: SchoolStatus[] = [
  "active",
  "provisioning",
  "suspended",
  "pending_deletion",
  "failed",
  "purged",
];

function StatusBreakdown({ byStatus }: { byStatus: Record<SchoolStatus, number> }) {
  const rows = STATUS_ORDER.filter((s) => byStatus[s] > 0);
  if (!rows.length) return <Empty>No schools yet</Empty>;
  return (
    <ul className="divide-y divide-[color:var(--border)]">
      {rows.map((status) => (
        <li key={status} className="flex h-11 items-center justify-between px-5">
          <SchoolStatusBadge status={status} />
          <span className="font-mono text-[13px] tabular-nums">{byStatus[status]}</span>
        </li>
      ))}
    </ul>
  );
}

const ATTENTION: Record<AttentionKind, { icon: LucideIcon; text: (at: string | null) => string; tone: string }> = {
  failed: { icon: AlertTriangle, text: () => "Setup failed", tone: "text-destructive" },
  // Warnings stay neutral: green means healthy here, so it can't mean "look".
  pending_deletion: {
    icon: Trash2,
    text: (at) => (at ? `Data purged ${formatDay(at)}` : "Pending deletion"),
    tone: "text-destructive",
  },
  suspended: {
    icon: PauseCircle,
    text: (at) => (at ? `Suspended ${formatDay(at)}` : "Suspended"),
    tone: "text-muted-foreground",
  },
  renewal_overdue: {
    icon: CalendarClock,
    text: (at) => `Renewal lapsed ${formatDay(at)}`,
    tone: "text-destructive",
  },
  renewal_due: {
    icon: CalendarClock,
    text: (at) => `Renews ${formatDay(at)}`,
    tone: "text-muted-foreground",
  },
};

function AttentionList({ items }: { items: PlatformOverview["attention"] }) {
  if (!items.length) {
    return (
      <div className="flex items-center justify-center gap-2 px-5 py-8 text-[13px] text-muted-foreground">
        <CircleCheck className="size-4" strokeWidth={1.5} aria-hidden />
        Nothing needs attention
      </div>
    );
  }
  return (
    <ul className="divide-y divide-[color:var(--border)]">
      {items.map((item) => {
        const { icon: Icon, text, tone } = ATTENTION[item.kind];
        return (
          <li key={`${item.kind}-${item.school.id}`}>
            <Link
              to="/console/schools/$id"
              params={{ id: String(item.school.id) }}
              className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-[color:var(--muted)]/50"
            >
              <Icon className={cn("size-4 shrink-0", tone)} strokeWidth={1.5} aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{item.school.name}</span>
                <span className="block truncate font-mono text-[12px] text-muted-foreground">
                  {item.school.slug}
                </span>
              </span>
              <span className={cn("shrink-0 text-[13px]", tone)}>{text(item.at)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function SupportList({ sessions }: { sessions: PlatformOverview["support"] }) {
  if (!sessions.length) return <Empty>No one is in a school right now</Empty>;
  return (
    <ul className="divide-y divide-[color:var(--border)]">
      {sessions.map((s) => (
        <li key={s.id} className="px-5 py-3">
          <div className="flex items-center justify-between gap-3">
            <Link
              to="/console/schools/$id"
              params={{ id: String(s.school.id) }}
              className="truncate text-[14px] font-medium hover:underline"
            >
              {s.school.name}
            </Link>
            <span className="shrink-0 font-mono text-[12px] text-muted-foreground">
              until {formatTime(s.expires_at)}
            </span>
          </div>
          <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
            {s.admin.name}: {s.reason}
          </p>
        </li>
      ))}
    </ul>
  );
}

function PlanBars({ plans }: { plans: PlatformOverview["plans"] }) {
  if (!plans.length) return <Empty>No plans yet</Empty>;
  const max = Math.max(...plans.map((p) => p.schools), 1);
  return (
    <ul className="space-y-3 px-5 py-4">
      {plans.map((plan) => (
        <li key={plan.id} title={`${plan.name}: ${plan.schools} schools`}>
          <div className="mb-1.5 flex justify-between text-[13px]">
            <span>{plan.name}</span>
            <span className="font-mono tabular-nums text-muted-foreground">{plan.schools}</span>
          </div>
          <div className="h-1.5 w-full bg-[color:var(--muted)]">
            {/* The biggest plan leads in green; the rest sit in a neutral step. */}
            <div
              className="animate-bar-in h-full"
              style={{
                width: `${(plan.schools / max) * 100}%`,
                backgroundColor:
                  plan.schools === max ? "var(--brand-strong)" : "color-mix(in oklch, var(--foreground) 28%, transparent)",
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

function RecentActivity({ rows }: { rows: PlatformOverview["recent_activity"] }) {
  if (!rows.length) return <Empty>Nothing recorded yet</Empty>;
  return (
    <ul className="divide-y divide-[color:var(--border)]">
      {rows.map((row) => (
        <li key={row.id} className="flex items-baseline gap-4 px-5 py-3">
          <div className="min-w-0 flex-1 text-[13px]">
            <span className="font-medium">{row.admin?.name ?? "System"}</span>{" "}
            <span className="text-muted-foreground">
              {(ACTION_LABELS[row.action] ?? row.action.replaceAll("_", " ")).toLowerCase()}
            </span>
            {row.school && <span className="font-medium"> · {row.school.name}</span>}
          </div>
          <span className="shrink-0 font-mono text-[12px] tabular-nums text-muted-foreground">
            {timeAgo(row.created_at)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ---------------------------------------------------------------- page */

/** The console's home: platform health at a glance. */
export default function ConsoleDashboardPage() {
  const { admin } = usePlatformAuth();
  const overview = usePlatformOverview();
  const data = overview.data;
  const loading = overview.isLoading;
  const asOf = data?.usage.as_of ? `Usage as of ${formatDay(data.usage.as_of)}` : "No usage snapshot yet";

  return (
    <div className="space-y-6">
      <PageHeader
        section="Platform"
        title="Every school on Ordo"
        description="Who is using it, what needs a look and what changed"
        meta={!loading && <span className="font-mono text-[12px] text-muted-foreground">{asOf}</span>}
        actions={
          isPlatformOwner(admin) && (
            <Link to="/console/schools/new" className={buttonVariants({ variant: "brand" })}>
              <Plus data-icon="inline-start" />
              New school
            </Link>
          )
        }
      />

      {overview.error && (
        <Alert variant="destructive">
          <AlertDescription>{extractErrorEnvelope(overview.error).detail}</AlertDescription>
        </Alert>
      )}

      <StatGrid cols={4}>
        <Stat
          label={
            <span className="inline-flex items-center gap-2">
              <SeatMark />
              Schools
            </span>
          }
          value={loading ? <Skeleton className="h-7 w-16" /> : (data?.schools.total ?? 0)}
          hint={data ? `${formatCount(data.schools.new_last_30_days)} new in the last 30 days` : " "}
        />
        <Stat
          label="Students"
          value={loading ? <Skeleton className="h-7 w-20" /> : (data?.usage.students ?? 0)}
          hint="Across all schools"
        />
        <Stat
          label="Staff users"
          value={loading ? <Skeleton className="h-7 w-16" /> : (data?.usage.staff_users ?? 0)}
          hint="Across all schools"
        />
        <Stat
          label="Jobs"
          value={loading ? <Skeleton className="h-7 w-16" /> : (data?.usage.jobs_last_24h ?? 0)}
          hint="In the last 24 hours"
        />
      </StatGrid>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Students across all schools" className="lg:col-span-2" action={<span className={LABEL}>30 days</span>}>
          {loading ? (
            <Skeleton className="m-5 h-[180px]" />
          ) : (
            <TrendChart
              label="Students"
              points={(data?.trend ?? []).map((d) => ({
                date: d.date,
                value: d.students,
                details: [
                  ["Staff", d.staff_users],
                  ["Jobs", d.jobs],
                ],
              }))}
            />
          )}
        </Panel>
        <Panel title="Schools by status" action={<PanelLink to="/console/schools">All schools</PanelLink>}>
          {loading ? <Skeleton className="m-5 h-32" /> : data && <StatusBreakdown byStatus={data.schools.by_status} />}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Needs attention"
          className="lg:col-span-2"
          action={
            data &&
            data.attention.length > 0 && (
              <span className="font-mono text-[12px] tabular-nums text-muted-foreground">{data.attention.length}</span>
            )
          }
        >
          {loading ? <Skeleton className="m-5 h-32" /> : <AttentionList items={data?.attention ?? []} />}
        </Panel>
        <Panel
          title="Support sessions"
          action={<LifeBuoy className="size-4 text-muted-foreground" strokeWidth={1.5} aria-hidden />}
        >
          {loading ? <Skeleton className="m-5 h-20" /> : <SupportList sessions={data?.support ?? []} />}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid content-start gap-4">
          <Panel title="Database backup">
            {loading ? <Skeleton className="m-5 h-24" /> : data && <BackupHealth backup={data.backup} />}
          </Panel>
          <Panel title="Schools per plan" action={<PanelLink to="/console/plans">Plans</PanelLink>}>
            {loading ? <Skeleton className="m-5 h-24" /> : <PlanBars plans={data?.plans ?? []} />}
          </Panel>
        </div>
        <Panel
          title="Recent activity"
          className="lg:col-span-2"
          action={<PanelLink to="/console/audit">Audit log</PanelLink>}
        >
          {loading ? <Skeleton className="m-5 h-40" /> : <RecentActivity rows={data?.recent_activity ?? []} />}
        </Panel>
      </div>
    </div>
  );
}
