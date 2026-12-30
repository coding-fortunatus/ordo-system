import { useMemo, useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Database, Globe, Mail } from "lucide-react";
import {
  FEATURE_LABELS,
  missingFeatureRequirement,
  SEAT_ALLOCATION_NEEDS_DISTRIBUTION,
  type CreateSchoolInput,
  type FeatureKey,
  type SchoolDetail,
  usePlans,
  useCreateSchool,
  useUpdateDemoRequest,
  useUpdateSchool,
} from "@/api/platform";
import { PageHeader } from "@/components/layout/page-header";
import { Alert, AlertDescription } from "@ordo/ui/components/alert";
import { Button, buttonVariants } from "@ordo/ui/components/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@ordo/ui/components/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@ordo/ui/components/form";
import { Input } from "@ordo/ui/components/input";
import { DatePicker } from "@ordo/ui/components/date-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ordo/ui/components/select";
import { Switch } from "@ordo/ui/components/switch";
import { extractErrorEnvelope } from "@/lib/api";
import { priceLabel } from "@/lib/format";
import { toast } from "@/lib/use-toast";

// Same rule as the server (tenancy.slugs.SLUG_RE); the server also checks
// reserved and taken addresses.
const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const FEATURE_KEYS = Object.keys(FEATURE_LABELS) as FeatureKey[];
const DEFAULT_TIMEZONE = "Africa/Lagos";

/** A suggested address from the school's name: "University of Lagos" → "university-of-lagos". */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30)
    .replace(/-+$/, "");
}

const optionalCount = z
  .string()
  .trim()
  .regex(/^\d*$/, "Use a whole number, or leave it blank");

const schema = z
  .object({
    name: z.string().trim().min(1, "Name is required").max(255),
    slug: z
      .string()
      .trim()
      .regex(SLUG_RE, "3 to 30 lowercase letters, digits or hyphens, not starting or ending with a hyphen"),
    first_admin_name: z.string().trim().min(1, "Name is required"),
    first_admin_email: z.string().trim().email("Enter a valid email"),
    plan: z.string().min(1, "Pick a plan"),
    max_students_override: optionalCount,
    max_staff_users_override: optionalCount,
    use_plan_features: z.boolean(),
    features_override: z.array(z.enum(["distribution", "seat_allocation", "exports", "publication", "branding", "portal_sync"])),
    plan_started_on: z.string(),
    renews_on: z.string(),
    contact_name: z.string().trim().max(255),
    contact_email: z.string().trim().email("Enter a valid email").or(z.literal("")),
    country: z
      .string()
      .trim()
      .regex(/^([a-zA-Z]{2})?$/, "Use a two letter code, like NG"),
    timezone: z.string().trim().min(1, "Pick a time zone"),
    notes: z.string(),
    is_demo: z.boolean(),
    billed: z.boolean(),
    agreed_price: z.string().trim(),
    timetable_engine: z.enum(["greedy", "cpsat"]),
    cpsat_spread_seconds: z
      .string()
      .trim()
      .regex(/^\d+$/, "Use a whole number of seconds")
      .refine((v) => Number(v) >= 5 && Number(v) <= 600, "Between 5 and 600 seconds"),
  })
  .refine((v) => !v.plan_started_on || !v.renews_on || v.renews_on >= v.plan_started_on, {
    path: ["renews_on"],
    message: "The renewal date can't be before the plan starts",
  })
  // Checked only while the field is on screen, or it would block saving unseen.
  .refine((v) => !v.billed || v.is_demo || /^\d*$/.test(v.agreed_price), {
    path: ["agreed_price"],
    message: "Use whole naira, or leave it blank",
  })
  .refine((v) => v.use_plan_features || !missingFeatureRequirement(v.features_override), {
    path: ["features_override"],
    message: SEAT_ALLOCATION_NEEDS_DISTRIBUTION,
  });

type Values = z.infer<typeof schema>;

const FIELDS = [
  "name",
  "slug",
  "first_admin_name",
  "first_admin_email",
  "plan",
  "max_students_override",
  "max_staff_users_override",
  "features_override",
  "plan_started_on",
  "renews_on",
  "contact_name",
  "contact_email",
  "country",
  "timezone",
  "notes",
  "is_demo",
  "agreed_price",
  "timetable_engine",
  "cpsat_spread_seconds",
] as const;

