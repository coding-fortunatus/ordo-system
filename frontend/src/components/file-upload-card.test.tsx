import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import userEvent from "@testing-library/user-event";
import { FileUploadCard } from "@/components/file-upload-card";

const csv = () => new File(["Name,Code\n"], "departments.csv", { type: "text/csv" });

function setup(props: Partial<React.ComponentProps<typeof FileUploadCard>> = {}) {
  const onUpload = props.onUpload ?? vi.fn().mockResolvedValue(undefined);
  const utils = render(
    <FileUploadCard
      title="Departments"
      description="CSV columns: Name, Code"
      isPending={false}
      {...props}
      onUpload={onUpload}
    />,
  );
  const input = utils.container.querySelector<HTMLInputElement>('input[type="file"]')!;
  return { ...utils, input, onUpload };
}

describe("FileUploadCard", () => {
  it("uploads the chosen file and clears the input", async () => {
    const { input, onUpload } = setup();
    const file = csv();

    await userEvent.upload(input, file);
    await userEvent.click(screen.getByRole("button", { name: /upload/i }));

    expect(onUpload).toHaveBeenCalledWith(file);
    expect(input.value).toBe("");
    expect(screen.getByRole("button", { name: /upload/i })).toBeDisabled();
  });

  it("keeps the file chosen and does not throw when the upload fails", async () => {
    const onUpload = vi.fn().mockRejectedValue(new Error("400"));
    const { input } = setup({ onUpload });

    await userEvent.upload(input, csv());
    await userEvent.click(screen.getByRole("button", { name: /upload/i }));

    expect(onUpload).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: /upload/i })).toBeEnabled();
  });

  it("hides the last success while an error is showing", () => {
    setup({
      result: { created: 2, updated: 0 },
      error: new Error("boom"),
    });

    expect(screen.queryByText("Upload complete")).not.toBeInTheDocument();
    expect(screen.getByText(/something went wrong/i)).toBeInTheDocument();
  });

  it("shows the result when there is no error", () => {
    setup({ result: { created: 1, updated: 3 } });

    expect(screen.getByText("Upload complete")).toBeInTheDocument();
    expect(screen.getByText(/created 1 record, updated 3/i)).toBeInTheDocument();
  });

  it("lists every row problem a refused upload reports", () => {
    const error = new AxiosError("Bad Request", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 400,
      statusText: "Bad Request",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: {
        detail: "2 problems in the file, so nothing was saved. Fix them and upload again.",
        rows: [
          { row: 3, message: "Code is blank." },
          { row: 7, message: "Code 'CSC' is also on row 2." },
        ],
      },
    });

    setup({ error });

    expect(screen.getByText(/2 problems in the file/)).toBeInTheDocument();
    const items = within(screen.getByRole("list", { name: /problems by row/i })).getAllByRole(
      "listitem",
    );
    expect(items.map((li) => li.textContent)).toEqual([
      "Row 3Code is blank.",
      "Row 7Code 'CSC' is also on row 2.",
    ]);
  });

  it("shows no row list for a file-level problem", () => {
    setup({ error: new Error("boom") });

    expect(screen.queryByRole("list", { name: /problems by row/i })).not.toBeInTheDocument();
  });
});
