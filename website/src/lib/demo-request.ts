/* What the demo form and the endpoint behind it (pages/api/demo-request.ts) say to each other. */

export const DEMO_REQUEST_PATH = "/api/demo-request";

export type DemoKind = "demo" | "setup" | "question";

export interface DemoRequestInput {
  kind: DemoKind;
  name: string;
  email: string;
  phone: string;
  institution: string;
  job_title: string;
  student_count: string;
  message: string;
  /** Hidden from people; a bot that fills it in is quietly ignored. */
  website: string;
}

export type DemoRequestResult =
  | { ok: true }
  | { ok: false; detail: string; errors?: Record<string, string[]> };

/** Sends the form to this site's own server, which passes it on. The browser never calls the API. */
export async function submitDemoRequest(data: DemoRequestInput): Promise<DemoRequestResult> {
  const response = await fetch(DEMO_REQUEST_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return response.json();
}