const count = (value: string) => (value === "" ? null : Number(value));
const text = (value: number | null) => (value === null ? "" : String(value));

function toValues(school: SchoolDetail | undefined): Values {
  if (!school) {
    return {
      name: "",
      slug: "",
      first_admin_name: "",
      first_admin_email: "",
      plan: "",
      max_students_override: "",
      max_staff_users_override: "",
      use_plan_features: true,
      features_override: [],
      plan_started_on: "",
      renews_on: "",
      contact_name: "",
      contact_email: "",
      country: "NG",
      timezone: DEFAULT_TIMEZONE,
      notes: "",
      is_demo: false,
      billed: true,
      agreed_price: "",
      timetable_engine: "greedy",
      cpsat_spread_seconds: "60",
    };
  }
  return {
    name: school.name,
    slug: school.slug,
    first_admin_name: school.first_admin_name,
    first_admin_email: school.first_admin_email,
    plan: school.plan.code,
    max_students_override: text(school.max_students_override),
    max_staff_users_override: text(school.max_staff_users_override),
    use_plan_features: school.features_override === null,
    features_override: school.features_override ?? [],
    plan_started_on: school.plan_started_on ?? "",
    renews_on: school.renews_on ?? "",
    contact_name: school.contact_name,
    contact_email: school.contact_email,
    country: school.country,
    timezone: school.timezone,
    notes: school.notes,
    is_demo: school.is_demo,
    billed: true,
    agreed_price: "",
    timetable_engine: school.timetable_engine,
    cpsat_spread_seconds: String(school.cpsat_spread_seconds),
  };
}

function toInput(v: Values): CreateSchoolInput {
  return {
    name: v.name,
    slug: v.slug,
    plan: v.plan,
    first_admin_name: v.first_admin_name,
    first_admin_email: v.first_admin_email,
    max_students_override: count(v.max_students_override),
    max_staff_users_override: count(v.max_staff_users_override),
    features_override: v.use_plan_features ? null : v.features_override,
    plan_started_on: v.plan_started_on || null,
    renews_on: v.renews_on || null,
    contact_name: v.contact_name,
    contact_email: v.contact_email,
    country: v.country.toUpperCase(),
    timezone: v.timezone,
    notes: v.notes,
    is_demo: v.is_demo,
    billed: v.billed,
    agreed_price: v.billed && !v.is_demo ? count(v.agreed_price) : null,
    timetable_engine: v.timetable_engine,
    cpsat_spread_seconds: Number(v.cpsat_spread_seconds),
  };
}

const TEXTAREA =
  "flex min-h-[72px] w-full border border-transparent border-b-input bg-transparent px-0 py-2 text-base outline-none transition-[color,border-color] placeholder:text-muted-foreground focus-visible:border-b-ring aria-invalid:border-b-destructive md:text-sm";

/**
 * Create a school, or edit one when ``school`` is given. Editing can change
 * anything but the address; a school may stay on a plan that is no longer
 * offered, but can't be moved onto one.
 */
