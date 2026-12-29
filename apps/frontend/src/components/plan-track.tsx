import { useAllocation, useDistribution, useTimetableDates } from "@/api/scheduling";
import { useSchoolPlan } from "@/api/school";
import { useDashboardStats } from "@/api/system";
import { StageTrack } from "@/components/stage-track";
import { Skeleton } from "@ordo/ui/components/skeleton";
import { isCommittee, useAuth } from "@/lib/auth";
import { cn } from "@ordo/ui/lib/utils";
import { type StageKey, planStages } from "@/lib/plan-stages";

/**
 * Where this session's exam plan stands, and the way to each stage. On a
 * stage's own page, `current` marks it, and phones leave the flow out so the
 * page's work comes first.
 */
export function PlanTrack({ current }: { current?: StageKey }) {
  const { user } = useAuth();
  const plan = useSchoolPlan();
  const stats = useDashboardStats();
  const committee = isCommittee(user);
  const has = (key: "distribution" | "seat_allocation") => committee && !!plan.data?.features.includes(key);

  // One slot is enough to learn whether anything has been generated, and it
  // is the slot those pages open on, so they find it already loaded.
  const dates = useTimetableDates();
  const slot = { date: dates.data?.dates[0], period: "AM" as const };
  const distribution = useDistribution(slot, { enabled: has("distribution") && !!slot.date });
  const allocation = useAllocation(slot, { enabled: has("seat_allocation") });

  if (stats.isLoading || plan.isLoading || dates.isLoading || distribution.isLoading || allocation.isLoading) {
    return <Skeleton className={cn("h-[76px]", current && "hidden sm:block")} />;
  }
  // Better no flow than one that calls a stage undone because a call failed.
  if (!stats.data || !plan.data || dates.isError || distribution.isError || allocation.isError) return null;
  const steps = planStages({
    counts: {
      classes: stats.data.classes_count,
      courses: stats.data.courses_count,
      students: stats.data.students_count,
    },
    settings: stats.data.settings,
    distributionGenerated: distribution.data?.generated,
    allocationGenerated: allocation.data?.generated,
    features: plan.data.features,
    committee,
  });
  return (
    <div className={current && "hidden sm:block"}>
      <StageTrack label="Exam plan" steps={steps} current={current} />
    </div>
  );
}
