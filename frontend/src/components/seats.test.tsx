import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { SeatLoader, SeatProgress, seatsFilled } from "./seats";

test("the hall is only full when the run is", () => {
  expect(seatsFilled(0)).toBe(0);
  expect(seatsFilled(50)).toBe(30);
  expect(seatsFilled(99.9)).toBe(59);
  expect(seatsFilled(100)).toBe(60);
  expect(seatsFilled(140)).toBe(60);
});

test("progress is announced and the next seat is lit only while running", () => {
  const { container, rerender } = render(<SeatProgress label="Timetable progress" value={50} />);
  expect(screen.getByRole("progressbar", { name: "Timetable progress" })).toHaveAttribute("aria-valuenow", "50");
  expect(container.querySelectorAll('[data-seat="taken"]')).toHaveLength(30);
  expect(container.querySelectorAll('[data-seat="next"]')).toHaveLength(1);
  rerender(<SeatProgress label="Timetable progress" value={50} state="failed" />);
  expect(container.querySelectorAll('[data-seat="next"]')).toHaveLength(0);
  rerender(<SeatProgress label="Timetable progress" value={50} state="done" />);
  expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
});

test("a loader beside words stays silent", () => {
  const { rerender } = render(<SeatLoader />);
  expect(screen.queryByRole("status")).toBeNull();
  rerender(<SeatLoader label="Loading" />);
  expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
});
