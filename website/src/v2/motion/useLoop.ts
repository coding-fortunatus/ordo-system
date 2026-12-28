import { useEffect, useRef, useState } from "react";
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
 * shows without scripts or when less movement is asked for.
 */
export function useLoop<T extends HTMLElement>(seconds: number, tracks: LoopTracks) {
  const ref = useRef<T>(null);
  const animations = useRef<Animation[]>([]);
  const onScreen = useRef(false);
  const [paused, setPaused] = useState(false);
  const held = useRef(false);

  useEffect(() => {
    const root = ref.current;
    if (!root || prefersStill()) return;
    const duration = seconds * 1000;
    animations.current = Object.entries(tracks).flatMap(([name, keyframes]) =>
      [...root.querySelectorAll(`[data-loop="${name}"]`)].map((el, i) =>
        el.animate(keyframes(i), { duration, iterations: Infinity }),
      ),
    );
    // Already in view: begin from the finished picture rather than blank it.
    const { top, bottom } = root.getBoundingClientRect();
    const begun = top < window.innerHeight && bottom > 0;
    for (const animation of animations.current) {
      animation.pause();
      animation.currentTime = begun ? duration * 0.75 : 0;
    }
    const observer = new IntersectionObserver(([entry]) => {
      onScreen.current = entry.isIntersecting;
      if (!held.current) run(animations.current, entry.isIntersecting);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      animations.current.forEach((animation) => animation.cancel());
      animations.current = [];
    };
  }, [seconds, tracks]);

  const toggle = () => {
    held.current = !held.current;
    setPaused(held.current);
    run(animations.current, !held.current && onScreen.current);
  };

  return { ref, paused, toggle };
}

function run(animations: Animation[], playing: boolean) {
  for (const animation of animations) {
    if (playing) animation.play();
    else animation.pause();
  }
}
