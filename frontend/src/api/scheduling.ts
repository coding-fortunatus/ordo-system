import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { SeatOrder } from "@/lib/hall-layout";

export type Period = "AM" | "PM";

/** "relaxed": a paper course too big for one period under the strict rule,
 * seated with only side, front and back neighbours blocked (spec 0002). */
export type SeatingRule = "strict" | "relaxed";

export interface TimetableEntry {
  id: number;
  date: string;
  period: Period;
  seating_rule: SeatingRule;
  course: { id: number; code: string; name: string };
  class: {
    id: number;
    name: string | null;
    department: { id: number; name: string; slug: string };
  };
}

export function useTimetable(
  params: { date?: string; period?: Period },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["timetable", params],
    queryFn: async () => {
      const res = await api.get<{
        generated: boolean;
        /** False = a draft, which department officers get no rows of. */
        published: boolean;
        results: TimetableEntry[];
      }>("/timetable/", { params });
      return res.data;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useTimetableDates() {
  return useQuery({
    queryKey: ["timetable", "dates"],
    queryFn: async () => {
      const res = await api.get<{ dates: string[] }>("/timetable/dates/");
      return res.data;
    },
  });
}

export interface PublicationDepartment {
  id: number;
  name: string;
  slug: string;
  papers: number;
  first_date: string;
  last_date: string;
  /** Active users a publish would notify in this department. */
  users: number;
}

export interface TimetablePublication {
  generated: boolean;
  published: boolean;
  published_at: string | null;
  published_by: string | null;
  /** Super admins only: the publish dialog's recipient picker. */
  departments?: PublicationDepartment[];
}

export interface PublishInput {
  /** Omit for every department in the timetable; [] for none. */
  department_ids?: number[];
  user_ids?: number[];
  notify?: boolean;
}

export type PublishResult = TimetablePublication & {
  already_published: boolean;
  notified: { departments: number; users: number };
};

export function useTimetablePublication() {
  return useQuery({
    queryKey: ["timetable", "publication"],
    queryFn: async () => {
      const res = await api.get<TimetablePublication>("/timetable/publication/");
      return res.data;
    },
  });
}

export function usePublishTimetable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: PublishInput) => {
      const res = await api.post<PublishResult>("/timetable/publish/", data);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["timetable"] });
      qc.invalidateQueries({ queryKey: ["system", "settings"] });
      qc.invalidateQueries({ queryKey: ["system", "dashboard"] });
    },
  });
}

export function useUnpublishTimetable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: { notify?: boolean } = {}) => {
      const res = await api.post<
        TimetablePublication & { notified: { users: number } }
      >("/timetable/unpublish/", data);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["timetable"] });
      qc.invalidateQueries({ queryKey: ["system", "settings"] });
      qc.invalidateQueries({ queryKey: ["system", "dashboard"] });
    },
  });
}

export interface TimetableEstimate {
  min_exam_days: number;
  recommended_exam_days: number;
  min_calendar_days: number;
  min_calendar_weeks: number;
  excluded_weekdays: number[];
  valid_exam_days_per_week: number;
  class_count: number;
  worst_class_am: number;
  worst_class_pm: number;
  per_class_min_days: number;
  throughput_min_days: number;
  cbe_min_days: number;
  cbe_refused: { code: string; students: number; limit: number }[];
  am_seat_demand: number;
  pm_seat_demand: number;
  seats_per_period: number;
  bottleneck: "per_class" | "seat_throughput" | "cbe_capacity";
  relaxed_count: number;
  refused_count: number;
  strict_limit: number;
  relaxed_limit: number;
}

export function useTimetableEstimate(enabled: boolean = true) {
  return useQuery({
    queryKey: ["timetable", "estimate"],
    queryFn: async () => {
      const res = await api.get<TimetableEstimate>("/timetable/estimate/");
      return res.data;
    },
    enabled,
  });
}

export interface DistributionRow {
  id: number;
  date: string | null;
  period: string | null;
  hall: { id: number; name: string; capacity: number };
  items: Array<{
    id: number;
    no_of_students: number;
    schedule: {
      id: number;
      course_code: string;
      course_name: string;
      class_name: string | null;
      department_slug: string;
    };
  }>;
}

export function useDistribution(
  params: { date?: string; period?: Period },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["distribution", params],
    queryFn: async () => {
      const res = await api.get<{
        generated: boolean;
        results: DistributionRow[];
      }>("/distribution/", { params });
      return res.data;
    },
    enabled: options?.enabled ?? true,
  });
}

