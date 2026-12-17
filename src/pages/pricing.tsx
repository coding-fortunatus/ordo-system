import { Link } from "@tanstack/react-router";
import { ArrowRight, Check } from "lucide-react";
import type { Plan } from "@/lib/site-api";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@/components/logo";
import { useReveal } from "@/lib/use-reveal";
import { ACCESS_HREF, QUESTION_HREF, RequestAccessButton } from "@/components/request-access";

/** "₦450,000", or null for a plan priced by quotation. */
function formatPrice(price: number | null | undefined): string | null {
  return price == null ? null : `₦${price.toLocaleString("en-NG")}`;
}

function formatStudents(min: number | undefined, max: number | null): string {
  const n = (v: number) => v.toLocaleString("en-NG");
  if (max === null) return min ? `Over ${n(min - 1)} students` : "Unlimited students";
  return min ? `${n(min)} to ${n(max)} students` : `Up to ${n(max)} students`;
}

function formatLimit(value: number | null, noun: string): string {
  return value === null ? `Unlimited ${noun}` : `Up to ${value.toLocaleString("en-NG")} ${noun}`;
}

function PublicHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-[color:var(--border)] bg-background/70 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-6 sm:px-8">
        <Link to="/" className="flex items-center">
          <Wordmark size="lg" />
        </Link>
        <nav className="hidden items-center gap-8 text-[14px] text-muted-foreground md:flex">
          <Link to="/" className="transition-colors hover:text-[color:var(--brand-strong)]">
            Home
          </Link>
          <Link to="/features" className="transition-colors hover:text-[color:var(--brand-strong)]">
            Modules
          </Link>
          <Link to="/pricing" className="text-foreground" style={{ color: "var(--brand-strong)" }}>
            Pricing
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle iconOnly />
          <RequestAccessButton size="default" />
        </div>
      </div>
    </header>
  );
}

function PublicFooter() {
  return (
    <footer className="border-t border-[color:var(--border)] bg-background">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-6 py-8 font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground sm:flex-row sm:items-center sm:px-8">
        <span>&copy; {new Date().getFullYear()} Ordo · All rights reserved.</span>
        <span className="flex items-center gap-6">
          <Link to="/" className="transition-colors hover:text-[color:var(--brand-strong)]">
            Home
          </Link>
          <Link to="/features" className="transition-colors hover:text-[color:var(--brand-strong)]">
            Modules
          </Link>
          <a href={ACCESS_HREF} className="transition-colors hover:text-[color:var(--brand-strong)]">
            Book a demo
          </a>
        </span>
      </div>
    </footer>
  );
}

function PlanCard({ plan, index }: { plan: Plan; index: number }) {
  const price = formatPrice(plan.price);
  const semesterPrice = formatPrice(plan.semester_price);
  const dayRate = formatPrice(plan.day_rate);
  return (
    <article
      data-reveal
      style={{ "--reveal-delay": `${index * 70}ms` } as React.CSSProperties}
      className="flex flex-col gap-6 rounded-[14px] border border-[color:var(--border)] bg-card p-7"
    >
      <div>
        <h2 className="font-serif text-[1.625rem] leading-[1.1] tracking-[-0.01em]">{plan.name}</h2>
        <p className="mt-4 flex items-baseline gap-2">
          {price ? (
            <>
              <span className="font-serif text-[2.25rem] leading-none tabular-nums">{price}</span>
              <span className="text-[13px] text-muted-foreground">per academic session</span>
            </>
          ) : (
            <span className="font-serif text-[2.25rem] leading-none">Custom quote</span>
          )}
        </p>
        {semesterPrice && (
          <p className="mt-2 text-[13px] text-muted-foreground">
            or <span className="tabular-nums text-foreground">{semesterPrice}</span> per semester
          </p>
        )}
      </div>

      <ul className="space-y-1 text-[14px] text-muted-foreground">
        <li>{formatStudents(plan.min_students, plan.max_students)}</li>
        {plan.max_staff_users !== undefined && <li>{formatLimit(plan.max_staff_users, "staff accounts")}</li>}
        {dayRate && <li>{dayRate} per exam day, day by day</li>}
        {plan.onboarding_fee !== undefined && (
          <li>
            {plan.onboarding_fee === null
              ? "Onboarding by quotation"
              : `${formatPrice(plan.onboarding_fee)} onboarding, once`}
          </li>
        )}
      </ul>

      <ul className="flex-1 space-y-2 border-t border-[color:var(--border)] pt-6 text-[14px]">
        <li className="flex gap-2">
          <Check className="mt-0.5 size-4 shrink-0" style={{ color: "var(--brand-strong)" }} strokeWidth={2.25} />
          Timetable generation
        </li>
        {plan.features.map((f) => (
          <li key={f.key} className="flex gap-2">
            <Check className="mt-0.5 size-4 shrink-0" style={{ color: "var(--brand-strong)" }} strokeWidth={2.25} />
            {f.label}
          </li>
        ))}
      </ul>

      <Button
        render={<a href={price ? ACCESS_HREF : QUESTION_HREF} />}
        variant={price ? "brand" : "outline"}
        size="lg"
      >
        {price ? "Book a demo" : "Talk to us"}
        <ArrowRight data-icon="inline-end" strokeWidth={2.25} />
      </Button>
    </article>
  );
}

/** ``plans`` is null when the API couldn't be reached. */
export default function PricingPage({ plans, notes = [] }: { plans: Plan[] | null; notes?: string[] }) {
  useReveal();
  return (
    <div className="min-h-screen bg-background text-foreground antialiased">
      <PublicHeader />

      <main>
        <section className="border-b border-[color:var(--border)]">
          <div className="mx-auto max-w-7xl px-6 py-20 sm:px-8 lg:py-24">
            <h1
              data-reveal
              className="max-w-3xl font-serif text-[3rem] leading-[1.02] tracking-[-0.02em] sm:text-[4rem]"
            >
              Pricing
            </h1>
            <p
              data-reveal
              style={{ ["--reveal-delay" as string]: "120ms" }}
              className="mt-6 max-w-2xl text-[15px] leading-[1.7] text-muted-foreground"
            >
              One price per academic session, set by the size of your institution. Every plan
              includes setup help from our team.
            </p>
          </div>
        </section>

        <section style={{ backgroundColor: "var(--brand-soft)" }}>
          <div className="mx-auto max-w-7xl px-6 py-16 sm:px-8 lg:py-24">
            {plans && plans.length > 0 ? (
              <>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {plans.map((plan, i) => (
                    <PlanCard key={plan.code} plan={plan} index={i} />
                  ))}
                </div>
                {notes.length > 0 && (
                  <div data-reveal className="mt-8 max-w-2xl space-y-1 text-[13px] leading-[1.7] text-muted-foreground">
                    {notes.map((note) => (
                      <p key={note}>{note}</p>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div data-reveal className="max-w-xl">
                <p className="text-[15px] leading-[1.7] text-muted-foreground">
                  We price Ordo for each institution. Book a demo and we'll send you a quote.
                </p>
                <Button render={<a href={ACCESS_HREF} />} variant="brand" size="lg" className="mt-6">
                  Book a demo
                  <ArrowRight data-icon="inline-end" strokeWidth={2.25} />
                </Button>
              </div>
            )}
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
