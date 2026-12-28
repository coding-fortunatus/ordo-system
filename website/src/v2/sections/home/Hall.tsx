import { LinkButton } from "../../components/Button";
import { Eyebrow } from "../../components/Eyebrow";
import { GridBackground, Seam } from "../../components/Section";
import { SEATS } from "../../content/home";
import { useScene } from "../../motion/useScene";
import { HallPlan } from "../../product/HallPlan";
import { SAMPLE_NOTE } from "../../product/samples";

export function Hall() {
  const section = useScene<HTMLElement>("hall");
  return (
    <section ref={section} className="v2-hall v2-tone-ink">
      <Seam />
      <div className="v2-hall-stage">
        <GridBackground />
        <div className="v2-wrap">
          <div className="v2-hall-copy">
            <Eyebrow>{SEATS.label}</Eyebrow>
            <h2 className="v2-title">{SEATS.title}</h2>
            <p className="v2-lead v2-soft">{SEATS.lead}</p>
            <LinkButton path="/features/seats">See the seating module</LinkButton>
          </div>
          <div className="v2-hall-picture">
            <HallPlan seat={SEATS.seat} note={SEATS.seatNote} />
            <p className="v2-small v2-soft">{SAMPLE_NOTE}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