export function SchoolForm({
  school,
  prefill,
  fromRequest,
}: {
  school?: SchoolDetail;
  /** Starting values for a new school, e.g. from a website demo request. */
  prefill?: Partial<Values>;
  /** The demo request this school is being created for; linked once it exists. */
  fromRequest?: number;
}) {
  const navigate = useNavigate();
  const plans = usePlans();
  const create = useCreateSchool();
  const update = useUpdateSchool();
  const linkRequest = useUpdateDemoRequest();
  const editing = school !== undefined;
  const [topError, setTopError] = useState<string | null>(null);
  // The address follows the name until someone edits it by hand. It never
  // changes once the school exists.
  const [slugTouched, setSlugTouched] = useState(editing);
  const offered = useMemo(
    () => plans.data?.filter((p) => p.is_active || p.code === school?.plan.code) ?? [],
    [plans.data, school?.plan.code],
  );
  const zones = useMemo(() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [DEFAULT_TIMEZONE];
    }
  }, []);
  // The console lives at <console>.<base>; schools at <slug>.<base>.
  const base = typeof window === "undefined" ? "" : window.location.hostname.replace(/^[^.]+\./, "");

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: prefill
      ? {
          ...toValues(school),
          ...prefill,
          slug: prefill.slug ?? slugify(prefill.name ?? ""),
        }
      : toValues(school),
  });
  const slug = form.watch("slug");
  const usePlanFeatures = form.watch("use_plan_features");
  const plan = offered.find((p) => p.code === form.watch("plan"));

  const onSubmit = async (values: Values) => {
    setTopError(null);
    try {
      if (school) {
        const { slug: _slug, billed: _billed, agreed_price: _price, ...input } = toInput(values);
        await update.mutateAsync({ id: school.id, ...input });
        toast({ title: `${values.name} saved` });
        navigate({ to: "/console/schools/$id", params: { id: String(school.id) } });
        return;
      }
      const created = await create.mutateAsync(toInput(values));
      if (fromRequest !== undefined) {
        // The school exists either way; a failed link is only a toast.
        linkRequest
          .mutateAsync({ id: fromRequest, status: "converted", school_id: created.id })
          .catch(() =>
            toast({
              title: "School created, request not linked",
              description: "Mark the request as converted on the Requests page.",
              variant: "destructive",
            }),
          );
      }
      toast({
        title: `Setting up ${created.name}`,
        description: `${values.first_admin_email} gets an invite as soon as it's ready.`,
      });
      navigate({ to: "/console/schools/$id", params: { id: String(created.id) } });
    } catch (err) {
      const envelope = extractErrorEnvelope(err);
      const errors = envelope.errors ?? {};
      for (const field of FIELDS) {
        if (errors[field]) form.setError(field, { message: errors[field].join(" ") });
      }
      if (!FIELDS.some((f) => errors[f])) setTopError(envelope.detail);
    }
  };

  return (
    <div className="space-y-8">
      {school ? (
        <Link
          to="/console/schools/$id"
          params={{ id: String(school.id) }}
          className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {school.name}
        </Link>
      ) : (
        <Link
          to="/console/schools"
          className="inline-flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Schools
        </Link>
      )}
      {school ? (
        <PageHeader
          section="Console · Edit school"
          title={`Edit ${school.name}`}
          description="Changes apply at once. The address can never change."
        />
      ) : (
        <PageHeader
          section="Console · New school"
          title="Add a school"
          description="Ordo builds the school its own private database in the background, then emails the first administrator a link to set their password."
        />
      )}

      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]"
          noValidate
        >
          <div className="space-y-6">
            {topError && (
              <Alert variant="destructive" role="alert">
                <AlertDescription>{topError}</AlertDescription>
              </Alert>
            )}

            <Section title="School" description="The name shows on its dashboard and documents. The address can never change.">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        autoFocus={!editing}
                        placeholder="University of Lagos"
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          if (!slugTouched) {
                            form.setValue("slug", slugify(e.target.value), {
                              shouldValidate: form.formState.isSubmitted,
                            });
                          }
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {!editing && (
                <FormField
                  control={form.control}
                  name="slug"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Address</FormLabel>
                      <div className="flex items-baseline gap-1">
                        <FormControl>
                          <Input
                            className="font-mono"
                            placeholder="unilag"
                            autoCapitalize="none"
                            spellCheck={false}
                            {...field}
                            onChange={(e) => {
                              setSlugTouched(true);
                              field.onChange(e.target.value.toLowerCase());
                            }}
                          />
                        </FormControl>
                        <span className="shrink-0 font-mono text-[13px] text-muted-foreground">.{base}</span>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </Section>

            <Section title="First administrator" description="They become the school's Super Admin and can invite everyone else.">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="first_admin_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Ada Obi" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="first_admin_email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="ada@unilag.edu.ng" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </Section>

            <Section title="Plan" description="Leave a limit blank to use the plan's. An override applies to this school only.">
              <FormField
                control={form.control}
                name="plan"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Plan</FormLabel>
                    <Select value={field.value} onValueChange={(v) => field.onChange(v ?? "")}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue placeholder={plans.isLoading ? "Loading plans…" : "Pick a plan"} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {offered.map((p) => (
                          <SelectItem key={p.code} value={p.code}>
                            {p.name}
                            {!p.is_active && " (no longer offered)"}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {plan && (
                      <FormDescription>
                        {limit(plan.max_students, "students")} · {limit(plan.max_staff_users, "staff accounts")} ·{" "}
                        {plan.features.length ? plan.features.map((f) => FEATURE_LABELS[f]).join(", ") : "no extra features"}
                      </FormDescription>
                    )}
                    {!plans.isLoading && offered.length === 0 && (
                      <FormDescription>No plan is offered right now.</FormDescription>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="max_students_override"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Student limit</FormLabel>
                      <FormControl>
                        <Input inputMode="numeric" placeholder="Plan's limit" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="max_staff_users_override"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Staff account limit</FormLabel>
                      <FormControl>
                        <Input inputMode="numeric" placeholder="Plan's limit" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="use_plan_features"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-4 border-y border-[color:var(--border)] py-3">
                    <div>
                      <FormLabel>Use the plan's features</FormLabel>
                      <FormDescription>Turn off to pick this school's features by hand.</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
              {!usePlanFeatures && (
                <FormField
                  control={form.control}
                  name="features_override"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Features</FormLabel>
                      <FeatureChecklist value={field.value} onChange={field.onChange} />
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="plan_started_on"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Plan starts</FormLabel>
                      <FormControl>
                        <DatePicker clearable {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="renews_on"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Renews</FormLabel>
                      <FormControl>
                        <DatePicker clearable {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </Section>

            {!editing && !form.watch("is_demo") && (
              <Section
                title="Billing"
                description="The school is invoiced 30 days before the renewal date above, then every session."
              >
                <FormField
                  control={form.control}
                  name="billed"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between gap-4 border-y border-[color:var(--border)] py-3">
                      <div>
                        <FormLabel>Bill this school</FormLabel>
                        <FormDescription>Turn off for a free pilot, or a school billed another way.</FormDescription>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />
                {form.watch("billed") && (
                  <FormField
                    control={form.control}
                    name="agreed_price"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Agreed price (₦, before VAT)</FormLabel>
                        <FormControl>
                          <Input
                            inputMode="numeric"
                            placeholder={plan && plan.price !== null ? priceLabel(plan.price) : "Needed for this plan"}
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>Leave blank to use the plan's price, if it has one.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </Section>
            )}

            <Section
              title="Timetable"
              description="Which generator plans this school's exam timetable. Only the Ordo team can change it."
            >
              <FormField
                control={form.control}
                name="timetable_engine"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Engine</FormLabel>
                    <Select value={field.value} onValueChange={(v) => field.onChange(v ?? "greedy")}>
                      <FormControl>
                        <SelectTrigger className="w-full">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="greedy">Greedy</SelectItem>
                        <SelectItem value="cpsat">CP-SAT solver</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormDescription>
                      {field.value === "cpsat"
                        ? "Schedules every course that can fit and spreads each class's exams apart. Takes a minute or two."
                        : "Fast, but can leave courses out and puts more exams on back-to-back days."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {form.watch("timetable_engine") === "cpsat" && (
                <FormField
                  control={form.control}
                  name="cpsat_spread_seconds"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Spreading time (seconds)</FormLabel>
                      <FormControl>
                        <Input inputMode="numeric" {...field} />
                      </FormControl>
                      <FormDescription>
                        Time spent moving exams off back-to-back days. 60 is a good default; more time
                        gives a better spread.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
            </Section>

            <Section title="Contact and region" description="The contact email goes on the school's documents. Dates and times follow the time zone.">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="contact_name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact name</FormLabel>
                      <FormControl>
                        <Input placeholder="Exams office" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contact_email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Contact email</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="exams@unilag.edu.ng" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country code</FormLabel>
                      <FormControl>
                        <Input maxLength={2} className="font-mono uppercase" placeholder="NG" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="timezone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Time zone</FormLabel>
                      <FormControl>
                        <Input list="ordo-time-zones" className="font-mono" spellCheck={false} {...field} />
                      </FormControl>
                      <datalist id="ordo-time-zones">
                        {zones.map((z) => (
                          <option key={z} value={z} />
                        ))}
                      </datalist>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <textarea rows={3} className={TEXTAREA} placeholder="Only the Ordo team sees these." {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="is_demo"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-4 border-y border-[color:var(--border)] py-3">
                    <div>
                      <FormLabel>Demo school</FormLabel>
                      <FormDescription>
                        Support can open a demo school at any time. Any other school has to ask for
                        support from its Settings first.
                      </FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </Section>

            <div className="flex flex-wrap justify-end gap-2">
              {school ? (
                <Link
                  to="/console/schools/$id"
                  params={{ id: String(school.id) }}
                  className={buttonVariants({ variant: "outline" })}
                >
                  Cancel
                </Link>
              ) : (
                <Link to="/console/schools" className={buttonVariants({ variant: "outline" })}>
                  Cancel
                </Link>
              )}
              <Button type="submit" variant="brand" size="lg" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting
                  ? editing
                    ? "Saving…"
                    : "Creating…"
                  : editing
                    ? "Save changes"
                    : "Create school"}
              </Button>
            </div>
          </div>

          {school ? (
            <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
              <div className="border border-[color:var(--border)] bg-card p-5">
                <p className="text-[12px] text-muted-foreground">
                  Lives at
                </p>
                <p className="mt-2 break-all font-mono text-[14px]">{school.domain ?? school.slug}</p>
              </div>
              <p className="border border-[color:var(--border)] p-5 text-[13px] leading-[1.55] text-muted-foreground">
                Lowering a limit below what the school already uses is allowed. Its data stays; only
                new students or staff accounts are refused until it's back under the limit.
              </p>
            </aside>
          ) : (
            <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
              <div className="border border-[color:var(--border)] bg-card p-5">
                <p className="text-[12px] text-muted-foreground">
                  Will live at
                </p>
                <p className="mt-2 break-all font-mono text-[14px]">
                  {slug || "your-school"}.{base}
                </p>
              </div>
              <ol className="space-y-4 border border-[color:var(--border)] p-5">
                <p className="text-[12px] text-muted-foreground">
                  What happens next
                </p>
                <Step icon={<Database className="size-4" />} title="Its own database">
                  A private space for this school's data, kept apart from every other school.
                </Step>
                <Step icon={<Mail className="size-4" />} title="An invite">
                  The first administrator gets a link to set their password. It lasts 7 days and you can resend it.
                </Step>
                <Step icon={<Globe className="size-4" />} title="Live at its address">
                  Usually ready within a minute. If setup fails, you'll see why and can retry.
                </Step>
              </ol>
            </aside>
          )}
        </form>
      </Form>
    </div>
  );
}

/** Tick boxes for each feature key. */
export function FeatureChecklist({
  value,
  onChange,
}: {
  value: FeatureKey[];
  onChange: (next: FeatureKey[]) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {FEATURE_KEYS.map((key) => {
        const checked = value.includes(key);
        return (
          <label key={key} className="flex items-center gap-2.5 text-[14px]">
            <input
              type="checkbox"
              className="size-4 accent-[color:var(--brand)]"
              checked={checked}
              onChange={() => onChange(checked ? value.filter((k) => k !== key) : [...value, key])}
            />
            {FEATURE_LABELS[key]}
          </label>
        );
      })}
    </div>
  );
}

function limit(value: number | null, noun: string): string {
  return value === null ? `unlimited ${noun}` : `${value.toLocaleString()} ${noun}`;
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

function Step({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        className="mt-0.5 grid size-7 shrink-0 place-items-center"
        style={{ backgroundColor: "var(--brand-soft)", color: "var(--brand-strong)" }}
        aria-hidden
      >
        {icon}
      </span>
      <span>
        <span className="block text-[14px] font-medium">{title}</span>
        <span className="block text-[13px] leading-[1.55] text-muted-foreground">{children}</span>
      </span>
    </li>
  );
}
