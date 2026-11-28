import { useState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FileUploadCard } from "@/components/file-upload-card";
import {
  useUploadCourses,
  useUploadDepartments,
  useUploadHalls,
} from "@/api/uploads";
import {
  useEnableBulkUpload,
  useSystemSettings,
} from "@/api/system";
import { toast } from "@/lib/use-toast";
import { extractErrorEnvelope } from "@/lib/api";
import { PageHeader } from "@/components/layout/page-header";
import { isSuperAdmin, useAuth } from "@/lib/auth";
import { ArrowRight, Lock } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { UploadColumn } from "@/components/file-upload-card";

export default function UploadsPage() {
  const { user } = useAuth();
  const settings = useSystemSettings();
  const enable = useEnableBulkUpload();
  const locked = !!settings.data?.has_timetable;
  // Re-enabling invalidates the timetable, so it is restricted to super admins.
  const canUnlock = isSuperAdmin(user);

  const departments = useUploadDepartments();
  const halls = useUploadHalls();
  const courses = useUploadCourses();

  const [departmentsResult, setDepartmentsResult] =
    useState<{ created: number; updated: number } | null>(null);
  const [hallsResult, setHallsResult] =
    useState<{ created: number; updated: number } | null>(null);
  const [coursesResult, setCoursesResult] =
    useState<{ created: number; updated: number } | null>(null);

  const onEnable = async () => {
    try {
      await enable.mutateAsync();
      toast({ title: "Uploads re-enabled" });
    } catch (err) {
      toast({
        title: "Could not unlock",
        description: extractErrorEnvelope(err).detail,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-10">
      <PageHeader
        section="Admin · Uploads"
        title="Bulk uploads"
        description="Load your institution's departments, courses and exam halls from CSV files. Each card lists the columns it expects and has a template you can fill in."
        meta={
          <span
            className={
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] " +
              (locked
                ? "bg-[color:var(--accent-yellow)] text-[color:var(--accent-yellow-fg)]"
                : "bg-[color:var(--accent-green)] text-[color:var(--accent-green-fg)]")
            }
          >
            <Lock className="size-3" strokeWidth={2.25} />
            {locked ? "Sealed · timetable exists" : "Open · accepting uploads"}
          </span>
        }
      />

      {locked && (
        <Alert className="border-[color:var(--accent-yellow-fg)]/20 bg-[color:var(--accent-yellow)]/40">
          <AlertTitle className="font-serif text-[1.125rem]">
            Uploads are locked
          </AlertTitle>
          <AlertDescription className="flex items-center justify-between gap-3">
            <span>
              A timetable already exists for this session. If you turn uploads back on to add new data, the current timetable will no longer be valid.
              {!canUnlock &&
                " A super admin must re-enable uploads before you can continue."}
            </span>
            {canUnlock && (
              <Button
                size="sm"
                variant="outline"
                onClick={onEnable}
                disabled={enable.isPending}
              >
                Re-enable
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

      <UploadGuide />

      <div className="space-y-6">
        <FileUploadCard
          step={1}
          title="Departments"
          description="The academic departments in your institution. Upload these first: classes are created inside a department."
          columns={DEPARTMENT_COLUMNS}
          notes={[
            "Matched on Code. Uploading a code that already exists renames that department instead of adding a new one.",
          ]}
          template={{
            filename: "departments-template.csv",
            rows: [
              ["Name", "Code"],
              ["Computer Science", "CSC"],
              ["Mechanical Engineering", "MEG"],
            ],
          }}
          disabled={locked}
          isPending={departments.isPending}
          result={departmentsResult}
          error={departments.error}
          onUpload={async (file) => {
            const r = await departments.mutateAsync(file);
            setDepartmentsResult(r);
            toast({
              title: "Departments uploaded",
              description: `Created ${r.created}, updated ${r.updated}`,
            });
          }}
        />
        <FileUploadCard
          step={2}
          title="Courses"
          description="The course catalog. A class can only be linked to courses that are already here, so upload this before class course lists."
          columns={COURSE_COLUMNS}
          notes={[
            "Matched on COURSE CODE. Re-uploading a code updates its title and exam type.",
          ]}
          template={{
            filename: "courses-template.csv",
            rows: [
              ["COURSE CODE", "COURSE TITLE", "EXAM TYPE"],
              ["CSC 101", "Introduction to Computing", "PBE"],
              ["GST 102", "Use of English", "CBE"],
            ],
          }}
          disabled={locked}
          isPending={courses.isPending}
          result={coursesResult}
          error={courses.error}
          onUpload={async (file) => {
            const r = await courses.mutateAsync(file);
            setCoursesResult(r);
            toast({
              title: "Courses uploaded",
              description: `Created ${r.created}, updated ${r.updated}`,
            });
          }}
        />
        <FileUploadCard
          step={3}
          title="Halls"
          description="The exam venues and how their seats are laid out. The seating plan uses the layout to keep students from the same course apart."
          columns={HALL_COLUMNS}
          notes={[
            "Matched on EXAM VENUE. Re-uploading a hall replaces its capacity and layout.",
            <>
              A rectangular hall needs <Mono>ROWS</Mono> and <Mono>COLS</Mono>. If its rows
              have different lengths, give <Mono>ROW_SEATS</Mono> instead.
            </>,
          ]}
          template={{
            filename: "halls-template.csv",
            rows: [
              ["EXAM VENUE", "CAPACITY", "ROWS", "COLS", "ROW_SEATS", "ALIGN", "GROUP", "SEAT_ORDER"],
              ["BE 101", "120", "10", "12", "", "", "", ""],
              ["Main Auditorium", "42", "", "", "10,12,12,8", "center", "AUD", "snake"],
            ],
          }}
          disabled={locked}
          isPending={halls.isPending}
          result={hallsResult}
          error={halls.error}
          onUpload={async (file) => {
            const r = await halls.mutateAsync(file);
            setHallsResult(r);
            toast({
              title: "Halls uploaded",
              description: `Created ${r.created}, updated ${r.updated}`,
            });
          }}
        />
      </div>

      <section className="flex flex-col gap-4 border border-dashed border-foreground/15 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-4">
          <span
            aria-hidden
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-full border border-foreground/15 font-mono text-xs tabular-nums"
          >
            4
          </span>
          <div>
            <h2 className="text-base font-semibold uppercase tracking-wider">
              Students and class courses
            </h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-muted-foreground">
              Each class has its own uploads for its student list and the courses it writes.
              Open a class to upload them.
            </p>
          </div>
        </div>
        <Button variant="outline" render={<Link to="/classes" />} nativeButton={false}>
          Go to classes
          <ArrowRight data-icon="inline-end" />
        </Button>
      </section>
    </div>
  );
}

function Mono({ children }: { children: React.ReactNode }) {
  return <code className="font-mono text-[12px] text-foreground">{children}</code>;
}

function UploadGuide() {
  const tips = [
    {
      title: "Go in order",
      body: "Departments, then courses, then halls. Students and class courses come last, from each class's page.",
    },
    {
      title: "Headers are forgiving",
      body: "Column names ignore case and extra spaces, and the column order does not matter. Extra columns are ignored.",
    },
    {
      title: "All or nothing",
      body: "If any row has a problem, nothing is saved. You get a list of the rows to fix, then upload the same file again.",
    },
    {
      title: "Safe to re-upload",
      body: "Existing records are updated, not duplicated. Save from Excel as CSV UTF-8 or plain CSV.",
    },
  ];
  return (
    <section aria-label="Before you upload">
      <dl className="grid grid-cols-1 gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
        {tips.map((t) => (
          <div key={t.title} className="border-t border-foreground/10 pt-3">
            <dt className="text-xs font-semibold uppercase tracking-wider">{t.title}</dt>
            <dd className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">{t.body}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const DEPARTMENT_COLUMNS: UploadColumn[] = [
  { name: "Name", required: true, example: "Computer Science", note: "Full department name." },
  { name: "Code", required: true, example: "CSC", note: "Short unique code. Saved in capitals." },
];

const COURSE_COLUMNS: UploadColumn[] = [
  { name: "COURSE CODE", required: true, example: "CSC 101", note: "Unique per course." },
  { name: "COURSE TITLE", required: true, example: "Introduction to Computing" },
  {
    name: "EXAM TYPE",
    required: true,
    example: "PBE",
    note: "PBE for paper-based or CBE for computer-based.",
  },
];

const HALL_COLUMNS: UploadColumn[] = [
  { name: "EXAM VENUE", required: true, example: "BE 101", note: "Hall name, unique." },
  { name: "CAPACITY", required: true, example: "120", note: "Whole number of seats." },
  { name: "ROWS", required: "If no ROW_SEATS", example: "10", note: "Rows of seats, front to back." },
  { name: "COLS", required: "If no ROW_SEATS", example: "12", note: "Seats in each row." },
  {
    name: "ROW_SEATS",
    required: false,
    advanced: true,
    example: '"10,12,12,8"',
    note: "Seats in each row, front row first, for halls with uneven rows. Quote it so the commas stay in one cell. Replaces ROWS and COLS.",
  },
  {
    name: "ALIGN",
    required: false,
    advanced: true,
    example: "center",
    note: "Where shorter rows sit: left (default), center or right.",
  },
  {
    name: "GROUP",
    required: false,
    advanced: true,
    example: "BE",
    note: "Halls that stand together share a group. Left blank, it is taken from the hall name.",
  },
  {
    name: "SEAT_ORDER",
    required: false,
    advanced: true,
    example: "snake",
    note: (
      <>
        How seats are numbered: <Mono>rows</Mono> (default), <Mono>rows_rtl</Mono>,{" "}
        <Mono>snake</Mono>, <Mono>snake_rtl</Mono>, <Mono>columns</Mono> or{" "}
        <Mono>columns_snake</Mono>.
      </>
    ),
  },
];
