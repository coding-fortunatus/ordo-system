import { LinkButton } from "../../components/Button";
import { Eyebrow } from "../../components/Eyebrow";
import { Section, type Tone } from "../../components/Section";
import { MODULES, MODULE_SLUGS, type ModuleSlug } from "../../content/modules";

/** Hands over to the next stage. The last one leads back to the first. */
export function NextStage({ after, tone = "mist" }: { after: ModuleSlug; tone?: Tone }) {
  const index = (MODULE_SLUGS.indexOf(after) + 1) % MODULE_SLUGS.length;
  const slug = MODULE_SLUGS[index];
  const { name, invitation } = MODULES[slug];
  return (
    <Section tone={tone} seam>
      <div className="v2-wrap v2-next-stage">
        <div>
          <Eyebrow>{index === 0 ? "Back to stage 1" : `Next, stage ${index + 1}`}</Eyebrow>
          <h2 className="v2-title">{invitation}</h2>
        </div>
        <LinkButton path={`/features/${slug}`}>Open {name.toLowerCase()}</LinkButton>
      </div>
    </Section>
  );
}
