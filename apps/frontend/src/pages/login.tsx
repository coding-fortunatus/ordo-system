import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useSearch } from "@tanstack/react-router";
import { RedirectHome } from "@/components/route-guards";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@ordo/ui/components/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@ordo/ui/components/form";
import { Input } from "@ordo/ui/components/input";
import { PasswordInput } from "@ordo/ui/components/password-input";
import { Alert, AlertDescription } from "@ordo/ui/components/alert";
import { useAuth } from "@/lib/auth";
import { extractErrorEnvelope } from "@/lib/api";
import { ThemeToggle } from "@/components/theme-toggle";
import { Wordmark } from "@ordo/ui/components/logo";
import { SeatRoom } from "@ordo/ui/components/seats";
import { InstitutionLogo } from "@/components/institution-logo";
import { useOrigins } from "@/lib/config";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const { login, status } = useAuth();
  const search = useSearch({ from: "/login" });
  const origins = useOrigins();
  // The wordmark links to the marketing site when SITE_URL is set.
  const siteHref = origins.site ? `${origins.site}/` : undefined;
  const [topError, setTopError] = useState<string | null>(null);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  // The page they were sent here from. Only same-app paths, never an
  // attacker-supplied absolute URL. Signing in sets the status, so this one
  // redirect serves both a fresh sign in and someone already signed in.
  if (status === "authenticated") {
    const back = search.redirect;
    return <RedirectHome href={back?.startsWith("/") && !/^\/[/\\]/.test(back) ? back : "/"} />;
  }

  const onSubmit = async (values: FormValues) => {
    setTopError(null);
    try {
      await login(values.email, values.password);
    } catch (err) {
      const envelope = extractErrorEnvelope(err);
      setTopError(envelope.detail);
      if (envelope.errors) {
        for (const [field, messages] of Object.entries(envelope.errors)) {
          if (field === "email" || field === "password") {
            form.setError(field, { message: messages.join(", ") });
          }
        }
      }
    }
  };

  return (
    <div className="relative grid min-h-screen bg-background lg:grid-cols-[1.05fr_1fr]">
      {/* Editorial pane — solid brand-soft */}
      <div
        className="relative hidden overflow-hidden border-r border-[color:var(--border)] lg:block"
        style={{ backgroundColor: "var(--brand-soft)" }}
      >
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <div className="flex items-center justify-between">
            <a
              href={siteHref}
              className="inline-flex"
            >
              <Wordmark size="lg" />
            </a>
          </div>

          <div className="max-w-xl">
            <h2
              className="animate-fade-up font-heading font-medium text-[2.75rem] leading-[1.02] tracking-[-0.02em] text-foreground text-balance xl:text-[3.5rem]"
              style={{ ["--anim-delay" as string]: "140ms" }}
            >
              Run the exam session
              <br />
              <span style={{ color: "var(--brand-strong)" }}>
                from one quiet room
              </span>
            </h2>
            <p
              className="animate-fade-up mt-6 max-w-md text-[15px] leading-[1.7] text-muted-foreground"
              style={{ ["--anim-delay" as string]: "240ms" }}
            >
              Schedule exams, assign halls, seat students and print the paperwork, all in one place. You can watch each step happen live.
            </p>

            <ul className="mt-10 space-y-3.5">
              {[
                "Conflict-free timetable in under a minute",
                "Anti-cheating seat allocation with manual override",
                "DOCX, Excel, and CSV exports ready for the printer",
              ].map((text, i) => (
                <li
                  key={text}
                  className="animate-fade-up flex items-start gap-3 text-[14px] text-foreground"
                  style={{
                    ["--anim-delay" as string]: `${340 + i * 90}ms`,
                  }}
                >
                  <span
                    className="mt-0.5 inline-flex size-4 items-center justify-center"
                    style={{
                      backgroundColor: "var(--brand)",
                      color: "var(--brand-foreground)",
                    }}
                  >
                    <Check className="size-2.5" strokeWidth={3} />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-6 text-[12px] text-muted-foreground">
            <SeatRoom columns={20} rows={4} />
            <span className="block">&copy; {new Date().getFullYear()} Ordo</span>
          </div>
        </div>
      </div>

      {/* Form pane */}
      <div className="relative flex flex-col">
        {/* Theme toggle — anchored top-right of the form pane on desktop */}
        <div className="absolute right-4 top-4 z-10 hidden lg:block">
          <ThemeToggle size="sm" iconOnly />
        </div>
        <div className="flex items-center justify-between border-b border-[color:var(--border)] px-6 py-5 lg:hidden">
          <a
            href={siteHref}
            className="inline-flex"
          >
            <Wordmark />
          </a>
          <div className="flex items-center gap-2">
            <ThemeToggle size="sm" iconOnly />
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 py-16 lg:px-12">
          <div className="w-full max-w-[380px]">
            <InstitutionLogo
              size={88}
              className="animate-fade-up mb-8 flex"
            />
            <h1
              className="animate-fade-up font-heading font-medium text-[2.5rem] leading-[1.02] tracking-[-0.02em]"
              style={{ ["--anim-delay" as string]: "80ms" }}
            >
              Sign in
            </h1>
            <p
              className="animate-fade-up mt-3 text-[14px] leading-[1.65] text-muted-foreground"
              style={{ ["--anim-delay" as string]: "180ms" }}
            >
              Use your work email and password. Need an account? Ask an
              administrator to invite you.
            </p>

            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="animate-fade-up mt-10 space-y-5"
                style={{ ["--anim-delay" as string]: "260ms" }}
                noValidate
              >
                {topError && (
                  <Alert variant="destructive" className="border-[color:var(--destructive)]/30 bg-[color:var(--destructive)]/10 text-[color:var(--destructive)]">
                    <AlertDescription>{topError}</AlertDescription>
                  </Alert>
                )}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px] text-muted-foreground">
                        Email
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          autoComplete="email"
                          autoFocus
                          placeholder="you@university.edu"
                          className="h-11"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[12px] text-muted-foreground">
                        Password
                      </FormLabel>
                      <FormControl>
                        <PasswordInput
                          autoComplete="current-password"
                          className="h-11"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  busy={form.formState.isSubmitting}
                  type="submit"
                  variant="brand"
                  size="lg"
                  className="w-full"
                  disabled={form.formState.isSubmitting}
                >
                  {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
                  {!form.formState.isSubmitting && (
                    <ArrowRight data-icon="inline-end" strokeWidth={2.25} />
                  )}
                </Button>
              </form>
            </Form>

          </div>
        </div>
      </div>
    </div>
  );
}
