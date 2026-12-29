import type { DemoKind } from "@/lib/demo-request";

/* Words for the Demo page. */

export const DEMO_HEAD = {
  label: "Demo",
  title: "See Ordo on your exams.",
  lead: "Ordo is set up for each institution, so there is no sign-up form. Tell us a little and we will show you around.",
} as const;

export interface DemoChoice {
  kind: DemoKind;
  title: string;
  text: string;
  /** Label of the button that sends the form. */
  send: string;
  next: string[];
}

export const DEMO_CHOICES: DemoChoice[] = [
  {
    kind: "demo",
    title: "Book a demo",
    text: "A 30 minute walkthrough on your own exam session.",
    send: "Request a demo",
    next: [
      "We reply within one working day to find a time.",
      "We walk through Ordo on a sample of your own timetable.",
      "If it fits, we set up your institution's private workspace.",
    ],
  },
  {
    kind: "setup",
    title: "Help me set up",
    text: "We load your faculties, halls and students with you.",
    send: "Request setup help",
    next: [
      "We reply within one working day to book a setup call.",
      "Together we import your faculties, courses, halls and students.",
      "Your first administrator gets an invite and you're ready to schedule.",
    ],
  },
  {
    kind: "question",
    title: "Ask a question",
    text: "Pricing, data, security, anything else.",
    send: "Send question",
    next: ["A person on the Ordo team reads every message.", "We reply by email within one working day."],
  },
];

export function readDemoKind(value: unknown): DemoKind | undefined {
  return DEMO_CHOICES.find((choice) => choice.kind === value)?.kind;
}