export function useDistributionStatistics(date?: string, period?: Period) {
  return useQuery({
    queryKey: ["distribution", "stats", date, period],
    queryFn: async () => {
      const res = await api.get<{
        date: string;
        period: string;
        halls_used: number;
        students_seated: number;
      }>("/distribution/statistics/", { params: { date, period } });
      return res.data;
    },
    enabled: !!(date && period),
  });
}

export interface AllocationRow {
  hall_id: number;
  hall__name: string;
  date: string;
  period: string;
  placed: number;
  not_placed: number;
}

export function useAllocation(
  params: { date?: string; period?: Period },
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["allocation", params],
    queryFn: async () => {
      const res = await api.get<{
        generated: boolean;
        results: AllocationRow[];
      }>("/allocation/", { params });
      return res.data;
    },
    // Without a date the API returns one row per hall per slot, so the same
    // hall repeats once for every exam day.
    enabled: Boolean(params.date) && (options?.enabled ?? true),
  });
}

export interface HallAllocationData {
  hall: {
    id: number;
    name: string;
    rows: number;
    columns: number;
    /** Seat mask; null = every cell of the grid is a seat. */
    layout: string[] | null;
    seat_order: SeatOrder;
    seat_count: number;
    capacity: number;
  };
  date: string;
  period: string;
  /** The courses seated in this hall, with their seating rule. */
  courses: Array<{ code: string; name: string; seating_rule: SeatingRule }>;
  placed: Array<{
    id: number;
    seat_number: number;
    course: { id: number; code: string };
    class: { id: number; name: string | null };
    student: {
      id: number;
      matric_no: string;
      first_name: string;
      last_name: string;
    } | null;
  }>;
  unplaced: Array<{
    id: number;
    seat_number: number | null;
    course: { id: number; code: string };
    class: { id: number; name: string | null };
    student: {
      id: number;
      matric_no: string;
      first_name: string;
      last_name: string;
    } | null;
  }>;
}

export function useHallAllocation(params: {
  date?: string;
  period?: Period;
  hall_id?: number;
}) {
  return useQuery({
    queryKey: ["allocation", "hall", params],
    queryFn: async () => {
      const res = await api.get<HallAllocationData>("/allocation/hall/", {
        params,
      });
      return res.data;
    },
    enabled: !!(params.date && params.period && params.hall_id),
  });
}

export type ReadinessStage = "timetable" | "distribution" | "allocation";

export interface Readiness {
  ready: boolean;
  stage: ReadinessStage;
  empty_classes: Array<{
    class_id: number;
    label: string;
    department: string;
    courses: string[];
  }>;
  stale: Array<{
    date: string;
    period: Period;
    class_id: number;
    label: string;
    course: string;
    planned: number | null;
    current: number;
  }>;
  skipped_inactive: Array<{
    date: string;
    period: Period;
    class_id: number;
    label: string;
    course: string;
  }>;
  outdated_rules: Array<{
    date: string;
    period: Period;
    course: string;
    stored_rule: SeatingRule | "mixed";
    current_rule: SeatingRule | "refused";
    students: number;
  }>;
  closed_halls: Array<{
    date: string;
    period: Period;
    hall_id: number;
    hall: string;
  }>;
}

/** What would stop a stage's generate run. No slot = every slot (the
 * "generate all" case). Super admins only, so pass `enabled` accordingly. */
export function useReadiness(
  stage: ReadinessStage,
  slot?: { date: string; period: Period },
  enabled: boolean = true,
) {
  return useQuery({
    queryKey: ["readiness", stage, slot ?? null],
    queryFn: async () => {
      const res = await api.get<Readiness>("/readiness/", {
        params: { stage, ...slot },
      });
      return res.data;
    },
    enabled,
  });
}

/** Clear one slot's distribution (and the seating planned from it), so
 *  "Generate for all slots" distributes it again. */
export function useClearDistributionSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (slot: { date: string; period: Period }) => {
      const res = await api.post<{ detail: string }>("/distribution/clear/", slot);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["distribution"] });
      qc.invalidateQueries({ queryKey: ["allocation"] });
      qc.invalidateQueries({ queryKey: ["readiness"] });
    },
  });
}

/** Clear one slot's seat allocation; its distribution stays. */
export function useClearAllocationSlot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (slot: { date: string; period: Period }) => {
      const res = await api.post<{ detail: string }>("/allocation/clear/", slot);
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["allocation"] });
      qc.invalidateQueries({ queryKey: ["readiness"] });
    },
  });
}
