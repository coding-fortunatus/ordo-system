import { useRef, useState, type FormEvent } from "react";
import { submitDemoRequest, type DemoKind, type DemoRequestInput } from "@/lib/site-api";
import { CONTACT_EMAIL } from "../../content/site";

/** What the visitor types. `students` is a price band, kept out of student_count below. */
export interface DemoAnswers {
  name: string;
  email: string;
  institution: string;
  role: string;
  phone: string;
  students: string;
  message: string;
  /** Hidden from people. */
  website: string;
}

export type DemoField = keyof DemoAnswers;
export type DemoErrors = Partial<Record<DemoField, string>>;

const EMPTY: DemoAnswers = {
  name: "",
  email: "",
  institution: "",
  role: "",
  phone: "",
  students: "",
  message: "",
  website: "",
};

/** The service's names for the fields people can correct. */
const SERVICE_FIELDS: Record<string, DemoField> = {
  name: "name",
  email: "email",
  institution: "institution",
  job_title: "role",
  phone: "phone",
  message: "message",
};

function check(answers: DemoAnswers, kind: DemoKind): DemoErrors {
  const errors: DemoErrors = {};
  if (!answers.name.trim()) errors.name = "Tell us your name.";
  if (!/^\S+@\S+\.\S+$/.test(answers.email.trim())) errors.email = "Enter a valid email address.";
  if (!answers.institution.trim()) errors.institution = "Which institution is this for?";
  if (kind === "question" && !answers.message.trim()) errors.message = "Type your question.";
  return errors;
}

/**
 * The service only knows its own older student ranges, so the chosen band
 * goes on the first line of the message and student_count stays empty.
 */
function toRequest(answers: DemoAnswers, kind: DemoKind): DemoRequestInput {
  const message = answers.message.trim();
  return {
    kind,
    name: answers.name.trim(),
    email: answers.email.trim(),
    phone: answers.phone.trim(),
    institution: answers.institution.trim(),
    job_title: answers.role.trim(),
    student_count: "",
    message: [answers.students && `Students: ${answers.students}`, message].filter(Boolean).join("\n"),
    website: answers.website,
  };
}

/** An email to us with the answers already filled in, for when sending fails. */
export function answersAsEmail(answers: DemoAnswers, subject: string): string {
  const lines = [
    `Name: ${answers.name}`,
    `Work email: ${answers.email}`,
    `Institution: ${answers.institution}`,
    answers.role && `Role: ${answers.role}`,
    answers.phone && `Phone: ${answers.phone}`,
    answers.students && `Students: ${answers.students}`,
    answers.message && `\n${answers.message}`,
  ].filter(Boolean);
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\r\n"))}`;
}

/** Safari moves the keyboard but not the page, so the page is moved as well. */
export function goTo(el: HTMLElement) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ block: "center" });
}

export type DemoStatus = "typing" | "sending" | "failed" | "sent";

export function useDemoForm(kind: DemoKind) {
  const form = useRef<HTMLFormElement>(null);
  const [answers, setAnswers] = useState(EMPTY);
  const [errors, setErrors] = useState<DemoErrors>({});
  const [status, setStatus] = useState<DemoStatus>("typing");

  const change = (field: DemoField, value: string) => {
    setAnswers((now) => ({ ...now, [field]: value }));
    setErrors((now) => ({ ...now, [field]: undefined }));
  };

  /** Shows each problem beside its field and moves to the first one. */
  const showErrors = (found: DemoErrors) => {
    setErrors(found);
    const first = [...(form.current?.elements ?? [])].find(
      (el) => el instanceof HTMLElement && found[el.getAttribute("name") as DemoField],
    );
    if (first instanceof HTMLElement) goTo(first);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (status === "sending") return;
    const problems = check(answers, kind);
    if (Object.keys(problems).length) {
      setStatus("typing");
      showErrors(problems);
      return;
    }
    setErrors({});
    setStatus("sending");
    const result = await submitDemoRequest({ data: toRequest(answers, kind) }).catch(() => null);
    if (result?.ok) {
      setStatus("sent");
      return;
    }
    const refused: DemoErrors = {};
    for (const [name, messages] of Object.entries(result?.errors ?? {})) {
      const field = SERVICE_FIELDS[name];
      if (field) refused[field] = messages.join(" ");
    }
    if (Object.keys(refused).length) {
      setStatus("typing");
      showErrors(refused);
    } else {
      setStatus("failed");
    }
  };

  return { form, answers, errors, status, change, submit };
}
