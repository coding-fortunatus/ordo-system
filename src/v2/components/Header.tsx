import { useRef, useState } from "react";
import { MAIN_LINKS } from "../content/site";
import { useScrolled, useSignalActionVisible } from "../motion/useHeaderState";
import { LinkButton } from "./Button";
import { Menu } from "./Menu";
import type { Tone } from "./Section";
import { SiteLink } from "./SiteLink";
import { Wordmark } from "./Wordmark";
import { cx } from "./cx";

interface HeaderProps {
  /** Colour of the page's first section, which shows through at the top. */
  tone: Tone;
  /** The first screen has its own green button. */
  signalAction: boolean;
}

export function Header({ tone, signalAction }: HeaderProps) {
  const scrolled = useScrolled();
  const actionVisible = useSignalActionVisible(signalAction);
  const menu = useRef<HTMLDialogElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <>
      <header className={cx("v2-header", scrolled ? "v2-header-solid" : `v2-header-on-${tone}`)}>
        <div>
          <SiteLink path="/" aria-label="Ordo" className="v2-header-logo">
            <Wordmark />
          </SiteLink>
          <nav aria-label="Main">
            {MAIN_LINKS.map((link) => (
              <SiteLink key={link.path} path={link.path} className="v2-nav-link">
                <span>{link.label}</span>
              </SiteLink>
            ))}
          </nav>
          <div className="v2-header-end">
            <LinkButton path="/demo" look={actionVisible ? "outline" : "signal"}>
              Book a demo
            </LinkButton>
            <button
              type="button"
              className="v2-burger"
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls="v2-menu"
              onClick={() => {
                menu.current?.showModal();
                setMenuOpen(true);
              }}
            >
              <b />
              <b />
            </button>
          </div>
        </div>
      </header>
      <Menu ref={menu} onClose={() => setMenuOpen(false)} />
    </>
  );
}
