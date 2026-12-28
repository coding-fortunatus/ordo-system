import type { APIRoute } from "astro";
import { API_URL } from "astro:env/server";
import type { DemoRequestInput, DemoRequestResult } from "@/lib/demo-request";

export const prerender = false;

const FIELDS: Array<keyof DemoRequestInput> = [
  "kind", "name", "email", "phone", "institution", "job_title", "student_count", "message", "website",
];

const answer = (result: DemoRequestResult, status = 200) => Response.json(result, { status });

/** Only this site's own pages may send the form. */
function isOwnPage(request: Request): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === request.headers.get("host");
}

/*
 * Posts the demo form to Django from this server, passing on the visitor's
 * address so Django's per visitor limit counts them, not us. Errors come
 * back as values so the form can show them next to the fields.
 */
export const POST: APIRoute = async ({ request, clientAddress }) => {
  if (!isOwnPage(request)) return answer({ ok: false, detail: "Forbidden" }, 403);
  // A form sent before the page finished loading arrives without its script,
  // so without the visitor's choice. Take them back to it.
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return new Response(null, { status: 303, headers: { Location: "/demo" } });
  }

  const raw = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const data = Object.fromEntries(
    FIELDS.map((key) => [key, typeof raw[key] === "string" ? raw[key].slice(0, 2000) : ""]),
  );
  try {
    const response = await fetch(`${API_URL.replace(/\/+$/, "")}/api/public/demo-requests/`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(clientAddress ? { "X-Forwarded-For": clientAddress } : {}),
      },
      body: JSON.stringify(data),
    });
    if (response.ok) return answer({ ok: true });
    const body = (await response.json().catch(() => ({}))) as { detail?: string; errors?: Record<string, string[]> };
    return answer({
      ok: false,
      detail: body.detail ?? "Something went wrong. Please try again.",
      errors: body.errors,
    });
  } catch {
    return answer({
      ok: false,
      detail: "We couldn't send that just now. Please try again, or email hello@ordo.app.",
    });
  }
};
