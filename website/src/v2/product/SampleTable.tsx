import type { ReactNode } from "react";
import { BROADSHEET, RECORDS, SEATED } from "./samples";

interface SampleTableProps {
  head: ReactNode[];
  rows: ReactNode[][];
  /** Columns left out on phones, counted from 0. */
  wideOnly?: number[];
  /** One last row, right across the sheet. */
  foot?: string;
}

/** The plain table every printed sheet and list picture is drawn with. */
export function SampleTable({ head, rows, wideOnly = [], foot }: SampleTableProps) {
  const cell = (i: number) => (wideOnly.includes(i) ? "v2-wide-only" : undefined);
  return (
    <table className="v2-table">
      <thead>
        <tr>
          {head.map((text, i) => (
            <th key={i} className={cell(i)}>
              {text}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, r) => (
          <tr key={r}>
            {row.map((text, i) => (
              <td key={i} className={cell(i)}>
                {text}
              </td>
            ))}
          </tr>
        ))}
        {foot && (
          <tr className="v2-table-foot">
            <td colSpan={head.length}>{foot}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
}

export function RecordsTable() {
  return <SampleTable head={["Record", "Checked", "To fix"]} rows={RECORDS} wideOnly={[2]} />;
}

/** With sign-in columns it is an attendance sheet, without them a seat list. */
export function AttendanceTable({ rows, signing = true }: { rows: number; signing?: boolean }) {
  const seated = SEATED.slice(0, rows).map(([matric, seat], i) => [i + 1, matric, `Seat ${seat}`]);
  if (!signing) return <SampleTable head={["S/No", "Matric no", "Seat no"]} rows={seated} />;
  return (
    <SampleTable
      head={["S/No", "Matric no", "Seat no", "Script no", "Sign in", "Sign out"]}
      rows={seated.map((row) => [...row, "", "", ""])}
      wideOnly={[3, 5]}
    />
  );
}

export function Broadsheet() {
  return <SampleTable head={["Department", "Mon", "Tue", "Wed"]} rows={BROADSHEET} />;
}
