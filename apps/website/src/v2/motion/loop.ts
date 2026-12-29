import { prefersStill } from "./onScroll";

const ARRIVE = "cubic-bezier(0.16, 1, 0.3, 1)";

/** Seconds within the loop. */
interface Appearance {
  start: number;
  length: number;
  /** When it leaves again, and how long that takes. */
  clear: number;
  clearing?: number;
  easing?: string;
}

/** Keyframes for something that arrives once in the loop and leaves near its end. */
export function appear(loop: number, from: Keyframe, to: Keyframe, when: Appearance): Keyframe[] {
  const { start, length, clear, clearing = 0.35, easing = ARRIVE } = when;
  const at = (seconds: number) => seconds / loop;
  return [
    { offset: 0, ...from },
    { offset: at(start), ...from, easing },
    { offset: at(start + length), ...to },
    { offset: at(clear), ...to },
    { offset: at(clear + clearing), ...from },
    { offset: 1, ...from },
  ];
}

/** Keyframes for something shown only between two moments, without a fade. */
export function during(loop: number, from: number, to: number): Keyframe[] {
  const easing = "steps(1, end)";
  return [
    { offset: 0, opacity: from === 0 ? 1 : 0, easing },
    { offset: from / loop, opacity: 1, easing },
    { offset: to / loop, opacity: to === loop ? 1 : 0, easing },
    { offset: 1, opacity: to === loop ? 1 : 0 },
  ];
}

/** Keyframes for each part of a picture, by its data-loop name. */
export type LoopTracks = Record<string, (index: number) => Keyframe[]>;

/**
 * Plays a looping picture on one clock, so Pause holds every part of it. It
 * stops while off screen. The markup is the finished picture, which is what
 * shows without scripts or when less movement is asked for. The picture's own
 * Pause button is found inside it.
 */
export function playLoop(root: HTMLElement, seconds: number, tracks: LoopTracks) {
  if (prefersStill()) return;
  const duration = seconds * 1000;
  const animations = Object.entries(tracks).flatMap(([name, keyframes]) =>
    [...root.querySelectorAll(`[data-loop="${name}"]`)].map((el, i) =>
      el.animate(keyframes(i), { duration, iterations: Infinity }),
    ),
  );
  // Already in view: begin from the finished picture rather than blank it.
  const { top, bottom } = root.getBoundingClientRect();
  const begun = top < window.innerHeight && bottom > 0;
  for (const animation of animations) {
    animation.pause();
    animation.currentTime = begun ? duration * 0.75 : 0;
  }

  let onScreen = false;
  let held = false;
  const update = () => {
    for (const animation of animations) {
      if (onScreen && !held) animation.play();
      else animation.pause();
    }
  };
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    update();
  }).observe(root);

  const button = root.querySelector(".v2-pause");
  button?.addEventListener("click", () => {
    held = !held;
    button.querySelector("[data-word]")!.textContent = held ? "Play" : "Pause";
    update();
  });
}
