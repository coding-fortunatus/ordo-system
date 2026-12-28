import { useEffect } from "react";
import { SCENE_QUERIES } from "./sceneQueries";

const SEEN = "ordo-intro";
const LENGTH = 3300;
/** Phones go straight to the heading, as in styles/home.css. */
const PHONE = "(max-width: 767px)";
const PHONE_LENGTH = 1000;

/*
 * The opening sequence is CSS, switched on by data-v2-intro="play" on the
 * page. This script sets it before the first paint, so the finished opening
 * never flashes first. It plays once per visit, only from the top of the
 * page and only when movement is allowed.
 */
export const OPENING_SCRIPT = `(function(){try{if(scrollY<10&&!sessionStorage.getItem("${SEEN}")&&matchMedia("${SCENE_QUERIES.hero}").matches)document.documentElement.dataset.v2Intro="play"}catch(_){}})()`;

/** Ends the opening when it is done, or at once on a scroll, tap or key press. */
export function useOpening() {
  useEffect(() => {
    const page = document.documentElement;
    const end = () => {
      delete page.dataset.v2Intro;
      try {
        sessionStorage.setItem(SEEN, "1");
      } catch {
        // Storage can be blocked. The opening then plays again next time.
      }
      stop();
    };
    const timer = setTimeout(end, matchMedia(PHONE).matches ? PHONE_LENGTH : LENGTH);
    const events = ["wheel", "scroll", "pointerdown", "touchmove", "keydown"] as const;
    const stop = () => {
      clearTimeout(timer);
      events.forEach((name) => window.removeEventListener(name, end));
    };
    events.forEach((name) => window.addEventListener(name, end, { passive: true }));
    return () => {
      stop();
      delete page.dataset.v2Intro;
    };
  }, []);
}
