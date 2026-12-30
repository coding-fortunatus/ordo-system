import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type AxiosResponse } from "axios";
import { platformApi } from "@/lib/api";
import { ConfirmProvider } from "@/lib/confirm";
import { usePlatformAuth } from "@/lib/platform-auth";
import { ok, renderWithQuery } from "@/test/render";
import ConsoleBillingPage from "./billing";
import { SchoolForm } from "./school-form";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a href="#">{children}</a>,
  useNavigate: () => vi.fn(),
}));

vi.mock("@/lib/platform-auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/platform-auth")>()),
  usePlatformAuth: vi.fn(),
}));

const QUOTED = {
  id: 1, code: "enterprise", name: "Enterprise", max_students: null, max_staff_users: null,
  price: null, semester_price: null, features: [], is_active: true, school_count: 0, deletable: true,
};

const PREFILL = {
  name: "Unilag", slug: "unilag", plan: "enterprise",
  first_admin_name: "Ada Obi", first_admin_email: "ada@unilag.edu.ng",
};

beforeEach(() => {
  vi.mocked(usePlatformAuth).mockReturnValue({
    admin: { id: 1, email: "a@ordo.app", name: "A", role: "owner" },
  } as ReturnType<typeof usePlatformAuth>);
});

describe("billing a new school", () => {
  function renderForm() {
    vi.spyOn(platformApi, "get").mockResolvedValue(ok([QUOTED]));
    renderWithQuery(<SchoolForm prefill={PREFILL} />);
  }
  const submit = () => screen.getByRole("button", { name: /create school/i });

  it("is on, sends the agreed price, and shows what the server still needs", async () => {
    const post = vi.spyOn(platformApi, "post").mockRejectedValue(
      new AxiosError("bad", "400", undefined, undefined, {
        status: 400,
        data: { detail: "Invalid", errors: { renews_on: ["Add the renewal date."] } },
      } as AxiosResponse),
    );
    const user = userEvent.setup();
    renderForm();

    expect(screen.getByRole("switch", { name: "Bill this school" })).toBeChecked();
    await user.type(screen.getByLabelText(/agreed price/i), "750000");
    await user.click(submit());

    expect(await screen.findByText("Add the renewal date.")).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith(
      "/schools/", expect.objectContaining({ billed: true, agreed_price: 750000 }),
    );
  });

  it("can be turned off for a free pilot, even with a bad price left behind", async () => {
    const post = vi.spyOn(platformApi, "post").mockResolvedValue(ok({ id: 9, name: "Unilag" }));
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText(/agreed price/i), "lots");
    await user.click(screen.getByRole("switch", { name: "Bill this school" }));
    expect(screen.queryByLabelText(/agreed price/i)).not.toBeInTheDocument();
    await user.click(submit());

    await vi.waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/schools/", expect.objectContaining({ billed: false, agreed_price: null }),
      ),
    );
  });
});

describe("ConsoleBillingPage", () => {
  it("names each school that is not being billed, and why", async () => {
    vi.spyOn(platformApi, "get").mockImplementation(async (url: string) =>
      url === "/billing/"
        ? ok({
            configured: true, live: true, owed_kobo: 0, unpaid: 0, overdue: 0, to_review: 0,
            stuck_events: [],
            not_billed: [
              { id: 1, name: "Dateless Uni", why: "no_date" },
              { id: 2, name: "Pilot Uni", why: "off" },
            ],
          })
        : ok({ count: 0, next: null, previous: null, results: [] }),
    );
    renderWithQuery(<ConfirmProvider><ConsoleBillingPage search={{}} /></ConfirmProvider>);

    expect((await screen.findByText("Dateless Uni")).closest("li")).toHaveTextContent("No renewal date");
    expect(screen.getByText("Pilot Uni").closest("li")).toHaveTextContent("Turned off");
  });
});
