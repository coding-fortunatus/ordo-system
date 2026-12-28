import { LinkButton } from "../../components/Button";
import { Reveal } from "../../components/Reveal";
import { ScrollArea } from "../../components/ScrollArea";
import { Seam } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { GOING_LIVE } from "../../content/home";
import { useScene } from "../../motion/useScene";

/** Holds still, then steps back as Questions slides over it. */
export function GoingLive() {
  const section = useScene<HTMLElement>("stepBack");
  return (
    <section ref={section} className="v2-golive v2-tone-forest">
      <Seam />
      <div className="v2-golive-floor">
        <div className="v2-golive-stage v2-tone-forest">
          <div className="v2-wrap">
            <SectionHead
              label={GOING_LIVE.label}
              title={GOING_LIVE.title}
              action={
                <LinkButton path="/demo" kind="setup">
                  Get help setting up
                </LinkButton>
              }
            >
              {GOING_LIVE.lead}
            </SectionHead>
            <ScrollArea label="The four steps" className="v2-steps">
              {GOING_LIVE.steps.map((step, i) => (
                <Reveal key={step.name} order={i} className="v2-step v2-tone-bone">
                  <p className="v2-label">Step {i + 1}</p>
                  <h3 className="v2-subtitle">{step.name}</h3>
                  <p className="v2-soft">{step.text}</p>
                </Reveal>
              ))}
            </ScrollArea>
          </div>
        </div>
      </div>
    </section>
  );
}
