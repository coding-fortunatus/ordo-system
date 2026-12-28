import type { ReactNode } from "react";
import { useRise } from "../motion/useRise";
import { AttendanceTable, Broadsheet, SampleTable } from "./SampleTable";

function Sheet({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="v2-wall-sheet v2-tone-bone">
      <p className="v2-subtitle">{title}</p>
      {children}
    </div>
  );
}

/** Share of the scrolled distance each column rises by. */
const SHARES = [0.1, 0.26, 0.16, 0.32] as const;

/** Four columns of printed sheets that rise at different speeds. */
export function SheetWall() {
  const ref = useRise<HTMLDivElement>(SHARES);
  return (
    <div ref={ref} className="v2-wall" aria-hidden="true">
      <div>
        <Sheet title="Attendance sheet">
          <AttendanceTable rows={7} signing={false} />
        </Sheet>
        <Sheet title="Broadsheet">
          <Broadsheet />
        </Sheet>
      </div>
      <div>
        <Sheet title="Hall Directory">
          <SampleTable
            head={["Hall", "Class", "Seats"]}
            rows={[
              ["LH 01", "ND1 Biology", "1 to 48"],
              ["LH 01", "HND1 Marketing", "2 to 40"],
              ["LH 02", "ND1 Psychology", "1 to 36"],
              ["Auditorium", "ND2 Statistics", "1 to 90"],
            ]}
          />
        </Sheet>
        <Sheet title="Attendance sheet">
          <AttendanceTable rows={7} signing={false} />
        </Sheet>
      </div>
      <div>
        <Sheet title="Broadsheet">
          <Broadsheet />
        </Sheet>
        <Sheet title="Seat arrangement">
          <AttendanceTable rows={5} signing={false} />
        </Sheet>
      </div>
      <div>
        <Sheet title="Timetable">
          <SampleTable
            head={["Date", "Sitting", "Course"]}
            rows={[
              ["Mon 12", "Morning", "GNS 101"],
              ["Mon 12", "Afternoon", "BIO 101"],
              ["Tue 13", "Morning", "MCB 201"],
              ["Tue 13", "Afternoon", "GNS 102"],
              ["Wed 14", "Morning", "PSY 101"],
            ]}
          />
        </Sheet>
        <Sheet title="Classes by sitting">
          <SampleTable
            head={["Sitting", "Classes"]}
            rows={[
              ["Mon, morning", "BIO I, MKT II"],
              ["Mon, afternoon", "PSY I, STA II"],
              ["Tue, morning", "MCB II, LIN IV"],
            ]}
          />
        </Sheet>
      </div>
    </div>
  );
}
