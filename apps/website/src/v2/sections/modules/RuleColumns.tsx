import { useState } from "react";
import { Eyebrow } from "../../components/Eyebrow";
import { Reveal } from "../../components/Reveal";
import { Segmented } from "../../components/Segmented";
import { SEAT_RULES, type SeatRuleName } from "../../content/modules";
import { SeatRule } from "../../product/SeatRule";
import { SAMPLE_NOTE } from "../../product/samples";

/** The seating rule in words and beside it as a picture. The switch changes both. */
export function RuleColumns() {
  const [rule, setRule] = useState<SeatRuleName>("strict");
  return (
    <>
      <Reveal>
        <Eyebrow>The rule</Eyebrow>
        <h2 className="v2-title">Look around any seat.</h2>
        <Segmented
          label="Seating rule"
          options={[
            { value: "strict", label: "Strict" },
            { value: "relaxed", label: "Relaxed" },
          ]}
          value={rule}
          onChange={setRule}
        />
        <p className="v2-lead v2-soft" aria-live="polite">
          {SEAT_RULES[rule]}
        </p>
      </Reveal>
      <Reveal order={1}>
        <SeatRule rule={rule} />
        <p className="v2-small v2-soft v2-sample-note">{SAMPLE_NOTE}</p>
      </Reveal>
    </>
  );
}
