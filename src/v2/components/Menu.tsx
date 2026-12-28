import { useEffect, type RefObject } from "react";
import { MAIN_LINKS } from "../content/site";
import { LinkButton } from "./Button";
import { EmailLink, SocialLinks } from "./ContactLinks";
import { SiteLink } from "./SiteLink";
import { Wordmark } from "./Wordmark";

/**
 * Full-screen menu below 1,024 pixels. A modal <dialog>, so the browser
 * keeps focus inside, closes it on Escape and gives focus back to the menu
 * button.
 */
export function Menu({ ref, onClose }: { ref: RefObject<HTMLDialogElement | null>; onClose: () => void }) {
  const close = () => ref.current?.close();

  // The menu button is gone on wide screens, so don't leave the menu behind.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const onChange = () => wide.matches && ref.current?.close();
    wide.addEventListener("change", onChange);
    return () => wide.removeEventListener("change", onChange);
  }, [ref]);

  return (
    <dialog ref={ref} id="v2-menu" className="v2-menu v2-tone-ink" aria-label="Menu" onClose={onClose}>
      <div className="v2-menu-top">
        <SiteLink path="/" aria-label="Ordo" onClick={close}>
          <Wordmark />
        </SiteLink>
        <button type="button" className="v2-burger" aria-label="Close menu" onClick={close}>
          <b />
          <b />
        </button>
      </div>
      <nav aria-label="Main">
        <ul>
          {MAIN_LINKS.map((link) => (
            <li key={link.path}>
              <SiteLink path={link.path} className="v2-nav-link" onClick={close}>
                <span>{link.label}</span>
              </SiteLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="v2-menu-end">
        <LinkButton path="/demo" look="signal" onClick={close}>
          Book a demo
        </LinkButton>
        <EmailLink />
        <SocialLinks />
      </div>
    </dialog>
  );
}
