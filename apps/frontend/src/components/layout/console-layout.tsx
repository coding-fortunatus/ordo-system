import { Link, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import {
  Activity,
  BellRing,
  BookOpen,
  ChevronsUpDown,
  Gauge,
  Inbox,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  LineChart,
  LogOut,
  type LucideIcon,
  Megaphone,
  Moon,
  Receipt,
  School,
  Logs,
  ScrollText,
  Search,
  ShieldCheck,
  Waypoints,
  Sun,
  UserRound,
} from "lucide-react";
import { useNewDemoRequestCount } from "@/api/platform";
import type { AppPath } from "@/lib/paths";
import {
  isPlatformOwner,
  PLATFORM_ROLE_LABELS,
  usePlatformAuth,
  type PlatformAdmin,
} from "@/lib/platform-auth";
import { useTheme } from "@/lib/theme";
import { PageEnter } from "@/components/page-enter";
import { Logo, SeatMark } from "@ordo/ui/components/logo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@ordo/ui/components/dropdown-menu";
import { Separator } from "@ordo/ui/components/separator";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@ordo/ui/components/sidebar";

interface NavItem {
  to: AppPath;
  label: string;
  icon: LucideIcon;
  requires?: (a: PlatformAdmin | null) => boolean;
  /** A live count shown beside the label. */
  badge?: "requests";
}

const NAV_GROUPS: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Platform",
    items: [
      { to: "/console", label: "Dashboard", icon: LayoutDashboard },
      { to: "/console/schools", label: "Schools", icon: School },
      { to: "/console/requests", label: "Requests", icon: Inbox, badge: "requests" },
      { to: "/console/health", label: "Health", icon: Activity },
      { to: "/console/staff", label: "Find staff", icon: Search },
    ],
  },
  {
    // Metrics, logs and traces (spec 0006); more pages join as they ship.
    label: "Observability",
    items: [
      { to: "/console/observability", label: "Overview", icon: Gauge },
      { to: "/console/observability/traces", label: "Traces", icon: Waypoints },
      { to: "/console/observability/logs", label: "Logs", icon: Logs },
      { to: "/console/observability/metrics", label: "Metrics", icon: LineChart },
      { to: "/console/observability/dashboards", label: "Dashboards", icon: LayoutGrid },
      { to: "/console/observability/alerts", label: "Alerts", icon: BellRing },
      { to: "/console/observability/guide", label: "Guide", icon: BookOpen },
    ],
  },
  {
    label: "Manage",
    items: [
      { to: "/console/billing", label: "Billing", icon: Receipt },
      { to: "/console/plans", label: "Plans", icon: Layers },
      { to: "/console/announcements", label: "Announcements", icon: Megaphone },
      { to: "/console/admins", label: "Admins", icon: ShieldCheck, requires: isPlatformOwner },
      { to: "/console/audit", label: "Audit log", icon: ScrollText },
    ],
  },
];

const NAV = NAV_GROUPS.flatMap((g) => g.items);

/** Pages outside the nav that still name the header. */
const EXTRA_TITLES: Array<[string, string]> = [["/console/account", "Your account"]];

