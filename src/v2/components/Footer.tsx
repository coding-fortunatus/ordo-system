import { FOOTER_GROUPS, FOOTER_LINE, LEGAL_LINKS, legalLine } from "../content/site";
import { EmailLink, SocialLinks } from "./ContactLinks";
import { SiteLink } from "./SiteLink";
import { Wordmark } from "./Wordmark";

/** A Bone panel with a tab, framed by the closing section's Signal. */
export function Footer() {
  return (
    <footer className="v2-footer v2-tone-bone">
      <div className="v2-wrap">
        <i className="v2-footer-tab" aria-hidden="true" />
        <div className="v2-footer-columns">
          <p>{FOOTER_LINE}</p>
          {FOOTER_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="v2-label v2-soft">{group.label}</p>
              <ul>
                {group.links.map((link) => (
                  <li key={link.path}>
                    <SiteLink path={link.path}>{link.label}</SiteLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="v2-footer-contact">
            <p className="v2-label v2-soft">Contact</p>
            <EmailLink />
          </div>
          <div>
            <p className="v2-label v2-soft">Follow</p>
            <SocialLinks />
          </div>
        </div>
        <Wordmark className="v2-footer-wordmark" />
        <div className="v2-footer-legal v2-soft">
          {/* Server and visitor can be in different years around New Year. */}
          <span suppressHydrationWarning>{legalLine()}</span>
          {LEGAL_LINKS.map((link) => (
            <SiteLink key={link.path} path={link.path}>
              {link.label}
            </SiteLink>
          ))}
        </div>
      </div>
    </footer>
  );
}
