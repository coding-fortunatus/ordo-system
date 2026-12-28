import { LinkButton } from "../../components/Button";
import { Eyebrow } from "../../components/Eyebrow";
import { MODULES, MODULE_SLUGS, type ModuleSlug } from "../../content/modules";

/** The label, the page heading, its line and the one green button. */
export function StageTitle({ slug }: { slug: ModuleSlug }) {
  const { name, title } = MODULES[slug];
  return (
    <>
      <Eyebrow>
        Stage {MODULE_SLUGS.indexOf(slug) + 1}, {name}
      </Eyebrow>
      <h1 className="v2-display">{title}</h1>
    </>
  );
}

export function StageLead({ slug }: { slug: ModuleSlug }) {
  return (
    <>
      <p className="v2-lead v2-soft">{MODULES[slug].lead}</p>
      <LinkButton path="/demo" look="signal">
        Book a demo
      </LinkButton>
    </>
  );
}
