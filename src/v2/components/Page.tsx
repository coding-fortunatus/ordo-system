import type { ReactNode } from "react";
import { Closing } from "./Closing";
import { Footer } from "./Footer";
import { Header } from "./Header";
import type { Tone } from "./Section";

interface PageProps {
  /** Colour of the first section. */
  tone: Tone;
  /** Set when the first screen has its own green button. */
  signalAction?: boolean;
  children: ReactNode;
}

/** The frame every page shares: skip link, header, content, closing, footer. */
export function Page({ tone, signalAction = false, children }: PageProps) {
  return (
    <>
      <a className="v2-skip" href="#v2-main">
        Skip to content
      </a>
      <Header tone={tone} signalAction={signalAction} />
      <main id="v2-main" tabIndex={-1}>
        {children}
        <Closing />
      </main>
      <Footer />
    </>
  );
}
