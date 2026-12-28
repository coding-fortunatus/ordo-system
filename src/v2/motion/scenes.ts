/*
 * The three scroll scenes on Home. This file brings in GSAP, so it is only
 * ever loaded through useScene. Sections are pinned by CSS (position:
 * sticky); ScrollTrigger only reports how far through one the visitor is.
 * Positions and lengths below are shares of that distance, 0 to 1.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SCENE_QUERIES, type SceneName } from "./sceneQueries";
import { firstSeat, seatWipe } from "./seatWipe";

gsap.registerPlugin(ScrollTrigger);

const TRAVEL = "power2.inOut";
const ARRIVE = "expo.out";

type Scene = (section: HTMLElement, onStage?: (stage: number) => void) => () => void;

const share = (progress: number, from: number, to: number) => gsap.utils.clamp(0, 1, (progress - from) / (to - from));

/** Text widths settle once the font is in, which can move sections below. */
function refreshWithFonts() {
  void document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

const hero: Scene = (section, onStage) => {
  const find = gsap.utils.selector(section);
  const media = gsap.matchMedia();
  media.add({ pinned: SCENE_QUERIES.hero, wide: "(min-width: 1024px)" }, (context) => {
    if (!context.conditions?.pinned) return;
    const wide = context.conditions.wide;
    const [stage] = find<HTMLElement>(".v2-hero-stage");
    const [win] = find<HTMLElement>(".v2-hero-window");
    const [copy] = find<HTMLElement>(".v2-hero-copy");
    const [seat] = find<HTMLElement>(".v2-hero-seat");
    const [statement] = find<HTMLElement>(".v2-hero-statement");
    const height = () => stage.offsetHeight;
    const middle = () => Math.max(wide ? 88 : 76, (height() - win.offsetHeight) / 2 + (wide ? 28 : 20));

    const update = (self: ScrollTrigger) => {
      onStage?.(Math.min(4, Math.floor(share(self.progress, 0.16, 0.66) * 5)));
      const open = share(self.progress, 0.68, 0.9);
      statement.style.visibility = open > 0 ? "visible" : "";
      statement.style.clipPath = open > 0 ? seatWipe(open, stage.offsetWidth, height()) : "";
    };

    const timeline = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: update,
        onRefresh: (self) => {
          const place = firstSeat(stage.offsetWidth, height());
          gsap.set(seat, { left: place.left, top: place.top, width: place.size, height: place.size });
          update(self);
        },
      },
    });

    // Files gather and the window comes to the middle.
    timeline
      .fromTo(win, { y: 0, scale: 0.94 }, { y: () => middle() - win.offsetTop, scale: 1, duration: 0.14, ease: TRAVEL }, 0)
      .to(copy, { y: -90, duration: 0.14, ease: TRAVEL }, 0)
      .fromTo(copy, { opacity: 1 }, { opacity: 0, duration: 0.07 }, 0.02)
      // Off the screen for good, so its button no longer counts as visible.
      .set(copy, { y: () => -height() }, 0.141);
    for (const file of find<HTMLElement>(".v2-hero-file")) {
      timeline
        .to(
          file,
          {
            x: () => (stage.offsetWidth - file.offsetWidth) / 2 - file.offsetLeft,
            y: () => middle() + win.offsetHeight * 0.3 - file.offsetTop,
            duration: 0.13,
            ease: TRAVEL,
          },
          0,
        )
        .to(file, { opacity: 0, duration: 0.04 }, 0.1);
    }

    // Five equal stages, then the seat, then the page opens as the window leaves.
    timeline
      .fromTo(find("[data-hero-progress]"), { scaleX: 0 }, { scaleX: 1, duration: 0.5 }, 0.16)
      .fromTo(seat, { scale: 0 }, { scale: 1, duration: 0.035, ease: ARRIVE }, 0.655)
      .to(win, { y: () => middle() - win.offsetTop - height() * 1.15, duration: 0.2, ease: TRAVEL }, 0.7)
      .to({}, { duration: 0.1 }, 0.9);

    return () => {
      statement.style.visibility = "";
      statement.style.clipPath = "";
    };
  });
  refreshWithFonts();
  return () => media.revert();
};

const hall: Scene = (section) => {
  const find = gsap.utils.selector(section);
  const media = gsap.matchMedia();
  media.add(SCENE_QUERIES.hall, () => {
    const seats = find(".v2-place > b:not(.v2-place-signal)");
    gsap
      .timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: true },
      })
      .fromTo(
        seats,
        { scale: 0 },
        { scale: 1, duration: 0.058, ease: ARRIVE, stagger: 0.487 / seats.length },
        0.04,
      )
      // The hall turns to face the visitor. The angles are applied in home.css.
      .fromTo(
        find(".v2-hallplan-floor"),
        { "--tip": "56deg", "--turn": "-45deg", "--size": 0.82 },
        { "--tip": "0deg", "--turn": "0deg", "--size": 1, duration: 0.32, ease: TRAVEL },
        0.3,
      )
      .fromTo(find(".v2-place-signal"), { scale: 0 }, { scale: 1, duration: 0.1, ease: ARRIVE }, 0.64)
      .fromTo(seats, { opacity: 1 }, { opacity: 0.45, duration: 0.12 }, 0.66)
      .fromTo(find(".v2-hallplan-tag"), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.12, ease: ARRIVE }, 0.74)
      .to({}, { duration: 0.14 }, 0.86);
  });
  return () => media.revert();
};

const stepBack: Scene = (section) => {
  const media = gsap.matchMedia();
  media.add(SCENE_QUERIES.stepBack, () => {
    gsap
      .timeline({
        scrollTrigger: { trigger: section, start: "top top", end: "bottom bottom", scrub: true },
      })
      .fromTo(
        gsap.utils.selector(section)(".v2-golive-stage"),
        { scale: 1 },
        { scale: 0.95, duration: 0.5, ease: TRAVEL },
        0.5,
      );
  });
  return () => media.revert();
};

export const scenes: Record<SceneName, Scene> = { hero, hall, stepBack };
