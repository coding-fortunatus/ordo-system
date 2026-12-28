import type { CSSProperties } from "react";
import { LinkButton } from "../../components/Button";
import { Reveal } from "../../components/Reveal";
import { Section } from "../../components/Section";
import { SectionHead } from "../../components/SectionHead";
import { Tabs } from "../../components/Tabs";
import { AREAS, ROLES, ROLES_HEAD } from "../../content/home";

const slide = (order: number) => ({ "--order": order }) as CSSProperties;

export function Roles() {
  return (
    <Section seam>
      <div className="v2-wrap">
        <SectionHead
          label={ROLES_HEAD.label}
          title={ROLES_HEAD.title}
          action={<LinkButton path="/demo">Book a demo</LinkButton>}
        >
          {ROLES_HEAD.lead}
        </SectionHead>
        <Reveal>
          <Tabs label="Roles" item="role" names={ROLES.map((role) => role.name)}>
            {(index) => {
              const role = ROLES[index];
              return (
                <>
                  <div>
                    <div key={role.name}>
                      <h3 className="v2-subtitle v2-slide" style={slide(0)}>
                        {role.name}
                      </h3>
                      <p className="v2-soft v2-slide" style={slide(1)}>
                        {role.summary}
                      </p>
                    </div>
                    {/* Kept across roles, so areas light up and go out in place. */}
                    <ul className="v2-areas">
                      {AREAS.map((area) => {
                        const included = role.areas.includes(area);
                        return (
                          <li key={area} data-on={included || undefined}>
                            {area}
                            <span className="v2-sr-only">{included ? ", included" : ", not included"}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                  <div key={role.name}>
                    <p className="v2-label">Can do</p>
                    <ul className="v2-lead">
                      {role.can.map((line, i) => (
                        <li key={line} className="v2-slide" style={slide(i + 2)}>
                          {line}
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              );
            }}
          </Tabs>
        </Reveal>
      </div>
    </Section>
  );
}
