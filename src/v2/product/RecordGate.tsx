import { PauseButton } from "../components/PauseButton";
import { appear, useLoop, type LoopTracks } from "../motion/useLoop";
import { Picture } from "./Picture";
import { SAMPLE_NOTE } from "./samples";

interface Row {
  /** As it stands in the file. */
  raw: string;
  /** What comes out: the record, or the reason it is held. */
  clean: [string, string, string?];
  held?: boolean;
}

const ROWS: Row[] = [
  { raw: "BIO 101, General Biology, PBE", clean: ["BIO 101", "General Biology", "Paper"] },
  { raw: "GNS 101, Use of English, CBE", clean: ["GNS 101", "Use of English", "Computer"] },
  { raw: "BIO 101, General Biology, PBE", clean: ["Duplicate course code", "BIO 101 appears twice"], held: true },
  { raw: "MKT 401, Marketing Research, PBE", clean: ["MKT 401", "Marketing Research", "Paper"] },
  { raw: ", , ", clean: ["Blank row", "Remove it or fill it in"], held: true },
  { raw: "LIN 401, Language and Society, PBE", clean: ["LIN 401", "Language and Society", "Paper"] },
  { raw: "PSY 101, Introduction, PPR", clean: ["Exam type", "Use CBE or PBE"], held: true },
];

const LOOP = 9;
const CLEAR = 8.5;
const TRAVEL = "cubic-bezier(0.45, 0, 0.15, 1)";

/** When each row sets off for the gate. */
const setsOff = (i: number) => 0.4 + 0.62 * i;

const TRACKS: LoopTracks = {
  raw: (i) =>
    appear(LOOP, { opacity: 1, transform: "none" }, { opacity: 0.45, transform: "translateX(24px)" }, {
      start: setsOff(i),
      length: 0.5,
      clear: CLEAR,
      easing: TRAVEL,
    }),
  gate: (i) =>
    appear(LOOP, { transform: "scale(0)" }, { transform: "none" }, {
      start: setsOff(i) + 0.35,
      length: 0.25,
      clear: CLEAR,
    }),
  clean: (i) =>
    appear(LOOP, { clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }, {
      start: setsOff(i) + 0.45,
      length: 0.6,
      clear: CLEAR,
    }),
  count: () => appear(LOOP, { opacity: 0 }, { opacity: 1 }, { start: 5.3, length: 0.5, clear: CLEAR }),
};

/** Rows of a file meet a square gate one by one. Three are held, each with its reason. */
export function RecordGate() {
  const loop = useLoop<HTMLDivElement>(LOOP, TRACKS);
  return (
    <div ref={loop.ref} className="v2-gate v2-tone-mist">
      <Picture label="Illustration: rows of a course file pass through a check. Four are accepted and three are held with the reason.">
        <div className="v2-gate-row v2-gate-head">
          <span className="v2-label">courses.csv</span>
          <span />
          <span className="v2-label">Course records</span>
        </div>
        {ROWS.map(({ raw, clean: [first, second, third], held }, i) => (
          <div key={i} className="v2-gate-row" data-held={held}>
            <span className="v2-gate-raw v2-soft" data-loop="raw">
              {raw}
            </span>
            <i data-loop="gate" />
            <span className={held ? "v2-gate-clean" : "v2-gate-clean v2-tone-ink"} data-loop="clean">
              <b>{first}</b>
              <span>{second}</span>
              <span className="v2-soft">{third}</span>
            </span>
          </div>
        ))}
      </Picture>
      <div className="v2-gate-end">
        <span className="v2-small v2-soft">{SAMPLE_NOTE}</span>
        <PauseButton paused={loop.paused} onToggle={loop.toggle} of="the record check" />
        <strong data-loop="count" aria-hidden="true">
          3 rows to fix
        </strong>
      </div>
    </div>
  );
}