function matches(pathname: string, { to }: NavItem) {
  // The dashboard is the console root, so only an exact match counts.
  if (to === "/console") return pathname === "/console" || pathname === "/console/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

/**
 * The one nav item for this page. Some links are prefixes of others
 * (Observability "Overview" vs "Logs"), so the longest match wins.
 */
function activeNavItem(pathname: string): NavItem | undefined {
  return NAV.filter((item) => matches(pathname, item)).sort((a, b) => b.to.length - a.to.length)[0];
}

function ConsoleSidebar() {
  const { admin, logout } = usePlatformAuth();
  const { theme, toggle: toggleTheme } = useTheme();
  const { pathname } = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  const navigate = useNavigate();
  const groups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => !item.requires || item.requires(admin)),
  }));
  const isDark = theme === "dark";
  const newRequests = useNewDemoRequestCount();
  const badges: Record<NonNullable<NavItem["badge"]>, number> = { requests: newRequests.data ?? 0 };
  const initials =
    admin?.name
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?";

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              tooltip="Dashboard"
              render={<Link to="/console" aria-label="Dashboard" />}
            >
              <Logo size={22} />
              <span className="flex flex-col gap-0.5 leading-none">
                <span className="font-heading text-[15px] font-semibold tracking-[-0.02em]">Ordo</span>
                <span className="text-[12px] text-muted-foreground">Console</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel className="h-7 font-normal tracking-normal normal-case text-[12px] text-muted-foreground">
            {group.label}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.items.map((item) => {
                const active = activeNavItem(pathname)?.to === item.to;
                const count = item.badge ? badges[item.badge] : 0;
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton
                      isActive={active}
                      tooltip={item.label}
                      className="h-8 text-muted-foreground transition-colors hover:bg-transparent hover:text-foreground data-active:bg-transparent data-active:text-foreground group-data-[collapsible=icon]:data-active:bg-sidebar-accent"
                      render={
                        <Link
                          to={item.to}
                          // Which item is current is decided above: links here are prefixes of each other.
                          activeOptions={{ exact: true }}
                          aria-current={active ? "page" : undefined}
                          onClick={() => isMobile && setOpenMobile(false)}
                        />
                      }
                    >
                      <item.icon strokeWidth={1.5} />
                      <span className="nav-curve">{item.label}</span>
                    </SidebarMenuButton>
                    {count > 0 ? (
                      <SidebarMenuBadge
                        className="top-1.5! font-mono text-[11px] font-normal text-muted-foreground"
                        aria-label={`${count} new`}
                      >
                        {count}
                      </SidebarMenuBadge>
                    ) : (
                      active && <SeatMark className="absolute top-1/2 right-3 -translate-y-1/2 group-data-[collapsible=icon]:hidden" />
                    )}
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <SidebarMenuButton size="lg" aria-label="Account menu" className="data-popup-open:bg-sidebar-accent" />
                }
              >
                <span className="grid size-8 shrink-0 place-items-center border border-[color:var(--sidebar-border)] bg-background font-mono text-[11px] text-foreground">
                  {initials}
                </span>
                <span className="grid flex-1 gap-0.5 text-left leading-tight">
                  <span className="truncate text-[13px] font-medium">{admin?.name}</span>
                  <span className="truncate text-[12px] text-muted-foreground">
                    {admin ? PLATFORM_ROLE_LABELS[admin.role] : ""}
                  </span>
                </span>
                <ChevronsUpDown className="ml-auto text-muted-foreground" strokeWidth={1.5} />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                side={isMobile ? "bottom" : "right"}
                align="end"
                sideOffset={8}
                className="min-w-[220px]"
              >
                <DropdownMenuGroup>
                  <DropdownMenuLabel>
                    <span className="block truncate text-[13px] font-medium">{admin?.name}</span>
                    <span className="block truncate text-[12px] font-normal text-muted-foreground">
                      {admin?.email}
                    </span>
                  </DropdownMenuLabel>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    if (isMobile) setOpenMobile(false);
                    void navigate({ to: "/console/account" });
                  }}
                >
                  <UserRound className="mr-2 size-4" strokeWidth={1.5} />
                  Your account
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={(e) => {
                    e.preventDefault();
                    toggleTheme();
                  }}
                >
                  {isDark ? (
                    <Sun className="mr-2 size-4" strokeWidth={1.5} />
                  ) : (
                    <Moon className="mr-2 size-4" strokeWidth={1.5} />
                  )}
                  {isDark ? "Light mode" : "Dark mode"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void logout()}>
                  <LogOut className="mr-2 size-4" strokeWidth={1.5} />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

/** The signed in console at console.<base>: sidebar nav and the page. */
export function ConsoleLayout() {
  const { pathname } = useLocation();
  const current =
    activeNavItem(pathname)?.label ??
    EXTRA_TITLES.find(([path]) => pathname.startsWith(path))?.[1];

  return (
    <SidebarProvider>
      <ConsoleSidebar />
      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-[color:var(--border)] bg-background px-4 sm:px-6">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-1 h-4" />
          <span className="text-[13px] text-muted-foreground">Console</span>
          <span className="text-[13px] text-muted-foreground" aria-hidden>
            /
          </span>
          <span className="text-[13px] font-medium">{current ?? "Console"}</span>
        </header>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-8 sm:px-6 lg:px-8">
          <PageEnter>
            <Outlet />
          </PageEnter>
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
